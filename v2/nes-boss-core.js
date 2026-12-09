/* Read-only pixel selection for locally supplied artwork/captures. */
const ForgeNESBossCore = (() => {
  function valid(p){return p && Number.isInteger(p.w) && Number.isInteger(p.h) && p.w>0 && p.h>0 && p.w<=2048 && p.h<=2048 && p.rgba instanceof Uint8ClampedArray && p.rgba.length===p.w*p.h*4}
  function crop(p,r,{key=null,edgesOnly=true,trim=false}={}){
    if(!valid(p)||![r.x,r.y,r.w,r.h].every(Number.isInteger)||r.x<0||r.y<0||r.w<1||r.h<1||r.x+r.w>p.w||r.y+r.h>p.h||r.w>320||r.h>320)throw Error("Choose a crop inside the image, up to 320×320.");
    const w=r.w,h=r.h,d=new Uint8ClampedArray(w*h*4);
    for(let y=0;y<h;y++){const i=((r.y+y)*p.w+r.x)*4;d.set(p.rgba.subarray(i,i+w*4),y*w*4)}
    if(key!==null){
      if(!Array.isArray(key)||key.length!==3||!key.every(v=>Number.isInteger(v)&&v>=0&&v<=255))throw Error("Invalid transparent color.");
      const match=i=>d[i*4+3]===0||(d[i*4]===key[0]&&d[i*4+1]===key[1]&&d[i*4+2]===key[2]);
      const clear=i=>d.fill(0,i*4,i*4+4);
      if(edgesOnly){
        const q=new Uint32Array(w*h),seen=new Uint8Array(w*h);let head=0,tail=0;
        function visit(i){if(seen[i]||!match(i))return;seen[i]=1;q[tail++]=i;clear(i)}
        for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x)}
        for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1)}
        while(head<tail){const i=q[head++];if(i%w)visit(i-1);if(i%w<w-1)visit(i+1);if(i>=w)visit(i-w);if(i<w*(h-1))visit(i+w)}
      }else for(let i=0;i<w*h;i++)if(match(i))clear(i);
    }
    let left=w,right=-1,top=h,bottom=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
    if(right<0)throw Error("The selection is completely transparent.");
    if(trim&&(left!==0||top!==0||right!==w-1||bottom!==h-1))return crop({w,h,rgba:d},{x:left,y:top,w:right-left+1,h:bottom-top+1});
    return {w,h,rgba:d};
  }
  return Object.freeze({crop,valid});
})();
