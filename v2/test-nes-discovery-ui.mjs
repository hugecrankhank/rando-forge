import fs from "node:fs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import { createHash } from "node:crypto";
const read=name=>fs.readFileSync(new URL(name,import.meta.url),"utf8");
const html=read("index.html");
let active=null,scroll=null,exported=[],encoded=null;
  class El{
    constructor(tag="div"){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.events={};this.classes=new Set();this.classList={toggle:(k,v)=>v===undefined?(this.classes.has(k)?this.classes.delete(k):this.classes.add(k)):v?this.classes.add(k):this.classes.delete(k),add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)};this.value="";this.textContent="";this.checked=false;this.disabled=false;this.files=[];}
    append(...children){this.children.push(...children);if(this.tagName==="SELECT"&&this.children.length&&this.value==="")this.value=this.children[0].value}
    replaceChildren(...children){this.children=[];if(this.tagName==="SELECT")this.value="";this.append(...children)}
    setAttribute(k,v){(this.attrs??={})[k]=v}
    querySelector(sel){
      for(const child of this.children){
        if(typeof child!=="object")continue;
        if(child.tagName===sel.toUpperCase()||(sel==='[aria-pressed="true"]'&&child.attrs?.["aria-pressed"]==="true"))return child;
        const nested=child.querySelector(sel);
        if(nested)return nested;
      }
      return null;
    }
    querySelectorAll(sel){return sel==="button"?this.children:[]}
    addEventListener(k,fn){(this.events[k]??=[]).push(fn)}
    async fire(k,more={}){for(const fn of this.events[k]||[])await fn({target:this,preventDefault(){},...more});}
    dispatchEvent(e){this.fire(e.type)}
    focus(){active=this}
    scrollIntoView(){scroll=this}
    remove(){}
    click(){if(this.download)exported.push(this.download);else if(this.onclick)return this.onclick();else return this.fire("click")}
  }
  class Canvas extends El{
    constructor(){super("canvas");this._w=16;this._h=16;this.data=new Uint8ClampedArray(1024)}
    get width(){return this._w}set width(w){this._w=w;this.data=new Uint8ClampedArray(w*this._h*4)}
    get height(){return this._h}set height(h){this._h=h;this.data=new Uint8ClampedArray(this._w*h*4)}
    getContext(){const c=this;return {
      fillStyle:"#ffffff",imageSmoothingEnabled:false,
      createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},
      putImageData(im,x,y){for(let j=0;j<im.height;j++)for(let i=0;i<im.width;i++)c.data.set(im.data.subarray((j*im.width+i)*4,(j*im.width+i)*4+4),((y+j)*c.width+x+i)*4)},
      getImageData(x,y,w,h){let d=new Uint8ClampedArray(w*h*4);for(let j=0;j<h;j++)for(let i=0;i<w;i++)d.set(c.data.subarray(((y+j)*c.width+x+i)*4,((y+j)*c.width+x+i)*4+4),(j*w+i)*4);return {width:w,height:h,data:d}},
      fillRect(x,y,w,h){const v=parseInt(String(this.fillStyle).slice(1,7),16)||0;for(let j=Math.max(0,y);j<Math.min(c.height,y+h);j++)for(let i=Math.max(0,x);i<Math.min(c.width,x+w);i++)c.data.set([v>>16&255,v>>8&255,v&255,255],(j*c.width+i)*4)},
      clearRect(){c.data.fill(0)},strokeRect(){},save(){},restore(){},setLineDash(){},
      drawImage(src,...a){let sx=0,sy=0,sw=src.width,sh=src.height,dx,dy,dw,dh;if(a.length===8)[sx,sy,sw,sh,dx,dy,dw,dh]=a;else{[dx,dy,dw=sw,dh=sh]=a;}for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){const tx=dx+x,ty=dy+y;if(tx<0||ty<0||tx>=c.width||ty>=c.height)continue;const i=((sy+Math.floor(y*sh/dh))*src.width+sx+Math.floor(x*sw/dw))*4;c.data.set(src.data.subarray(i,i+4),(ty*c.width+tx)*4)}}
    }}
    toBlob(fn){encoded={width:this.width,height:this.height,rgba:this.data.slice()};fn(new Blob([this.data],{type:"image/png"}))}
  }
  const elements={};for(const m of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){const [full,tag,attrs,id]=m,e=tag==="canvas"?new Canvas():new El(tag);const value=attrs.match(/\bvalue="([^"]*)"/);e.value=value?.[1]||"";e.hidden=/\bhidden\b/.test(attrs);e.open=/\bopen\b/.test(attrs);e.checked=/\bchecked\b/.test(attrs);e.disabled=/\bdisabled\b/.test(attrs);if(tag==="canvas"){e.width=+(attrs.match(/\bwidth="(\d+)"/)?.[1]||16);e.height=+(attrs.match(/\bheight="(\d+)"/)?.[1]||16)}if(tag==="select"){const tail=html.slice(m.index+full.length).split("</select>")[0],opts=[...tail.matchAll(/<option([^>]*)>([^<]*)<\/option>/g)];const o=opts.find(x=>/\bselected\b/.test(x[1]))||opts[0];e.options=opts.map(x=>({value:x[1].match(/\bvalue="([^"]*)"/)?.[1]??x[2]}));if(o)e.value=o[1].match(/\bvalue="([^"]*)"/)?.[1]??o[2];}elements[id]=e}
  const $=id=>{if(!elements[id])throw Error("Missing element "+id);return elements[id]};
  const document={getElementById:$,createTextNode:s=>s,createElement:tag=>tag==="canvas"?new Canvas():new El(tag),body:new El("body"),addEventListener(){},get activeElement(){return active}};


