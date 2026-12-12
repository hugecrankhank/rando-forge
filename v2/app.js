(function boot(C,X,S){
"use strict";
const $=id=>document.getElementById(id), games={z1:["Zelda I",true],z2:["Zelda II",true],m1:["Metroid",true],alttp:["A Link to the Past",false],sm:["Super Metroid",false]}, cv=$("source"),ed=$("editor"),pre=$("preview"),src=document.createElement("canvas"),KEY="sprite-forge-v2-project",LIB="sprite-forge-v2-library";
let s,ink=1,bank=0,tool="pencil",undo=[],redo=[],rom,key=null,sourceName="Demo",drag=false,last=-1,lib=[],sourceReady=false,sourceCapture=null,outputCapture=null,selection=null,clip=null,gesture=null,rotationRun=null,mirror=0,brush=1,strokeBase=null,trail=[],lastPt=null;
const hex=c=>"#"+c.toString(16).padStart(6,"0"),clone=o=>JSON.parse(JSON.stringify(o)),ctx=c=>c.getContext("2d",{willReadFrequently:true});
function status(m,b=false){$("status").textContent=m;$("status").classList.toggle("error",b)}
const guard=f=>async e=>{try{await f(e)}catch(err){status(err.message||String(err),true)}},on=(id,ev,f)=>$(id).addEventListener(ev,guard(f));
function integer(id,min,max){const n=Number($(id).value);if(!Number.isInteger(n)||n<min||n>max)throw Error("Invalid "+id+" ("+min+"–"+max+")");return n}
function offset(id){const v=$(id).value.trim().replace(/^0x|^\$/i,"");if(!/^[0-9a-f]+$/i.test(v))throw Error("Enter a hexadecimal offset");const n=parseInt(v,16);if(!Number.isSafeInteger(n))throw Error("Offset too large");return n}
function save(name,data,type="application/octet-stream"){const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000)}
const name=()=>($("item").value.trim()||"sprite").replace(/[^a-zA-Z0-9_-]+/g,"-"),frame=()=>$("frame").value.split("x").map(Number);
const timeline = window.createForgeFrames?.({
 $, on, current: () => s, spriteCanvas, frame, draw, save, name,
 preview: (p, canvas) => window.ForgeScenePreview?.setNative(canvas, nativePreview(canvas, p, false)),
 convert: (colors, w, h) => C.convert(colors, w, h, games[$("target").value][1], $("multi").checked),
 history: () => ({undo, redo}),
 select: selectFrame,
 importStrip(p, filename) {
  sourceReady=false; sourceCapture=null; ctx(cv).clearRect(0,0,cv.width,cv.height);
  $("source-info").textContent=filename+" · opened as animation frames";
  $("capture-info").textContent="No fingerprint-bound capture imported.";
  const id=filename.replace(/\.png$/i,"").replace(/-8x$/i,"").toLowerCase().replace(/[^a-z0-9-]+/g,"-");
  if(X.validId(id)) $("item").value=id;
  $("source-game").value=$("target").value;
  selectFrame(p); syncCatalog(); renderCross();
 }
});
function selectFrame(p, history) {
 s=p; undo=history?.undo || []; redo=history?.redo || [];
 selection=null; gesture=null; drag=false; rotationRun=null; outputCapture=null;
 bank=Math.min(bank,s.palettes.length-1); ink=Math.min(ink,s.palettes[bank].length-1);
 refresh();
}
function sourceDraw(){if(!sourceReady)return;cv.width=src.width;cv.height=src.height;const g=ctx(cv);g.drawImage(src,0,0);g.strokeStyle="#ffca70";g.lineWidth=Math.max(.6,src.width/320);g.strokeRect(...["cx","cy","cw","ch"].map(id=>Number($(id).value)));$("source-info").textContent=sourceName+" · "+src.width+" × "+src.height}
function setSource(img,w,h,label){if(w<1||h<1||w>2048||h>2048)throw Error("Source must be 1–2048 pixels on each axis");src.width=w;src.height=h;ctx(src).drawImage(img,0,0);key=null;delete cv.dataset.pick;$("alpha").value=128;$("fit").value="fit";sourceName=label;sourceReady=true;sourceCapture=null;$("capture-info").textContent="No fingerprint-bound capture imported.";for(const [id,v] of [["cx",0],["cy",0],["cw",w],["ch",h]])$(id).value=v;sourceDraw()}
function checkpoint(){rotationRun=null;if(s){undo.push(clone(s));if(undo.length>40)undo.shift();redo=[]}}
function trimSource(){if(!sourceReady)throw Error("Import artwork first");const rgba=ctx(src).getImageData(0,0,src.width,src.height).data,alpha=integer("alpha",1,255);let l=src.width,r=-1,t=src.height,b=-1;for(let y=0;y<src.height;y++)for(let x=0;x<src.width;x++){const i=(y*src.width+x)*4;if(rgba[i+3]<alpha)continue;const c=rgba[i]<<16|rgba[i+1]<<8|rgba[i+2];if(key!==null&&c===key)continue;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}if(r<l)throw Error("No visible pixels at the selected alpha cutoff");for(const [id,v] of [["cx",l],["cy",t],["cw",r-l+1],["ch",b-t+1]])$(id).value=v;$("fit").value="fit";sourceDraw();return {x:l,y:t,w:r-l+1,h:b-t+1}}
function sourceColors(){if(!sourceReady)throw Error("Import original artwork or load the demo before converting");const x=integer("cx",0,src.width-1),y=integer("cy",0,src.height-1),cw=integer("cw",1,src.width-x),ch=integer("ch",1,src.height-y),alpha=integer("alpha",1,255),[w,h]=frame(),c=document.createElement("canvas");c.width=w;c.height=h;const g=ctx(c);g.imageSmoothingEnabled=false;if($("fit").value==="native"&&(cw>w||ch>h))throw Error("Native / center does not rescale: the crop is "+cw+"×"+ch+" but the destination is "+w+"×"+h+". Choose Fit (nearest) or reduce the crop.");const z=$("fit").value==="fit"?Math.min(w/cw,h/ch):1,dw=Math.max(1,Math.round(cw*z)),dh=Math.max(1,Math.round(ch*z));g.drawImage(src,x,y,cw,ch,Math.floor((w-dw)/2),Math.floor((h-dh)/2),dw,dh);const rgba=g.getImageData(0,0,w,h).data,colors=[];for(let i=0;i<rgba.length;i+=4){const c=rgba[i]<<16|rgba[i+1]<<8|rgba[i+2];colors.push(rgba[i+3]<alpha||(key!==null&&c===key)?null:c)}if(!colors.some(v=>v!==null))throw Error("Conversion has no visible pixels. Check the crop and alpha cutoff.");return {w,h,colors}}
function captureFor(sourceGame,item){return sourceCapture&&sourceCapture.sourceGame===sourceGame&&sourceCapture.item===item?clone(sourceCapture):null}
function convert(){$("confirm").checked=false;const {w,h,colors}=sourceColors(),next=C.convert(colors,w,h,games[$("target").value][1],$("multi").checked);checkpoint();timeline?.reset();s=next;selection=null;outputCapture=captureFor($("source-game").value,$("item").value);bank=0;ink=1;refresh();status("Converted "+w+"×"+h+" · "+new Set(colors.filter(v=>v!==null)).size+" sampled source colors · "+new Set(next.pixels.flatMap((v,i)=>v?[next.palettes[next.banks[Math.floor(Math.floor(i/w)/8)*(w/8)+Math.floor((i%w)/8)]][v]]:[])).size+" destination colors. Review pixels and palettes before exporting.")}
const tile=i=>Math.floor(i/s.w/8)*(s.w/8)+Math.floor(i%s.w/8);
function spriteCanvas(p=s){const c=document.createElement("canvas");c.width=p.w;c.height=p.h;const g=ctx(c),im=g.createImageData(p.w,p.h);p.pixels.forEach((v,i)=>{if(v){const t=Math.floor(Math.floor(i/p.w)/8)*(p.w/8)+Math.floor((i%p.w)/8);im.data.set([...C.rgb(p.palettes[p.banks[t]][v]),255],i*4)}});g.putImageData(im,0,0);return c}
function nativePreview(currentCanvas, sprite=s, useSaved=!timeline?.animated()){
 const converted=new Map();
 return game=>{
  const nes=X.profiles[game].nes;
  if(useSaved&&game!==$("target").value){
   const saved=lib.find(p=>p.sourceGame===$("source-game").value&&p.item===$("item").value&&p.display===$("display").value&&p.targetGame===game&&X.project(p));
   if(saved)return {canvas:spriteCanvas(saved.sprite),label:"Saved "+games[game][0]+" variant"};
  }
  if(sprite.nes===nes)return {canvas:currentCanvas,label:"Current artwork"};
  const multi=nes&&$("multi").checked;
  if(!converted.has(multi)){
   const colors=sprite.pixels.map((index,i)=>index?sprite.palettes[sprite.banks[Math.floor(i/sprite.w/8)*(sprite.w/8)+Math.floor(i%sprite.w/8)]][index]:null);
   converted.set(multi,spriteCanvas(C.convert(colors,sprite.w,sprite.h,nes,multi)));
  }
  return {canvas:converted.get(multi),label:(nes?"NES":"SNES")+" palette preview"};
 };
}
function draw(){if(!s)return;const c=spriteCanvas(),z=Math.floor(320/Math.max(s.w,s.h));ed.width=s.w*z;ed.height=s.h*z;const g=ctx(ed);g.imageSmoothingEnabled=false;
const ghost=timeline?.onion();if(ghost){g.save();g.globalAlpha=.33;g.drawImage(ghost,0,0,ed.width,ed.height);g.restore()}
g.drawImage(c,0,0,ed.width,ed.height);if($("grid").checked){g.strokeStyle="#ffffff30";for(let x=0;x<s.w;x++)for(let y=0;y<s.h;y++)g.strokeRect(x*z+.5,y*z+.5,z,z);g.strokeStyle="#ffca7099";for(let x=0;x<s.w;x+=8)for(let y=0;y<s.h;y+=8)g.strokeRect(x*z+.5,y*z+.5,8*z-1,8*z-1)}if(S.validRect(s,selection)){const q=selection;g.save();g.strokeStyle="#000";g.lineWidth=3;g.strokeRect(q.x*z+.5,q.y*z+.5,q.w*z-1,q.h*z-1);g.strokeStyle="#fff";g.setLineDash([5,4]);g.lineWidth=1.5;g.strokeRect(q.x*z+.5,q.y*z+.5,q.w*z-1,q.h*z-1);g.restore()}if(mirror){g.save();g.strokeStyle="#ffcf5a";g.setLineDash([6,4]);g.lineWidth=2;g.beginPath();if(mirror&1){g.moveTo(ed.width/2,0);g.lineTo(ed.width/2,ed.height)}if(mirror&2){g.moveTo(0,ed.height/2);g.lineTo(ed.width,ed.height/2)}g.stroke();g.restore()}if(window.ForgeScenePreview)window.ForgeScenePreview.setNative(c,nativePreview(c));else{const p=ctx(pre);p.fillStyle=$("bg").value;p.fillRect(0,0,pre.width,pre.height);p.fillStyle="#0003";for(let x=0;x<pre.width;x+=32)for(let y=0;y<pre.height;y+=32)if((x+y)%64===0)p.fillRect(x,y,32,32);p.imageSmoothingEnabled=false;const scale=+$("preview-scale").value;p.drawImage(c,Math.floor((pre.width-s.w*scale)/2),Math.floor((pre.height-s.h*scale)/2),s.w*scale,s.h*scale);}$("target-info").textContent=(s.nes?"NES 2bpp":"SNES 4bpp")+" · "+s.w+" × "+s.h+" · "+s.banks.length+" tiles"}
function button(label,fn){const b=document.createElement("button");b.textContent=label;b.onclick=guard(fn);return b}
// NES projects store the displayed RGB color. White has two hardware codes.
const nesColors=new Map();
for(const code of C.valid){
 const color=C.NES[code];
 const label="$"+code.toString(16).toUpperCase().padStart(2,"0");
 nesColors.set(color,nesColors.has(color)?nesColors.get(color)+" / "+label:label);
}
function nesColorLabel(color){
 const label=document.createElement("span");
 label.className="nes-color-label";
 const chip=document.createElement("span");
 chip.className="nes-color-chip";
 chip.style.backgroundColor=hex(color);
 chip.setAttribute("aria-hidden","true");
 label.append(chip,nesColors.get(color)+" · "+hex(color).toUpperCase());
 return label;
}
function nesColorPicker(current){
 const picker=document.createElement("details");
 picker.className="nes-color-picker";
 const summary=document.createElement("summary");
 summary.append(nesColorLabel(current));
 summary.setAttribute("aria-label","NES palette color "+nesColors.get(current)+" · "+hex(current));
 const list=document.createElement("div");
 list.className="nes-color-list";
 list.setAttribute("role","group");
 list.setAttribute("aria-label","NES palette colors");
 picker.append(summary,list);
 picker.addEventListener("toggle",()=>{
  if(!picker.open||list.children.length)return;
  for(const color of nesColors.keys()){
   const option=button("",()=>{
    if(color!==current){
     checkpoint();
     s.palettes[bank][ink]=color;
     refresh();
    }else picker.open=false;
    $("color-edit").querySelector("summary").focus({preventScroll:true});
   });
   option.type="button";
   option.append(nesColorLabel(color));
   option.setAttribute("aria-pressed",String(color===current));
   list.append(option);
  }
  const selected=list.querySelector('[aria-pressed="true"]');
  list.scrollTop=selected.offsetTop-(list.clientHeight-selected.offsetHeight)/2;
 });
 picker.addEventListener("keydown",event=>{
  if(event.key==="Escape"&&picker.open){
   picker.open=false;
   summary.focus();
   event.preventDefault();
  }
 });
 return picker;
}
const rampIds=["shade-shadow","shade-base","shade-light"];
let rampKey="", shadeStroke=new Set();
function shadingPalette() {
 const colors=s.palettes[bank], key=bank+":"+colors.join(",");
 if(key===rampKey)return;
 rampKey=key;
 const slots=colors.map((color,i)=>({color,i})).slice(1);
 const lightness=color=>{const [r,g,b]=C.rgb(color);return 0.2126*r+0.7152*g+0.0722*b};
 const unique=slots.filter(({color},i)=>slots.findIndex(x=>x.color===color)===i)
   .sort((a,b)=>lightness(a.color)-lightness(b.color));
 const defaults=[unique[0],unique[Math.floor(unique.length/2)],unique.at(-1)];
 rampIds.forEach((id,i)=>{
  const picker=$(id);picker.replaceChildren();
  for(const {color,i:slot} of slots){
   const option=document.createElement("option");option.value=String(slot);
   option.textContent=slot.toString(16).toUpperCase()+" · "+(s.nes?nesColors.get(color)+" · "+hex(color):hex(color));
   picker.append(option);
  }
  picker.value=String(defaults[i].i);
  const swatch=$(id+"-chip");
  const tint=()=>{swatch.style.backgroundColor=hex(colors[Number(picker.value)])};
  picker.onchange=tint;tint();
 });
}
function shadePixel(i) {
 if(shadeStroke.has(i)||s.banks[tile(i)]!==bank||!s.pixels[i])return;
 shadeStroke.add(i);
 const ramp=[...new Set(rampIds.map(id=>Number($(id).value)))];
 const at=ramp.indexOf(s.pixels[i]);
 if(at>=0)s.pixels[i]=ramp[Math.max(0,Math.min(at+(tool==="lighten"?1:-1),ramp.length-1))];
}
function palette(){shadingPalette();const wrap=$("palette");wrap.replaceChildren();s.palettes.forEach((p,k)=>{const row=document.createElement("div");row.className="palrow";const b=button("P"+k,()=>{bank=k;palette()});b.className=bank===k?"selected":"";row.append(b);p.forEach((c,i)=>{const q=button(i.toString(16).toUpperCase(),()=>{bank=k;ink=i;palette()});q.className="swatch "+(bank===k&&ink===i?"selected":"");q.title=i===0?"Transparent":"Palette "+k+" index "+i+" "+hex(c);q.setAttribute("aria-label",q.title);q.style.background=i===0?"repeating-conic-gradient(#313844 0 25%,#535d6a 0 50%) 0/12px 12px":hex(c);row.append(q)});wrap.append(row)});try{window.dispatchEvent(new CustomEvent("forge-ink"))}catch(e){}const box=$("color-edit");box.replaceChildren();if(ink===0){box.textContent="Index 0 is transparent.";return}const c=s.palettes[bank][ink];if(s.nes){box.append(nesColorPicker(c))}else{const input=document.createElement("input");input.type="color";input.setAttribute("aria-label","RGB555 color");input.value=hex(c);input.onchange=()=>{checkpoint();s.palettes[bank][ink]=C.fromWord(C.word(parseInt(input.value.slice(1),16)));refresh()};box.append(input)}}
const snapshot=()=>({schema:2,item:$("item").value,sourceGame:$("source-game").value,targetGame:$("target").value,display:$("display").value,sprite:clone(s),...timeline?.snapshot(),review:"draft",...(outputCapture&&outputCapture.sourceGame===$("source-game").value&&outputCapture.item===$("item").value?{capture:clone(outputCapture)}:{})});
const matches=()=>games[$("target").value][1]===s.nes;
function autosave(){if(!matches())return;try{localStorage.setItem(KEY,JSON.stringify(snapshot()));$("saved").textContent="Destination sprite saved locally. Source image is not autosaved."}catch(e){$("saved").textContent="Local save unavailable; export JSON."}}
function validate(){const ok=C.check(s),rt=ok&&C.decode(C.encode(s),s.w,s.h,s.nes).every((v,i)=>v===s.pixels[i]);let scan=0;for(let y=0;y<s.h;y+=8){let n=0;for(let x=0;x<s.w;x+=8){let used=false;for(let j=0;j<8;j++)if(s.pixels.slice((y+j)*s.w+x,(y+j)*s.w+x+8).some(Boolean))used=true;if(used)n++}scan=Math.max(scan,n)}$("validation").replaceChildren();for(const [type,msg] of [[ok?"pass":"fail","Palette and index bounds"],[matches()?"pass":"fail","Destination console matches tile format"],[rt?"pass":"fail","Tile encoding round trip"],["pass",C.encode(s).length+" tile bytes · "+C.paletteBytes(s).length+" palette bytes"],["warn",s.nes?"Up to "+scan+" of 8 hardware sprites per scanline for item alone (8×8 layout); room budget unknown.":"SNES OBJ palette slot and VRAM layout unverified."],["warn","Game-specific placement and pickup behavior unverified."]]){const li=document.createElement("li");li.className=type;li.textContent=(type==="pass"?"✓ ":type==="fail"?"✕ ":"! ")+msg;$("validation").append(li)}$("sprite-exports").disabled=!ok||!rt||!matches()}
function refresh(){$("confirm").checked=false;if(!S.validRect(s,selection))selection=null;draw();timeline?.render();selectionUI();palette();validate();autosave();$("undo").disabled=!undo.length;$("redo").disabled=!redo.length;$("multi").disabled=!games[$("target").value][1]}
function valid(o){return o&&o.schema===2&&C.check(o.sprite)&&(timeline?.valid(o.animation,o.sprite)??true)&&Object.hasOwn(games,o.sourceGame)&&Object.hasOwn(games,o.targetGame)&&games[o.targetGame][1]===o.sprite.nes&&typeof o.item==="string"&&o.item.length<=100&&["pickup","ground","inventory","tracker"].includes(o.display)}
function load(o,keepSource=false){rotationRun=null;if(!valid(o))throw Error("Invalid or incompatible item project");if(!keepSource){sourceReady=false;sourceCapture=null;ctx(cv).clearRect(0,0,cv.width,cv.height);$("source-info").textContent="Original artwork not restored. Import the source to reconvert.";$("capture-info").textContent="Capture not reverified in this session.";}outputCapture=X.captureMetadata(o)?clone(o.capture):null;timeline?.restore(o.animation && clone(o.animation));s=clone(o.sprite);selection=null;$("item").value=o.item;$("target").value=o.targetGame;$("source-game").value=o.sourceGame;$("display").value=o.display;$("frame").value=s.w+"x"+s.h;$("multi").checked=s.palettes.length>1;bank=0;ink=1;undo=[];redo=[];refresh();syncCatalog();renderCross();status(keepSource?"Variant opened. Save any edits as a new draft.":"Destination restored. Reimport original artwork to reconvert.")}
function point(e){const r=ed.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*s.w/r.width),y=Math.floor((e.clientY-r.top)*s.h/r.height);return x>=0&&y>=0&&x<s.w&&y<s.h?y*s.w+x:-1}
const mi=i=>{const x=i%s.w;return i-x+(s.w-1-x)};
/* symmetry (Mirror button): 1 left↔right, 2 top↕bottom, 3 both; the pixels a stroke also lands on */
const mv=i=>{const x=i%s.w,y=(i-x)/s.w;return (s.h-1-y)*s.w+x};
function mirrorsOf(i){return mirror===1?[mi(i)]:mirror===2?[mv(i)]:mirror===3?[mi(i),mv(i),mi(mv(i))]:[]}
/* brush size (square, from the top-left like Aseprite's) and dither (checkerboard: only every other pixel) */
function stamp(i){if(brush<=1&&!$("brush-dither")?.checked)return [i];const x0=i%s.w,y0=(i-x0)/s.w,out=[],o=Math.floor((brush-1)/2),dz=$("brush-dither")?.checked&&(tool==="pencil"||["line","rect","ellipse","frect","fellipse"].includes(tool));for(let y=y0-o;y<y0-o+brush;y++)for(let x=x0-o;x<x0-o+brush;x++){if(x<0||y<0||x>=s.w||y>=s.h)continue;if(dz&&(x+y)%2)continue;out.push(y*s.w+x)}return out}
function put(i,v){for(const j of stamp(i)){s.pixels[j]=v;for(const k of mirrorsOf(j))s.pixels[k]=v}}
function fillAt(i,v){const old=s.pixels[i],b=s.banks[tile(i)];if(old===v)return;const q=[i],seen=new Set([i]);while(q.length){const n=q.pop();if(s.pixels[n]!==old||s.banks[tile(n)]!==b)continue;s.pixels[n]=v;const x=n%s.w,y=Math.floor(n/s.w);for(const j of [x>0?n-1:-1,x<s.w-1?n+1:-1,y>0?n-s.w:-1,y<s.h-1?n+s.w:-1])if(j>=0&&!seen.has(j)){seen.add(j);q.push(j)}}}
function paint(i){if(i<0||i===last)return;last=i;const t=tile(i),b=s.banks[t];if(tool==="lighten"||tool==="darken"){shadePixel(i);for(const k of mirrorsOf(i))shadePixel(k);draw();return}if(tool==="pick"){bank=b;ink=s.pixels[i];palette();return}if(tool==="bank"){s.banks[t]=bank;for(const k of mirrorsOf(i))s.banks[tile(k)]=bank;draw();return}const v=tool==="eraser"?0:ink;if(tool==="fill"){fillAt(i,v);for(const k of mirrorsOf(i))fillAt(k,v)}else if(tool==="replace"){replaceAt(i,ink)}else{put(i,v);if(tool==="pencil"&&brush===1&&$("brush-perfect")?.checked&&strokeBase)perfect(i)}bank=b;draw();palette()}
/* pixel-perfect pencil: an L-shaped corner in a stroke loses its middle pixel, so diagonal lines stay one pixel wide */
function perfect(i){trail.push(i);if(trail.length<3)return;const [a,b,c]=trail.slice(-3),X=n=>n%s.w,Y=n=>(n-n%s.w)/s.w;if(Math.abs(X(a)-X(c))===1&&Math.abs(Y(a)-Y(c))===1&&(X(b)===X(a)||X(b)===X(c))&&(Y(b)===Y(a)||Y(b)===Y(c))){s.pixels[b]=strokeBase[b];for(const k of mirrorsOf(b))s.pixels[k]=strokeBase[k];trail.splice(trail.length-2,1)}}
/* Replace: every pixel of that colour in tiles with the same tile palette becomes the drawing colour */
function replaceAt(i,v){const old=s.pixels[i],b=s.banks[tile(i)];if(old===v)return;for(let n=0;n<s.pixels.length;n++)if(s.pixels[n]===old&&s.banks[tile(n)]===b)s.pixels[n]=v}
/* Outline: an outline in the drawing colour around everything drawn (inside the selection if there is one) */
function outline(){const r=S.validRect(s,selection)?selection:{x:0,y:0,w:s.w,h:s.h},add=[];for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++){const n=y*s.w+x;if(s.pixels[n])continue;if((x>0&&s.pixels[n-1])||(x<s.w-1&&s.pixels[n+1])||(y>0&&s.pixels[n-s.w])||(y<s.h-1&&s.pixels[n+s.w]))add.push(n)}if(!add.length){status("Nothing to outline: draw something first.");return}checkpoint();for(const n of add)s.pixels[n]=ink;refresh();status("Outlined with "+add.length+" pixels.")}
/* line and rectangle: drawn from where you press to where you let go, previewed while you drag */
function ellipseCells(a,b,fill){const x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),y0=Math.min(a.y,b.y),y1=Math.max(a.y,b.y),cx=(x0+x1)/2,cy=(y0+y1)/2,rx=(x1-x0)/2+.5,ry=(y1-y0)/2+.5,inE=(x,y)=>((x-cx)/rx)**2+((y-cy)/ry)**2<=1,out=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(!inE(x,y))continue;if(fill||!inE(x-1,y)||!inE(x+1,y)||!inE(x,y-1)||!inE(x,y+1))out.push(y*s.w+x)}return out}
function cellsOf(kind,a,b){const out=[];if(kind==="ellipse"||kind==="fellipse")return ellipseCells(a,b,kind==="fellipse");if(kind==="frect"){for(let y=Math.min(a.y,b.y);y<=Math.max(a.y,b.y);y++)for(let x=Math.min(a.x,b.x);x<=Math.max(a.x,b.x);x++)out.push(y*s.w+x);return out}if(kind==="line"){let x=a.x,y=a.y;const dx=Math.abs(b.x-a.x),dy=-Math.abs(b.y-a.y),sx=a.x<b.x?1:-1,sy=a.y<b.y?1:-1;let e=dx+dy;for(;;){out.push(y*s.w+x);if(x===b.x&&y===b.y)break;const e2=2*e;if(e2>=dy){e+=dy;x+=sx}if(e2<=dx){e+=dx;y+=sy}}}else{const x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),y0=Math.min(a.y,b.y),y1=Math.max(a.y,b.y);for(let x=x0;x<=x1;x++){out.push(y0*s.w+x,y1*s.w+x)}for(let y=y0;y<=y1;y++){out.push(y*s.w+x0,y*s.w+x1)}}return out}
function shape(g){for(let k=0;k<g.base.length;k++)s.pixels[k]=g.base[k];for(const i of cellsOf(g.kind,g.start,g.end))put(i,ink);draw()}
function setMirror(on){mirror=on===true?1:on===false?0:(+on||0)&3;const b=$("mirror");if(b){b.setAttribute("aria-pressed",String(!!mirror));b.classList.toggle("selected",!!mirror);const l=b.querySelector("span");if(l)l.textContent=["Mirror","Mirror ↔","Mirror ↕","Mirror ✛"][mirror];b.title=["Mirror: off","Mirror left ↔ right","Mirror top ↕ bottom","Mirror both ways"][mirror]+" (tap to change)"}if(s)draw()}

