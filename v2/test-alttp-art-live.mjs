// Optional local-only real cartridge smoke. No ROM or decoded image is written.
// Creates a reversible one-pixel test edit in memory, boots the patched copy,
// and verifies the edited live background tile after replaying opening inputs.
import fs from "node:fs";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {createRequire} from "node:module";
if(!process.env.ALTTP_ROM){console.log("SKIP: set ALTTP_ROM to a supported local cartridge.");process.exit(0);}
const read=f=>fs.readFileSync(new URL(f,import.meta.url),"utf8");
const {A,N,C}=new Function(["core.js","cross.js","native.js","alttp-art-core.js"].map(read).join("\n")+"\nreturn {A:ForgeAlttpArt,N:ForgeROM,C:ForgeCore};")();
const source=new Uint8Array(fs.readFileSync(process.env.ALTTP_ROM)),hash=b=>crypto.createHash("sha256").update(b).digest("hex"),sourceHash=hash(source),ctx=await N.identify(source,hash),sheets=A.sheets(ctx);
const require=createRequire(import.meta.url),S=require("./emu/core.js"),wasm=fs.readFileSync(new URL("emu/snes9x.wasm",import.meta.url));
async function gameplay(bytes){
 const core=await S.create(wasm);assert(core.load(bytes));let elapsed=0;
 const run=(n,mask=0)=>{for(let i=0;i<n;i++)core.runFrame(mask,0);elapsed+=n;};
 const pulse=k=>{run(3,1<<S.BTN[k]);run(120);},mode=()=>core.wram()[0x10],sub=()=>core.wram()[0x11];
 run(300);for(let i=0;i<18&&mode()!==1;i++)pulse("START");assert.equal(mode(),1,"title to file menu");
 pulse("A");for(let i=0;i<14&&mode()===4;i++)pulse(i%2?"START":"A");assert.equal(mode(),1,"register a local new file");
 pulse("A");for(let i=0;i<40&&!(mode()===7&&sub()===0);i++)pulse("A");
 assert.equal(mode(),7,"entered opening room");assert.equal(sub(),0,"interactive gameplay state");
 return {core,elapsed,run,mode,sub};
}
const first=await gameplay(source),p=A.snapshot(first.core.saveState()),objects=A.objects(p),groups=A.groupObjects(objects);
assert(groups.length>0,"visible grouping in opening room");assert.equal(p.regs[0x2105]&7,1);
const index=A.tileLookup(sheets);let candidate=null,checked=0;
// Native color words map to RGBA as used by the generic region converter.
const rgb=w=>C.rgb(C.fromWord(w&0x7fff));
for(let l=0;l<2&&!candidate;l++){
 const map=A.background(p,l);
 for(let y=0;y<map.h&&!candidate;y+=8)for(let x=0;x<map.w&&!candidate;x+=8){
  const plan=A.backgroundRegionPlan(p,sheets,map,{x,y,w:8,h:8},index);if(!plan.matched)continue;checked++;
  const m=plan.cells[0].match,bank=sheets.find(s=>s.id===m.sheet),base=plan.cells[0].paletteStart;
  for(let i=0;i<64&&!candidate;i++){
   if(!plan.before.rgba[i*4+3])continue;
   for(let color=1;color<8&&!candidate;color++){
    const live=m.encoding==="native indices"?color:color+8;
    const edited={...plan.before,rgba:plan.before.rgba.slice()};edited.rgba.set([...rgb(p.colors[base+live]),255],i*4);
    if(edited.rgba.every((v,j)=>v===plan.before.rgba[j]))continue;
    try{
     const change=A.encodedRegionChanges(plan,edited,sheets),patch=A.patch(ctx,sheets,change.staged);
     candidate={l,plan,edited,patch,bank};break;
    }catch{ /* shared / ambiguous colors or original compression allocation */ }
   }
  }
  if(checked>200&&!candidate)throw Error("No safe single-tile test edit found in first 200 unique mapped tile locations.");
 }
}
assert(candidate,"found a unique live tile with a safe palette edit");
assert.equal(candidate.patch.bytes.length,source.length);const allowed=candidate.patch.report;
for(let i=0;i<source.length;i++)if(source[i]!==candidate.patch.bytes[i]){
 const a=i-ctx.header;
 assert((a>=0x7fdc&&a<0x7fe0)||allowed.some(s=>a>=s.at&&a<s.at+s.originalBytes),"patch touched unrelated bytes");
}
const patchBytes=C.bps(source,candidate.patch.bytes);
function applyBps(original,encoded){
 assert.equal(Buffer.from(encoded.subarray(0,4)).toString("ascii"),"BPS1");const end=encoded.length-12,dv=new DataView(encoded.buffer,encoded.byteOffset,encoded.byteLength);let p=4;
 const num=()=>{let value=0,shift=1;for(;;){assert(p<end);const b=encoded[p++];value+=(b&127)*shift;if(b&128)return value;shift*=128;value+=shift;}};
 assert.equal(num(),original.length);const out=new Uint8Array(num()),metadata=num();p+=metadata;let pos=0;
 while(pos<out.length){const action=num(),n=Math.floor(action/4)+1;assert(pos+n<=out.length);if((action&3)===0)out.set(original.subarray(pos,pos+n),pos);else if((action&3)===1){out.set(encoded.subarray(p,p+n),pos);p+=n;}else throw Error("Unexpected copy action.");pos+=n;}
 assert.equal(p,end);assert.equal(dv.getUint32(end,true),C.crc(original));assert.equal(dv.getUint32(end+4,true),C.crc(out));assert.equal(dv.getUint32(end+8,true),C.crc(encoded.subarray(0,end+8)));return out;
}
const patchedBytes=applyBps(source,patchBytes);assert.deepEqual(patchedBytes,candidate.patch.bytes);
const patched=await gameplay(patchedBytes),after=A.snapshot(patched.core.saveState()),afterMap=A.background(after,candidate.l),actual=A.crop(afterMap,candidate.plan.rect);
assert.deepEqual(actual.rgba,candidate.edited.rgba,"actual live background region must equal staged edit after boot/replay");
// Normal player input after the capture: verify a direction changes position.
const pos=()=>{const w=first.core.wram();return [w[0x22]|w[0x23]<<8,w[0x20]|w[0x21]<<8];};
const before=pos();for(const dir of ["RIGHT","DOWN","LEFT","UP"]){first.run(60,1<<S.BTN[dir]);first.run(10);if(pos().some((v,i)=>v!==before[i]))break;}
assert(pos().some((v,i)=>v!==before[i]),"controller input moves player in opening room");
assert.equal(sourceHash,hash(source));assert.equal(sourceHash,hash(fs.readFileSync(process.env.ALTTP_ROM)),"source file unchanged");
console.log("PASS "+ctx.revision+" ("+(ctx.header?"512-byte copier header":"headerless")+"): reached gameplay through normal input; "+groups.length+" visible candidate groups; in-memory BPS one-pixel edit applied/reloaded and matched native live BG pixels; source unchanged.");