let imported=null,downloaded=null;
const ppu={spriteMem:new Array(256).fill(255),ptTile:Array.from({length:512},()=>({pix:new Array(64).fill(0)})),sprPalette:new Array(16).fill(0),f_spVisibility:1,f_spriteSize:0,f_spPatternTable:0,f_spClipping:1,vramMem:new Uint8Array(16384)};
ppu.spriteMem.splice(0,8,39,1,0,40,39,2,0,48);ppu.ptTile[1].pix.fill(1);ppu.ptTile[2].pix.fill(1);ppu.sprPalette[1]=0x0010ff;
const inputEvents=[];let actualCartridgeMode=false;
class NES{constructor(opts){this.opts=opts;this.ppu=ppu}loadROM(s){assert.equal(s.slice(0,4),"NES\x1a")}frame(){inputEvents.push(["frame"]);const screen=new Uint32Array(256*240);for(let y=40;y<48;y++)for(let x=40;x<56;x++)screen[y*256+x]=ppu.sprPalette[1];this.opts.onFrame(screen)}buttonDown(port,key){inputEvents.push(["down",port,key])}buttonUp(port,key){inputEvents.push(["up",port,key])}}
const window={document,addEventListener(){},jsnes:{NES},ForgeScaleEditor:{start:async(meta,p)=>{imported={meta,p}}}};
const fakeURL={createObjectURL:b=>{downloaded=b;return "blob:fixture"},revokeObjectURL(){}};
let captures=0;
// The real read-only capture/match/sheet functions use a synthetic PPU
// with two adjacent solid tiles. No commercial ROM or artwork is a fixture.
const captureCore=new Function(read("nes-discovery-core.js")+"\n"+read("mario-nes-art.js")+"\nreturn ForgeMarioNESArt;")();
const M={get profiles(){return actualCartridgeMode?captureCore.profiles:{smb1:{items:["Example draft"]}}},
  async identify(bytes){if(actualCartridgeMode)return captureCore.identify(bytes);return bytes[16]===1?{game:"smb1",hash:"synthetic-fixture",file:bytes.slice()}:null},
  capture(...args){captures++;return captureCore.capture(...args)},
  match:captureCore.match,sheet:captureCore.sheet
};
new Function("document","window","URL","setTimeout","ForgeMarioNESArt",["core.js","cross.js","artist-core.js","nes-discovery-core.js","nes-discovery-ui.js"].map(read).join("\n"))(document,window,fakeURL,()=>{},M);
const nd=id=>$("nd-"+id);
assert.equal(nd("scan").disabled,true);
const bytes=new Uint8Array(16+16384+8192);bytes.set([78,69,83,26,1,1]);
nd("file").files=[new Blob([bytes])];await nd("file").fire("change");
assert.equal(nd("scan").disabled,false);assert.equal(nd("frames").textContent,"1");
await nd("step").fire("click");assert.equal(nd("frames").textContent,"2");
await nd("scan").fire("click");assert.equal(nd("results").children.length,1);
const card=nd("results").children[0];assert.equal(card.children[1].width,16);
await card.children[3].children[0].onclick();assert.equal(exported.at(-1),"m1-candidate-01.png");
await card.children[3].children[1].onclick();assert.equal(encoded.width,128);
await card.children[3].children[2].onclick();assert.equal(imported.meta.display,"tracker");assert.equal(imported.p.w,16);
await nd("zip").fire("click");assert.equal(exported.at(-1),"nes-scene-candidates.zip");assert.ok(new TextDecoder().decode(await downloaded.arrayBuffer()).includes("8x/m1-candidate-01.png"));
await nd("baseline").fire("click");assert.equal(nd("diff").disabled,false);
await nd("diff").fire("click");assert.equal(nd("results").children.length,0);assert.equal(nd("zip").disabled,true);
// Port switching releases the correct original controller. The Step path
// samples a held button once before clearing it, never on the other port.
assert.equal(nd("port").value,"1");
inputEvents.length=0;
await nd("panel").fire("keydown",{code:"ArrowRight"});
nd("port").value="2";await nd("port").fire("change");
await nd("panel").fire("keydown",{code:"KeyZ"});
await nd("step").fire("click");
assert.deepEqual(inputEvents,[["down",1,7],["up",1,7],["down",2,0],["frame"],["up",2,0]]);
await nd("panel").fire("keyup",{code:"KeyZ"});
assert.equal(inputEvents.length,5,"no duplicated input release");
await nd("panel").fire("keydown",{code:"ArrowLeft"});
await nd("scan").fire("click");
assert.deepEqual(inputEvents.slice(-2),[["down",2,6],["up",2,6]]);
window.ForgeNative={romBytes:()=>bytes.slice(),loaded:()=>({game:"smb1"})};
await nd("source").fire("click");
assert.equal(nd("port").value,"1","new source starts on controller 1");
assert.equal(nd("frames").textContent,"1");
console.log("NES controller port selection, held-input step, release and source handoff passed.");



