import fs from "node:fs";
import assert from "node:assert/strict";
const read=f=>fs.readFileSync(new URL(f,import.meta.url),"utf8");
const html=read("index.html"),script=read("alttp-art-ui.js");
class El{
 constructor(tag="div"){this.tagName=tag;this.value="";this.children=[];this.dataset={};this.events={};this.classList={toggle(){}};this.checked=false;this.hidden=false;this.disabled=false;this.width=256;this.height=224;}
 append(...nodes){this.children.push(...nodes);if(this.tagName==="select"&&!this.value)this.value=this.children[0]?.value||"";}
 replaceChildren(...nodes){this.children=[];if(this.tagName==="select")this.value="";this.append(...nodes);}
 get options(){return this.children;}
 addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
 async fire(type,extra={}){for(const fn of this.events[type]||[])await fn({target:this,preventDefault(){},...extra});}
 querySelectorAll(q){if(q==="input"||q==="input:checked")return this.children.flatMap(l=>l.children.filter(c=>c.tagName==="input"&&(q==="input"||c.checked)));return [];}
 getContext(){let im=null;return {createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},clearRect(){},strokeRect(){},drawImage(b){im=b},getImageData(){return {data:im.rgba}}};}
 toBlob(fn){fn(new Blob([Uint8Array.of(1,2,3)]));} focus(){} scrollIntoView(){} remove(){} click(){if(this.download)downloads.push(this.download);else return this.fire("click");}
}
const els=new Map(),downloads=[];
for(const m of html.matchAll(/<([a-z]+)\b([^>]*\bid="(aa-[^"]+)"[^>]*)>/g)){
 const [full,tag,attrs,id]=m;assert(!els.has(id),"duplicate "+id);const e=new El(tag);e.hidden=/\bhidden\b/.test(attrs);e.disabled=/\bdisabled\b/.test(attrs);e.value=attrs.match(/\bvalue="([^"]*)"/)?.[1]||"";
 if(tag==="select"){for(const o of html.slice(m.index+full.length).split("</select>")[0].matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g))e.append(new ElOption(o[2],o[1]));}
 els.set(id,e);
}
function ElOption(label,value){this.textContent=label;this.value=String(value);this.disabled=false;}
const $=id=>{const e=els.get("aa-"+id);assert(e,"missing aa-"+id);return e;};
for(const m of script.matchAll(/\$\("([^"]+)"\)/g))$(m[1]);
const document={getElementById:id=>els.get(id),createElement:t=>new El(t),createTextNode:t=>t,body:new El("body"),addEventListener(){}};
const original=new Uint8Array(1048576),pointers=[0x4fc0,0x509f,0x517e];let cursor=0x80000;
function point(i,a){original[pointers[0]+i]=a>>15;original[pointers[1]+i]=0x80|(a>>8&0x7f);original[pointers[2]+i]=a&255;}
function write(i,raw=false,size=1536){const data=raw?new Uint8Array(size):size===1536?Uint8Array.of(0xe7,0xff,0,0xe5,0xff,0,255):Uint8Array.of(0xe7,0xff,0,0xe7,0xff,0,255);const a=cursor;point(i,a);original.set(data,a);cursor+=data.length;return a;}
for(let i=0;i<12;i++)write(115+i,true);
for(let i=0;i<113;i++)write(i);
for(let i=12;i<106;i++)write(115+i);
const alias1=write(115+106,false,2048),alias2=write(115+107,false,2048);point(113,alias1);point(114,alias2);
original[0x80000]=128;
// Synthetic PPU with a visible two-part candidate and a uniquely mapped BG tile.
const ppu=new Uint8Array(2048),dv=new DataView(ppu.buffer);for(let i=0;i<128;i++)dv.setInt16(576+i*11,300);
const regs=new Uint8Array(32768);regs[0x2105]=1;regs[0x2107]=4;regs[0x210b]=2;const vram=new Uint8Array(65536);vram[0]=128;vram[0x4000]=128;dv.setInt16(576,10);dv.setUint16(578,10);dv.setInt16(587,11);dv.setUint16(589,10);dv.setUint16(64+2,31);dv.setUint16(64+4,31<<5);dv.setUint16(64+129*2,31);
const snap=new Uint8Array(Buffer.concat([Buffer.from("#!s9xsnp:0014\n"),...[["PPU",ppu],["VRA",vram],["FIL",regs]].flatMap(([k,v])=>[Buffer.from(k+":"+String(v.length).padStart(6,"0")+":"),v])]));
const core={load:()=>true,fps:60,runFrame(){},frame:()=>({w:256,h:224,data:new Uint16Array(256*224).fill(0x7e0)}),saveState:()=>snap,sram:()=>new Uint8Array(8192),reset(){}};
let opened=null;
const window={addEventListener(){},ForgeNative:{loaded:()=>({game:"alttp",filename:"synthetic.sfc"}),romOriginal:()=>original},ForgeWorkspace:{open(){}},ForgeScaleEditor:{start:async(meta,art)=>{opened={meta,art}}}};
const snes={create:async()=>core,BTN:{UP:4}};
const libs=["core.js","cross.js","native.js","artist-core.js"].map(read).join("\n");
let editedBitmap=null;
const run=new Function("createImageBitmap","document","window","Option","Snes9xCore","confirm","URL","setTimeout","cancelAnimationFrame","requestAnimationFrame",libs+"\nconst RealROM=ForgeROM;\n"+ 
"const localROM={...RealROM,identify:async b=>({game:'alttp',revision:'ALttP Japan',stores:{rom:b},original:b.slice(),header:0})};\n"+
read("alttp-art-core.js").replaceAll("ForgeROM","localROM")+"\n"+script.replaceAll("ForgeROM","localROM"));
run(async()=>editedBitmap,document,window,ElOption,snes,()=>true,{createObjectURL:()=>"blob:test",revokeObjectURL(){}},fn=>fn(),()=>{},()=>0);
assert(!$("jump").hidden);await $("jump").fire("click");assert(!$("live").hidden,$("status").textContent);assert(!$("sheets").hidden);assert.equal($("sheet").options.length,221);
await $("capture").fire("click");assert(!$("capture-controls").hidden,$("status").textContent);
$("view").value="bg0";await $("view").fire("change");assert($("view-note").textContent.includes("Raw BG1"));
$("x").value="0";$("y").value="0";$("w").value="16";$("h").value="16";await $("h").fire("change");
$("name").value="test-scene";$("category").value="scenery";await $("edit").fire("click");assert.equal(opened.art.w,16);assert.equal(opened.meta.sourceGame,"alttp");
await $("match").fire("click");assert($("match-note").textContent.includes("live tiles"));
// Direct prepared PNG round-trip stages a unique synthetic tile.
$("w").value="8";$("h").value="8";await $("h").fire("change");await $("region-prepare").fire("click");assert(!$("region-import").disabled,$("status").textContent);assert.equal(opened.art.w,8);
editedBitmap={width:8,height:8,rgba:opened.art.rgba.slice(),close(){}};editedBitmap.rgba.set([0,255,0,255],0);
$("region-import").files=[new Blob([Uint8Array.of(137,80,78,71,13,10,26,10)])];await $("region-import").fire("change");assert($("region-note").textContent.includes("1 unique source tile"),$("status").textContent);assert(!$("patch").disabled);await $("patch").fire("click");assert(!$("approve").disabled,$("status").textContent);$("approve").checked=true;await $("approve").fire("change");assert(!$("bps").disabled);await $("bps").fire("click");assert(downloads.includes("alttp-graphics-edit.bps"));await $("unstage").fire("click");
// Choose grouped visible parts and track two identical frames.
$("view").value="objects";await $("view").fire("change");assert.equal($("group").options.length,2);$("group").value="0";await $("group").fire("change");assert(!$("sequence").disabled);await $("batch-groups").fire("click");assert(!$("catalog-panel").hidden);assert($("catalog").options[0].value.startsWith("other/candidate-"));$("name").value="user-reviewed-actor";$("category").value="enemies";await $("catalog-rename").fire("click");assert.equal($("catalog").value,"enemies/user-reviewed-actor");await $("catalog-edit").fire("click");assert.equal(opened.meta.sourceGame,"alttp");$("name").value="candidate-walk";$("category").value="enemies";$("sequence-count").value="2";$("sequence-interval").value="1";await $("sequence").fire("click");assert($("sequence-note").textContent.includes("2 sample(s), 1 frame(s)"),$("sequence-note").textContent);
$("view").value="screen";await $("view").fire("change");await $("add-frame").fire("click");assert(!$("export-frames").disabled);
await $("export-frames").fire("click");assert(downloads.includes("alttp-captured-frames.zip"));
await $("export-scene").fire("click");assert(downloads.some(d=>d.startsWith("alttp-scene-")));
await $("sheet-edit").fire("click");assert.equal(opened.art.w,128);assert($("bps").disabled);
await $("sheet-all").fire("click");assert(downloads.includes("alttp-graphics-sheets.zip"));
console.log("PASS: synthetic UI wiring including automatic grouping/sequence, direct region import, BPS approval gate, editor handoff and ZIP actions.");
