/* Quick convert: the original SNES → NES Sprite Bench (SNES ⇄ NES, tile sheets, Aseprite round trip), now a workspace of Rando Forge. */
(function quick(){
'use strict';
if(!document.getElementById('workspace-quick'))return;
let loading=true,persist=()=>{};
const $=id=>document.getElementById('q-'+id);
const NPH="626262 001FB2 2404C8 5200B2 730076 800024 730B00 522800 244400 005700 005C00 005324 003C76 000000 000000 000000 ABABAB 0D57FF 4B30FF 8A13FF BC08D6 D21269 C72E00 9D5400 607B00 209800 00A300 009942 007DB4 000000 000000 000000 FFFFFF 53AEFF 9085FF D365FF FF57FF FF5DCF FF7757 FA9E00 BDC700 7AE700 43F611 26EF7E 2CD5F6 4E4E4E 000000 000000 FFFFFF B6E1FF CED1FF E9C3FF FFBCFF FFBDF4 FFC6C3 FFD59A E9E681 CEF481 B6FB9A A9FAC3 A9F0F4 B8B8B8 000000 000000".split(' ');
const NP=NPH.map(h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)));
const BAD=[0x0D,0x0E,0x1D,0x1E,0x1F,0x20,0x2E,0x2F,0x3E,0x3F];
const VALID=[...Array(64).keys()].filter(i=>!BAD.includes(i));
const hex=(n,d=2)=>n.toString(16).toUpperCase().padStart(d,'0');
const phex=s=>{const v=parseInt(String(s).trim().replace(/^\$|^0x/i,''),16);return isNaN(v)?0:v};
const say=(el,t,bad)=>{$(el).textContent=t;$(el).classList.toggle('bad',!!bad)};
const d2=(a,r,g,b)=>{const m=(a[0]+r)/2,dr=a[0]-r,dg=a[1]-g,db=a[2]-b;return(2+m/256)*dr*dr+4*dg*dg+(2+(255-m)/256)*db*db};
const nearNES=(r,g,b)=>{let best=0x0F,bd=1e12;for(const i of VALID){const d=d2(NP[i],r,g,b);if(d<bd){bd=d;best=i}}return best};
const lum=c=>c[0]*.299+c[1]*.587+c[2]*.114;

/* ---------- saving files ---------- */
let dl=null;
const CT=new Uint32Array(256).map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;return c>>>0});
const crc=b=>{let c=~0;for(let i=0;i<b.length;i++)c=CT[(c^b[i])&255]^(c>>>8);return(~c)>>>0};
function zip(name,b){
  const n=new TextEncoder().encode(name),c=crc(b),L=30+n.length,out=new Uint8Array(L+b.length+46+n.length+22),v=new DataView(out.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(12,0x21,true);v.setUint32(14,c,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);out.set(n,30);out.set(b,L);
  const p=L+b.length;v.setUint32(p,0x02014b50,true);v.setUint16(p+4,20,true);v.setUint16(p+6,20,true);v.setUint16(p+14,0x21,true);v.setUint32(p+16,c,true);v.setUint32(p+20,b.length,true);v.setUint32(p+24,b.length,true);v.setUint16(p+28,n.length,true);out.set(n,p+46);
  const q=p+46+n.length;v.setUint32(q,0x06054b50,true);v.setUint16(q+8,1,true);v.setUint16(q+10,1,true);v.setUint32(q+12,46+n.length,true);v.setUint32(q+16,p,true);
  return out}
async function save(name,bytes){
  if(dl){let n=name,d=bytes;if(!/\.(png|zip|txt|json)$/i.test(n)){d=zip(name,bytes);n=name+'.zip'}
    try{await dl.save({filename:n,data:d});return['Saved '+n+(n!==name?' (unzip it to get '+name+')':'')]}catch(e){return['Not saved: '+((e&&e.code)||'failed'),1]}}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes]));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return['Downloaded '+name]}
const pngBytes=c=>new Promise(r=>c.toBlob(b=>b.arrayBuffer().then(a=>r(new Uint8Array(a))),'image/png'));
async function copyImg(c,el){
  try{await navigator.clipboard.write([new ClipboardItem({'image/png':new Promise(r=>c.toBlob(r,'image/png'))})]);say(el,'Copied. Paste into Aseprite with Ctrl+V (Edit → Paste as new sprite works too).')}
  catch(e){say(el,'This browser blocked copying images. Use Save PNG instead.',1)}}
const encTile=(idx,W,tx,ty)=>{const o=new Uint8Array(16);for(let y=0;y<8;y++){let a=0,b=0;for(let x=0;x<8;x++){const v=idx[(ty*8+y)*W+tx*8+x];a|=(v&1)<<(7-x);b|=((v>>1)&1)<<(7-x)}o[y]=a;o[y+8]=b}return o};

/* ---------- tabs ---------- */
let curTab='p1';
function tab(id){curTab=id;for(const b of document.querySelectorAll('#q-tabs button')){const on=b.dataset.p===id;b.setAttribute('aria-selected',on);$(b.dataset.p).hidden=!on}persist()}
document.querySelectorAll('#q-tabs button').forEach(b=>b.onclick=()=>tab(b.dataset.p));

/* ---------- converter ---------- */
const sc=$('sc'),sx=sc.getContext('2d',{willReadFrequently:true}),ov=$('ov'),o1=document.createElement('canvas');
let sel=null,key=null,picking=false,drag=null,conv=null,rawBuf=null,palBuf=null;
function fitView(c,w,h,target){const z=Math.max(1,Math.floor(target/Math.max(w,h)));c.style.width=w*z+'px'}
function setSrc(img,w,h,cap){sc.width=w;sc.height=h;sx.clearRect(0,0,w,h);sx.drawImage(img,0,0);fitView(sc,w,h,300);sel=null;drawSel();
  const d=sx.getImageData(0,0,w,h).data;let alpha=false;for(let i=3;i<d.length;i+=4)if(d[i]<250){alpha=true;break}
  key=alpha?null:[d[0],d[1],d[2]];keyText();$('srcCap').textContent=cap;convert()}
