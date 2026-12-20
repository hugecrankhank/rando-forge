/* Rando Forge page glue: start screen, resume, drop/paste anywhere, step bar, before/after dock, guide, zoom, offline. */
(function hub(){
"use strict";
const $=id=>document.getElementById(id),W=()=>window.ForgeWorkspace,body=document.body;
const NAMES={quick:"Quick convert",artist:"Artist tools",extract:"Extraction / import",editor:"Sprite editor",explorer:"ROM Explorer",chars:"Characters"};
const SKIP="sprite-forge-skip-start",LAST="sprite-forge-v2-workspace";
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};

/* ---------- start screen + resume ---------- */
function choosing(on){body.classList.toggle("choosing",on);$("forge-start").hidden=!on;if(on)window.scrollTo(0,0)}
function go(mode,{resume=false}={}){choosing(false);if(mode==="quick"&&resume)window.ForgeQuick?.restore();W()?.show(mode,{scroll:false});
  try{history.replaceState(null,"","#"+mode)}catch(e){}window.scrollTo(0,0)}
for(const b of document.querySelectorAll("[data-start]"))b.addEventListener("click",()=>go(b.dataset.start));
$("hub-start").addEventListener("click",()=>{choosing(true);showResume();try{history.replaceState(null,"",location.pathname)}catch(e){}});
$("skip-start").checked=store.get(SKIP)==="1";
$("skip-start").addEventListener("change",e=>store.set(SKIP,e.target.checked?"1":"0"));
function ago(t){const m=Math.round((Date.now()-t)/60000);return m<1?"just now":m<60?m+" min ago":m<1440?Math.round(m/60)+" h ago":Math.round(m/1440)+" days ago"}
async function showResume(){
  const last=store.get(LAST),q=await window.ForgeQuick?.saved();
  const mode=q&&(!last||last==="quick")?"quick":last&&NAMES[last]?last:null;
  if(!mode){$("resume").hidden=true;return null}
  $("resume-text").innerHTML="Pick up where you left off in <strong>"+NAMES[mode]+"</strong>"+(mode==="quick"&&q?" <small>· "+String(q.cap||"sprite").replace(/[<&]/g,"")+" · "+ago(q.when)+"</small>":"");
  $("resume").hidden=false;$("resume-go").onclick=()=>go(mode,{resume:true});return mode}
$("resume-fresh").addEventListener("click",async()=>{await window.ForgeQuick?.clear();$("resume").hidden=true;go("quick")});
async function boot(){
  const h=location.hash.slice(1);
  if(NAMES[h]){go(h,{resume:h==="quick"});return}
  if(store.get(SKIP)==="1"){const m=store.get(LAST);go(NAMES[m]?m:"quick",{resume:true});return}
  choosing(true);await showResume()}
window.addEventListener("forge-workspace",e=>{requestAnimationFrame(()=>window.__navH&&window.__navH());if(!body.classList.contains("choosing"))try{history.replaceState(null,"","#"+e.detail)}catch(x){}stepBar();dock()});

/* ---------- one section open at a time ---------- */
document.querySelectorAll("[data-workspace] .tool-section, #artist-workbench .tool-section").forEach(d=>d.addEventListener("toggle",()=>{
  if(!d.open)return;const home=d.closest("[data-workspace]");if(!home)return;
  for(const o of home.querySelectorAll(".tool-section"))if(o!==d&&o.open&&o.parentElement===d.parentElement)o.open=false}));

/* ---------- step bar (editor) ---------- */
const steps=[...document.querySelectorAll("#step-bar button")];
for(const b of steps)b.addEventListener("click",()=>{const t=$(b.dataset.go);if(!t)return;if(t.tagName==="DETAILS")t.open=true;t.scrollIntoView({behavior:"smooth",block:"start"})});
function stepBar(){$("step-bar").hidden=W()?.current!=="editor"}
if("IntersectionObserver" in window){const seen=new Map(),io=new IntersectionObserver(es=>{for(const e of es)seen.set(e.target.id,e.isIntersecting?e.intersectionRatio:0);
  let best=null,r=0;for(const b of steps){const v=seen.get(b.dataset.go)||0;if(v>r){r=v;best=b}}if(best)for(const b of steps){if(b===best)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current")}},{threshold:[0,.15,.3,.6]});
  for(const b of steps){const t=$(b.dataset.go);if(t)io.observe(t)}}

/* ---------- before / after dock (wide screens, editor) ---------- */
const dk=$("compare-dock"),before=$("cmp-before"),after=$("cmp-after");let dockOff=store.get("sprite-forge-dock")==="min";
dk.classList.toggle("min",dockOff);$("cmp-toggle").textContent=dockOff?"Show":"Hide";
$("cmp-toggle").addEventListener("click",()=>{dockOff=!dockOff;dk.classList.toggle("min",dockOff);$("cmp-toggle").textContent=dockOff?"Show":"Hide";store.set("sprite-forge-dock",dockOff?"min":"")});
function dock(){dk.hidden=W()?.current!=="editor"||body.classList.contains("choosing")}
function mirror(src,dst){if(!src||!src.width||!src.height)return;const s=Math.min(dst.width/src.width,dst.height/src.height),w=Math.max(1,Math.round(src.width*s)),h=Math.max(1,Math.round(src.height*s));
  const g=dst.getContext("2d");g.clearRect(0,0,dst.width,dst.height);g.imageSmoothingEnabled=false;g.drawImage(src,(dst.width-w)>>1,(dst.height-h)>>1,w,h)}
let lastDraw=0;(function tick(t){if(!dk.hidden&&!dockOff&&t-lastDraw>250){lastDraw=t;mirror($("source"),before);mirror($("editor"),after)}requestAnimationFrame(tick)})(0);

/* ---------- drop anywhere ---------- */
const veil=$("drop-veil");let depth=0;
const isImg=f=>/^image\//.test(f.type)||/\.(png|gif|webp|bmp|jpe?g)$/i.test(f.name);
const ext=f=>(f.name.match(/\.([a-z0-9]+)$/i)||[,""])[1].toLowerCase();
function where(){return body.classList.contains("choosing")?"start":W()?.current}
function hint(){const w=where();return w==="chars"?"A Super Metroid ROM, or a Samus sprite (.rdc, .ips)":w==="explorer"?"ROMs and tile dumps open in ROM Explorer":w==="artist"?"Images or ZIPs go into the artist import":w==="extract"?"ROMs open in Extract original ROM sprites; images open in the editor":w==="editor"?"Images open as the editor’s source artwork":"Images convert; .nes / .chr / .bin open as a tile sheet"}
function fileInput(id,files){const i=$(id);if(!i)return false;const dt=new DataTransfer();for(const f of files)dt.items.add(f);i.files=dt.files;i.dispatchEvent(new Event("change",{bubbles:true}));return true}
async function route(files){
  const f=files[0];if(!f)return;const w=where(),e=ext(f);
  if(w==="start"){go(/^(sfc|smc)$/.test(e)?"extract":"quick")}
  const now=where();
  if(now==="quick"){const Q=window.ForgeQuick;if(isImg(f)){Q.tab_==="p3"?Q.openPNGForSnes(f):Q.loadImage(f)}else await Q.openFile(f);return}
  if(now==="explorer"&&!isImg(f)){await window.ForgeExplorer.load(f);return}
  if(now==="chars"&&!isImg(f)){await window.ForgeCharacters?.open(f);return}
  if(now==="artist"){fileInput("artist-files",files);return}
  if(now==="extract"&&!isImg(f)){$("native-extract-section").open=true;fileInput("native-src-rom",[f]);return}
  if(isImg(f)){if(now!=="editor")W().show("editor",{scroll:false});await window.ForgeEditor?.openImage(f);return}
  if(e==="json"){W().show("editor",{scroll:false});fileInput("project",[f]);return}
  $("status").textContent="Drop an image, a ROM, or a .chr / .bin tile file."}
const own=t=>t&&t.closest&&t.closest("#drop,#artist-drop,input[type=file]");
addEventListener("dragenter",e=>{if(!e.dataTransfer?.types?.includes("Files"))return;depth++;if(!own(e.target)){$("drop-hint").textContent=hint();veil.hidden=false}},true);
addEventListener("dragleave",()=>{if(--depth<=0){depth=0;veil.hidden=true}},true);
addEventListener("dragover",e=>{if(e.dataTransfer?.types?.includes("Files")){e.preventDefault();veil.hidden=!!own(e.target)}},true);
addEventListener("drop",async e=>{depth=0;veil.hidden=true;if(!e.dataTransfer?.files?.length||own(e.target))return;e.preventDefault();e.stopPropagation();
  try{await route([...e.dataTransfer.files])}catch(err){$("status").textContent=err.message||String(err)}},true);

/* ---------- paste anywhere (quick convert and the start screen; the editor has its own) ---------- */
document.addEventListener("paste",e=>{const w=where();if(w!=="quick"&&w!=="start")return;const t=document.activeElement?.tagName;if(t==="INPUT"||t==="TEXTAREA")return;
  const f=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith("image/"))?.getAsFile();if(!f)return;e.preventDefault();if(w==="start")go("quick");window.ForgeQuick.loadImage(f)});

/* ---------- zoom: + / − buttons and two-finger pinch on the pixel stages ---------- */
function zoomable(stage,canvas,{min=.5,max=8}={}){
  let z=1,base=0;const apply=()=>{if(!base)base=canvas.getBoundingClientRect().width||canvas.width;canvas.style.maxWidth="none";canvas.style.width=Math.round(base*z)+"px"};
  const bar=document.createElement("div");bar.className="zoomer";bar.innerHTML='<button type="button" aria-label="Zoom out">−</button><button type="button" aria-label="Actual fit">Fit</button><button type="button" aria-label="Zoom in">+</button>';
  stage.parentElement.insertBefore(bar,stage);const [out,fit,inn]=bar.children;
  out.onclick=()=>{z=Math.max(min,z/1.25);apply()};inn.onclick=()=>{z=Math.min(max,z*1.25);apply()};fit.onclick=()=>{z=1;canvas.style.width="";canvas.style.maxWidth="";base=0};
  let d0=0,z0=1;
  stage.addEventListener("touchstart",e=>{if(e.touches.length===2){d0=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);z0=z;e.preventDefault()}},{passive:false,capture:true});
  stage.addEventListener("touchmove",e=>{if(e.touches.length===2&&d0){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);z=Math.max(min,Math.min(max,z0*d/d0));apply();e.preventDefault();e.stopPropagation()}},{passive:false,capture:true});
  stage.addEventListener("touchend",e=>{if(e.touches.length<2)d0=0},{capture:true})}
const ed=$("editor");if(ed)zoomable(ed.parentElement,ed,{min:.5,max:6});
const qs=$("q-sc");if(qs)zoomable(qs.parentElement,qs,{min:.5,max:8});

/* ---------- guide ---------- */
const guide=$("guide");let loaded=false;
function md(t){const esc=s=>s.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c])),inline=s=>esc(s).replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>");
  return t.split(/\n(?=## )/).filter(s=>!/^## Tests\b/.test(s)).join("\n").split(/\n{2,}/).map(b=>{b=b.trim();if(!b||/^# /.test(b))return"";if(/^## /.test(b))return"<h3>"+inline(b.slice(3))+"</h3>";
    if(/^[-*] /m.test(b))return"<ul>"+b.split(/\n(?=[-*] )/).map(l=>"<li>"+inline(l.replace(/^[-*] /,""))+"</li>").join("")+"</ul>";return"<p>"+inline(b)+"</p>"}).join("")}
