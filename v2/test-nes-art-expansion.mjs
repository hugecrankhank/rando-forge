// Optional user-supplied cartridges. No ROMs, art bytes or save states shipped.
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {runInThisContext} from "node:vm";
import {resolve,join} from "node:path";
for(const n of ["core","cross","explorer-core","nes-boss-core","nes-discovery-core","smrpg-art","inventory-captures","nes-layouts","scene-captures","snes-art-layouts","snes-art-expansion","nes-art-layouts","nes-art-expansion","ff1-battle-art","dw1-art","dw2-layouts","dw2-art","dw3-monster-layouts","dw3-art","dw4-item-layouts","dw4-monster-layouts","dw4-art","dw-event-layouts","dw-combat-layouts","dw2-remaining-motion","dw3-remaining-motion","dw4-slime-motion","dw4-remaining-motion","dw4-necro-motion","dw-event-art","hub-rom-art"])
  runInThisContext(readFileSync(new URL(n+".js",import.meta.url),"utf8"));
const A=ForgeNESArtExpansion,sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const refs=JSON.parse(readFileSync(new URL("../tests/nes-art-expansion/observed-reference-hashes.json",import.meta.url)));
const games=ForgeCross.ids.filter(id=>ForgeCross.profiles[id].nes&&!ForgeCross.crossIds.includes(id));
assert.deepEqual(Object.keys(ForgeNESArtLayouts).sort(),games.slice().sort());assert.equal(games.length,17);
for(const game of games) {
  assert.ok(ForgeNESArtLayouts[game].length);
  for(const row of ForgeNESArtLayouts[game]){
    const ref=refs[[game,row.group,row.label].join("/")];assert.ok(ref,game+" "+row.label);
    assert.ok(/^[0-9a-f]{64}$/.test(ref.sha256));
    assert.ok(row.colors.every(p=>p.length===4&&p.every(v=>Number.isInteger(v)&&v>=0&&v<64)));
  }
  await assert.rejects(ForgeHubROMArt.assets({game,r:new Uint8Array(65536),hash:"0".repeat(64)}),/revision/);
}
const html=readFileSync(new URL("index.html",import.meta.url),"utf8"),sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
const scripts=["nes-art-layouts.js","nes-art-expansion.js","ff1-battle-art.js","dw1-art.js","dw2-layouts.js","dw2-art.js","dw3-monster-layouts.js","dw3-art.js","dw4-item-layouts.js","dw4-monster-layouts.js","dw4-art.js","dw-event-layouts.js","dw-combat-layouts.js","dw2-remaining-motion.js","dw3-remaining-motion.js","dw4-slime-motion.js","dw4-remaining-motion.js","dw4-necro-motion.js","dw-event-art.js","hub-rom-art.js"];
assert.ok(scripts.every(n=>html.includes("./"+n)&&sw.includes("/v2/"+n)));
assert.ok(scripts.every((n,i)=>i===0||html.indexOf("./"+scripts[i-1])<html.indexOf("./"+n)));
console.log("17 NES profiles: metadata, revision rejection and page routing passed.");
const arg=process.argv.indexOf("--rom-dir");
if(arg<0){console.log("Real cartridge checks skipped: use --rom-dir with game-ID .nes files.");process.exit(0);}
const dir=resolve(process.argv[arg+1]);let total=0,matched=0;
async function verify(file,game,alternate=false){
  const input=new Uint8Array(readFileSync(join(dir,file))),hash=sha(input),src=await ForgeHubROMArt.identify(input);
  assert.equal(src?.game,game,file);
  const entries=[];A.add(game,src.r,(group,label,render)=>entries.push({group,label,render}));
  assert.equal(entries.length,ForgeNESArtLayouts[game].length);
  const keys=new Set();
  for(const a of entries){
    const key=[game,a.group,a.label].join("/"),ref=refs[key];assert.ok(!keys.has(key));keys.add(key);
    const q=a.render();assert.equal(q.w,ref.w,key);assert.equal(q.h,ref.h,key);assert.equal(q.rgba.length,q.w*q.h*4,key);
    assert.ok(q.rgba.every((v,i)=>i%4!==3||v===0||v===255));assert.ok(q.rgba.some((v,i)=>i%4===3&&v));
    const actual=sha(q.rgba);assert.equal(actual,ref.sha256,key);
    q.rgba.fill(0);assert.equal(sha(a.render().rgba),actual,key+" result isolation");
    if(alternate)assert.ok(ref.alternateRevisionReference,key);else matched++;
  }
  const changed=src.r.slice();changed[changed.length-1]^=1;
  await assert.rejects(ForgeHubROMArt.assets({...src,r:changed}),/revision/);
  await assert.rejects(ForgeHubROMArt.assets({...src,game:game==="mm1"?"mm2":"mm1"}),/revision/);
  const mapper=src.file.slice();mapper[6]^=16;assert.equal(await ForgeHubROMArt.identify(mapper),null);
  const trainer=new Uint8Array(src.file.length+512);trainer.set(src.file.subarray(0,16));trainer[6]|=4;trainer.set(src.r,528);
  assert.equal((await ForgeHubROMArt.identify(trainer)).hash,src.hash);trainer[trainer.length-1]^=1;
  assert.equal(await ForgeHubROMArt.identify(trainer),null);
  assert.equal(sha(input),hash,"input unchanged");total+=entries.length;
  console.log(game+(alternate?" alternate revision":""),entries.length,"reference hashes matched");
}
for(const game of games)await verify(game+".nes",game);
assert.equal(matched,Object.keys(refs).length);
if(existsSync(join(dir,"mm4-alt.nes")))await verify("mm4-alt.nes","mm4",true);
if(existsSync(join(dir,"cv1-alt.nes")))assert.equal(await ForgeHubROMArt.identify(new Uint8Array(readFileSync(join(dir,"cv1-alt.nes")))),null);
console.log(total,"real-cartridge reference checks;",matched,"distinct named layouts.");
