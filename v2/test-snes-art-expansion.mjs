// Original test vectors + optional user-supplied cartridges. Never writes ROMs or artwork.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {runInThisContext} from 'node:vm';
for(const n of ["core","cross","native","explorer-core","nes-boss-core","nes-discovery-core","smrpg-art","inventory-captures","nes-layouts","scene-captures","snes-art-layouts","snes-art-expansion","nes-art-layouts","nes-art-expansion","ff1-battle-art","dw1-art","dw2-layouts","dw2-art","dw3-monster-layouts","dw3-art","dw4-item-layouts","dw4-monster-layouts","dw4-art","dw-event-layouts","dw-combat-layouts","dw2-remaining-motion","dw3-remaining-motion","dw4-slime-motion","dw4-remaining-motion","dw4-necro-motion","dw-event-art","hub-rom-art"])
  runInThisContext(readFileSync(new URL(n+".js",import.meta.url),"utf8"));
const A=ForgeSNESArt, b=(...xs)=>Uint8Array.of(...xs), eq=(a,o)=>assert.deepEqual(Array.from(a),o);
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
eq(A.x1Rle(b(0x41,0xaa,0x55,0x33),0,8),[170,85,170,170,170,170,170,51]);
eq(A.x1Rle(b(0,9,255,1,1,2,3,4,5,6,7,8),0,16),[9,9,9,9,9,9,9,9,1,2,3,4,5,6,7,8]);
assert.throws(()=>A.x1Rle(b(1,9),0,8),/outside/);
assert.throws(()=>A.x1Rle(b(0,9),0,7),/length/);
eq(A.x2Lz(b(0x40,0x95,0x14,1),0,6),Array(6).fill(0x95));
eq(A.x2Lz(b(0,1,2,3,4,5,6,7,8,0,9),0,9),[1,2,3,4,5,6,7,8,9]);
assert.throws(()=>A.x2Lz(b(0x80,4,1),0,1),/copy/);
assert.throws(()=>A.x2Lz(b(0x40,1,8,0),0,3),/copy/);
assert.throws(()=>A.x2Lz(b(0),0,1),/outside/);
assert.throws(()=>A.x2Lz(b(0),0,65537),/length/);
eq(A.smwLz(b(1,1,2,0x22,7,0x43,8,9,0x62,10,0x83,0,0,255),0,16),[1,2,7,7,7,8,9,8,9,10,11,12,1,2,7,7]);
eq(A.smwLz(b(0xe4,39,0x42,255),0,40),Array(40).fill(0x42));
assert.throws(()=>A.smwLz(b(0x80,0,0,255),0,1),/copy/);
assert.throws(()=>A.smwLz(b(0x25,7,255),0,4),/command/);
assert.throws(()=>A.smwLz(b(255),0,1),/Incomplete/);
assert.throws(()=>A.smwLz(b(1,9),0,2),/outside/);
eq(A.terraLz(b(0,2,0,0x31,0xa0,0x32,0,0,0),0),[0x31,0x32]);
eq(A.terraLz(b(0,3,0,0x52,0x04,0xff,0,0,0),0),[0x52,0x52,0x52]);
eq(A.terraLz(b(0,5,0,0x64,0x50,0xff,0xfa,0,0,0),0),[0x64,0x64,0x64,0x64,0x64]);
assert.throws(()=>A.terraLz(b(1,1,0,0x31),0),/header/);
assert.throws(()=>A.terraLz(b(0,2,0,0x31,0x40,0,0,0),0),/Incomplete/);
assert.throws(()=>A.terraLz(b(0,3,0,0x31,0,0xfe),0),/copy/);
assert.throws(()=>A.terraLz(b(0,1,0,0x31,0x80,0x32),0),/overflow/);
assert.throws(()=>A.terraLz(b(0,1,0,0x31),0),/outside/);
const eight=[1,2,3,4,5,6,7,8];
eq(A.ctLz(b(9,0,0,...eight,0),0),eight);
eq(A.ctLz(b(10,0,2,0xaa,1,0,2,3,4,5,6,7,0xc0),0),[170,170,170,170,2,3,4,5,6,7]);
eq(A.ctLz(b(9,0,0,...eight,2,18,0,2,0x77,1,0,0),0),[...eight,119,119,119,119]);
assert.throws(()=>A.ctLz(b(9,0,0,...eight,0),0,7),/limit/);
assert.throws(()=>A.ctLz(b(3,0,1,1,0,0),0),/copy/);
assert.throws(()=>A.ctLz(b(9,0,0,1),0),/outside/);
assert.throws(()=>A.ctLz(b(2,0,0,1,0),0),/Truncated/);
assert.equal(A.loROM(0x808000),0);assert.equal(A.loROM(0x86fa01),0x37a01);
assert.equal(A.hiROM(0xe42000),0x242000);
assert.throws(()=>A.loROM(0x800001));assert.throws(()=>A.hiROM(0xbfffff));
const counts={cvdx:{Characters:17},terra:{Characters:20},mmx:{Characters:3,Enemies:3,HUD:1,Bosses:1,"Boss portraits":8},mmx3:{Characters:6,HUD:2,Items:1,Enemies:1,Bosses:8,"Boss portraits":8},mm7:{Characters:9,Enemies:4,Bosses:1,Objects:1,HUD:1,"Boss portraits":8,Items:4},mmx2:{Characters:4,Enemies:2,Items:2,"Boss portraits":8},ct:{Portraits:7,Characters:7,Enemies:56,Bosses:23,"Equipment menu icons":10},smw:{"Power-ups":5,Characters:2,Enemies:4,Bosses:1}};
const pinned={cvdx:"367725a149a471411e4f72ad77603b61fb101c9cab4521be5647e13708cc97ba",terra:"93ba50d853e98e1ca227a2ca72389c0e3ac18d6b50c946b3f618c16c2d3edd38",mmx:"b8f70a6e7fb93819f79693578887e2c11e196bdf1ac6ddc7cb924b1ad0be2d32",mmx3:"65b03268afac296330e8ff8d60dd0825879e13ed658b37713c034a3bd074f1d7",mm7:"a255fec32453739903a1954149f19bc9658f4a415600b44badf1d4e5e13a16f9",mmx2:"f3246755f608a1e1dc9c848b61da3b824c7853b29b3be40df6fc7f2793a887ed",ct:"06d1c2b06b716052c5596aaa0c2e5632a027fee1a9a28439e509f813c30829a9",smw:"0838e531fe22c077528febe14cb3ff7c492f1f5fa8de354192bdff7137c27f5b"};
for (const game of Object.keys(pinned)){
  const wrong=new Uint8Array(32768);
  assert.equal(await ForgeHubROMArt.identify(wrong),null);
  await assert.rejects(ForgeHubROMArt.assets({game,r:wrong,hash:pinned[game]}),/revision/);
}
assert.deepEqual(ForgeCross.crossIds.slice().sort(),["alttp","m1","sm","z1","z2"]);
const html=readFileSync(new URL("index.html",import.meta.url),"utf8"),sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
const scripts=["snes-art-layouts.js","snes-art-expansion.js","nes-art-layouts.js","nes-art-expansion.js","ff1-battle-art.js","dw1-art.js","dw2-layouts.js","dw2-art.js","dw3-monster-layouts.js","dw3-art.js","dw4-item-layouts.js","dw4-monster-layouts.js","dw4-art.js","dw-event-layouts.js","dw-combat-layouts.js","dw2-remaining-motion.js","dw3-remaining-motion.js","dw4-slime-motion.js","dw4-remaining-motion.js","dw4-necro-motion.js","dw-event-art.js","hub-rom-art.js"];
assert.ok(scripts.every(name=>html.includes('./'+name)&&sw.includes('/v2/'+name)));
assert.ok(scripts.every((name,i)=>i===0||html.indexOf("./"+scripts[i-1])<html.indexOf("./"+name)));
console.log("Synthetic decompression, pointer, revision rejection and original five-game routing checks passed.");
const arg=process.argv.indexOf("--rom-dir");
if(arg===-1){console.log("Eight real-cartridge profiles skipped: supply --rom-dir containing mmx.smc, mmx2.smc, mmx3.smc, mm7.smc, ct.sfc, smw.sfc, cvdx.smc, terra.smc.");process.exit(0);}
const dir=resolve(process.argv[arg+1]), expected=JSON.parse(readFileSync(new URL("../tests/snes-art-expansion/observed-reference-hashes.json",import.meta.url),"utf8"));
const files={cvdx:"cvdx.smc",terra:"terra.smc",mmx:"mmx.smc",mmx3:"mmx3.smc",mm7:"mm7.smc",mmx2:"mmx2.smc",ct:"ct.sfc",smw:"smw.sfc"};
let observations=0, total=0;
for(const [game,file] of Object.entries(files)){
  const input=new Uint8Array(readFileSync(join(dir,file))),before=sha(input);
  const src=await ForgeHubROMArt.identify(input);assert.equal(src.game,game);assert.equal(src.hash,pinned[game]);
  const headered=new Uint8Array(src.r.length+512);headered.set(src.r,512);
  assert.equal((await ForgeHubROMArt.identify(headered)).game,game);
  headered[headered.length-1]^=1;assert.equal(await ForgeHubROMArt.identify(headered),null);
  const changed=src.r.slice();changed[changed.length-1]^=1;
  await assert.rejects(ForgeHubROMArt.assets({...src,r:changed}),/revision/);
  await assert.rejects(ForgeHubROMArt.assets({...src,game:game==="ct"?"smw":"ct"}),/revision/);
  // No emulator object is passed to the adapter. Determinism across fresh extraction sessions.
  const read = async () => {
    if(game!=="cvdx")return ForgeHubROMArt.assets(src);
    const entries=[];
    A.cvdx(src.r,(group,label,render)=>entries.push({group,label,render,id:(group+"-"+label).toLowerCase().replace(/[^a-z0-9-]+/g,"-")}));
    return entries;
  };
  const entries=await read(), second=await read();
  const groups={};assert.equal(entries.length,new Set(entries.map(a=>a.id)).size);
  for(let i=0;i<entries.length;i++){
    const a=entries[i],q=a.render(),again=second[i].render();
    groups[a.group]=(groups[a.group]||0)+1;total++;
    assert.ok(ForgeCross.validId(a.id));assert.equal(q.rgba.length,q.w*q.h*4);
    assert.ok(q.rgba.some((v,k)=>k%4===3&&v));assert.ok(q.rgba.every((v,k)=>k%4!==3||v===0||v===255));
    assert.equal(a.id,second[i].id);assert.deepEqual(q,again);
    const key=[game,a.group,a.label].join("/"),ref=expected[key];
    if(ref){assert.equal(q.w,ref.w,key);assert.equal(q.h,ref.h,key);assert.equal(sha(q.rgba),ref.sha256,key);observations++;}
    const beforeEdit=sha(q.rgba);q.rgba.fill(0);
    assert.equal(sha(a.render().rgba),beforeEdit,"render result isolation: "+key);
  }
  assert.deepEqual(groups,counts[game]);assert.equal(sha(input),before,"input unchanged");
  console.log(game,entries.length,JSON.stringify(groups));
}
assert.equal(observations,Object.keys(expected).length);
if(existsSync(join(dir,"mmx10.smc"))) {
  const alternate=new Uint8Array(readFileSync(join(dir,"mmx10.smc")));
  assert.equal(await ForgeHubROMArt.identify(alternate),null,"USA Rev 1.0 is not the verified X1 revision");
  console.log("Mega Man X USA Rev 1.0 rejected; USA Rev 1.1 supported.");
}
console.log("Real cartridge entries:",total,"; independent native reference hashes:",observations);

