(function nativeUI(C,N){
"use strict";
const $=id=>document.getElementById(id),state={src:null,dst:null,plan:null},versions={src:0,dst:0};let explorerSource=null,explorerBusy=false;const status=(m,err=false)=>{for(const id of ["native-status","native-open-status"]){$(id).textContent=m;$(id).classList.toggle("error",err)}},on=(id,event,fn)=>$(id).addEventListener(event,async e=>{try{await fn(e)}catch(err){status(err.message||String(err),true)}}),label=id=>id.replace(/^(rupees?|arrows|bombs?)-(\d+)$/,"$2 $1").replace(/-/g," ");
function paint(id,rgba){const cv=$(id),g=cv.getContext("2d");g.clearRect(0,0,16,16);if(rgba){const im=g.createImageData(16,16);im.data.set(rgba);g.putImageData(im,0,0)}}
function save(name,bytes,type="application/octet-stream"){const a=document.createElement("a"),url=URL.createObjectURL(new Blob([bytes],{type}));a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
const digest=async b=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(n=>n.toString(16).padStart(2,"0")).join("");
function record(side){const c=state[side];const id=$("native-"+side+"-item").value;return c?.named.find(x=>x.id===id)||(side==="src"&&c?.enemies?.find(x=>x.id===id))}
function sourceFrame(r){return r.poses?Number($("native-pose").value)||0:0}
function sourceId(r){return r.poses?r.id+"-"+r.poses[sourceFrame(r)]:r.id}
function poseMenu(r){
 const select=$("native-pose");
 select.replaceChildren();$("native-pose-label").hidden=!r?.poses;
 for(const [i,name] of (r?.poses||[]).entries()){
  const option=document.createElement("option");
  option.value=String(i);option.textContent=label(name);select.append(option);
 }
}
function gate(){const ready=!!state.plan&&$("native-confirm").checked;for(const id of ["native-bps","native-ips","native-save"])$(id).disabled=!ready;$("native-confirm").disabled=!state.plan;$("native-plan").disabled=!(state.dst&&record("dst")?.writable&&($("native-art").value==="editor"||state.src&&record("src")))}
function clearPlan(){state.plan=null;$("native-confirm").checked=false;paint("native-after",null);$("native-report").textContent="No replacement prepared.";gate()}
function display(side){const c=state[side],r=record(side);if(side==="src")poseMenu(r);paint(side==="src"?"native-src-preview":"native-before",r?N.render(c,r,side==="src"?sourceFrame(r):0):null);if(side==="src"){$("native-open").textContent=explorerSource?(explorerSource.recognized?"Extract ROM sprites in ROM Explorer →":"Open in ROM Explorer →"):"Open in sprite editor ↓";$("native-open").disabled=!(r||explorerSource)||explorerBusy;$("native-png").disabled=!r;$("native-png8").disabled=!r;$("native-extract-all").disabled=!c}else{$("native-dst-note").textContent=r?r.note+(r.writable?"":" — extraction only.")+(N.aliases(c,r).length?" Shared item slots: "+N.aliases(c,r).join(", ")+".":""):""}clearPlan()}
async function load(side,file){const token=++versions[side];state[side]=null;if(side==="src"){explorerSource=null;explorerBusy=false;}const select=$("native-"+side+"-item"),info=$("native-"+side+"-info");select.replaceChildren();select.disabled=true;info.textContent=file?"Checking ROM fingerprint…":"No ROM loaded.";display(side);if(!file)return;let bytes;try{if(file.size>16*1024*1024+512)throw Error("ROM file too large");bytes=new Uint8Array(await file.arrayBuffer());const c=await N.identify(bytes,digest);if(versions[side]!==token)return;state[side]={...c,filename:file.name};try{dispatchEvent(new CustomEvent("forge-native-loaded",{detail:{side,game:c.game}}))}catch(e){};try{window.ForgeGameColours?.learn(c)}catch(e){}try{window.ForgeROMs?.loaded(side,file,c)}catch(e){}for(const r of c.named){const o=document.createElement("option");o.value=r.id;o.textContent=label(r.id)+(side==="dst"&&!r.writable?" (extraction only)":"");select.append(o)}if(side==="src"&&c.enemies?.length){const group=document.createElement("optgroup");group.label="Enemies";for(const enemy of c.enemies){const o=document.createElement("option");o.value=enemy.id;o.textContent=label(enemy.id).replace("octorok","Octorok");group.append(o)}select.append(group)}if(!c.named.length)throw Error("No supported native item graphics found");if(side==="dst"){const first=c.named.find(x=>x.writable);if(first)select.value=first.id}select.disabled=false;info.textContent=c.revision+" · "+c.named.length+" item sprites"+(side==="src"&&c.enemies?.length?" · "+c.enemies.length+" enemies":"")+" · "+c.hash.slice(0,12)+"…";display(side);status("Recognized "+c.revision+". Original file will not be modified.")}catch(e){if(side==="src"&&bytes&&typeof ForgeHubROMArt!=="undefined"){
  let recognized=null;
  try{recognized=await ForgeHubROMArt.identify(bytes)}catch(error){
    if(versions.src===token){info.textContent="ROM identification failed: "+error.message;status(error.message,true)}return;
  }
  if(versions.src!==token)return;
  state.src=null;
  explorerSource={file,recognized,bytes};
  const profile=recognized&&ForgeCross.profiles[recognized.game];
  info.textContent=profile?profile.name+" · named artwork available in ROM Explorer. Select Extract ROM sprites in ROM Explorer.":"This revision has no named artwork recipe. Open ROM Explorer for manual tile extraction.";
  display("src");
  try{dispatchEvent(new CustomEvent("forge-native-loaded",{detail:{side:"src",game:recognized?.game||null}}))}catch(error){}
  if(recognized){try{await window.ForgeROMs?.loaded("src",file,recognized)}catch(error){}}
  if(versions.src===token)status(profile?"Recognized "+profile.name+". Ready to extract from the local ROM.":"No automatic extraction recipe for this ROM revision. Manual tile extraction is available.");
  return;
}if(versions[side]===token){state[side]=null;select.replaceChildren();select.disabled=true;info.textContent="ROM rejected: "+e.message;display(side);status(e.message,true)}}}
on("native-src-rom","change",e=>load("src",e.target.files[0]));on("native-dst-rom","change",e=>load("dst",e.target.files[0]));window.ForgeNative=Object.freeze({load:(side,file)=>load(side,file),romBytes:side=>state[side]?state[side].stores.rom:side==="src"&&explorerSource?.recognized&&ForgeCross.profiles[explorerSource.recognized.game]?.nes?explorerSource.recognized.file.slice():side==="src"&&explorerSource?.bytes?.length>=16&&explorerSource.bytes.subarray(0,4).every((v,i)=>v===[78,69,83,26][i])?explorerSource.bytes.slice():null,loaded:side=>state[side]?{game:state[side].game,revision:state[side].revision,filename:state[side].filename}:side==="src"&&explorerSource?.recognized?{game:explorerSource.recognized.game,revision:explorerSource.recognized.revision||"",filename:explorerSource.file.name}:null});on("native-src-item","change",()=>display("src"));on("native-dst-item","change",()=>display("dst"));on("native-art","change",clearPlan);on("native-shared","change",clearPlan);on("native-confirm","change",gate);
on("native-pose","change",()=>{const r=record("src");if(r?.poses){paint("native-src-preview",N.render(state.src,r,sourceFrame(r)));clearPlan()}});
on("native-open","click",async()=>{
 if(explorerSource){
   const source=explorerSource,token=versions.src;
   if(explorerBusy)return;
   if(!window.ForgeExplorer?.readNamed||!window.ForgeWorkspace?.show)throw Error("ROM Explorer did not initialize. Reload this page.");
   explorerBusy=true;$("native-open").disabled=true;
   try{
     status("Opening ROM Explorer…");
     const loaded=await window.ForgeExplorer.load(source.file,source.recognized?.game||"other");
     if(versions.src!==token)return;
     if(!loaded){status("ROM Explorer load canceled.");return;}
     window.ForgeWorkspace.show("explorer");
     if(source.recognized){
       const count=await window.ForgeExplorer.readNamed();
       if(versions.src===token)status(count?"Extracted "+count+" named artwork entries in ROM Explorer.":"Named artwork read did not complete. See ROM Explorer to retry.",!count);
     }
   }finally{if(versions.src===token){explorerBusy=false;$("native-open").disabled=false;}}
   return;
 }
 const r=record("src"),c=state.src;if(!r||!c)throw Error("Choose a source item");if(typeof window.ForgeEditor?.importNative!=="function")throw Error("Sprite editor did not initialize. Reload this page and try again. You can still download the extracted PNG.");const opened=window.ForgeEditor.importNative(c.game,sourceId(r),N.render(c,r,sourceFrame(r)),c.revision);if(!opened||opened.item!==sourceId(r))throw Error("Editor did not confirm the import. Reload the page.");status("Opened "+label(sourceId(r))+" in the editor below. The source ROM is unchanged.")});
async function exportNativePng(scale){const c=state.src,r=record("src");if(!c||!r)throw Error("Choose a source item");const id=sourceId(r),rgba=N.render(c,r,sourceFrame(r));if(!rgba.some((v,i)=>i%4===3&&v))throw Error("Selected graphics are transparent");const source=document.createElement("canvas");source.width=source.height=16;const g=source.getContext("2d"),im=g.createImageData(16,16);im.data.set(rgba);g.putImageData(im,0,0);const out=document.createElement("canvas");out.width=out.height=16*scale;const p=out.getContext("2d");p.imageSmoothingEnabled=false;p.drawImage(source,0,0,out.width,out.height);const png=await new Promise(resolve=>out.toBlob(resolve,"image/png"));if(!png)throw Error("PNG encoding failed");save(c.game+"-"+id+(scale===8?"-8x":"-1x")+".png",png,"image/png");status("Downloaded "+label(id)+" · "+out.width+" × "+out.height+" · exact extracted frame"+(scale===8?", nearest-neighbor enlargement.":"."))}
on("native-png","click",()=>exportNativePng(1));on("native-png8","click",()=>exportNativePng(8));
on("native-extract-all","click",()=>{const c=state.src;if(!c)throw Error("Load a source ROM");const data={format:"sprite-forge-native-art",version:1,sourceGame:c.game,revision:c.revision,rom_sha256:c.hash,verification:"native layout decoding; in-game rendering not verified",items:c.named.map(r=>({item_id:r.id,width:16,height:16,rgba:[...N.render(c,r)],note:r.note}))};save(c.game+"-native-item-art.json",JSON.stringify(data),"application/json");status("Extracted "+data.items.length+" item images from your local ROM.")});
on("native-plan","click",()=>{clearPlan();const c=state.dst,r=record("dst");if(!c||!r?.writable)throw Error("Choose a writable native graphics slot");let a,source;if($("native-art").value==="editor"){a=window.ForgeEditor.artwork();if(a.targetGame!==c.game)throw Error("Select the matching destination game in the editor and convert first");source=a.sourceGame+" / "+a.item}else{const r=record("src");if(!state.src||!r)throw Error("Choose an extracted source sprite");a={rgba:N.render(state.src,r,sourceFrame(r)),w:16,h:16};source=state.src.game+" / "+sourceId(r)}const p=N.replace(c,r.id,a.rgba,a.w,a.h,{allowShared:$("native-shared").checked}),bytes=N.output(c,p);if(bytes.length!==c.original.length)throw Error("Unexpected ROM size change");let n=0;for(let i=0;i<bytes.length;i++)if(bytes[i]!==c.original[i])n++;state.plan={original:c.original,bytes,filename:c.filename,source,id:r.id};paint("native-after",p.preview);$("native-report").textContent=source+" → "+c.revision+" / "+r.id+" · "+n+" changed file bytes · "+p.frames+" native frame(s). "+(p.shared.length?"Shared with "+p.shared.join(", ")+". ":"")+p.note+" Review this exact staged snapshot; later editor changes require a new preview.";status("Replacement prepared on a copy. Review the actual re-decoded graphics before exporting.");gate()});
function prepared(){if(!state.plan||!$("native-confirm").checked)throw Error("Prepare and approve a replacement preview first");return state.plan}
on("native-bps","click",()=>{const p=prepared();save("forge-"+p.id+".bps",C.bps(p.original,p.bytes));status("BPS graphics-only patch downloaded.")});on("native-ips","click",()=>{const p=prepared();save("forge-"+p.id+".ips",C.ips(p.original,p.bytes));status("IPS graphics-only patch downloaded.")});on("native-save","click",()=>{const p=prepared();save("forge-"+p.filename,p.bytes);status("Edited ROM copy downloaded. Original file unchanged.")});gate();
})(ForgeCore,ForgeROM);
