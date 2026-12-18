// Optional live reference replay. Uses the already bundled JSNES only as an
// independent local observation source, not as part of the new raw ROM reader.
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {runInThisContext} from "node:vm";
import {join,resolve} from "node:path";
const refs=JSON.parse(readFileSync(new URL("../tests/nes-art-expansion/observed-reference-hashes.json",import.meta.url)));
const entries=Object.entries(refs).filter(([k,v])=>k.includes("/Bosses/")&&/^(boss-|corner-|stage-8)/.test(v.reference));
assert.equal(entries.length,36);
const arg=process.argv.indexOf("--rom-dir");
if(arg<0){console.log("36 live stage-intro reference routes defined; supply --rom-dir to replay them.");process.exit(0);}
const dir=resolve(process.argv[arg+1]);
const require=createRequire(import.meta.url),jsnes=require("./emu/jsnes/jsnes.min.js");
for(const n of ["core","cross","explorer-core","nes-boss-core","nes-discovery-core","smrpg-art","inventory-captures","nes-layouts","scene-captures","snes-art-layouts","snes-art-expansion","nes-art-layouts","nes-art-expansion","ff1-battle-art","dw1-art","dw2-layouts","dw2-art","dw3-monster-layouts","dw3-art","dw4-item-layouts","dw4-monster-layouts","dw4-art","dw-event-layouts","dw-combat-layouts","dw2-remaining-motion","dw3-remaining-motion","dw4-slime-motion","dw4-remaining-motion","dw4-necro-motion","dw-event-art","hub-rom-art"])
  runInThisContext(readFileSync(new URL(n+".js",import.meta.url),"utf8"));
const buttons=Object.fromEntries(Object.entries(jsnes.Controller).filter(([k])=>k.startsWith("BUTTON_")).map(([k,v])=>[k.slice(7),v]));
function player(file,state){
  const n=new jsnes.NES({emulateSound:false});let data="";
  for(let i=0;i<file.length;i+=16384)data+=String.fromCharCode(...file.subarray(i,i+16384));
  n.loadROM(data);if(state)n.fromJSON(JSON.parse(state));
  let active=[];
  const run=(frames,keys=[])=>{
    for(const k of active)n.buttonUp(1,buttons[k]);
    for(const k of keys)n.buttonDown(1,buttons[k]);active=keys;
    for(let i=0;i<frames;i++)n.frame();
  };
  const actions=arr=>{for(const a of arr){const [keys,len]=a.split(":");run(Number(len),keys==="WAIT"?[]:keys.split("+"));}};
  const save=()=>JSON.stringify(n.toJSON());
  return {n,run,actions,save};
}
async function verify(game,file){
  const raw=new Uint8Array(readFileSync(join(dir,file))),src=await ForgeHubROMArt.identify(raw);assert.equal(src.game,game);
  const initial=player(src.file);initial.run(200);for(let i=0;i<6;i++)initial.actions(["START:4","WAIT:90"]);
  let base=initial.save();
  if(game==="mm2"){
    const enter=player(src.file,base);enter.actions(["A:4","WAIT:360","RIGHT:80","RIGHT+B:60","RIGHT+A:40","WAIT:30"]);base=enter.save();
  }
  const rows=entries.filter(([key])=>key.startsWith(game+"/"));let done=0;
  for(const [key,ref] of rows){
    const [label,id]=ref.reference.split(" OAM group ");
    const p=player(src.file,base),steps=[];
    if(label==="stage-8"){
      p.actions(["RIGHT:4","WAIT:8","START:4","WAIT:320","RIGHT:40","RIGHT+B:30","RIGHT+A:20","WAIT:15"]);
    }else{
      const [,route,frameText]=label.split("-"),frame=Number(frameText);
      const dirs=label.startsWith("boss-")?[route.toUpperCase()]:route.split("").map(c=>({u:"UP",d:"DOWN",l:"LEFT",r:"RIGHT"})[c]);
      for(const d of dirs)steps.push(d+":4","WAIT:10");steps.push("START:4");
      while(steps.length<frame)steps.push("WAIT:60");p.actions(steps);
    }
    const ppu=p.n.ppu;
    ppu.sprPalette=Array.from(ppu.vramMem.slice(0x3f10,0x3f20),v=>{const c=ForgeCore.NES[v&63];return (c>>16&255)|(c&0xff00)|((c&255)<<16);});
    const groups=ForgeNESDiscovery.assemble(ForgeNESDiscovery.sprites(ppu),1),q=groups[Number(id)];
    assert.ok(q,key+" live group");assert.equal(q.w,ref.w,key);assert.equal(q.h,ref.h,key);
    assert.equal(createHash("sha256").update(q.rgba).digest("hex"),ref.sha256,key+" live reference");
    done++;
  }
  console.log(file,done,"live stage-intro reference replays passed.");return done;
}
let total=0;for(const g of ["mm2","mm3","mm4","mm5","mm6"])total+=await verify(g,g+".nes");
if(existsSync(join(dir,"mm4-alt.nes")))total+=await verify("mm4","mm4-alt.nes");
console.log(total,"live replay comparisons passed.");
