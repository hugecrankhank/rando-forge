(function(){
"use strict";
const $=id=>document.getElementById("nd-"+id), C=ForgeNESDiscovery;
if(!$("panel"))return;
let nes=null,last=null,baseline=null,groups=[],timer=null,serial=0,epoch=0,pressed=new Set();
const say=s=>$("status").textContent=s;
const guard=fn=>async(...a)=>{try{await fn(...a)}catch(e){pause();say(e.message||String(e))}};
const on=(id,ev,fn)=>$(id).addEventListener(ev,guard(fn));
function paint(canvas,p){if(canvas.width!==p.w)canvas.width=p.w;if(canvas.height!==p.h)canvas.height=p.h;const g=canvas.getContext("2d"),im=g.createImageData(p.w,p.h);im.data.set(p.rgba);g.putImageData(im,0,0);return canvas}
function release(){if(nes)for(const k of pressed)nes.buttonUp(1,k);pressed.clear()}
function pause(){if(timer!==null)clearInterval(timer);timer=null;release();$("run").textContent="Run"}
function controls(){for(const id of ["run","step","scan","baseline"])$(id).disabled=!nes;$("diff").disabled=!baseline||!nes;$("zip").disabled=!groups.length}
function advance(){if(nes)nes.frame()}
function scan(){pause();groups=C.assemble(C.sprites(nes.ppu),Number($("gap").value));gallery();say(groups.length+" candidate sprite groups in this frame. Groups are based on current sprite positions, not character recognition.")}
const slug=s=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60)||"candidate";
function label(i){return $("game").value+"-"+slug($("prefix").value)+"-"+String(i+1).padStart(2,"0")}
function png(p,z){const src=paint(document.createElement("canvas"),p),cv=document.createElement("canvas");cv.width=p.w*z;cv.height=p.h*z;const g=cv.getContext("2d");g.imageSmoothingEnabled=false;g.drawImage(src,0,0,cv.width,cv.height);return new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(Error("PNG export failed")),"image/png"))}
function download(name,blob){const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000)}
function gallery(){
 const grid=$("results");grid.replaceChildren();
 groups.forEach((p,i)=>{
   const card=document.createElement("div");card.className="panel nd-card";
   const name=document.createElement("strong");name.textContent="Candidate "+(i+1);
   const cv=paint(document.createElement("canvas"),p);cv.className="nd-thumb";
   const detail=document.createElement("small");detail.textContent=p.w+"×"+p.h+" · "+(p.tiles?p.tiles+" hardware sprite(s)":"changed region");
   const row=document.createElement("div");row.className="row";
   for(const z of [1,8]){const b=document.createElement("button");b.type="button";b.textContent=z+"× PNG";b.onclick=guard(async()=>download(label(i)+(z===8?"-8x":"")+".png",await png(p,z)));row.append(b)}
   const edit=document.createElement("button");edit.type="button";edit.textContent="Edit";edit.onclick=guard(async()=>{if(!window.ForgeScaleEditor)throw Error("Bigger art editor unavailable.");const game=$("game").value;await window.ForgeScaleEditor.start({sourceGame:game,targetGame:game,item:slug($("prefix").value)+"-"+String(i+1).padStart(2,"0"),display:"tracker"},{w:p.w,h:p.h,rgba:p.rgba.slice()},[],1)});row.append(edit);
   card.append(name,cv,detail,row);grid.append(card);
 });controls();
}
async function load(bytes){
 pause();nes=null;last=baseline=null;groups=[];serial=0;gallery();controls();
 if(!(bytes instanceof Uint8Array)||bytes.length<16||bytes.length>16*1024*1024||![78,69,83,26].every((v,i)=>bytes[i]===v))throw Error("Choose an iNES-format .nes file, up to 16 MiB.");
 if(!window.jsnes?.NES)throw Error("NES runtime could not initialize.");
 let data="";for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.subarray(i,i+16384));
 const instance=new window.jsnes.NES({emulateSound:false,onFrame:buf=>{last=C.frame(buf);paint($("screen"),last);serial++;$("frames").textContent=String(serial)}});
 instance.loadROM(data);nes=instance;try{advance()}catch(e){nes=null;controls();throw e}controls();say("NES ROM loaded locally. Run or step, then scan the current scene.");
}
on("file","change",async e=>{const file=e.target.files[0],token=++epoch;if(!file)return;if(file.size>16*1024*1024)throw Error("ROM exceeds 16 MiB.");const bytes=new Uint8Array(await file.arrayBuffer());if(token===epoch)await load(bytes)});
on("source","click",async()=>{epoch++;const src=window.ForgeNative?.romBytes("src");if(!src)throw Error("Load a NES source ROM in the adjacent native extraction tool first.");const meta=window.ForgeNative.loaded("src");if(["z1","z2","m1"].includes(meta?.game))$("game").value=meta.game;await load(src)});
on("run","click",()=>{if(timer!==null){pause();return}if(!nes)return;$("run").textContent="Pause";timer=setInterval(()=>{try{advance()}catch(e){pause();say(e.message||String(e))}},1000/60)});
on("step","click",()=>{pause();advance()});
on("scan","click",scan);
on("baseline","click",()=>{pause();if(!last)throw Error("Run at least one frame.");baseline={...last,rgba:last.rgba.slice()};controls();say("Reference frame saved. Run to a comparable scene, then compare changed regions.")});
on("diff","click",()=>{pause();groups=C.changes(baseline,last,Number($("min").value));gallery();say(groups.length+" candidate changed regions. Camera movement and animation may create unrelated results.")});
on("zip","click",async()=>{const list=groups.slice(),files=[];for(let i=0;i<list.length;i++)for(const z of [1,8]){const b=await png(list[i],z);files.push({path:z+"x/"+label(i)+".png",bytes:new Uint8Array(await b.arrayBuffer())})}download("nes-scene-candidates.zip",new Blob([ForgeArtistCore.zipWrite(files)],{type:"application/zip"}));say("Exported "+list.length+" candidates at 1× and 8×.")});
const keys={ArrowUp:4,ArrowDown:5,ArrowLeft:6,ArrowRight:7,KeyZ:0,KeyX:1,Enter:3,ShiftLeft:2};
function press(k){if(nes&&!pressed.has(k)){nes.buttonDown(1,k);pressed.add(k)}}
function unpress(k){if(nes&&pressed.has(k)){nes.buttonUp(1,k);pressed.delete(k)}}
$("panel").addEventListener("keydown",e=>{if(e.target?.matches?.("input,select,textarea")||!Object.hasOwn(keys,e.code)||!nes)return;e.preventDefault();press(keys[e.code])});
$("panel").addEventListener("keyup",e=>{if(Object.hasOwn(keys,e.code)){unpress(keys[e.code]);if(nes)e.preventDefault()}});
for(const b of $("pad").querySelectorAll("button[data-nd]")){const k=Number(b.dataset.nd);b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);press(k)});for(const event of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(event,()=>unpress(k));b.addEventListener("keydown",e=>{if(e.code==="Space"){e.preventDefault();press(k)}});b.addEventListener("keyup",e=>{if(e.code==="Space"){e.preventDefault();unpress(k)}})}
window.addEventListener("blur",release);
window.addEventListener("forge-workspace",e=>{if(e.detail!=="extract")pause()});
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
$("panel").addEventListener("toggle",()=>{if(!$("panel").open)pause()});
controls();
})();
