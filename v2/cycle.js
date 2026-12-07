/* Rando Forge: hue shift and colour cycles for the editor's sprite.
   The sprite's pixels never change; only its palette does. NES colours rotate around the console's own 12 hues
   (the NES rainbow), SNES colours rotate smoothly and snap to 15-bit colour. */
(function cycle(C){
"use strict";
const $=id=>document.getElementById(id),E=()=>window.ForgeEditor;
if(!$("cycle-panel"))return;

/* ---------- colour maths ---------- */
const nesIndex=new Map();for(const n of C.valid)if(!nesIndex.has(C.NES[n]))nesIndex.set(C.NES[n],n);
function toHSL(c){const r=(c>>16&255)/255,g=(c>>8&255)/255,b=(c&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;
  if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}return [h,s,l]}
function fromHSL(h,s,l){h=((h%360)+360)%360/360;const f=(p,q,t)=>{t=(t+1)%1;return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p};
  let r,g,b;if(!s){r=g=b=l}else{const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;r=f(p,q,h+1/3);g=f(p,q,h);b=f(p,q,h-1/3)}
  return Math.round(r*255)<<16|Math.round(g*255)<<8|Math.round(b*255)}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const nesPool=[...new Set(C.valid.map(n=>C.NES[n]))];
/* one colour: hue in degrees, saturation and lightness in -100..100 */
function shift(c,nes,dh,ds,dl){
  if(nes){const n=nesIndex.get(c);if(n===undefined)return c;let hue=n&15,luma=n>>4;
    if(hue>=1&&hue<=12&&dh){hue=((hue-1+Math.round(dh/30))%12+12)%12+1}
    if(dl)luma=clamp(luma+Math.round(dl/34),0,3);
    if(ds<=-67&&hue>=1&&hue<=12)hue=0;// fully desaturated: the grey column
    let m=luma<<4|hue;if(!C.valid.includes(m)){const want=C.NES[m]??c;return nesPool[C.near(want,nesPool)]}return C.NES[m]}
  const [h,s,l]=toHSL(c);return C.fromWord(C.word(fromHSL(h+dh,clamp(s*(1+ds/100),0,1),clamp(l+dl/200,0,1))))}
function shifted(pals,nes,dh,ds,dl){return pals.map(p=>p.map((c,i)=>i===0?c:shift(c,nes,dh,ds,dl)))}

/* ---------- live hue / saturation / lightness ---------- */
let base=null;
const sliders=["cyc-h","cyc-s","cyc-l"];
function grab(){const sp=E()?.sprite();if(!sp)throw Error("Convert or open a sprite first");if(!base)base={pals:sp.palettes,nes:sp.nes,first:true};return base}
function live(){try{const b=grab(),[h,s,l]=sliders.map(id=>+$(id).value);sliders.forEach(id=>$(id+"-v").textContent=$(id).value);
  E().setPalettes(shifted(b.pals,b.nes,h,s,l),{undo:b.first});b.first=false;say("")}catch(e){say(e.message)}}
for(const id of sliders){$(id).addEventListener("input",live);$(id).addEventListener("change",()=>{base=null})}
$("cyc-reset").addEventListener("click",()=>{for(const id of sliders){$(id).value=0;$(id+"-v").textContent="0"}base=null});
const say=t=>{$("cyc-msg").textContent=t};

/* ---------- the cycle ---------- */
/* Super Metroid's pickup colours: the item rows every area palette shares (as Rando Hub's Hyper Beam uses them).
   The ROM patch cycles the picture through these: each step is hue-shifted and snapped to row 0, black and white kept. */
const SM_ROWS=[[[1,0xf8b000],[2,0xb87000],[3,0x602800],[8,0x88e810],[9,0xd83890],[10,0xf8f8f8],[11,0x000000],[13,0x283888]],
  [[1,0x88e810],[2,0x48a838],[3,0x285000],[11,0x000000],[12,0xf8f8f8],[13,0xf8b000]]];
const rgb=c=>[c>>16&255,c>>8&255,c&255];
function smNear(pool,c){const [R,G,B]=rgb(c);let best=pool[0],bd=1e18;for(const e of pool){const [r,g,b]=rgb(e[1]),d=2*(R-r)**2+4*(G-g)**2+3*(B-b)**2;if(d<bd){bd=d;best=e}}return [best,bd]}
function smBase(px,w,h){// as Rando Hub fits a sprite: each 8×8 corner takes the item row that fits it best
  const out=new Uint32Array(w*h),on=new Uint8Array(w*h);
  for(let ty=0;ty<h;ty+=8)for(let tx=0;tx<w;tx+=8){let row=0,best=1e18;for(const r of [0,1]){let e=0;for(let y=0;y<8;y++)for(let x=0;x<8;x++){const i=(ty+y)*w+tx+x;if(px[i]!=null)e+=smNear(SM_ROWS[r],px[i])[1]}if(e<best){best=e;row=r}}
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){const i=(ty+y)*w+tx+x;if(px[i]==null)continue;out[i]=smNear(SM_ROWS[row],px[i])[0][1];on[i]=1}}
  return {out,on}}
const SM_CHROMA=SM_ROWS[0].filter(([n])=>n!==10&&n!==11);
function smStep(c,dh){if(c===0||c===0xf8f8f8)return c;const [h,s,l]=toHSL(c);return smNear(SM_CHROMA,fromHSL(h+dh,s,l))[0][1]}
function spritePixels(sp){const px=Array(sp.w*sp.h).fill(null),tiles=sp.w/8;for(let i=0;i<sp.w*sp.h;i++){const v=sp.pixels[i];if(!v)continue;const x=i%sp.w,y=(i/sp.w)|0;px[i]=sp.palettes[sp.banks[(y>>3)*tiles+(x>>3)]][v]}return px}
const smLook=()=>$("cyc-look").value==="sm";
const flashMode=()=>$("cyc-mode").value==="flash";
/* Flash: the second picture is the first with its colours swapped (one swap per colour). */
const SM_NAMES={0xf8b000:"gold",0xb87000:"orange",0x602800:"brown",0x88e810:"green",0xd83890:"pink / magenta",0xf8f8f8:"white",0x000000:"black",0x283888:"blue",0x48a838:"mid green",0x285000:"dark green"};
const SM_ALL=[...new Map([...SM_ROWS[0],...SM_ROWS[1]].map(([,c])=>[c,c])).values()];
let swap=new Map();
const hex6=c=>"#"+c.toString(16).padStart(6,"0");
function firstPicture(sp){const w=sp.w,h=sp.h;if(smLook()){if(w!==16||h!==16)throw Error("The Super Metroid pickup is 16×16. Set the sprite to 16 × 16 first.");const {out,on}=smBase(spritePixels(sp),w,h);return Array.from(out,(c,i)=>on[i]?c:null)}return spritePixels(sp)}
function swapUI(){const box=$("cyc-swaps");if(!flashMode()){box.replaceChildren();return}let px;try{px=firstPicture(E().sprite())}catch(e){box.textContent=e.message;return}
  const used=[...new Set(px.filter(c=>c!=null))];for(const k of [...swap.keys()])if(!used.includes(k))swap.delete(k);
  box.replaceChildren(...used.map(c=>{const row=document.createElement("label");row.className="cyc-swap";const a=document.createElement("span");a.className="sw";a.style.background=hex6(c);const arrow=document.createElement("span");arrow.textContent="→";let input;
    if(smLook()){input=document.createElement("select");for(const o of SM_ALL){const op=document.createElement("option");op.value=o;op.textContent=SM_NAMES[o]||hex6(o);if((swap.get(c)??c)===o)op.selected=true;input.append(op)}input.addEventListener("change",()=>{swap.set(c,+input.value);b.style.background=hex6(+input.value);if($("cycle-panel").open)preview()})}
    else{input=document.createElement("input");input.type="color";input.value=hex6(swap.get(c)??c);input.addEventListener("input",()=>{swap.set(c,parseInt(input.value.slice(1),16));b.style.background=input.value;if($("cycle-panel").open)preview()})}
    const b=document.createElement("span");b.className="sw";b.style.background=hex6(swap.get(c)??c);row.append(a,arrow,b,input);row.title=(SM_NAMES[c]||hex6(c))+" becomes…";return row}))}
function flashFrames(sp){const px=firstPicture(sp),w=sp.w,h=sp.h;const mk=(map)=>{const cols=[0],m=new Map(),idx=new Uint8Array(w*h);px.forEach((c,i)=>{if(c==null)return;const d=map?(swap.get(c)??c):c;let v=m.get(d);if(v===undefined){v=cols.length;m.set(d,v);cols.push(d)}idx[i]=v});return {idx,cols}};return [mk(false),mk(true)]}
function frames(){const sp=E()?.sprite();if(!sp)throw Error("Convert or open a sprite first");const n=+$("cyc-steps").value,w=sp.w,h=sp.h,out=[];
  if(flashMode())return {sp,w,h,frames:flashFrames(sp),pals:null};
  if(smLook()){if(w!==16||h!==16)throw Error("The Super Metroid pickup is 16×16. Set the sprite to 16 × 16 first.");
    const {out:base,on}=smBase(spritePixels(sp),w,h);
    for(let k=0;k<n;k++){const cols=[0],map=new Map(),idx=new Uint8Array(w*h);for(let i=0;i<w*h;i++){if(!on[i])continue;const c=smStep(base[i],k*360/n);let v=map.get(c);if(v===undefined){v=cols.length;map.set(c,v);cols.push(c)}idx[i]=v}out.push({idx,cols})}
    return {sp,w,h,frames:out,pals:null}}
  const pals=[];for(let k=0;k<n;k++)pals.push(shifted(sp.palettes,sp.nes,k*360/n,0,0));
  const np=sp.nes?3:15,tiles=w/8;
  for(const p of pals){const idx=new Uint8Array(w*h),cols=[0,...p.flatMap(r=>r.slice(1))];for(let i=0;i<w*h;i++){const v=sp.pixels[i];if(!v)continue;const x=i%w,y=(i/w)|0;idx[i]=sp.banks[(y>>3)*tiles+(x>>3)]*np+v}out.push({idx,cols})}
  return {sp,w,h,frames:out,pals}}
function rgbaOf(w,h,f){const px=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++){const v=f.idx[i];if(!v)continue;const c=f.cols[v];px.set([c>>16&255,c>>8&255,c&255,255],i*4)}return px}
const delayMs=()=>flashMode()?Math.round(+$("cyc-flashrate").value*1000/60):smLook()?Math.round(+$("cyc-smrate").value*1000/60):Math.round(1000/+$("cyc-fps").value);
const scene=new Image();scene.src="./preview-scenes/sm-crateria.png";
let timer=0,run=null;
function preview(){clearInterval(timer);const cv=$("cyc-preview"),g=cv.getContext("2d");let f;try{f=frames()}catch(e){g.clearRect(0,0,cv.width,cv.height);say(e.message);return}
  const {w,h,frames:fr}=f,z=Math.max(1,Math.floor(Math.min(cv.width/w,cv.height/h)*(smLook()?.75:1))),tmp=document.createElement("canvas");tmp.width=w;tmp.height=h;const tg=tmp.getContext("2d");let k=0;
  const draw=()=>{tg.putImageData(new ImageData(rgbaOf(w,h,fr[k]),w,h),0,0);g.clearRect(0,0,cv.width,cv.height);g.imageSmoothingEnabled=false;
    if(smLook()&&scene.complete&&scene.naturalWidth){const sw=cv.width/z,sh=cv.height/z;g.drawImage(scene,96-sw/2,52-sh/2,sw,sh,0,0,cv.width,cv.height)}
    g.drawImage(tmp,(cv.width-w*z)>>1,(cv.height-h*z)>>1,w*z,h*z);$("cyc-frame").textContent=(k+1)+" / "+fr.length;k=(k+1)%fr.length};
  draw();timer=setInterval(draw,delayMs());run=f;
  say(flashMode()?(smLook()?"Flash, as the Hyper Beam does it in the game: the two pictures in the game’s item colours, each shown "+$("cyc-flashrate").value+" frames.":"Flash between the two colour sets, each shown "+$("cyc-flashrate").value+" frames."):smLook()?"Super Metroid pickup: the colours the game’s item palette has, each step held "+$("cyc-smrate").value+" frames, as the Hyper Beam cycles in the ROM.":f.sp.nes?"NES: the colours step around the console’s 12 hues.":"SNES: smooth hue steps, snapped to 15-bit colour.")}