function selectionUI(){const has=S.validRect(s,selection),ready=!!s;for(const id of ["select-copy","select-cut","select-delete","select-clear"])$(id).disabled=!has;$("select-all").disabled=!ready;$("select-paste").disabled=!S.validClip(clip);$("selection-status").textContent=(has?"Selected "+selection.w+" × "+selection.h+" at "+selection.x+", "+selection.y+". ":"No selection. ")+(clip?"Clipboard: "+clip.w+" × "+clip.h+". ":"Clipboard empty. ")+"Paste uses existing destination palettes."}
function setTool(t){tool=t;for(const q of $("shade-tools").querySelectorAll("button"))q.setAttribute("aria-pressed",String(q.dataset.tool===t));for(const q of $("tools").querySelectorAll("button[data-tool]"))q.classList.toggle("selected",q.dataset.tool===t)}
function setSelection(q){rotationRun=null;selection=q;draw();selectionUI()}
function clipboardCanvas(c){const cv=document.createElement("canvas");cv.width=c.w;cv.height=c.h;const g=ctx(cv),im=g.createImageData(c.w,c.h);im.data.set(c.rgba);g.putImageData(im,0,0);return cv}
function copySelection(cut=false){if(!S.validRect(s,selection))throw Error("Select an area first");clip=S.read(s,selection);if(cut){checkpoint();s=S.erase(s,selection);refresh()}selectionUI();status((cut?"Cut ":"Copied ")+clip.w+" × "+clip.h+" pixels to the internal clipboard.");if(typeof ClipboardItem!=="undefined"&&navigator.clipboard?.write){try{const png=new Promise((resolve,reject)=>clipboardCanvas(clip).toBlob(b=>b?resolve(b):reject(Error("PNG encoding failed")),"image/png"));navigator.clipboard.write([new ClipboardItem({"image/png":png})]).catch(()=>{})}catch(e){}}}
function pasteSelection(c=clip){if(!S.validClip(c))throw Error("No image in the internal clipboard");const x=selection?.x??Math.max(0,Math.floor((s.w-c.w)/2)),y=selection?.y??Math.max(0,Math.floor((s.h-c.h)/2));const p=S.paste(s,c,x,y,{transparent:$("paste-transparent").checked});if(!p.written)throw Error("No pixels pasted");checkpoint();s=p.sprite;selection={x,y,w:Math.min(c.w,s.w-x),h:Math.min(c.h,s.h-y)};setTool("move");refresh();status("Pasted "+p.written+" pixels. "+p.remapped+" colors matched to the destination palette; "+p.clipped+" pixels outside canvas.");}
async function externalClip(f){if(!f||f.size>16*1024*1024)throw Error("Clipboard image exceeds size limit");const u=URL.createObjectURL(f);try{const im=new Image();im.src=u;await im.decode();if(im.naturalWidth>64||im.naturalHeight>64||!im.naturalWidth||!im.naturalHeight)throw Error("Editor paste supports 1–64 pixel images. Use Source import for larger artwork.");const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;const g=ctx(c);g.drawImage(im,0,0);clip={w:c.width,h:c.height,rgba:g.getImageData(0,0,c.width,c.height).data};pasteSelection(clip)}finally{URL.revokeObjectURL(u)}}
function moveSelection(x,y){if(!S.validRect(s,selection))return;const p=S.move(s,selection,x,y);if(p.rect.x===selection.x&&p.rect.y===selection.y)return;checkpoint();s=p.sprite;selection=p.rect;refresh();status("Moved selection. "+p.remapped+" colors remapped to destination palettes.");}
const inside=(r,x,y)=>r&&x>=r.x&&y>=r.y&&x<r.x+r.w&&y<r.y+r.h;
function pointerXY(e){const b=ed.getBoundingClientRect();return {x:Math.max(0,Math.min(s.w-1,Math.floor((e.clientX-b.left)*s.w/b.width))),y:Math.max(0,Math.min(s.h-1,Math.floor((e.clientY-b.top)*s.h/b.height)))}}
ed.addEventListener("pointerdown",e=>{if(!s||e.button!==0)return;e.preventDefault();ed.focus();const p=pointerXY(e);ed.setPointerCapture(e.pointerId);if(tool==="select"){gesture={kind:"select",start:p};setSelection(S.rect(s,p.x,p.y,p.x,p.y));return}if(tool==="move"){if(inside(selection,p.x,p.y))gesture={kind:"move",start:p,origin:{...selection},end:p};return}if(["line","rect","ellipse","frect","fellipse"].includes(tool)){checkpoint();gesture={kind:tool,start:p,end:p,base:s.pixels.slice()};shape(gesture);return}if(tool!=="pick")checkpoint();shadeStroke.clear();drag=true;last=-1;strokeBase=s.pixels.slice();trail=[];lastPt=p;paint(point(e))});
ed.addEventListener("pointermove",e=>{if(gesture){const p=pointerXY(e);if(gesture.kind==="select")setSelection(S.rect(s,gesture.start.x,gesture.start.y,p.x,p.y));else{gesture.end=p;if(["line","rect","ellipse","frect","fellipse"].includes(gesture.kind))shape(gesture)}return}if(drag&&["pencil","eraser","bank","darken","lighten"].includes(tool)){const p=pointerXY(e);/* fast strokes: every pixel between the last point and this one, no gaps */for(const n of (lastPt?cellsOf("line",lastPt,p):[p.y*s.w+p.x]))paint(n);lastPt=p}});
for(const ev of ["pointerup","pointercancel","lostpointercapture"])ed.addEventListener(ev,()=>{if(gesture){const q=gesture;gesture=null;if(["line","rect","ellipse","frect","fellipse"].includes(q.kind)){refresh();return}if(q.kind==="move"&&ev==="pointerup")moveSelection(q.origin.x+q.end.x-q.start.x,q.origin.y+q.end.y-q.start.y);return}if(drag){drag=false;last=-1;strokeBase=null;trail=[];lastPt=null;refresh()}});
on("shade-tools","click",e=>{const b=e.target.closest("[data-tool]");if(b)setTool(b.dataset.tool)});on("tools","click",e=>{const b=e.target.closest("[data-tool]");if(b)setTool(b.dataset.tool)});on("mirror","click",()=>setMirror((mirror+1)%4));on("outline","click",()=>{if(s)outline()});on("brush-size","change",e=>{brush=Math.max(1,Math.min(8,+e.target.value||1))});
/* Aseprite-style tool keys (not while typing in a field): B pencil, E eraser, G fill, I pick, M select, V move, L line, U box, Shift+U filled box, O ellipse, Shift+O filled ellipse, R replace, [ ] brush size */
document.addEventListener("keydown",e=>{if(!s||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;if(t&&(t.isContentEditable||/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)))return;const w=document.getElementById("workspace-editor");if(w&&w.hidden)return;const k=e.key,map={b:"pencil",e:"eraser",g:"fill",i:"pick",m:"select",v:"move",l:"line",u:"rect",U:"frect",o:"ellipse",O:"fellipse",r:"replace"};if(map[k]){setTool(map[k]);e.preventDefault();return}if(k==="["||k==="]"){const sel=$("brush-size"),opts=[...sel.options].map(o=>+o.value),i=Math.max(0,Math.min(opts.length-1,opts.indexOf(brush)+(k==="]"?1:-1)));brush=opts[i]||1;sel.value=String(brush);status("Brush "+brush+" px");e.preventDefault()}});
on("select-all","click",()=>{setTool("select");setSelection({x:0,y:0,w:s.w,h:s.h});ed.focus()});on("select-clear","click",()=>setSelection(null));on("select-copy","click",()=>copySelection());on("select-cut","click",()=>copySelection(true));on("select-paste","click",()=>pasteSelection());on("select-delete","click",()=>{if(S.validRect(s,selection)){checkpoint();s=S.erase(s,selection);refresh()}});
on("paste-system","click",async()=>{if(!navigator.clipboard?.read)throw Error("Focus the editor and press Ctrl+V, or use internal Paste.");for(const item of await navigator.clipboard.read()){const type=item.types.find(t=>t.startsWith("image/"));if(type){await externalClip(await item.getType(type));return}}throw Error("System clipboard has no image.")});
ed.addEventListener("keydown",guard(e=>{const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();if(mod&&k==="a"){e.preventDefault();setTool("select");setSelection({x:0,y:0,w:s.w,h:s.h})}else if(mod&&k==="c"&&selection){e.preventDefault();copySelection()}else if(mod&&k==="x"&&selection){e.preventDefault();copySelection(true)}else if(mod&&k==="z"){e.preventDefault();e.shiftKey?restore(redo,undo):restore(undo,redo)}else if(mod&&k==="y"){e.preventDefault();restore(redo,undo)}else if(k==="escape"){e.preventDefault();setSelection(null)}else if((k==="delete"||k==="backspace")&&selection){e.preventDefault();checkpoint();s=S.erase(s,selection);refresh()}else if(selection&&["arrowleft","arrowright","arrowup","arrowdown"].includes(k)){e.preventDefault();const d=e.shiftKey?8:1;moveSelection(selection.x+(k==="arrowleft"?-d:k==="arrowright"?d:0),selection.y+(k==="arrowup"?-d:k==="arrowdown"?d:0))}}));
function restore(from,to){if(from.length){rotationRun=null;to.push(clone(s));s=from.pop();selection=null;outputCapture=null;bank=Math.min(bank,s.palettes.length-1);ink=Math.min(ink,s.palettes[bank].length-1);refresh()}}
on("undo","click",()=>restore(undo,redo));on("redo","click",()=>restore(redo,undo));
function flip(h){selection=null;checkpoint();const old=clone(s);for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++){const j=(h?y:s.h-1-y)*s.w+(h?s.w-1-x:x),i=y*s.w+x;s.pixels[i]=old.pixels[j];s.banks[tile(i)]=old.banks[tile(j)]}refresh()}
on("flip-x","click",()=>flip(true));on("flip-y","click",()=>flip(false));
function rotateArtwork(step){
 if(!C.check(s))throw Error("Open a sprite first");
 const selected=!!S.validRect(s,selection),region=selected?{...selection}:{x:0,y:0,w:s.w,h:s.h},fit=$("rotate-fit").checked,tag=JSON.stringify([selected,region,fit]);
 // Consecutive clicks always sample the same pre-rotation artwork, not
 // the previous quantized result. Eight clicks restore the exact sprite.
 const run=rotationRun?.tag===tag?rotationRun:{tag,base:clone(s),steps:0};
 const steps=(run.steps+step+8)%8,result=S.rotate(run.base,steps,region,fit);
 checkpoint();s=result.sprite;rotationRun={...run,steps};outputCapture=null;refresh();
 status((selected?"Selection":"Sprite")+" rotated "+(step>0?"clockwise":"counterclockwise")+" "+Math.abs(step)*45+"° · "+(steps*45)+"° from rotation start."+(result.factor<.999999?" Fitted inside original dimensions.":"")+(result.mayClip?" Edges may be clipped (Fit disabled).":"")+(result.remapped?" "+result.remapped+" pixels matched to destination tile palettes.":"")+" Undo available.");
}
on("rotate-cw","click",()=>rotateArtwork(1));on("rotate-ccw","click",()=>rotateArtwork(-1));on("rotate-cw-90","click",()=>rotateArtwork(2));on("rotate-ccw-90","click",()=>rotateArtwork(-2));on("rotate-fit","change",()=>{rotationRun=null;status("Rotation fit setting changed.")});
async function image(f){if(!f)return;if(f.size>32*1024*1024)throw Error("Image exceeds 32 MiB");const u=URL.createObjectURL(f);try{const im=new Image();im.src=u;await im.decode();setSource(im,im.naturalWidth,im.naturalHeight,f.name||"Pasted image");const [w,h]=frame();let note="";if(src.width>w||src.height>h){$("fit").value="fit";if($("auto-trim").checked){const r=trimSource();if(r.w!==src.width||r.h!==src.height)note=" · transparent padding trimmed"}note+=" · fitted to "+w+"×"+h}else $("fit").value="native";convert();renderCross();revealEditor(sourceName+" · "+src.width+"×"+src.height+note+" · ready to edit.")}finally{URL.revokeObjectURL(u)}}
for(const id of ["image","quick-image"])on(id,"change",async e=>{try{await image(e.target.files[0])}finally{e.target.value=""}});$("drop").addEventListener("dragover",e=>e.preventDefault());on("drop","drop",async e=>{e.preventDefault();await image(e.dataTransfer.files[0])});document.addEventListener("paste",guard(async e=>{if(window.ForgeWorkspace?.current==="quick")return;const f=[...e.clipboardData.items].find(i=>i.type.startsWith("image/"))?.getAsFile();if(document.activeElement===ed){e.preventDefault();if(f)await externalClip(f);else if(clip)pasteSelection();else status("No image in clipboard.",true);return}if(f&&!["INPUT","TEXTAREA"].includes(document.activeElement?.tagName)){e.preventDefault();await image(f)}}));
for(const id of ["cx","cy","cw","ch"])on(id,"input",sourceDraw);
on("key","click",()=>{cv.dataset.pick="yes";status("Click a source color to make it transparent.")});on("source","click",e=>{if(cv.dataset.pick!=="yes")return;delete cv.dataset.pick;const r=cv.getBoundingClientRect(),x=Math.min(src.width-1,Math.max(0,Math.floor((e.clientX-r.left)*src.width/r.width))),y=Math.min(src.height-1,Math.max(0,Math.floor((e.clientY-r.top)*src.height/r.height))),d=ctx(src).getImageData(x,y,1,1).data;key=d[0]<<16|d[1]<<8|d[2];convert()});
on("clear-key","click",()=>{delete cv.dataset.pick;key=null;convert()});on("trim-source","click",()=>{trimSource();convert();renderCross()});on("full-source","click",()=>{if(!sourceReady)throw Error("Import artwork first");for(const [id,v] of [["cx",0],["cy",0],["cw",src.width],["ch",src.height]])$(id).value=v;$("fit").value="fit";sourceDraw();convert();renderCross()});on("convert","click",convert);on("grid","change",draw);on("preview-scale","change",draw);on("bg","input",draw);for(const id of ["item","source-game","display"])on(id,"change",()=>{autosave();window.ForgeScenePreview?.renderAll()});on("target","change",()=>{$("confirm").checked=false;$("multi").disabled=!games[$("target").value][1];validate();status("Destination changed. Convert to update the sprite.")});for(const id of ["frame","multi","fit","alpha"])on(id,"change",()=>status("Settings changed. Click Convert to apply."));
on("raw-import","click",async()=>{const f=$("raw-file").files[0];if(!f)throw Error("Select a tile file");if(f.size>32*1024*1024)throw Error("Tile file exceeds 32 MiB");const nes=$("raw-bpp").value==="2",[w,h]=frame(),b=new Uint8Array(await f.arrayBuffer()),ix=C.decode(b.subarray(offset("raw-offset")),w,h,nes);let pal=[0,...Array.from({length:nes?3:15},(_,i)=>Math.round((i+1)*255/(nes?3:15))*0x010101)];const pf=$("raw-pal").files[0];if(pf){const a=new Uint8Array(await pf.arrayBuffer());if(a.length<(nes?4:32))throw Error("Palette file too short");if(nes&&[...a.slice(0,4)].some(v=>v>63))throw Error("NES palette indices must be $00–$3F");pal=Array.from({length:nes?4:16},(_,i)=>nes?C.NES[a[i]]:C.fromWord(a[i*2]|a[i*2+1]<<8))}const c=document.createElement("canvas");c.width=w;c.height=h;const g=ctx(c),im=g.createImageData(w,h);ix.forEach((v,i)=>{if(v)im.data.set([...C.rgb(pal[v]),255],i*4)});g.putImageData(im,0,0);setSource(c,w,h,f.name+" raw tiles");$("fit").value="native";convert();renderCross();revealEditor(sourceName+" · tile data decoded. Ready to edit.")});
function ensure(){if(!C.check(s)||!matches())throw Error("Convert for the selected destination before exporting")}
function manifest(){return {...snapshot(),layout:"8x8 row-major",transparentIndex:0,tileBytes:[...C.encode(s)],paletteBytes:[...C.paletteBytes(s)],verification:"format-only; game placement unverified"}}
on("png","click",()=>{ensure();spriteCanvas().toBlob(b=>{if(b)save(name()+".png",b,"image/png")})});on("tiles","click",()=>{ensure();save(name()+(s.nes?".chr":".bin"),C.encode(s))});on("pal","click",()=>{ensure();save(name()+".pal",C.paletteBytes(s))});on("json","click",()=>{ensure();save(name()+".json",JSON.stringify(manifest(),null,2),"application/json")});on("project","change",async e=>{const f=e.target.files[0];if(f)load(JSON.parse(await f.text()));e.target.value=""});
function showLibrary(){const el=$("library");el.replaceChildren();lib.forEach((o,i)=>{const row=document.createElement("div");row.className="library-row";const label=document.createElement("span");label.className="review-label "+(o.review==="approved"?"pass":"warn");label.textContent=o.review==="approved"?"Approved":"Draft";row.append(button(games[o.sourceGame][0]+" / "+(o.item||"Untitled")+" → "+games[o.targetGame][0]+" · "+o.display,()=>{load(o);revealEditor(o.item+" · saved variant opened. Ready to edit.")}),label,button(o.review==="approved"?"Revoke":"Approve",()=>{if(!X.project(o))throw Error("Use a stable lowercase item ID before approving");if(o.review!=="approved"&&!window.confirm("Approve this saved artwork after visual review? This does not verify ROM placement or pickup behavior."))return;const next=lib.map((p,j)=>i===j?{...p,review:p.review==="approved"?"draft":"approved"}:p);persistLibrary(next);status(next[i].review==="approved"?"Appearance approved. ROM placement still unverified.":"Approval revoked.")}),button("Delete",()=>{if(window.confirm("Delete this saved variant?"))persistLibrary(lib.filter((_,j)=>j!==i))}));el.append(row)});if(!lib.length)el.textContent="No saved item variants yet.";renderCross()}
const libKey=X.key;
function persistLibrary(next){localStorage.setItem(LIB,JSON.stringify(next));lib=next;showLibrary();window.ForgeScenePreview?.renderAll()}on("add-library","click",()=>{ensure();const p=snapshot();if(!X.validId(p.item))throw Error("Enter a lowercase item ID, e.g. hookshot or wooden-sword");const next=lib.filter(x=>libKey(x)!==libKey(p));next.push(p);persistLibrary(next);status("Item variant saved locally.")});on("export-library","click",()=>save("sprite-forge-library.json",JSON.stringify({schema:2,items:lib},null,2),"application/json"));on("import-library","change",async e=>{const f=e.target.files[0];if(!f)return;const o=JSON.parse(await f.text());if(o.schema!==2||!Array.isArray(o.items)||!o.items.every(valid))throw Error("Invalid library backup");const next=new Map(lib.map(p=>[libKey(p),p]));for(const p of o.items)next.set(libKey(p),{...p,review:"draft"});const merged=[...next.values()];localStorage.setItem(LIB,JSON.stringify(merged));lib=merged;showLibrary();status("Library imported.");e.target.value=""});
on("rom-offset","input",()=>{$("confirm").checked=false});on("rom","change",async e=>{rom=null;$("confirm").checked=false;$("rom-info").textContent="No ROM loaded.";const f=e.target.files[0];if(!f)return;if(f.size>16*1024*1024)throw Error("ROM larger than 16 MiB");rom={name:f.name,data:new Uint8Array(await f.arrayBuffer())};$("rom-info").textContent=f.name+" · "+rom.data.length+" bytes · CRC32 "+C.crc(rom.data).toString(16).padStart(8,"0")});
function patched(){ensure();if(!rom||!$("confirm").checked)throw Error("Load a ROM and confirm the uncompressed tile location");const a=offset("rom-offset"),data=C.encode(s),r=rom.data;if(a+data.length>r.length)throw Error("Tile write exceeds file bounds");const ines=r.length>=16&&r[0]===78&&r[1]===69&&r[2]===83&&r[3]===26;if(s.nes){if(!ines||(r[7]&12)===8)throw Error("Manual NES writes require an iNES 1.0 CHR-ROM image");const start=16+((r[6]&4)?512:0)+r[4]*16384,end=start+r[5]*8192;if(!r[5]||end>r.length||a<start||a+data.length>end||(a-start)%16)throw Error("Write must fit in aligned CHR-ROM; CHR-RAM and PRG writes blocked.")}else{if(ines||!/\.(sfc|smc)$/i.test(rom.name))throw Error("Select SNES .sfc or .smc");const hdr=r.length%1024===512?512:0;if(r.length<32768||a<hdr)throw Error("Invalid SNES file or header offset")}const dst=r.slice();dst.set(data,a);return dst}
on("bps","click",()=>{const dst=patched();save(name()+".bps",C.bps(rom.data,dst))});on("ips","click",()=>{const dst=patched();save(name()+".ips",C.ips(rom.data,dst))});on("edited","click",()=>{const dst=patched();save("edited-"+rom.name,dst)});
function sample(){const c=document.createElement("canvas");c.width=c.height=16;const g=ctx(c),rows=["......kkkk......",".....kggggk.....","......kggk......","......kbbk......",".....kbBBbk.....","....kbBwwBbk....","...kbBwBBBBbk...","..kbBBBrrBBBbk..","..kbBBrRRrBBbk..","..kbBBrRwrBBbk..","..kbBBBrrBBBbk..","..kbbBBBBBBbbk..","...kbbbBBbbbk...","....kkbbbbkk....","......kkkk......","................"],colors={k:"#201828",g:"#a0a0b0",b:"#3858a8",B:"#78a8f8",w:"#f8f8f8",r:"#d83838",R:"#f87858"};rows.forEach((r,y)=>[...r].forEach((v,x)=>{if(colors[v]){g.fillStyle=colors[v];g.fillRect(x,y,1,1)}}));setSource(c,16,16,"Demo sprite");const [w,h]=frame();$("fit").value=w>=16&&h>=16?"native":"fit";convert()}

