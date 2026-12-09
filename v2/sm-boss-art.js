/*
 * sm-boss-art.js: Super Metroid's bosses and mini-bosses as the game draws them, pulled from the player's own ROM
 * for artwork (trackers, maps). Nothing of the game is shipped: the ROM is played for a moment in a hidden Snes9x
 * (./emu/), straight into each boss's room through one of its doors, and the boss is taken from the picture the game
 * made: its sprites (in its own palettes, near its place) and, for the ones drawn on the second background layer,
 * that layer's tiles. The frame where the boss shows most is kept, cropped to it. Samus's energy is held up; nothing
 * is saved. Same way Rando Hub draws its tracker's bosses (Rando Hub sm-bosses.js).
 *
 *   ForgeSMBosses.LIST                 the bosses: { k, name, mini }
 *   ForgeSMBosses.capture(rom, onStep) → Promise of { k: ImageData-like {width,height,data} } (a boss missing:
 *                                        the ROM's room or enemy isn't the one we know, a hack)
 * Works in Node too (tests): ForgeSMBosses.capture(rom, onStep, Snes9xCoreFactory, wasmBytes).
 */
(function (root) {
  'use strict';
  // door: its address in bank $83 (into the room); room: $8F; id: enemy 0's header in $A0 (null: any)
  // bg: also the second background layer (bgRows: only its tiles in the boss's palettes); r: how far from the boss
  // its sprites go; step/tries: frames between pictures, how many; top: keep only the top part
  const BOSSES = [
    { k: 'kraid', name: 'Kraid', door: 0x91B6, room: 0xA59F, id: 0xE2BF, step: 300, tries: 6, bg: true, r: 140 },
    { k: 'phantoon', name: 'Phantoon', door: 0xA2AC, room: 0xCD13, id: 0xE4BF, step: 200, tries: 8, bg: true, r: 48 },
    { k: 'draygon', name: 'Draygon', door: 0xA924, room: 0xDA60, id: 0xDE3F, step: 200, tries: 10, bg: true, bgRows: true, r: 90 },
    { k: 'ridley', name: 'Ridley', door: 0x9A62, room: 0xB32E, id: 0xE17F, step: 60, tries: 25, bg: false, r: 110 },
    { k: 'bomb-torizo', name: 'Bomb Torizo', mini: true, door: 0x8BC2, room: 0x9804, id: null, step: 120, tries: 16, bg: false, r: 90, near: [-60, 0] },
    { k: 'spore-spawn', name: 'Spore Spawn', mini: true, door: 0x8D2A, room: 0x9DC7, id: null, step: 120, tries: 12, bg: true, bgRows: true, r: 90 },
    { k: 'crocomire', name: 'Crocomire', mini: true, door: 0x93D2, room: 0xA98D, id: null, step: 90, tries: 12, bg: true, r: 110, near: [-90, 0] },
    { k: 'botwoon', name: 'Botwoon', mini: true, door: 0xA774, room: 0xD95E, id: null, step: 60, tries: 20, bg: false, r: 120 },
    { k: 'golden-torizo', name: 'Golden Torizo', mini: true, door: 0x983A, room: 0xB283, id: null, step: 120, tries: 12, bg: false, r: 90, near: [-60, 0], romPal: true },
    { k: 'mother-brain', name: 'Mother Brain', mini: false, door: 0xAAC8, room: 0xDD58, id: null, step: 120, tries: 10, bg: false, r: 140, near: [-60, 0] },
  ];
  const pc = (r, b, a) => (r.length % 0x8000 === 512 ? 512 : 0) + (((b & 0x7F) << 15) | (a & 0x7FFF));
  const isSM = (r) => { const o = pc(r, 0x80, 0xFFC0); return r.length >= 0x300000 && String.fromCharCode.apply(null, r.subarray(o, o + 13)) === 'Super Metroid'; };
  function blocks(st) {
    const o = {}, txt = (a, b) => String.fromCharCode.apply(null, st.subarray(a, b)); let p = st.indexOf(10) + 1;
    while (p < st.length - 11) { const name = txt(p, p + 3), len = parseInt(txt(p + 4, p + 10), 10); if (isNaN(len)) break; o[name] = st.subarray(p + 11, p + 11 + len); p += 11 + len; }
    return o;
  }
  const later = () => new Promise((ok) => setTimeout(ok, 0));

  function grab(b, core, w, ROM) {
    const V = blocks(core.saveState()).VRA; if (!V) return null;
    const id = w[0xF78] | w[0xF79] << 8, H = pc(ROM, 0xA0, id), palPtr = ROM[H + 2] | ROM[H + 3] << 8, bank = ROM[H + 0xC], P = pc(ROM, bank, palPtr);
    const cg = w.subarray(0xC000, 0xC200), rows = [];
    for (let r = 0; r < 16; r++) { let ok = true; for (let i = 2; i < 32; i++) if (cg[r * 32 + i] !== ROM[P + i]) { ok = false; break; } if (ok) rows.push(r); }
    const Wd = 448, Ht = 416, px = new Uint8ClampedArray(Wd * Ht * 4), OX = 96, OY = 96;
    // (romPal: the boss's sprites in its own palette from the ROM, not the one on screen: the Golden Torizo sleeps in another)
    const put = (X, Y, ci) => { if (X < 0 || Y < 0 || X >= Wd || Y >= Ht) return; const c = b.romPal && ci >= 128 ? ROM[P + (ci & 15) * 2] | ROM[P + (ci & 15) * 2 + 1] << 8 : cg[ci * 2] | cg[ci * 2 + 1] << 8, o = (Y * Wd + X) * 4; px[o] = (c & 31) << 3 | (c & 31) >> 2; px[o + 1] = ((c >> 5) & 31) << 3 | ((c >> 5) & 31) >> 2; px[o + 2] = ((c >> 10) & 31) << 3 | ((c >> 10) & 31) >> 2; px[o + 3] = 255; };
    const tile = (ox, oy, addr, row, hf, vf) => {
      for (let y = 0; y < 8; y++) { const a = ((addr + y) * 2) & 0xFFFF, b0 = V[a], b1 = V[a + 1], b2 = V[(a + 16) & 0xFFFF], b3 = V[(a + 17) & 0xFFFF];
        for (let x = 0; x < 8; x++) { const s = 7 - x, c = ((b0 >> s) & 1) | (((b1 >> s) & 1) << 1) | (((b2 >> s) & 1) << 2) | (((b3 >> s) & 1) << 3); if (c) put(ox + (hf ? 7 - x : x), oy + (vf ? 7 - y : y), row * 16 + c); } }
    };
    const sx = (w[0xB5] | w[0xB6] << 8) & 511, sy = (w[0xB7] | w[0xB8] << 8) & 511;
    if (b.bg) {
      const sc = w[0x59], mb = (sc >> 2) << 10, base = (w[0x5D] >> 4) << 12;
      const at = (tx, ty) => { tx &= 63; ty &= 63; const q = (sc & 3) === 3 ? (tx >> 5) + (ty >> 5) * 2 : (sc & 3) === 1 ? tx >> 5 : (sc & 3) === 2 ? ty >> 5 : 0; const e = mb + q * 0x400 + (ty & 31) * 32 + (tx & 31); return V[(e * 2) & 0xFFFF] | V[(e * 2 + 1) & 0xFFFF] << 8; };
      const cnt = {}; let blank = 0, most = -1;
      for (let ty = 0; ty < 64; ty++) for (let tx = 0; tx < 64; tx++) { const k = at(tx, ty) & 0x3FF; cnt[k] = (cnt[k] || 0) + 1; if (cnt[k] > most) { most = cnt[k]; blank = k; } }
      const W2 = (sc & 1) ? 64 : 32, H2 = (sc & 2) ? 64 : 32;
      for (let ty = 0; ty < 29; ty++) for (let tx = 0; tx < 33; tx++) {
        const wd = at(((sx >> 3) + tx) % W2, ((sy >> 3) + ty) % H2);
        if ((wd & 0x3FF) === blank || (b.bgRows && rows.indexOf((wd >> 10) & 7) < 0)) continue;
        tile(OX + tx * 8 - (sx & 7), OY + ty * 8 - (sy & 7), base + (wd & 0x3FF) * 16, (wd >> 10) & 7, wd & 0x4000, wd & 0x8000);
      }
    }
    const oam = w.subarray(0x370, 0x370 + 544), obase = (w[0x52] & 7) << 13;
    const ex = (((w[0xF7A] | w[0xF7B] << 8) - (w[0x911] | w[0x912] << 8)) << 16) >> 16, ey = (((w[0xF7E] | w[0xF7F] << 8) - (w[0x915] | w[0x916] << 8)) << 16) >> 16;
    const used = {}; for (let i = 0; i < 128; i++) { const t0 = oam[i * 4 + 2] | (oam[i * 4 + 3] & 1) << 8, rr = 8 + ((oam[i * 4 + 3] >> 1) & 7); if (t0 >= 0x100 && oam[i * 4 + 1] < 224) used[rr] = (used[rr] || 0) + 1; }
    let objRows = rows.filter((r) => r >= 8 && used[r]);
    if (!objRows.length) { const top = Object.keys(used).sort((p, q) => used[q] - used[p])[0]; if (top) objRows = [+top]; }
    for (let i = 127; i >= 0; i--) {
      let x = oam[i * 4]; const y = oam[i * 4 + 1], t = oam[i * 4 + 2] | (oam[i * 4 + 3] & 1) << 8, a = oam[i * 4 + 3], hb = (oam[512 + (i >> 2)] >> ((i & 3) * 2)) & 3;
      if (hb & 1) x -= 256; if (y >= 224) continue;
      const row = 8 + ((a >> 1) & 7); if (t < 0x100 || objRows.indexOf(row) < 0) continue;
      const sz = hb & 2 ? 2 : 1, hf = a & 0x40, vf = a & 0x80;
      if (Math.abs(x + sz * 4 - ex) > b.r || Math.abs(y + sz * 4 - ey) > b.r) continue;
      for (let yy = 0; yy < sz; yy++) for (let xx = 0; xx < sz; xx++) {
        const tt = (t & 0x100) | ((t + xx + yy * 16) & 0xFF);
        tile(OX + x + (hf ? sz - 1 - xx : xx) * 8, OY + y + (vf ? sz - 1 - yy : yy) * 8, obase + tt * 16, row, hf, vf);
      }
    }
    let x0 = Wd, y0 = Ht, x1 = -1, y1 = -1, score = 0;
    for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) { const o = (y * Wd + x) * 4; if (px[o + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; score += px[o] + px[o + 1] + px[o + 2]; } }
    if (x1 < 0) return null;
    if (b.top) y1 = y0 + Math.round((y1 - y0) * b.top);
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1, data = new Uint8ClampedArray(cw * ch * 4);
    for (let y = 0; y < ch; y++) data.set(px.subarray(((y0 + y) * Wd + x0) * 4, ((y0 + y) * Wd + x1 + 1) * 4), y * cw * 4);
    return { img: { width: cw, height: ch, data }, score, id };
  }

  async function capture(ROM, onStep, Core, wasm) {
    if (!(ROM instanceof Uint8Array) || !isSM(ROM)) throw new Error('Not a Super Metroid ROM');
    const S = Core || root.Snes9xCore; if (!S) throw new Error('The emulator did not load');
    const bytes = wasm || new Uint8Array(await (await fetch(new URL('emu/snes9x.wasm', root.ForgeSMBosses.base).href)).arrayBuffer());
    const core = await S.create(bytes);
    core.load(new Uint8Array(ROM)); const w = core.wram(), res = {};
    const hold = () => { w[0x9C4] = 0xDB; w[0x9C5] = 5; w[0x9C2] = 0xDB; w[0x9C3] = 5; };
    const run = async (n) => { for (let i = 0; i < n; i++) { core.runFrame(0, 0); hold(); if (i % 40 === 39) await later(); } };
    onStep && onStep('Starting the game…');
    let f = 0;
    for (; f < 3000 && w[0x998] !== 8; f++) {
      if (w[0x998] === 0x1E) w[0x998] = 0x1F;
      core.runFrame(f % 30 < 3 ? (f % 60 < 30 ? 1 << S.BTN.START : 1 << S.BTN.A) : 0, 0);
      if (f % 40 === 39) await later();
    }
    if (w[0x998] !== 8) throw new Error('The game did not start');
    for (const b of BOSSES) {
      onStep && onStep(b.name + '…');
      w[0x78D] = b.door & 0xFF; w[0x78E] = b.door >> 8; w[0x998] = 0x0A;
      let n = 0; while (n++ < 900 && !(w[0x998] === 8 && (w[0x79B] | w[0x79C] << 8) === b.room)) await run(1);
      if (root.FORGE_BOSS_DEBUG) console.log(b.k, 'room', (w[0x79B] | w[0x79C] << 8).toString(16), 'state', w[0x998], 'enemy0', (w[0xF78] | w[0xF79] << 8).toString(16), 'enemies', w[0xE4E]);
      if ((w[0x79B] | w[0x79C] << 8) !== b.room) continue;
      if (b.id !== null && (w[0xF78] | w[0xF79] << 8) !== b.id) continue;
      // (some only show once woken or once the camera is near them: Samus moved next to them, every item taken)
      if (b.near) { for (let i = 0; i < 0x20; i++) w[0xD870 + i] = 0xFF; w[0x9A4] = 0x2F; w[0x9A5] = 0xF3; w[0x9A2] = 0x2F; w[0x9A3] = 0xF3; w[0x9A8] = 0x0F; w[0x9A9] = 0x10; w[0x9A6] = 0x0F; w[0x9A7] = 0x10; const exs = w[0xF7A] | w[0xF7B] << 8, eys = w[0xF7E] | w[0xF7F] << 8; w[0xAF6] = (exs + b.near[0]) & 255; w[0xAF7] = (exs + b.near[0]) >> 8 & 255; w[0xAFA] = (eys + b.near[1]) & 255; w[0xAFB] = (eys + b.near[1]) >> 8 & 255; await run(30); }
      let best = null;
      for (let k = 0; k < b.tries; k++) { await run(b.step); const g = grab(b, core, w, ROM); if (g && (!best || g.score > best.score)) best = g; }
      if (root.FORGE_BOSS_DEBUG) console.log(b.k, 'best', best && [best.img.width, best.img.height, best.score]);
      if (best && best.img.width >= 16 && best.img.height >= 16) res[b.k] = Object.assign(best.img, { enemy: best.id });
    }
    return res;
  }
  const api = { LIST: BOSSES.map(({ k, name, mini }) => ({ k, name, mini: !!mini })), capture, isSM, base: (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '' };
  root.ForgeSMBosses = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
