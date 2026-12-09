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


let imported=null,downloaded=null,mode=null;
const bitmap={width:9,height:9,data:new Uint8ClampedArray(9*9*4),close(){}};
for(let y=0;y<9;y++)for(let x=0;x<9;x++)bitmap.data.set(x>=2&&x<=6&&y>=2&&y<=6?[240,10,20,255]:[0,0,0,255],(y*9+x)*4);
const window={document,ForgeScaleEditor:{start:async(meta,p)=>{imported={meta,p}}},ForgeWorkspace:{show:m=>mode=m}};
const fakeURL={createObjectURL:b=>{downloaded=b;return "blob:fixture"},revokeObjectURL(){}};
new Function("document","window","URL","setTimeout","createImageBitmap",["nes-boss-core.js","nes-boss-ui.js"].map(read).join("\n"))(document,window,fakeURL,()=>{},async()=>bitmap);
const nb=id=>$("nb-"+id);
assert.equal(nb("png").disabled,true);
nb("file").files=[{name:"fixture.png",size:101}];await nb("file").fire("change");
assert.equal(nb("controls").hidden,false);assert.equal(nb("preview").width,9);
nb("key").checked=true;nb("trim").checked=true;await nb("apply").fire("click");
assert.equal(nb("preview").width,5);assert.equal(nb("preview").height,5);
nb("name").value="Fixture Boss";await nb("png").fire("click");assert.equal(exported.at(-1),"m1-boss-fixture-boss.png");assert.equal(encoded.width,5);
await nb("png8").fire("click");assert.equal(exported.at(-1),"m1-boss-fixture-boss-8x.png");assert.equal(encoded.width,40);
await nb("edit").fire("click");assert.equal(imported.meta.sourceGame,"m1");assert.equal(imported.meta.display,"tracker");assert.equal(imported.p.w,5);
nb("w").value=100;await nb("apply").fire("click");assert.equal(nb("png").disabled,true);
await nb("tiles").fire("click");assert.equal(mode,"explorer");
console.log("NES capture UI tests passed");
