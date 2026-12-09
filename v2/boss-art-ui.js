'use strict';
// Super Metroid boss art in the ROM tab: the bosses and mini-bosses drawn from the source ROM (./sm-boss-art.js),
// each one to open in the Bigger art editor or download as a PNG. Shown when the source ROM is Super Metroid.
(function () {
  const $ = (id) => document.getElementById(id);
  const anchor = $('native-open-status'); if (!anchor || !window.ForgeSMBosses) return;
  const box = document.createElement('div'); box.id = 'boss-art'; box.className = 'stack boss-art'; box.hidden = true;
  box.innerHTML = '<strong>Super Metroid boss art</strong>' +
    '<p class="sub">Kraid, Phantoon, Draygon, Ridley, Mother Brain and the mini-bosses, as the game draws them. They’re pulled by playing your ROM for a few seconds out of sight (nothing is saved or uploaded). Bosses are made of many pieces and background layers, so they’re art only: open one in the Bigger art editor or download it for trackers and maps.</p>' +
    '<div class="row"><button type="button" class="primary" id="boss-art-go">Extract boss art</button></div>' +
    '<p class="sub" id="boss-art-status" role="status" aria-live="polite"></p><div class="boss-art-grid" id="boss-art-grid"></div>';
  anchor.after(box);
  const css = document.createElement('style');
  css.textContent = '.boss-art{border-top:1px solid var(--line);padding-top:12px;margin-top:6px}.boss-art-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}' +
    '.boss-card{background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:8px;display:grid;gap:6px;align-content:start}.boss-card .pic{display:grid;place-items:center;min-height:110px;background:#0b0f16;border-radius:6px}' +
    '.boss-card canvas{image-rendering:pixelated;max-width:100%;max-height:150px}.boss-card .row{gap:6px;flex-wrap:wrap}.boss-card button{font-size:12px;padding:6px 8px}';
  document.head.appendChild(css);
  let pics = {}, busy = false;
  const status = (t) => { $('boss-art-status').textContent = t; };
  function show() { const c = window.ForgeNative && ForgeNative.loaded('src'); box.hidden = !(c && c.game === 'sm'); }
  addEventListener('forge-native-loaded', () => { pics = {}; $('boss-art-grid').replaceChildren(); status(''); show(); });
  function canvasOf(p) { const c = document.createElement('canvas'); c.width = p.width; c.height = p.height; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0); return c; }
  function render() {
    const grid = $('boss-art-grid'); grid.replaceChildren();
    for (const b of ForgeSMBosses.LIST) {
      const p = pics[b.k], card = document.createElement('div'); card.className = 'boss-card';
      const title = document.createElement('strong'); title.textContent = b.name + (b.mini ? ' (mini-boss)' : ''); card.append(title);
      const pic = document.createElement('div'); pic.className = 'pic';
      if (p) pic.append(canvasOf(p)); else { const s = document.createElement('span'); s.className = 'sub'; s.textContent = 'Not found in this ROM'; pic.append(s); }
      card.append(pic);
      if (p) {
        const size = document.createElement('span'); size.className = 'sub'; size.textContent = p.width + '×' + p.height; card.append(size);
        const row = document.createElement('div'); row.className = 'row';
        const open = document.createElement('button'); open.type = 'button'; open.className = 'primary'; open.textContent = 'Open in Bigger art editor';
        open.onclick = async () => {
          try { if (!window.ForgeScaleEditor) throw Error('The Bigger art editor did not load. Reload this page.');
            await ForgeScaleEditor.start({ sourceGame: 'sm', targetGame: 'sm', item: 'boss-' + b.k, display: 'tracker' }, { w: p.width, h: p.height, rgba: new Uint8ClampedArray(p.data) }, [], 1);
            status('Opened ' + b.name + ' (' + p.width + '×' + p.height + ') in the Bigger art editor.');
          } catch (e) { status(e.message || String(e)); }
        };
        const dl = document.createElement('button'); dl.type = 'button'; dl.textContent = 'Download PNG';
        dl.onclick = () => canvasOf(p).toBlob((blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sm_' + b.k.replace(/-/g, '_') + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
        row.append(open, dl); card.append(row);
      }
      grid.append(card);
    }
  }
  $('boss-art-go').addEventListener('click', async () => {
    if (busy) return; const rom = window.ForgeNative && ForgeNative.romBytes('src'); if (!rom) { status('Load a Super Metroid ROM as the source first.'); return; }
    busy = true; $('boss-art-go').disabled = true;
    try {
      if (!window.Snes9xCore) await new Promise((ok, bad) => { const s = document.createElement('script'); s.src = new URL('emu/core.js', ForgeSMBosses.base).href; s.onload = ok; s.onerror = () => bad(Error('The emulator did not load')); document.head.appendChild(s); });
      pics = await ForgeSMBosses.capture(rom, (t) => status('Playing the game out of sight: ' + t));
      const n = Object.keys(pics).length; status(n + ' of ' + ForgeSMBosses.LIST.length + ' bosses pulled from your ROM.'); render();
    } catch (e) { status('Couldn’t pull the boss art: ' + (e.message || e)); }
    finally { busy = false; $('boss-art-go').disabled = false; }
  });
  show();
})();
