// Animation uses the same indexed sprites as the native pixel editor.
window.createForgeFrames = function createForgeFrames(editor) {
  const { $, on, current, select, spriteCanvas, convert, draw, preview, save, name } = editor;
  const limit = 32;
  let frames = [], active = 0, timer = null, tags = [];
  const history = new Map();
  const sequence = () => frames.length ? frames.map((p, i) => i === active ? current() : p) : [current()];

  function stop() {
    clearInterval(timer); clearTimeout(timer);
    timer = null;
    $("frames-play").textContent = "Play";
  }
  function reset() {
    stop();
    frames = [];
    active = 0;
    tags = [];
    history.clear();
  }
  function snapshot() {
    return frames.length > 1 ? { animation: Object.assign({ active, frames: structuredClone(sequence()) }, tags.length ? { tags: structuredClone(tags) } : {}) } : {};
  }
  // tags: named frame ranges with a direction (0 forward, 1 reverse, 2 ping-pong, 3 reverse ping-pong), like Aseprite's
  const MODES = ["loop", "reverse", "pingpong", "pingpong-reverse"];
  const DIRECTIONS = ["forward", "reverse", "ping-pong", "reverse ping-pong"];
  const direction = mode => Math.max(0, MODES.indexOf(mode));
  const validTags = (t, n) => t === undefined || (Array.isArray(t) && t.length <= 16 && t.every((g) => g && typeof g.name === "string" && g.name.length <= 40 && Number.isInteger(g.from) && Number.isInteger(g.to) && g.from >= 0 && g.from <= g.to && g.to < n && [0, 1, 2, 3].includes(g.dir)));
  const dur = (p) => (p && Number.isInteger(p.duration) && p.duration > 0 ? p.duration : Number($("frames-speed").value));
  function valid(animation, sprite) {
    return animation === undefined || (animation && Array.isArray(animation.frames) &&
      animation.frames.length >= 2 && animation.frames.length <= limit &&
      Number.isInteger(animation.active) && animation.active >= 0 && animation.active < animation.frames.length &&
      animation.frames.every(p => ForgeCore.check(p) && p.nes === sprite.nes && p.w === sprite.w && p.h === sprite.h && (p.duration === undefined || (Number.isInteger(p.duration) && p.duration > 0 && p.duration <= 65535))) &&
      validTags(animation.tags, animation.frames.length));
  }
  function restore(animation) {
    reset();
    if (animation) {
      frames = animation.frames.slice();
      active = animation.active;
      tags = animation.tags ? animation.tags.slice() : [];
    }
  }
  function switchTo(i) {
    if (i === active) return;
    frames[active] = current();
    history.set(active, editor.history());
    active = i;
    select(frames[i], history.get(i));
  }
  function paintPreview(sprite) {
    const canvas = spriteCanvas(sprite);
    const stage = $("frames-preview");
    stage.width = sprite.w;
    stage.height = sprite.h;
    stage.getContext("2d").drawImage(canvas, 0, 0);
    return canvas;
  }
  function render() {
    stop();
    const items = sequence();
    const row = $("frames-list");
    row.replaceChildren();
    items.forEach((sprite, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-pressed", String(i === active));
      b.setAttribute("aria-label", "Frame " + (i + 1));
      b.append(spriteCanvas(sprite), String(i + 1));
      b.onclick = () => switchTo(i);
      row.append(b);
    });
    $("frames-count").textContent = "Frame " + (active + 1) + " of " + items.length;
    renderTags(items.length);
    const fd = $("frame-duration");
    if (fd) {
      const d = current().duration || 0;
      for (const option of Array.from(fd.options)) if (option.dataset.imported) option.remove();
      if (!Array.from(fd.options).some(o => +o.value === d)) {
        const o = document.createElement("option"); o.value = String(d); o.textContent = d + " ms (imported)"; o.dataset.imported = "1"; fd.append(o);
      }
      fd.value = String(d);
    }
    $("frames-play").disabled = items.length < 2;
    $("frames-duplicate").disabled = items.length >= limit;
    for (const id of ["frames-remove", "frames-left", "frames-right", "frames-reverse"]) { const b = $(id); if (b) b.disabled = items.length < 2; }
    if ($("frames-left")) { $("frames-left").disabled = items.length < 2 || active === 0; $("frames-right").disabled = items.length < 2 || active === items.length - 1; }
    paintPreview(current());
  }
  // onion skin: frames before (and after) the current one, fainter the further away
  function onion() {
    if (!$("frames-onion").checked || frames.length < 2) return null;
    const [back, ahead] = ($("frames-onion-range") ? $("frames-onion-range").value : "1,0").split(",").map(Number), { w, h } = current();
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
    for (let k = Math.max(back, ahead); k >= 1; k--) {
      for (const [n, a] of [[k <= back ? -k : 0, 1 / k], [k <= ahead ? k : 0, 0.7 / k]]) { if (!n || Math.abs(n) >= frames.length) continue; g.globalAlpha = a; g.drawImage(spriteCanvas(frames[(active + n + frames.length * 4) % frames.length]), 0, 0); }
    }
    return c;
  }
  function duplicate() {
    frames = sequence().slice();
    if (frames.length >= limit) return;
    // Keep the original frame's own undo stack when adding a copy next to it.
    for (let i = frames.length - 1; i > active; i--) {
      if (history.has(i)) history.set(i + 1, history.get(i));
      history.delete(i);
    }
    frames.splice(active + 1, 0, structuredClone(current()));
    switchTo(active + 1);
  }
  /* frame order changes: the per-frame undo stacks move with their frames */
  function reorder(order, nextActive) {
    const items = sequence(), hist = new Map(history);
    hist.set(active, editor.history());
    frames = order.map((k) => items[k]);
    history.clear();
    order.forEach((k, i) => { if (hist.has(k)) history.set(i, hist.get(k)); });
    active = -1;
    const target = nextActive;
    active = target;
    select(frames[target], history.get(target));
  }
  function removeFrame() {
    const items = sequence(); if (items.length < 2) return;
    const order = items.map((_, i) => i).filter((i) => i !== active);
    reorder(order, Math.min(active, order.length - 1));
    if (frames.length < 2) { const only = frames[0]; reset(); select(only, undefined); }
  }
  function shift(by) {
    const items = sequence(), to = active + by; if (to < 0 || to >= items.length) return;
    const order = items.map((_, i) => i); [order[active], order[to]] = [order[to], order[active]];
    reorder(order, to);
  }
  function reverse() { const items = sequence(); if (items.length < 2) return; reorder(items.map((_, i) => items.length - 1 - i), items.length - 1 - active); }
  // All four file-format animation directions, with each frame’s own duration
  function chosenTag() { const v = $("tag-list") ? $("tag-list").value : ""; return v === "" ? null : tags[+v] || null; }
  function order(n) {
    const t = chosenTag(), mode = t ? MODES[t.dir] : ($("frames-mode") ? $("frames-mode").value : "loop");
    const from = t ? Math.min(t.from, n - 1) : 0, to = t ? Math.min(t.to, n - 1) : n - 1, f = []; for (let i = from; i <= to; i++) f.push(i);
    if (mode === "reverse" || mode === "pingpong-reverse") f.reverse();
    return (mode === "pingpong" || mode === "pingpong-reverse") && f.length > 2 ? f.concat(f.slice(1, -1).reverse()) : f;
  }
  function play() {
    if (timer !== null) { stop(); draw(); paintPreview(current()); return; }
    const items = sequence(), seq = order(items.length);
    let i = 0; // start at the first frame of the chosen direction
    function tick() {
      const sprite = items[seq[i]];
      preview(sprite, paintPreview(sprite));
      i = (i + 1) % seq.length;
      timer = setTimeout(tick, dur(sprite));   // each frame for its own duration
    }
    tick();
    $("frames-play").textContent = "Stop";
  }
  async function importStrip(input) {
    const file = input.files[0];
    if (!file) return;
    input.value = "";
    if (file.size > 16 * 1024 * 1024) throw Error("Choose a PNG under 16 MiB.");
    const [w, h] = editor.frame();
    const scale = Number($("frames-input-scale").value);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const count = image.naturalWidth / (w * scale);
      if (image.naturalHeight !== h * scale || !Number.isInteger(count) || count < 1 || count > limit)
        throw Error("Use a horizontal strip of 1–32 complete " + w * scale + " × " + h * scale + " pictures. Check Frame and Input scale.");
      const tile = document.createElement("canvas");
      tile.width = w; tile.height = h;
      const g = tile.getContext("2d", { willReadFrequently: true });
      g.imageSmoothingEnabled = false;
      const result = [];
      for (let i = 0; i < count; i++) {
        g.clearRect(0, 0, w, h);
        g.drawImage(image, i*w*scale, 0, w*scale, h*scale, 0, 0, w, h);
        const rgba = g.getImageData(0, 0, w, h).data;
        const colors = [];
        for (let k = 0; k < rgba.length; k += 4)
          colors.push(rgba[k+3] < 128 ? null : (rgba[k]<<16 | rgba[k+1]<<8 | rgba[k+2]));
        result.push(convert(colors, w, h));
      }
      reset();
      frames = result;
      editor.importStrip(result[0], file.name);
      $("frames-note").textContent = count + " frame" + (count === 1 ? "" : "s") + " imported in left-to-right order.";
    } finally { URL.revokeObjectURL(url); }
  }
  function exportPNG(strip) {
    const items = strip ? sequence() : [current()];
    const scale = Number($("frames-output-scale").value);
    const {w,h} = current();
    const canvas = document.createElement("canvas");
    canvas.width = w * items.length * scale;
    canvas.height = h * scale;
    const g = canvas.getContext("2d");
    g.imageSmoothingEnabled = false;
    items.forEach((p,i) => g.drawImage(spriteCanvas(p), i*w*scale, 0, w*scale, h*scale));
    const suffix = strip ? "" : "-frame-" + (active + 1);
    const filename = name() + suffix + (scale === 8 ? "-8x" : "") + ".png";
    canvas.toBlob(blob => { if (blob) save(filename, blob, "image/png"); });
  }
  function renderTags(n) {
    tags = tags.filter((t) => t.from < n).map((t) => Object.assign({}, t, { to: Math.min(t.to, n - 1) }));
    const sel = $("tag-list"); if (!sel) return; const keep = sel.value; sel.replaceChildren();
    const all = document.createElement("option"); all.value = ""; all.textContent = "All frames"; sel.append(all);
    tags.forEach((t, k) => { const o = document.createElement("option"); o.value = String(k); o.textContent = t.name + " · " + (t.from + 1) + "–" + (t.to + 1) + " · " + DIRECTIONS[t.dir]; sel.append(o); });
    sel.value = keep !== "" && tags[+keep] ? keep : "";
    for (const id of ["tag-from", "tag-to"]) { const e = $(id); if (e) { e.max = String(n); if (+e.value > n) e.value = String(n); } }
    if ($("tag-delete")) $("tag-delete").disabled = sel.value === "";
  }
  function addTag() {
    const n = sequence().length, from = Math.max(1, Math.min(n, +$("tag-from").value || 1)) - 1, to = Math.max(from + 1, Math.min(n, +$("tag-to").value || n)) - 1;
    if (tags.length >= 16) throw Error("Up to 16 tags.");
    const mode = $("frames-mode").value, name = ($("tag-name").value || "Tag " + (tags.length + 1)).trim().slice(0, 40);
    tags.push({ name, from, to, dir: direction(mode) });
    if (frames.length < 2) frames = sequence().slice();
    render(); $("tag-list").value = String(tags.length - 1); renderTags(n); editor.changed && editor.changed();
    $("frames-note").textContent = "Tag “" + name + "” covers frames " + (from + 1) + "–" + (to + 1) + ". Pick it next to Play to play just those.";
  }
  function rgbaOf(p) { const c = spriteCanvas(p); return c.getContext("2d").getImageData(0, 0, c.width, c.height).data; }
  function tagOf(n) { if (tags.length) return tags.filter((t) => t.to < n); const m = $("frames-mode") ? $("frames-mode").value : "loop"; return [{ name: "Animation", from: 0, to: n - 1, dir: direction(m) }]; }
  /* .aseprite: opens in Aseprite with every frame, its duration and the play direction (one layer, indexed) */
  function exportAse() {
    if (!window.ForgeAse) throw Error("Reload the page: the Aseprite file support did not load.");
    const items = sequence(), { w, h } = current(), ms = Number($("frames-speed").value);
    // layers go across as layers when every frame has the same ones; otherwise each frame is saved flattened
    const signature = p => p.layers ? JSON.stringify(p.layers.map(L => [L.name, L.visible])) : "";
    const first = signature(items[0]), layered = !!first && items.every(p => signature(p) === first);
    const bytes = ForgeAse.write(layered
      ? { w, h, layers: items[0].layers.map((L) => ({ name: L.name, visible: L.visible })), frames: items.map((p) => p.layers.map((L) => rgbaOf(Object.assign({}, p, { pixels: L.pixels })))), durations: items.map(dur), tags: items.length > 1 ? tagOf(items.length) : [] }
      : { w, h, frames: items.map(rgbaOf), durations: items.map(dur), tags: items.length > 1 ? tagOf(items.length) : [] });
    save(name() + ".aseprite", bytes, "application/octet-stream");
    $("frames-note").textContent = "Saved " + items.length + " frame" + (items.length === 1 ? "" : "s") + " as " + name() + ".aseprite." + (!layered && items.some(p => p.layers) ? " Different layer layouts or visibility across frames: saved flattened to preserve appearance." : "");
  }
  /* sprite sheet + JSON: the strip PNG and a JSON in Aseprite's "array" layout, for engines and trackers */
  function exportSheet() {
    const items = sequence(), scale = Number($("frames-output-scale").value), { w, h } = current(), ms = Number($("frames-speed").value);
    const base = name() + (scale === 8 ? "-8x" : ""), W = w * scale, H = h * scale;
    exportPNG(true);
    const json = { frames: items.map((_, i) => ({ filename: name() + " " + i + ".png", frame: { x: i * W, y: 0, w: W, h: H }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: W, h: H }, sourceSize: { w: W, h: H }, duration: dur(items[i]) })),
      meta: { app: "Rando Forge", image: base + ".png", format: "RGBA8888", size: { w: W * items.length, h: H }, scale: String(scale), frameTags: tagOf(items.length).map((t) => ({ name: t.name, from: t.from, to: t.to, direction: ["forward", "reverse", "pingpong", "pingpong_reverse"][t.dir] })), layers: [{ name: "Sprite", opacity: 255, blendMode: "normal" }] } };
    setTimeout(() => save(base + ".json", JSON.stringify(json, null, 1), "application/json"), 400);
  }
  async function importAse(input) {
    const file = input.files[0]; if (!file) return; input.value = "";
    if (!window.ForgeAse) throw Error("Reload the page: the Aseprite file support did not load.");
    if (file.size > 32 * 1024 * 1024) throw Error("Choose an Aseprite file under 32 MiB.");
    const a = await ForgeAse.read(new Uint8Array(await file.arrayBuffer())), [w, h] = editor.frame();
    if (a.w !== w || a.h !== h) throw Error("This file is " + a.w + " × " + a.h + ". Set Frame in Project settings to " + a.w + " × " + a.h + " (or resize it in Aseprite) and open it again.");
    if (a.frames.length > limit) throw Error("Rando Forge keeps up to " + limit + " frames; this file has " + a.frames.length + ".");
    const toColors = (rgba) => { const colors = []; for (let k = 0; k < rgba.length; k += 4) colors.push(rgba[k + 3] < 128 ? null : (rgba[k] << 16 | rgba[k + 1] << 8 | rgba[k + 2])); return colors; };
    const C = ForgeCore, multi = !a.nonDefaultOrder && a.layerInfo && a.layerInfo.length >= 2 && a.layerInfo.length <= 8;
    // Prioritize what the player actually sees. Hidden/occluded colors can
    // contribute in empty tile pixels, but must not replace the visible composite.
    const result = a.frames.map((rgba, f) => {
      if (!multi) return convert(toColors(rgba), w, h);
      const all = new Uint8ClampedArray(rgba.length);
      a.layerFrames[f].forEach((L, k) => {
        if (a.layerInfo[k].visible) for (let i = 0; i < L.length; i += 4) if (L[i + 3] >= 128) all.set(L.subarray(i, i + 4), i);
      });
      a.layerFrames[f].forEach(L => {
        for (let i = 0; i < L.length; i += 4) if (all[i + 3] === 0 && L[i + 3] >= 128) all.set(L.subarray(i, i + 4), i);
      });
      const p = convert(toColors(all), w, h), tileOf = (i) => Math.floor(i / w / 8) * (w / 8) + Math.floor((i % w) / 8);
      p.layers = a.layerFrames[f].map((L, k) => ({ name: String(a.layerInfo[k].name || "Layer " + (k + 1)).slice(0, 40), visible: !!a.layerInfo[k].visible, pixels: toColors(L).map((c, i) => (c === null ? 0 : C.near(c, p.palettes[p.banks[tileOf(i)]], 1))) }));
      p.layer = p.layers.length - 1;
      const out = new Array(w * h).fill(0); p.layers.forEach((L) => { if (L.visible) L.pixels.forEach((v, i) => { if (v) out[i] = v; }); }); p.pixels = out;
      return p;
    });
    reset(); frames = result.length > 1 ? result : [];
    const d = a.durations[0] || 250, opts = [...$("frames-speed").options].map((o) => +o.value), near = opts.reduce((x, y) => Math.abs(y - d) < Math.abs(x - d) ? y : x, opts[0]); $("frames-speed").value = String(near);
    const t = a.tags[0]; if (t && $("frames-mode")) $("frames-mode").value = MODES[t.dir] || "loop";
    result.forEach((p, i) => { if (a.durations[i]) p.duration = a.durations[i]; });
    tags = a.tags.filter((g) => g.to < result.length && g.from <= g.to).slice(0, 16).map((g) => ({ name: (g.name || "Tag").slice(0, 40), from: g.from, to: g.to, dir: MODES[g.dir] ? g.dir : 0 }));
    editor.importStrip(result[0], file.name.replace(/\.ase(prite)?$/i, ".png"));
    $("frames-note").textContent = "Opened " + file.name + ": " + a.frames.length + " frame" + (a.frames.length === 1 ? "" : "s") + (multi ? " with its " + a.layerInfo.length + " layers" : a.layers.length > 1 ? ", its layers flattened" : "") + ", colours fitted to the destination game." + (a.nonDefaultOrder ? " Cel z-order was baked into the flattened frames." : "") + (a.warnings?.length ? " " + a.warnings.join(" ") : "");
  }
  const guard = (fn) => async (e) => { try { await fn(e); } catch (error) { $("frames-note").textContent = error.message || String(error); } };
  on("frames-remove", "click", guard(removeFrame));
  on("frames-left", "click", guard(() => shift(-1)));
  on("frames-right", "click", guard(() => shift(1)));
  on("frames-reverse", "click", guard(reverse));
  on("frames-mode", "change", () => { if (timer !== null) { stop(); play(); } });
  on("tag-list", "change", () => { renderTags(sequence().length); if (timer !== null) { stop(); play(); } });
  on("tag-add", "click", guard(addTag));
  on("tag-delete", "click", guard(() => { const v = $("tag-list").value; if (v === "") return; tags.splice(+v, 1); $("tag-list").value = ""; render(); editor.changed && editor.changed(); }));
  on("frame-duration", "change", (e) => { const v = +e.target.value, p = current(); if (v) p.duration = v; else delete p.duration; editor.changed && editor.changed(); $("frames-note").textContent = "Frame " + (active + 1) + (v ? " lasts " + v + " ms." : " uses the frame duration."); });
  on("frames-export-ase", "click", guard(exportAse));
  on("frames-export-sheet", "click", guard(exportSheet));
  on("frames-ase-file", "change", guard((e) => importAse(e.target)));
  on("frames-file", "change", async e => {
    try { await importStrip(e.target); }
    catch (error) { $("frames-note").textContent = error.message; throw error; }
  });
  on("frames-play", "click", play);
  on("frames-speed", "change", () => { if (timer !== null) { stop(); play(); } });
  on("frames-onion", "change", draw);
  on("frames-onion-range", "change", draw);
  on("frames-duplicate", "click", duplicate);
  on("frames-export-one", "click", () => exportPNG(false));
  on("frames-export-strip", "click", () => exportPNG(true));
  on("frames-panel", "toggle", () => {
    if (!$("frames-panel").open && timer !== null) { stop(); draw(); }
  });
  function pause() {
    if (timer === null) return;
    stop();
    draw();
    paintPreview(current());
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener?.("forge-workspace", e => { if (e.detail !== "editor") pause(); });
  // canvas size and scale: every other frame changes the same way (the current one is the editor's own)
  function mapAll(fn) { if (frames.length < 2) return; frames = frames.map((p, i) => (i === active ? p : fn(p))); history.clear(); }
  return { render, reset, snapshot, restore, valid, onion, mapAll, animated: () => frames.length > 1 };
};
