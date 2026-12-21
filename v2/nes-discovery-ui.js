(function(){
"use strict";
const $=id=>document.getElementById("nd-"+id), C=ForgeNESDiscovery;
if(!$("panel"))return;
let nes=null,last=null,baseline=null,groups=[],timer=null,serial=0,epoch=0,pressed=new Set(),controllerPort=1;
let marioSource=null, rawLast=null;
let metroidSource=null, zeldaSource=null, zeldaGame=null, bossJob=0, extracting=false;
const say=s=>$("status").textContent=s;
const guard=fn=>async(...a)=>{try{await fn(...a)}catch(e){pause();say(e.message||String(e))}};
const on=(id,ev,fn)=>$(id).addEventListener(ev,guard(fn));
function paint(canvas,p){if(canvas.width!==p.w)canvas.width=p.w;if(canvas.height!==p.h)canvas.height=p.h;const g=canvas.getContext("2d"),im=g.createImageData(p.w,p.h);im.data.set(p.rgba);g.putImageData(im,0,0);return canvas}
function release(){if(nes)for(const k of pressed)nes.buttonUp(controllerPort,k);pressed.clear()}
function stopRunning(){if(timer!==null)clearInterval(timer);timer=null;$("run").textContent="Run"}
function pause(){stopRunning();release()}
function category(p){return p?.category || (p?.name?"boss":"candidate")}
function plural(p){return {enemy:"enemies",boss:"bosses",candidate:"candidates"}[category(p)]}
function controls(){for(const id of ["run","step","scan","baseline","port"])$(id).disabled=!nes||extracting;$("diff").disabled=!baseline||!nes||extracting;$("zip").disabled=!groups.length||extracting;$("bosses").hidden=!metroidSource;$("bosses").disabled=extracting;$("enemies").hidden=!(metroidSource||zeldaSource);$("enemies").textContent="Extract "+(zeldaGame?ForgeZeldaEnemies.titles[zeldaGame]:"Metroid")+" enemies";$("enemies").disabled=extracting;$("zip").textContent=groups[0]?.name?"Export "+category(groups[0])+" PNGs (1× and 8× ZIP)":"Export candidate ZIP (1× and 8×)"}
function advance(){if(nes)nes.frame()}
function scan(){pause();groups=C.assemble(C.sprites(nes.ppu),Number($("gap").value));gallery();say(groups.length+" candidate sprite groups in this frame. Groups are based on current sprite positions, not character recognition.")}
const slug=s=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60)||"candidate";
function label(i,p=groups[i]){if(p?.name)return (p.game||"m1")+"-"+category(p)+"-"+slug(p.name);return $("game").value+"-"+slug($("prefix").value)+"-"+String(i+1).padStart(2,"0")}
function png(p,z){const src=paint(document.createElement("canvas"),p),cv=document.createElement("canvas");cv.width=p.w*z;cv.height=p.h*z;const g=cv.getContext("2d");g.imageSmoothingEnabled=false;g.drawImage(src,0,0,cv.width,cv.height);return new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(Error("PNG export failed")),"image/png"))}
function download(name,blob){const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000)}
function gallery(){
 const grid=$("results");grid.replaceChildren();
 groups.forEach((p,i)=>{
   const card=document.createElement("div");card.className="panel nd-card";
   const name=document.createElement("strong");name.textContent=p.name||"Candidate "+(i+1);
   const cv=paint(document.createElement("canvas"),p);cv.className="nd-thumb";
   const detail=document.createElement("small");detail.textContent=p.w+"×"+p.h+" · "+(p.name?"in-game palette":p.tiles?p.tiles+" hardware sprite(s)":"changed region");
   const row=document.createElement("div");row.className="row";
   for(const z of [1,8]){const b=document.createElement("button");b.type="button";b.textContent=z+"× PNG";b.onclick=guard(async()=>download(label(i,p)+(z===8?"-8x":"")+".png",await png(p,z)));row.append(b)}
   const edit=document.createElement("button");edit.type="button";edit.textContent="Edit";edit.onclick=guard(async()=>{if(!window.ForgeScaleEditor)throw Error("Bigger art editor unavailable.");const game=p.name?(p.game||"m1"):$("game").value;await window.ForgeScaleEditor.start({sourceGame:game,targetGame:game,item:p.name?category(p)+"-"+slug(p.name):slug($("prefix").value)+"-"+String(i+1).padStart(2,"0"),display:"tracker"},{w:p.w,h:p.h,rgba:p.rgba.slice()},[],1)});row.append(edit);
   if(marioSource&&p.slots&&p.kind==="sprite"){
     const capture=document.createElement("button"), frame=serial, job=bossJob;
     capture.type="button";capture.textContent="Capture named draft";capture.onclick=guard(()=>captureMario(p,frame,job));row.append(capture);
   }
   card.append(name,cv,detail,row);grid.append(card);
 });controls();
}
async function load(bytes){
 bossJob++;extracting=false;marioSource=null;rawLast=null;$("mario-controls").hidden=true;metroidSource=null;zeldaSource=null;zeldaGame=null;pause();controllerPort=1;$("port").value="1";nes=null;last=baseline=null;groups=[];serial=0;gallery();controls();
 if(!(bytes instanceof Uint8Array)||bytes.length<16||bytes.length>16*1024*1024||![78,69,83,26].every((v,i)=>bytes[i]===v))throw Error("Choose an iNES-format .nes file, up to 16 MiB.");
 if(!window.jsnes?.NES)throw Error("NES runtime could not initialize.");
 const job=bossJob;
 const candidate=typeof ForgeMarioNESArt!=="undefined"?await ForgeMarioNESArt.identify(bytes):null;
 if(job!==bossJob)return;
 const boot=candidate?.file||bytes;
 let data="";for(let i=0;i<boot.length;i+=16384)data+=String.fromCharCode(...boot.subarray(i,i+16384));
 const instance=new window.jsnes.NES({emulateSound:false,onFrame:buf=>{rawLast=Uint32Array.from(buf);last=C.frame(buf);paint($("screen"),last);serial++;$("frames").textContent=String(serial)}});
 instance.loadROM(data);nes=instance;try{advance()}catch(e){nes=null;controls();throw e}metroidSource=typeof ForgeMetroidBosses !== "undefined" && ForgeMetroidBosses.supports(bytes)?bytes:null;zeldaGame=typeof ForgeZeldaEnemies!=="undefined" && ForgeZeldaEnemies.identify(bytes);zeldaSource=zeldaGame?bytes:null;
 if(typeof ForgeMarioNESArt!=="undefined"){
   if(candidate){marioSource=candidate;$("game").value=candidate.game;
     $("mario-name").replaceChildren(...ForgeMarioNESArt.profiles[candidate.game].items.map(name=>{const o=document.createElement("option");o.value=name;o.textContent=name;return o;}));
     $("mario-controls").hidden=false;
   }
 }
 controls();say("NES ROM loaded locally. Run or step, then scan the current scene.");
}
// A manually selected item/actor is a draft, not a verified semantic ID.
async function captureMario(candidate,frame,job){
  if(!marioSource||!nes||extracting)throw Error("Load a recognized Mario cartridge first.");
  if(frame!==serial||job!==bossJob||timer!==null||!groups.includes(candidate))
    throw Error("This sprite group is from an earlier scan. Pause and scan the current frame again before capturing a named draft.");
  const token=bossJob, source=marioSource, port=controllerPort, count=Number($("mario-count").value);
  if(!Number.isInteger(count)||count<1||count>60)throw Error("Choose 1–60 frames.");
  const name=($("mario-custom").value.trim()||$("mario-name").value).slice(0,60);
  if(!name)throw Error("Choose an item or name an animation.");
  const keys=$("mario-input").value?$("mario-input").value.split(",").map(Number):[];
  if(keys.some(k=>![0,1,5,6,7].includes(k)))throw Error("Unknown capture input.");
  pause();extracting=true;controls();
  const samples=[],evidence=[];
  try{
    for(let i=0;i<count;i++){
      if(token!==bossJob)throw Error("Cartridge changed.");
      if(i){
        for(const k of keys)nes.buttonDown(port,k);
        try{advance();}finally{for(const k of keys)nes.buttonUp(port,k);}
      }
      const pose=ForgeMarioNESArt.capture(nes.ppu,candidate.slots,{maxSize:32});
      const m=ForgeMarioNESArt.match(pose,rawLast);
      if(!m.opaque||m.matched!==m.opaque)throw Error("Opaque pixels do not match the current rendered scene; rescan a clear actor.");
      samples.push(pose);evidence.push({frame:serial,...m,palette:pose.paletteIndices});
    }
    const {image,animation}=ForgeMarioNESArt.sheet(samples),files=[],base=source.game+"-"+slug(name);
    for(const f of animation.frames){
      const rgba=new Uint8ClampedArray(f.w*f.h*4);
      for(let y=0;y<f.h;y++)rgba.set(image.rgba.subarray(((f.y+y)*image.w+f.x)*4,((f.y+y)*image.w+f.x+f.w)*4),y*f.w*4);
      for(const z of [1,8]){const b=await png({w:f.w,h:f.h,rgba},z);if(token!==bossJob)return;files.push({path:z+"x/"+base+"-"+f.key+".png",bytes:new Uint8Array(await b.arrayBuffer())});}
    }
    files.push({path:"animation.json",bytes:new TextEncoder().encode(JSON.stringify({...animation,game:source.game,romPayloadSHA256:source.hash,label:name,status:"user-labeled draft; pixel comparison only",controllerPort:port,slots:candidate.slots,evidence},null,2))});
    download(base+"-draft.zip",new Blob([ForgeArtistCore.zipWrite(files)],{type:"application/zip"}));
    say("Exported "+name+" draft: "+animation.frames.length+" distinct frame(s), "+count+" observed frame(s).");
  }finally{if(token===bossJob){extracting=false;controls();}}
}

