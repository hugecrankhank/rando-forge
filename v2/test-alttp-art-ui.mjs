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
 getContext(){return {createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},clearRect(){},strokeRect(){}};}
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
const original=new Uint8Array(1048576),pointers=[0x5033,0x5112,0x51f1];let cursor=0x80000;
for(let i=0;i<108;i++){
 const data=i<12?new Uint8Array(1536):Uint8Array.from([0xe3,0xff,...new Uint8Array(1024),0xe1,0xff,...new Uint8Array(512),255]);const a=cursor;
 original[pointers[0]+i]=a>>15;original[pointers[1]+i]=0x80|(a>>8&0x7f);original[pointers[2]+i]=a&255;original.set(data,a);cursor+=data.length;
}
// Synthetic PPU with all objects offscreen, and mode 1 background maps.
const ppu=new Uint8Array(2048),dv=new DataView(ppu.buffer);for(let i=0;i<128;i++)dv.setInt16(576+i*11,300);
const regs=new Uint8Array(32768);regs[0x2105]=1;const vram=new Uint8Array(65536);
const snap=new Uint8Array(Buffer.concat([Buffer.from("#!s9xsnp:0014\n"),...[["PPU",ppu],["VRA",vram],["FIL",regs]].flatMap(([k,v])=>[Buffer.from(k+":"+String(v.length).padStart(6,"0")+":"),v])]));
const core={load:()=>true,fps:60,runFrame(){},frame:()=>({w:256,h:224,data:new Uint16Array(256*224).fill(0x7e0)}),saveState:()=>snap,sram:()=>new Uint8Array(8192),reset(){}};
let opened=null;
const window={addEventListener(){},ForgeNative:{loaded:()=>({game:"alttp",filename:"synthetic.sfc"}),romOriginal:()=>original},ForgeWorkspace:{open(){}},ForgeScaleEditor:{start:async(meta,art)=>{opened={meta,art}}}};
const snes={create:async()=>core,BTN:{UP:4}};
const libs=["core.js","cross.js","native.js","artist-core.js"].map(read).join("\n");
const run=new Function("document","window","Option","Snes9xCore","confirm","URL","setTimeout","cancelAnimationFrame","requestAnimationFrame",libs+"\nconst RealROM=ForgeROM;\n"+ 
"const localROM={...RealROM,identify:async b=>({game:'alttp',revision:'ALttP Japan',stores:{rom:b},original:b.slice(),header:0})};\n"+
read("alttp-art-core.js").replaceAll("ForgeROM","localROM")+"\n"+script.replaceAll("ForgeROM","localROM"));
run(document,window,ElOption,snes,()=>true,{createObjectURL:()=>"blob:test",revokeObjectURL(){}},()=>{},()=>{},()=>0);
assert(!$("jump").hidden);await $("jump").fire("click");assert(!$("live").hidden,$("status").textContent);assert(!$("sheets").hidden);assert.equal($("sheet").options.length,108);
await $("capture").fire("click");assert(!$("capture-controls").hidden,$("status").textContent);
$("view").value="bg0";await $("view").fire("change");assert($("view-note").textContent.includes("Raw BG1"));
$("x").value="0";$("y").value="0";$("w").value="16";$("h").value="16";await $("h").fire("change");
$("name").value="test-scene";$("category").value="scenery";await $("edit").fire("click");assert.equal(opened.art.w,16);assert.equal(opened.meta.sourceGame,"alttp");
await $("match").fire("click");assert($("match-note").textContent.includes("live tiles"));
$("view").value="screen";await $("view").fire("change");await $("add-frame").fire("click");assert(!$("export-frames").disabled);
await $("export-frames").fire("click");assert(downloads.includes("alttp-captured-frames.zip"));
await $("export-scene").fire("click");assert(downloads.some(d=>d.startsWith("alttp-scene-")));
await $("sheet-edit").fire("click");assert.equal(opened.art.w,128);assert($("bps").disabled);
await $("sheet-all").fire("click");assert(downloads.includes("alttp-graphics-sheets.zip"));
console.log("PASS: UI wiring against synthetic graphics; source button, capture, BG selection, editor handoff, tile lookup, frame/scene/sheet ZIP actions and disabled patch gate.");
