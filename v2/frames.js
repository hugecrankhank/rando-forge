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
  function play() {
    if (timer !== null) { stop(); draw(); paintPreview(current()); return; }
    const items = sequence();
    let i = active;
    function tick() {
      const sprite = items[i];
      preview(sprite, paintPreview(sprite));
      i = (i + 1) % items.length;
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
