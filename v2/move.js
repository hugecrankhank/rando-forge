/* Move saved work from the old address (snes-to-nes-sprite-bench.pages.dev) to rando-forge.pages.dev.
   Browsers keep saved work per address, so the old page sends a copy of everything it has to the new page,
   which adds anything it doesn't already have. Nothing is uploaded anywhere else; the old copy stays as it was. */
(function move(){
"use strict";
const OLD="https://snes-to-nes-sprite-bench.pages.dev",NEW="https://rando-forge.pages.dev";
const DBS=["sprite-forge-artist-v1","sprite-forge-scale-art-v1","sprite-forge-preview-scenes-v1","sprite-forge-quick"];
const SKIP={"sprite-forge-artist-v1":["settings"]};// the connected Dropbox folder can't move between addresses; reconnect it there
const LS=k=>/^sprite-forge-/.test(k)&&k!=="sprite-forge-skip-start";
const $=id=>document.getElementById(id);
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
function open(name,version,upgrade){return new Promise((ok,no)=>{const r=version?indexedDB.open(name,version):indexedDB.open(name);
  r.onupgradeneeded=()=>upgrade&&upgrade(r.result,r.transaction);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error("Close other Rando Forge tabs and try again."))})}
async function exists(name){if(indexedDB.databases){return (await indexedDB.databases()).some(d=>d.name===name)}return true}

/* ---------- old address: gather everything ---------- */
async function gather(){
  const out={v:1,dbs:[],ls:{}};let count=0;
  for(const name of DBS){if(!(await exists(name)))continue;const db=await open(name);
    try{const d={name,version:db.version,stores:[]};
      for(const s of db.objectStoreNames){if((SKIP[name]||[]).includes(s))continue;const t=db.transaction(s,"readonly"),o=t.objectStore(s);
        const keys=await req(o.getAllKeys()),vals=await req(o.getAll());
        d.stores.push({name:s,keyPath:o.keyPath,autoIncrement:o.autoIncrement,indexes:[...o.indexNames].map(i=>{const x=o.index(i);return{name:i,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry}}),keys,vals});count+=vals.length}
      out.dbs.push(d)}finally{db.close()}}
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(LS(k)){out.ls[k]=localStorage.getItem(k);count++}}
  return {data:out,count}}

/* ---------- new address: add what isn't here yet ---------- */
async function absorb(data){
  let added=0,kept=0;
  for(const d of data.dbs){
    let db=await open(d.name);
    const missing=d.stores.filter(s=>!db.objectStoreNames.contains(s.name));
    if(missing.length){const v=Math.max(db.version+1,d.version);db.close();
      db=await open(d.name,v,(x)=>{for(const s of missing){const o=x.createObjectStore(s.name,s.keyPath==null?{autoIncrement:s.autoIncrement}:{keyPath:s.keyPath,autoIncrement:s.autoIncrement});for(const i of s.indexes)o.createIndex(i.name,i.keyPath,{unique:i.unique,multiEntry:i.multiEntry})}})}
    try{for(const s of d.stores){const t=db.transaction(s.name,"readwrite"),o=t.objectStore(s.name),have=new Set((await req(o.getAllKeys())).map(k=>JSON.stringify(k)));
      s.vals.forEach((v,i)=>{const k=s.keys[i];if(have.has(JSON.stringify(k))){kept++;return}if(o.keyPath==null)o.put(v,k);else o.put(v);added++});
      await new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=()=>no(t.error)})}}finally{db.close()}}
  for(const [k,v] of Object.entries(data.ls)){
    const mine=localStorage.getItem(k);
    if(mine==null){localStorage.setItem(k,v);added++;continue}
    // the saved-variants library is a list: add entries that aren't here yet
    if(k==="sprite-forge-v2-library"){try{const a=JSON.parse(mine),b=JSON.parse(v);if(Array.isArray(a)&&Array.isArray(b)){const seen=new Set(a.map(x=>JSON.stringify(x)));let n=0;for(const x of b)if(!seen.has(JSON.stringify(x))){a.push(x);n++}localStorage.setItem(k,JSON.stringify(a));added+=n;kept+=b.length-n;continue}}catch(e){}}
    kept++}
  return {added,kept}}

/* ---------- old address: banner + button ---------- */
if(location.origin===OLD){
  const bar=document.createElement("div");bar.id="move-bar";
  bar.innerHTML='<p><strong>Rando Forge has moved to rando-forge.pages.dev.</strong> Your saved artwork lives in this browser at this address. Copy it to the new address in one tap; nothing here is deleted.</p><div class="row"><button type="button" class="primary" id="move-go">Move my artwork to the new address</button><a class="btn" href="'+NEW+'/v2/">Open the new address</a></div><p class="sub" id="move-msg" role="status" aria-live="polite"></p>';
  document.querySelector("main")?.prepend(bar);
  let win=null,payload=null;
  $("move-go").addEventListener("click",async()=>{
    const msg=$("move-msg");msg.textContent="Gathering your artwork…";
    try{const g=await gather();if(!g.count){msg.textContent="There is no saved artwork in this browser at this address. If your artwork is in another browser or on another device, open this page there.";return}
      payload=g.data;msg.textContent="Found "+g.count+" saved items. Opening the new address…";
      win=window.open(NEW+"/v2/#receive","rando-forge-move");if(!win)msg.textContent="Your browser blocked the new window. Allow pop-ups for this site and tap the button again."}
    catch(e){msg.textContent="Couldn’t read the saved artwork: "+(e.message||e)}});
  addEventListener("message",e=>{if(e.origin!==NEW||!e.data||!win)return;const msg=$("move-msg");
    if(e.data.type==="rando-forge-ready"&&payload){try{win.postMessage({type:"rando-forge-move",data:payload},NEW);msg.textContent="Copying…"}catch(err){msg.textContent="Couldn’t send the artwork: "+(err.message||err)}}
    else if(e.data.type==="rando-forge-moved"){payload=null;msg.textContent=e.data.ok?"Done: "+e.data.added+" items copied"+(e.data.kept?", "+e.data.kept+" were already there":"")+". From now on use rando-forge.pages.dev. If you had a Dropbox folder connected, connect it again there.":"The new page couldn’t save the artwork: "+e.data.error}});
}

/* ---------- new address: receive ---------- */
if(location.origin===NEW&&location.hash==="#receive"&&window.opener){
  addEventListener("message",async e=>{if(e.origin!==OLD||e.data?.type!=="rando-forge-move")return;
    try{const r=await absorb(e.data.data);e.source.postMessage({type:"rando-forge-moved",ok:true,...r},OLD);
      try{history.replaceState(null,"","#artist")}catch(x){}
      const note=document.createElement("div");note.id="move-bar";note.innerHTML='<p><strong>Artwork moved.</strong> '+r.added+' items copied from the old address'+(r.kept?' ('+r.kept+' were already here)':'')+'. Reloading…</p>';document.querySelector("main")?.prepend(note);
      setTimeout(()=>location.reload(),1500)}
    catch(err){e.source.postMessage({type:"rando-forge-moved",ok:false,error:err.message||String(err)},OLD)}});
  window.opener.postMessage({type:"rando-forge-ready"},OLD);
}
window.RandoForgeMove=Object.freeze({gather,absorb});
})();