const lookUI=()=>{const sm=smLook(),fl=flashMode();$("cyc-smrate-wrap").hidden=!sm||fl;$("cyc-fps-wrap").hidden=sm||fl;$("cyc-steps-wrap").hidden=fl;$("cyc-flash").hidden=!fl;$("cyc-flash-wrap").hidden=!fl;$("cyc-rh").hidden=!fl;$("cyc-pal").hidden=fl;swapUI()};
$("cyc-look").addEventListener("change",()=>{swap=new Map();lookUI();if($("cycle-panel").open)preview()});
$("cyc-mode").addEventListener("change",()=>{lookUI();if($("cycle-panel").open)preview()});
$("cyc-flashrate").addEventListener("change",()=>{if($("cycle-panel").open)preview()});
window.addEventListener("forge-workspace",()=>{if($("cycle-panel").open)swapUI()});
$("cyc-smrate").addEventListener("change",()=>{if($("cycle-panel").open)preview()});
lookUI();
for(const id of ["cyc-steps","cyc-fps"])$(id).addEventListener("change",()=>{if($("cycle-panel").open)preview()});
$("cyc-play").addEventListener("click",preview);
$("cyc-stop").addEventListener("click",()=>clearInterval(timer));
window.addEventListener("forge-workspace",e=>{if(e.detail!=="editor")clearInterval(timer)});

