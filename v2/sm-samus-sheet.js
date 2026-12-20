/*
 * Super Metroid: Samus, drawn the way the game draws her, from a Super Metroid ROM (the player's own, with a sprite in it
 * or not). Nothing of the game is in this file: every picture, colour and table is read from the ROM it's given.
 *
 * How the game does it (checked against the game itself, Dec 2026):
 *  - Pose ($0A1C) and frame ($0A96). $92:D94E[pose] → 4 bytes a frame: top table, top entry, bottom table, bottom entry
 *    (bottom table $FF: none). Top: $92:D91E[table] + entry × 7; bottom: $92:D938[table] + entry × 7. Each entry is a
 *    long address and two sizes: the first part goes to VRAM $6000 (top) / $6080 (bottom), the rest to $6100 / $6180.
 *    (So object tiles $00-$07 and $10-$17 are the top's, $08-$0F and $18-$1F the bottom's.)
 *  - Spritemaps: $92:9263[pose] + frame (top), $92:945D[pose] + frame (bottom) → $92:808D[index] → count, then 5 bytes
 *    each: X (9 bits signed; bit 15: 16×16), Y (signed byte), tile and attributes (flips in bits 14-15).
 *    The top's are put in OAM first, so they're in front of the bottom's.
 *  - The game skips the bottom half for a few kinds of movement ($90:864E: morph ball, some spins and transitions).
 *    With SpriteSomething's Samus engine (the .rdc sprites, SMZ3's) that table always draws it; the plain game's rules
 *    are kept here for the game's own Samus.
 *  - Frames in a pose: $91:B010[pose] → the frames' delays, up to the first instruction ($F0 and up).
 *  - Colours: $9B:9400 (Power Suit), $9B:9520 (Varia), $9B:9800 (Gravity): 16 colours each, colour 0 clear.
 *
 *   SmSamus.read(rom)                      → { poses: [{ pose, frames, name }], palettes: { power, varia, gravity } }
 *   SmSamus.frame(rom, pose, frame, opts?) → { w, h, x0, y0, px: Uint8Array (0 = clear, 1-15 colours) } | null
 *   SmSamus.sheet(rom, opts?)              → { canvas-free sheet: w, h, px, cells: [{ pose, frame, x, y }], cell }
 */
