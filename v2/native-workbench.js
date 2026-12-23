(function nativeUI(C,N){
"use strict";
const $=id=>document.getElementById(id),state={src:null,dst:null,plan:null},versions={src:0,dst:0};let explorerSource=null,explorerBusy=false,namedAssets=[],namedBusy=false,namedImage=null;const status=(m,err=false)=>{for(const id of ["native-status","native-open-status"]){$(id).textContent=m;$(id).classList.toggle("error",err)}},on=(id,event,fn)=>$(id).addEventListener(event,async e=>{try{await fn(e)}catch(err){status(err.message||String(err),true)}}),label=id=>id.replace(/^(rupees?|arrows|bombs?)-(\d+)$/,"$2 $1").replace(/-/g," ");
function paint(id,rgba){const cv=$(id);if(cv.width!==16||cv.height!==16){cv.width=16;cv.height=16;}const g=cv.getContext("2d");g.clearRect(0,0,16,16);if(rgba){const im=g.createImageData(16,16);im.data.set(rgba);g.putImageData(im,0,0)}}
function save(name,bytes,type="application/octet-stream"){const a=document.createElement("a"),url=URL.createObjectURL(new Blob([bytes],{type}));a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
const digest=async b=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(n=>n.toString(16).padStart(2,"0")).join("");
function inventoryView(){return !!state.src?.inventory?.length&&$("native-source-view").value==="inventory";}
function record(side){const c=state[side];const id=$("native-"+side+"-item").value;
 if(side==="src"&&inventoryView())return c.inventory.find(x=>x.id===id);
 return c?.named.find(x=>x.id===id)||(side==="src"&&c?.enemies?.find(x=>x.id===id));
}
function fillSource(preferred=""){
 const c=state.src,select=$("native-src-item");if(!c)return;
 const inventory=inventoryView(),items=inventory?c.inventory:c.named;
 select.replaceChildren(...items.map(r=>option(r.id,label(r.id))));
 if(!inventory&&c.enemies?.length){const group=document.createElement("optgroup");group.label="Enemies";for(const r of c.enemies)group.append(option(r.id,label(r.id).replace("octorok","Octorok")));select.append(group);}
 if(items.some(r=>r.id===preferred))select.value=preferred;else if(items.length)select.value=items[0].id;
 select.disabled=!items.length;
}
function sourceFrame(r){return r.poses?Number($("native-pose").value)||0:0}
function sourceId(r){return r.poses&&(!r.paletteVariants||sourceFrame(r)!==0)?r.id+"-"+r.poses[sourceFrame(r)]:r.id}
function poseMenu(r){
 const select=$("native-pose");
 select.replaceChildren();$("native-pose-label").hidden=!r?.poses;
 for(const [i,name] of (r?.poses||[]).entries()){
  const option=document.createElement("option");
  option.value=String(i);option.textContent=label(name);select.append(option);
 }
 if(r?.poses)select.value="0";
}
function gate(){const ready=!!state.plan&&$("native-confirm").checked;for(const id of ["native-bps","native-ips","native-save"])$(id).disabled=!ready;$("native-confirm").disabled=!state.plan;$("native-plan").disabled=!(state.dst&&record("dst")?.writable&&($("native-art").value==="editor"||state.src&&record("src")))}
function clearPlan(){state.plan=null;$("native-confirm").checked=false;paint("native-after",null);$("native-report").textContent="No replacement prepared.";gate()}
// Named-only Mario ROMs have their own variable-size, read-only artwork
// pipeline. Keep it separate from fixed-size native patch/replace records.
const directNamed=()=>["smb1","smb2","smb3"].includes(explorerSource?.recognized?.game);
function option(value,text){const o=document.createElement("option");o.value=value;o.textContent=text;return o;}
function selectedNamed(){return namedAssets.find(a=>a.id===$("native-src-item").value);}
function namedFrame(asset,sheet,choice){
 if(choice==="sheet"||!asset.animation)return sheet;
 const f=asset.animation.frames[Number(choice)];if(!f)throw Error("Choose an animation frame");
 const rgba=new Uint8ClampedArray(f.w*f.h*4);
 for(let y=0;y<f.h;y++)rgba.set(sheet.rgba.subarray(((f.y+y)*sheet.w+f.x)*4,((f.y+y)*sheet.w+f.x+f.w)*4),y*f.w*4);
 return {w:f.w,h:f.h,rgba};
}
const fitsSpriteEditor=image=>!!image&&image.w<=32&&image.h<=32;
function namedView(reset=false){
 const asset=selectedNamed(),frame=$("native-named-frame");
 if(reset){frame.replaceChildren();if(asset?.animation){frame.append(option("sheet","Full animation sheet"),...asset.animation.frames.map((f,i)=>option(String(i),"Frame "+(i+1)+" · "+f.w+" × "+f.h)));frame.value="0";}}
 $("native-named-frame-label").hidden=!asset?.animation;
 namedImage=asset?namedFrame(asset,asset.render(),frame.value):null;
 if(namedImage){
   const {w,h,rgba}=namedImage,cv=$("native-src-preview");cv.width=w;cv.height=h;
   const g=cv.getContext("2d"),im=g.createImageData(w,h);im.data.set(rgba);g.putImageData(im,0,0);
   $("native-named-details").textContent=asset.label+" · "+w+" × "+h+" pixels"+(asset.animation?" · "+asset.animation.frames.length+" distinct frames; select a frame or full sheet":"")+".";
 }else{paint("native-src-preview",null);$("native-named-details").textContent="";}
 const ready=!!namedImage&&!namedBusy;
 $("native-open").textContent=namedBusy?"Extracting sprites…":ready?"Open in sprite editor ↓":"Extract ROM sprites";
 $("native-open").disabled=namedBusy||(ready&&!fitsSpriteEditor(namedImage));
 $("native-named-bigger").disabled=!ready||namedImage.w>320||namedImage.h>320;
 $("native-named-help").textContent=ready?(fitsSpriteEditor(namedImage)?"Sprite editor: edit pixels and console palettes. Bigger art: full-resolution and HD artwork.":"This sheet is too large for the 32 × 32 sprite editor. Choose an individual frame or use Bigger art."): "";
 $("native-src-item").disabled=!ready;
 $("native-png").disabled=$("native-png8").disabled=!ready;
 $("native-extract-all").disabled=!ready;
 $("native-extract-all").textContent="Extract all named artwork (JSON)";
 $("native-named-explorer").disabled=explorerBusy||namedBusy;
 clearPlan();
}
async function extractNamed(){
 const source=explorerSource,token=versions.src;
 if(!directNamed()||namedBusy)return;
 namedBusy=true;namedAssets=[];$("native-src-item").replaceChildren();namedView(true);
 const profile=ForgeCross.profiles[source.recognized.game],info=$("native-src-info");
 info.textContent=profile.name+" · Extracting local sprites and animations…";
 status("Reading artwork from your ROM. Please wait…");
 try{
   const checkpoint=async()=>{await new Promise(resolve=>setTimeout(resolve,0));if(token!==versions.src)throw Error("Source changed.");};
   const assets=await ForgeHubROMArt.assets(source.recognized,{jsnes:window.jsnes,snes:window.Snes9xCore,wasm:"./emu/snes9x.wasm",checkpoint});
   if(token!==versions.src)return;
   if(!assets.length)throw Error("No named sprites were decoded.");
   namedAssets=assets;
   $("native-src-item").replaceChildren(...assets.map(a=>option(a.id,a.group+" · "+a.label)));
   info.textContent=profile.name+" · "+assets.length+" named artwork entries · extraction only";
   status("Extracted "+assets.length+" named artwork entries. Choose a sprite or animation above.");
 }catch(e){if(token===versions.src){info.textContent=profile.name+" · extraction failed: "+e.message;status("Could not extract sprites: "+e.message+". Select Extract ROM sprites to retry.",true);}}
 finally{if(token===versions.src){namedBusy=false;namedView(true);}}
}
function namedId(asset){const f=$("native-named-frame").value;return asset.animation&&f!=="sheet"?asset.id+"-frame-"+(Number(f)+1):asset.id;}
function display(side){if(side==="src"){$("native-source-view-label").hidden=!state.src?.inventory?.length;const direct=directNamed();$("native-named-explorer").hidden=!direct;$("native-named-details").hidden=!direct;$("native-named-bigger").hidden=!direct;$("native-named-help").hidden=!direct;if(direct){poseMenu(null);$("native-src-note").textContent="";namedView(true);return;}$("native-named-frame-label").hidden=true;$("native-extract-all").textContent=inventoryView()?"Extract all inventory artwork (JSON)":"Extract all item artwork (JSON)";}const c=state[side],r=record(side);if(side==="src"){poseMenu(r);$("native-src-note").textContent=r?.note||"";}paint(side==="src"?"native-src-preview":"native-before",r?N.render(c,r,side==="src"?sourceFrame(r):0):null);if(side==="src"){$("native-open").textContent=explorerSource?(explorerSource.recognized?"Extract ROM sprites in ROM Explorer →":"Open in ROM Explorer →"):"Open in sprite editor ↓";$("native-open").disabled=!(r||explorerSource)||explorerBusy;$("native-png").disabled=!r;$("native-png8").disabled=!r;$("native-extract-all").disabled=!c}else{$("native-dst-note").textContent=r?r.note+(r.writable?"":" — extraction only.")+(N.aliases(c,r).length?" Shared item slots: "+N.aliases(c,r).join(", ")+".":""):""}clearPlan()}
async function load(side,file){const token=++versions[side];state[side]=null;if(side==="src"){explorerSource=null;explorerBusy=false;namedAssets=[];namedBusy=false;namedImage=null;$("native-source-view").value="pickup";}const select=$("native-"+side+"-item"),info=$("native-"+side+"-info");select.replaceChildren();select.disabled=true;info.textContent=file?"Checking ROM fingerprint…":"No ROM loaded.";display(side);if(!file)return;let bytes;try{if(file.size>16*1024*1024+512)throw Error("ROM file too large");bytes=new Uint8Array(await file.arrayBuffer());const c=await N.identify(bytes,digest);if(versions[side]!==token)return;state[side]={...c,filename:file.name};try{dispatchEvent(new CustomEvent("forge-native-loaded",{detail:{side,game:c.game}}))}catch(e){};try{window.ForgeGameColours?.learn(c)}catch(e){}try{window.ForgeROMs?.loaded(side,file,c)}catch(e){}for(const r of c.named){const o=document.createElement("option");o.value=r.id;o.textContent=label(r.id)+(side==="dst"&&!r.writable?" (extraction only)":"");select.append(o)}if(side==="src"&&c.enemies?.length){const group=document.createElement("optgroup");group.label="Enemies";for(const enemy of c.enemies){const o=document.createElement("option");o.value=enemy.id;o.textContent=label(enemy.id).replace("octorok","Octorok");group.append(o)}select.append(group)}if(side==="src")fillSource();if(!c.named.length)throw Error("No supported native item graphics found");if(side==="dst"){const first=c.named.find(x=>x.writable);if(first)select.value=first.id}select.disabled=false;info.textContent=c.revision+" · "+c.named.length+(c.inventory?.length?" pickup sprites":" item sprites")+(side==="src"&&c.inventory?.length?" · "+c.inventory.length+" inventory icons":"")+(side==="src"&&c.enemies?.length?" · "+c.enemies.length+" enemies":"")+" · "+c.hash.slice(0,12)+"…";display(side);status("Recognized "+c.revision+". Original file will not be modified.")}catch(e){if(side==="src"&&bytes&&typeof ForgeHubROMArt!=="undefined"){
  let recognized=null;
  try{recognized=await ForgeHubROMArt.identify(bytes)}catch(error){
    if(versions.src===token){info.textContent="ROM identification failed: "+error.message;status(error.message,true)}return;
  }
  if(versions.src!==token)return;
  state.src=null;
  explorerSource={file,recognized};
  const profile=recognized&&ForgeCross.profiles[recognized.game];
  info.textContent=profile?profile.name+(directNamed()?" · ready to extract locally":" · named artwork available in ROM Explorer. Select Extract ROM sprites in ROM Explorer."):"This revision has no named artwork recipe. Open ROM Explorer for manual tile extraction.";
  display("src");
  try{dispatchEvent(new CustomEvent("forge-native-loaded",{detail:{side:"src",game:recognized?.game||null}}))}catch(error){}
  if(recognized){try{await window.ForgeROMs?.loaded("src",file,recognized)}catch(error){}}
  if(versions.src===token){if(directNamed())await extractNamed();else status(profile?"Recognized "+profile.name+". Ready to extract from the local ROM.":"No automatic extraction recipe for this ROM revision. Manual tile extraction is available.");}
  return;
}if(versions[side]===token){state[side]=null;select.replaceChildren();select.disabled=true;info.textContent="ROM rejected: "+e.message;display(side);status(e.message,true)}}}
on("native-src-rom","change",e=>load("src",e.target.files[0]));on("native-dst-rom","change",e=>load("dst",e.target.files[0]));window.ForgeNative=Object.freeze({load:(side,file)=>load(side,file),romBytes:side=>state[side]?state[side].stores.rom:null,romOriginal:side=>state[side]?.original||null,loaded:side=>state[side]?{game:state[side].game,revision:state[side].revision,filename:state[side].filename}:side==="src"&&explorerSource?.recognized?{game:explorerSource.recognized.game,revision:explorerSource.recognized.revision||"",filename:explorerSource.file.name}:null});on("native-source-view","change",()=>{const id=$("native-src-item").value;fillSource(id);display("src")});on("native-src-item","change",()=>display("src"));on("native-dst-item","change",()=>display("dst"));on("native-art","change",clearPlan);on("native-shared","change",clearPlan);on("native-confirm","change",gate);
on("native-pose","change",()=>{const r=record("src");if(r?.poses){paint("native-src-preview",N.render(state.src,r,sourceFrame(r)));clearPlan()}});
async function openExplorer(){
 if(explorerSource){
   const source=explorerSource,token=versions.src;
   if(explorerBusy)return;
   if(!window.ForgeExplorer?.readNamed||!window.ForgeWorkspace?.show)throw Error("ROM Explorer did not initialize. Reload this page.");
   explorerBusy=true;$("native-named-explorer").disabled=true;if(!directNamed())$("native-open").disabled=true;
   try{
     status("Opening ROM Explorer…");
     const loaded=await window.ForgeExplorer.load(source.file,source.recognized?.game||"other");
     if(versions.src!==token)return;
     if(!loaded){status("ROM Explorer load canceled.");return;}
     window.ForgeWorkspace.show("explorer");
     if(source.recognized){
       const count=await window.ForgeExplorer.readNamed();
       if(versions.src===token)status(count?"Extracted "+count+" named artwork entries"+(directNamed()?". Return to Extraction / Import to open the sprite editor.":" in ROM Explorer."):"Named artwork could not be read. See the ROM Explorer message.",!count);
     }
   }finally{if(versions.src===token){explorerBusy=false;if(directNamed())namedView(false);else $("native-open").disabled=false;$("native-named-explorer").disabled=false;}}
   return;
 }
}
on("native-named-explorer","click",openExplorer);
on("native-named-frame","change",()=>namedView(false));
on("native-named-bigger","click",async()=>{
 const asset=selectedNamed(),image=namedImage;
 if(!asset||!image||!directNamed())throw Error("Choose an extracted sprite");
 if(!window.ForgeScaleEditor?.start)throw Error("Reload to initialize Bigger art");
 const game=explorerSource.recognized.game;
 await window.ForgeScaleEditor.start({sourceGame:game,targetGame:game,item:namedId(asset),display:"tracker"},image,[],1);
});
on("native-open","click",async()=>{
 if(directNamed()){
   if(!namedImage){await extractNamed();return;}
   if(!fitsSpriteEditor(namedImage))throw Error("Choose a sprite or animation frame up to 32 × 32 or open Bigger art.");
   const asset=selectedNamed(),id=namedId(asset),game=explorerSource.recognized.game;
   if(!window.ForgeEditor?.importNativeArtwork)throw Error("Sprite editor did not initialize. Refresh and try again.");
   const opened=window.ForgeEditor.importNativeArtwork(game,id,namedImage,ForgeCross.profiles[game].name);
   if(opened?.item!==id)throw Error("Editor did not confirm the import.");
   status("Opened "+asset.label+" in sprite editor. Original ROM unchanged.");return;
 }
 if(explorerSource){await openExplorer();return;}
 const r=record("src"),c=state.src;if(!r||!c)throw Error("Choose a source item");if(typeof window.ForgeEditor?.importNative!=="function")throw Error("Sprite editor did not initialize. Reload this page and try again. You can still download the extracted PNG.");const indexed=N.indexedNative?.(c,r,sourceFrame(r));if(!indexed&&(r.display==="inventory"||c.named.some(x=>x.id===r.id)))throw Error("This frame uses a palette layout that cannot fit the console editor without color loss. Download the native PNG and open it in Bigger art instead.");const opened=window.ForgeEditor.importNative(c.game,sourceId(r),N.render(c,r,sourceFrame(r)),c.revision,indexed,r.display||"pickup");if(!opened||opened.item!==sourceId(r))throw Error("Editor did not confirm the import. Reload the page.");status("Opened "+label(sourceId(r))+" in the editor below. "+(indexed?"Native colors preserved. ":"")+"The source ROM is unchanged.")});
async function exportNativePng(scale){if(directNamed()){const source=explorerSource,token=versions.src,asset=selectedNamed(),image=namedImage;if(!asset||!image)throw Error("Choose an extracted sprite");const id=namedId(asset),{w,h,rgba}=image,cv=document.createElement("canvas");cv.width=w;cv.height=h;const g=cv.getContext("2d"),im=g.createImageData(w,h);im.data.set(rgba);g.putImageData(im,0,0);const out=document.createElement("canvas");out.width=w*scale;out.height=h*scale;const ctx=out.getContext("2d");ctx.imageSmoothingEnabled=false;ctx.drawImage(cv,0,0,out.width,out.height);const png=await new Promise(resolve=>out.toBlob(resolve,"image/png"));if(token!==versions.src)return;if(!png)throw Error("PNG encoding failed");save(source.recognized.game+"-"+id+"-"+scale+"x.png",png,"image/png");status("Downloaded "+asset.label+" · "+out.width+" × "+out.height+" pixels.");return;}const c=state.src,r=record("src");if(!c||!r)throw Error("Choose a source item");const id=sourceId(r),rgba=N.render(c,r,sourceFrame(r));if(!rgba.some((v,i)=>i%4===3&&v))throw Error("Selected graphics are transparent");const source=document.createElement("canvas");source.width=source.height=16;const g=source.getContext("2d"),im=g.createImageData(16,16);im.data.set(rgba);g.putImageData(im,0,0);const out=document.createElement("canvas");out.width=out.height=16*scale;const p=out.getContext("2d");p.imageSmoothingEnabled=false;p.drawImage(source,0,0,out.width,out.height);const png=await new Promise(resolve=>out.toBlob(resolve,"image/png"));if(!png)throw Error("PNG encoding failed");save(c.game+"-"+id+(r.display==="inventory"?"-inventory":"")+(scale===8?"-8x":"-1x")+".png",png,"image/png");status("Downloaded "+label(id)+" · "+out.width+" × "+out.height+" · exact extracted frame"+(scale===8?", nearest-neighbor enlargement.":"."))}
on("native-png","click",()=>exportNativePng(1));on("native-png8","click",()=>exportNativePng(8));
on("native-extract-all","click",()=>{if(directNamed()){const source=explorerSource.recognized;if(!namedAssets.length)throw Error("Extract sprites first");const items=namedAssets.map(a=>{const {w,h,rgba}=a.render();return {item_id:a.id,label:a.label,group:a.group,width:w,height:h,rgba:[...rgba],...(a.animation?{animation:a.animation}:{})};});save(source.game+"-named-artwork.json",JSON.stringify({format:"sprite-forge-named-artwork",version:1,sourceGame:source.game,rom_sha256:source.hash,items}),"application/json");status("Exported "+items.length+" named artwork entries from your local ROM.");return;}const c=state.src;if(!c)throw Error("Load a source ROM");const data={format:"sprite-forge-native-art",version:1,sourceGame:c.game,revision:c.revision,rom_sha256:c.hash,verification:"native layout decoding; in-game rendering not verified",items:(inventoryView()?c.inventory:c.named).map(r=>({item_id:r.id,display:r.display||"pickup",width:16,height:16,rgba:[...N.render(c,r)],note:r.note,...(r.poses?{variants:r.poses.map((id,i)=>({id,rgba:[...N.render(c,r,i)]}))}:{})}))};save(c.game+(inventoryView()?"-native-inventory-art.json":"-native-item-art.json"),JSON.stringify(data),"application/json");status("Extracted "+data.items.length+" item images from your local ROM.")});
on("native-plan","click",()=>{clearPlan();const c=state.dst,r=record("dst");if(!c||!r?.writable)throw Error("Choose a writable native graphics slot");let a,source;if($("native-art").value==="editor"){a=window.ForgeEditor.artwork();if(a.targetGame!==c.game)throw Error("Select the matching destination game in the editor and convert first");source=a.sourceGame+" / "+a.item}else{const r=record("src");if(!state.src||!r)throw Error("Choose an extracted source sprite");a={rgba:N.render(state.src,r,sourceFrame(r)),w:16,h:16};source=state.src.game+" / "+sourceId(r)}const p=N.replace(c,r.id,a.rgba,a.w,a.h,{allowShared:$("native-shared").checked}),bytes=N.output(c,p);if(bytes.length!==c.original.length)throw Error("Unexpected ROM size change");let n=0;for(let i=0;i<bytes.length;i++)if(bytes[i]!==c.original[i])n++;state.plan={original:c.original,bytes,filename:c.filename,source,id:r.id};paint("native-after",p.preview);$("native-report").textContent=source+" → "+c.revision+" / "+r.id+" · "+n+" changed file bytes · "+p.frames+" native frame(s). "+(p.shared.length?"Shared with "+p.shared.join(", ")+". ":"")+p.note+" Review this exact staged snapshot; later editor changes require a new preview.";status("Replacement prepared on a copy. Review the actual re-decoded graphics before exporting.");gate()});
function prepared(){if(!state.plan||!$("native-confirm").checked)throw Error("Prepare and approve a replacement preview first");return state.plan}
on("native-bps","click",()=>{const p=prepared();save("forge-"+p.id+".bps",C.bps(p.original,p.bytes));status("BPS graphics-only patch downloaded.")});on("native-ips","click",()=>{const p=prepared();save("forge-"+p.id+".ips",C.ips(p.original,p.bytes));status("IPS graphics-only patch downloaded.")});on("native-save","click",()=>{const p=prepared();save("forge-"+p.filename,p.bytes);status("Edited ROM copy downloaded. Original file unchanged.")});gate();
})(ForgeCore,ForgeROM);