$("hub-guide").addEventListener("click",async()=>{guide.showModal();if(loaded)return;try{const r=await fetch("./ARTIST-WORKFLOW.md");if(!r.ok)throw 0;$("guide-more").innerHTML=md(await r.text());loaded=true}catch(e){$("guide-more").innerHTML="<p>The full workflow notes couldn’t load. Check your connection.</p>"}});
$("guide-close").addEventListener("click",()=>guide.close());
guide.addEventListener("click",e=>{if(e.target===guide)guide.close()});

/* ---------- install + offline ---------- */
let ask=null;addEventListener("beforeinstallprompt",e=>{e.preventDefault();ask=e;$("hub-install").hidden=false});
$("hub-install").addEventListener("click",async()=>{if(!ask)return;ask.prompt();await ask.userChoice;ask=null;$("hub-install").hidden=true});
if("serviceWorker" in navigator&&location.protocol!=="file:")addEventListener("load",()=>navigator.serviceWorker.register("../sw.js",{scope:"../"}).catch(()=>{}));

/* short names for the workspace buttons on phones, and the bar's height for sticky offsets */
const SHORT={quick:"Quick",artist:"Artist",extract:"ROM",editor:"Editor",explorer:"Explore",chars:"Samus"};
for(const [m,t] of Object.entries(SHORT)){const b=$("mode-"+m);if(b&&!b.querySelector(".short")){const i=document.createElement("i");i.className="short";i.textContent=t;b.appendChild(i)}}
const nav=$("workspace-navigation"),navH=()=>document.documentElement.style.setProperty("--nav-h",(nav.offsetHeight||60)+"px");
addEventListener("resize",navH);navH();window.__navH=navH;
/* ---------- check for updates ---------- */
const here=document.querySelector('meta[name="app-version"]')?.content||"";if(here&&$("app-ver"))$("app-ver").textContent=here;
function upd(text,ready){$("update-msg").textContent=text;$("update-go").hidden=!ready;$("update-bar").hidden=false}
async function latest(){const r=await fetch("./index.html?check="+Date.now(),{cache:"no-store"});if(!r.ok)throw Error("HTTP "+r.status);
  const m=(await r.text()).match(/<meta name="app-version" content="([^"]+)">/);return m?m[1]:""}