(function (root) {
  'use strict';
  function off(rom, bank, addr) {
    const b = bank & 0x7F, o = b * 0x8000 + (addr & 0x7FFF);
    if ((addr & 0xFFFF) < 0x8000 || o >= rom.length) return -1;
    return o;
  }
  const u8 = (rom, bank, addr) => { const o = off(rom, bank, addr); return o < 0 ? 0 : rom[o]; };
  const u16 = (rom, bank, addr) => u8(rom, bank, addr) | u8(rom, bank, addr + 1) << 8;

  function isSm(rom) {
    if (!rom || rom.length < 0x300000) return false;
    let t = ''; for (let i = 0; i < 13; i++) t += String.fromCharCode(rom[0x7FC0 + i]);
    return t === 'Super Metroid';
  }
  // a header (512 bytes) off, if there is one
  function plain(rom) { return rom.length % 0x8000 === 0x200 ? rom.subarray(0x200) : rom; }

  // the engine's: its bottom-half table draws every pose's ($90:864E all $8686, "draw it")
  function engine(rom) {
    for (let i = 0; i < 28; i++) if (u16(rom, 0x90, 0x864E + 2 * i) !== u16(rom, 0x90, 0x864E)) return false;
    return true;
  }
  // the plain game's rules for the bottom half ($90:864E's handlers, by movement type; see above)
  function bottomShown(rom, pose, f, eng) {
    if (eng) return true;
    const h = u16(rom, 0x90, 0x864E + 2 * u8(rom, 0x91, 0xB629 + pose * 8 + 1));
    switch (h) {
      case 0x8686: return true;
      case 0x8688: return false;
      case 0x868D: return true;   // (pose 0 also adds one tile of its own: the visor, left out here)
      case 0x86C6: return pose === 0x81 || pose === 0x82 || pose === 0x1B || pose === 0x1C || f === 0 || f >= 0x0B;
      case 0x86EE: return !((pose === 0xD7 || pose === 0xD8) && f < 3);
      case 0x870C: return pose >= 0xF1 ? true : pose >= 0xDB ? (pose < 0xDD ? f === 0 : f === 2) : [0x35, 0x36, 0x3B, 0x3C].includes(pose);
      case 0x874C: return !((pose === 0x65 || pose === 0x66) && f >= 1);
      case 0x8768: return f < 3 || f >= 0x0D;
      case 0x877C: return f < 2 || f >= 9;
      case 0x8790: return pose >= 0xCF ? !((pose === 0xE8 || pose === 0xE9) && f < 2) : !(pose === 0xCB || pose === 0xCC);
      default: return true;
    }
  }

  const POSES = 0xFC;
  function framesOf(rom, pose) {
    const p = u16(rom, 0x91, 0xB010 + pose * 2); let n = 0;
    while (n < 128 && u8(rom, 0x91, p + n) < 0xF0) n++;
    return n;
  }
  function palette(rom, addr) {
    const out = [];
    for (let i = 0; i < 16; i++) { const c = u16(rom, 0x9B, addr + 2 * i); out.push([(c & 31) << 3 | (c & 31) >> 2, (c >> 5 & 31) << 3 | (c >> 5 & 31) >> 2, (c >> 10 & 31) << 3 | (c >> 10 & 31) >> 2]); }
    return out;
  }
  function read(rom) {
    rom = plain(rom);
    if (!isSm(rom)) throw new Error('That isn’t a Super Metroid ROM.');
    const poses = [];
    for (let p = 0; p < POSES; p++) { const n = framesOf(rom, p); if (n) poses.push({ pose: p, frames: n, facing: u8(rom, 0x91, 0xB629 + p * 8) === 4 ? 'left' : u8(rom, 0x91, 0xB629 + p * 8) === 8 ? 'right' : '' }); }
    return { poses, engine: engine(rom), palettes: { power: palette(rom, 0x9400), varia: palette(rom, 0x9520), gravity: palette(rom, 0x9800) } };
  }

  // VRAM's Samus tiles ($6000-$63FF: object tiles $00-$3F) for one frame
  function tiles(rom, pose, f) {
    const v = new Uint8Array(0x40 * 32), base = u16(rom, 0x92, 0xD94E + pose * 2) + f * 4;
    const put = (table, entry, t1, t2, list) => {
      if (table === 0xFF) return;
      const e = u16(rom, 0x92, list + table * 2) + entry * 7;
      const a = u16(rom, 0x92, e), bank = u8(rom, 0x92, e + 2), n1 = u16(rom, 0x92, e + 3), n2 = u16(rom, 0x92, e + 5);
      for (let i = 0; i < n1 && t1 * 32 + i < v.length; i++) v[t1 * 32 + i] = u8(rom, bank, a + i);
      for (let i = 0; i < n2 && t2 * 32 + i < v.length; i++) v[t2 * 32 + i] = u8(rom, bank, a + n1 + i);
    };
    put(u8(rom, 0x92, base), u8(rom, 0x92, base + 1), 0x00, 0x10, 0xD91E);
    put(u8(rom, 0x92, base + 2), u8(rom, 0x92, base + 3), 0x08, 0x18, 0xD938);
    return v;
  }
  function spritemap(rom, index) {
    const p = u16(rom, 0x92, 0x808D + index * 2), n = u16(rom, 0x92, p), out = [];
    if (n > 64) return out;
    for (let i = 0; i < n; i++) {
      const e = p + 2 + i * 5, xw = u16(rom, 0x92, e), at = u16(rom, 0x92, e + 3);
      let y = u8(rom, 0x92, e + 2); if (y >= 128) y -= 256;
      let x = xw & 0x1FF; if (x >= 256) x -= 512;
      out.push({ x, y, big: !!(xw & 0x8000), tile: at & 0x1FF, h: !!(at & 0x4000), v: !!(at & 0x8000) });
    }
    return out;
  }
  // a 4bpp tile's pixel
  function texel(vram, t, x, y) {
    t &= 0x3F; const o = t * 32 + y * 2;
    const b = 7 - x;
    return (vram[o] >> b & 1) | (vram[o + 1] >> b & 1) << 1 | (vram[o + 16] >> b & 1) << 2 | (vram[o + 17] >> b & 1) << 3;
  }
  // one frame: Samus's position is (0, 0); x0/y0 say where that is in the picture
  const BOX = { x0: 32, y0: 36, w: 64, h: 72 };   // (every pose of the game's fits: X -32…31, Y -32…34)
  function frame(rom, pose, f, opts) {
    rom = plain(rom);
    const eng = engine(rom), box = Object.assign({}, BOX, opts && opts.box);
    const vram = tiles(rom, pose, f), px = new Uint8Array(box.w * box.h);
    const top = spritemap(rom, u16(rom, 0x92, 0x9263 + pose * 2) + f);
    const bot = bottomShown(rom, pose, f, eng) ? spritemap(rom, u16(rom, 0x92, 0x945D + pose * 2) + f) : [];
    // OAM order: the top's first (in front), so the bottom's are drawn first here, last entry first
    const all = top.concat(bot);
    for (let k = all.length - 1; k >= 0; k--) {
      const s = all[k], n = s.big ? 16 : 8;
      for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
        const sx = s.h ? n - 1 - xx : xx, sy = s.v ? n - 1 - yy : yy;
        const t = s.tile + (sx >> 3) + (sy >> 3) * 16, c = texel(vram, t, sx & 7, sy & 7);
        if (!c) continue;
        const X = box.x0 + s.x + xx, Y = box.y0 + s.y + yy;
        if (X < 0 || Y < 0 || X >= box.w || Y >= box.h) continue;
        px[Y * box.w + X] = c;
      }
    }
    return { w: box.w, h: box.h, x0: box.x0, y0: box.y0, px };
  }
  // every pose's frames in rows: one row a pose
  function sheet(rom, opts) {
    rom = plain(rom);
    const info = read(rom), cell = (opts && opts.cell) || BOX, cols = info.poses.reduce((m, p) => Math.max(m, p.frames), 0);
    const w = cols * cell.w, h = info.poses.length * cell.h, px = new Uint8Array(w * h), cells = [];
    info.poses.forEach((p, r) => {
      for (let f = 0; f < p.frames; f++) {
        const fr = frame(rom, p.pose, f, { box: cell });
        for (let y = 0; y < cell.h; y++) px.set(fr.px.subarray(y * cell.w, (y + 1) * cell.w), (r * cell.h + y) * w + f * cell.w);
        cells.push({ pose: p.pose, frame: f, x: f * cell.w, y: r * cell.h });
      }
    });
    return { w, h, px, cells, cell, info };
  }
  const api = { read, frame, sheet, isSm, plain, engine, BOX };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SmSamus = api;
})(typeof window !== 'undefined' ? window : globalThis);
