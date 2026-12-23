(function alttpArtUI(A) {
 "use strict";
 const $=id=>document.getElementById("aa-"+id),on=(id,ev,fn)=>$(id).addEventListener(ev,e=>Promise.resolve().then(()=>fn(e)).catch(err=>note(err.message||String(err),true)));
 const encoder=new TextEncoder(),state={core:null,context:null,romHash:null,romName:null,sheets:[],snapshot:null,screen:null,objects:[],frames:[],staged:new Map(),patch:null,load:0,selection:null,view:null},keys={ArrowUp:"UP",ArrowDown:"DOWN",ArrowLeft:"LEFT",ArrowRight:"RIGHT",z:"B",x:"A",a:"Y",s:"X",q:"L",w:"R",Enter:"START",Shift:"SELECT"};
 let running=false,raf=0,lastTick=0,carry=0,frameNo=0,drag=null,busy=false;
 const pressed=new Set(),touch=new Map();
 function note(m,error=false){$("status").textContent=m;$("status").classList.toggle("error",error)}
 const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>A.hex(v)).join("");
 function draw(cv,art){cv.width=art.w;cv.height=art.h;const g=cv.getContext("2d"),p=g.createImageData(art.w,art.h);p.data.set(art.rgba);g.putImageData(p,0,0)}
 function download(name,bytes,type){const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement("a");a.download=name;a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
 async function png(art){const c=document.createElement("canvas");draw(c,art);const blob=await new Promise(r=>c.toBlob(r,"image/png"));if(!blob)throw Error("PNG export failed.");return new Uint8Array(await blob.arrayBuffer())}
 const manifest=(files,m)=>files.push({path:"manifest.json",bytes:encoder.encode(JSON.stringify(m,null,2))});
 async function zip(name,files,m){manifest(files,m);download(name,ForgeArtistCore.zipWrite(files),"application/zip")}
 const option=(value,text)=>new Option(text,String(value));
 function pause(){running=false;cancelAnimationFrame(raf);$("run").textContent="Run";pressed.clear();touch.clear();}
 function mask(){let m=0;for(const k of [...pressed,...touch.values()])m|=1<<Snes9xCore.BTN[k];return m}
 function step(render=true){state.core.runFrame(mask(),0);frameNo++;if(render)draw($("screen"),A.frame(state.core.frame()))}
 function tick(t){
  if(!running)return;
  try{if(!lastTick)lastTick=t;carry=Math.min(100,carry+t-lastTick);lastTick=t;const dt=1000/(state.core.fps||60);while(carry>=dt){step(false);carry-=dt;}draw($("screen"),A.frame(state.core.frame()));raf=requestAnimationFrame(tick)}catch(err){pause();note(err.message,true)}
 }
 function clearReview(){state.patch=null;$("approve").checked=false;$("approve").disabled=true;$("bps").disabled=true;$("patch").disabled=!state.staged.size;$("patch-note").textContent=state.staged.size?state.staged.size+" sheet(s) staged; review before exporting.":"No staged changes."}
 function resetCapture(){state.snapshot=state.screen=state.view=state.selection=null;state.objects=[];state.frames=[];$("capture-controls").hidden=true;frameNotice();}
 async function load(bytes,name){
  if(busy)return;
  if((state.staged.size||state.frames.length)&&!confirm("Discard the current captured frames and staged changes when switching cartridges?"))return;
  busy=true;pause();const token=++state.load;$("live").hidden=$("sheets").hidden=true;resetCapture();state.core=state.context=null;state.sheets=[];state.index=null;state.staged.clear();clearReview();
  try{
   if(!(bytes instanceof Uint8Array)||bytes.length<524288||bytes.length>8*1024*1024+512||(bytes.length%1024!==0&&bytes.length%1024!==512))throw Error("Choose a valid local SNES cartridge file.");
   state.romHash=await digest(bytes);state.romName=name;
   let sheetError="";
   try{const c=await ForgeROM.identify(bytes,digest);if(c.game!=="alttp")throw Error("Choose ALTTP rather than "+c.revision);state.sheets=A.sheets(c);state.context=c;}catch(e){sheetError=e.message;}
   if(state.sheets.length){$("sheet").replaceChildren(...state.sheets.map(s=>option(s.id,"$"+A.hex(s.id)+" · "+s.data.length+" bytes"+(s.format?" · "+s.format.replace("Snes","")+"bpp":" · unverified encoding"))));$("palette").replaceChildren(option("guide","Index guide (not game colors)"));sheetView(true);$("sheets").hidden=false;}
   note("Starting the local SNES emulator…");
   try{
    const core=await Snes9xCore.create("./emu/snes9x.wasm");if(token!==state.load)return;if(!core.load(bytes))throw Error("Emulator rejected this cartridge.");
    state.core=core;frameNo=0;step();$("live").hidden=false;
    note((state.context?state.context.revision:"Local SNES ROM · revision not recognized")+" · "+(state.sheets.length?state.sheets.length+" graphics sheets ready.":"Runtime capture available; native sheet patching unavailable ("+sheetError+")."));
   }catch(e){note((state.sheets.length?"Sheet browser is ready. ":"")+"Emulator could not start: "+e.message,true);}
  }finally{busy=false;}
 }
 on("file","change",async e=>{const f=e.target.files[0];if(f){if(f.size>8*1024*1024+512)throw Error("ROM file too large.");await load(new Uint8Array(await f.arrayBuffer()),f.name);}e.target.value=""});
 async function source(){const b=window.ForgeNative?.romOriginal?.("src")||window.ForgeNative?.romBytes?.("src");if(!b||window.ForgeNative?.loaded("src")?.game!=="alttp")throw Error("Load an ALTTP source ROM above, or choose the local ROM file here.");await load(b,window.ForgeNative.loaded("src").filename);}
 on("use-source","click",source);
 $("jump").hidden=window.ForgeNative?.loaded?.("src")?.game!=="alttp";
 window.addEventListener("forge-native-loaded",e=>{if(e.detail.side==="src")$("jump").hidden=e.detail.game!=="alttp";});
 on("jump","click",async()=>{window.ForgeWorkspace?.open("aa-panel","extract");await source();});
 on("run","click",()=>{if(!state.core)throw Error("Load a cartridge.");if(running){pause();return;}running=true;lastTick=carry=0;$("run").textContent="Pause";$("screen").focus({preventScroll:true});raf=requestAnimationFrame(tick)});
 on("step","click",()=>{if(!state.core)throw Error("Load a cartridge.");pause();step()});
 on("sram","change",async e=>{const f=e.target.files[0],core=state.core;if(!f||!core)return;pause();if(f.size>512*1024)throw Error("Save RAM too large.");const b=new Uint8Array(await f.arrayBuffer());if(state.core!==core)return;const ram=core.sram();if(!ram.length||b.length!==ram.length)throw Error("Save RAM size must match this cartridge ("+ram.length+" bytes).");ram.set(b);core.reset();step();note("Loaded local save RAM into the temporary emulator.");e.target.value=""});
 $("screen").addEventListener("keydown",e=>{const k=keys[e.key]||keys[e.key.toLowerCase()];if(k){e.preventDefault();pressed.add(k)}});
 window.addEventListener("keyup",e=>{const k=keys[e.key]||keys[e.key.toLowerCase()];if(k)pressed.delete(k)});
 $("screen").addEventListener("blur",()=>pressed.clear());
 for(const b of $("pad").querySelectorAll("[data-aa-pad]")){b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch.set(e.pointerId,b.dataset.aaPad)});for(const ev of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(ev,e=>touch.delete(e.pointerId));}
 window.addEventListener("blur",()=>{pressed.clear();touch.clear()});
 document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
 window.addEventListener("forge-workspace",e=>{if(e.detail!=="extract")pause()});
 $("panel").addEventListener("toggle",()=>{if(!$("panel").open)pause()});
 function fillPalette(){const old=$("palette").value,options=[option("guide","Index guide (not game colors)")],count={Snes2:4,Snes3:8,Snes4:16}[$("sheet-format").value]||8;if(state.snapshot){for(let i=0;i<256;i+=count)options.push(option(i,(i<128?"BG":"OBJ")+" CGRAM $"+A.hex(i)+"–$"+A.hex(i+count-1)));}$("palette").replaceChildren(...options);if(options.some(x=>x.value===old))$("palette").value=old;}
 function captured(){
  if(!state.core)throw Error("Load a cartridge.");pause();
  state.captureFrame=frameNo;state.screen=A.frame(state.core.frame());state.snapshot=A.snapshot(state.core.saveState());state.objects=A.objects(state.snapshot);
  const container=$("oam");container.replaceChildren();
  for(const o of state.objects){const l=document.createElement("label"),c=document.createElement("input");c.type="checkbox";c.dataset.slot=o.slot;c.checked=true;l.className="check";l.append(c,document.createTextNode(" #"+o.slot+" ("+o.x+","+o.y+") · "+o.w+"×"+o.h));container.append(l);}
  $("capture-controls").hidden=false;$("view").value="screen";fillPalette();if(state.sheets.length)sheetView();renderView(true);note("Captured frame "+frameNo+" · "+state.objects.length+" nonempty visible OBJ parts. Choose a view and select a region.");
 }
 on("capture","click",captured);
 function slots(){return [...$("oam").querySelectorAll("input:checked")].map(c=>Number(c.dataset.slot))}
 function currentView(){
  const v=$("view").value;
  if(v==="screen")return state.screen;
  if(v==="objects")return A.objectLayer(state.objects,slots());
  return A.background(state.snapshot,Number(v.slice(2)));
 }
 function renderView(full=false){
  state.view=null;const v=$("view").value;$("oam-chooser").hidden=v!=="objects";
  const out=currentView();state.view=out;$("match-panel").hidden=!state.sheets.length||v==="screen";$("match-list").replaceChildren();$("match-note").textContent="Compare selected live tiles with clean ROM sheets; shared or unmatched tiles require review.";draw($("view-canvas"),out);$("selection").width=out.w;$("selection").height=out.h;
  $("view-note").textContent=v==="screen"?"Exact emulator framebuffer; all visible layers and HUD are composited.":v==="objects"?"Raw OAM sprite layer with transparency; select parts to isolate an actor. BG occlusion and color effects are not reproduced.":"Raw BG"+out.layout.layer+" tilemap · "+out.w+" × "+out.h+" · "+out.layout.bpp+"bpp. Map origin, not camera position; zero pixels transparent.";
  if(full||!state.selection||state.selection.x+state.selection.w>out.w||state.selection.y+state.selection.h>out.h)setRect({x:0,y:0,w:out.w,h:out.h});else setRect(state.selection);
 }
 function setRect(r){state.selection=r;$("match-list").replaceChildren();for(const key of ["x","y","w","h"])$(key).value=r[key];const cv=$("selection"),g=cv.getContext("2d");g.clearRect(0,0,cv.width,cv.height);g.strokeStyle="#ffdf50";g.lineWidth=1;g.strokeRect(r.x+.5,r.y+.5,Math.max(0,r.w-1),Math.max(0,r.h-1));$("edit").disabled=r.w>320||r.h>320;}
 function region(){if(!state.view)throw Error("Capture a supported view first.");const r=Object.fromEntries(["x","y","w","h"].map(k=>[k,Number($(k).value)]));const art=A.crop(state.view,r);setRect(r);return art}
 on("view","change",()=>{try{renderView(true)}catch(e){state.view=null;$("match-panel").hidden=true;$("view-note").textContent=e.message;note(e.message,true)}});on("all-region","click",()=>{if(state.view)setRect({x:0,y:0,w:state.view.w,h:state.view.h})});
 for(const key of ["x","y","w","h"])on(key,"change",region);
 on("oam","change",()=>renderView(false));
 for(const [id,checked] of [["oam-all",true],["oam-none",false]])on(id,"click",()=>{for(const c of $("oam").querySelectorAll("input"))c.checked=checked;renderView(false)});
 const cv=$("selection"),point=e=>{const r=cv.getBoundingClientRect();return {x:Math.max(0,Math.min(cv.width-1,Math.floor((e.clientX-r.left)*cv.width/r.width))),y:Math.max(0,Math.min(cv.height-1,Math.floor((e.clientY-r.top)*cv.height/r.height)))}};
 function dragTo(e){if(!drag)return;const p=point(e);setRect({x:Math.min(drag.x,p.x),y:Math.min(drag.y,p.y),w:Math.abs(drag.x-p.x)+1,h:Math.abs(drag.y-p.y)+1})}
 cv.addEventListener("pointerdown",e=>{if(!state.view||e.button!==0)return;e.preventDefault();cv.setPointerCapture(e.pointerId);drag=point(e);dragTo(e)});
 cv.addEventListener("pointermove",dragTo);for(const ev of ["pointerup","pointercancel","lostpointercapture"])cv.addEventListener(ev,()=>drag=null);
 function captureName(){const name=ForgeArtistCore.slug($("name").value).slice(0,65);if(!name)throw Error("Enter an asset or animation name.");return name}
 async function editor(art,id){if(art.w>320||art.h>320)throw Error("Select a region up to 320 × 320 for Bigger art; larger views can be exported.");await window.ForgeScaleEditor.start({sourceGame:"alttp",targetGame:"alttp",display:"tracker",item:id},art,[],1);}
 on("edit","click",()=>editor(region(),$("category").value+"-"+captureName()+"-"+state.romHash.slice(0,8)+"-"+state.captureFrame));
 on("png","click",async()=>download("alttp-"+captureName()+".png",await png(region()),"image/png"));
 function captureMeta(){return {name:captureName(),category:$("category").value,view:$("view").value,frame:state.captureFrame,rect:{...state.selection},...($("view").value==="objects"?{slots:slots()}:{}),...state.view.layout?{layer:state.view.layout.layer}:{} };}
 function frameNotice(){$("frame-note").textContent=state.frames.length+" named frame(s) captured in this session.";$("export-frames").disabled=$("clear-frames").disabled=!state.frames.length;}
 on("add-frame","click",()=>{if(state.frames.length>=120)throw Error("Export this batch before capturing more frames.");const art=region();if(art.w>320||art.h>320)throw Error("Named frames must fit 320 × 320; export full scenes separately.");if(!art.rgba.some((v,i)=>i%4===3&&v))throw Error("Selected region is transparent.");state.frames.push({art,meta:captureMeta()});frameNotice();note("Added a user-named frame to the capture collection.")});
 on("clear-frames","click",()=>{if(confirm("Clear the captured frame collection?")){state.frames=[];frameNotice()}});
 on("export-frames","click",async()=>{const frames=state.frames.slice(),hash=state.romHash,files=[],entries=[];for(const [i,f] of frames.entries()){const path=f.meta.category+"/"+f.meta.name+"-"+String(i+1).padStart(3,"0")+".png";files.push({path,bytes:await png(f.art)});entries.push({...f.meta,path,width:f.art.w,height:f.art.h});}await zip("alttp-captured-frames.zip",files,{format:"forge-alttp-runtime-frames",version:1,rom_sha256:hash,identification:"user-assigned labels; no automatic roster verification",entries});});
 on("export-scene","click",async()=>{if(!state.snapshot||!state.screen)throw Error("Capture a scene first.");const p=state.snapshot,screen=state.screen,objects=state.objects,hash=state.romHash,n=state.captureFrame,files=[{path:"scene.png",bytes:await png(screen)},{path:"objects.png",bytes:await png(A.objectLayer(objects))},{path:"vram.bin",bytes:p.vram.slice()},{path:"palette-bgr555.json",bytes:encoder.encode(JSON.stringify(p.colors))}],layers=[];
  for(let i=0;i<4;i++){let art;try{art=A.background(p,i)}catch{continue;}const path="bg"+(i+1)+"-raw-map.png";files.push({path,bytes:await png(art)},{path:"bg"+(i+1)+"-tilemap.json",bytes:encoder.encode(JSON.stringify(art.layout))});layers.push({layer:i+1,path,width:art.w,height:art.h});}
  await zip("alttp-scene-"+n+".zip",files,{format:"forge-alttp-scene",version:1,rom_sha256:hash,frame:n,scene:"scene.png",objects:objects.map(({art,...meta})=>meta),layers,notes:"Background maps are raw unscrolled tilemaps, not camera-aligned layers. OBJ output omits BG effects. Original ROM unchanged."});note("Exported scene, OBJ layer, raw BG maps and native palette / tile metadata.");});
 on("match","click",()=>{
  region();if(!state.snapshot||!state.sheets.length||$("view").value==="screen")throw Error("Choose a raw BG or OBJ layer.");
  const list=state.sheets,selected=$("view").value==="objects"?state.objects.filter(o=>slots().includes(o.slot)):[],index=state.index||(state.index=A.tileLookup(list));
  const matches=A.sourceMatches(state.snapshot,list,state.view,state.selection,selected,index),container=$("match-list");
  let matched=0,unique=0;
  for(const t of matches){const candidates=[...new Map(t.matches.map(m=>[m.sheet+":"+m.tile,m])).values()];if(candidates.length)matched++;if(candidates.length===1)unique++;
   const line=document.createElement("div");line.className="row";const desc=document.createElement("span");desc.textContent="VRAM $"+A.hex(t.address,4)+" · "+(candidates.length===1?"1 match":candidates.length+" candidates");line.append(desc);
   for(const m of candidates.slice(0,20)){const b=document.createElement("button");b.type="button";b.textContent="Sheet $"+A.hex(m.sheet)+" · tile $"+A.hex(m.tile);b.title=m.encoding;b.addEventListener("click",()=>{$("sheet").value=String(m.sheet);sheetView(true);const source=state.sheets.find(s=>s.id===m.sheet),start=t.paletteStart+(m.encoding.startsWith("upper")?8:0);if(source?.format&&[...$("palette").options].some(o=>o.value===String(start))){$("palette").value=String(start);sheetView();}$("sheet-preview").scrollIntoView({block:"center",behavior:"auto"});note("Candidate sheet $"+A.hex(m.sheet)+", tile $"+A.hex(m.tile)+" (column "+(m.tile%16+1)+", row "+(Math.floor(m.tile/16)+1)+"). Verify shared use before editing.");});line.append(b);}
   if(candidates.length>20)line.append(document.createTextNode(" … "+(candidates.length-20)+" more matching tiles"));container.append(line);
  }
  $("match-note").textContent=matched+" / "+matches.length+" live tiles have index matches; "+unique+" have one candidate. Blank, animated, transformed, or dynamically generated tiles may not match. Exact tile bytes alone do not prove the loader's source.";
 });
 function selectedSheet(){const s=state.sheets.find(s=>s.id===Number($("sheet").value));if(!s)throw Error("Choose a graphics sheet.");return s;}
 function paletteFor(format){const count={Snes2:4,Snes3:8,Snes4:16}[format],v=$("palette").value;if(v==="guide"||!state.snapshot)return Array.from({length:count},(_,i)=>{const c=Math.round(i*31/(count-1));return c|c<<5|c<<10});const start=Number(v),base=count===16?start&~15:start;return state.snapshot.colors.slice(base,base+count);}
 function sheetView(reset=false){
  const s=selectedSheet();if(reset){$("sheet-format").value=s.format||"Snes2";$("sheet-format").disabled=!!s.format;for(const o of $("sheet-format").options)o.disabled=!s.format&&s.data.length%({Snes2:16,Snes3:24,Snes4:32}[o.value])!==0;fillPalette();}
  const f=$("sheet-format").value,p=paletteFor(f),data=state.staged.get(s.id)||s.data,art=A.sheetImage({...s,data},p,f);
  draw($("sheet-preview"),art);$("sheet-note").textContent="Sheet $"+A.hex(s.id)+" · "+art.w+"×"+art.h+" · ROM byte offset $"+A.hex(s.at,6)+" · "+(s.compressed?"compressed":"uncompressed")+(s.format?" · native format; sheet patch supported":" · encoding uncertain; export only")+(state.staged.has(s.id)?" · STAGED":"")+" · palette words: "+p.map(v=>"$"+A.hex(v,4)).join(" ");$("sheet-import").disabled=!s.format;
 }
 on("sheet","change",()=>sheetView(true));on("sheet-format","change",()=>{fillPalette();sheetView()});on("palette","change",()=>sheetView());
 function sheetArt(){const s=selectedSheet(),f=$("sheet-format").value;return A.sheetImage({...s,data:state.staged.get(s.id)||s.data},paletteFor(f),f)}
 on("sheet-edit","click",()=>{const s=selectedSheet();return editor(sheetArt(),"sheet-"+A.hex(s.id)+"-"+$("sheet-format").value.toLowerCase()+"-"+$("palette").value+"-"+state.romHash.slice(0,8));});
 on("sheet-png","click",async()=>download("alttp-sheet-"+A.hex(selectedSheet().id)+".png",await png(sheetArt()),"image/png"));
 on("sheet-all","click",async()=>{const list=state.sheets.slice(),hash=state.romHash,files=[],entries=[];for(const s of list){const raw="sheets/sheet-"+A.hex(s.id)+".bin";files.push({path:raw,bytes:s.data});let preview=null;if(s.format){const count=s.format==="Snes3"?8:4,p=Array.from({length:count},(_,i)=>{const c=Math.round(i*31/(count-1));return c|c<<5|c<<10});preview="sheets/sheet-"+A.hex(s.id)+"-indices.png";files.push({path:preview,bytes:await png(A.sheetImage(s,p))});}entries.push({id:s.id,offset:s.at,length:s.length,raw,preview,format:s.format,compressed:s.compressed});}await zip("alttp-graphics-sheets.zip",files,{format:"forge-alttp-graphics-sheets",version:1,rom_sha256:hash,entries,notes:"Index guides are not game palettes. Unverified banks are binary-only. Exports are from your original local ROM."});});
 on("sheet-import","change",async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>2*1024*1024)throw Error("Edited sheet PNG too large.");const s=selectedSheet(),token=state.load;if(!s.format)throw Error("Unverified sheet encoding; export only.");const pal=paletteFor(s.format);if(ForgeArtistCore.imageType(new Uint8Array(await f.slice(0,16).arrayBuffer()))!=="image/png")throw Error("Use a PNG file.");const bitmap=await createImageBitmap(f);try{const original=A.sheetImage(s,pal);if(bitmap.width!==original.w||bitmap.height!==original.h)throw Error("Edited PNG must preserve sheet dimensions.");const c=document.createElement("canvas");c.width=bitmap.width;c.height=bitmap.height;const g=c.getContext("2d");g.drawImage(bitmap,0,0);const data=A.replaceSheet({...s,data:state.staged.get(s.id)||s.data},{w:c.width,h:c.height,rgba:g.getImageData(0,0,c.width,c.height).data},pal);if(token!==state.load)throw Error("Source changed during import.");if(data.every((v,i)=>v===s.data[i]))state.staged.delete(s.id);else state.staged.set(s.id,data);clearReview();sheetView();note("Imported sheet $"+A.hex(s.id)+" using the selected native palette. Review the patch before export.");}finally{bitmap.close();}}finally{e.target.value=""}});
 on("unstage","click",()=>{state.staged.clear();clearReview();sheetView()});
 on("patch","click",()=>{clearReview();const result=A.patch(state.context,state.sheets,state.staged);state.patch=result;$("approve").disabled=false;$("patch-note").textContent=result.report.map(s=>"Sheet $"+A.hex(s.id)+": "+s.newBytes+" / "+s.originalBytes+" bytes").join(" · ")+" · All staged sheets re-decoded successfully. In-game appearance still needs testing.";});
 on("approve","change",()=>{$("bps").disabled=!state.patch||!$("approve").checked;});
 on("bps","click",()=>{if(!state.patch||!$("approve").checked)throw Error("Review and approve the staged patch first.");download("alttp-graphics-edit.bps",ForgeCore.bps(state.context.original,state.patch.bytes),"application/octet-stream");note("Downloaded a graphics-only BPS patch for this exact local source ROM.");});
})(ForgeAlttpArt);
