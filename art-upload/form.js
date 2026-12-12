import { games, tiers, prefix, pickupPath, maxBytes } from './catalog.js';
const el = id => document.getElementById(id);
for (const [value, label] of Object.entries(games)) el('game').add(new Option(label, value));
for (const tier of tiers) el('tier').add(new Option(tier));
let previewUrl, readyFile, busy = false;
function refresh() {
  const path = pickupPath(el('game').value, el('tier').value, el('filename').value);
  el('destination').textContent = path ? 'rando-artwork-library/' + prefix + path : '';
  el('send').disabled = busy || !readyFile || !path;
}
for (const id of ['game','tier','filename']) el(id).addEventListener('input', () => {
  el('replace').checked = false;
  el('status').textContent = '';
  refresh();
});
el('png').addEventListener('change', async () => {
  const file = el('png').files[0];
  readyFile = null;
  el('replace').checked = false;
  el('status').textContent = '';
  el('preview').hidden = true;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  el('filename').value = file ? file.name.replace(/\.png$/i,'').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^[^a-z0-9]+/,'').slice(0,96) + '.png' : '';
  refresh();
  if (!file) return;
  if (file.size > maxBytes) { el('status').textContent = 'Choose a PNG of 4 MiB or less.'; return; }
  previewUrl = URL.createObjectURL(file);
  el('preview').src = previewUrl;
  try {
    await el('preview').decode();
    if (el('png').files[0] !== file) return;
    el('preview').hidden = false;
    readyFile = file;
    el('status').textContent = el('preview').naturalWidth + ' × ' + el('preview').naturalHeight + ' pixels';
    refresh();
  } catch { if (el('png').files[0] === file) el('status').textContent = 'The selected image could not be opened.'; }
});
el('upload').addEventListener('submit', async event => {
  event.preventDefault();
  if (el('send').disabled) return;
  const query = new URLSearchParams({game: el('game').value, tier: el('tier').value,
    filename: el('filename').value, replace: String(el('replace').checked)});
  busy = true;
  for (const control of el('upload').elements) control.disabled = true;
  el('status').textContent = 'Uploading…';
  try {
    const response = await fetch('./submit?' + query, {method:'POST', redirect:'error',
      headers:{'Content-Type':'image/png'}, body:readyFile});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Upload failed.');
    el('status').textContent = 'Saved ' + result.path + ' and verified its manifest entry.';
  } catch (error) {
    el('status').textContent = error instanceof TypeError ? 'Check your connection or reopen the uploader to sign in, then retry.' : error.message;
  } finally {
    busy = false;
    for (const control of el('upload').elements) control.disabled = false;
    el('replace').checked = false;
    refresh();
  }
});