// Optional original five-game test: still uses the unmodified native API with real local cartridges.
for(const name of ["z1.nes","z2.nes","m1.nes","alttp-jp.sfc","sm.sfc"]){
  const path=join(dir,name);if(!existsSync(path))continue;
  const input=new Uint8Array(readFileSync(path)),hash=sha(input);
  const c=await ForgeROM.identify(input,async data=>sha(data));
  let nonblank=0;
  for(const item of c.named){const v=ForgeROM.render(c,item);assert.equal(v.length,1024);if(v.some((x,i)=>i%4===3&&x))nonblank++;}
  assert.ok(nonblank>0);
  const target={z1:"wooden-sword",z2:"hammer",m1:"bombs",alttp:"hookshot",sm:"morph-ball"}[c.game];
  const art=new Uint8ClampedArray(1024);for(let i=0;i<256;i++){if(i%5!==0)art.set([i%2?255:82,0,82,255],i*4);}
  const patch=ForgeROM.replace(c,target,art,16,16,{allowShared:true});
  assert.equal(patch.bytes.length,c.original.length-c.header);
  const patched=ForgeROM.build(c.game,patch.bytes,c.revision);
  assert.deepEqual(ForgeROM.render(patched,patched.named.find(x=>x.id===target)),patch.preview);
  assert.equal(sha(input),hash);
  console.log(c.game,"original native ROM read+in-memory patch round trip:",c.named.length,"slots;",nonblank,"nonblank; base ROM unchanged");
}