function syncCatalog(){const g=$("source-game").value,select=$("catalog-select"),item=$("item").value;select.replaceChildren();const custom=document.createElement("option");custom.value="";custom.textContent="Custom item ID";select.append(custom);for(const id of X.catalog[g]){const o=document.createElement("option");o.value=id;o.textContent=id.replace(/-/g," ")+(X.artNote(g,id)?" (art only)":"");select.append(o)}select.value=X.catalog[g].includes(item)?item:"";$("profile-note").textContent=X.profiles[g].name+" · "+X.profiles[g].formats.join(" / ")+" · "+X.profiles[g].note+(X.verifiedCatalog(g,item)?" Catalog IDs matched to Rando Cross 3.0.":" Runtime mapping for this item ID is unverified.")+(X.artNote(g,item)?" Art only, can’t be written to the ROM: "+X.artNote(g,item):"");$("batch-display").value=$("display").value;const cf=$("capture-format");if(!X.profiles[g].formats.includes(cf.value))cf.value=X.profiles[g].formats.at(-1)}
function renderCross(){const g=$("source-game").value,item=$("item").value,display=$("batch-display").value||"pickup",prev=$("cross-preview");prev.replaceChildren();for(const dest of X.ids){const p=lib.find(p=>p.sourceGame===g&&p.item===item&&p.targetGame===dest&&p.display===display&&X.project(p));const b=button("",()=>{if(!p)return;load(p,sourceReady&&$("source-game").value===p.sourceGame&&$("item").value===p.item);revealEditor(p.item+" · "+games[p.targetGame][0]+" variant opened.");});b.disabled=!p;const title=document.createElement("strong");title.textContent=X.profiles[dest].name;const label=document.createElement("span");label.className="sub "+(p?.review==="approved"?"pass":"");label.textContent=!p?"Missing":p.review==="approved"?"Approved":"Draft";b.append(title);if(p)b.append(spriteCanvas(p.sprite));b.append(label);prev.append(b)}const coverage=X.coverage(lib),rows=coverage.flatMap(x=>x.items),cells=rows.flatMap(x=>x.destinations),approved=cells.filter(x=>x.status==="approved").length,draft=cells.filter(x=>x.status==="draft").length;$("cross-count").textContent=rows.length+" starter items · "+(approved+draft)+"/"+cells.length+" pickup variants · "+approved+" approved";const wrap=$("coverage"),table=document.createElement("table"),head=document.createElement("thead"),hr=document.createElement("tr");for(const name of ["Source item",...X.ids.map(id=>X.profiles[id].game)]){const th=document.createElement("th");th.textContent=name;hr.append(th)}head.append(hr);table.append(head);const body=document.createElement("tbody");for(const source of coverage)for(const r of source.items){const tr=document.createElement("tr"),first=document.createElement("td");first.textContent=X.profiles[source.source].game+" / "+r.item;tr.append(first);for(const c of r.destinations){const td=document.createElement("td");td.textContent=c.status==="missing"?"—":c.status==="approved"?"Approved":"Draft";td.className=c.status==="approved"?"pass":c.status==="draft"?"warn":"sub";tr.append(td)}body.append(tr)}table.append(body);wrap.replaceChildren(table)}
on("source-game","change",()=>{syncCatalog();renderCross()});on("item","input",()=>{syncCatalog();renderCross()});on("display","change",()=>{syncCatalog();renderCross()});on("batch-display","change",()=>{$("display").value=$("batch-display").value;autosave();renderCross()});on("catalog-select","change",()=>{const id=$("catalog-select").value;if(id)$("item").value=id;else $("item").value="";autosave();syncCatalog();renderCross()});
on("batch","click",()=>{if(sourceName==="Demo sprite")throw Error("Import real source artwork first; the demo cannot populate the item library");const sourceGame=$("source-game").value,item=$("item").value,display=$("batch-display").value,{w,h,colors}=sourceColors(),generated=X.batch({sourceGame,item,display,w,h,colors,multi:$("batch-multi").checked});const found=new Set(lib.map(X.key)),added=generated.filter(p=>!found.has(X.key(p))).map(p=>{const capture=captureFor(sourceGame,item);return capture?{...p,capture}:p});if(added.length)persistLibrary([...lib,...added]);else renderCross();status(added.length+" new draft variants generated; "+(5-added.length)+" existing variants preserved. Open a variant to review.")});
function exportPack(approved){const p=X.pack(lib,approved);if(!p.items.length)throw Error(approved?"No approved variants yet. Review and approve saved artwork first.":"No valid saved item variants");save(approved?"rando-cross-approved-sprites.json":"rando-cross-all-sprites.json",JSON.stringify(p,null,2),"application/json");status("Exported "+p.items.length+" sprite variants. Game-specific runtime placement remains unverified.")}
on("pack","click",()=>exportPack(true));on("draft-pack","click",()=>exportPack(false));
async function sha256(b){const digest=await crypto.subtle.digest("SHA-256",b);return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,"0")).join("")}
async function captureFiles(g){const df=$("capture-dump").files[0],rf=$("capture-rom").files[0];if(!df||!rf)throw Error("Choose the tile dump and matching local ROM");if(df.size>65536||rf.size>16*1024*1024)throw Error("Capture inputs exceed size limits");const dump=new Uint8Array(await df.arrayBuffer()),romBytes=new Uint8Array(await rf.arrayBuffer()),[romHash,dumpHash]=await Promise.all([sha256(X.romPayload(g,romBytes)),sha256(dump)]);return {dump,romHash,dumpHash,label:df.name}}
function applyCapture(spec,files){const p=X.capture(spec,files.dump,files.romHash,files.dumpHash),c=document.createElement("canvas");c.width=p.w;c.height=p.h;const cg=ctx(c),im=cg.createImageData(p.w,p.h);im.data.set(p.rgba);cg.putImageData(im,0,0);setSource(c,p.w,p.h,files.label+" · fingerprint matched");sourceCapture={sourceGame:p.sourceGame,item:p.item,rom_sha256:files.romHash,dump_sha256:files.dumpHash,format:spec.format};$("source-game").value=p.sourceGame;$("item").value=p.item;$("frame").value=Math.min(32,p.w)+"x"+Math.min(32,p.h);$("capture-info").textContent="ROM and dump SHA-256 match the manifest. Capture authenticity and game placement are not independently verified.";syncCatalog();convert();renderCross();revealEditor(p.w>32||p.h>32?"Capture imported. Choose a crop: destination frames are limited to 32×32.":"Fingerprint-bound capture imported. Ready to edit.")}
on("capture-import","click",async()=>{const sf=$("capture-spec").files[0];if(!sf||sf.size>256*1024)throw Error("Choose a capture manifest (up to 256 KiB)");const spec=JSON.parse(await sf.text()),g=X.ids.find(id=>X.profiles[id].game===spec.game);if(!g)throw Error("Unsupported capture game");applyCapture(spec,await captureFiles(g))});
on("capture-create","click",async()=>{const g=$("source-game").value,item=$("item").value,format=$("capture-format").value,pf=$("capture-palette").files[0];if(!pf||pf.size>32)throw Error("Choose the exact raw sprite palette (up to 32 bytes)");const files=await captureFiles(g),spec=X.makeSpec({sourceGame:g,item,format,wt:integer("capture-w",1,8),ht:integer("capture-h",1,8),layout:$("capture-layout").value,paletteBytes:new Uint8Array(await pf.arrayBuffer()),romHash:files.romHash,dumpHash:files.dumpHash,dump:files.dump});applyCapture(spec,files);save(name()+".sprite.json",JSON.stringify(spec,null,2),"application/json");status("Capture manifest built, downloaded and imported. Review the artwork and destination layout.")});

