(function scenePreview(C,assets){
"use strict";
const $=id=>document.getElementById(id),key="sprite-forge-preview-settings-v1",DB="sprite-forge-preview-scenes-v1",cache=new Map(),sources={native:null,scale:null},layouts=new Map();let dbPromise=null,importing=false;
const select=$("preview-scene"),info=$("preview-scene-info"),sourceLink=$("preview-scene-source"),customGame=$("preview-custom-game");
function option(value,label){const o=document.createElement("option");o.value=value;o.textContent=label;return o}
for(const [game,label] of Object.entries(C.games)){const group=document.createElement("optgroup");group.label=label;for(const s of assets.filter(s=>s.game===game))group.append(option(s.id,s.label.split(" · ").slice(1).join(" · ")||s.label));group.append(option("local:"+game,"My "+label+" screenshot"));select.append(group);customGame.append(option(game,label))}
const gameButtons={native:new Map(),scale:new Map()};
for(const [kind,buttons] of Object.entries(gameButtons)){
 const group=$(kind==="native"?"preview-games":"scale-preview-games");
 for(const [game,label] of Object.entries(C.games).filter(([id])=>assets.some(a=>a.game===id))){
  const button=document.createElement("button");
  button.type="button";button.textContent=label;button.setAttribute("aria-pressed","false");
  button.addEventListener("click",()=>{
   const scene=C.choose(assets,select.value,game);
   if(select.value==="auto"||scene?.game!==game)select.value=C.choose(assets,"auto",game).id;
   change();
  });
  group.append(button);buttons.set(game,button);
 }
}
try{const saved=JSON.parse(localStorage.getItem(key)||"null");if(saved&&C.validChoice(assets,saved.scene)){select.value=saved.scene;$("preview-pos-x").value=String(Math.max(0,Math.min(100,Number(saved.x)||0)));$("preview-pos-y").value=String(Math.max(0,Math.min(100,Number(saved.y)||0)));if([1,2,4].includes(saved.zoom))$("preview-scale").value=String(saved.zoom)}}catch(e){}
function saveSettings(){try{localStorage.setItem(key,JSON.stringify({scene:select.value,x:+$("preview-pos-x").value,y:+$("preview-pos-y").value,zoom:+$("preview-scale").value}))}catch(e){}}
function note(m,error=false){$("preview-custom-status").textContent=m;$("preview-custom-status").classList.toggle("error",error)}
function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{try{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore("captures",{keyPath:"game"});q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error||Error("Local screenshot storage unavailable"));q.onblocked=()=>reject(Error("Close other Rando Forge tabs to open screenshot storage"))}catch(e){reject(e)}}).catch(e=>{dbPromise=null;throw e});return dbPromise}
async function store(mode,fn){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction("captures",mode),q=fn(t.objectStore("captures"));let result;q.onsuccess=()=>result=q.result;q.onerror=()=>reject(q.error||Error("Screenshot storage error"));t.oncomplete=()=>resolve(result);t.onabort=()=>reject(t.error||Error("Screenshot storage transaction failed"))})}
function decode(url){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error("Could not decode screenshot"));im.src=url})}
async function decodeBlob(blob){if(!blob||blob.size>16*1024*1024)throw Error("Screenshot must be under 16 MiB");ForgeArtistCore.imageType(new Uint8Array(await blob.slice(0,16).arrayBuffer()));const url=URL.createObjectURL(blob);try{const image=await decode(url),size=C.customSize(image.naturalWidth,image.naturalHeight);return {...size,image,originalW:image.naturalWidth,originalH:image.naturalHeight}}finally{URL.revokeObjectURL(url)}}
function ensure(scene){if(!scene)return null;if(cache.has(scene.id))return cache.get(scene.id);
 const entry={status:"loading"};cache.set(scene.id,entry);
 (async()=>{try{
  if(scene.local){const record=await store("readonly",s=>s.get(scene.game));if(!record){entry.status="missing";return}Object.assign(entry,await decodeBlob(record.blob),{name:record.name,status:"ready"})}
  else{const image=await decode(scene.path);if(image.naturalWidth!==scene.w||image.naturalHeight!==scene.h)throw Error("Unexpected bundled screenshot dimensions");Object.assign(entry,{image,w:scene.w,h:scene.h,status:"ready"})}
 }catch(e){entry.status="error";entry.message=e.message||String(e)}finally{if(cache.get(scene.id)===entry)renderAll()}})();
 return entry;
}
function checker(g,w,h,density,flat){g.fillStyle=flat?"#10151e":$("bg").value;g.fillRect(0,0,w,h);if(!flat){g.fillStyle="#0003";for(let x=0;x<w;x+=32*density)for(let y=0;y<h;y+=32*density)if((x+y)%(64*density)===0)g.fillRect(x,y,32*density,32*density)}}
function describe(scene,entry){if(!scene)return "Plain background · simulated lighting check";if(entry.status==="ready"){let desc=scene.label+" · "+entry.w+" × "+entry.h+" game pixels";if(scene.local)desc+=" · "+(entry.name||"local image")+" ("+entry.originalW+"×"+entry.originalH+" source)"+(entry.originalW!==entry.w||entry.originalH!==entry.h?" · scaled for comparison":"");return desc}if(entry.status==="loading")return scene.label+" · loading screenshot…";if(entry.status==="missing")return scene.label+" · no custom screenshot yet. Import one below.";return scene.label+" · screenshot unavailable: "+(entry.message||"decode failed")+". Select another scene or import your own."}
function render(kind){
 const p=sources[kind],canvas=$(kind==="native"?"preview":"scale-game-preview");if(!p||!canvas)return;
 if(kind==="scale"&&!$("scale-game-preview-section").open)return;
 const target=kind==="native"?$("target").value:p.game,scene=C.choose(assets,select.value,target),entry=ensure(scene),ready=entry?.status==="ready",density=kind==="native"?1:Math.min(4,p.variant),w=ready?entry.w:scene?.w||256,h=ready?entry.h:scene?.h||192,zoom=[1,2,4].includes(+$("preview-scale").value)?+$("preview-scale").value:1;
 for(const [game,button] of gameButtons[kind])button.setAttribute("aria-pressed",String(scene?.game===game));
 const art=scene&&p.forGame?p.forGame(scene.game):p;
 const pos=C.place(w,h,art.canvas.width,art.canvas.height,p.variant,zoom,+$("preview-pos-x").value,+$("preview-pos-y").value,density);
 if(canvas.width!==pos.W||canvas.height!==pos.H){canvas.width=pos.W;canvas.height=pos.H}
 const g=canvas.getContext("2d");g.imageSmoothingEnabled=false;checker(g,pos.W,pos.H,density,!!scene);if(ready)g.drawImage(entry.image,0,0,pos.W,pos.H);if(!$("preview-hide-sprite").checked)g.drawImage(art.canvas,pos.x,pos.y,pos.dw,pos.dh);
 layouts.set(kind,pos);
 const message=describe(scene,entry)+(art.label?" · "+art.label:"")+" · item "+Math.round(art.canvas.width/p.variant*zoom)+"×"+Math.round(art.canvas.height/p.variant*zoom)+" game pixels";
 if(kind==="native"){info.textContent=message;info.classList.toggle("error",entry?.status==="error");$("bg").disabled=!!scene;sourceLink.hidden=!scene?.source;if(scene?.source)sourceLink.href=scene.source}
 else $("scale-game-preview-info").textContent=message+" · "+p.variant+"× artwork rendered at its native-equivalent footprint.";
}
function renderAll(){render("native");render("scale")}
function setNative(canvas,forGame){sources.native={canvas,variant:1,forGame};render("native")}
function setScale(canvas,variant,game){sources.scale=canvas?{canvas,variant,game}:null;if(!canvas){layouts.delete("scale");return}render("scale")}
function change(){saveSettings();renderAll()}
for(const [id,ev] of [["preview-scene","change"],["preview-scale","change"],["preview-pos-x","input"],["preview-pos-y","input"],["preview-hide-sprite","change"],["bg","input"]])$(id).addEventListener(ev,change);
$("target").addEventListener("change",renderAll);
$("preview-reset-pos").addEventListener("click",()=>{$("preview-pos-x").value="50";$("preview-pos-y").value="60";change()});
function position(kind,e){const canvas=$(kind==="native"?"preview":"scale-game-preview"),p=layouts.get(kind);if(!p)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const pos=C.point(p,(e.clientX-r.left)*p.W/r.width,(e.clientY-r.top)*p.H/r.height);$("preview-pos-x").value=String(pos.x);$("preview-pos-y").value=String(pos.y);change()}
for(const kind of ["native","scale"]){const canvas=$(kind==="native"?"preview":"scale-game-preview");canvas.addEventListener("click",e=>position(kind,e));canvas.addEventListener("keydown",e=>{const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!delta)return;e.preventDefault();for(const [id,d] of [["preview-pos-x",delta[0]],["preview-pos-y",delta[1]]])$(id).value=String(Math.max(0,Math.min(100,+$(id).value+d)));change()})}
$("scale-game-preview-section").addEventListener("toggle",renderAll);
$("scale-preview-settings").addEventListener("click",()=>{$("game-preview-panel").scrollIntoView({block:"start",behavior:"auto"})});
function selectedGame(){return customGame.value==="target"?$("target").value:customGame.value}
$("preview-custom-file").addEventListener("change",async e=>{const f=e.target.files[0],game=selectedGame();if(!f||importing)return;importing=true;e.target.disabled=true;$("preview-clear-custom").disabled=true;try{if(!Object.hasOwn(C.games,game))throw Error("Choose a game");note("Loading screenshot…");const decoded=await decodeBlob(f),id="local:"+game;cache.set(id,{...decoded,name:f.name,status:"ready"});select.value=id;change();try{await store("readwrite",s=>s.put({game,blob:f,name:f.name}));note("Saved "+C.games[game]+" screenshot in this browser.")}catch(err){note("Screenshot loaded for this session. Local storage unavailable.",true)}}catch(err){note(err.message,true)}finally{e.target.value="";e.target.disabled=false;importing=false;$("preview-clear-custom").disabled=false}});
$("preview-clear-custom").addEventListener("click",async()=>{if(importing)return;const game=selectedGame();if(!Object.hasOwn(C.games,game)||!window.confirm("Remove the saved "+C.games[game]+" custom screenshot?"))return;try{await store("readwrite",s=>s.delete(game));cache.delete("local:"+game);if(select.value==="local:"+game)select.value="auto";change();note("Removed custom screenshot for "+C.games[game]+".")}catch(e){note("Could not remove saved screenshot: "+e.message,true)}});
window.ForgeScenePreview=Object.freeze({setNative,setScale,renderAll});
})(ForgeSceneCore,ForgeSceneAssets);
