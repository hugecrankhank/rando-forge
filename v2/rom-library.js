/* Rando Forge: your ROMs, kept in this browser so you don't have to load them again every session.
   Every ROM you load in Pull from a ROM is remembered (you can turn that off or remove any of them); the last source and
   destination load again by themselves. The files stay in this browser's storage only, never uploaded. */
(function romLibrary(){
"use strict";
const $=id=>document.getElementById(id),box=$("rom-shelf");if(!box)return;
const DB="rando-forge-roms",ST="roms",PREF="rando-forge-rom-prefs";
const GAMES=Object.fromEntries(ForgeCross.ids.map(id=>[id,ForgeCross.profiles[id].name]));
let pref={remember:true,src:null,dst:null};try{Object.assign(pref,JSON.parse(localStorage.getItem(PREF)||"{}"))}catch(e){}
const savePref=()=>{try{localStorage.setItem(PREF,JSON.stringify(pref))}catch(e){}};
function db(){return new Promise((ok,no)=>{if(typeof indexedDB==="undefined")return no(Error("This browser can’t keep files"));const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(ST,{keyPath:"hash"});q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})}
async function tx(mode,fn){const d=await db();return new Promise((ok,no)=>{const t=d.transaction(ST,mode),r=fn(t.objectStore(ST));t.oncomplete=()=>{d.close();ok(r&&r.result)};t.onerror=()=>{d.close();no(t.error)}})}
const all=()=>tx("readonly",o=>o.getAll()).catch(()=>[]);
const get=h=>tx("readonly",o=>o.get(h)).catch(()=>null);
async function sha(buf){const d=await crypto.subtle.digest("SHA-256",buf);return [...new Uint8Array(d)].map(v=>v.toString(16).padStart(2,"0")).join("")}
const say=t=>{$("rom-shelf-msg").textContent=t};
let restoring=false;
/* called by Pull from a ROM after a ROM is recognised */
async function loaded(side,file,c){
  try{const buf=await file.arrayBuffer(),hash=await sha(buf);pref[side]=hash;savePref();
    if(pref.remember&&!(await get(hash)))await tx("readwrite",o=>o.put({hash,name:file.name,game:c.game,revision:c.revision||"",size:buf.byteLength,bytes:new Blob([buf]),when:Date.now()}));
    draw()}catch(e){if(!restoring)say("Couldn’t keep that ROM in this browser: "+(e.message||e))}}
async function use(side,hash){const r=await get(hash);if(!r)return say("That ROM isn’t kept any more.");const N=window.ForgeNative;if(!N)return say("Still loading…");
  await N.load(side,new File([r.bytes],r.name));say((side==="src"?"Source":"Destination")+": "+r.name)}
async function remove(hash){await tx("readwrite",o=>o.delete(hash));for(const s of ["src","dst"])if(pref[s]===hash)pref[s]=null;savePref();draw();say("Removed from this browser.")}
async function draw(){
  const list=(await all()).sort((a,b)=>(a.game>b.game)-(a.game<b.game)||b.when-a.when),ul=$("rom-shelf-list");
  $("rom-remember").checked=!!pref.remember;
  if(!list.length){ul.replaceChildren();$("rom-shelf-empty").hidden=false;return}
  $("rom-shelf-empty").hidden=true;
  ul.replaceChildren(...list.map(r=>{const li=document.createElement("li"),t=document.createElement("div"),b=document.createElement("div");
    t.className="rom-name";t.innerHTML="<strong></strong><small></small>";t.firstChild.textContent=(GAMES[r.game]||r.game)+(r.revision?" · "+r.revision:"");t.lastChild.textContent=r.name+(pref.src===r.hash?" · source":"")+(pref.dst===r.hash?" · destination":"");
    b.className="row";const btn=(label,fn,title)=>{const x=document.createElement("button");x.type="button";x.textContent=label;if(title)x.title=title;x.addEventListener("click",fn);b.append(x)};
    btn("Source",()=>use("src",r.hash),"Load as the source ROM");if(ForgeCross.crossIds.includes(r.game))btn("Destination",()=>use("dst",r.hash),"Load as the destination ROM");
    if(ForgeCross.profiles[r.game]?.nes)btn("Tile sheet",async()=>{window.ForgeWorkspace?.show("quick");await window.ForgeQuick?.openFile(new File([r.bytes],r.name))},"Open in Quick convert’s NES tile sheet");
    btn("Remove",()=>remove(r.hash),"Forget this ROM in this browser");li.append(t,b);return li}))}
$("rom-remember").addEventListener("change",e=>{pref.remember=e.target.checked;savePref();say(pref.remember?"ROMs you load will be kept in this browser.":"New ROMs won’t be kept. The ones already kept stay until you remove them.")});
$("rom-forget-all").addEventListener("click",async()=>{for(const r of await all())await tx("readwrite",o=>o.delete(r.hash));pref.src=pref.dst=null;savePref();draw();say("All kept ROMs removed from this browser.")});
/* bring back the last source and destination */
async function restore(){if(!window.ForgeNative)return setTimeout(restore,200);restoring=true;
  try{for(const side of ["src","dst"]){const h=pref[side];if(!h)continue;const r=await get(h);if(r&&!window.ForgeNative.loaded(side))await window.ForgeNative.load(side,new File([r.bytes],r.name))}}catch(e){}finally{restoring=false}draw()}
window.ForgeROMs=Object.freeze({loaded,use,list:all});
draw();
// This script is deferred but precedes the named-artwork readers and emulator.
// IndexedDB can resolve before the remaining deferred scripts execute. Restore
// only after DOMContentLoaded, otherwise a named-only ROM can be rejected by
// the fixed-size native reader with no fallback available.
if(document.readyState==="complete")restore();
else window.addEventListener("DOMContentLoaded",restore,{once:true});
})();