/* ---------- exports ---------- */
const name=()=>{const m=E().meta();return [m.source,m.item||"sprite",m.target].filter(Boolean).join("-").replace(/[^\w.-]+/g,"-")+"-cycle"};
async function save(n,bytes,type){const P=window.ForgePNG;if(P?.save)return P.save(n,bytes);const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([bytes],{type}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);return ["Saved "+n]}
/* animated GIF: each frame keeps its own small colour table, index 0 see-through */
function gif(w0,h0,fr,delay,scale){const W=w0*scale,H=h0*scale,out=[],b=(...v)=>out.push(...v),w16=v=>b(v&255,v>>8);
  b(...[..."GIF89a"].map(c=>c.charCodeAt(0)));w16(W);w16(H);b(0,0,0);
  b(0x21,0xff,11,...[..."NETSCAPE2.0"].map(c=>c.charCodeAt(0)),3,1,0,0,0);
  for(const f of fr){const idx=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)idx[y*W+x]=f.idx[((y/scale)|0)*w0+((x/scale)|0)];
    const d=Math.max(2,Math.ceil(Math.log2(f.cols.length))),tbl=1<<d;
    b(0x21,0xf9,4,0x09,delay&255,delay>>8,0,0);b(0x2c);w16(0);w16(0);w16(W);w16(H);b(0x80|(d-1));
    for(let i=0;i<tbl;i++){const c=f.cols[i]||0;b(c>>16&255,c>>8&255,c&255)}
    lzw(idx,d,b)}
  b(0x3b);return Uint8Array.from(out)}