function keyText(){say('keyInfo',key?`Transparent colour: rgb(${key.join(', ')})`:'Transparency comes from the image’s alpha channel.')}
function loadImg(file){if(!file||!/^image\//.test(file.type))return;const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{setSrc(im,im.naturalWidth,im.naturalHeight,file.name||'Pasted image');URL.revokeObjectURL(u)};im.onerror=()=>say('cmsg','Could not read that image.',1);im.src=u}
$('openImg').onclick=()=>$('imgFile').click();
$('imgFile').onchange=e=>{loadImg(e.target.files[0]);e.target.value=''};
/* page-wide drop and paste are routed here by hub.js */

function pt(e){const r=sc.getBoundingClientRect();return{x:Math.max(0,Math.min(sc.width-1,Math.floor((e.clientX-r.left)/r.width*sc.width))),y:Math.max(0,Math.min(sc.height-1,Math.floor((e.clientY-r.top)/r.height*sc.height)))}}
function drawSel(){const b=$('selBox');if(!sel){b.style.display='none';return}b.style.display='block';b.style.left=sel.x/sc.width*100+'%';b.style.top=sel.y/sc.height*100+'%';b.style.width=sel.w/sc.width*100+'%';b.style.height=sel.h/sc.height*100+'%'}
sc.addEventListener('pointerdown',e=>{const p=pt(e);if(picking){const d=sx.getImageData(p.x,p.y,1,1).data;key=[d[0],d[1],d[2]];picking=false;$('pick').textContent='Pick transparent color';keyText();convert();return}drag=p;sc.setPointerCapture(e.pointerId)});
sc.addEventListener('pointermove',e=>{if(!drag)return;const p=pt(e);sel={x:Math.min(drag.x,p.x),y:Math.min(drag.y,p.y),w:Math.abs(p.x-drag.x)+1,h:Math.abs(p.y-drag.y)+1};drawSel()});
sc.addEventListener('pointerup',()=>{if(!drag)return;drag=null;if(sel&&(sel.w<3||sel.h<3))sel=null;drawSel();convert()});
$('pick').onclick=()=>{picking=!picking;$('pick').textContent=picking?'Now tap the image…':'Pick transparent color'};
$('useAlpha').onclick=()=>{key=null;keyText();convert()};

function pickK(px,K){
  const m=new Map();for(const p of px)if(p){const k=p[0]<<16|p[1]<<8|p[2];m.set(k,(m.get(k)||0)+1)}
  const pts=[...m].map(([k,n])=>[k>>16,k>>8&255,k&255,n]);if(!pts.length)return[[0,0,0],[128,128,128],[255,255,255]];
  pts.sort((a,b)=>b[3]-a[3]);let C=[pts[0].slice(0,3)];
  while(C.length<K&&C.length<pts.length){let bp=null,bs=-1;for(const p of pts){const s=Math.min(...C.map(c=>d2(c,p[0],p[1],p[2])))*Math.sqrt(p[3]);if(s>bs){bs=s;bp=p}}if(bs<=0)break;C.push(bp.slice(0,3))}
  for(let it=0;it<10;it++){const acc=C.map(()=>[0,0,0,0]);for(const p of pts){let bi=0,bd=1e12;C.forEach((c,i)=>{const d=d2(c,p[0],p[1],p[2]);if(d<bd){bd=d;bi=i}});const a=acc[bi];a[0]+=p[0]*p[3];a[1]+=p[1]*p[3];a[2]+=p[2]*p[3];a[3]+=p[3]}C=acc.map((a,i)=>a[3]?[a[0]/a[3],a[1]/a[3],a[2]/a[3]]:C[i])}
  return C}
/* try every set of 3 NES colours from the closest candidates and keep the one with the least total error */
function best3(px){
  const m=new Map();for(const p of px)if(p){const k=(p[0]>>2)<<12|(p[1]>>2)<<6|(p[2]>>2);const e=m.get(k);if(e)e[3]++;else m.set(k,[p[0],p[1],p[2],1])}
  let pts=[...m.values()].sort((a,b)=>b[3]-a[3]);if(!pts.length)return[0x0F,0x10,0x30];if(pts.length>160)pts=pts.slice(0,160);
  const cand=new Map([[0x0F,1e9]]);
  for(const p of pts){const near=VALID.map(i=>[i,d2(NP[i],p[0],p[1],p[2])]).sort((a,b)=>a[1]-b[1]).slice(0,3);for(const [i] of near)cand.set(i,(cand.get(i)||0)+p[3])}
  const C=[...cand].sort((a,b)=>b[1]-a[1]).slice(0,24).map(c=>c[0]);
  const D=C.map(i=>pts.map(p=>d2(NP[i],p[0],p[1],p[2])*p[3]));
  let best=null,bs=Infinity;const n=C.length;
  if(n<=3)return C;
  for(let a=0;a<n;a++)for(let b=a+1;b<n;b++)for(let c=b+1;c<n;c++){let s=0;const A=D[a],B=D[b],E=D[c];for(let j=0;j<pts.length&&s<bs;j++)s+=Math.min(A[j],B[j],E[j]);if(s<bs){bs=s;best=[C[a],C[b],C[c]]}}
  return best}
function convert(){
  if(!sc.width)return;const s=sel||{x:0,y:0,w:sc.width,h:sc.height},id=sx.getImageData(s.x,s.y,s.w,s.h).data,k=+$('scale').value;
  const w=Math.max(1,Math.round(s.w*k)),h=Math.max(1,Math.round(s.h*k)),px=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const X=Math.min(s.w-1,Math.floor((x+.5)/k)),Y=Math.min(s.h-1,Math.floor((y+.5)/k)),i=(Y*s.w+X)*4;
    const t=id[i+3]<128||(key&&Math.abs(id[i]-key[0])+Math.abs(id[i+1]-key[1])+Math.abs(id[i+2]-key[2])<=24);px.push(t?null:[id[i],id[i+1],id[i+2]])}
  let W,H;const f=$('fit').value,warn=[];
  if(f==='auto'){W=Math.ceil(w/8)*8;H=Math.ceil(h/8)*8}else{[W,H]=f.split('x').map(Number);if(w>W||h>H)warn.push(`Sprite is ${w}×${h}, bigger than the ${f} frame, so edges are cut off. Try 50% size or a bigger frame.`)}
  const ox=Math.floor((W-w)/2),oy=Math.floor((H-h)/2);
  let cen,nes;
  if($('pmode').value==='sheet'){nes=[pal[1],pal[2],pal[3]];cen=nes.map(i=>NP[i])}
  else{nes=best3(px).sort((a,b)=>lum(NP[a])-lum(NP[b]));cen=nes.map(i=>NP[i]);while(nes.length<3){nes.push(0x30);cen.push([999,999,999])}}
  const B=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],dith=$('dither').checked,idx=new Uint8Array(W*H);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=px[y*w+x],X=x+ox,Y=y+oy;if(!p||X<0||Y<0||X>=W||Y>=H)continue;
    const o=dith?(B[(Y&3)*4+(X&3)]-7.5)*5:0;let bi=0,bd=1e12;cen.forEach((c,i)=>{const d=d2(c,p[0]+o,p[1]+o,p[2]+o);if(d<bd){bd=d;bi=i}});idx[Y*W+X]=bi+1}
  conv={W,H,idx,nes};drawConv();
  let blank=0;const tw=W/8,th=H/8;for(let ty=0;ty<th;ty++)for(let tx=0;tx<tw;tx++){let e=true;for(let y=0;y<8&&e;y++)for(let x=0;x<8;x++)if(idx[(ty*8+y)*W+tx*8+x]){e=false;break}if(e)blank++}
  $('stats').textContent=`${W}×${H} px · ${tw*th} tiles (${blank} blank) · NES colours $${nes.map(n=>hex(n)).join(' $')}`;
  say('cmsg',warn.join(' '),warn.length);persist()}
