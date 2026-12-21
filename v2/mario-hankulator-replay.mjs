// Independent local replay through the user's first-party Hankulator NES WASM.
// No ROMs, extracted pixels, emulator source or checkpoints are written.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";

const sha=b=>createHash("sha256").update(b).digest("hex");
const bitOrder=[4,5,11,10,0,1,2,3]; // JSNES A,B,Select,Start,U,D,L,R -> HK ABI
const masks=Array.from({length:256},(_,v)=>bitOrder.reduce((m,k,i)=>m|((v>>i&1)<<k),0));
const prefix=(a,b)=>a.length<=b.length&&a.every((v,i)=>v===b[i]);
const WIDTH=256,HEIGHT=224,OVERSCAN_TOP=8;
const colorDist=(a,b)=>((a&255)-(b&255))**2+((a>>8&255)-(b>>8&255))**2+((a>>16&255)-(b>>16&255))**2;
const rgb=(b,i)=>b[i]|b[i+1]<<8|b[i+2]<<16;
function template(p){
 const colors=[],pixels=[],edges=[],transparent=[];
 for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){
  const k=(y*p.w+x)*4;
  if(p.rgba[k+3]){
   const c=rgb(p.rgba,k);let id=colors.indexOf(c);
   if(id<0){id=colors.length;colors.push(c);}
   pixels.push({x,y,id});
  }else {
   transparent.push({x,y});
   if([[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([a,b])=>a>=0&&a<p.w&&b>=0&&b<p.h&&p.rgba[(b*p.w+a)*4+3]))edges.push({x,y});
  }
 }
 // Test a pixel from every color class first, then the rest.
 const first=colors.map((_,i)=>pixels.find(p=>p.id===i));
 const rest=pixels.filter(p=>!first.includes(p));
 // A color-keyed background crop has a stronger contract than an OAM
 // foreground mask: all transparent holes and the surrounding one-pixel
 // border must resolve to the same distinct background color in the
 // independent renderer. Ordinary hardware sprites may cover varied
 // scenery, so only the explicitly keyed mode gets this extra gate.
 let background=null;
 if(p.captureKind==="background-color-keyed"){
  assert.ok(Array.isArray(p.backgroundRGB)&&p.backgroundRGB.length===3&&transparent.length);
  for(let y=-1;y<=p.h;y++)for(let x=-1;x<=p.w;x++)
   if(x===-1||y===-1||x===p.w||y===p.h)transparent.push({x,y});
  background={color:p.backgroundRGB[0]|p.backgroundRGB[1]<<8|p.backgroundRGB[2]<<16,pixels:transparent};
 }
 return {w:p.w,h:p.h,colors,pixels:[...first,...rest],edges,background};
}
function check(t,frame,x,y){
 if(x<0||y<0||x+t.w>WIDTH||y+t.h>HEIGHT)return false;
 const mapped=[];
 for(const p of t.pixels){
  const c=rgb(frame,3*((y+p.y)*WIDTH+x+p.x));
  if(mapped[p.id]===undefined){
   // Different composite palette models are allowed, not arbitrary
   // recolouring: each foreground class maps to one nearby distinct RGB.
   if(mapped.includes(c)||colorDist(c,t.colors[p.id])>125**2)return false;
   mapped[p.id]=c;
  }else if(mapped[p.id]!==c)return false;
 }
 if(t.background){
  if(x<1||y<1||x+t.w>=WIDTH||y+t.h>=HEIGHT)return false;
  const key=rgb(frame,3*((y-1)*WIDTH+x-1));
  if(mapped.includes(key)||colorDist(key,t.background.color)>125**2)return false;
  if(t.background.pixels.some(p=>rgb(frame,3*((y+p.y)*WIDTH+x+p.x))!==key))return false;
 }
 // Reject a solid background masquerading as a sparse sprite.
 if(t.edges.length&&t.colors.length===1){
  let same=0;
  for(const p of t.edges)if(mapped.includes(rgb(frame,3*((y+p.y)*WIDTH+x+p.x))))same++;
  if(same===t.edges.length)return false;
 }
 return true;
}
const OFFSETS=[0,-1,1,-2,2,-3,3,-4,4,-5,5,-6,6];
function find(t,p,frame){
 for(const dx of OFFSETS)for(const dy of OFFSETS){
  const x=p.x+dx,y=p.y-OVERSCAN_TOP+dy;
  if(check(t,frame,x,y))return {x,y,dx,dy};
 }
 return null;
}
function createCore(module,rom){
 const w=new WebAssembly.Instance(module).exports;
 const read=k=>Buffer.from(new Uint8Array(w.memory.buffer,w.ptr(k),w.size(k)));
 const ptr=w.reserve(rom.length);new Uint8Array(w.memory.buffer,ptr,rom.length).set(rom);
 assert.equal(w.mount(),1,read(1).toString());
 assert.ok(Math.abs(w.frame_seconds()-1/60.0988)<1e-5,"not an NTSC NES core");
 return {
  advance(input){assert.equal(w.advance(masks[input]),1,read(1).toString());},
  frame(){const f=read(2);assert.equal(f.length,WIDTH*HEIGHT*3);return f;},
  number(){return w.number();}
 };
}
// Negative fixtures prevent palette normalization from accepting a wrong
// silhouette, merged color classes or a uniform background.
export function testHankulatorMatcher(){
 const rgba=new Uint8ClampedArray(4*4*4);
 rgba.set([200,20,10,255],(1*4+1)*4);rgba.set([200,20,10,255],(1*4+2)*4);
 rgba.set([15,200,30,255],(2*4+1)*4);rgba.set([15,200,30,255],(2*4+2)*4);
 const t=template({w:4,h:4,rgba}),f=Buffer.alloc(WIDTH*HEIGHT*3);
 const put=(x,y,c)=>f.set(c,(y*WIDTH+x)*3);
 for(const x of [21,22]){put(x,31,[190,35,20]);put(x,32,[20,190,35]);}
 assert.ok(check(t,f,20,30));put(22,32,[190,35,20]);assert.ok(!check(t,f,20,30));
 const single=new Uint8ClampedArray(rgba);single.fill(0);single.set([80,80,80,255],(1*4+1)*4);
 assert.ok(!check(template({w:4,h:4,rgba:single}),Buffer.alloc(f.length,80),20,30));
 // Synthetic background-keyed crop: independent palette normalization
 // must preserve every transparent hole and the full exterior border.
 const keyed=template({w:4,h:4,rgba,captureKind:"background-color-keyed",backgroundRGB:[25,50,180]});
 const bg=Buffer.alloc(WIDTH*HEIGHT*3);
 for(let i=0;i<bg.length;i+=3)bg.set([30,55,170],i);
 for(const x of [21,22]){bg.set([190,35,20],(31*WIDTH+x)*3);bg.set([20,190,35],(32*WIDTH+x)*3);}
 assert.ok(check(keyed,bg,20,30));
 bg.set([70,70,70],(30*WIDTH+20)*3);assert.ok(!check(keyed,bg,20,30),"transparent hole must agree");
 bg.set([30,55,170],(30*WIDTH+20)*3);
 bg.set([70,70,70],(29*WIDTH+20)*3);assert.ok(!check(keyed,bg,20,30),"surrounding border must agree");
 bg.set([30,55,170],(29*WIDTH+20)*3);
 assert.ok(check(keyed,bg,20,30));assert.ok(!check(keyed,bg,0,0),"background border may not be clipped");
}
export function loadHankulator(path){
 testHankulatorMatcher();
 const bytes=readFileSync(path),module=new WebAssembly.Module(bytes);
 return {module,wasmSHA256:sha(bytes)};
}
export function verifyHankulator(hank,rom,cases){
 const routes=[],results=[];
 // Route sharing keeps replay input-only; no cross-emulator state loading.
 // Each maximal controller history starts at a fresh boot.
 for(const c of [...cases].sort((a,b)=>b.inputMasks.length-a.inputMasks.length)){
  let route=routes.find(r=>prefix(c.inputMasks,r.masks));
  if(!route){route={masks:c.inputMasks,cases:[]};routes.push(route);}
  route.cases.push(c);
 }
 for(const r of routes){
  const jobs=new Map(),records=[];
  for(const c of r.cases){
   const variants=new Map();
   for(const p of c.samples){
    const id=p.w+"x"+p.h+":"+sha(p.rgba);
    let v=variants.get(id);if(!v){v={id,t:template(p),occurrences:[],match:null};variants.set(id,v);}
    v.occurrences.push(p);
   }
   const record={name:c.name,group:c.group,variants:[...variants.values()]};records.push(record);
   // Try the first/middle/last occurrence of every native frame, against
   // the corresponding gameplay positions and a small clock tolerance.
   for(const v of record.variants){
    const attempts=[0,Math.floor(v.occurrences.length/2),v.occurrences.length-1];
    for(const i of [...new Set(attempts)]){
     const p=v.occurrences[i];
     for(let f=Math.max(1,p.sourceFrame-3);f<=p.sourceFrame+3;f++){
      const a=jobs.get(f)||[];a.push({v,p});jobs.set(f,a);
     }
    }
   }
  }
  const core=createCore(hank.module,rom);
  const end=Math.max(r.masks.length,...jobs.keys());
  for(let f=1;f<=end;f++){
   core.advance(r.masks[f-1]??0);
   const tasks=jobs.get(f);if(!tasks?.some(({v})=>!v.match))continue;
   assert.equal(core.number(),f);
   const frame=core.frame();
   for(const {v,p} of tasks){
    if(v.match)continue;const hit=find(v.t,p,frame);
    if(hit)v.match={sourceFrame:p.sourceFrame,hankulatorFrame:f,...hit,opaquePixels:v.t.pixels.length,frameSHA256:sha(frame)};
   }
  }
  for(const record of records)results.push({name:record.name,group:record.group,distinctFrames:record.variants.length,matchedFrames:record.variants.filter(v=>v.match).length,frames:record.variants.map(v=>({pixelSHA256:v.id.split(":")[1],...v.match?{match:v.match}:{status:"not-matched",sourceFrames:v.occurrences.map(p=>p.sourceFrame)}}))});
 }
 return {wasmSHA256:hank.wasmSHA256,classification:"independent first-party Hankulator NES WASM core, input-only replay, palette-class foreground comparison with flat-background transparency gate for keyed crops",tolerance:{frameOffset:3,screenOffset:6,paletteRGBDistance:125},routes:routes.length,entries:results};
}
