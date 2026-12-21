import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInThisContext } from "node:vm";

const require = createRequire(import.meta.url);
const read = (name) => readFileSync(new URL(name, import.meta.url));
for (const module of ["core", "cross", "explorer-core", "nes-boss-core", "nes-discovery-core",
  "smrpg-art", "inventory-captures", "nes-layouts", "scene-captures", "snes-art-layouts", "snes-art-expansion", "nes-art-layouts", "nes-art-expansion", "ff1-battle-art", "dw1-art", "dw2-layouts", "dw2-art", "dw3-monster-layouts","dw3-art", "dw4-item-layouts", "dw4-monster-layouts", "dw4-art","dw-event-layouts","dw-combat-layouts","dw2-remaining-motion","dw3-remaining-motion","dw4-slime-motion","dw4-remaining-motion","dw4-necro-motion","dw-event-art","mario-nes-art","hub-rom-art"]) {
  runInThisContext(read(module + ".js").toString());
}
const counts = {
  smb1:32, smb2:42, smb3:32, tq:29, ff4:14, ff5:109, ff6:642, ffmq:64, ct:103, som:90, smrpg:38,
  smw:12, iog:36, sb:64, terra:20, eb:213, cvdx:18, mm7:28, mmx:16, mmx2:16, mmx3:26,
  ff1:148, glr:26, bm:10, crys:10, dw1:132, dw2:355, dw3:562, dw4:1189, cv1:11, cv2:27,
  cv3:10, mm1:12, mm2:22, mm3:20, mm4:21, mm5:19, mm6:19
};
assert.deepEqual(Object.keys(counts).sort(), ForgeCross.ids.filter(g=>!ForgeCross.crossIds.includes(g)).sort());
assert.equal(ForgeCross.ids.filter(g=>ForgeCross.profiles[g].nes).length,23);
assert.equal(ForgeCross.ids.filter(g=>!ForgeCross.profiles[g].nes).length,20);
assert.equal(await ForgeHubROMArt.identify(new Uint8Array(32768)),null);

// Optional paths are local cartridges. No ROM or decoded artwork is required
// to check the catalog, and neither is stored by this test.
for (const filename of process.argv.slice(2)) {
  const original=new Uint8Array(readFileSync(filename));
  const src=await ForgeHubROMArt.identify(original);
  assert.ok(src,"Unrecognized cartridge: "+filename);
  const nes=ForgeCross.profiles[src.game].nes;
  const wrapped=new Uint8Array(src.r.length+512+(nes?16:0));
  if(nes){wrapped.set(src.file.subarray(0,16));wrapped[6]|=4;}
  wrapped.set(src.r,wrapped.length-src.r.length);
  assert.equal((await ForgeHubROMArt.identify(wrapped))?.game,src.game);
  wrapped[wrapped.length-1]^=1;
  assert.equal(await ForgeHubROMArt.identify(wrapped),null);
  if(nes){
    const bad=src.file.slice();bad[6]^=16;
    assert.equal(await ForgeHubROMArt.identify(bad),null);
  }
  const progress=[];
  const assets=await ForgeHubROMArt.assets(src,{
    jsnes:require("./emu/jsnes/jsnes.min.js"),snes:require("./emu/core.js"),
    wasm:read("emu/snes9x.wasm"),checkpoint:async()=>{},onProgress:({count})=>progress.push(count)
  });
  assert.equal(assets.length,counts[src.game]);
  assert.deepEqual(progress,Array.from({length:assets.length},(_,i)=>i+1),"one monotonically increasing progress event per registered entry");
  assert.equal(new Set(assets.map(a=>a.id)).size,assets.length);
  for(const asset of assets){
    assert.ok(ForgeCross.validId(asset.id),asset.id);
    const pose=asset.render();
    assert.equal(pose.rgba.length,pose.w*pose.h*4,asset.id);
    assert.ok(pose.rgba.some((v,i)=>i%4===3&&v),asset.id);
  }
  console.log(src.game,assets.length,"named entries");
}
console.log("Hub catalog checks passed.");
