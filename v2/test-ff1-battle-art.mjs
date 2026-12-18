// User ROM only. Optional --live replays the game's own renderer. The only
// fixture intervention is the enemy formation selector in local emulated RAM.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {runInThisContext} from "node:vm";
import {join,resolve} from "node:path";
for(const n of ["core","cross","explorer-core","nes-boss-core","nes-discovery-core","smrpg-art","inventory-captures","nes-layouts","scene-captures","snes-art-layouts","snes-art-expansion","nes-art-layouts","nes-art-expansion","ff1-battle-art","dw1-art","dw2-layouts","dw2-art","dw3-monster-layouts","dw3-art","dw4-item-layouts","dw4-monster-layouts","dw4-art","dw-event-layouts","dw-combat-layouts","dw2-remaining-motion","dw3-remaining-motion","dw4-slime-motion","dw4-remaining-motion","dw4-necro-motion","dw-event-art","hub-rom-art"])
  runInThisContext(readFileSync(new URL(n+".js",import.meta.url),"utf8"));
const A=ForgeFF1BattleArt,refs=JSON.parse(readFileSync(new URL("../tests/ff1-battle-art/observed-reference-hashes.json",import.meta.url)));
const sha=b=>createHash("sha256").update(b).digest("hex");
assert.equal(Object.keys(refs).length,128);
for(let id=0;id<128;id++){
  assert.ok(refs[id]&&/^[a-f0-9]{64}$/.test(refs[id].sha256));
  assert.ok(refs[id].region.length===4&&Number.isInteger(refs[id].formation));
}
assert.throws(()=>A.records(new Uint8Array(0x3ffff)),/payload/);
assert.throws(()=>A.records(new Uint8Array(0x40000)),/Incomplete/);
const html=readFileSync(new URL("index.html",import.meta.url),"utf8"),sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
assert.ok(html.includes("./ff1-battle-art.js")&&html.indexOf("./ff1-battle-art.js")<html.indexOf("./hub-rom-art.js"));
assert.ok(sw.includes("/v2/ff1-battle-art.js"));
const arg=process.argv.indexOf("--rom-dir");
if(arg<0){console.log("128 native battle reference records: metadata, routing and malformed payload checks passed; supply --rom-dir for actual cartridge tests.");process.exit(0);}
const input=new Uint8Array(readFileSync(join(resolve(process.argv[arg+1]),"ff1.nes"))),before=sha(input);
const src=await ForgeHubROMArt.identify(input);assert.equal(src?.game,"ff1");
const records=A.records(src.r);assert.equal(records.length,128);
const expectBad=(offset,value,fn,pat)=>{const bad=src.r.slice();bad[offset]=value;assert.throws(()=>fn(bad),pat);};
expectBad(0x2c400,0xf0,r=>A.records(r),/formation type/);
expectBad(0x2d4e1,0,r=>A.records(r),/name pointer/);
expectBad(0x30f21,0xff,r=>A.render(r,records[0]),/palette/);
expectBad(0x2d420,0xff,r=>A.render(r,records[127]),/palette quadrant|tile outside/);
const images=new Set();
for(const rec of records){
  const ref=refs[rec.id],q=A.render(src.r,rec);
  assert.equal(rec.name,ref.name);assert.equal(q.w,ref.w,rec.name);assert.equal(q.h,ref.h,rec.name);
  assert.equal(sha(q.rgba),ref.sha256,rec.name);images.add(ref.sha256);
}
assert.equal(images.size,124);assert.equal(sha(input),before);
const integrated=await ForgeHubROMArt.assets(src);
assert.equal(integrated.length,148);
assert.equal(new Set(integrated.map(e=>e.id)).size,integrated.length);
for(const label of ["LICH","KARY","KRAKEN","TIAMAT","CHAOS"]){
 const e=integrated.find(q=>q.group==="Bosses"&&q.label===label);assert.ok(e,label);
 const p=e.render(),digest=sha(p.rgba);p.rgba.fill(0);assert.equal(sha(e.render().rgba),digest,label+" isolation");
}
const tampered=src.r.slice();tampered[tampered.length-1]^=1;
await assert.rejects(ForgeHubROMArt.assets({...src,r:tampered}),/revision/);
console.log("All 128 native enemy IDs, 124 distinct battle images and 148 integrated entries matched.");
if(!process.argv.includes("--live"))process.exit(0);
const require=createRequire(import.meta.url),jsnes=require("./emu/jsnes/jsnes.min.js");
const buttons=Object.fromEntries(Object.entries(jsnes.Controller).filter(([k])=>k.startsWith("BUTTON_")).map(([k,v])=>[k.slice(7),v]));
function player(state){
  let screen;const n=new jsnes.NES({emulateSound:false,onFrame:p=>{screen=p.slice()}});
  let data="";for(let i=0;i<src.file.length;i+=16384)data+=String.fromCharCode(...src.file.subarray(i,i+16384));
  n.loadROM(data);if(state)n.fromJSON(JSON.parse(state));
  let active=[];
  function run(frames,keys=[]){for(const b of active)n.buttonUp(1,buttons[b]);for(const b of keys)n.buttonDown(1,buttons[b]);active=keys;for(let i=0;i<frames;i++)n.frame();}
  const actions=a=>{for(const step of a){const [keys,frames]=step.split(":");run(Number(frames),keys==="WAIT"?[]:keys.split("+"));}};
  return {n,run,actions,save:()=>JSON.stringify(n.toJSON()),screen:()=>screen};
}
let p=player();p.run(200);for(let i=0;i<14;i++)p.actions(["START:4","WAIT:80"]);
function next(a){p=player(p.save());p.actions(a);}
next(["A:4","WAIT:30","A:4","WAIT:30","START:4","WAIT:30",
      "A:4","WAIT:30","A:4","WAIT:30","START:4","WAIT:30",
      "A:4","WAIT:30","A:4","WAIT:30","START:4","WAIT:30",
      "A:4","WAIT:30","A:4","WAIT:30","START:4","WAIT:90"]);
