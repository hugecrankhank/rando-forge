'use strict';
const ForgeSelection = (function selection(C){
"use strict";
const clone=s=>JSON.parse(JSON.stringify(s)),tile=(s,x,y)=>Math.floor(y/8)*(s.w/8)+Math.floor(x/8);
function rect(s,x1,y1,x2,y2){const x=Math.max(0,Math.min(s.w-1,Math.min(x1,x2))),y=Math.max(0,Math.min(s.h-1,Math.min(y1,y2))),r=Math.max(x,Math.min(s.w-1,Math.max(x1,x2))),b=Math.max(y,Math.min(s.h-1,Math.max(y1,y2)));return {x,y,w:r-x+1,h:b-y+1}}
function validRect(s,r){return r&&[r.x,r.y,r.w,r.h].every(Number.isInteger)&&r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=s.w&&r.y+r.h<=s.h}
function read(s,r){if(!C.check(s)||!validRect(s,r))throw Error("Invalid selection");const rgba=new Uint8ClampedArray(r.w*r.h*4);for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){const xx=r.x+x,yy=r.y+y,i=s.pixels[yy*s.w+xx],p=s.palettes[s.banks[tile(s,xx,yy)]][i];if(i)rgba.set([...C.rgb(p),255],(y*r.w+x)*4)}return {w:r.w,h:r.h,rgba}}
function validClip(c){return !!c&&[c.w,c.h].every(n=>Number.isInteger(n)&&n>=1&&n<=64)&&c.rgba instanceof Uint8ClampedArray&&c.rgba.length===c.w*c.h*4}
function erase(s,r){if(!C.check(s)||!validRect(s,r))throw Error("Invalid selection");const out=clone(s);for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)out.pixels[y*s.w+x]=0;return out}
function paste(s,c,x,y,{transparent=true}={}){if(!C.check(s)||!validClip(c)||![x,y].every(Number.isInteger))throw Error("Invalid clipboard or paste position");const out=clone(s);let written=0,remapped=0,clipped=0;for(let j=0;j<c.h;j++)for(let i=0;i<c.w;i++){const xx=x+i,yy=y+j,k=(j*c.w+i)*4;if(xx<0||xx>=s.w||yy<0||yy>=s.h){clipped++;continue}const alpha=c.rgba[k+3];if(alpha<128&&transparent)continue;let index=0;if(alpha>=128){const rgb=c.rgba[k]<<16|c.rgba[k+1]<<8|c.rgba[k+2],pal=out.palettes[out.banks[tile(out,xx,yy)]];index=C.near(rgb,pal,1);if(pal[index]!==rgb)remapped++}out.pixels[yy*out.w+xx]=index;written++}return {sprite:out,written,remapped,clipped}}
function move(s,r,x,y){if(!validRect(s,r)||![x,y].every(Number.isInteger))throw Error("Invalid move");x=Math.max(0,Math.min(s.w-r.w,x));y=Math.max(0,Math.min(s.h-r.h,y));const c=read(s,r),p=paste(erase(s,r),c,x,y,{transparent:false});return {...p,rect:{x,y,w:r.w,h:r.h}}}
return {rect,validRect,validClip,read,erase,paste,move}})(ForgeCore);
