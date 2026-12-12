import fs from "node:fs";
const read=f=>fs.readFileSync(new URL(f,import.meta.url),"utf8");
async function uiTest(core,ui,html,crossCore,cross,artist){
 let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},tick=()=>Promise.resolve(),drain=async()=>{for(let i=0;i<20;i++)await tick()};
 let active=null,lastDownload=null,lastNative=null,reveals=0;const urls=new Map(),saved=new Map();
 class FakeBlob{constructor(parts=[],opts={}){const list=parts.map(x=>x instanceof FakeBlob?x.bytes:typeof x==="string"?Uint8Array.from(x,c=>c.charCodeAt(0)):x instanceof ArrayBuffer?new Uint8Array(x):new Uint8Array(x));this.bytes=new Uint8Array(list.reduce((n,x)=>n+x.length,0));let off=0;for(const b of list){this.bytes.set(b,off);off+=b.length}this.type=opts.type||"";this.size=this.bytes.length}slice(a,b){return new FakeBlob([this.bytes.slice(a,b)],{type:this.type})}async arrayBuffer(){return this.bytes.slice().buffer}}
 class El{constructor(tag="div"){this.tagName=tag.toUpperCase();this.children=[];this.events={};this.attrs={};this.dataset={};this.style={};this.value="";this.textContent="";this.files=[];this.hidden=false;this.disabled=false;this.open=false;this.checked=false;this.clientWidth=700;this.classList={toggle(){}}}setAttribute(k,v){this.attrs[k]=v}append(...c){this.children.push(...c)}replaceChildren(...c){this.children=[...c];this.value=c[0]?.value||""}querySelectorAll(s){return s==="button"?this.children:[]}addEventListener(k,fn){(this.events[k]??=[]).push(fn)}async fire(k,extra={}){for(const f of this.events[k]||[])await f({target:this,preventDefault(){},stopPropagation(){},...extra})}focus(){active=this}setPointerCapture(){}scrollIntoView(){reveals++}getBoundingClientRect(){return {left:0,top:0,width:parseFloat(this.style.width)||this.width,height:parseFloat(this.style.height)||this.height}}click(){if(this.download)lastDownload={name:this.download,blob:urls.get(this.href)};else return this.fire("click")}remove(){}}
 class Canvas extends El{constructor(){super("canvas");this._w=16;this._h=16;this.data=new Uint8ClampedArray(1024)}set width(v){this._w=v;this.data=new Uint8ClampedArray(v*this._h*4)}get width(){return this._w}set height(v){this._h=v;this.data=new Uint8ClampedArray(v*this._w*4)}get height(){return this._h}getContext(){const c=this;return{createImageData(w,h){return{width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(p){c.data.set(p.data)},getImageData(){return{data:c.data.slice()}},drawImage(b){c.data.set(b.rgba)},clearRect(){c.data.fill(0)},strokeRect(){},setLineDash(){}}}toBlob(f){const bytes=new Uint8Array(16+this.data.length);bytes.set([137,80,78,71,13,10,26,10]);new DataView(bytes.buffer).setUint32(8,this.width,true);new DataView(bytes.buffer).setUint32(12,this.height,true);bytes.set(this.data,16);f(new FakeBlob([bytes],{type:"image/png"}))}}
 const elements={};for(const m of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){const [full,tag,attrs,id]=m,e=tag==="canvas"?new Canvas():new El(tag);e.value=attrs.match(/\bvalue="([^"]*)"/)?.[1]||"";e.checked=/\bchecked\b/.test(attrs);e.hidden=/\bhidden\b/.test(attrs);if(tag==="select"){e.value=html.slice(m.index+full.length).match(/<option value="([^"]*)"/)?.[1]||""}elements[id]=e}
 const $=id=>{if(!elements[id])throw Error("Missing "+id);return elements[id]};for(const z of [1,2,4,8,10,20]){const b=new El("button");b.dataset.scale=String(z);$("scale-tabs").append(b)}for(const t of ["pencil","eraser","fill","pick","select","move"]){const b=$("scale-"+t);b.dataset.tool=t;$("scale-tool-buttons").append(b)}
 const doc={getElementById:$,createElement:t=>t==="canvas"?new Canvas():new El(t),body:new El("body")};
 const clone=p=>({...p,variants:Object.fromEntries(Object.entries(p.variants).map(([k,v])=>[k,{...v,rgba:v.rgba.slice()}]))});
 const database={createObjectStore(){},transaction(){const tx={};tx.objectStore=()=>{const req=fn=>{const q={};Promise.resolve().then(()=>{q.result=fn();q.onsuccess?.();tx.oncomplete?.()});return q};return{get:k=>req(()=>saved.has(k)?clone(saved.get(k)):undefined),getAllKeys:()=>req(()=>[...saved.keys()]),put:p=>req(()=>{saved.set(p.key,clone(p));return p.key}),delete:k=>req(()=>saved.delete(k))}};return tx}};
 const indexedDB={open(){const q={};Promise.resolve().then(()=>{q.result=database;q.onsuccess?.()});return q}};
 const URL={createObjectURL(b){const s="mock:"+urls.size;urls.set(s,b);return s},revokeObjectURL(){}};
 const base={w:16,h:16,rgba:new Uint8ClampedArray(1024)};base.rgba.set([120,64,180,255],0);
 const meta={sourceGame:"sm",targetGame:"sm",item:"hyper-beam",display:"pickup"};
 const window={confirm:()=>true,addEventListener(){},ForgeWorkspace:{open(){reveals++}},ForgeEditor:{artwork:()=>({...meta,...base}),importScaleBase:p=>{lastNative=p}}};
 const Encoder=class{encode(s){return Uint8Array.from(s,c=>c.charCodeAt(0))}},Decoder=class{decode(b){return Array.from(b,c=>String.fromCharCode(c)).join("")}};
 const bitmap=async b=>{const bytes=b.bytes,v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);return {width:v.getUint32(8,true),height:v.getUint32(12,true),rgba:new Uint8ClampedArray(bytes.slice(16)),close(){}}};
 new Function("document","window","indexedDB","URL","Blob","TextEncoder","TextDecoder","createImageBitmap","requestAnimationFrame","setTimeout","navigator",crossCore+"\n"+cross+"\n"+artist+"\n"+core+"\n"+ui)(doc,window,indexedDB,URL,FakeBlob,Encoder,Decoder,bitmap,f=>{Promise.resolve().then(f);return 1},()=>{},{});
 await drain();
 ok(typeof window.ForgeScaleEditor.start==="function","editor boot");
 await $("scale-open").fire("click");
 ok(!$("scale-tools").hidden&&$("scale-section").open,"native shortcut reveals editor");ok($("scale-canvas").width===16,"initial native dimensions");
 const tab=async z=>{$("scale-tabs").children.find(b=>+b.dataset.scale===z).fire("click");await drain()};const pixel=()=>Array.from($("scale-canvas").data.slice(0,4));
 await tab(20);ok($("scale-canvas").width===320&&$("scale-canvas").height===320,"20x actual pixels");
 $("scale-color").value="#f0f820";$("scale-alpha").value="255";await $("scale-canvas").fire("pointerdown",{button:0,clientX:0,clientY:0,pointerId:1});await $("scale-canvas").fire("pointerup");await drain();
 ok(pixel().join(",")==="240,248,32,255","paint at full resolution");
 await tab(1);ok(pixel().join(",")==="120,64,180,255","native scale untouched");await tab(20);ok(pixel()[0]===240,"larger scale edit preserved");await $("scale-undo").fire("click");ok(pixel()[0]===120,"per-scale undo");await $("scale-redo").fire("click");ok(pixel()[0]===240,"per-scale redo");
 const rot0=$("scale-canvas").data.slice(),eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 $("scale-rotate-fit").checked=true;await $("scale-rotate-cw").fire("click");const rot45=$("scale-canvas").data.slice();
 ok(!eq(rot0,rot45),"20x rotation changes pixels");ok($("scale-status").textContent.includes("45°"),"rotation status");
 await $("scale-rotate-ccw").fire("click");ok(eq($("scale-canvas").data,rot0),"opposite turn restores exact pixels");
 for(let i=0;i<8;i++)await $("scale-rotate-cw").fire("click");
 ok(eq($("scale-canvas").data,rot0),"full circle exact at 20x");
 await $("scale-undo").fire("click");ok(!eq($("scale-canvas").data,rot0),"scale undo rotation");await $("scale-redo").fire("click");ok(eq($("scale-canvas").data,rot0),"scale redo rotation");
 await $("scale-rotate-cw-90").fire("click");
 ok(!eq($("scale-canvas").data,rot0)&&$("scale-status").textContent.includes("clockwise 90°"),"quarter turn from toolbar");
 await $("scale-undo").fire("click");ok(eq($("scale-canvas").data,rot0),"quarter turn is one undo step");
 for(let i=0;i<4;i++)await $("scale-rotate-ccw-90").fire("click");
 ok(eq($("scale-canvas").data,rot0)&&$("scale-status").textContent.includes("counterclockwise 90°"),"four quarter turns restore exact pixels");
 await tab(1);ok(pixel().join(",")==="120,64,180,255","HD rotation doesn't change native");await tab(20);ok(eq($("scale-canvas").data,rot0),"return to rotated scale");
 await $("scale-png").fire("click");ok(lastDownload.name.endsWith("-20x.png"),"individual filename");ok(new DataView(lastDownload.blob.bytes.buffer).getUint32(8,true)===320,"actual export dimensions");
 await $("scale-save").fire("click");ok(saved.size===1&&$("scale-caption").textContent.includes("Saved"),"local project save");
 await $("scale-zip").fire("click");ok(lastDownload.name.endsWith("-all-resolutions.zip"),"six PNG ZIP");const zip=lastDownload.blob;
 await $("scale-reset").fire("click");ok(pixel()[0]===120,"reset only active scale");$("scale-restore-zip").files=[zip];await $("scale-restore-zip").fire("change");await tab(20);ok(pixel()[0]===240,"restore exported ZIP edits");await tab(1);
 await $("scale-apply-native").fire("click");ok(lastNative.item==="hyper-beam"&&lastNative.w===16&&lastNative.rgba[0]===120,"1x handoff");
 await tab(8);ok($("scale-apply-native").disabled,"HD excluded from ROM editor");
 await $("scale-delete-project").fire("click");ok(saved.size===0&&$("scale-tools").hidden,"project deletion isolated");
 const high={w:128,h:128,scale:8,rgba:new Uint8ClampedArray(128*128*4)};high.rgba.set([1,2,3,255],0);await window.ForgeScaleEditor.start(meta,base,[high],8);
 ok($("scale-canvas").width===128&&pixel().join(",")==="1,2,3,255","original 8x imported at actual resolution");
 // Large boss poses legitimately omit 20x under the 1280-pixel cap.
 const large={w:97,h:59,rgba:new Uint8ClampedArray(97*59*4)};
 large.rgba.set([91,18,45,255],0);
 const boss={sourceGame:"mmx3",targetGame:"mmx3",item:"large-boss-fixture",display:"tracker"};
 await window.ForgeScaleEditor.start(boss,large,[],1);
 ok($("scale-canvas").width===97,"large base pose opens");
 await tab(10);ok($("scale-canvas").width===970,"large 10x resolution allowed");
 await tab(20);ok($("scale-canvas").width===970,"over-limit 20x unavailable");
 $("scale-color").value="#00ff40";$("scale-alpha").value="255";
 await $("scale-canvas").fire("pointerdown",{button:0,clientX:0,clientY:0,pointerId:1});await $("scale-canvas").fire("pointerup");await drain();
 await $("scale-zip").fire("click");const bigZip=lastDownload.blob;
 await $("scale-reset").fire("click");ok(pixel()[0]===91,"large scale reset");
 $("scale-restore-zip").files=[bigZip];await $("scale-restore-zip").fire("change");
 ok($("scale-status").textContent.includes("Restored"),"large ZIP restore with permitted subset");
 await tab(10);ok(pixel().join(",")==="0,255,64,255","large 10x edit survived ZIP restore");
 await tab(1);ok(pixel().join(",")==="91,18,45,255","large base unchanged");
 return n;
}
console.log("Passed "+await uiTest(...["scale-core.js","scale-workbench.js","index.html","core.js","cross.js","artist-core.js"].map(read))+" simulated multi-resolution editing, export and restore assertions.");
