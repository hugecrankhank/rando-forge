'use strict';
const ForgeSelection = (function selection(C){
"use strict";
const clone=s=>JSON.parse(JSON.stringify(s)),tile=(s,x,y)=>Math.floor(y/8)*(s.w/8)+Math.floor(x/8);
// a selection may carry a mask (row by row over its rectangle, 1 = selected): magic wand, lasso, ellipse, by colour
const inMask=(r,x,y)=>!r.mask||!!r.mask[(y-r.y)*r.w+(x-r.x)];
function fromMask(s,full){let x0=s.w,y0=s.h,x1=-1,y1=-1;for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++)if(full[y*s.w+x]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}if(x1<0)return null;const w=x1-x0+1,h=y1-y0+1,mask=new Array(w*h).fill(0);let all=true;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=full[(y0+y)*s.w+x0+x]?1:0;mask[y*w+x]=v;if(!v)all=false}return all?{x:x0,y:y0,w,h}:{x:x0,y:y0,w,h,mask}}
function toMask(s,r){const full=new Array(s.w*s.h).fill(0);if(!validRect(s,r))return full;for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)if(inMask(r,x,y))full[y*s.w+x]=1;return full}
function rect(s,x1,y1,x2,y2){const x=Math.max(0,Math.min(s.w-1,Math.min(x1,x2))),y=Math.max(0,Math.min(s.h-1,Math.min(y1,y2))),r=Math.max(x,Math.min(s.w-1,Math.max(x1,x2))),b=Math.max(y,Math.min(s.h-1,Math.max(y1,y2)));return {x,y,w:r-x+1,h:b-y+1}}
function validRect(s,r){return !!r&&[r.x,r.y,r.w,r.h].every(Number.isInteger)&&r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=s.w&&r.y+r.h<=s.h&&(r.mask===undefined||(Array.isArray(r.mask)&&r.mask.length===r.w*r.h))}
function read(s,r){if(!C.check(s)||!validRect(s,r))throw Error("Invalid selection");const rgba=new Uint8ClampedArray(r.w*r.h*4);for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){const xx=r.x+x,yy=r.y+y,i=s.pixels[yy*s.w+xx],p=s.palettes[s.banks[tile(s,xx,yy)]][i];if(i&&inMask(r,xx,yy))rgba.set([...C.rgb(p),255],(y*r.w+x)*4)}return {w:r.w,h:r.h,rgba}}
function validClip(c){return !!c&&[c.w,c.h].every(n=>Number.isInteger(n)&&n>=1&&n<=64)&&c.rgba instanceof Uint8ClampedArray&&c.rgba.length===c.w*c.h*4}
function erase(s,r){if(!C.check(s)||!validRect(s,r))throw Error("Invalid selection");const out=clone(s);for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)if(inMask(r,x,y))out.pixels[y*s.w+x]=0;return out}
function paste(s,c,x,y,{transparent=true}={}){if(!C.check(s)||!validClip(c)||![x,y].every(Number.isInteger))throw Error("Invalid clipboard or paste position");const out=clone(s);let written=0,remapped=0,clipped=0;for(let j=0;j<c.h;j++)for(let i=0;i<c.w;i++){const xx=x+i,yy=y+j,k=(j*c.w+i)*4;if(xx<0||xx>=s.w||yy<0||yy>=s.h){clipped++;continue}const alpha=c.rgba[k+3];if(alpha<128&&transparent)continue;let index=0;if(alpha>=128){const rgb=c.rgba[k]<<16|c.rgba[k+1]<<8|c.rgba[k+2],pal=out.palettes[out.banks[tile(out,xx,yy)]];index=C.near(rgb,pal,1);if(pal[index]!==rgb)remapped++}out.pixels[yy*out.w+xx]=index;written++}return {sprite:out,written,remapped,clipped}}
function move(s,r,x,y){if(!validRect(s,r)||![x,y].every(Number.isInteger))throw Error("Invalid move");x=Math.max(0,Math.min(s.w-r.w,x));y=Math.max(0,Math.min(s.h-r.h,y));const c=read(s,r),p=paste(erase(s,r),c,x,y,{transparent:!!r.mask});return {...p,rect:r.mask?{x,y,w:r.w,h:r.h,mask:r.mask.slice()}:{x,y,w:r.w,h:r.h}}}
function rotate(s,steps,region={x:0,y:0,w:s.w,h:s.h},fit=true){
 if(!C.check(s)||!validRect(s,region)||!Number.isInteger(steps))throw Error("Invalid rotation selection");
 const angle=(steps%8+8)%8,{x,y,w,h}=region;
 if(angle===0)return {sprite:clone(s),factor:1,mayClip:false,remapped:0};
 // A whole tile carries its palette bank with it on an exact quarter turn.
 if(angle%2===0&&(w===h||angle===4)&&[x,y,w,h].every(n=>n%8===0)){
  const sprite=clone(s);
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
   const dx=x+(angle===2?h-1-row:angle===4?w-1-col:row);
   const dy=y+(angle===2?col:angle===4?h-1-row:w-1-col);
   sprite.pixels[dy*s.w+dx]=s.pixels[(y+row)*s.w+x+col];
   if(row%8===0&&col%8===0)sprite.banks[tile(s,dx,dy)]=s.banks[tile(s,x+col,y+row)];
  }
  return {sprite,factor:1,mayClip:false,remapped:0};
 }
 const r=C.rotateRGBA(read(s,region),steps,fit),p=paste(s,r,x,y,{transparent:false});
 return {...p,factor:r.factor,mayClip:r.mayClip};
}
return {rect,validRect,validClip,read,erase,paste,move,rotate,fromMask,toMask,inMask}})(ForgeCore);
