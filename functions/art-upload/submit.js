import { prefix, maxBytes, pickupPath } from '../../art-upload/catalog.js';

const manifestKey = prefix + 'manifest.json';
const reply = (status, body) => Response.json(body, {status, headers:{'Cache-Control':'no-store'}});
class UploadError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const bad = message => { throw new UploadError(400, message); };

function base64url(value) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
}
async function ownerSession(request, env) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token || !env.ART_ACCESS_AUD || !env.ART_ACCESS_ISSUER) return false;
  const [head, data, signature, extra] = token.split('.');
  if (!signature || extra !== undefined) return false;
  try {
    const parse = part => JSON.parse(new TextDecoder().decode(base64url(part)));
    const header = parse(head), claims = parse(data), now = Date.now() / 1000;
    if (header.alg !== 'RS256' || claims.iss !== env.ART_ACCESS_ISSUER ||
        !Array.isArray(claims.aud) || !claims.aud.includes(env.ART_ACCESS_AUD) ||
        typeof claims.exp !== 'number' || claims.exp <= now || claims.nbf > now || !claims.email) return false;
    const response = await fetch(env.ART_ACCESS_ISSUER + '/cdn-cgi/access/certs',
      {cf:{cacheEverything:true, cacheTtl:300}});
    if (!response.ok) return false;
    const keys = (await response.json()).keys;
    const jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
    if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', jwk, {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'}, false, ['verify']);
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, base64url(signature), new TextEncoder().encode(head + '.' + data));
  } catch { return false; }
}
const sha256 = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
  n => n.toString(16).padStart(2,'0')).join('');

async function readPng(request) {
  if (request.headers.get('Content-Type') !== 'image/png') bad('Choose a PNG file.');
  const tooBig = () => { throw new UploadError(413, 'Choose a PNG of 4 MiB or less.'); };
  if (Number(request.headers.get('Content-Length')) > maxBytes) tooBig();
  if (!request.body) bad('Choose a PNG file.');
  const reader = request.body.getReader(), chunks = [];
  let size = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) { await reader.cancel(); tooBig(); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.length; }
  const invalid = () => bad('The file is not a complete PNG.');
  const sig = [137,80,78,71,13,10,26,10];
  if (size < 45 || !sig.every((n,i) => n === bytes[i])) invalid();
  const view = new DataView(bytes.buffer);
  let idat = false, end = false;
  for (let p = 8; p < size;) {
    if (size-p < 12) invalid();
    const length = view.getUint32(p), next = p + 12 + length;
    if (next > size) invalid();
    const type = String.fromCharCode(...bytes.subarray(p+4,p+8));
    if (p === 8 && (type !== 'IHDR' || length !== 13)) invalid();
    if (p !== 8 && type === 'IHDR') invalid();
    let crc = -1;
    for (let j=p+4; j<next-4; j++) {
      crc ^= bytes[j];
      for (let bit=0; bit<8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    if (((~crc) >>> 0) !== view.getUint32(next-4)) invalid();
    if (type === 'IDAT' && length) idat = true;
    if (type === 'IEND') { if (length || next !== size) invalid(); end = true; }
    p = next;
  }
  const width = view.getUint32(16), height = view.getUint32(20);
  if (!idat || !end || !width || !height || width > 4096 || height > 4096) invalid();
  return {bytes, width, height};
}

async function readManifest(bucket) {
  const obj = await bucket.get(manifestKey);
  if (!obj) throw new UploadError(503, 'The library manifest is unavailable.');
  const data = await obj.json();
  if (data.object_prefix !== prefix || !Array.isArray(data.files))
    throw new UploadError(503, 'The library manifest has an unexpected format.');
  return {obj, data};
}

export async function savePickup(bucket, path, png, replace) {
  const {bytes, width, height} = png;
  const digest = await sha256(bytes), key = prefix + path;
  const fields = {path, size:bytes.length, sha256:digest, width, height};
  let snapshot = await readManifest(bucket);
  const previous = await bucket.get(key);
  let version = previous?.version;
  const oldHash = previous ? await sha256(await previous.arrayBuffer()) : null;
  if (oldHash !== digest) {
    if (previous && !replace) throw new UploadError(409, 'This filename exists. Select Replace to change its artwork.');
    const obj = await bucket.put(key, bytes, {onlyIf:previous ? {etagMatches:previous.etag} : new Headers({'If-None-Match':'*'}),
      httpMetadata:{contentType:'image/png'}, sha256:digest});
    if (!obj) throw new UploadError(409,'Another upload changed this path. Review it and retry.');
    version = obj.version;
  }
  // Conditional manifest writes preserve concurrent edits to other pickups; an identical retry repairs an interrupted write.
  for (let attempt = 0; attempt < 8; attempt++) {
    if ((await bucket.head(key))?.version !== version)
      throw new UploadError(409,'Another upload changed this PNG. Review it before retrying.');
    const files = snapshot.data.files;
    const i = files.findIndex(f => f.path === path);
    if (i >= 0 && Object.entries(fields).every(([k,v]) => files[i][k] === v)) return fields;
    const entry = {...fields, source:'Rando Forge uploader'};
    if (i < 0) files.push(entry); else files[i] = entry;
    const saved = await bucket.put(manifestKey, JSON.stringify(snapshot.data), {
      onlyIf:{etagMatches:snapshot.obj.etag}, httpMetadata:{contentType:'application/json'}
    });
    if (saved) {
      if ((await bucket.head(key))?.version === version) return fields;
      throw new UploadError(409,'Another upload changed this PNG. Review it before retrying.');
    }
    snapshot = await readManifest(bucket);
  }
  throw new UploadError(503,'The manifest is busy. Retry the same PNG to finish indexing it.');
}

export async function onRequestPost({request,env}) {
  const url = new URL(request.url);
  if (request.headers.get('Origin') !== url.origin || !(await ownerSession(request, env)))
    return reply(403,{error:'Open the Forge uploader and sign in with the owner account.'});
  if (!env.ARTWORK_LIBRARY) return reply(503,{error:'The artwork library is unavailable.'});
  try {
    const q = url.searchParams, path = pickupPath(q.get('game'), q.get('tier'), q.get('filename') || '');
    if (!path) bad('Select a supported game and tier. Use a lowercase PNG filename with letters, numbers, hyphens or underscores.');
    const result = await savePickup(env.ARTWORK_LIBRARY, path, await readPng(request), q.get('replace') === 'true');
    return reply(200,result);
  } catch (error) {
    return reply(error.status || 503,{error:error.status ? error.message : 'Upload could not finish. Retry the same PNG to verify the file and its manifest entry.'});
  }
}