async function extractNamed(bytes,enemies){
 const job=++bossJob;
 pause();extracting=true;groups=[];gallery();
 try {
   const zelda=enemies && typeof ForgeZeldaEnemies!=="undefined" && ForgeZeldaEnemies.identify(bytes);
   const extractor=zelda?ForgeZeldaEnemies:enemies?ForgeMetroidEnemies:ForgeMetroidBosses;
   const images=await extractor.extract(bytes,window.jsnes.NES,{
     progress:name=>say("Rendering "+name+"…"),
     checkpoint:async()=>{
       await new Promise(resolve=>setTimeout(resolve,0));
       if(job!==bossJob)throw Error("Extraction superseded.");
     }
   });
   if(job!==bossJob)return;
   groups=images;gallery();say(enemies?"Verified "+images.length+" enemy poses from "+(zelda?ForgeZeldaEnemies.titles[zelda]:"five areas")+". Choose a PNG or export all enemies.":"Verified three boss poses against their rendered rooms. Choose a PNG or export all three.");
 }catch(e){if(job===bossJob)say(e.message||String(e))}
 finally{if(job===bossJob){extracting=false;controls()}}
}
const extractBosses=bytes=>extractNamed(bytes,false), extractEnemies=bytes=>extractNamed(bytes,true);
async function openROM(bytes,game){
 const token=++epoch;if(ForgeCross.profiles[game]?.nes)$("game").value=game;
 await load(bytes);return token===epoch;
}
window.ForgeNESRuntime=Object.freeze({extractBosses,extractEnemies,openROM});
on("enemies","click",()=>extractEnemies(zeldaSource||metroidSource));
on("bosses","click",()=>extractBosses(metroidSource));
on("file","change",async e=>{const file=e.target.files[0],token=++epoch;if(!file)return;if(file.size>16*1024*1024)throw Error("ROM exceeds 16 MiB.");const bytes=new Uint8Array(await file.arrayBuffer());if(token===epoch)await load(bytes)});
on("source","click",async()=>{
 const src=window.ForgeNative?.romBytes("src");
 if(!src||![78,69,83,26].every((v,i)=>src[i]===v))throw Error("Load a recognized NES source ROM in Extract original ROM sprites, or choose a local .nes file here.");
 const meta=window.ForgeNative.loaded("src");
 await openROM(src,meta?.game);
});
on("run","click",()=>{if(timer!==null){pause();return}if(!nes)return;$("run").textContent="Pause";timer=setInterval(()=>{try{advance()}catch(e){pause();say(e.message||String(e))}},1000/60)});
on("step","click",()=>{stopRunning();try{advance()}finally{release()}});
on("scan","click",scan);
on("baseline","click",()=>{pause();if(!last)throw Error("Run at least one frame.");baseline={...last,rgba:last.rgba.slice()};controls();say("Reference frame saved. Run to a comparable scene, then compare changed regions.")});
on("diff","click",()=>{pause();groups=C.changes(baseline,last,Number($("min").value));gallery();say(groups.length+" candidate changed regions. Camera movement and animation may create unrelated results.")});
on("zip","click",async()=>{const list=groups.slice(),files=[];for(let i=0;i<list.length;i++)for(const z of [1,8]){const b=await png(list[i],z);files.push({path:z+"x/"+label(i,list[i])+".png",bytes:new Uint8Array(await b.arrayBuffer())})}if(list[0]?.name){
   const palettes=Object.fromEntries(list.map(p=>[p.name,p.palettes]));
   files.push({path:"nes-palettes.json",bytes:new TextEncoder().encode(JSON.stringify(palettes,null,2))});
 }download(list[0]?.name?({z1:"zelda-i-usa-rev1",z2:"zelda-ii-usa"}[list[0].game]||"metroid-usa")+"-"+plural(list[0])+".zip":"nes-scene-candidates.zip",new Blob([ForgeArtistCore.zipWrite(files)],{type:"application/zip"}));say("Exported "+list.length+" "+plural(list[0])+" at 1× and 8×.")});