on("sample","click",sample);try{const raw=JSON.parse(localStorage.getItem(LIB)||"[]");lib=Array.isArray(raw)?raw.filter(valid):[]}catch(e){}showLibrary();let saved;try{saved=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){}sample();if(saved){try{load(saved)}catch(e){status("Saved project could not be restored; demo loaded.",true)}}syncCatalog();renderCross();
// Imported art must be visible immediately, rather than updating a canvas
// below the fold while leaving the user at the source workbench.
function revealEditor(message){
 $("editor-context").textContent=message;
 status(message);
 window.ForgeWorkspace?.show("editor",{scroll:false});
 const panel=$("sprite-editor");
 panel.scrollIntoView({block:"start",behavior:"auto"});
 try{ed.focus({preventScroll:true})}catch(e){ed.focus()}
}
function importNative(game,id,rgba,revision){
 if(!Object.hasOwn(games,game)||!X.validId(id)||!rgba||rgba.length!==1024)throw Error("Invalid extracted native sprite");
 if(!Array.from(rgba).some((v,i)=>i%4===3&&v>=128))throw Error("The selected native graphics are transparent; choose another item.");
 const c=document.createElement("canvas");c.width=c.height=16;const g=ctx(c),im=g.createImageData(16,16);im.data.set(rgba);g.putImageData(im,0,0);
 setSource(c,16,16,revision+" / "+id+" · native ROM extraction");
 delete cv.dataset.pick;
 // Start with the source game's own console format. A previous NES
 // destination, crop scaling or alpha cutoff must not affect a new SNES import.
 $("source-game").value=game;$("target").value=game;$("item").value=id;$("frame").value="16x16";$("display").value="pickup";
 $("fit").value="native";$("alpha").value=128;$("multi").checked=false;
 selection=null;gesture=null;drag=false;last=-1;setTool("pencil");
 syncCatalog();convert();renderCross();
 undo=[];redo=[];$("undo").disabled=true;$("redo").disabled=true;
 const message=id.replace(/-/g," ")+" · "+games[game][0]+" · 16 × 16. Ready to edit. Choose a different destination game to convert it.";
 revealEditor(message);
 return {item:id,sourceGame:game,targetGame:game,w:16,h:16};
}
window.ForgeEditor=Object.freeze({
 sprite(){return s?clone(s):null},
 ink(){return {bank,ink,colour:s&&ink?s.palettes[bank][ink]:null,nes:!!(s&&s.nes)}},
 setInk(c){if(!s)throw Error("Convert or open a sprite first");if(!ink)throw Error("Pick a palette colour first (not index 0, it’s see-through)");let v=c;if(s.nes){const pool=C.valid.map(n=>C.NES[n]);v=pool[C.near(c,pool)]}else v=C.fromWord(C.word(c));checkpoint();s.palettes[bank][ink]=v;refresh()},
 setPalettes(pals,{undo:keep=true}={}){if(!s)throw Error("Convert a sprite first");const next={...clone(s),palettes:pals};if(!C.check(next))throw Error("Those colours don’t fit this console’s palette");if(keep)checkpoint();s=next;refresh()},
 meta(){return {source:$("source-game").value,target:$("target").value,item:$("item").value,display:$("display").value}},
 importScaleBase(p){if(!Object.hasOwn(games,p.sourceGame)||!Object.hasOwn(games,p.targetGame)||!X.validId(p.item)||!X.displays.includes(p.display)||![p.w,p.h].every(v=>Number.isInteger(v)&&v>=1&&v<=64)||p.rgba.length!==p.w*p.h*4)throw Error("Invalid 1× artwork");$("target").value=p.targetGame;this.importArtist({game:p.sourceGame,item:p.item,display:p.display,w:p.w,h:p.h,rgba:p.rgba,scale:1,name:p.item+" · 1× artwork revision"});},

 importArtist(p){if(!X.ids.includes(p.game)||!X.validId(p.item)||!X.displays.includes(p.display)||![p.w,p.h].every(v=>Number.isInteger(v)&&v>=1&&v<=64)||p.rgba.length!==p.w*p.h*4)throw Error("Invalid artist artwork");const c=document.createElement("canvas");c.width=p.w;c.height=p.h;const g=ctx(c),im=g.createImageData(p.w,p.h);im.data.set(p.rgba);g.putImageData(im,0,0);setSource(c,p.w,p.h,p.name+" · artist master "+p.scale+"×"+(p.scale===8?" (native-size derived preview)":""));$("source-game").value=p.game;$("item").value=p.item;$("display").value=p.display;$("frame").value=Math.min(32,Math.ceil(p.w/8)*8)+"x"+Math.min(32,Math.ceil(p.h/8)*8);$("fit").value=p.w>32||p.h>32?"fit":"native";$("alpha").value=128;syncCatalog();convert();renderCross();$("native-art").value="editor";$("native-art").dispatchEvent(new Event("change"));revealEditor(p.item.replace(/-/g," ")+" · "+games[p.game][0]+" · artist master loaded. Ready to edit.");},
 batchArtist(masters){if(!Array.isArray(masters)||!masters.length)throw Error("No artist masters selected");const found=new Set(lib.map(X.key)),added=[];let preserved=0;for(const p of masters){if(!X.ids.includes(p.game)||!X.validId(p.item)||!X.displays.includes(p.display)||![p.w,p.h].every(v=>Number.isInteger(v)&&v>=1&&v<=64)||p.rgba.length!==p.w*p.h*4)throw Error("Invalid artist master");const w=Math.min(32,Math.ceil(p.w/8)*8),h=Math.min(32,Math.ceil(p.h/8)*8),z=Math.min(1,w/p.w,h/p.h),dw=Math.max(1,Math.round(p.w*z)),dh=Math.max(1,Math.round(p.h*z)),ox=Math.floor((w-dw)/2),oy=Math.floor((h-dh)/2),colors=Array(w*h).fill(null);for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){const i=(Math.min(p.h-1,Math.floor((y+.5)*p.h/dh))*p.w+Math.min(p.w-1,Math.floor((x+.5)*p.w/dw)))*4;if(p.rgba[i+3]>=128)colors[(oy+y)*w+ox+x]=p.rgba[i]<<16|p.rgba[i+1]<<8|p.rgba[i+2]}if(!colors.some(v=>v!==null))continue;for(const v of X.batch({sourceGame:p.game,item:p.item,display:p.display,w,h,colors,multi:$("batch-multi").checked})){const k=X.key(v);if(found.has(k)){preserved++;continue}found.add(k);added.push(v)}}if(added.length)persistLibrary([...lib,...added]);return {added:added.length,preserved};},
 importNative,
 openImage:f=>guard(image)(f),
 artwork(){ensure();const c=spriteCanvas();return {rgba:ctx(c).getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height,sourceGame:$("source-game").value,targetGame:$("target").value,item:$("item").value,display:$("display").value};}
});
})(ForgeCore,ForgeCross,ForgeSelection);
