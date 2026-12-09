// Rando Forge offline support: keeps the app's own files so it opens without a connection.
// Bump VERSION whenever a file changes so players get the update, and set the same number in
// <meta name="app-version"> in v2/index.html (the Updates button compares against it).
const VERSION="rando-forge-2.1.19";
const FILES=["/","/v2/","/manifest.webmanifest","/fonts/PressStart2P-Regular.ttf","/icons/icon-192.png","/icons/favicon-32.png","/v2/ARTIST-WORKFLOW.md","/v2/app.js","/v2/sm-boss-art.js","/v2/boss-art-ui.js","/v2/emu/core.js","/v2/emu/snes9x.wasm","/v2/frames.js","/v2/artist-core.js","/v2/artist-workbench.js","/v2/core.js","/v2/cross.js","/v2/hub.css","/v2/hub.js","/v2/index.html","/v2/move.js","/v2/cycle.js","/v2/game-colours.js","/v2/rom-library.js","/v2/native-workbench.js","/v2/native.js","/v2/preview-scenes.js","/v2/preview-scenes/alttp-river.png","/v2/preview-scenes/m1-brinstar.png","/v2/preview-scenes/m1-start.png","/v2/preview-scenes/sm-crateria.png","/v2/preview-scenes/z1-forest.png","/v2/preview-scenes/z1-rocks.png","/v2/preview-scenes/z2-overworld.png","/v2/preview-scenes/z2-palace.png","/v2/quick.js","/v2/scale-core.js","/v2/scale-workbench.js","/v2/scene-core.js","/v2/scene-preview.js","/v2/selection.js","/v2/workspace.js","/v2/explorer-core.js","/v2/extraction-layouts.js","/v2/explorer.js","/v2/explorer.css","/v2/nes-boss-core.js","/v2/nes-boss-ui.js"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==VERSION).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
// Network first (so updates show up straight away), the saved copy when offline.
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET"||new URL(r.url).origin!==location.origin)return;
  e.respondWith(fetch(r).then(res=>{if(res.ok){const copy=res.clone();caches.open(VERSION).then(c=>c.put(r,copy))}return res})
    .catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match(r.mode==="navigate"?"/v2/":r))))});