function lzw(idx,min,b){const clear=1<<min,eoi=clear+1;let size=min+1,next=eoi+1,dict=new Map(),bits=0,acc=0;const bytes=[];
  const put=code=>{acc|=code<<bits;bits+=size;while(bits>=8){bytes.push(acc&255);acc>>=8;bits-=8}};
  put(clear);let w=idx[0];
  for(let i=1;i<idx.length;i++){const k=idx[i],key=w*4096+k;if(dict.has(key)){w=dict.get(key);continue}put(w);
    if(next<4096){dict.set(key,next++);if(next>(1<<size)&&size<12)size++}else{put(clear);dict=new Map();size=min+1;next=eoi+1}w=k}
  put(w);put(eoi);if(bits)bytes.push(acc&255);
  b(min);for(let i=0;i<bytes.length;i+=255){const c=bytes.slice(i,i+255);b(c.length,...c)}b(0)}
$("cyc-gif").addEventListener("click",async()=>{try{const f=frames(),r=await save(name().replace(/-cycle$/,flashMode()?"-flash":"-cycle")+(smLook()?"-sm-pickup":"")+".gif",gif(f.w,f.h,f.frames,Math.max(2,Math.round(delayMs()/10)),Math.max(1,Math.min(16,+$("cyc-scale").value))),"image/gif");say(r[0]+" · animated, loops forever.")}catch(e){say(e.message)}});
$("cyc-strip").addEventListener("click",async()=>{try{const f=frames(),sp={w:f.w,h:f.h},W=sp.w*f.frames.length,rg=new Uint8ClampedArray(W*sp.h*4);
  f.frames.forEach((fr,k)=>{const px=rgbaOf(f.w,f.h,fr);for(let y=0;y<sp.h;y++)rg.set(px.subarray(y*sp.w*4,(y+1)*sp.w*4),(y*W+k*sp.w)*4)});
  const bytes=await window.ForgePNG.fromRGBA(W,sp.h,rg),r=await save(name()+(smLook()?"-sm-pickup":"")+"-strip.png",bytes,"image/png");say(r[0]+" · "+f.frames.length+" frames side by side, "+sp.w+"×"+sp.h+" each (Aseprite: File › Import Sprite Sheet).")}catch(e){say(e.message)}});
