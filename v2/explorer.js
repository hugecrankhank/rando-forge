(function explorer(){
"use strict";
const $=id=>document.getElementById("rx-"+id), root=document.getElementById("workspace-explorer"), C=ForgeExplorerCore, L=ForgeExtractionLayouts, W=ForgeWholeROM;
if(!root)return;
let rom=null, data=null, info=null, region=null, offset=0, selected=null, palette=[], w=16,h=16,parts=new Map(),undo=[],frames=[],active=-1,timer=null,playing=0,loadToken=0,layouts=[],layoutHash=null,scanEpoch=0,scanBusy=false,scanResults=[],scanPalette=[],scanPage=0,scanSelected=new Map();
const say=t=>$("status").textContent=t;
const guard=fn=>async(...args)=>{try{await fn(...args)}catch(e){say(e.message||String(e))}};
const on=(id,fn,event="click")=>$(id).addEventListener(event,guard(fn));
const fmt=()=>$("format").value;
const slug=s=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80)||"sprite";
const item=()=>["character","enemy","boss","other"].includes($("category").value)?slug($("category").value)+"-"+slug($("name").value):slug($("name").value);
const name=()=>slug($("game").value)+"-"+item();
const button=(label,fn)=>{const b=document.createElement("button");b.type="button";b.setAttribute("aria-label",label);b.title=label;b.onclick=guard(fn);return b};
function draw(c,p){c.width=p.w;c.height=p.h;const g=c.getContext("2d"),im=g.createImageData(p.w,p.h);im.data.set(p.rgba);g.putImageData(im,0,0);return c}
function canvas(p){return draw(document.createElement("canvas"),p)}
function scale(p,z){const c=document.createElement("canvas");c.width=p.w*z;c.height=p.h*z;const g=c.getContext("2d");g.imageSmoothingEnabled=false;g.drawImage(canvas(p),0,0,c.width,c.height);return c}
function png(p,z=1){return new Promise((resolve,reject)=>scale(p,z).toBlob(b=>b?resolve(b):reject(Error("PNG export failed")),"image/png"))}
function download(file,blob){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
function makePart(indices,x=0,y=0){return {indices:indices.slice(),x,y,palette:palette.slice(),fx:$("flipx").checked,fy:$("flipy").checked,transparent:$("transparent").checked}}
const image=()=>C.compose([...parts.values()],w,h);
const visible=p=>p.rgba.some((v,i)=>i%4===3&&v);
const requireImage=()=>{const p=image();if(!visible(p))throw Error("Place a visible tile before exporting");return p};
function checkpoint(){undo.push({w,h,parts:new Map(parts)});if(undo.length>32)undo.shift()}
function stop(){clearInterval(timer);timer=null;$("play").textContent="Play"}
function updatePalette(){
  const n=2**(C.stride[fmt()]/8);
  palette=Array.from({length:n},(_,i)=>n===4?[0x000000,0x6b8cff,0xffcf5a,0xffffff][i]:Math.round(i*255/(n-1))*0x010101);
  renderPalette();
}
function renderPalette(){
  $("palette").replaceChildren(...palette.map((c,i)=>{const label=document.createElement("label");label.textContent=String(i);const inp=document.createElement("input");inp.type="color";inp.value="#"+c.toString(16).padStart(6,"0");inp.setAttribute("aria-label","Palette color "+i);inp.addEventListener("input",()=>{palette[i]=parseInt(inp.value.slice(1),16);browse()});label.append(inp);return label}));
}
function setRegion(r){region=r;offset=r.start;selected=null;browse()}
function selectTile(at){selected=at;$("erase").checked=false;highlight()}
function highlight(){
 for(const b of $("tiles").children)b.setAttribute("aria-pressed",String(Number(b.dataset.offset)===selected));
 $("selected").textContent=selected===null?"Choose a tile.":"Selected: "+C.hex(selected);
}
function browse(){
 if(!region)return;
 const n=C.stride[fmt()], max=region.end-n;
 offset=Math.min(max,Math.max(region.start,offset));if(max<region.start){selected=null;$("prev").disabled=$("next").disabled=true;$("selected").textContent="No tile selected.";$("tiles").replaceChildren();$("range").textContent="No complete tiles in region";$("offset").value=C.hex(region.start);return}
 $("offset").value=C.hex(offset);
 const count=Math.min(128,Math.floor((region.end-offset)/n));
 $("range").textContent=C.hex(offset)+" – "+C.hex(offset+count*n-1)+" · "+count+" tiles";
 $("prev").disabled=offset<=region.start;$("next").disabled=offset+count*n>=region.end;
 const buttons=[];
 for(let i=0;i<count;i++){const a=offset+i*n,indices=C.tile(data,a,fmt()),b=button("Tile "+C.hex(a),()=>selectTile(a));b.dataset.offset=a;
   const p=makePart(indices);p.fx=p.fy=false;b.append(canvas(C.compose([p],8,8)));buttons.push(b)}
 $("tiles").replaceChildren(...buttons);highlight();
}
function board(){
 $("width").value=w;$("height").value=h;$("board").style.gridTemplateColumns="repeat("+(w/8)+",minmax(0,1fr))";
 const cells=[];
 for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=8){const key=x+","+y,b=button("Cell "+(x/8+1)+", "+(y/8+1),()=>{
    if(!$("erase").checked&&selected===null)throw Error("Select a tile first");
    checkpoint();if($("erase").checked)parts.delete(key);else {const p=makePart(C.tile(data,selected,fmt()),x,y);p.origin=data===rom?{offset:selected,format:fmt()}:null;parts.set(key,p)}board();
 });
 const p=parts.get(key);b.append(canvas(C.compose(p?[{...p,x:0,y:0}]:[],8,8)));cells.push(b)}
 $("board").replaceChildren(...cells);$("undo").disabled=!undo.length;
 const has=visible(image());for(const id of ["png","png8","editor","add","layout-add"])$(id).disabled=!has||id==="editor"&&(w>64||h>64||$("game").value==="other");
}
function renderLayouts(){
 const previous=$("layout-list").value; $("layout-list").replaceChildren(...layouts.map(a=>new Option(a.name,a.name)));
 if(layouts.some(a=>a.name===previous))$("layout-list").value=previous;
 $("layout-count").textContent=layouts.length+" of "+L.LIMIT+" layouts ready";
 for(const id of ["layout-save","layout-export","layout-remove","layout-preview"])$(id).disabled=!layouts.length;
}
function frameUI(){
 $("frames").replaceChildren(...frames.map((f,i)=>{const b=button("Frame "+(i+1),()=>{stop();active=i;frameUI()});b.setAttribute("aria-pressed",String(i===active));b.append(canvas(f),document.createTextNode(String(i+1)));return b}));
 if(active>=0)draw($("preview"),frames[active]);else draw($("preview"),{w,h,rgba:new Uint8ClampedArray(w*h*4)});
 for(const id of ["remove","play","sheet","gif","zip"])$(id).disabled=!frames.length;
 $("left").disabled=active<=0;$("right").disabled=active<0||active>=frames.length-1;
}
function raw(){data=rom;const s=$("region");s.replaceChildren(...info.regions.map((r,i)=>new Option(r.label,String(i))));$("format").value=info.format;updatePalette();setRegion(info.regions[0]);say(info.note)}
async function load(file,game){
 if(!file)return;if((parts.size||frames.length||layouts.length)&&!window.confirm("Loading another ROM clears the current assembly, frames and unsaved layouts. Continue?"))return;
 const token=++loadToken;
 if(typeof ForgeHubROMArt!=="undefined") clearNamed();
 if(file.size>32*1024*1024)throw Error("File exceeds 32 MiB");
 const bytes=new Uint8Array(await file.arrayBuffer()), parsed=C.regions(bytes,file.name);
 if(token!==loadToken)return;
 stop();rom=bytes;info=parsed;parts.clear();undo=[];frames=[];active=-1;layouts=[];layoutHash=null;renderLayouts();resetScan();
 if(game&&[...$("game").options].some(o=>o.value===game))$("game").value=game;
 if(typeof ForgeHubROMArt!=="undefined") {
   const identified=await ForgeHubROMArt.identify(bytes);
   if(token!==loadToken)return;
   if(identified) {
     namedSource=identified;
     $("game").value=identified.game;
     $("native-title").textContent=ForgeCross.profiles[identified.game].name+" · named ROM artwork";
     $("native-art").hidden=false;
     $("native-discover").hidden=!ForgeCross.profiles[identified.game].nes;
   }
 }
 const metroid=typeof ForgeMetroidBosses!=="undefined" && ForgeMetroidBosses.supports(bytes);
 const zelda=typeof ForgeZeldaEnemies!=="undefined" && ForgeZeldaEnemies.identify(bytes);
 if(metroid||zelda)$("game").value=metroid?"m1":zelda;
 $("boss-row").hidden=!(metroid||zelda);
 $("bosses").hidden=!metroid;
 $("enemies").textContent="Extract "+(zelda?ForgeZeldaEnemies.titles[zelda]:"Metroid")+" enemies";
 $("controls").hidden=false;raw();board();frameUI();say(file.name+" · "+info.note);return true;
}
let namedSource=null, namedAssets=[], namedGroup=[], namedRanges=[], namedPlayback=0, namedPlaying=false, namedJob=null;
function cancelNamedPlayback(){
 namedPlayback++;namedPlaying=false;$("native-play").textContent="Play effect";$("native-phase-play").textContent="Play full phase";
}
function resetNamedResults(){
 cancelNamedPlayback();
 $("native-play").hidden=$("native-phase-play").hidden=$("native-sheet").hidden=true;
 namedAssets=[];namedGroup=[];namedRanges=[];
 $("native-asset").replaceChildren();$("native-group").replaceChildren();
 $("native-results").hidden=true;
}
function namedReadUI(busy,label="Read named artwork"){
 $("native-read").disabled=busy;
 $("native-read").textContent=busy?"Reading artwork…":label;
 $("native-cancel").hidden=!busy;
 $("native-progress-bar").hidden=!busy;
 $("native-results").setAttribute("aria-busy",String(busy));
}
function clearNamed(){
 namedJob=null;namedSource=null;
 resetNamedResults();namedReadUI(false);
 $("native-art").hidden=$("native-discover").hidden=true;
 $("native-progress").textContent=$("native-message").textContent="";
}
function cancelNamedRead(){
 if(!namedJob)return;
 namedJob=null;resetNamedResults();namedReadUI(false,"Read again");
 $("native-progress").textContent="Read canceled. No partial results were kept.";
 $("native-message").textContent="Select Read again to retry with the same local ROM.";
}
function selectedNamed(){return namedGroup[Number($("native-asset").value)]}
function phaseSegments(asset){
 const phase=asset?.animation?.continuation;
 if(!phase?.completePhase)return [];
 const clips=namedAssets.filter(a=>a.animation?.continuation?.phase===phase.phase&&a.animation.continuation.completePhase)
   .sort((a,b)=>a.animation.continuation.segment-b.animation.continuation.segment);
 if(!clips.length)return [];
 const last=clips.at(-1).animation.continuation;
 if(clips[0].animation.continuation.observedStart!==0||!last.finalSegment||
   !Number.isInteger(last.terminalHoldFrames)||last.terminalHoldFrames<0||
   last.observedEnd+last.terminalHoldFrames!==last.nativeReturnFrame)return [];
 for(let i=1;i<clips.length;i++)if(clips[i-1].animation.continuation.observedEnd!==clips[i].animation.continuation.observedStart)return [];
 return clips;
}
function previewNamed(){
 cancelNamedPlayback();
 const asset=selectedNamed(), p=asset.render();
 $("native-play").hidden=$("native-sheet").hidden=!asset.animation;$("native-phase-play").hidden=!phaseSegments(asset).length;
 if(!p)throw Error("Could not decode "+asset.label);
 draw($("native-preview"),p);
 $("native-message").textContent=asset.label+" · "+p.w+" × "+p.h+" pixels"+
   (asset.purchase?" · "+(asset.purchase.bonusOfItemId!==undefined?"native bonus on "+asset.purchase.nativePrice+" gold purchase":"native purchase: "+asset.purchase.nativePrice+" gold"):"")+
   (asset.animation?" · "+asset.animation.frames.length+" aligned frames; ZIP includes timing and individual PNGs":"")+
   (asset.animation?.kind==="native-screen-overlay"?" · palette swatch for full 256×240 viewport":"")+
   (asset.animation?.viewport?.mode==="nes-grayscale-mask"?" · viewport grayscale effect":"")+
   (asset.animation?.continuation?" · native frames "+asset.animation.continuation.observedStart+"–"+asset.animation.continuation.observedEnd+
     (asset.animation.continuation.completePhase?" · complete phase available in segments":" · partial phase; unverified gaps omitted"):"");
}
function namedRange(){
 const start=Number($("native-page").value)||0;
 return namedRanges.find(p=>p.start===start)||namedRanges[0];
}
function chooseNamedPage(){
 const {start,end}=namedRange();
 const page=namedGroup.slice(start,end);
 $("native-asset").replaceChildren(...page.map((a,i)=>new Option(a.label,String(start+i))));
 previewNamed();
}
function chooseNamedGroup(){
 namedGroup=namedAssets.filter(a=>a.group===$("native-group").value);
 namedRanges=[];
 if(namedGroup[0]?.animation){
   // A combat ZIP has sheets, two scales per frame and timing JSON. Fixed
   // 250-asset pages would exceed the existing ZIP writer limits as the
   // roster grows. Bound by both file count and conservative pixel budget.
   let start=0,bytes=0,files=0;
   const budget=64*1024*1024,maxFiles=480;
   for(let i=0;i<namedGroup.length;i++){
     const a=namedGroup[i].animation;
     const sw=Math.max(...a.frames.map(f=>f.x+f.w)),sh=Math.max(...a.frames.map(f=>f.y+f.h));
     const pixelBytes=(sw*sh+a.frames.reduce((n,f)=>n+f.w*f.h,0))*4*65;
     const fileCount=3+a.frames.length*2;
     if(i>start&&(bytes+pixelBytes>budget||files+fileCount>maxFiles)){
       namedRanges.push({start,end:i});start=i;bytes=files=0;
     }
     bytes+=pixelBytes;files+=fileCount;
   }
   if(start<namedGroup.length)namedRanges.push({start,end:namedGroup.length});
 }else for(let i=0;i<namedGroup.length;i+=250)namedRanges.push({start:i,end:Math.min(i+250,namedGroup.length)});
 const pages=namedRanges.map(({start,end})=>new Option((start+1)+"–"+end,String(start)));
 $("native-page").replaceChildren(...pages);$("native-page-label").hidden=pages.length===1;
 $("native-zip").textContent=namedGroup[0]?.animation?(pages.length===1?"Download animation ZIP":"Download animation range ZIP"):pages.length===1?"Download category ZIP":"Download selected range ZIP";
 chooseNamedPage();
}
async function readNamed(){
   const source=namedSource,token=loadToken;
   if(!source||namedJob)return 0;
   const job={count:0};namedJob=job;
   const current=()=>namedJob===job&&loadToken===token&&source===namedSource;
   const ensureCurrent=()=>{if(!current())throw Error("Named read canceled or source changed.");};
   resetNamedResults();namedReadUI(true);
   $("native-progress").textContent="Reading local ROM · 0 entries found";
   $("native-message").textContent="Checking captured artwork. Larger games may take a moment.";
   try {
     const checkpoint=async()=>{
       await new Promise(resolve=>setTimeout(resolve,0));
       ensureCurrent();
     };
     const onProgress=({count})=>{
       ensureCurrent();job.count=count;
       $("native-progress").textContent="Reading local ROM · "+count+" "+(count===1?"entry":"entries")+" found";
     };
     // Yield before invoking a potentially CPU-heavy local reader so the
     // progress indicator and Cancel button can paint on slower devices.
     await checkpoint();
     const assets=await ForgeHubROMArt.assets(source,{jsnes:window.jsnes,snes:window.Snes9xCore,wasm:"./emu/snes9x.wasm",checkpoint,onProgress});
     ensureCurrent();
     if(!assets.length)throw Error("No named artwork was decoded.");
     namedAssets=assets;
     const groups=[...new Set(assets.map(a=>a.group))];
     $("native-group").replaceChildren(...groups.map(g=>new Option(g+" ("+assets.filter(a=>a.group===g).length+")",g)));
     $("native-results").hidden=false;chooseNamedGroup();
     $("native-progress").textContent="Read complete · "+assets.length+" entries in "+groups.length+" "+(groups.length===1?"category":"categories")+".";
     namedReadUI(false,"Read again");return assets.length;
   }catch(e){
     if(current()){
       resetNamedResults();namedReadUI(false,"Read again");
       $("native-progress").textContent="Read did not complete.";
       $("native-message").textContent=(e.message||String(e))+" Select Read again to retry.";
     }
     return 0;
   }finally{if(current())namedJob=null;}
}
if(typeof ForgeHubROMArt!=="undefined"){
 on("native-read",readNamed);on("native-cancel",cancelNamedRead);
 on("native-discover",async()=>{
   const source=namedSource, token=loadToken;
   if(!source||!ForgeCross.profiles[source.game]?.nes)throw Error("Choose a recognized NES source.");
   if(!window.ForgeNESRuntime?.openROM||!window.ForgeWorkspace?.open)throw Error("NES runtime discovery did not initialize. Reload the page.");
   $("native-discover").disabled=true;cancelNamedRead();cancelNamedPlayback();
   try{
     const opened=await window.ForgeNESRuntime.openROM(source.file.slice(),source.game);
     if(opened&&token===loadToken)window.ForgeWorkspace.open("nd-panel","extract");
   }finally{$("native-discover").disabled=false;}
 });
 on("native-page",chooseNamedPage,"change");on("native-group",chooseNamedGroup,"change");on("native-asset",previewNamed,"change");
 on("native-sheet",previewNamed);
 function animationFrame(image,f){
   const rgba=new Uint8ClampedArray(f.w*f.h*4);
   for(let y=0;y<f.h;y++)rgba.set(image.rgba.subarray(((f.y+y)*image.w+f.x)*4,((f.y+y)*image.w+f.x+f.w)*4),y*f.w*4);
   return {w:f.w,h:f.h,rgba};
 }
 function playbackFrame(image,frame,animation,fullPhase){
   const pose=animationFrame(image,frame),bounds=animation.viewport?.playbackBounds;
   if(!fullPhase||!bounds)return pose;
   const [left,top,w,h]=bounds,x=animation.viewport.origin[0]-left,y=animation.viewport.origin[1]-top;
   if(x<0||y<0||x+pose.w>w||y+pose.h>h)throw Error("Invalid phase playback bounds");
   const rgba=new Uint8ClampedArray(w*h*4);
   for(let row=0;row<pose.h;row++)rgba.set(pose.rgba.subarray(row*pose.w*4,(row+1)*pose.w*4),((row+y)*w+x)*4);
   return {w,h,rgba};
 }
 async function playNamed(fullPhase=false){
   if(namedPlaying){previewNamed();return;}
   const asset=selectedNamed();if(!asset?.animation)return;
   const clips=fullPhase?phaseSegments(asset):[asset];if(!clips.length)return;
   const token=++namedPlayback;namedPlaying=true;
   $("native-play").textContent="Stop effect";$("native-phase-play").textContent="Stop phase";
   // Keep the established sheet export limits: decode each segment only
   // when it plays, with no fabricated boundary pause between segments.
   const delay=n=>new Promise(resolve=>setTimeout(resolve,n*1000/60.0988));
   try{
     for(const clip of clips){
       if(token!==namedPlayback)return;
       const a=clip.animation,image=clip.render(),frames=new Map(a.frames.map(f=>[f.key,playbackFrame(image,f,a,fullPhase)]));
       $("native-message").textContent=clip.label+" · playing native effect";
       for(const step of a.timeline){
         if(token!==namedPlayback)return;
         draw($("native-preview"),frames.get(step.key));await delay(step.durationFrames);
       }
       if(token!==namedPlayback)return;
       draw($("native-preview"),frames.get(a.finalFrame));
       if(fullPhase&&a.continuation.finalSegment&&a.continuation.terminalHoldFrames)await delay(a.continuation.terminalHoldFrames);
     }
     if(token!==namedPlayback)return;
     $("native-message").textContent=asset.label+(fullPhase?" · full phase complete":" · effect complete")+
       (asset.animation.continuation&&!asset.animation.continuation.completePhase?" (verified segment only)":"")+"; Show sheet returns to the aligned export";
   }finally{if(token===namedPlayback){namedPlaying=false;$("native-play").textContent="Play effect";$("native-phase-play").textContent="Play full phase";}}
 }
 on("native-play",()=>playNamed());
 on("native-phase-play",()=>playNamed(true));
 for(const [id,z] of [["native-png",1],["native-png8",8]])on(id,async()=>{
   const asset=selectedNamed(),name=namedSource.game+"-"+asset.id;
   download(name+"-"+z+"x.png",await png(asset.render(),z));
 });
 on("native-edit",async()=>{
   const asset=selectedNamed(),game=namedSource.game;
   await window.ForgeScaleEditor.start({sourceGame:game,targetGame:game,item:asset.id,display:"tracker"},asset.render(),[],1);
 });
 on("native-zip",async()=>{
   const group=namedGroup.slice(),game=namedSource.game,token=loadToken;
   // Each ZIP stays within the existing artist import file-count limit.
   const {start,end}=namedRange(),pageIndex=namedRanges.findIndex(p=>p.start===start),pageCount=namedRanges.length;
   {
     const files=[];
     for(const asset of group.slice(start,end)){
       const image=asset.render();
       for(const z of [1,8]){
         const blob=await png(image,z);
         if(token!==loadToken)return;
         files.push({path:game+"/tracker/"+z+"x/"+asset.id+".png",bytes:new Uint8Array(await blob.arrayBuffer())});
       }
       if(asset.animation){
         const base=game+"/animations/"+asset.id+"/",a=asset.animation;
         for(const f of a.frames){
           const frame=animationFrame(image,f);
           for(const z of [1,8]){
             const blob=await png(frame,z);
             if(token!==loadToken)return;
             files.push({path:base+z+"x/"+f.key+".png",bytes:new Uint8Array(await blob.arrayBuffer())});
           }
         }
         files.push({path:base+"animation.json",bytes:new TextEncoder().encode(JSON.stringify({...a,game,asset:asset.id},null,2)+"\n")});
       }
     }
     const suffix=pageCount>1?"-"+(1+pageIndex):"";
     download(game+"-"+slug(group[0].group)+suffix+".zip",new Blob([ForgeArtistCore.zipWrite(files)],{type:"application/zip"}));
   }
 });
}
async function shelf(){
 const list=await window.ForgeROMs?.list()||[];
 $("shelf").replaceChildren(new Option("Select from ROM library",""),...list.map(r=>new Option(r.name,r.hash)));
 return list;
}
on("file",e=>load(e.target.files[0]),"change");
on("bosses",async()=>{
  window.ForgeWorkspace.open("nd-panel","extract");
  await window.ForgeNESRuntime.extractBosses(rom);
});
on("enemies",async()=>{
  window.ForgeWorkspace.open("nd-panel","extract");
  await window.ForgeNESRuntime.extractEnemies(rom);
});
on("refresh",shelf);on("shelf",async()=>{const hash=$("shelf").value,list=await window.ForgeROMs?.list()||[],r=list.find(v=>v.hash===hash);if(r)await load(new File([r.bytes],r.name),r.game)},"change");
on("region",()=>{if(data===rom)setRegion(info.regions[Number($("region").value)])},"change");
on("format",()=>{selected=null;updatePalette();browse()},"change");
on("transparent",browse,"change");
function parsedOffset(id="offset"){const s=$(id).value.trim();if(!/^(?:0x)?[0-9a-f]+$/i.test(s))throw Error("Enter a hexadecimal file offset");const n=parseInt(s,16);if(!Number.isSafeInteger(n))throw Error("Invalid offset");return n}
on("pal-load",()=>{const at=parsedOffset("pal-offset"),nes=fmt()==="Nes2",n=palette.length,step=nes?1:2;if(at+n*step>rom.length)throw Error("Palette exceeds file bounds");palette=Array.from({length:n},(_,i)=>nes?ForgeCore.NES[rom[at+i]&63]:ForgeCore.fromWord(rom[at+i*2]|rom[at+i*2+1]<<8));renderPalette();browse();say("Read "+n+" colors at "+C.hex(at)+". Existing placed tiles retain their palettes.")});
on("jump",()=>{const at=parsedOffset();if(at<region.start||at+C.stride[fmt()]>region.end)throw Error("That offset is outside this region");offset=at;browse()});
on("prev",()=>{offset=Math.max(region.start,offset-128*C.stride[fmt()]);browse()});
on("next",()=>{const next=offset+128*C.stride[fmt()];if(next+C.stride[fmt()]<=region.end){offset=next;browse()}});
on("decompress",()=>{
 if(data!==rom)throw Error("Return to the raw ROM before decoding another stream");
 const at=parsedOffset();if(at<region.start||at>=region.end)throw Error("Offset is outside this region");
 const result=ForgeROM.decompress(rom,at,$("codec").value==="sm",65536);
 if(!result.data.length||at+result.length>region.end)throw Error("Invalid or incomplete graphics stream");
 data=result.data;$("region").replaceChildren(new Option("Decoded stream from "+C.hex(at),"0"));setRegion({start:0,end:data.length});
 say("Decoded "+data.length+" bytes from "+C.hex(at)+". Select the correct tile format.");
});
on("raw",raw);
on("size",()=>{const nw=Number($("width").value),nh=Number($("height").value);C.compose([],nw,nh);if(frames.length&&(nw!==w||nh!==h))throw Error("Remove saved animation frames before changing canvas size");checkpoint();w=nw;h=nh;for(const [key,p] of parts)if(p.x>=w||p.y>=h)parts.delete(key);board()});
on("clear",()=>{checkpoint();parts.clear();board()});
on("undo",()=>{if(!undo.length)return;const prev=undo[undo.length-1];if(frames.length&&(prev.w!==w||prev.h!==h))throw Error("Remove saved frames before undoing a size change");({w,h,parts}=undo.pop());board()});
on("game",board,"change");
on("target",()=>{const v=$("target").value;if(!v)return;$("game").value="z2";$("category").value=v==="Crystal"?"quest":v.includes("Thrust")?"technique":"spell";$("name").value=slug(v)+($("category").value==="spell"?"-spell":"");board()},"change");
on("png",async()=>download(name()+".png",await png(requireImage())));
on("png8",async()=>download(name()+"-8x.png",await png(requireImage(),8)));
on("editor",()=>{const p=requireImage();if(w>64||h>64||$("game").value==="other")throw Error("The shared editor accepts known games and sprites up to 64×64");window.ForgeEditor.importArtist({game:$("game").value,item:item(),display:"pickup",...p,scale:1,name:name()})});
on("add",()=>{if(frames.length>=32)throw Error("32 frame limit");stop();frames.push(requireImage());active=frames.length-1;frameUI()});
on("remove",()=>{stop();frames.splice(active,1);active=Math.min(active,frames.length-1);frameUI()});
function moveFrame(d){const next=active+d;if(next<0||next>=frames.length)return;stop();[frames[active],frames[next]]=[frames[next],frames[active]];active=next;frameUI()}
on("left",()=>moveFrame(-1));on("right",()=>moveFrame(1));
const delay=()=>Math.max(50,Math.min(2000,Number($("delay").value)||150));
on("play",()=>{if(timer){stop();return}playing=Math.max(0,active);$("play").textContent="Pause";timer=setInterval(()=>{draw($("preview"),frames[playing]);playing=(playing+1)%frames.length},delay())});
on("sheet",async()=>{const fs=frames.slice(),cols=Math.min(8,fs.length),rows=Math.ceil(fs.length/cols),c=document.createElement("canvas");c.width=w*cols;c.height=h*rows;const g=c.getContext("2d");fs.forEach((f,i)=>g.drawImage(canvas(f),i%cols*w,Math.floor(i/cols)*h));const blob=await new Promise(r=>c.toBlob(r));if(blob)download(name()+"-sheet.png",blob)});
on("gif",()=>download(name()+".gif",new Blob([C.gif(frames,delay())],{type:"image/gif"})));
on("zip",async()=>{const fs=frames.slice(),base=name(),files=[];for(let i=0;i<fs.length;i++){for(const z of [1,8]){const b=await png(fs[i],z);files.push({path:z+"x/"+base+"-"+String(i+1).padStart(2,"0")+".png",bytes:new Uint8Array(await b.arrayBuffer())})}}
 files.push({path:"manifest.json",bytes:new TextEncoder().encode(JSON.stringify({name:base,game:$("game").value,category:$("category").value,item:item(),width:fs[0].w,height:fs[0].h,frames:fs.length,delay_ms:delay()},null,2))});
 download(base+".zip",new Blob([ForgeArtistCore.zipWrite(files)],{type:"application/zip"}));
});
function scanKey(c){return c.regionStart+":"+c.offset}
function scanButtons(){
 $("scan-go").disabled=scanBusy;$("scan-cancel").disabled=!scanBusy;
 $("scan-export").disabled=!scanSelected.size||scanBusy;
 $("scan-selected").textContent=scanSelected.size+" selected (max 64)";
}
function resetScan(){
 scanEpoch++;scanBusy=false;scanResults=[];scanPage=0;scanPalette=[];scanSelected.clear();
 $("scan-region").replaceChildren(new Option("All regions",""));$("scan-progress").value=0;
 $("scan-status").textContent="No scan yet.";drawScan();
}
function scanImage(c){return C.compose(W.imageParts(rom,c.offset,c.format,c.cols,c.rows,scanPalette),c.cols*8,c.rows*8)}
function drawScan(){
 const list=scanResults.filter(c=>!$("scan-region").value||String(c.regionStart)===$("scan-region").value);
 scanPage=Math.max(0,Math.min(scanPage,Math.ceil(list.length/W.PAGE)-1));
 const pages=Math.ceil(list.length/W.PAGE);
 $("scan-page").textContent=list.length?("Page "+(scanPage+1)+" / "+pages+" · "+list.length+" candidates"):"0 results";
 $("scan-prev").disabled=!scanPage||scanBusy;$("scan-next").disabled=scanPage>=pages-1||scanBusy;
 const cards=list.slice(scanPage*W.PAGE,(scanPage+1)*W.PAGE).map(c=>{
   const card=document.createElement("div");card.className="panel";card.style.minWidth="0";
   const caption=document.createElement("small");caption.textContent=c.region+" · "+C.hex(c.offset)+" · score "+c.score;
   const cv=canvas(scanImage(c));cv.style.width="100%";cv.style.height="96px";cv.style.objectFit="contain";cv.style.imageRendering="pixelated";cv.style.background="repeating-conic-gradient(#343c46 0 25%,#1a2028 0 50%) 0/12px 12px";
   const label=document.createElement("label");label.className="check";const check=document.createElement("input");check.type="checkbox";check.checked=scanSelected.has(scanKey(c));
   check.addEventListener("change",()=>{const k=scanKey(c);if(check.checked){if(scanSelected.size>=64){check.checked=false;$("scan-status").textContent="Select up to 64 candidates per ZIP.";return}scanSelected.set(k,c)}else scanSelected.delete(k);scanButtons()});
   label.append(check,document.createTextNode(" Select"));const open=button("Open candidate in assembly",()=>{if(frames.length)throw Error("Remove animation frames before restoring another assembly.");checkpoint();w=c.cols*8;h=c.rows*8;parts=new Map(W.imageParts(rom,c.offset,c.format,c.cols,c.rows,scanPalette).map(p=>[p.x+","+p.y,p]));$("name").value="candidate-"+c.offset.toString(16);board();say("Candidate "+C.hex(c.offset)+" opened in assembly. Tile order and palette are unverified.");$("board").scrollIntoView?.({block:"center"})});open.textContent="Open in assembly";
   card.append(caption,cv,label,open);return card;
 });
 $("scan-grid").replaceChildren(...cards);scanButtons();
}
on("scan-go",async()=>{
 if(!rom)throw Error("Load a ROM first.");
 const [cols,rows]=$("scan-shape").value.split("x").map(Number),options={format:fmt(),cols,rows,deep:$("scan-deep").checked},source=rom;
 W.plan(source,info.regions,options);resetScan();const token=scanEpoch;
 scanBusy=true;scanPalette=palette.slice();scanButtons();$("scan-status").textContent="Scanning file regions…";
 try{
   const r=await W.scan(source,info.regions,options,{canceled:()=>token!==scanEpoch||source!==rom,progress:p=>{if(token!==scanEpoch)return;$("scan-progress").max=Math.max(1,p.total);$("scan-progress").value=p.visited;$("scan-status").textContent=p.region+" · "+p.visited.toLocaleString()+" / "+p.total.toLocaleString()+" windows"}});
   if(token!==scanEpoch||source!==rom)return;
   scanResults=r.candidates;const byRegion=new Map(scanResults.map(c=>[c.regionStart,c.region]));
   $("scan-region").replaceChildren(new Option("All regions",""),...Array.from(byRegion,([k,v])=>new Option(v,String(k))));
   $("scan-status").textContent="Scanned "+r.visited.toLocaleString()+" windows across "+r.stats.length+" regions. Retained "+r.candidates.length+" ranked candidates (up to "+W.PER_REGION+" per region). These are not verified sprites.";
 }catch(e){if(token===scanEpoch)$("scan-status").textContent=e.message||String(e)}
 finally{if(token===scanEpoch){scanBusy=false;drawScan()}}
});
on("scan-cancel",()=>{if(!scanBusy)return;scanEpoch++;scanBusy=false;$("scan-status").textContent="Scan canceled. Start again when ready.";drawScan()});
on("scan-region",()=>{scanPage=0;drawScan()},"change");
on("scan-prev",()=>{scanPage--;drawScan()});on("scan-next",()=>{scanPage++;drawScan()});
on("scan-export",async()=>{
 const chosen=[...scanSelected.values()],source=rom,pal=scanPalette.slice(),game=$("game").value;
 if(!chosen.length)throw Error("Select at least one candidate.");
 const files=[],items=[];
 for(const c of chosen){
   const base=game+"-candidate-"+c.offset.toString(16),p=C.compose(W.imageParts(source,c.offset,c.format,c.cols,c.rows,pal),c.cols*8,c.rows*8);
   for(const z of [1,8]){const b=await png(p,z);files.push({path:z+"x/"+base+".png",bytes:new Uint8Array(await b.arrayBuffer())})}
   items.push({name:base,offset:c.offset,region:c.region,format:c.format,width:p.w,height:p.h,score:c.score});
 }
 files.push({path:"manifest.json",bytes:new TextEncoder().encode(JSON.stringify({format:"rando-forge-raw-candidates",verification:"heuristic; not verified sprites or game palettes",palette:pal,items},null,2))});
 download("whole-rom-candidates.zip",new Blob([ForgeArtistCore.zipWrite(files)],{type:"application/zip"}));say("Exported "+chosen.length+" unverified candidates.");
});
async function currentHash(){
 const source=rom;if(!source)throw Error("Load the exact source file first.");
 const h=layoutHash||await L.fingerprint(source);
 if(source!==rom)throw Error("Source changed. Try again.");
 layoutHash=h;return h;
}
on("layout-add",async()=>{
 requireImage();await currentHash();
 const a=L.fromAssembly({name:name(),game:$("game").value,category:$("category").value,item:item(),w,h},parts,rom);
 const at=layouts.findIndex(v=>v.name===a.name);
 if(at>=0){if(!window.confirm("Replace the saved layout named "+a.name+"?"))return;layouts[at]=a}
 else{if(layouts.length>=L.LIMIT)throw Error("Layout queue is full.");layouts.push(a)}
 renderLayouts();$("layout-list").value=a.name;say("Saved extraction layout "+a.name+". Download the layout file to reuse it later.");
});
on("layout-remove",()=>{const at=layouts.findIndex(a=>a.name===$("layout-list").value);if(at>=0){layouts.splice(at,1);renderLayouts()}});
on("layout-save",async()=>download("extraction-layouts.json",new Blob([JSON.stringify(L.manifest(await currentHash(),layouts),null,2)],{type:"application/json"})));
on("layout-import",async e=>{
 const file=e.target.files[0];if(!file)return;if(file.size>2*1024*1024)throw Error("Layout JSON exceeds 2 MiB.");
 const source=rom,h=await currentHash(),doc=JSON.parse(await file.text());
 if(source!==rom)throw Error("Source changed during import.");
 const checked=L.verify(doc,h,source);
 if(layouts.length&&!window.confirm("Replace the current layout queue with this file?"))return;
 layouts=checked.assets;renderLayouts();say("Loaded "+layouts.length+" revision-matched extraction layouts.");
},"change");
on("layout-preview",()=>{
 const a=layouts.find(v=>v.name===$("layout-list").value);if(!a)throw Error("Select a saved layout.");
 if(frames.length)throw Error("Remove animation frames before loading an extraction layout.");
 checkpoint();w=a.w;h=a.h;parts=new Map(L.parts(a,rom).map(p=>[p.x+","+p.y,p]));
 $("game").value=a.game;$("category").value=a.category;$("name").value=["character","enemy","boss","other"].includes(a.category)?a.item.replace(new RegExp("^"+a.category+"-"),""):a.item;
 board();say("Restored "+a.name+" from source bytes.");
});
on("layout-export",async()=>{
 const source=rom,h=await currentHash(),doc=L.verify(L.manifest(h,layouts.slice()),h,source),files=[];
 for(const a of doc.assets){
   const p=L.extract(a,source);
   for(const z of [1,8]){const b=await png(p,z);files.push({path:z+"x/"+a.name+".png",bytes:new Uint8Array(await b.arrayBuffer())})}
 }
 files.push({path:"extraction-layouts.json",bytes:new TextEncoder().encode(JSON.stringify(doc,null,2))});
 download("automatic-extraction.zip",new Blob([ForgeArtistCore.zipWrite(files)],{type:"application/zip"}));say("Extracted "+doc.assets.length+" saved layouts into a 1×/8× ZIP.");
});
window.addEventListener("forge-workspace",e=>{if(e.detail==="explorer")guard(shelf)();else{stop();if(scanBusy){scanEpoch++;scanBusy=false;$("scan-status").textContent="Scan canceled when leaving ROM Explorer.";drawScan()}}});
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
window.ForgeExplorer=Object.freeze({load,readNamed});
if(window.ForgeWorkspace?.current==="explorer")guard(shelf)();
})();