// Named-only NES source handoff and invalidated scan provenance.
const mario=bytes.slice();mario[16]=1;
window.ForgeNative={romBytes:()=>mario.slice(),loaded:()=>({game:"smb1"})};
await nd("source").fire("click");
assert.equal(nd("game").value,"smb1");
assert.equal(nd("mario-controls").hidden,false);
assert.equal(nd("mario-name").value,"Example draft");
await nd("scan").fire("click");
let capture=nd("results").children[0].children[3].children[3];
assert.equal(capture.textContent,"Capture named draft");
await nd("step").fire("click");
await capture.onclick();
assert.match(nd("status").textContent,/earlier scan/);
assert.equal(captures,0);
await nd("scan").fire("click");
capture=nd("results").children[0].children[3].children[3];
nd("mario-count").value="3";
await capture.onclick();
assert.equal(captures,3);
assert.match(nd("status").textContent,/1 distinct frame\(s\), 3 observed frame\(s\)/);
assert.equal(exported.at(-1),"smb1-example-draft-draft.zip");
assert.equal(downloaded.type,"application/zip");
const draft=new TextDecoder().decode(await downloaded.arrayBuffer());
assert.match(draft,/"observedFrames": 3/);
assert.match(draft,/"status": "user-labeled draft; pixel comparison only"/);
assert.match(draft,/"matched": 128/);
assert.equal(await window.ForgeNESRuntime.openROM(mario.slice()),true);
assert.equal(nd("game").value,"smb1");
assert.equal(nd("frames").textContent,"1");
console.log("NES runtime scene discovery, source handoff and stale scan guards passed");

// Optional local cartridge integration. Only boot and input dispatch are
// tested here; no screenshots, sprite files, saves or cartridge bytes are
// written by this test.
const marioRuntimeDir=process.argv.indexOf("--mario-runtime-dir");
if(marioRuntimeDir!==-1){
 actualCartridgeMode=true;const require=createRequire(import.meta.url);window.jsnes=require("./emu/jsnes/jsnes.min.js");
 const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
 for(const game of ["smb1","smb2","smb3"]){
  const file=new Uint8Array(fs.readFileSync(join(process.argv[marioRuntimeDir+1],game+".nes"))),before=digest(file);
  window.ForgeNative={romBytes:()=>file.slice(),loaded:()=>({game})};
  await nd("source").fire("click");
  assert.equal(nd("mario-controls").hidden,false,nd("status").textContent);
  assert.equal(nd("game").value,game);assert.equal(nd("port").value,"1");
  nd("port").value="2";await nd("port").fire("change");
  await nd("panel").fire("keydown",{code:"KeyZ"});await nd("step").fire("click");
  assert.equal(nd("frames").textContent,"2");assert.equal(digest(file),before);
  console.log(game,"local runtime handoff, player-two input dispatch and frame step passed");
 }
}