$("cyc-rh").addEventListener("click",async()=>{try{const f=frames(),W=f.w*2,rg=new Uint8ClampedArray(W*f.h*4);f.frames.slice(0,2).forEach((fr,k)=>{const px=rgbaOf(f.w,f.h,fr);for(let y=0;y<f.h;y++)rg.set(px.subarray(y*f.w*4,(y+1)*f.w*4),(y*W+k*f.w)*4)});
  const r=await save(name().replace(/-cycle$/,"")+"-two-pictures.png",await window.ForgePNG.fromRGBA(W,f.h,rg),"image/png");say(r[0]+" · first picture on the left. In Rando Hub: Change sprite… then set Pickup animation to Flash between its two pictures.")}catch(e){say(e.message)}});
$("cyc-pal").addEventListener("click",async()=>{try{if(smLook())throw Error("The Super Metroid pickup keeps the game’s own item palette; its steps are pictures, not palettes. Use the GIF or the frame strip.");const {sp,pals}=frames(),hex=v=>v.toString(16).toUpperCase().padStart(2,"0");
  const lines=["Rando Forge colour cycle · "+name()+" · "+pals.length+" steps · "+(sp.nes?"NES palette bytes":"SNES 15-bit colours (BGR555, little-endian words)")];
  pals.forEach((p,k)=>lines.push("step "+(k+1)+": "+p.map((row,r)=>"P"+r+" "+(sp.nes?row.map(c=>hex(nesIndex.get(c)??0x0f)).join(" "):row.map(c=>{const w=C.word(c);return hex(w&255)+hex(w>>8)}).join(" "))).join(" | ")));
  const r=await save(name()+"-palettes.txt",new TextEncoder().encode(lines.join("\n")+"\n"),"text/plain");say(r[0]+" · one line per step.")}catch(e){say(e.message)}});
$("cyc-apply").addEventListener("click",()=>{try{if(smLook()||flashMode())throw Error("Switch to Hue cycle with Editor colours to use a step as the sprite’s palette.");const v=+$("cyc-pick").value,{pals}=frames();if(!(v>=1&&v<=pals.length))throw Error("Pick a step");E().setPalettes(pals[v-1]);say("Step "+v+" is now the sprite’s palette. Undo puts it back.")}catch(e){say(e.message)}});
$("cyc-steps").addEventListener("change",()=>{const n=+$("cyc-steps").value,p=$("cyc-pick");p.replaceChildren(...Array.from({length:n},(_,i)=>{const o=document.createElement("option");o.value=i+1;o.textContent="Step "+(i+1);return o}))});
$("cyc-steps").dispatchEvent(new Event("change"));
let lookTouched=false;$("cyc-look").addEventListener("change",()=>{lookTouched=true});
$("cycle-panel").addEventListener("toggle",e=>{if($("cycle-panel").open){if(!lookTouched&&E()?.meta().target==="sm"){$("cyc-look").value="sm";lookUI()}preview()}else clearInterval(timer)});
window.ForgeCycle=Object.freeze({shift,shifted,gif,smBase,smStep,frames});
})(ForgeCore);
