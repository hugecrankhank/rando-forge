'use strict';
const ForgeCore = (function core(hexes){
const NES=hexes.map(h=>parseInt(h,16)),valid=NES.map((_,i)=>i).filter(i=>i%16<13||i===15||i===45);
const rgb=c=>[c>>16&255,c>>8&255,c&255],word=c=>{const [r,g,b]=rgb(c);return Math.round(r*31/255)|(Math.round(g*31/255)<<5)|(Math.round(b*31/255)<<10)},fromWord=w=>{const [r,g,b]=[w&31,w>>5&31,w>>10&31].map(v=>Math.round(v*255/31));return r<<16|g<<8|b};
const dist=(a,b)=>{const x=rgb(a),y=rgb(b);return 2*(x[0]-y[0])**2+4*(x[1]-y[1])**2+3*(x[2]-y[2])**2};
function near(c,p,start=0){let i=start,d=Infinity;for(let j=start;j<p.length;j++){const e=dist(c,p[j]);if(e<d){d=e;i=j}}return i}
function colors(values,nes,limit){const hist=new Map();for(const v of values)if(v!==null){const c=nes?v:fromWord(word(v));hist.set(c,(hist.get(c)||0)+1)}const pts=[...hist],pool=nes?[...new Set(valid.map(i=>NES[i]))]:pts.map(p=>p[0]),chosen=[],errors=pts.map(()=>Infinity);
if(pts.length)for(let k=0;k<Math.min(limit,pool.length);k++){let best=null,score=Infinity;for(const c of pool){if(chosen.includes(c))continue;let n=0;for(let j=0;j<pts.length;j++)n+=Math.min(errors[j],dist(c,pts[j][0]))*pts[j][1];if(n<score){score=n;best=c}}chosen.push(best);for(let j=0;j<pts.length;j++)errors[j]=Math.min(errors[j],dist(best,pts[j][0]))}
while(chosen.length<limit)chosen.push(chosen[0]??0);return [0,...chosen]}
function convert(values,w,h,nes,multi=false){if(![w,h].every(n=>Number.isInteger(n)&&n>=8&&n<=32&&n%8===0)||values.length!==w*h)throw Error("Invalid frame");const palettes=[colors(values,nes,nes?3:15)],banks=[],pixels=Array(w*h).fill(0);for(let ty=0;ty<h;ty+=8)for(let tx=0;tx<w;tx+=8){const t=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++)t.push(values[(ty+y)*w+tx+x]);let bank=0;if(nes&&multi&&t.some(c=>c!==null)){const candidate=colors(t,true,3),score=p=>t.reduce((s,c)=>s+(c===null?0:dist(c,p[near(c,p,1)])),0);let best=score(palettes[0]);for(let k=1;k<palettes.length;k++){const e=score(palettes[k]);if(e<best){best=e;bank=k}}if(palettes.length<4&&score(candidate)<best){bank=palettes.length;palettes.push(candidate)}}banks.push(bank);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const c=t[y*8+x];pixels[(ty+y)*w+tx+x]=c===null?0:near(c,palettes[bank],1)}}return {w,h,nes,palettes,banks,pixels}}
function encode(s){const bpp=s.nes?2:4,b=new Uint8Array(s.w*s.h*bpp/8);let pos=0;for(let ty=0;ty<s.h;ty+=8)for(let tx=0;tx<s.w;tx+=8){for(let y=0;y<8;y++)for(let x=0;x<8;x++){const n=s.pixels[(ty+y)*s.w+tx+x];for(let p=0;p<bpp;p++)if(n>>p&1)b[pos+(s.nes?p*8+y:(p>>1)*16+y*2+(p&1))]|=128>>x}pos+=bpp*8}return b}
function decode(b,w,h,nes){const bpp=nes?2:4,pixels=Array(w*h).fill(0);if(b.length<w*h*bpp/8)throw Error("Not enough tile bytes");let pos=0;for(let ty=0;ty<h;ty+=8)for(let tx=0;tx<w;tx+=8){for(let y=0;y<8;y++)for(let x=0;x<8;x++){let n=0;for(let p=0;p<bpp;p++)n|=(b[pos+(nes?p*8+y:(p>>1)*16+y*2+(p&1))]>>(7-x)&1)<<p;pixels[(ty+y)*w+tx+x]=n}pos+=bpp*8}return pixels}
function paletteBytes(s){return Uint8Array.from(s.palettes.flatMap((p,k)=>p.flatMap((c,i)=>{if(s.nes){const original=s.paletteCodes?.[k]?.[i];return [i===0?15:Number.isInteger(original)&&original>=0&&original<64&&NES[original]===c?original:valid.reduce((best,j)=>dist(c,NES[j])<dist(c,NES[best])?j:best,15)];}const n=i===0?0:word(c);return [n&255,n>>8]})))}
function check(s){return !!s&&[s.w,s.h].every(n=>Number.isInteger(n)&&n>=8&&n<=32&&n%8===0)&&typeof s.nes==="boolean"&&Array.isArray(s.palettes)&&s.palettes.length>=1&&s.palettes.length<=(s.nes?4:1)&&s.palettes.every(p=>Array.isArray(p)&&p.length===(s.nes?4:16)&&p.every((c,i)=>Number.isInteger(c)&&c>=0&&c<=0xffffff&&(i===0||(s.nes?valid.some(n=>NES[n]===c):fromWord(word(c))===c))))&&Array.isArray(s.banks)&&s.banks.length===s.w*s.h/64&&s.banks.every(n=>Number.isInteger(n)&&n>=0&&n<s.palettes.length)&&Array.isArray(s.pixels)&&s.pixels.length===s.w*s.h&&s.pixels.every(n=>Number.isInteger(n)&&n>=0&&n<(s.nes?4:16))}
// Rotate an RGBA rectangle in place-sized output around its pixel-grid center.
// Inverse nearest-neighbor sampling produces no blended colors. Fit mode
// shrinks only when the visible rotated bounds would exceed the canvas.
function rotateRGBA(p,steps,fit=true){
 if(!p||![p.w,p.h].every(n=>Number.isInteger(n)&&n>0&&n<=1280)||!(p.rgba instanceof Uint8ClampedArray)||p.rgba.length!==p.w*p.h*4||!Number.isInteger(steps))throw Error("Invalid rotation image or angle");
 const w=p.w,h=p.h,turn=((steps%8)+8)%8;
 if(!turn)return {w,h,rgba:p.rgba.slice(),factor:1,mayClip:false};
 const cos=[1,Math.SQRT1_2,0,-Math.SQRT1_2,-1,-Math.SQRT1_2,0,Math.SQRT1_2][turn],sin=[0,Math.SQRT1_2,1,Math.SQRT1_2,0,-Math.SQRT1_2,-1,-Math.SQRT1_2][turn];
 let l=w,t=h,r=-1,b=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(p.rgba[(y*w+x)*4+3]){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y)}
 if(r<l)return {w,h,rgba:p.rgba.slice(),factor:1,mayClip:false};
 const cx=w/2,cy=h/2;
 let extentX=0,extentY=0;
 for(const x of [l-cx,r+1-cx])for(const y of [t-cy,b+1-cy]){extentX=Math.max(extentX,Math.abs(cos*x-sin*y));extentY=Math.max(extentY,Math.abs(sin*x+cos*y))}
 const needed=Math.min(1,cx/extentX,cy/extentY),factor=fit?needed:1,rgba=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const dx=(x+.5-cx)/factor,dy=(y+.5-cy)/factor;
   const sx=Math.floor(cos*dx+sin*dy+cx+1e-9),sy=Math.floor(-sin*dx+cos*dy+cy+1e-9);
   if(sx>=0&&sy>=0&&sx<w&&sy<h){const at=(sy*w+sx)*4;rgba.set(p.rgba.subarray(at,at+4),(y*w+x)*4)}
 }
 return {w,h,rgba,factor,mayClip:!fit&&needed<1-1e-9}
}
function crc(b){let c=0xffffffff;for(const x of b){c^=x;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
function bps(src,dst){if(src.length!==dst.length)throw Error("Equal-size patches only");const out=[66,80,83,49],num=n=>{for(;;){const x=n&127;n=Math.floor(n/128);if(!n){out.push(x|128);return}out.push(x);n--}},u32=n=>{for(let k=0;k<4;k++)out.push(n>>>(8*k)&255)};num(src.length);num(dst.length);num(0);let i=0;while(i<dst.length){const same=src[i]===dst[i];let end=i+1;while(end<dst.length&&(src[end]===dst[end])===same)end++;num((end-i-1)*4+(same?0:1));if(!same)for(let j=i;j<end;j++)out.push(dst[j]);i=end}u32(crc(src));u32(crc(dst));u32(crc(out));return Uint8Array.from(out)}
function ips(src,dst){if(src.length!==dst.length)throw Error("Equal-size patches only");const out=[80,65,84,67,72];let i=0;while(i<dst.length){if(src[i]===dst[i]){i++;continue}let start=i;if(start===0x454f46)start--;let end=i+1;while(end<dst.length&&src[end]!==dst[end]&&end-start<65535)end++;if(start>0xffffff||end>0x1000000)throw Error("IPS offset out of range");const len=end-start;out.push(start>>16&255,start>>8&255,start&255,len>>8,len&255);for(let j=start;j<end;j++)out.push(dst[j]);i=end}out.push(69,79,70);return Uint8Array.from(out)}
return {NES,valid,rgb,word,fromWord,near,convert,encode,decode,paletteBytes,check,rotateRGBA,crc,bps,ips}})(["626262","001FB2","2404C8","5200B2","730076","800024","730B00","522800","244400","005700","005C00","005324","003C76","000000","000000","000000","ABABAB","0D57FF","4B30FF","8A13FF","BC08D6","D21269","C72E00","9D5400","607B00","209800","00A300","009942","007DB4","000000","000000","000000","FFFFFF","53AEFF","9085FF","D365FF","FF57FF","FF5DCF","FF7757","FA9E00","BDC700","7AE700","43F611","26EF7E","2CD5F6","4E4E4E","000000","000000","FFFFFF","B6E1FF","CED1FF","E9C3FF","FFBCFF","FFBDF4","FFC6C3","FFD59A","E9E681","CEF481","B6FB9A","A9FAC3","A9F0F4","B8B8B8","000000","000000"]);
