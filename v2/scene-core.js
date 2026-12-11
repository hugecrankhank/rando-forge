"use strict";
const ForgeSceneCore=(function(){
 const games=Object.freeze(Object.fromEntries(ForgeCross.ids.map(id=>[id,ForgeCross.profiles[id].name])));
 const own=(o,k)=>Object.hasOwn(o,k),bound=(v,l,h)=>Math.max(l,Math.min(h,v));
 function choose(assets,value,target){if(value==="plain")return null;if(value==="auto")return assets.find(a=>a.game===target)||choose(assets,"local:"+target,target);if(typeof value==="string"&&value.startsWith("local:")&&own(games,value.slice(6)))return {id:value,game:value.slice(6),local:true,label:games[value.slice(6)]+" · My screenshot",w:256,h:ForgeCross.profiles[value.slice(6)].nes?240:224};return assets.find(a=>a.id===value)||null}
 function validChoice(assets,v){return v==="auto"||v==="plain"||assets.some(a=>a.id===v)||(typeof v==="string"&&v.startsWith("local:")&&own(games,v.slice(6)))}
 function place(w,h,sw,sh,variant=1,zoom=1,x=50,y=60,density=1){
  if(![w,h,sw,sh,variant,zoom,density].every(v=>Number.isFinite(v)&&v>0))throw Error("Invalid preview size");
  const W=Math.round(w*density),H=Math.round(h*density),dw=Math.max(1,Math.round(sw/variant*zoom*density)),dh=Math.max(1,Math.round(sh/variant*zoom*density));
  const left=dw>W?Math.floor((W-dw)/2):Math.round((W-dw)*bound(Number(x)||0,0,100)/100),top=dh>H?Math.floor((H-dh)/2):Math.round((H-dh)*bound(Number(y)||0,0,100)/100);
  return {W,H,dw,dh,x:left,y:top};
 }
 function point(p,x,y){return {x:p.W<=p.dw?50:bound(Math.round((x-p.dw/2)*100/(p.W-p.dw)),0,100),y:p.H<=p.dh?50:bound(Math.round((y-p.dh/2)*100/(p.H-p.dh)),0,100)}}
 function customSize(w,h){if(![w,h].every(v=>Number.isInteger(v)&&v>0&&v<=8192)||w*h>32*1024*1024)throw Error("Screenshot exceeds safe image dimensions");const height=Math.round(h*256/w);if(height<64||height>512)throw Error("Use a single gameplay screen, not a large stitched map");return {w:256,h:height}}
 return {games,choose,validChoice,place,point,customSize};
})();
