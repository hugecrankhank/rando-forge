// Characters: Samus drawn from a Super Metroid ROM (./sm-samus-sheet.js). Needs your own ROM, never kept here:
//   SM_ROM=/path/to/Super\ Metroid.sfc node v2/test-sm-samus.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('./sm-samus-sheet.js');
const path = process.env.SM_ROM;
if (!path) { console.log('skipped: set SM_ROM to your Super Metroid ROM'); process.exit(0); }
const rom = new Uint8Array(readFileSync(path)), info = S.read(rom);
let ok = 0, bad = 0; const t = (c, m) => (c ? ok++ : (bad++, console.log('FAIL', m)));
t(info.poses.length === 252, '252 poses');
t(info.poses.reduce((n, p) => n + p.frames, 0) > 1000, 'over a thousand frames');
t(info.poses.find((p) => p.pose === 0xB2).frames === 66, 'grapple swing: 66 frames');
t(info.palettes.power.length === 16 && info.palettes.varia.length === 16, 'three suits, 16 colours');
// every pose fits the cell
let out = 0; for (const p of info.poses) for (let f = 0; f < p.frames; f++) { const R = S.frame(rom, p.pose, f, { box: { x0: 64, y0: 64, w: 128, h: 128 } });
  for (let i = 0; i < R.px.length; i++) if (R.px[i]) { const x = i % 128 - 64, y = (i / 128 | 0) - 64; if (x < -S.BOX.x0 || x >= S.BOX.w - S.BOX.x0 || y < -S.BOX.y0 || y >= S.BOX.h - S.BOX.y0) out++; } }
t(out === 0, 'every frame inside the ' + S.BOX.w + '×' + S.BOX.h + ' cell (' + out + ' pixels outside)');
const run = S.frame(rom, 9, 3); t(run.px.some((v) => v), 'running frame has pixels');
console.log(ok + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
