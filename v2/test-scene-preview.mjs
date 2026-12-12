import fs from "node:fs";
const read=f=>fs.readFileSync(new URL(f,import.meta.url),"utf8");
const profiles=read("core.js")+"\n"+read("cross.js")+"\n";
async function tests(assetsCode,coreCode,ui,html){
 coreCode=profiles+coreCode;
 let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};
 const {C,assets}=new Function(assetsCode+"\n"+coreCode+"\nreturn {C:ForgeSceneCore,assets:ForgeSceneAssets};")();
 ok(assets.length===8,"eight scenes");ok(new Set(assets.map(x=>x.game)).size===5,"all games");
 for(const g of Object.keys(C.games)){ok(C.choose(assets,"auto",g).game===g,"auto "+g);ok(C.choose(assets,"local:"+g,g).local,"local "+g);}
 ok(C.choose(assets,"auto","z2").id==="z2-palace","side view default");ok(C.choose(assets,"plain","sm")===null,"plain");ok(C.choose(assets,"z1-rocks","sm").game==="z1","explicit game");
 for(const scene of assets){const p=C.place(scene.w,scene.h,16,16,1,1,50,60,1);ok(p.dw===16&&p.dh===16,"native footprint");ok(p.x>=0&&p.y>=0&&p.x+16<=p.W&&p.y+16<=p.H,"inside scene");for(const variant of [1,2,4,8,10,20]){const d=Math.min(variant,4),q=C.place(scene.w,scene.h,16*variant,16*variant,variant,1,50,60,d);ok(q.dw/d===16&&q.dh/d===16,"same gameplay footprint");}}
 ok(C.place(256,224,16,16,1,4,100,100).x===192,"4x right");ok(C.place(256,224,16,16,1,4,100,100).y===160,"4x bottom");ok(C.place(256,224,64,64,1,4,99,99).y===-16,"oversize centered");ok(C.point(C.place(256,240,16,16),8,8).x===0,"left point");ok(C.point(C.place(256,240,16,16),248,232).y===100,"bottom point");ok(C.customSize(1024,896).h===224,"screenshot resize");let rejected=false;try{C.customSize(4000,200)}catch(e){rejected=true}ok(rejected,"map rejection");
 class E{constructor(){this.value="";this.checked=false;this.open=false;this.hidden=false;this.children=[];this.listeners={};this.textContent="";this.classList={toggle(){}}}setAttribute(k,v){this[k]=v}append(e){this.children.push(e)}addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)}async fire(k,e={}){for(const fn of this.listeners[k]||[])await fn({target:this,preventDefault(){},...e})}scrollIntoView(){this.scrolled=true}getBoundingClientRect(){return {width:this.width||256,height:this.height||224,left:0,top:0}}}
 class Canvas extends E{constructor(){super();this.width=256;this.height=224;this.calls=[];this.ctx={fillRect(){},drawImage:(...a)=>this.calls.push(a),imageSmoothingEnabled:true}}getContext(){return this.ctx}}
 const elements={};for(const m of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){const [full,tag,attrs,id]=m,e=tag==="canvas"?new Canvas():new E();e.value=attrs.match(/\bvalue="([^"]*)"/)?.[1]||"";e.checked=/\bchecked\b/.test(attrs);e.open=/\bopen\b/.test(attrs);if(tag==="select"){const sub=html.slice(m.index+full.length).split("</select>")[0],opts=[...sub.matchAll(/<option([^>]*)>([^<]*)<\/option>/g)],o=opts.find(m=>/\bselected\b/.test(m[1]))||opts[0];e.value=o?.[1].match(/value="([^"]*)"/)?.[1]??o?.[2]??""}elements[id]=e}
 const $=id=>{if(!elements[id])throw Error("Missing "+id);return elements[id]};
 const document={getElementById:$,createElement:()=>new E()},window={confirm:()=>true},saved=new Map(),localStorage={getItem:()=>null,setItem:(k,v)=>saved.set(k,v)},dbRecords=new Map();
 const indexedDB={open(){const q={result:{transaction(){const t={};t.objectStore=()=>({get(game){return request(()=>dbRecords.get(game),t)},put(p){return request(()=>dbRecords.set(p.game,p),t)},delete(g){return request(()=>dbRecords.delete(g),t)}});return t}}};Promise.resolve().then(()=>q.onsuccess());return q}};
 function request(fn,t){const q={};Promise.resolve().then(()=>{q.result=fn();q.onsuccess?.();t.oncomplete?.()});return q}
 const urls=new Map(),URL={createObjectURL(b){const url="blob:"+urls.size;urls.set(url,b);return url},revokeObjectURL(){}};
 class FakeImage{set src(v){this.url=v;const a=assets.find(a=>a.path===v),f=urls.get(v);Promise.resolve().then(()=>{if(!a&&!f||f?.bad){this.onerror?.();return}this.naturalWidth=f?.width||a.w;this.naturalHeight=f?.height||a.h;this.onload?.()})}}
 new Function("document","window","localStorage","indexedDB","Image","URL","ForgeArtistCore",assetsCode+"\n"+coreCode+"\n"+ui)(document,window,localStorage,indexedDB,FakeImage,URL,{imageType:()=>"image/png"});
 const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve()};
 const sprite=new Canvas();sprite.width=16;sprite.height=16;sprite.art="unchanged pixels";const pre=$("preview");
 $("target").value="sm";window.ForgeScenePreview.setNative(sprite);await flush();
 ok(pre.width===256&&pre.height===224,"SNES viewport");ok(pre.calls.at(-2)[0].url.endsWith("sm-crateria.png"),"SM screenshot");ok(pre.calls.at(-1)[0]===sprite&&pre.calls.at(-1)[3]===16,"1x sprite");ok(sprite.art==="unchanged pixels"&&sprite.calls.length===0,"source untouched");
 $("target").value="z2";await $("target").fire("change");await flush();ok(pre.height===240,"NES viewport");ok(pre.calls.at(-2)[0].url.endsWith("z2-palace.png"),"follow destination");
 $("preview-scene").value="alttp-river";await $("preview-scene").fire("change");await flush();ok(pre.calls.at(-2)[0].url.endsWith("alttp-river.png"),"explicit scene");ok(!$("preview-scene-source").hidden,"credits");
 $("preview-hide-sprite").checked=true;await $("preview-hide-sprite").fire("change");ok(pre.calls.at(-1)[0]!==sprite,"hide overlay");$("preview-hide-sprite").checked=false;
 $("preview-pos-x").value="100";$("preview-pos-y").value="0";await $("preview-pos-x").fire("input");ok(pre.calls.at(-1).slice(1).join(",")==="240,0,16,16","sliders");
 await pre.fire("click",{clientX:8,clientY:8});ok($("preview-pos-x").value==="0"&&$("preview-pos-y").value==="0","click position");
 $("preview-scale").value="2";await $("preview-scale").fire("change");ok(pre.calls.at(-1)[3]===32,"magnification");
 $("preview-scale").value="1";$("preview-scene").value="plain";await $("preview-scene").fire("change");ok(pre.height===192&&!$("bg").disabled&&$("preview-scene-source").hidden,"plain");
 const f={name:"my-norfair.png",size:900,width:512,height:448,slice(){return {arrayBuffer:async()=>new Uint8Array(16).buffer}}};$("preview-custom-game").value="sm";$("preview-custom-file").files=[f];await $("preview-custom-file").fire("change");await flush();ok($("preview-scene").value==="local:sm","local chosen");ok(dbRecords.get("sm").blob===f,"stored");ok(pre.height===224&&pre.calls.at(-2)[0].url.startsWith("blob:"),"local overlay");
 const hd=new Canvas();hd.width=320;hd.height=320;hd.art="HD source";$("scale-game-preview-section").open=true;window.ForgeScenePreview.setScale(hd,20,"sm");const hdPre=$("scale-game-preview");ok(hdPre.width===1024&&hdPre.height===896,"bounded HD");ok(hdPre.calls.at(-1)[3]===64,"20x art at 16 game pixels");ok(hd.calls.length===0&&hd.art==="HD source","HD untouched");
 const buttons=$("preview-games").children,scaleButtons=$("scale-preview-games").children;
 ok(buttons.length===5&&scaleButtons.length===5,"five shortcuts in each editor");
 const version=new Canvas();version.width=8;version.height=16;
 window.ForgeScenePreview.setNative(sprite,game=>game==="m1"?{canvas:version,label:"Saved Metroid variant"}:{canvas:sprite});
 for(const [i,[game,label]] of Object.entries(C.games).filter(([id])=>assets.some(a=>a.game===id)).entries()){
  const group=i%2?buttons:scaleButtons;
  ok(group[i].textContent===label,"button label "+game);
  await group[i].fire("click");await flush();
  ok(C.choose(assets,$("preview-scene").value,"z2").game===game,"shortcut scene "+game);
  ok([buttons,scaleButtons].every(row=>row.every((b,j)=>b["aria-pressed"]===String(i===j))),"active game "+game);
  ok(pre.calls.at(-1)[0]===(game==="m1"?version:sprite),"native variant "+game);
  ok(hdPre.calls.at(-1)[0]===hd&&$("target").value==="z2","preserves active artwork and destination "+game);
  if(game==="m1")ok(pre.calls.at(-1)[3]===8&&$("preview-scene-info").textContent.includes("Saved Metroid variant"),"variant footprint and label");
 }
 $("preview-scene").value="local:sm";await $("preview-scene").fire("change");
 await buttons[4].fire("click");ok($("preview-scene").value==="local:sm","keep selected custom scene");
 await $("preview-clear-custom").fire("click");await flush();ok(!dbRecords.has("sm")&&$("preview-scene").value==="auto","clear custom");
 $("preview-custom-file").files=[{...f,bad:true}];await $("preview-custom-file").fire("change");ok($("preview-custom-status").textContent.includes("Could not decode"),"decode error");ok(!dbRecords.has("sm"),"failed import not saved");ok(saved.size>0,"settings saved");
 return n;
}
console.log("Passed "+await tests(...["preview-scenes.js","scene-core.js","scene-preview.js","index.html"].map(read))+" game scene preview checks.");
