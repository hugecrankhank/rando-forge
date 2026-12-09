import fs from "node:fs";
import assert from "node:assert/strict";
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
const ppu={spriteMem:new Array(256).fill(255),ptTile:Array.from({length:512},()=>({pix:new Array(64).fill(0)})),sprPalette:new Array(16).fill(0),f_spVisibility:1,f_spriteSize:0,f_spPatternTable:0,f_spClipping:1};
ppu.spriteMem.splice(0,8,39,1,0,40,39,2,0,48);ppu.ptTile[1].pix.fill(1);ppu.ptTile[2].pix.fill(1);ppu.sprPalette[1]=0x0010ff;
class NES{constructor(opts){this.opts=opts;this.ppu=ppu}loadROM(s){assert.equal(s.slice(0,4),"NES\x1a")}frame(){this.opts.onFrame(new Uint32Array(256*240))}buttonDown(){}buttonUp(){}}
const window={document,addEventListener(){},jsnes:{NES},ForgeScaleEditor:{start:async(meta,p)=>{imported={meta,p}}}};
const fakeURL={createObjectURL:b=>{downloaded=b;return "blob:fixture"},revokeObjectURL(){}};
new Function("document","window","URL","setTimeout",["core.js","cross.js","artist-core.js","nes-discovery-core.js","nes-discovery-ui.js"].map(read).join("\n"))(document,window,fakeURL,()=>{});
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
console.log("NES runtime scene discovery simulated UI and export tests passed");
