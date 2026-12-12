// Animation uses the same indexed sprites as the native pixel editor.
window.createForgeFrames = function createForgeFrames(editor) {
  const { $, on, current, select, spriteCanvas, convert, draw, preview, save, name } = editor;
  const limit = 32;
  let frames = [], active = 0, timer = null;
  const history = new Map();
  const sequence = () => frames.length ? frames.map((p, i) => i === active ? current() : p) : [current()];

  function stop() {
    clearInterval(timer);
    timer = null;
    $("frames-play").textContent = "Play";
  }
  function reset() {
    stop();
    frames = [];
    active = 0;
    history.clear();
  }
  function snapshot() {
    return frames.length > 1 ? { animation: { active, frames: structuredClone(sequence()) } } : {};
  }
  function valid(animation, sprite) {
    return animation === undefined || (animation && Array.isArray(animation.frames) &&
      animation.frames.length >= 2 && animation.frames.length <= limit &&
      Number.isInteger(animation.active) && animation.active >= 0 && animation.active < animation.frames.length &&
      animation.frames.every(p => ForgeCore.check(p) && p.nes === sprite.nes && p.w === sprite.w && p.h === sprite.h));
  }
  function restore(animation) {
    reset();
    if (animation) {
      frames = animation.frames.slice();
      active = animation.active;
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
    $("frames-play").disabled = items.length < 2;
    $("frames-duplicate").disabled = items.length >= limit;
    for (const id of ["frames-remove", "frames-left", "frames-right", "frames-reverse"]) { const b = $(id); if (b) b.disabled = items.length < 2; }
    if ($("frames-left")) { $("frames-left").disabled = items.length < 2 || active === 0; $("frames-right").disabled = items.length < 2 || active === items.length - 1; }
    paintPreview(current());
  }
  function onion() {
    if (!$("frames-onion").checked || frames.length < 2) return null;
    return spriteCanvas(frames[(active + frames.length - 1) % frames.length]);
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
  // Loop, Ping-pong (forward then back) or Reverse, like Aseprite's tag directions
  function order(n) { const mode = $("frames-mode") ? $("frames-mode").value : "loop", f = [...Array(n).keys()]; return mode === "reverse" ? f.reverse() : mode === "pingpong" && n > 2 ? f.concat(f.slice(1, -1).reverse()) : f; }
  function play() {
    if (timer !== null) { stop(); draw(); paintPreview(current()); return; }
    const items = sequence(), seq = order(items.length);
    let i = Math.max(0, seq.indexOf(active));
    function tick() {
      const sprite = items[seq[i]];
      preview(sprite, paintPreview(sprite));
      i = (i + 1) % seq.length;
    }
    tick();
    timer = setInterval(tick, Number($("frames-speed").value));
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
  function rgbaOf(p) { const c = spriteCanvas(p); return c.getContext("2d").getImageData(0, 0, c.width, c.height).data; }
  function tagOf(n) { const m = $("frames-mode") ? $("frames-mode").value : "loop"; return [{ name: "Animation", from: 0, to: n - 1, dir: m === "reverse" ? 1 : m === "pingpong" ? 2 : 0 }]; }
  /* .aseprite: opens in Aseprite with every frame, its duration and the play direction (one layer, indexed) */
  function exportAse() {
    if (!window.ForgeAse) throw Error("Reload the page: the Aseprite file support did not load.");
    const items = sequence(), { w, h } = current(), ms = Number($("frames-speed").value);
    const bytes = ForgeAse.write({ w, h, frames: items.map(rgbaOf), durations: items.map(() => ms), tags: items.length > 1 ? tagOf(items.length) : [] });
    save(name() + ".aseprite", bytes, "application/octet-stream");
    $("frames-note").textContent = "Saved " + items.length + " frame" + (items.length === 1 ? "" : "s") + " as " + name() + ".aseprite.";
  }
  /* sprite sheet + JSON: the strip PNG and a JSON in Aseprite's "array" layout, for engines and trackers */
  function exportSheet() {
    const items = sequence(), scale = Number($("frames-output-scale").value), { w, h } = current(), ms = Number($("frames-speed").value);
    const base = name() + (scale === 8 ? "-8x" : ""), W = w * scale, H = h * scale;
    exportPNG(true);
    const json = { frames: items.map((_, i) => ({ filename: name() + " " + i + ".png", frame: { x: i * W, y: 0, w: W, h: H }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: W, h: H }, sourceSize: { w: W, h: H }, duration: ms })),
      meta: { app: "Rando Forge", image: base + ".png", format: "RGBA8888", size: { w: W * items.length, h: H }, scale: String(scale), frameTags: tagOf(items.length).map((t) => ({ name: t.name, from: t.from, to: t.to, direction: ["forward", "reverse", "pingpong"][t.dir] })), layers: [{ name: "Sprite", opacity: 255, blendMode: "normal" }] } };
    setTimeout(() => save(base + ".json", JSON.stringify(json, null, 1), "application/json"), 400);
  }
  async function importAse(input) {
    const file = input.files[0]; if (!file) return; input.value = "";
    if (!window.ForgeAse) throw Error("Reload the page: the Aseprite file support did not load.");
    if (file.size > 32 * 1024 * 1024) throw Error("Choose an Aseprite file under 32 MiB.");
    const a = await ForgeAse.read(new Uint8Array(await file.arrayBuffer())), [w, h] = editor.frame();
    if (a.w !== w || a.h !== h) throw Error("This file is " + a.w + " × " + a.h + ". Set Frame in Project settings to " + a.w + " × " + a.h + " (or resize it in Aseprite) and open it again.");
    if (a.frames.length > limit) throw Error("Rando Forge keeps up to " + limit + " frames; this file has " + a.frames.length + ".");
    const result = a.frames.map((rgba) => { const colors = []; for (let k = 0; k < rgba.length; k += 4) colors.push(rgba[k + 3] < 128 ? null : (rgba[k] << 16 | rgba[k + 1] << 8 | rgba[k + 2])); return convert(colors, w, h); });
    reset(); frames = result.length > 1 ? result : [];
    const d = a.durations[0] || 250, opts = [...$("frames-speed").options].map((o) => +o.value), near = opts.reduce((x, y) => Math.abs(y - d) < Math.abs(x - d) ? y : x, opts[0]); $("frames-speed").value = String(near);
    const t = a.tags[0]; if (t && $("frames-mode")) $("frames-mode").value = t.dir === 1 ? "reverse" : t.dir >= 2 ? "pingpong" : "loop";
    editor.importStrip(result[0], file.name.replace(/\.ase(prite)?$/i, ".png"));
    $("frames-note").textContent = "Opened " + file.name + ": " + a.frames.length + " frame" + (a.frames.length === 1 ? "" : "s") + (a.layers.length > 1 ? ", its " + a.layers.length + " layers flattened" : "") + ", colours fitted to the destination game.";
  }
  const guard = (fn) => async (e) => { try { await fn(e); } catch (error) { $("frames-note").textContent = error.message || String(error); } };
  on("frames-remove", "click", guard(removeFrame));
  on("frames-left", "click", guard(() => shift(-1)));
  on("frames-right", "click", guard(() => shift(1)));
  on("frames-reverse", "click", guard(reverse));
  on("frames-mode", "change", () => { if (timer !== null) { stop(); play(); } });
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
  return { render, reset, snapshot, restore, valid, onion, animated: () => frames.length > 1 };
};