const newer=(a,b)=>{const x=a.split(".").map(Number),y=b.split(".").map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)>(y[i]||0)}return false};
$("hub-update").addEventListener("click",async()=>{const b=$("hub-update");b.setAttribute("aria-busy","true");upd("Checking for updates…",false);
  try{if(!navigator.onLine)throw Error("offline");const v=await latest();
    navigator.serviceWorker?.getRegistration("../").then(r=>r&&r.update()).catch(()=>{});
    if(v&&newer(v,here))upd("Rando Forge "+v+" is ready (you have "+here+"). Reload to get it; your saved work stays.",true);
    else upd("You’re up to date: Rando Forge "+(here||v)+".",false)}
  catch(e){upd(e.message==="offline"?"You’re offline. Connect to the internet to check for updates.":"Couldn’t check for updates right now. Try again in a moment.",false)}
  finally{b.removeAttribute("aria-busy")}});
$("update-go").addEventListener("click",async()=>{$("update-msg").textContent="Updating…";
  try{const ks=await caches.keys();await Promise.all(ks.filter(k=>k.startsWith("rando-forge-")||k.startsWith("sprite-forge-")).map(k=>caches.delete(k)))}catch(e){}
  location.reload()});
$("update-close").addEventListener("click",()=>{$("update-bar").hidden=true});
boot();
})();

/* Aseprite PNG from the editor's current sprite */
(function(){const b=document.getElementById("aseprite-png");if(!b)return;b.addEventListener("click",async()=>{
  const st=document.getElementById("status");try{const E=window.ForgeEditor,P=window.ForgePNG;if(!E||!P)throw Error("Still loading.");
    const a=E.artwork(),bytes=await P.fromRGBA(a.w,a.h,a.rgba),name=[a.sourceGame,a.item||"sprite",a.targetGame,a.display].filter(Boolean).join("-").replace(/[^\w.-]+/g,"-")+"-indexed.png";
    const r=await P.save(name,bytes);st.textContent=r[0]+" · opens in Aseprite with the console palette."}catch(e){st.textContent=e.message||String(e)}})})();