function drawConv(){
  const {W,H,idx,nes}=conv,col=[$('tbg').checked?null:NP[pal[0]],...nes.map(n=>NP[n])];
  o1.width=W;o1.height=H;const c1=o1.getContext('2d'),im=c1.createImageData(W,H);
  for(let i=0;i<W*H;i++){const c=col[idx[i]];if(c){im.data.set(c,i*4);im.data[i*4+3]=255}}c1.putImageData(im,0,0);
  const z=Math.max(4,Math.floor(300/Math.max(W,H)));ov.width=W*z;ov.height=H*z;const c=ov.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(o1,0,0,W*z,H*z);
  c.strokeStyle='rgba(200,16,46,.55)';c.lineWidth=1;c.beginPath();for(let x=8;x<W;x+=8){c.moveTo(x*z+.5,0);c.lineTo(x*z+.5,H*z)}for(let y=8;y<H;y+=8){c.moveTo(0,y*z+.5);c.lineTo(W*z,y*z+.5)}c.stroke();ov.style.width=W*z+'px'}
['pmode','scale','fit','dither'].forEach(i=>$(i).onchange=convert);$('tbg').onchange=()=>conv&&drawConv();
$('copyOut').onclick=()=>conv&&copyImg(o1,'cmsg');
$('saveOut').onclick=async()=>{if(!conv)return;const r=await save('sprite.png',await pngBytes(o1));say('cmsg',...r)};
$('saveOutChr').onclick=async()=>{if(!conv)return;const t=tileList(conv,$('lay').value),out=new Uint8Array(t.length*16);t.forEach((b,i)=>out.set(b.bytes,i*16));const r=await save('sprite.chr',out);say('cmsg',...r)};
$('toSheet').onclick=()=>{if(!conv)return;tab('p2');say('smsg',`Sprite ready (${conv.W}×${conv.H}). Tap the tile where its top-left should go, then “Paste sprite here”.`)};

