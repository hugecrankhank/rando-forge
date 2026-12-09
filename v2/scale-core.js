"use strict";
// Independent RGBA artwork variants. Native console palette/tile constraints
// are deliberately enforced only by the existing 1x console editor.
const ForgeScaleCore = (function(){
 const SCALES=Object.freeze([1,2,4,8,10,20]),MAX_BASE=320,MAX_SIDE=1280,scalesFor=(w,h)=>SCALES.filter(s=>w*s<=MAX_SIDE&&h*s<=MAX_SIDE),MAX_HISTORY=24*1024*1024;
 const games=["z1","z2","m1","alttp","sm"],displays=["pickup","ground","inventory","tracker"];
 const validId=s=>typeof s==="string"&&/^[a-z0-9][a-z0-9._-]{0,99}$/.test(s);
 function dimensions(w,h){if(![w,h].every(v=>Number.isInteger(v)&&v>=1&&v<=MAX_SIDE))throw Error("Artwork dimensions must be 1–1280 pixels");return w*h*4}
 function validImage(p){return !!p&&[p.w,p.h].every(v=>Number.isInteger(v)&&v>=1&&v<=MAX_SIDE)&&p.rgba instanceof Uint8ClampedArray&&p.rgba.length===p.w*p.h*4}
 function copy(p){if(!validImage(p))throw Error("Invalid pixel image");return {w:p.w,h:p.h,rgba:new Uint8ClampedArray(p.rgba)}}
 function resize(p,w,h){if(!validImage(p))throw Error("Invalid source pixels");const rgba=new Uint8ClampedArray(dimensions(w,h));for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(Math.min(p.h-1,Math.floor((y+.5)*p.h/h))*p.w+Math.min(p.w-1,Math.floor((x+.5)*p.w/w)))*4;rgba.set(p.rgba.subarray(i,i+4),(y*w+x)*4)}return {w,h,rgba}}
 function identity(p){if(!games.includes(p.sourceGame)||!games.includes(p.targetGame)||!validId(p.item)||!displays.includes(p.display)||![p.baseW,p.baseH].every(n=>Number.isInteger(n)&&n>=1&&n<=MAX_BASE))throw Error("Choose a valid game, lowercase item ID, display type and native artwork size");return JSON.stringify([p.sourceGame,p.item,p.targetGame,p.display,p.baseW,p.baseH])}
 function create(meta,base,originals=[]){if(!validImage(base)||base.w>MAX_BASE||base.h>MAX_BASE)throw Error("Choose base artwork no larger than 320×320");const p={schema:1,sourceGame:meta.sourceGame,targetGame:meta.targetGame,item:meta.item,display:meta.display,baseW:base.w,baseH:base.h,variants:{},updated:0};p.key=identity(p);for(const scale of scalesFor(base.w,base.h))p.variants[scale]=resize(base,base.w*scale,base.h*scale);for(const o of originals){if(!scalesFor(base.w,base.h).includes(o.scale)||!validImage(o)||o.w!==base.w*o.scale||o.h!==base.h*o.scale)throw Error("Original artwork does not match this project's native dimensions");p.variants[o.scale]=copy(o)}return p}
 function validate(p){if(!p||p.schema!==1||p.key!==identity(p)||!p.variants||Object.keys(p.variants).length!==scalesFor(p.baseW,p.baseH).length)throw Error("Invalid multi-resolution project");for(const scale of scalesFor(p.baseW,p.baseH)){const i=p.variants[scale];if(!validImage(i)||i.w!==p.baseW*scale||i.h!==p.baseH*scale)throw Error("Invalid "+scale+"× artwork dimensions")}return p}
 const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
 function rect(p,x1,y1,x2,y2){const x=clamp(Math.min(x1,x2),0,p.w-1),y=clamp(Math.min(y1,y2),0,p.h-1);return {x,y,w:clamp(Math.max(x1,x2),x,p.w-1)-x+1,h:clamp(Math.max(y1,y2),y,p.h-1)-y+1}}
 const validRect=(p,r)=>!!r&&[r.x,r.y,r.w,r.h].every(Number.isInteger)&&r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=p.w&&r.y+r.h<=p.h;
 function color(p,x,y){return Array.from(p.rgba.subarray((y*p.w+x)*4,(y*p.w+x)*4+4))}
 function pixel(p,x,y,c){if(x>=0&&y>=0&&x<p.w&&y<p.h)p.rgba.set(c,(y*p.w+x)*4)}
 function brush(p,x,y,c,size=1){const o=Math.floor((size-1)/2);for(let j=0;j<size;j++)for(let i=0;i<size;i++)pixel(p,x+i-o,y+j-o,c)}
 function line(p,x0,y0,x1,y1,c,size=1){const dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;let err=dx+dy;for(;;){brush(p,x0,y0,c,size);if(x0===x1&&y0===y1)break;const e=2*err;if(e>=dy){err+=dy;x0+=sx}if(e<=dx){err+=dx;y0+=sy}}}
 function fill(p,x,y,c){const old=color(p,x,y);if(old.every((v,i)=>v===c[i]))return;const w=p.w,h=p.h,d=p.rgba,q=new Int32Array(w*h);let head=0,tail=0;function add(i){const k=i*4;if(d[k]===old[0]&&d[k+1]===old[1]&&d[k+2]===old[2]&&d[k+3]===old[3]){d.set(c,k);q[tail++]=i}}add(y*w+x);while(head<tail){const i=q[head++];if(i%w>0)add(i-1);if(i%w<w-1)add(i+1);if(i>=w)add(i-w);if(i<w*(h-1))add(i+w)}}
 function read(p,r){if(!validRect(p,r))throw Error("Select an area first");const rgba=new Uint8ClampedArray(r.w*r.h*4);for(let y=0;y<r.h;y++){const a=((r.y+y)*p.w+r.x)*4;rgba.set(p.rgba.subarray(a,a+r.w*4),y*r.w*4)}return {w:r.w,h:r.h,rgba}}
 function erase(p,r){if(!validRect(p,r))throw Error("Select an area first");for(let y=r.y;y<r.y+r.h;y++)p.rgba.fill(0,(y*p.w+r.x)*4,(y*p.w+r.x+r.w)*4)}
 function paste(p,c,x,y,skip=true){if(!validImage(c)||![x,y].every(Number.isInteger))throw Error("Invalid clipboard");let written=0;for(let j=0;j<c.h;j++)for(let i=0;i<c.w;i++){const xx=x+i,yy=y+j,k=(j*c.w+i)*4;if(xx<0||yy<0||xx>=p.w||yy>=p.h||skip&&!c.rgba[k+3])continue;pixel(p,xx,yy,c.rgba.subarray(k,k+4));written++}return written}
 function move(p,r,x,y){const c=read(p,r);x=clamp(x,0,p.w-r.w);y=clamp(y,0,p.h-r.h);erase(p,r);paste(p,c,x,y,false);return {x,y,w:r.w,h:r.h}}
 function flip(p,vertical){const old=copy(p);for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++)pixel(p,x,y,old.rgba.subarray(((vertical?p.h-1-y:y)*p.w+(vertical?x:p.w-1-x))*4,((vertical?p.h-1-y:y)*p.w+(vertical?x:p.w-1-x))*4+4))}
 function rotate(p,steps,r={x:0,y:0,w:p.w,h:p.h},fit=true){if(!validImage(p)||!validRect(p,r)||!Number.isInteger(steps))throw Error("Invalid rotation region");const out=copy(p);if(steps%8===0)return {image:out,factor:1,mayClip:false};const q=ForgeCore.rotateRGBA(read(p,r),steps,fit);paste(out,q,r.x,r.y,false);return {image:out,factor:q.factor,mayClip:q.mayClip}}
 function historyPush(stack,p){stack.push(copy(p));let bytes=stack.reduce((n,v)=>n+v.rgba.byteLength,0);while(stack.length>1&&(bytes>MAX_HISTORY||stack.length>30))bytes-=stack.shift().rgba.byteLength}
 const filename=(p,scale)=>p.sourceGame+"-"+p.item+"-"+p.targetGame+"-"+p.display+"-"+scale+"x.png";
 return {SCALES,scalesFor,MAX_BASE,MAX_SIDE,validImage,copy,resize,identity,create,validate,rect,validRect,color,pixel,brush,line,fill,read,erase,paste,move,flip,rotate,historyPush,filename};
})();
