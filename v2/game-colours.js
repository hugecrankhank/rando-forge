/* Rando Forge: colours to pick from while drawing. Any colour (the pickers above), or a game's own colours:
   - Super Metroid pickups: the item colours every area palette shares (the ones Rando Hub's Hyper Beam uses), built in.
   - NES: the console's whole palette, built in.
   - Each game's item colours, exactly: learned from your own ROM when you load it in Pull from a ROM, and kept in this
     browser. Nothing from a ROM is shipped with Rando Forge. */
(function gameColours(C){
"use strict";
const $=id=>document.getElementById(id),E=()=>window.ForgeEditor;
const box=$("game-colours");if(!box)return;
const KEY="rando-forge-game-colours";
const GAMES={z1:"Zelda I",z2:"Zelda II",m1:"Metroid",alttp:"A Link to the Past",sm:"Super Metroid"};
const SM_ITEM=[0xf8b000,0xb87000,0x602800,0x88e810,0x48a838,0x285000,0xd83890,0x283888,0xf8f8f8,0x000000];
const NES_ALL=[...new Set(C.valid.map(n=>C.NES[n]))];
let learned={};try{const v=JSON.parse(localStorage.getItem(KEY)||"{}");if(v&&typeof v==="object")learned=v}catch(e){}
const hex=c=>"#"+c.toString(16).padStart(6,"0");
function sets(){
  const out=[{id:"sm-items",name:"Super Metroid pickups: the colours every area keeps (Hyper Beam)",cols:SM_ITEM}];
  for(const [g,n] of Object.entries(GAMES)){const l=learned[g];if(l&&Array.isArray(l.cols)&&l.cols.length)out.push({id:"rom-"+g,name:n+": colours its items use (from your ROM)",cols:l.cols})}
  out.push({id:"nes-all",name:"NES: every console colour",cols:NES_ALL});
  return out}
/* from a loaded ROM: every colour its item sprites use */
function learn(c){if(!c||!GAMES[c.game]||!Array.isArray(c.named))return;const seen=new Set();
  for(const r of c.named)for(const f of r.frames||[])for(const p of f||[])for(const v of (p.pal||[]).slice(1))if(Number.isInteger(v))seen.add(v);
  if(!seen.size)return;learned[c.game]={cols:[...seen].sort((a,b)=>lum(a)-lum(b)),revision:c.revision||"",when:Date.now()};
  try{localStorage.setItem(KEY,JSON.stringify(learned))}catch(e){}draw(true)}
const lum=c=>(c>>16&255)*.3+(c>>8&255)*.59+(c&255)*.11;
function pick(){const t=E()?.meta().target;const all=sets();const want=t==="sm"?"sm-items":learned[t]?"rom-"+t:(["z1","z2","m1"].includes(t)?"nes-all":"sm-items");return all.some(x=>x.id===want)?want:all[0].id}
let chosen=null;
function draw(keep){const all=sets(),sel=$("gc-set"),cur=keep&&chosen?chosen:pick();chosen=all.some(x=>x.id===cur)?cur:all[0].id;
  sel.replaceChildren(...all.map(x=>{const o=document.createElement("option");o.value=x.id;o.textContent=x.name;o.selected=x.id===chosen;return o}));
  const set=all.find(x=>x.id===chosen),grid=$("gc-grid");
  grid.replaceChildren(...set.cols.map(c=>{const b=document.createElement("button");b.type="button";b.className="gc-sw";b.style.background=hex(c);b.title=hex(c).toUpperCase();b.setAttribute("aria-label","Use "+b.title);b.addEventListener("click",()=>use(c));return b}));
  const missing=Object.keys(GAMES).filter(g=>!learned[g]).map(g=>GAMES[g]);
  $("gc-note").textContent=missing.length?"Load a ROM in Pull from a ROM once and its game’s exact item colours appear here (kept in this browser): "+missing.join(", ")+".":"Each game’s item colours came from your own ROMs and are kept in this browser."}
function use(c){try{E().setInk(c);const i=E().ink();$("gc-msg").textContent="Palette "+i.bank+" colour "+i.ink.toString(16).toUpperCase()+" is now "+hex(i.colour).toUpperCase()+(i.colour!==c?" (the nearest the console can show)":"")+"."}catch(e){$("gc-msg").textContent=e.message}}
$("gc-set").addEventListener("change",()=>{chosen=$("gc-set").value;draw(true)});
$("gc-forget").addEventListener("click",()=>{learned={};try{localStorage.removeItem(KEY)}catch(e){}draw(false);$("gc-msg").textContent="Forgot the colours learned from ROMs."});
document.addEventListener("change",e=>{if(e.target&&(e.target.id==="target"))draw(false)});
draw(false);
window.ForgeGameColours=Object.freeze({learn,sets});
})(ForgeCore);
