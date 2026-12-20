/* Rando Forge: Characters. Super Metroid's Samus, every pose and frame, drawn the way the game draws her
   (./sm-samus-sheet.js) from the player's own Super Metroid ROM: the game's own Samus, a sprite file (.rdc, as SMZ3's
   and Rando Hub's take them, or a VARIA / Map Rando .ips), a Super Metroid ROM with a sprite already in it, or one from
   the Samus sprite library (./sm-sprite-library.json: names and links only; a sprite comes from its own GitHub when
   it's picked). Export a sprite sheet with its layout, one pose as a strip, or the whole sprite as an Aseprite file
   (a tag a pose, the game's own timings). Nothing is written to the player's ROM.

   An .rdc's frames are laid out for SpriteSomething's Samus engine (Artheau's), which SMZ3 builds into its ROM; the
   engine's code and tables come from tewtal's combo ROM patch (MIT: LICENSE-sm-samus-engine.txt), its runs only, in
   ./sm-samus-engine.json. They go onto a copy of the player's ROM with the .rdc's pictures and colours, as Rando Hub's
   sm-samus.js does it. A VARIA or Map Rando .ips brings the engine with it. */
(function smCharacters(){
"use strict";
const $=id=>document.getElementById(id);if(!$("workspace-chars"))return;
const S=()=>window.SmSamus;
const say=(t,bad)=>{const m=$("ch-status");m.textContent=t;m.classList.toggle("bad",!!bad)};

/* ---------- names: the pose table's direction and movement type ($91:B629), as players' notes name them ---------- */
const MOVES=["standing","running","jumping","spin jumping","morph ball","crouching","falling","unused (7)","morph ball falling","unused (9)",
 "knocked back / crystal flash ending","unused (B)","unused (C)","unused (D)","turning around","crouch / stand / morph transition","moonwalking",
 "spring ball","spring ball in the air","spring ball falling","wall jumping","ran into a wall","grappling","turning around jumping",
 "turning around falling","damage boost","grabbed by Draygon","shinespark / crystal flash / drained"];
function poseName(rom,p){const off=(0x91&0x7F)*0x8000+0xB629-0x8000+p*8,dir=rom[off],mv=rom[off+1];
  const d=dir===4?"facing left":dir===8?"facing right":"facing forward";return "$"+p.toString(16).toUpperCase().padStart(2,"0")+" · "+(MOVES[mv]||("movement $"+mv.toString(16)))+" · "+d}

/* ---------- the engine and the .rdc (Rando Hub's sm-samus.js, the same steps) ---------- */
const seq=(n,step)=>Array.from({length:n},(x,i)=>i*step),ONE=[0],LOADER=[0x0,0x24,0x4F,0x73,0x9E,0xC2,0xED,0x111,0x139];
const SAMUS=[
 [[0x440000],0x8000,ONE],[[0x450000],0x8000,ONE],[[0x460000],0x8000,ONE],[[0x470000],0x8000,ONE],[[0x480000],0x8000,ONE],[[0x490000],0x8000,ONE],[[0x4A0000],0x8000,ONE],
 [[0x4B0000],0x8000,ONE],[[0x540000],0x8000,ONE],[[0x550000],0x8000,ONE],[[0x560000],0x8000,ONE],[[0x570000],0x8000,ONE],[[0x580000],0x8000,ONE],[[0x590000],0x7880,ONE],
 [[0x5A0000],0x3F60,ONE],[[0x5A4000],0x3F60,ONE],[[0x1A9A00],0x3C0,ONE],[[0x36DA00],0x600,ONE],[[0x36D900],0x20,ONE],[[0x36D980],0x20,ONE],
 [[0x1B9402],30,ONE],[[0x1B9522],30,ONE],[[0x1B9802],30,ONE],[[0xDDB6D],30,LOADER],[[0xDDCD3],30,LOADER],[[0xDDE39],30,LOADER],
 [[0xDE468],30,seq(16,0x22)],[[0xDE694],30,seq(16,0x22)],[[0xDE8C0],30,seq(16,0x22)],
 [[0x1B9822],30,seq(8,0x20)],[[0x1B9922],30,seq(8,0x20)],[[0x1B9A22],30,seq(8,0x20)],
 [[0x1B9B22],30,seq(4,0x20)],[[0x1B9D22],30,seq(4,0x20)],[[0x1B9F22],30,seq(4,0x20)],[[0x1B9BA2],30,seq(4,0x20)],[[0x1B9DA2],30,seq(4,0x20)],[[0x1B9FA2],30,seq(4,0x20)],
 [[0x1B9C22],30,seq(4,0x20)],[[0x1B9E22],30,seq(4,0x20)],[[0x1BA022],30,seq(4,0x20)],[[0x1B9CA2],30,seq(4,0x20)],[[0x1B9EA2],30,seq(4,0x20)],[[0x1BA0A2],30,seq(4,0x20)],
 [[0x1B96C2],30,seq(6,0x20)],[[0x1BA122],30,seq(9,0x20)],[[0x1BA242],30,seq(10,0x20)],[[0x1BA3A2,0xCE56B],30,ONE],[[0x1BA382],30,ONE],[[0x1BA3C0,0x1BA3C6],6,ONE],
 [[0x2E52C],2,ONE],[[0xEE5E2],30,ONE],[[0xCE68B],30,ONE],[[0xDD6C2],30,seq(16,0x24)],[[0x22A5A0],28,ONE],[[0xDCA54],2,seq(14,0x6)]];
const SAMUS_LEN=SAMUS.reduce((n,f)=>n+f[1]*f[2].length,0);
const ORIG=0x97425591,SEC_LOWER=0x12D600,SEC_UPPER=0x12C580,DEATH_BANK=0x1BB6EF,DEATH_TABLES=0x1BFDA0,NEW_BANK=0xE1;
const gfxIndex=b=>(b>=0x44&&b<=0x4B?b-0x44:b>=0x54&&b<=0x5A?8+b-0x54:-1);
// a place in SMZ3's combined ROM → the same place in Super Metroid's own (frames: banks $E1-$EF)
function at(o,nb=NEW_BANK){
  if(o>=0x400000){const k=gfxIndex(o>>16);if(k<0||(o&0xFFFF)>=0x8000)throw Error("not a frame bank");return((nb+k)&0x7F)*0x8000+(o&0x7FFF)}
  const a=o&0xFFFF;if(a<0x8000)throw Error("not Super Metroid’s");return(o>>16)*0x8000+a-0x8000}
let engineP=null;
const engineRuns=()=>engineP||(engineP=fetch("./sm-samus-engine.json").then(r=>{if(!r.ok)throw Error("The Samus engine didn’t load ("+r.status+")");return r.json()})
  .then(j=>j.runs.map(([o,b])=>[o,Uint8Array.from(atob(b),c=>c.charCodeAt(0))])).catch(e=>{engineP=null;throw e}));
const fnv=(h,b)=>Math.imul(h^b,0x01000193)>>>0;
function print(rom,runs){let h=0x811C9DC5;
  for(const [o,b] of runs){const p=at(o);for(let i=0;i<b.length;i++)h=fnv(h,rom[p+i])}
  for(const [addrs,len,offs] of SAMUS)for(const a of addrs)if(a<0x400000)for(const off of offs){const p=at(a+off);for(let i=0;i<len;i++)h=fnv(h,rom[p+i])}
  return h}
// (already in, as Rando Hub and Forge put it: the death frames' bank says where the frames are; Hyper Metroid's and Project Base's too)
const engineIn=rom=>{if(rom.length<0x380000||rom[at(DEATH_BANK)-1]!==0xA9)return 0;const nb=rom[at(DEATH_BANK)]-14;return nb===NEW_BANK||nb===0xEC||nb===0xF0?nb:0};
async function gunzip(u){if(!(u[0]===0x1F&&u[1]===0x8B))return u;
  if(typeof DecompressionStream==="undefined")throw Error("This browser can’t open a .gz file: unpack it first.");
  return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())}
function rdcBlocks(u){const head="RETRODATACONTAINER";for(let i=0;i<head.length;i++)if(u[i]!==head.charCodeAt(i))throw Error("That isn’t an .rdc sprite file.");
  const dv=new DataView(u.buffer,u.byteOffset,u.byteLength),n=dv.getUint32(19,true),blocks={};
  for(let k=0;k<n;k++)blocks[dv.getUint32(23+k*8,true)]=dv.getUint32(27+k*8,true);
  let meta={};try{const t=new TextDecoder().decode(u.subarray(23+n*8,23+n*8+600)),m=t.match(/\{[^{}]*\}/);if(m)meta=JSON.parse(m[0])}catch(e){}
  return{blocks,meta}}
async function withRdc(base,rdcBytes){
  const u=await gunzip(new Uint8Array(rdcBytes)),{blocks}=rdcBlocks(u);
  if(blocks[4]===undefined||blocks[4]+SAMUS_LEN>u.length)throw Error(blocks[1]!==undefined?"That .rdc is a Link sprite, not a Samus one.":"That .rdc has no whole Samus sprite in it.");
  let out,nb=engineIn(base);
  if(nb)out=base.slice();
  else{
    const runs=await engineRuns();
    if(print(base,runs)!==ORIG)throw Error(S().engine(base)?"This ROM already has a sprite in it, put in by another tool: choose the plain game for .rdc sprites.":"This Super Metroid ROM draws Samus its own way (a hack or a patched ROM): choose the plain game for .rdc sprites.");
    nb=NEW_BANK;out=new Uint8Array(0x400000);out.set(base);out[0x7FD7]=0x0C;
    for(const [o,b] of runs)out.set(b,at(o));
    for(const [t,len] of [[SEC_LOWER,273],[SEC_UPPER,3731]]){const p=at(t);
      for(let k=0;k<len;k+=7){const g=gfxIndex(out[p+k+2]),a=out[p+k]|out[p+k+1]<<8;if(g<0||a>=0x8000)throw Error("The engine’s tables aren’t the ones expected.");out[p+k+1]=(a+0x8000)>>8;out[p+k+2]=nb+g}}
    out[at(DEATH_BANK)]=nb+14;const d=at(DEATH_TABLES);
    for(let k=0;k<32;k++){const v=(out[d+2*k]|out[d+2*k+1]<<8)+0x8000;out[d+2*k]=v&255;out[d+2*k+1]=v>>8}}
  let p=blocks[4];
  for(const [addrs,len,offs] of SAMUS){offs.forEach((off,i)=>{const part=u.subarray(p+i*len,p+(i+1)*len);addrs.forEach(a=>out.set(part,at(a+off,nb)))});p+=len*offs.length}
  return out}
function withIps(base,d){
  if(String.fromCharCode(...d.subarray(0,5))!=="PATCH")throw Error("That isn’t an .ips patch.");
  // VARIA's and Map Rando's are made for the plain game: on one with a sprite already in it, they'd mix with it
  if(S().engine(base))throw Error("This ROM already has a sprite in it: choose the plain game for .ips sprites.");
  let out=base.slice(),i=5;
  const grow=n=>{if(n>out.length){const s=n<=0x400000?0x400000:Math.ceil(n/0x80000)*0x80000,o=new Uint8Array(s);o.set(out);out=o}};
  for(;;){if(i+3>d.length)throw Error("That .ips patch is cut short.");const o=d[i]<<16|d[i+1]<<8|d[i+2];i+=3;if(o===0x454F46)break;const n=d[i]<<8|d[i+1];i+=2;
    if(n){grow(o+n);out.set(d.subarray(i,i+n),o);i+=n}else{const rl=d[i]<<8|d[i+1],v=d[i+2];grow(o+rl);out.fill(v,o,o+rl);i+=3}}
  return out}

/* ---------- the player's Super Metroid (kept in this browser with Rando Forge's other ROMs) ---------- */
const DB="rando-forge-roms",ST="roms",PREF="rando-forge-rom-prefs",LAST="rando-forge-chars-rom";
function db(){return new Promise((ok,no)=>{if(typeof indexedDB==="undefined")return no(Error("no storage"));const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(ST,{keyPath:"hash"});q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})}
async function tx(mode,fn){const d=await db();return new Promise((ok,no)=>{const t=d.transaction(ST,mode),r=fn(t.objectStore(ST));t.oncomplete=()=>{d.close();ok(r&&r.result)};t.onerror=()=>{d.close();no(t.error)}})}
async function sha(buf){const d=await crypto.subtle.digest("SHA-256",buf);return [...new Uint8Array(d)].map(v=>v.toString(16).padStart(2,"0")).join("")}
const remember=()=>{try{return JSON.parse(localStorage.getItem(PREF)||"{}").remember!==false}catch(e){return true}};
let base=null,baseName="",sprite={kind:"game",name:"The game’s own Samus"},rom=null,info=null,poses=[],libList=null;

async function kept(){try{return(await tx("readonly",o=>o.getAll())).filter(r=>r.game==="sm"||r.game==="smz3"||/super ?metroid/i.test(r.name))}catch(e){return[]}}
async function drawKept(){
  const sel=$("ch-rom-kept"),list=await kept(),last=localStorage.getItem(LAST);
  sel.replaceChildren(new Option(list.length?"Kept in this browser…":"None kept yet",""),...list.map(r=>new Option(r.name,r.hash)));
  sel.disabled=!list.length;
  if(!base&&last&&list.some(r=>r.hash===last)){sel.value=last;useKept(last,true)}}
async function useKept(hash,quiet){if(!hash)return;try{const r=await tx("readonly",o=>o.get(hash));if(!r)return;await setBase(new Uint8Array(await r.bytes.arrayBuffer()),r.name,hash,quiet)}catch(e){say(e.message||String(e),true)}}
async function setBase(u,name,hash,quiet){
  const P=S().plain(u);if(!S().isSm(P))throw Error(name+" isn’t a Super Metroid ROM.");
  base=P.slice();baseName=name;try{localStorage.setItem(LAST,hash||"")}catch(e){}
  $("ch-rom-name").textContent=name+(S().engine(base)?" · a sprite is already in it":"");
  await rebuild()}
async function chooseRom(file){
  try{const buf=await file.arrayBuffer(),u=new Uint8Array(buf);
    const P=S().plain(u);if(!S().isSm(P))return say(file.name+" isn’t a Super Metroid ROM.",true);
    const hash=await sha(buf);
    if(remember())try{if(!(await tx("readonly",o=>o.get(hash))))await tx("readwrite",o=>o.put({hash,name:file.name,game:"sm",revision:"",size:buf.byteLength,bytes:new Blob([buf]),when:Date.now()}))}catch(e){}
    await setBase(u,file.name,hash);drawKept()}catch(e){say(e.message||String(e),true)}}

/* ---------- the sprite ---------- */
async function chooseSprite(file){
  const u=new Uint8Array(await file.arrayBuffer()),n=file.name.replace(/\.(gz)$/i,"");
  if(/\.(sfc|smc)$/i.test(n))return chooseRom(file);
  if(/\.ips$/i.test(n))return setSprite({kind:"ips",name:n.replace(/\.ips$/i,""),bytes:u,file:n});
  return setSprite({kind:"rdc",name:n.replace(/\.rdc$/i,""),bytes:u,file:n})}
async function setSprite(s){sprite=s;$("ch-sprite-name").textContent=s.name+(s.author?" by "+s.author:"")+(s.from?" · "+s.from:"");
  $("ch-save-file").hidden=!s.bytes;await rebuild()}
async function rebuild(){
  if(!base){say("Choose your Super Metroid ROM first: Samus is drawn from it.");return}
  try{say("Drawing Samus…");
    rom=sprite.kind==="rdc"?await withRdc(base,sprite.bytes):sprite.kind==="ips"?withIps(base,sprite.bytes):base;
    if(sprite.kind==="rdc"&&!sprite.from)try{const m=rdcBlocks(await gunzip(sprite.bytes)).meta;   // (an .rdc says its own title and author)
      if(m.title)sprite.name=String(m.title).slice(0,80);if(m.author&&!sprite.author)sprite.author=String(m.author).slice(0,80);$("ch-sprite-name").textContent=sprite.name+(sprite.author?" by "+sprite.author:"")}catch(e){}
    if(sprite.kind==="game"){sprite.name=S().engine(base)?"The sprite in "+baseName:"The game’s own Samus";$("ch-sprite-name").textContent=sprite.name}
    info=S().read(rom);poses=info.poses.map(p=>Object.assign(p,{name:poseName(rom,p.pose)}));
    const sel=$("ch-pose"),was=+sel.value||9;
    sel.replaceChildren(...poses.map(p=>new Option(p.name+" ("+p.frames+(p.frames===1?" frame)":" frames)"),p.pose)));
    sel.value=poses.some(p=>p.pose===was)?was:9;
    $("ch-view").hidden=false;frameAt=0;drawFrame();
    say(sprite.name+": "+poses.length+" poses, "+poses.reduce((n,p)=>n+p.frames,0)+" frames.")}
  catch(e){rom=null;$("ch-view").hidden=true;say(e.message||String(e),true)}}

/* ---------- the library ---------- */
async function library(){
  if(!libList){$("ch-lib-msg").textContent="Loading the list…";
    try{const r=await fetch("./sm-sprite-library.json");libList=await r.json()}catch(e){$("ch-lib-msg").textContent="The list didn’t load.";return}}
  const q=$("ch-lib-q").value.trim().toLowerCase(),from=$("ch-lib-from").value;
  const hits=libList.filter(s=>(!from||s.from===from)&&(!q||(s.name+" "+s.author).toLowerCase().includes(q)));
  $("ch-lib-msg").textContent=hits.length+" of "+libList.length+" sprites. Pictures and files come from each one’s own GitHub.";
  const ul=$("ch-lib-list");
  ul.replaceChildren(...hits.slice(0,120).map(s=>{const b=document.createElement("button");b.type="button";b.className="ch-lib-item";
    let im;
    if(s.crop){// (Map Rando's pictures are whole sheets: the list says where Samus stands in it)
      im=document.createElement("canvas");const [x,y,w,h]=s.crop;im.width=w;im.height=h;const pic=new Image();pic.referrerPolicy="no-referrer";
      pic.onload=()=>{const g=im.getContext("2d");g.imageSmoothingEnabled=false;g.drawImage(pic,x,y,w,h,0,0,w,h)};pic.src=s.preview}
    else{im=document.createElement("img");im.loading="lazy";im.alt="";im.referrerPolicy="no-referrer";if(s.preview)im.src=s.preview}
    const t=document.createElement("span");t.innerHTML="<strong></strong><small></small>";t.firstChild.textContent=s.name;t.lastChild.textContent=(s.author||"unknown")+" · "+s.from;
    b.append(im,t);b.addEventListener("click",()=>pickLib(s));return b}));
  if(hits.length>120){const p=document.createElement("p");p.className="section-note";p.textContent="Showing the first 120: search to narrow it down.";ul.append(p)}}
async function pickLib(s){
  if(!base)return say("Choose your Super Metroid ROM first: Samus is drawn from it.",true);
  say("Downloading "+s.name+"…");
  try{const r=await fetch(s.file);if(!r.ok)throw Error("Couldn’t download "+s.name+" ("+r.status+").");
    const u=new Uint8Array(await r.arrayBuffer()),file=s.file.split("/").pop();
    await setSprite({kind:s.ips?"ips":"rdc",name:s.name,author:s.author,from:s.from,bytes:u,file:decodeURIComponent(file)})}
  catch(e){say(e.message||"Couldn’t download "+s.name+" (no connection).",true)}}

/* ---------- the view ---------- */
let frameAt=0,timer=null,playing=false;
const suit=()=>$("ch-suit").value,zoom=()=>+$("ch-zoom").value;
function rgbaOf(fr,pal,bg){const out=new Uint8ClampedArray(fr.w*fr.h*4);
  for(let i=0;i<fr.px.length;i++){const v=fr.px[i],o=i*4;if(v){const c=pal[v];out[o]=c[0];out[o+1]=c[1];out[o+2]=c[2];out[o+3]=255}else if(bg){out[o]=bg[0];out[o+1]=bg[1];out[o+2]=bg[2];out[o+3]=255}}
  return out}
function pose(){return poses.find(p=>p.pose===+$("ch-pose").value)||poses[0]}
function delays(p){const u16=(b,a)=>rom[(b&0x7F)*0x8000+a-0x8000]|rom[(b&0x7F)*0x8000+a-0x8000+1]<<8,ptr=u16(0x91,0xB010+p.pose*2),o=(0x91&0x7F)*0x8000+ptr-0x8000;
  return Array.from({length:p.frames},(x,i)=>Math.max(1,rom[o+i]))}
function drawFrame(){
  if(!rom||!poses.length)return;const p=pose();if(frameAt>=p.frames)frameAt=0;
  const fr=S().frame(rom,p.pose,frameAt),c=$("ch-canvas"),z=zoom();c.width=fr.w*z;c.height=fr.h*z;
  const g=c.getContext("2d"),img=new ImageData(rgbaOf(fr,info.palettes[suit()]),fr.w,fr.h),t=document.createElement("canvas");
  t.width=fr.w;t.height=fr.h;t.getContext("2d").putImageData(img,0,0);g.imageSmoothingEnabled=false;g.clearRect(0,0,c.width,c.height);g.drawImage(t,0,0,c.width,c.height);
  $("ch-frame").max=p.frames-1;$("ch-frame").value=frameAt;$("ch-frame-n").textContent="Frame "+(frameAt+1)+" of "+p.frames+" · "+delays(p)[frameAt]+" game frames";
  drawPal()}
function drawPal(){const box=$("ch-pal");box.replaceChildren(...info.palettes[suit()].slice(1).map((c,i)=>{const s=document.createElement("span");s.style.background="rgb("+c.join(",")+")";s.title="Colour "+(i+1)+": #"+c.map(v=>v.toString(16).padStart(2,"0")).join("");return s}))}
function play(on){playing=on;$("ch-play").textContent=on?"Pause":"Play";clearTimeout(timer);if(!on)return;
  const step=()=>{if(!playing||!rom)return;const p=pose(),d=delays(p);frameAt=(frameAt+1)%p.frames;drawFrame();timer=setTimeout(step,d[frameAt]*1000/60)};
  timer=setTimeout(step,delays(pose())[frameAt]*1000/60)}

/* ---------- exports ---------- */
function save(blob,name){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
const fileBase=()=>(sprite.kind==="game"&&!S().engine(base)?"Samus":sprite.name.replace(/^The sprite in /,"")).replace(/[^\p{L}\p{N} ._-]+/gu,"").trim()+" - "+$("ch-suit").selectedOptions[0].textContent;
const fileSafe=t=>t.replace(/[^\p{L}\p{N} ._-]+/gu,"").replace(/\s+/g," ").trim();
async function exportSheet(){
  if(!rom)return;say("Making the sheet…");await new Promise(r=>setTimeout(r,30));
  const all=$("ch-sheet-all").checked,cell=S().BOX,COLS=16,pal=info.palettes[suit()],seen=new Map(),rows=[],layout=[];
  // each pose starts a row; with "new frames only", a frame already on the sheet points to where it is
  for(const p of poses){const mine=[];for(let f=0;f<p.frames;f++){const fr=S().frame(rom,p.pose,f),key=fr.px.join("");
      if(!all&&seen.has(key)){layout.push({pose:p.pose,name:p.name,frame:f,same:seen.get(key)});continue}
      mine.push({f,fr,key})}
    for(let k=0;k<mine.length;k+=COLS){const row=rows.length;rows.push(mine.slice(k,k+COLS).map((m,i)=>{const at={x:i*cell.w,y:row*cell.h};
      if(!seen.has(m.key))seen.set(m.key,{x:at.x,y:at.y});layout.push({pose:p.pose,name:p.name,frame:m.f,x:at.x,y:at.y});return Object.assign(m,at)}))}}
  const W=COLS*cell.w,H=Math.max(1,rows.length)*cell.h,c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");
  for(const row of rows)for(const m of row)g.putImageData(new ImageData(rgbaOf(m.fr,pal),cell.w,cell.h),m.x,m.y);
  const name=fileSafe(fileBase()+" sheet");
  c.toBlob(b=>{save(b,name+".png");
    save(new Blob([JSON.stringify({sprite:sprite.name,author:sprite.author||"",suit:suit(),cell:{w:cell.w,h:cell.h,originX:cell.x0,originY:cell.y0},
      note:"Each pose starts a row, 16 frames a row. Samus's position is (originX, originY) in every cell. A frame marked \"same\" is already on the sheet at that place.",
      palette:pal.map(c=>"#"+c.map(v=>v.toString(16).padStart(2,"0")).join("")),frames:layout},null,1)],{type:"application/json"}),name+".json");
    say("Saved "+name+".png ("+W+"×"+H+") and its layout.")},"image/png")}
function exportStrip(){
  if(!rom)return;const p=pose(),cell=S().BOX,c=document.createElement("canvas");c.width=cell.w*p.frames;c.height=cell.h;const g=c.getContext("2d"),pal=info.palettes[suit()];
  for(let f=0;f<p.frames;f++)g.putImageData(new ImageData(rgbaOf(S().frame(rom,p.pose,f),pal),cell.w,cell.h),f*cell.w,0);
  const name=fileSafe(fileBase()+" pose "+p.pose.toString(16).toUpperCase().padStart(2,"0"));c.toBlob(b=>{save(b,name+".png");say("Saved "+name+".png.")},"image/png")}
async function exportAse(){
  if(!rom||!window.ForgeAse)return;say("Making the Aseprite file…");await new Promise(r=>setTimeout(r,30));
  const cell=S().BOX,pal=info.palettes[suit()],frames=[],durations=[],tags=[],only=$("ch-ase-pose").checked?[pose()]:poses;
  for(const p of only){const d=delays(p),from=frames.length;
    for(let f=0;f<p.frames;f++){frames.push(rgbaOf(S().frame(rom,p.pose,f),pal));durations.push(Math.round(d[f]*1000/60))}
    tags.push({name:p.name.slice(0,60),from,to:frames.length-1,dir:0})}
  try{const u=window.ForgeAse.write({w:cell.w,h:cell.h,frames,durations,tags});const name=fileSafe(fileBase()+(only.length===1?" pose "+only[0].pose.toString(16).toUpperCase().padStart(2,"0"):""));
    save(new Blob([u]),name+".aseprite");say("Saved "+name+".aseprite: "+frames.length+" frames, a tag for each pose, the game’s timings.")}
  catch(e){say(e.message||String(e),true)}}

/* ---------- wiring ---------- */
$("ch-rom-file").addEventListener("change",e=>{const f=e.target.files[0];if(f)chooseRom(f);e.target.value=""});
$("ch-rom-kept").addEventListener("change",e=>useKept(e.target.value));
$("ch-sprite-file").addEventListener("change",e=>{const f=e.target.files[0];if(f){if(!base&&!/\.(sfc|smc)$/i.test(f.name))say("Choose your Super Metroid ROM first: Samus is drawn from it.",true);else chooseSprite(f)}e.target.value=""});
$("ch-game").addEventListener("click",()=>setSprite({kind:"game",name:"The game’s own Samus"}));
$("ch-save-file").addEventListener("click",()=>sprite.bytes&&save(new Blob([sprite.bytes]),sprite.file||fileSafe(sprite.name)+(sprite.kind==="ips"?".ips":".rdc")));
$("ch-lib").addEventListener("toggle",()=>{if($("ch-lib").open)library()});
$("ch-lib-q").addEventListener("input",()=>library());$("ch-lib-from").addEventListener("change",()=>library());
$("ch-pose").addEventListener("change",()=>{frameAt=0;drawFrame()});
for(const id of ["ch-suit","ch-zoom"])$(id).addEventListener("change",drawFrame);
$("ch-frame").addEventListener("input",e=>{play(false);frameAt=+e.target.value;drawFrame()});
$("ch-prev").addEventListener("click",()=>{play(false);const p=pose();frameAt=(frameAt+p.frames-1)%p.frames;drawFrame()});
$("ch-next").addEventListener("click",()=>{play(false);const p=pose();frameAt=(frameAt+1)%p.frames;drawFrame()});
$("ch-play").addEventListener("click",()=>play(!playing));
$("ch-export-sheet").addEventListener("click",exportSheet);$("ch-export-strip").addEventListener("click",exportStrip);$("ch-export-ase").addEventListener("click",exportAse);
window.ForgeCharacters=Object.freeze({open:f=>/\.(sfc|smc)$/i.test(f.name)?chooseRom(f):chooseSprite(f),withRdc,withIps});
drawKept();
})();
