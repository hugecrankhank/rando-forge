'use strict';
/*
 * ase-file.js: reads and writes Aseprite's .aseprite / .ase files, written for Rando Forge from Aseprite's public
 * file format description (docs/ase-file-specs.md in the Aseprite repository). No Aseprite code is used.
 *   ForgeAse.write({w, h, frames:[RGBA], durations:[ms], tags:[{name, from, to, dir}]}) → Uint8Array (one layer; indexed
 *     with up to 255 colours, else 32-bit RGBA)
 *   ForgeAse.read(bytes) → Promise of {w, h, frames:[RGBA], durations:[ms], tags:[{name, from, to, dir}], layers,
 *     layerInfo:[{name, visible}] (image layers, bottom first), layerFrames:[[RGBA per image layer]]}
 *     every visible layer of a frame drawn into one picture (normal blending, cel and layer opacity)
 * dir: 0 forward, 1 reverse, 2 ping-pong.
 */
(function (root) {
  const A = {};
  // layers (optional): [{name, visible}] bottom first; then each frame is an array of RGBA, one per layer
  A.write = function ({ w, h, frames, durations = [], tags = [], layers = null }) {
    const L = layers && layers.length ? layers : [{ name: 'Sprite', visible: true }], cels = frames.map((f) => (layers ? f : [f]));
    frames = cels.flat();
    if (!frames.length || w < 1 || h < 1 || w > 65535 || h > 65535) throw Error('Nothing to save');
    // one shared palette, index 0 transparent, colours in order of first use
    // up to 255 colours: indexed (Aseprite's palette shows them); more: 32-bit RGBA
    let pal = [[0, 0, 0, 0]], at = new Map(), idx = null;
    try {
      idx = frames.map((rgba) => {
        const out = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) {
          if (rgba[i * 4 + 3] < 128) continue;
          const k = (rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2];
          let n = at.get(k); if (n === undefined) { if (pal.length >= 256) throw 'rgba'; n = pal.length; at.set(k, n); pal.push([rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2], 255]); }
          out[i] = n;
        }
        return out;
      });
    } catch (e) { if (e !== 'rgba') throw e; idx = null; pal = [[0, 0, 0, 0]]; }
    const depth = idx ? 8 : 32, pixels = idx || frames.map((f) => Uint8Array.from(f));
    const parts = [], u8 = (n) => parts.push(Uint8Array.of(n & 255)), u16 = (n) => parts.push(Uint8Array.of(n & 255, (n >> 8) & 255)), u32 = (n) => parts.push(Uint8Array.of(n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255)), zero = (n) => parts.push(new Uint8Array(n)), str = (t) => { const b = new TextEncoder().encode(t); u16(b.length); parts.push(b); };
    const chunk = (type, body) => { const len = body.reduce((a, b) => a + b.length, 0) + 6, out = new Uint8Array(len); new DataView(out.buffer).setUint32(0, len, true); new DataView(out.buffer).setUint16(4, type, true); let o = 6; for (const b of body) { out.set(b, o); o += b.length; } return out; };
    const take = (fn) => { const keep = parts.length; fn(); return parts.splice(keep); };
    const nl = L.length, nfr = cels.length, frameBytes = cels.map((_, f) => {
      const chunks = [];
      if (f === 0) {
        if (depth === 8) chunks.push(chunk(0x2019, take(() => { u32(pal.length); u32(0); u32(pal.length - 1); zero(8); for (const [r, g, b, a] of pal) { u16(0); u8(r); u8(g); u8(b); u8(a); } })));
        for (const ly of L) chunks.push(chunk(0x2004, take(() => { u16(ly.visible === false ? 2 : 3); u16(0); u16(0); u16(0); u16(0); u16(0); u8(255); zero(3); str(String(ly.name || 'Layer').slice(0, 60)); })));
        if (tags.length) chunks.push(chunk(0x2018, take(() => { u16(tags.length); zero(8); for (const t of tags) { u16(t.from); u16(t.to); u8(t.dir || 0); u16(0); zero(6); u8(255); u8(207); u8(90); u8(0); str(t.name || 'Tag'); } })));
      }
      for (let l = 0; l < nl; l++) { const k = f * nl + l, src = frames[k]; let any = false; for (let i = 3; i < src.length; i += 4) if (src[i] >= 128) { any = true; break; } if (!any && nl > 1) continue; chunks.push(chunk(0x2005, take(() => { u16(l); u16(0); u16(0); u8(255); u16(0); u16(0); zero(5); u16(w); u16(h); parts.push(pixels[k]); }))); }
      const size = 16 + chunks.reduce((a, c) => a + c.length, 0), head = new Uint8Array(16), v = new DataView(head.buffer);
      v.setUint32(0, size, true); v.setUint16(4, 0xF1FA, true); v.setUint16(6, Math.min(chunks.length, 0xFFFF), true); v.setUint16(8, Math.max(1, Math.min(65535, durations[f] || 100)), true); v.setUint32(12, chunks.length, true);
      return [head, ...chunks];
    }).flat();
    const total = 128 + frameBytes.reduce((a, b) => a + b.length, 0), head = new Uint8Array(128), v = new DataView(head.buffer);
    v.setUint32(0, total, true); v.setUint16(4, 0xA5E0, true); v.setUint16(6, nfr, true); v.setUint16(8, w, true); v.setUint16(10, h, true);
    v.setUint16(12, depth, true); v.setUint32(14, 1, true); v.setUint16(18, durations[0] || 100, true); head[28] = 0; v.setUint16(32, pal.length, true); head[34] = 1; head[35] = 1; v.setUint16(40, 16, true); v.setUint16(42, 16, true);
    const out = new Uint8Array(total); out.set(head, 0); let o = 128; for (const b of frameBytes) { out.set(b, o); o += b.length; }
    return out;
  };
  async function inflate(bytes) {
    const ds = new DecompressionStream('deflate'), w = ds.writable.getWriter(); w.write(bytes); w.close();
    return new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }
  A.read = async function (bytes) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (b.length < 128 || v.getUint16(4, true) !== 0xA5E0) throw Error('Not an Aseprite file');
    const nf = v.getUint16(6, true), w = v.getUint16(8, true), h = v.getUint16(10, true), depth = v.getUint16(12, true), trans = b[28];
    if (![8, 16, 32].includes(depth)) throw Error('Unknown colour depth ' + depth);
    const pal = []; for (let i = 0; i < 256; i++) pal.push([0, 0, 0, 255]);
    const layers = [], frames = [], durations = [], cels = [], layerFrames = [];
    let tags = [], o = 128;
    for (let f = 0; f < nf; f++) {
      const size = v.getUint32(o, true), magic = v.getUint16(o + 4, true); if (magic !== 0xF1FA) throw Error('Damaged frame ' + (f + 1));
      durations.push(v.getUint16(o + 8, true)); let n = v.getUint32(o + 12, true) || v.getUint16(o + 6, true), p = o + 16; cels[f] = [];
      while (n-- > 0) {
        const cs = v.getUint32(p, true), ct = v.getUint16(p + 4, true), d = p + 6;
        if (ct === 0x2019) { const first = v.getUint32(d + 4, true), last = v.getUint32(d + 8, true); let q = d + 20; for (let i = first; i <= last && i < 256; i++) { const fl = v.getUint16(q, true); pal[i] = [b[q + 2], b[q + 3], b[q + 4], b[q + 5]]; q += 6; if (fl & 1) q += 2 + v.getUint16(q, true); } }
        else if (ct === 0x0004 || ct === 0x0011) { let q = d + 2, k = 0; for (let pk = v.getUint16(d, true); pk > 0; pk--) { k += b[q]; let c = b[q + 1] || 256; q += 2; while (c-- > 0 && k < 256) { const m = ct === 0x0011 ? 4 : 1; pal[k++] = [Math.min(255, b[q] * m), Math.min(255, b[q + 1] * m), Math.min(255, b[q + 2] * m), 255]; q += 3; } } }
        else if (ct === 0x2004) { const flags = v.getUint16(d, true), type = v.getUint16(d + 2, true), opacity = b[d + 12]; layers.push({ visible: !!(flags & 1), type, opacity, name: new TextDecoder().decode(b.subarray(d + 18, d + 18 + v.getUint16(d + 16, true))) }); }
        else if (ct === 0x2005) cels[f].push({ layer: v.getUint16(d, true), x: v.getInt16(d + 2, true), y: v.getInt16(d + 4, true), opacity: b[d + 6], type: v.getUint16(d + 7, true), d, end: p + cs });
        else if (ct === 0x2018) { const nt = v.getUint16(d, true); let q = d + 10; tags = []; for (let t = 0; t < nt; t++) { const from = v.getUint16(q, true), to = v.getUint16(q + 2, true), dir = b[q + 4], len = v.getUint16(q + 17, true); tags.push({ from, to, dir, name: new TextDecoder().decode(b.subarray(q + 19, q + 19 + len)) }); q += 19 + len; } }
        p += cs;
      }
      o += size;
    }
    const bpp = depth / 8, px = (src, i) => depth === 32 ? [src[i * 4], src[i * 4 + 1], src[i * 4 + 2], src[i * 4 + 3]] : depth === 16 ? [src[i * 2], src[i * 2], src[i * 2], src[i * 2 + 1]] : (src[i] === trans ? [0, 0, 0, 0] : pal[src[i]]);
    const decoded = [];
    for (let f = 0; f < nf; f++) {
      decoded[f] = [];
      for (const c of cels[f]) {
        let cw, ch, data;
        if (c.type === 1) { const from = v.getUint16(c.d + 16, true), src = decoded[from] && decoded[from].find((x) => x.layer === c.layer); if (src) decoded[f].push(Object.assign({}, src, { x: c.x, y: c.y, opacity: c.opacity })); continue; }
        if (c.type !== 0 && c.type !== 2) continue; // tilemaps aren't read
        cw = v.getUint16(c.d + 16, true); ch = v.getUint16(c.d + 18, true);
        data = c.type === 0 ? b.subarray(c.d + 20, c.d + 20 + cw * ch * bpp) : await inflate(b.subarray(c.d + 20, c.end));
        decoded[f].push({ layer: c.layer, x: c.x, y: c.y, opacity: c.opacity, w: cw, h: ch, data });
      }
      const rgba = new Uint8ClampedArray(w * h * 4), per = layers.map((L) => (L.type === 0 ? new Uint8ClampedArray(w * h * 4) : null));
      for (const c of decoded[f]) { const t = per[c.layer]; if (!t) continue; for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const X = c.x + x, Y = c.y + y; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = px(c.data, y * c.w + x); if (q[3] >= 128) t.set([q[0], q[1], q[2], 255], (Y * w + X) * 4); } }
      layerFrames.push(per.filter((x, k) => x && layers[k].type === 0));
      for (const c of decoded[f].slice().sort((a, b2) => a.layer - b2.layer)) {
        const L = layers[c.layer]; if (L && (!L.visible || L.type !== 0)) continue;
        const op = (c.opacity / 255) * ((L ? L.opacity : 255) / 255);
        for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
          const X = c.x + x, Y = c.y + y; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const [r, g, bl, a0] = px(c.data, y * c.w + x), a = (a0 / 255) * op; if (!a) continue;
          const t = (Y * w + X) * 4, ia = rgba[t + 3] / 255, oa = a + ia * (1 - a);
          rgba[t] = (r * a + rgba[t] * ia * (1 - a)) / oa; rgba[t + 1] = (g * a + rgba[t + 1] * ia * (1 - a)) / oa; rgba[t + 2] = (bl * a + rgba[t + 2] * ia * (1 - a)) / oa; rgba[t + 3] = oa * 255;
        }
      }
      frames.push(rgba);
    }
    const normal = layers.filter((l) => l.type === 0);
    return { w, h, frames, durations, tags, layers: layers.map((l) => l.name), layerInfo: normal.map((l) => ({ name: l.name, visible: l.visible })), layerFrames };
  };
  root.ForgeAse = A;
  if (typeof module !== 'undefined') module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
