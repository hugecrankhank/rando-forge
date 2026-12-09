(function(){
"use strict";
const $=id=>document.getElementById("nb-"+id),C=ForgeNESBossCore;
if(!$("panel"))return;
let source=null,result=null,version=0;
const say=t=>$("status").textContent=t;
const run=fn=>async(...a)=>{try{await fn(...a)}catch(e){say(e.message||String(e))}};
const on=(id,event,fn)=>$(id).addEventListener(event,run(fn));
const item=()=>{const v=$("name").value.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70);if(!v)throw Error("Enter an asset name.");return "boss-"+v};
function buttons(){for(const id of ["png","png8","edit"])$(id).disabled=!result}
function paint(cv,p){cv.width=p.w;cv.height=p.h;const g=cv.getContext("2d"),im=g.createImageData(p.w,p.h);im.data.set(p.rgba);g.putImageData(im,0,0)}
function clearResult(){result=null;buttons();$("preview").width=$("preview").height=1}
function settings(){return {x:Number($("x").value),y:Number($("y").value),w:Number($("w").value),h:Number($("h").value)}}
function preview(){
  if(!source)throw Error("Choose a capture first.");
  clearResult();
  const color=$("key").checked?$("color").value.slice(1).match(/../g).map(v=>parseInt(v,16)):null;
  result=C.crop(source,settings(),{key:color,edgesOnly:$("edge").checked,trim:$("trim").checked});
  paint($("preview"),result);buttons();say(result.w+"×"+result.h+" pixels ready. Export or open in Bigger art.");
}
async function load(file){
  const token=++version;source=null;clearResult();$("controls").hidden=true;if(!file)return;
  if(file.size>16*1024*1024)throw Error("Choose a PNG up to 16 MiB.");
  let img,url;
  try{
    if(typeof createImageBitmap==="function")img=await createImageBitmap(file);
    else{url=URL.createObjectURL(file);img=new Image();img.src=url;await img.decode()}
    if(token!==version)return;
    const w=img.width,h=img.height;if(w>2048||h>2048||!w||!h)throw Error("Use a capture up to 2048×2048.");
    const cv=$("source");cv.width=w;cv.height=h;const g=cv.getContext("2d");g.drawImage(img,0,0);source={w,h,rgba:g.getImageData(0,0,w,h).data};
    for(const [id,v] of Object.entries({x:0,y:0,w:Math.min(320,w),h:Math.min(320,h)}))$(id).value=v;
    $("controls").hidden=false;preview();
  }finally{img?.close?.();if(url)URL.revokeObjectURL(url)}
}
async function exportPng(z){
  if(!result)throw Error("Preview an image first.");const filename=$("game").value+"-"+item()+(z===8?"-8x":"")+".png";
  const base=document.createElement("canvas");paint(base,result);
  const c=document.createElement("canvas");c.width=result.w*z;c.height=result.h*z;const g=c.getContext("2d");g.imageSmoothingEnabled=false;g.drawImage(base,0,0,c.width,c.height);
  const blob=await new Promise(r=>c.toBlob(r,"image/png"));if(!blob)throw Error("PNG encoding failed.");
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
on("file","change",e=>load(e.target.files[0]));
on("apply","click",preview);
for(const id of ["x","y","w","h","key","color","edge","trim"])on(id,"change",preview);
on("source","click",e=>{if(!source)return;const r=$("source").getBoundingClientRect(),x=Math.max(0,Math.min(source.w-1,Math.floor((e.clientX-r.left)*source.w/r.width))),y=Math.max(0,Math.min(source.h-1,Math.floor((e.clientY-r.top)*source.h/r.height)));const i=(y*source.w+x)*4;$("color").value="#"+Array.from(source.rgba.subarray(i,i+3),v=>v.toString(16).padStart(2,"0")).join("");$("key").checked=true;preview()});
on("png","click",()=>exportPng(1));on("png8","click",()=>exportPng(8));
on("edit","click",async()=>{if(!result)throw Error("Preview an image first.");const game=$("game").value;if(!window.ForgeScaleEditor)throw Error("Bigger art editor not loaded.");await window.ForgeScaleEditor.start({sourceGame:game,targetGame:game,item:item(),display:"tracker"},{w:result.w,h:result.h,rgba:result.rgba.slice()},[],1)});
on("tiles","click",()=>window.ForgeWorkspace.show("explorer"));
buttons();
})();