/* raw SNES tiles */
$('openRaw').onclick=()=>$('rawFile').click();$('openPal').onclick=()=>$('palFile').click();
$('rawFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;rawBuf=new Uint8Array(await f.arrayBuffer());say('rawInfo',`${f.name} · ${rawBuf.length.toLocaleString()} bytes`);decode()};
$('palFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;palBuf=new Uint8Array(await f.arrayBuffer());if(rawBuf)decode()};
function decode(){
  if(!rawBuf){say('rawInfo','Open a tile file first.',1);return}
  const bpp=+$('rawBpp').value,tw=Math.max(1,+$('rawW').value|0),n=Math.max(1,+$('rawN').value|0),off=phex($('rawOff').value),bpt=bpp*8,cols=1<<bpp,th=Math.ceil(n/tw);
  let pc=[];if(palBuf&&palBuf.length>=4){const base=bpp<8?(+$('palRow').value|0)*cols*2:0;for(let i=0;i<cols;i++){const j=base+i*2;const v=j+1<palBuf.length?palBuf[j]|palBuf[j+1]<<8:0;pc.push([(v&31)*8.23|0,(v>>5&31)*8.23|0,(v>>10&31)*8.23|0])}}
  else for(let i=0;i<cols;i++){const g=Math.round(i*255/(cols-1));pc.push([g,g,g])}
  const c=document.createElement('canvas');c.width=tw*8;c.height=th*8;const x2=c.getContext('2d'),im=x2.createImageData(c.width,c.height);
  for(let t=0;t<n;t++){const b=off+t*bpt;if(b+bpt>rawBuf.length)break;const tx=t%tw,ty=Math.floor(t/tw);
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){let v=0;for(let p=0;p<bpp;p++)v|=((rawBuf[b+(p>>1)*16+y*2+(p&1)]>>(7-x))&1)<<p;if(!v)continue;const i=((ty*8+y)*c.width+tx*8+x)*4;im.data.set(pc[v],i);im.data[i+3]=255}}
  x2.putImageData(im,0,0);setSrc(c,c.width,c.height,`Raw ${bpp}bpp tiles at $${hex(off,5)}`);key=null;keyText();convert()}
$('decode').onclick=decode;

/* ---------- tile sheet ---------- */
const sh=$('sh'),shx=sh.getContext('2d');
let rom=new Uint8Array(8192),romName='new.chr',chrStart=-1,off=0,rows=16,pal=[0x0F,0x00,0x10,0x30],target=0,undo=[],redo=[];
function checkpoint(){undo.push(rom.slice());if(undo.length>30)undo.shift();redo=[]}
function info(){
  const kb=(rom.length/1024).toFixed(rom.length<10240?1:0);let t=`${romName} · ${kb} KB · `;
  if(rom[0]===0x4E&&rom[1]===0x45&&rom[2]===0x53&&rom[3]===0x1A){const prg=rom[4],chr=rom[5];chrStart=chr?16+(rom[6]&4?512:0)+prg*16384:-1;
    t+=chr?`CHR-ROM: ${chr*8} KB starting at $${hex(chrStart,5)}.`:'This game uses CHR-RAM, so its tiles are stored inside the program data. Scrub through the file until they appear (they may also be compressed).'}
  else{chrStart=-1;t+='raw tile data.'}
  $('romInfo').textContent=t;$('toChr').hidden=chrStart<0;$('offR').max=Math.max(0,rom.length-16)}
async function openRom(f){if(!f)return;rom=new Uint8Array(await f.arrayBuffer());romName=f.name;undo=[];redo=[];info();setOff(chrStart>=0?chrStart:0);tab('p2');say('smsg','')}
$('openRom').onclick=()=>$('romFile').click();$('romFile').onchange=e=>{openRom(e.target.files[0]);e.target.value=''};
$('newChr').onclick=()=>{rom=new Uint8Array(8192);romName='new.chr';undo=[];redo=[];info();setOff(0)};
$('toChr').onclick=()=>setOff(chrStart);
function setOff(v){off=Math.max(0,Math.min(Math.max(0,rom.length-16),v|0));$('off').value=hex(off,5);$('offR').value=off;render()}
$('off').onchange=()=>setOff(phex($('off').value));$('offR').oninput=e=>setOff(+e.target.value);
$('steps').onclick=e=>{const s=e.target.dataset.s;if(s)setOff(off+ +s)};
$('rows').onchange=()=>{rows=+$('rows').value;render()};$('zoom').onchange=render;
function render(){
  sh.width=128;sh.height=rows*8;const im=shx.createImageData(128,rows*8),col=pal.map(i=>NP[i]);
  for(let t=0;t<rows*16;t++){const a=off+t*16,tx=t%16,ty=t>>4;if(a+16>rom.length)continue;
    for(let y=0;y<8;y++){const p0=rom[a+y],p1=rom[a+y+8];for(let x=0;x<8;x++){const v=(p0>>(7-x)&1)|((p1>>(7-x)&1)<<1),i=((ty*8+y)*128+tx*8+x)*4;im.data.set(col[v],i);im.data[i+3]=255}}}
  shx.putImageData(im,0,0);sh.style.width=128*+$('zoom').value+'px';box();persist()}
let shSel=null,shDrag=null;
function box(){const b=$('tgtBox'),s=shSel||{x:target%16,y:target>>4,w:1,h:1};b.style.display=s.y<rows?'block':'none';b.style.left=s.x/16*100+'%';b.style.top=s.y/rows*100+'%';b.style.width=s.w/16*100+'%';b.style.height=Math.min(s.h,rows-s.y)/rows*100+'%'}
function tileAt(e){const r=sh.getBoundingClientRect();return Math.max(0,Math.min(15,Math.floor((e.clientX-r.left)/r.width*16)))+Math.max(0,Math.min(rows-1,Math.floor((e.clientY-r.top)/r.height*rows)))*16}
function selFrom(a,b){const x=Math.min(a%16,b%16),y=Math.min(a>>4,b>>4);return{x,y,w:Math.abs(a%16-b%16)+1,h:Math.abs((a>>4)-(b>>4))+1}}
sh.addEventListener('pointerdown',e=>{target=tileAt(e);shDrag=target;shSel={x:target%16,y:target>>4,w:1,h:1};sh.setPointerCapture(e.pointerId);$('tgt').value=hex(target);box();
  $('hov').textContent=`Paste target: tile $${hex(target)} · file offset $${hex(off+target*16,5)}`});
sh.addEventListener('pointermove',e=>{const t=tileAt(e);if(shDrag==null){$('hov').textContent=`Tile $${hex(t)} · file offset $${hex(off+t*16,5)}`;return}
  shSel=selFrom(shDrag,t);box();$('hov').textContent=`Selected ${shSel.w}×${shSel.h} tiles from tile $${hex(shSel.y*16+shSel.x)} (paste target $${hex(target)})`});
sh.addEventListener('pointerup',()=>{shDrag=null});
$('tgt').onchange=()=>{target=Math.max(0,Math.min(rows*16-1,phex($('tgt').value)));shSel=null;box()};

/* palette */
let edit=1;
function drawPal(){$('sws').innerHTML=pal.map((p,i)=>`<button class="sw${i===edit?' on':''}" data-i="${i}" style="background:#${NPH[p]};color:${lum(NP[p])>128?'#000':'#fff'}">$${hex(p)}</button>`).join('');$('palTxt').value=pal.map(p=>hex(p)).join(' ')}
$('sws').onclick=e=>{const b=e.target.closest('.sw');if(!b)return;edit=+b.dataset.i;$('picker').classList.add('open');drawPal()};
$('picker').innerHTML=NPH.map((h,i)=>`<button data-c="${i}" title="$${hex(i)}" aria-label="NES colour ${hex(i)}" style="background:#${h}"></button>`).join('');
$('picker').onclick=e=>{const c=e.target.dataset.c;if(c==null)return;pal[edit]=+c;$('picker').classList.remove('open');palChanged()};
$('palTxt').onchange=()=>{const v=$('palTxt').value.split(/[\s,$]+/).filter(Boolean).map(phex);if(v.length>=4){pal=v.slice(0,4).map(n=>n&63);palChanged()}else drawPal()};
function palChanged(){drawPal();render();if(conv){$('pmode').value==='sheet'?convert():drawConv()}}

/* aseprite round trip */
const base=()=>romName.replace(/\.[^.]+$/,'');
$('saveSheet').onclick=async()=>{const r=await save(`${base()}_${hex(off,5)}.png`,await pngBytes(sh));say('smsg',...r)};
$('copySheet').onclick=()=>copyImg(sh,'smsg');
$('impBtn').onclick=()=>$('impFile').click();
$('impFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const u=URL.createObjectURL(f),im=new Image();
  im.onload=()=>{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d');x.drawImage(im,0,0);importPNG(x.getImageData(0,0,c.width,c.height));URL.revokeObjectURL(u)};im.src=u};
function importPNG(img){
  const {width:w,height:h,data:d}=img,tpr=Math.floor(w/8),th=Math.floor(h/8);if(!tpr||!th){say('smsg','Image is smaller than one 8×8 tile.',1);return}
  let map;
  if($('imode').value==='bright'){const ls=[];for(let i=0;i<d.length;i+=4)if(d[i+3]>=128)ls.push(lum([d[i],d[i+1],d[i+2]]));const lo=Math.min(...ls,0),hi=Math.max(...ls,1);
    map=i=>d[i+3]<128?0:Math.min(3,Math.floor((lum([d[i],d[i+1],d[i+2]])-lo)/(hi-lo+1e-6)*4))}
  else{const col=pal.map(p=>NP[p]);map=i=>{if(d[i+3]<128)return 0;let bi=0,bd=1e12;col.forEach((c,k)=>{const v=d2(c,d[i],d[i+1],d[i+2]);if(v<bd){bd=v;bi=k}});return bi}}
  checkpoint();
  let changed=0,skipped=0;const idx=new Uint8Array(tpr*8*th*8),W=tpr*8;
  for(let y=0;y<th*8;y++)for(let x=0;x<W;x++)idx[y*W+x]=map((y*w+x)*4);
  for(let ty=0;ty<th;ty++)for(let tx=0;tx<tpr;tx++){const a=off+(ty*tpr+tx)*16;if(a+16>rom.length){skipped++;continue}const b=encTile(idx,W,tx,ty);
    if(b.some((v,i)=>v!==rom[a+i]))changed++;rom.set(b,a)}
  render();say('smsg',`Imported ${tpr*th} tiles at $${hex(off,5)}: ${changed} changed${skipped?`, ${skipped} past end of file skipped`:''}. Save the edited file when you’re happy.`)}

/* paste converted sprite */
function tileList(cv,lay){const tw=cv.W/8,th=cv.H/8,out=[];
  for(let ty=0;ty<th;ty++)for(let tx=0;tx<tw;tx++){const pos=lay==='816'?((ty>>1)*tw+tx)*2+(ty&1):ty*16+tx,seq=lay==='816'?pos:ty*tw+tx;out.push({tx,ty,pos,seq,bytes:encTile(cv.idx,cv.W,tx,ty)})}
  if(lay==='816')out.sort((a,b)=>a.pos-b.pos);return out}
$('paste').onclick=()=>{
  if(!conv){say('smsg','Convert a sprite on the first tab first.',1);return}
  const lay=$('lay').value,list=tileList(conv,lay);checkpoint();let n=0,cut=0;
  for(const t of list){if(lay==='grid'&&(target%16)+t.tx>=16){cut++;continue}const a=off+(target+t.pos)*16;if(a+16>rom.length){cut++;continue}rom.set(t.bytes,a);n++}
  render();say('smsg',`Pasted ${n} tiles starting at tile $${hex(target)} (file offset $${hex(off+target*16,5)})${cut?`; ${cut} would go past the sheet edge and were skipped`:''}.`,cut>0)};
function undoSheet(){if(!undo.length){say('smsg','Nothing to undo.');return}redo.push(rom);rom=undo.pop();render();say('smsg','Undone.')}
function redoSheet(){if(!redo.length){say('smsg','Nothing to redo.');return}undo.push(rom);rom=redo.pop();render();say('smsg','Redone.')}
$('undo').onclick=undoSheet;$('redo').onclick=redoSheet;
$('saveRom').onclick=async()=>{const n=romName.replace(/(\.[^.]+)?$/,m=>'-edited'+(m||'.chr'));const r=await save(n,rom.slice());say('smsg',...r)};
$('savePage').onclick=async()=>{const r=await save(`${base()}_${hex(off,5)}.chr`,rom.slice(off,Math.min(rom.length,off+rows*256)));say('smsg',...r)};

/* ---------- NES → SNES ---------- */
const ov3=$('ov3'),o3=document.createElement('canvas');
let rs=null,sfc=null,sfcName='',sfcHdr=0,sfcUndo=[];
const to15=c=>(c[0]>>3)|(c[1]>>3)<<5|(c[2]>>3)<<10;
const from15=v=>[v&31,v>>5&31,v>>10&31].map(x=>x<<3|x>>2);
const snap=c=>from15(to15(c));
const chex=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
function fromSheet(){
  const s=shSel||{x:target%16,y:target>>4,w:1,h:1},W=s.w*8,H=s.h*8,idx=new Uint8Array(W*H);
  for(let ty=0;ty<s.h;ty++)for(let tx=0;tx<s.w;tx++){const a=off+((s.y+ty)*16+s.x+tx)*16;if(a+16>rom.length)continue;
    for(let y=0;y<8;y++)for(let x=0;x<8;x++)idx[(ty*8+y)*W+tx*8+x]=(rom[a+y]>>(7-x)&1)|((rom[a+y+8]>>(7-x)&1)<<1)}
  rs={W,H,idx,cols:pal.map(p=>snap(NP[p])),src:`${s.w}×${s.h} NES tiles from tile $${hex(s.y*16+s.x)} at offset $${hex(off+(s.y*16+s.x)*16,5)}`};
  render3();tab('p3');say('nmsg','')}
$('fromSheet').onclick=fromSheet;$('selToSnes').onclick=fromSheet;
$('openN').onclick=()=>$('nFile').click();
$('nFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const u=URL.createObjectURL(f),im=new Image();
  im.onload=()=>{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d');x.drawImage(im,0,0);fromPNG(x.getImageData(0,0,c.width,c.height),f.name);URL.revokeObjectURL(u)};im.src=u};
function fromPNG(img,name){
  const {width:w,height:h,data:d}=img;if(w>256||h>256){say('nmsg','That image is bigger than 256×256. Crop it to the sprite first.',1);return}
  let alpha=false;for(let i=3;i<d.length;i+=4)if(d[i]<250){alpha=true;break}
  const key=alpha?null:[d[0],d[1],d[2]],px=[];
  for(let i=0;i<d.length;i+=4)px.push(d[i+3]<128||(key&&d[i]===key[0]&&d[i+1]===key[1]&&d[i+2]===key[2])?null:[d[i],d[i+1],d[i+2]]);
  const u=new Map();for(const p of px)if(p)u.set(p.join(),p);
  let C=u.size<=15?[...u.values()]:pickK(px,15);C=C.map(c=>c.map(Math.round)).sort((a,b)=>lum(a)-lum(b));
  const W=Math.ceil(w/8)*8,H=Math.ceil(h/8)*8,idx=new Uint8Array(W*H);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=px[y*w+x];if(!p)continue;let bi=0,bd=1e12;C.forEach((c,i)=>{const v=d2(c,...p);if(v<bd){bd=v;bi=i}});idx[y*W+x]=bi+1}
  rs={W,H,idx,cols:[key||[0,0,0],...C].map(snap),src:name+(u.size>15?` (reduced from ${u.size} colours to 15)`:'')};render3();say('nmsg','')}
function usedMax(){let m=0;for(const v of rs.idx)if(v>m)m=v;return m}
function render3(){
  if(!rs)return;const {W,H,idx,cols}=rs,bpp=+$('sbpp').value;
  o3.width=W;o3.height=H;const c1=o3.getContext('2d'),im=c1.createImageData(W,H);
  for(let i=0;i<W*H;i++){const v=val(idx[i]);if(!v)continue;im.data.set(cols[v],i*4);im.data[i*4+3]=255}c1.putImageData(im,0,0);
  const z=Math.max(4,Math.floor(320/Math.max(W,H)));ov3.width=W*z;ov3.height=H*z;const c=ov3.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(o3,0,0,W*z,H*z);
  c.strokeStyle='rgba(200,16,46,.55)';c.beginPath();for(let x=8;x<W;x+=8){c.moveTo(x*z+.5,0);c.lineTo(x*z+.5,H*z)}for(let y=8;y<H;y+=8){c.moveTo(0,y*z+.5);c.lineTo(W*z,y*z+.5)}c.stroke();ov3.style.width=W*z+'px';
  $('cap3').textContent=rs.src;
  $('cws').innerHTML=cols.map((col,i)=>`<label class="cw"><input type="color" data-i="${i}" value="${chex(col)}" aria-label="Palette colour ${i}"><span>${i?'$'+hex(to15(col),4):'clear'}</span></label>`).join('');
  const tiles=(W/8)*(H/8),bpt=bpp*8,n=usedMax(),warn=bpp===2&&n>3?' · More than 3 colours: extra colours are merged in 2bpp. Switch to 4bpp to keep them.':'';
  persist();$('st3').textContent=`${W}×${H} px · ${tiles} tiles · ${binBytes().length} bytes of ${bpp}bpp data · ${cols.length-1} colours${warn}`}
function val(v){if(+$('sbpp').value===4||v<=3)return v;const c=rs.cols[v];let bi=1,bd=1e12;for(let i=1;i<=3&&i<rs.cols.length;i++){const d=d2(rs.cols[i],...c);if(d<bd){bd=d;bi=i}}return bi}
$('cws').addEventListener('input',e=>{const i=e.target.dataset.i;if(i==null)return;const h=e.target.value;rs.cols[+i]=snap([1,3,5].map(k=>parseInt(h.slice(k,k+2),16)));render3()});
$('addCol').onclick=()=>{if(!rs)return;if(rs.cols.length>=16){say('nmsg','A SNES 4bpp palette holds 16 colours (15 plus transparent).',1);return}
  rs.cols.push([248,248,248]);render3();say('nmsg',`Added colour ${rs.cols.length-1}. Paint it into the sprite in Aseprite, then open the PNG here to use it.`)};
['sbpp','slay'].forEach(i=>$(i).onchange=render3);
function encSnes(tx,ty,bpp){const o=new Uint8Array(bpp*8),{W,idx}=rs;for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=val(idx[(ty*8+y)*W+tx*8+x]);for(let p=0;p<bpp;p++)if(v>>p&1)o[(p>>1)*16+y*2+(p&1)]|=0x80>>x}return o}
function tiles3(){const bpp=+$('sbpp').value,tw=rs.W/8,th=rs.H/8,grid=$('slay').value==='grid',out=[];
  for(let ty=0;ty<th;ty++)for(let tx=0;tx<tw;tx++)out.push({pos:grid?ty*16+tx:ty*tw+tx,bytes:encSnes(tx,ty,bpp)});return out}
function binBytes(){const bpt=+$('sbpp').value*8,t=tiles3(),n=Math.max(...t.map(x=>x.pos))+1,o=new Uint8Array(n*bpt);t.forEach(x=>o.set(x.bytes,x.pos*bpt));return o}
function palBytes(){const n=+$('sbpp').value===4?16:4,o=new Uint8Array(n*2);for(let i=1;i<n&&i<rs.cols.length;i++){const v=to15(rs.cols[i]);o[i*2]=v&255;o[i*2+1]=v>>8}return o}
$('saveBin').onclick=async()=>{if(!rs)return;const r=await save(`sprite-${$('sbpp').value}bpp.bin`,binBytes());say('nmsg',...r)};
$('savePal').onclick=async()=>{if(!rs)return;const r=await save('sprite.pal',palBytes());say('nmsg',...r)};
$('copyPal').onclick=async()=>{if(!rs)return;const p=palBytes(),w=[];for(let i=0;i<p.length;i+=2)w.push('$'+hex(p[i]|p[i+1]<<8,4));
  try{await navigator.clipboard.writeText('dw '+w.join(', '));say('nmsg','Copied: dw '+w.join(', '))}catch(e){say('nmsg','dw '+w.join(', '))}};
$('copy3').onclick=()=>rs&&copyImg(o3,'nmsg');
$('save3').onclick=async()=>{if(!rs)return;const r=await save('sprite-snes.png',await pngBytes(o3));say('nmsg',...r)};
$('openSfc').onclick=()=>$('sfcFile').click();
$('sfcFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;sfc=new Uint8Array(await f.arrayBuffer());sfcName=f.name;sfcUndo=[];sfcHdr=sfc.length%1024===512?512:0;
  say('sfcInfo',`${f.name} · ${(sfc.length/1024).toFixed(0)} KB${sfcHdr?' · has a 512-byte copier header (offsets skip it)':''}`)};
$('insSfc').onclick=()=>{if(!rs)return;if(!sfc){say('nmsg','Open a SNES file first.',1);return}
  const bpt=+$('sbpp').value*8,a0=phex($('sOff').value)+sfcHdr;let n=0,cut=0;sfcUndo.push(sfc.slice());if(sfcUndo.length>10)sfcUndo.shift();
  for(const t of tiles3()){const a=a0+t.pos*bpt;if(a+bpt>sfc.length){cut++;continue}sfc.set(t.bytes,a);n++}
  say('nmsg',`Wrote ${n} tiles at $${hex(a0-sfcHdr,6)}${cut?`; ${cut} went past the end of the file and were skipped`:''}. Colours go in the game’s palette (CGRAM) separately: use the .pal file or the copied hex.`,cut>0)};
$('undoSfc').onclick=()=>{if(!sfcUndo.length){say('nmsg','Nothing to undo.');return}sfc=sfcUndo.pop();say('nmsg','Undone.')};
$('saveSfc').onclick=async()=>{if(!sfc){say('nmsg','Open a SNES file first.',1);return}const r=await save(sfcName.replace(/(\.[^.]+)?$/,m=>'-edited'+(m||'.sfc')),sfc.slice());say('nmsg',...r)};

/* sample sprite (made up) */
const S=["......kkkk......",".....kggggk.....","......kggk......","......kbbk......",".....kbBBbk.....","....kbBwwBbk....","...kbBwBBBBbk...","..kbBBBrrBBBbk..","..kbBBrRRrBBbk..","..kbBBrRwrBBbk..","..kbBBBrrBBBbk..","..kbbBBBBBBbbk..","...kbbbBBbbbk...","....kkbbbbkk....","......kkkk......","................"];
const SC={k:'#201828',g:'#a0a0b0',b:'#3858a8',B:'#78a8f8',w:'#f8f8f8',r:'#d83838',R:'#f87858'};
const dc=document.createElement('canvas');dc.width=dc.height=16;const dx=dc.getContext('2d');
S.forEach((r,y)=>[...r].forEach((ch,x)=>{if(SC[ch]){dx.fillStyle=SC[ch];dx.fillRect(x,y,1,1)}}));
loading=true;drawPal();info();render();setSrc(dc,16,16,'Sample sprite (made up for this demo)');
rs={W:conv.W,H:conv.H,idx:conv.idx.slice(),cols:[NP[pal[0]],...conv.nes.map(n=>NP[n])].map(snap),src:'Sample: the converted NES sprite from the first tab'};render3();loading=false;
/* ---------- indexed PNG (Aseprite opens it with the exact palette) ---------- */
async function deflate(bytes){
  if(typeof CompressionStream==='undefined')throw Error('This browser cannot build indexed PNGs. Use Save PNG instead.');
  const s=new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer())}
function chunk(type,data){
  const t=new TextEncoder().encode(type),out=new Uint8Array(12+data.length),v=new DataView(out.buffer);
  v.setUint32(0,data.length);out.set(t,4);out.set(data,8);const c=new Uint8Array(4+data.length);c.set(t);c.set(data,4);v.setUint32(8+data.length,crc(c));return out}
/* w×h indices (0..n-1) and n RGB colours; index 0 is see-through when clear0 */
async function indexedPNG(w,h,idx,cols,clear0=true){
  const n=Math.max(2,cols.length),depth=n<=2?1:n<=4?2:n<=16?4:8,per=8/depth,stride=Math.ceil(w/per),raw=new Uint8Array((stride+1)*h);
  for(let y=0;y<h;y++){const r=y*(stride+1)+1;for(let x=0;x<w;x++){const v=idx[y*w+x]&((1<<depth)-1);raw[r+Math.floor(x/per)]|=v<<(8-depth*(x%per+1))}}
  const ihdr=new Uint8Array(13),hv=new DataView(ihdr.buffer);hv.setUint32(0,w);hv.setUint32(4,h);ihdr[8]=depth;ihdr[9]=3;
  const plte=new Uint8Array(cols.length*3);cols.forEach((c,i)=>plte.set(c.map(v=>Math.max(0,Math.min(255,Math.round(v)))),i*3));
  const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',ihdr),chunk('PLTE',plte)];
  if(clear0)parts.push(chunk('tRNS',Uint8Array.of(0)));
  parts.push(chunk('IDAT',await deflate(raw)),chunk('IEND',new Uint8Array(0)));
  const out=new Uint8Array(parts.reduce((s,p)=>s+p.length,0));let o=0;for(const p of parts){out.set(p,o);o+=p.length}return out}
/* any RGBA picture with up to 256 colours (transparent pixels become index 0) */
async function indexedFromRGBA(w,h,rgba){
  const cols=[[0,0,0]],map=new Map(),idx=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++){if(rgba[i*4+3]<128)continue;const k=rgba[i*4]<<16|rgba[i*4+1]<<8|rgba[i*4+2];let v=map.get(k);
    if(v===undefined){if(cols.length>=256)throw Error('More than 255 colours: save a normal PNG instead.');v=cols.length;map.set(k,v);cols.push([rgba[i*4],rgba[i*4+1],rgba[i*4+2]])}idx[i]=v}
  return indexedPNG(w,h,idx,cols,true)}
window.ForgePNG=Object.freeze({indexed:indexedPNG,fromRGBA:indexedFromRGBA,save});

$('saveOutIdx').onclick=async()=>{if(!conv)return;try{const cols=[NP[pal[0]],...conv.nes.map(n=>NP[n])];
  const r=await save('sprite-nes-indexed.png',await indexedPNG(conv.W,conv.H,conv.idx,cols,true));say('cmsg',r[0]+' · opens in Aseprite as an indexed sprite with these 4 colours.',r[1])}catch(e){say('cmsg',e.message,1)}};
$('saveSheetIdx').onclick=async()=>{try{const W=128,H=rows*8,idx=new Uint8Array(W*H);
  for(let t=0;t<rows*16;t++){const a=off+t*16,tx=t%16,ty=t>>4;if(a+16>rom.length)continue;
    for(let y=0;y<8;y++)for(let x=0;x<8;x++)idx[(ty*8+y)*W+tx*8+x]=(rom[a+y]>>(7-x)&1)|((rom[a+y+8]>>(7-x)&1)<<1)}
  const r=await save(`${base()}_${hex(off,5)}-indexed.png`,await indexedPNG(W,H,idx,pal.map(p=>NP[p]),false));
  say('smsg',r[0]+' · edit it in Aseprite (Indexed mode keeps the 4 colours), then use Import edited PNG.',r[1])}catch(e){say('smsg',e.message,1)}};
$('save3Idx').onclick=async()=>{if(!rs)return;try{const n=+$('sbpp').value===4?16:4,idx=rs.idx.map(v=>val(v));
  const r=await save(`sprite-snes-${$('sbpp').value}bpp-indexed.png`,await indexedPNG(rs.W,rs.H,idx,rs.cols.slice(0,n),true));say('nmsg',r[0]+' · opens in Aseprite with the SNES palette.',r[1])}catch(e){say('nmsg',e.message,1)}};

/* ---------- palette presets ---------- */
/* Starting points; check them against the game. Your own presets are kept in this browser. */
const BUILT=[
  {n:'Greyscale (YY-CHR default)',p:[0x0F,0x00,0x10,0x30]},
  {n:'Zelda I · Link',p:[0x0F,0x29,0x27,0x17]},
  {n:'Zelda I · red items',p:[0x0F,0x16,0x27,0x30]},
  {n:'Zelda I · blue items',p:[0x0F,0x02,0x22,0x30]},
  {n:'Metroid · Samus',p:[0x0F,0x16,0x1A,0x27]},
];
const PK='sprite-forge-quick-presets';
let mine=[];try{const v=JSON.parse(localStorage.getItem(PK)||'[]');if(Array.isArray(v))mine=v.filter(x=>x&&typeof x.n==='string'&&Array.isArray(x.p)&&x.p.length===4)}catch(e){}
function presets(){const sel=$('preset'),cur=pal.map(p=>hex(p)).join(' ');
  const opt=(x,g,i)=>`<option value="${g}:${i}"${x.p.map(p=>hex(p)).join(' ')===cur?' selected':''}>${x.n.replace(/[<&"]/g,'')} · ${x.p.map(p=>hex(p)).join(' ')}</option>`;
  sel.innerHTML='<option value="">Choose a preset…</option><optgroup label="Games">'+BUILT.map((x,i)=>opt(x,'b',i)).join('')+'</optgroup>'+(mine.length?'<optgroup label="My presets">'+mine.map((x,i)=>opt(x,'m',i)).join('')+'</optgroup>':'');
  $('delPreset').disabled=!sel.value.startsWith('m:')}
$('preset').onchange=()=>{const [g,i]=$('preset').value.split(':');const x=(g==='b'?BUILT:mine)[+i];if(x){pal=x.p.map(n=>n&63);palChanged()}$('delPreset').disabled=g!=='m'};
$('savePreset').onclick=()=>{const n=(window.prompt('Name this palette preset',romName.replace(/\.[^.]+$/,''))||'').trim().slice(0,40);if(!n)return;
  mine=mine.filter(x=>x.n!==n);mine.push({n,p:pal.slice()});try{localStorage.setItem(PK,JSON.stringify(mine))}catch(e){}presets();say('smsg',`Saved preset “${n}”.`)};
$('delPreset').onclick=()=>{const v=$('preset').value;if(!v.startsWith('m:'))return;mine.splice(+v.slice(2),1);try{localStorage.setItem(PK,JSON.stringify(mine))}catch(e){}presets()};
const drawPal0=drawPal;drawPal=function(){drawPal0();presets()};

/* ---------- hand-off to the full editor ---------- */
$('toEditor').onclick=async()=>{
  const E=window.ForgeEditor,W=window.ForgeWorkspace;if(!E||!E.openImage||!W){say('cmsg','The full editor is still loading.',1);return}
  const s=sel||{x:0,y:0,w:sc.width,h:sc.height},c=document.createElement('canvas');c.width=s.w;c.height=s.h;
  const g=c.getContext('2d'),im=sx.getImageData(s.x,s.y,s.w,s.h);
  if(key)for(let i=0;i<im.data.length;i+=4)if(Math.abs(im.data[i]-key[0])+Math.abs(im.data[i+1]-key[1])+Math.abs(im.data[i+2]-key[2])<=24)im.data[i+3]=0;
  g.putImageData(im,0,0);const b=await new Promise(r=>c.toBlob(r,'image/png'));
  try{W.show('editor');await E.openImage(new File([b],($('srcCap').textContent||'sprite').replace(/\.[a-z]+$/i,'').replace(/[^\w.-]+/g,'-').slice(0,40)+'.png',{type:'image/png'}))}catch(e){say('cmsg',e.message,1)}};

/* ---------- paste button (for iPad and phones, where Ctrl+V isn't handy) ---------- */
$('pasteBtn').onclick=async()=>{try{if(!navigator.clipboard?.read)throw 0;for(const it of await navigator.clipboard.read()){const t=it.types.find(x=>x.startsWith('image/'));if(t){const b=await it.getType(t);loadImg(new File([b],'Pasted image',{type:t}));return}}say('cmsg','No picture in the clipboard. Copy one first.',1)}
  catch(e){say('cmsg','This browser won’t let the page read the clipboard. Long-press the page and choose Paste, or press Ctrl+V.',1)}};

/* ---------- keyboard: undo / redo for the tile sheet ---------- */
document.addEventListener('keydown',e=>{
  if(window.ForgeWorkspace?.current!=='quick'||curTab!=='p2')return;
  const t=document.activeElement?.tagName;if(t==='INPUT'||t==='TEXTAREA'||t==='SELECT')return;
  const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(mod&&k==='z'){e.preventDefault();e.shiftKey?redoSheet():undoSheet()}else if(mod&&k==='y'){e.preventDefault();redoSheet()}});

/* ---------- remember the session (this browser only) ---------- */
const DB='sprite-forge-quick',ST='state';
function db(){return new Promise((ok,no)=>{if(typeof indexedDB==='undefined')return no(Error('no storage'));const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(ST);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})}
async function idb(mode,fn){const d=await db();return new Promise((ok,no)=>{const t=d.transaction(ST,mode),r=fn(t.objectStore(ST));t.oncomplete=()=>{d.close();ok(r&&r.result)};t.onerror=()=>{d.close();no(t.error)}})}
let timer=0,userTouched=false;
persist=()=>{if(loading)return;userTouched=true;clearTimeout(timer);timer=setTimeout(async()=>{try{
  const img=await new Promise(r=>sc.toBlob(r,'image/png'));
  const s={v:1,when:Date.now(),tab:curTab,img,cap:$('srcCap').textContent,key,sel,
    set:Object.fromEntries(['pmode','scale','fit','dither','tbg','rows','zoom','lay','sbpp','slay','imode'].map(i=>[i,$(i).type==='checkbox'?$(i).checked:$(i).value])),
    rom,romName,off,pal,target,rs:rs&&{W:rs.W,H:rs.H,idx:rs.idx,cols:rs.cols,src:rs.src}};
  await idb('readwrite',o=>o.put(s,'last'))}catch(e){}},600)};
async function saved(){try{return await idb('readonly',o=>o.get('last'))}catch(e){return null}}
async function restore(){
  const s=await saved();if(!s||s.v!==1)return false;loading=true;
  try{for(const [i,v] of Object.entries(s.set||{})){if(!$(i))continue;if($(i).type==='checkbox')$(i).checked=!!v;else $(i).value=v}
    rows=+$('rows').value;rom=s.rom instanceof Uint8Array?s.rom:new Uint8Array(8192);romName=s.romName||'new.chr';pal=Array.isArray(s.pal)?s.pal:pal;target=s.target|0;undo=[];redo=[];
    info();drawPal();setOff(s.off|0);
    if(s.img){const u=URL.createObjectURL(s.img),im=new Image();im.src=u;await im.decode();setSrc(im,im.naturalWidth,im.naturalHeight,s.cap||'Restored image');URL.revokeObjectURL(u);
      key=s.key||null;keyText();sel=s.sel||null;drawSel();convert()}
    if(s.rs){rs={...s.rs};render3()}
    tab(s.tab||'p1');return true}finally{loading=false}}
async function clear(){try{await idb('readwrite',o=>o.delete('last'))}catch(e){}}

window.ForgeQuick=Object.freeze({
  loadImage(f){tab('p1');loadImg(f)},
  openFile(f){return openRom(f)},
  openPNGForSnes(f){tab('p3');$('nFile').onchange({target:{files:[f],set value(v){}}})},
  tab,get tab_(){return curTab},
  saved,restore,clear,get touched(){return userTouched}
});
presets();

})();