const keys={ArrowUp:4,ArrowDown:5,ArrowLeft:6,ArrowRight:7,KeyZ:0,KeyX:1,Enter:3,ShiftLeft:2};
function press(k){if(nes&&!extracting&&!pressed.has(k)){nes.buttonDown(controllerPort,k);pressed.add(k)}}
function unpress(k){if(nes&&pressed.has(k)){nes.buttonUp(controllerPort,k);pressed.delete(k)}}
on("port","change",()=>{
 const next=Number($("port").value);
 if(!nes||extracting||![1,2].includes(next)){$("port").value=String(controllerPort);return;}
 // Release the actual old hardware port before assigning new input.
 release();controllerPort=next;
 say("Controller "+next+" selected. Run or step the current scene.");
});
$("panel").addEventListener("keydown",e=>{if(e.target?.matches?.("input,select,textarea")||!Object.hasOwn(keys,e.code)||!nes)return;e.preventDefault();press(keys[e.code])});
$("panel").addEventListener("keyup",e=>{if(Object.hasOwn(keys,e.code)){unpress(keys[e.code]);if(nes)e.preventDefault()}});
for(const b of $("pad").querySelectorAll("button[data-nd]")){const k=Number(b.dataset.nd);b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);press(k)});for(const event of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(event,()=>unpress(k));b.addEventListener("keydown",e=>{if(e.code==="Space"){e.preventDefault();press(k)}});b.addEventListener("keyup",e=>{if(e.code==="Space"){e.preventDefault();unpress(k)}})}
window.addEventListener("blur",release);
window.addEventListener("forge-workspace",e=>{if(e.detail!=="extract")pause()});
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
$("panel").addEventListener("toggle",()=>{if(!$("panel").open)pause()});
controls();
})();