next(["A:4","WAIT:10","A:4","WAIT:10","A:4","WAIT:10","A:4","WAIT:20",
      "A:4","WAIT:10","A:4","WAIT:10","A:4","WAIT:10","A:4","WAIT:20",
      "A:4","WAIT:10","A:4","WAIT:10","A:4","WAIT:10","A:4","WAIT:20","START:4","WAIT:200"]);
next([...Array.from({length:30},()=>["A:4","WAIT:15"]).flat(),"WAIT:240"]);
next(["DOWN:80","LEFT:80","RIGHT:80","UP:80","LEFT:80","DOWN:80","RIGHT:80","WAIT:120"]);
const base=p.save(),formations=new Map();
for(const [id,ref] of Object.entries(refs)){
  if(!formations.has(ref.formation))formations.set(ref.formation,[]);
  formations.get(ref.formation).push([Number(id),ref]);
}
let compared=0;
for(const [formation,expected] of formations){
  const q=player(base),cpu=q.n.cpu,step=cpu.emulate.bind(cpu);let selected=false;
  cpu.emulate=function(){
    if(!selected&&cpu.REG_PC+1===0xea46&&cpu.mem[0xea46]===0xa5&&cpu.mem[0xea47]===0x6a){
      cpu.mem[0x6a]=formation;selected=true;
    }
    return step();
  };
  q.actions(["UP:100","LEFT:100","UP:100","RIGHT:100","DOWN:23","WAIT:180"]);
  assert.ok(selected,"Native formation selector reached");
  const pp=q.n.ppu,nt=pp.nameTable[pp.ntable1[0]],screen=q.screen();
  for(const [id,ref] of expected){
    const [x,y,w,h]=ref.region,W=w*8,H=h*8,rgba=new Uint8Array(W*H*4);
    let minX=W,minY=H,maxX=-1,maxY=-1;
    for(let ty=0;ty<h;ty++)for(let tx=0;tx<w;tx++){
      const i=(y+ty)*32+x+tx,t=nt.tile[i],a=nt.attrib[i];
      const pix=pp.ptTile[t+(pp.f_bgPatternTable?256:0)].pix;
      for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++){
        const index=pix[dy*8+dx],native=pp.imgPalette[a+index]&0xffffff;
        assert.equal(screen[(y*8+ty*8+dy)*256+x*8+tx*8+dx]&0xffffff,native,
          "Native framebuffer crop mismatch, formation "+formation+" enemy "+id);
        if(!index)continue;
        const color=ForgeCore.NES[pp.vramMem[0x3f00+a+index]&63],px=tx*8+dx,py=ty*8+dy;
        const at=(py*W+px)*4;rgba.set([color>>16&255,color>>8&255,color&255,255],at);
        minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);
      }
    }
    const cw=maxX-minX+1,ch=maxY-minY+1,trim=new Uint8Array(cw*ch*4);
    assert.equal(cw,ref.w);assert.equal(ch,ref.h);
    for(let row=0;row<ch;row++)trim.set(rgba.subarray(((minY+row)*W+minX)*4,((minY+row)*W+minX+cw)*4),row*cw*4);
    assert.equal(sha(trim),ref.sha256,"Native live enemy "+id);compared++;
  }
}
assert.equal(compared,128);assert.equal(sha(input),before);
console.log("128 independent live framebuffer comparisons passed using",formations.size,"controlled formation fixtures.");
