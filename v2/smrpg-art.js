// Battle sprite layouts used by Rando Hub's Super Mario RPG tracker.
const ForgeMarioBosses = (() => {
  const u16 = (r, o) => r[o] | (r[o + 1] << 8);
  const s8 = v => v >= 128 ? v - 256 : v;
  const bgr = v => ForgeCore.rgb(ForgeCore.fromWord(v));
  function planar(G, o, x, y) {   // a 4bpp tile's pixel
    const b = 7 - x;
    return ((G[o + 2 * y] >> b) & 1) | (((G[o + 2 * y + 1] >> b) & 1) << 1) | (((G[o + 16 + 2 * y] >> b) & 1) << 2) | (((G[o + 17 + 2 * y] >> b) & 1) << 3);
  }
  function smrpgSprite(rom, n) {
    try {
      if (!rom || rom.length < 0x400000 || n < 0 || n > 1023) return null;
      const so = 0x250000 + 4 * n, sw = u16(rom, so), img = sw & 0x1FF, palShift = (sw >> 9) & 7, an = u16(rom, so + 2);
      const io = 0x251800 + 4 * img, g = u16(rom, io), gfx = 0x280000 + ((g & 15) << 16) + (g & 0xFFF0), pp = 0x250000 + u16(rom, io + 2) + 30 * palShift;
      const ao = 0x252000 + 3 * an, A = (rom[ao] | (rom[ao + 1] << 8) | (rom[ao + 2] << 16)) - 0xC00000;
      if (A < 0x250000 || A >= rom.length - 16 || gfx >= rom.length || pp >= rom.length - 30) return null;
      const pal = [null]; for (let i = 0; i < 15; i++) pal.push(bgr(u16(rom, pp + 2 * i)));
      const seqP = u16(rom, A + 2), moldP = u16(rom, A + 4), nSeq = rom[A + 6], nMold = rom[A + 7];
      if (!nMold) return null;
      // the first sequence's first frame (or frame 0)
      let mi = 0;
      if (nSeq) { const s = u16(rom, A + seqP); if (s !== 0xFFFF && rom[A + s]) mi = rom[A + s + 1]; }
      if (mi >= nMold) mi = 0;
      const m = u16(rom, A + moldP + 2 * mi);
      const pts = [];   // [x, y, colour index]
      const tile = (t, X, Y, hf, vf) => {
        if (t <= 0) return; const o = gfx + (t - 1) * 32; if (o + 32 > rom.length) return;
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = planar(rom, o, x, y); if (c) pts.push(X + (hf ? 7 - x : x), Y + (vf ? 7 - y : y), c); }
      };
      if (m & 0x8000) {   // a grid of 8 × 8 tiles
        const o = A + (m & 0x7FFF), f = rom[o], W = [3, 3, 4, 4][f & 3], H = [3, 4, 3, 4][f & 3];
        let hi = 0, t0 = o + 1; if (f & 8) { hi = u16(rom, o + 1); t0 = o + 3; }
        const hf = !!(f & 0x40), vf = !!(f & 0x80);
        for (let k = 0; k < W * H; k++) {
          let cx = k % W, cy = (k / W) | 0; if (hf) cx = W - 1 - cx; if (vf) cy = H - 1 - cy;
          tile(rom[t0 + k] + ((hi >> k) & 1 ? 256 : 0), cx * 8, cy * 8, hf, vf);
        }
      } else {            // 16 × 16 tiles at their own offsets
        const list = (o, count, dy, dx, depth) => {
          for (let k = 0; (count === null || k < count) && k < 96; k++) {
            const st = rom[o]; if (!st) return;
            if ((st & 3) === 2) { if (depth < 3) list(A + u16(rom, o + 3), st >> 4, dy + s8(rom[o + 1]), dx + s8(rom[o + 2]), depth + 1); o += 5; continue; }
            const y0 = s8(rom[o + 1]) + dy, x0 = s8(rom[o + 2]) + dx, big = st & 1, hf = !!(st & 4), vf = !!(st & 8);
            o += 3;
            for (let q = 0; q < 4; q++) {
              if (!((st >> (7 - q)) & 1)) continue;
              let t = rom[o++]; if (big) t |= rom[o++] << 8;
              let ox = (q & 1) * 8, oy = (q >> 1) * 8; if (hf) ox = 8 - ox; if (vf) oy = 8 - oy;
              tile(t, x0 + ox, y0 + oy, hf, vf);
            }
          }
        };
        list(A + m, null, 0, 0, 0);
      }
      if (!pts.length) return null;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < pts.length; i += 3) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      if (w > 256 || h > 256) return null;
      const px = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < pts.length; i += 3) { const q = ((pts[i + 1] - y0) * w + pts[i] - x0) * 4, c = pal[pts[i + 2]]; px[q] = c[0]; px[q + 1] = c[1]; px[q + 2] = c[2]; px[q + 3] = 255; }
      return { rgba:px, w, h };
    } catch (e) { return null; }
  }
  const bosses = { 'Hammer Bros': 283, 'Croco 1': 496, 'Mack': 480, 'Pandorite': 279, 'Belome 1': 455, 'Bowyer': 486, 'Croco 2': 497,
    'Punchinello': 464, 'Booster': 502, 'Clown Bros': 448, 'Bundt': 450, 'King Calamari': 266, 'Hidon': 343, 'Johnny': 505, 'Yaridovich': 482,
    'Belome 2': 456, 'Jagger': 435, 'Jinx 1': 451, 'Jinx 2': 452, 'Jinx 3': 474, 'Culex': 511, 'Box Boy': 390, 'Mega Smilax': 263, 'Dodo': 312,
    'Birdo': 461, 'Valentina': 507, 'Czar Dragon': 476, 'Axem Rangers': 466, 'Magikoopa': 289, 'Boomer': 308, 'Exor': 489, 'Countdown': 454,
    'Cloaker Domino': 477, 'Clerk': 306, 'Manager': 332, 'Director': 370, 'Gunyolk': 307, 'Smithy': 490 };
  return {bosses, render:smrpgSprite};
})();
