import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {join} from "node:path";
import {createRequire} from "node:module";
import {deflateSync,inflateSync} from "node:zlib";
const read=name=>fs.readFileSync(new URL(name,import.meta.url),"utf8");
const html=read("index.html");
let active=null,scroll=null,exported=[],encoded=null,mockTimers=[],capturePhaseFrame=null;
// The simulated canvas normally stores raw RGBA in a fake PNG blob. For
// very large sheets, compress only the fixture bytes to avoid falsely
// tripping the real PNG ZIP size limits. This is not a production encoder.
const MOCK_Z=Buffer.from("RFMOCKZ1");
function mockPixels(bytes){
  assert.ok(bytes,"Missing mock PNG");
  return bytes.length>=MOCK_Z.length&&Buffer.from(bytes.subarray(0,MOCK_Z.length)).equals(MOCK_Z)?new Uint8Array(inflateSync(bytes.subarray(MOCK_Z.length))):bytes;
}
  class El{
    constructor(tag="div"){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.events={};this.classes=new Set();this.classList={toggle:(k,v)=>v===undefined?(this.classes.has(k)?this.classes.delete(k):this.classes.add(k)):v?this.classes.add(k):this.classes.delete(k),add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)};this.value="";this.textContent="";this.checked=false;this.disabled=false;this.files=[];}
    append(...children){this.children.push(...children);if(this.tagName==="SELECT"&&this.children.length&&this.value==="")this.value=this.children[0].value}
    replaceChildren(...children){this.children=[];if(this.tagName==="SELECT")this.value="";this.append(...children)}
    setAttribute(k,v){(this.attrs??={})[k]=v}
    querySelector(sel){
      for(const child of this.children){
        if(typeof child!=="object")continue;
        if(child.tagName===sel.toUpperCase()||(sel==='[aria-pressed="true"]'&&child.attrs?.["aria-pressed"]==="true"))return child;
        const nested=child.querySelector(sel);
        if(nested)return nested;
      }
      return null;
    }
    querySelectorAll(sel){return sel==="button"?this.children:[]}
    addEventListener(k,fn){(this.events[k]??=[]).push(fn)}
    async fire(k,more={}){for(const fn of this.events[k]||[])await fn({target:this,preventDefault(){},...more});}
    dispatchEvent(e){this.fire(e.type)}
    focus(){active=this}
    scrollIntoView(){scroll=this}
    remove(){}
    click(){if(this.download)exported.push(this.download);else if(this.onclick)return this.onclick();else return this.fire("click")}
  }
  class Canvas extends El{
    constructor(){super("canvas");this._w=16;this._h=16;this.data=new Uint8ClampedArray(1024)}
    get width(){return this._w}set width(w){this._w=w;this.data=new Uint8ClampedArray(w*this._h*4)}
    get height(){return this._h}set height(h){this._h=h;this.data=new Uint8ClampedArray(this._w*h*4)}
    getContext(){const c=this;return {
      fillStyle:"#ffffff",imageSmoothingEnabled:false,
      createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},
      putImageData(im,x,y){for(let j=0;j<im.height;j++)c.data.set(im.data.subarray(j*im.width*4,(j+1)*im.width*4),((y+j)*c.width+x)*4)},
      getImageData(x,y,w,h){let d=new Uint8ClampedArray(w*h*4);for(let j=0;j<h;j++)d.set(c.data.subarray(((y+j)*c.width+x)*4,((y+j)*c.width+x+w)*4),j*w*4);return {width:w,height:h,data:d}},
      fillRect(x,y,w,h){const v=parseInt(String(this.fillStyle).slice(1,7),16)||0;for(let j=Math.max(0,y);j<Math.min(c.height,y+h);j++)for(let i=Math.max(0,x);i<Math.min(c.width,x+w);i++)c.data.set([v>>16&255,v>>8&255,v&255,255],(j*c.width+i)*4)},
      clearRect(){c.data.fill(0)},strokeRect(){},save(){},restore(){},setLineDash(){},
      drawImage(src,...a){let sx=0,sy=0,sw=src.width,sh=src.height,dx,dy,dw,dh;if(a.length===8)[sx,sy,sw,sh,dx,dy,dw,dh]=a;else{[dx,dy,dw=sw,dh=sh]=a;}
        if(Number.isInteger(dw/sw)&&Number.isInteger(dh/sh)&&dx>=0&&dy>=0&&dx+dw<=c.width&&dy+dh<=c.height){
          const zx=dw/sw,zy=dh/sh,src32=new Uint32Array(src.data.buffer,src.data.byteOffset,src.data.byteLength/4),dst32=new Uint32Array(c.data.buffer,c.data.byteOffset,c.data.byteLength/4),row=new Uint32Array(dw);
          for(let y=0;y<sh;y++){for(let x=0;x<sw;x++)row.fill(src32[(sy+y)*src.width+sx+x],x*zx,(x+1)*zx);
            for(let j=0;j<zy;j++)dst32.set(row,(dy+y*zy+j)*c.width+dx);}
        }else for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){const tx=dx+x,ty=dy+y;if(tx<0||ty<0||tx>=c.width||ty>=c.height)continue;const i=((sy+Math.floor(y*sh/dh))*src.width+sx+Math.floor(x*sw/dw))*4;c.data.set(src.data.subarray(i,i+4),(ty*c.width+tx)*4)}}
    }}
    toBlob(fn){encoded={width:this.width,height:this.height,rgba:this.data.slice()};const bytes=this.data.length>4*1024*1024?Buffer.concat([MOCK_Z,deflateSync(this.data,{level:1})]):this.data;fn(new Blob([bytes],{type:"image/png"}))}
  }
  const elements={};for(const m of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){const [full,tag,attrs,id]=m,e=tag==="canvas"?new Canvas():new El(tag);const value=attrs.match(/\bvalue="([^"]*)"/);e.value=value?.[1]||"";e.hidden=/\bhidden\b/.test(attrs);e.open=/\bopen\b/.test(attrs);e.checked=/\bchecked\b/.test(attrs);e.disabled=/\bdisabled\b/.test(attrs);if(tag==="canvas"){e.width=+(attrs.match(/\bwidth="(\d+)"/)?.[1]||16);e.height=+(attrs.match(/\bheight="(\d+)"/)?.[1]||16)}if(tag==="select"){const tail=html.slice(m.index+full.length).split("</select>")[0],opts=[...tail.matchAll(/<option([^>]*)>([^<]*)<\/option>/g)];const o=opts.find(x=>/\bselected\b/.test(x[1]))||opts[0];e.options=opts.map(x=>({value:x[1].match(/\bvalue="([^"]*)"/)?.[1]??x[2]}));if(o)e.value=o[1].match(/\bvalue="([^"]*)"/)?.[1]??o[2];}elements[id]=e}
  const $=id=>{if(!elements[id])throw Error("Missing element "+id);return elements[id]};
  const document={getElementById:$,createTextNode:s=>s,createElement:tag=>tag==="canvas"?new Canvas():new El(tag),body:new El("body"),addEventListener(){},get activeElement(){return active}};

const Option=class extends El{constructor(text,value){super("option");this.textContent=text;this.value=value}};
let imported=null,downloaded,namedEditor=null;
const window={document,confirm:()=>true,addEventListener(){},ForgeEditor:{importArtist:p=>imported=p},ForgeROMs:{list:async()=>[]},ForgeScaleEditor:{start:async(meta,base)=>{namedEditor={meta,base}}}};
const fakeURL={createObjectURL:b=>{downloaded=b;return "blob:fixture"},revokeObjectURL(){}};
// Test-only reader seam: a marked synthetic cartridge uses an artificial
// catalog. This keeps cancellation/race tests independent of commercial ROMs.
const namedReadFixtureSource=`
const realIdentify=ForgeHubROMArt.identify,realAssets=ForgeHubROMArt.assets;
ForgeHubROMArt.identify=async bytes=>bytes[16]===0x91&&window.testNamedReader?{game:"smb1",synthetic:true}:realIdentify(bytes);
ForgeHubROMArt.assets=(source,options)=>source.synthetic?window.testNamedReader(source,options):realAssets(source,options);
`;
new Function("document","window","Option","URL","setTimeout",["core.js","cross.js","artist-core.js","native.js","explorer-core.js","extraction-layouts.js","whole-rom-core.js","nes-boss-core.js","nes-discovery-core.js","smrpg-art.js","inventory-captures.js","nes-layouts.js","scene-captures.js","snes-art-layouts.js","snes-art-expansion.js","nes-art-layouts.js","nes-art-expansion.js","ff1-battle-art.js","dw1-art.js","dw2-layouts.js","dw2-art.js","dw3-monster-layouts.js","dw3-art.js","dw4-item-layouts.js","dw4-monster-layouts.js","dw4-art.js","dw-event-layouts.js","dw-combat-layouts.js","dw2-remaining-motion.js","dw3-remaining-motion.js","dw4-slime-motion.js","dw4-remaining-motion.js","dw4-necro-motion.js","dw-event-art.js","mario-nes-art.js","hub-rom-art.js","explorer.js","native-workbench.js"].map(name=>read(name)+(name==="hub-rom-art.js"?namedReadFixtureSource:"")).join("\n"))(document,window,Option,fakeURL,(fn,ms)=>{mockTimers.push(ms);capturePhaseFrame?.();queueMicrotask(fn)});
const fileBytes=new Uint8Array(16+16384+8192);fileBytes.set([78,69,83,26,1,1]);fileBytes[16400]=128;fileBytes[16416+7]=128;fileBytes.set([0,24,60,126,126,60,24,0],16464);
const original=fileBytes.slice();
await window.ForgeExplorer.load({name:"synthetic.nes",size:fileBytes.length,arrayBuffer:async()=>fileBytes.buffer});
const rx=id=>$("rx-"+id);
assert.equal(rx("controls").hidden,false);assert.equal(rx("tiles").children.length,128);
rx("target").value="Down Thrust";await rx("target").fire("change");assert.equal(rx("name").value,"down-thrust");rx("target").value="Shield";await rx("target").fire("change");assert.equal(rx("name").value,"shield-spell");rx("target").value="Down Thrust";await rx("target").fire("change");
await rx("tiles").children[0].click();await rx("board").children[0].click();
await rx("layout-add").fire("click");assert.equal(rx("layout-count").textContent,"1 of 16 layouts ready");
await rx("layout-save").fire("click");assert.equal(exported.at(-1),"extraction-layouts.json");const layoutFile=downloaded;
const manifest=JSON.parse(await layoutFile.text());assert.equal(manifest.assets[0].name,"z2-down-thrust");assert.equal(manifest.assets[0].parts[0].offset,16400);assert.equal(manifest.assets[0].parts[0].indices,undefined);
await rx("clear").fire("click");await rx("layout-preview").fire("click");assert.equal(rx("png").disabled,false);
await rx("layout-remove").fire("click");assert.equal(rx("layout-count").textContent,"0 of 16 layouts ready");
rx("layout-import").files=[layoutFile];await rx("layout-import").fire("change");assert.equal(rx("layout-count").textContent,"1 of 16 layouts ready");
await rx("layout-export").fire("click");assert.equal(exported.at(-1),"automatic-extraction.zip");
assert.ok(new TextDecoder().decode(await downloaded.arrayBuffer()).includes("8x/z2-down-thrust.png"));

await rx("add").fire("click");assert.equal(rx("frames").children.length,1);
await rx("png").fire("click");assert.equal(exported.at(-1),"z2-down-thrust.png");assert.equal(encoded.width,16);
await rx("png8").fire("click");assert.equal(encoded.width,128);assert.equal(encoded.height,128);
await rx("clear").fire("click");await rx("tiles").children[1].click();await rx("board").children[3].click();await rx("add").fire("click");assert.equal(rx("frames").children.length,2);
await rx("sheet").fire("click");assert.equal(encoded.width,32);assert.equal(encoded.height,16);
await rx("gif").fire("click");assert.equal(exported.at(-1),"z2-down-thrust.gif");assert.equal(downloaded.type,"image/gif");
await rx("zip").fire("click");assert.equal(exported.at(-1),"z2-down-thrust.zip");assert.equal(downloaded.type,"application/zip");
await rx("editor").fire("click");assert.equal(imported.item,"down-thrust");assert.equal(imported.game,"z2");
await rx("left").fire("click");assert.equal(rx("frames").children[0].attrs["aria-pressed"],"true");
rx("scan-shape").value="1x1";await rx("scan-go").fire("click");
assert.ok(rx("scan-status").textContent.includes("Scanned"));assert.ok(rx("scan-grid").children.length>0);
const firstCandidate=rx("scan-grid").children[0];const check=firstCandidate.children[2].children[0];check.checked=true;await check.fire("change");
assert.ok(rx("scan-selected").textContent.startsWith("1 selected"));
await rx("scan-export").fire("click");assert.equal(exported.at(-1),"whole-rom-candidates.zip");
assert.ok(new TextDecoder().decode(await downloaded.arrayBuffer()).includes("manifest.json"));
assert.deepEqual(fileBytes,original);
// A successful retry must never be overwritten by an older canceled read.
const syntheticNamed=fileBytes.slice();syntheticNamed[16]=0x91;
const namedFile={name:"named-fixture.nes",size:syntheticNamed.length,arrayBuffer:async()=>syntheticNamed.buffer};
const syntheticAsset=label=>({id:label,group:"Fixtures",label,render:()=>({w:2,h:2,rgba:new Uint8ClampedArray([21,42,63,255,0,0,0,0,0,0,0,0,21,42,63,255])})});
let releaseOld,oldStarted;
const oldStart=new Promise(resolve=>oldStarted=resolve);
window.testNamedReader=async (_,options)=>{
 options.onProgress({count:1});oldStarted();
 await new Promise(resolve=>releaseOld=resolve);
 await options.checkpoint();return [syntheticAsset("stale-result")];
};
await window.ForgeExplorer.load(namedFile);
const oldRead=window.ForgeExplorer.readNamed();await oldStart;
assert.equal(rx("native-read").disabled,true);assert.equal(rx("native-cancel").hidden,false);
assert.equal(rx("native-progress-bar").hidden,false);assert.match(rx("native-progress").textContent,/1 entry found/);
assert.equal(await window.ForgeExplorer.readNamed(),0,"double-click should not start a second job");
await rx("native-cancel").fire("click");
assert.match(rx("native-progress").textContent,/canceled/i);
assert.equal(rx("native-results").hidden,true);assert.equal(rx("native-read").disabled,false);
assert.equal(rx("native-progress-bar").hidden,true);
window.testNamedReader=async (_,options)=>{
 options.onProgress({count:1});await options.checkpoint();options.onProgress({count:2});
 return [syntheticAsset("new-result"),syntheticAsset("new-result-2")];
};
assert.equal(await window.ForgeExplorer.readNamed(),2);
releaseOld();assert.equal(await oldRead,0);
assert.equal(rx("native-results").hidden,false);
assert.match(rx("native-progress").textContent,/Read complete · 2 entries/);
assert.equal(rx("native-asset").children[0].textContent,"new-result");
assert.equal(rx("native-read").disabled,false,"successful read is repeatable");
assert.equal(rx("native-cancel").hidden,true);
// Read failures clear partial entries and permit a clean retry.
window.testNamedReader=async (_,options)=>{options.onProgress({count:1});throw Error("Synthetic reader failure");};
assert.equal(await window.ForgeExplorer.readNamed(),0);
assert.equal(rx("native-results").hidden,true);
assert.match(rx("native-message").textContent,/Synthetic reader failure/);
assert.equal(rx("native-read").disabled,false);
// Source switch must cancel the previous job, including late result delivery.
let releaseSwitch,switchStarted;
const switchStart=new Promise(resolve=>switchStarted=resolve);
window.testNamedReader=async (_,options)=>{options.onProgress({count:1});switchStarted();await new Promise(resolve=>releaseSwitch=resolve);return [syntheticAsset("late-result")];};
const switchedRead=window.ForgeExplorer.readNamed();await switchStart;
await window.ForgeExplorer.load({name:"synthetic.nes",size:fileBytes.length,arrayBuffer:async()=>fileBytes.buffer});
releaseSwitch();assert.equal(await switchedRead,0);
assert.equal(rx("native-art").hidden,true);assert.equal(rx("native-results").hidden,true);
assert.equal(rx("native-progress").textContent,"");
delete window.testNamedReader;
console.log("Named read progress, duplicate click, cancel, retry, reader failure and source-switch races passed.");
console.log("ROM Explorer simulated UI tests passed");
const romDir=process.argv.indexOf("--rom-dir");
if(romDir!==-1){
  const refs={...JSON.parse(read("../tests/snes-art-expansion/observed-reference-hashes.json")),
    ...JSON.parse(read("../tests/nes-art-expansion/observed-reference-hashes.json"))};
  refs["ff1/Bosses/CHAOS"]=JSON.parse(read("../tests/ff1-battle-art/observed-reference-hashes.json"))[127];
  const require=createRequire(import.meta.url);
  const core=require("./emu/core.js"),wasm=fs.readFileSync(new URL("emu/snes9x.wasm",import.meta.url));
  window.jsnes=require("./emu/jsnes/jsnes.min.js");
  window.Snes9xCore={...core,create:()=>core.create(wasm)};
  const cases=[["mmx","mmx.smc",16,"Bosses","Boomer Kuwanger stage-intro pose"],["mmx3","mmx3.smc",26,"Bosses","Tunnel Rhino stage-intro pose"],["mm7","mm7.smc",28,"Bosses","Shirokumachine GTV attack pose with effect"],["mmx2","mmx2.smc",16,"Characters","X"],["ct","ct.sfc",103,"Characters","Crono"],["smw","smw.sfc",12,"Bosses","Wendy pipe pose"]];
  cases.push(...[["cvdx","cvdx.smc",18,"Characters","Richter airborne whip extension"],["terra","terra.smc",20,"Characters","Elle walking"],["mm1","mm1.nes",12,"Enemies","Helmet rotor robot"],["mm2","mm2.nes",22,"Enemies","Wood Man stage bat robot"],["mm3","mm3.nes",20,"Bosses","Top Man stage-intro pose"],["mm4","mm4.nes",21,"Bosses","Bright Man stage-intro pose"],["mm5","mm5.nes",19,"Bosses","Napalm Man stage-intro pose"],["mm6","mm6.nes",19,"Bosses","Tomahawk Man stage-intro pose"],["bm","bm.nes",10,"Enemies","Cavern creature"],["cv1","cv1.nes",11,"Enemies","Stage 1 zombie walking"],["cv2","cv2.nes",27,"Characters","Simon rear-facing pose"],["cv3","cv3.nes",10,"Characters","Trevor kneeling"],["glr","glr.nes",26,"Enemies","Red corridor drone"],["crys","crys.nes",10,"Characters","Hero front-facing"],["dw1","dw1.nes",132,"Characters","Tantegel guard (side pose)"],["dw2","dw2.nes",355,"Characters","Moonbrooke soldier (front pose)"],["dw3","dw3.nes",562,"Characters","Hero\u2019s mother (side pose)"],["ff1","ff1.nes",148,"Enemies","Imp"],["dw4","dw4.nes",1189,"Characters","Royal guard (front pose)"]]);
  cases.push(["ff1","ff1.nes",148,"Bosses","CHAOS"]);
  for(const [game,count,group,refFile,id] of [["dw1",132,"Bosses","dw1-refs",39],["dw1",132,"Item labels","dw1-items-refs",0],["dw2",355,"Bosses","dw2-refs",82],["dw2",355,"Item labels","dw2-items-refs",1],["dw3",562,"Item labels","dw3-items-refs",0],["dw3",562,"Bosses","dw3-monster-refs",133],["dw4",1189,"Item labels","dw4-items-refs",14],["dw4",1189,"Bosses","dw4-monster-refs",174]]){
    const ref=JSON.parse(read("../tests/dw-art/"+refFile+".json"))[id];refs[[game,group,ref.name].join("/")]=ref;
    cases.push([game,game+".nes",count,group,ref.name]);
  }
  for(const [id,ref] of Object.entries(JSON.parse(read("../tests/dw-art/dw4-necrosaro-refs.json")))){
    refs[["dw4","Bosses",ref.name].join("/")]=ref;
    cases.push(["dw4","dw4.nes",1189,"Bosses",ref.name]);
  }
  const eventRefs=JSON.parse(read("../tests/dw-art/dw-event-refs.json"));
  const rosterRefs=JSON.parse(read("../tests/dw-art/dw-roster-motion-refs.json"));
  const higherRefs=JSON.parse(read("../tests/dw-art/dw-higher-motion-refs.json"));
  for(const game of Object.keys(rosterRefs)){
    Object.assign(rosterRefs[game],higherRefs[game]);
    if(game!=='dw1')Object.assign(rosterRefs[game],JSON.parse(read('../tests/dw-art/'+game+'-remaining-motion-refs.json')));
  }
  Object.assign(rosterRefs.dw4,JSON.parse(read('../tests/dw-art/dw4-necro-motion-refs.json')));
  Object.assign(rosterRefs.dw4,JSON.parse(read('../tests/dw-art/dw4-outcome-refs.json')));
  Object.assign(rosterRefs.dw4,JSON.parse(read('../tests/dw-art/dw4-reinforcement-refs.json')));
  Object.assign(rosterRefs.dw4,JSON.parse(read('../tests/dw-art/dw4-slime-formation-refs.json')));
  Object.assign(rosterRefs.dw4,JSON.parse(read('../tests/dw-art/dw4-split-and-breath-refs.json')));
  Object.assign(rosterRefs.dw4,JSON.parse(read('../tests/dw-art/dw4-double-and-breath-refs.json')));
  Object.assign(rosterRefs.dw4,JSON.parse(read('../tests/dw-art/dw4-staff-and-wave-refs.json')));
  Object.assign(rosterRefs.dw4,JSON.parse(read('../tests/dw-art/dw4-status-attack-refs.json')));
  Object.assign(rosterRefs.dw4,JSON.parse(read('../tests/dw-art/dw4-enemy-spell-outcome-refs.json')));
  Object.assign(rosterRefs.dw4,JSON.parse(read('../tests/dw-art/dw4-stat-and-healing-refs.json')));
  Object.assign(rosterRefs.dw4,JSON.parse(read('../tests/dw-art/dw4-insufficient-mp-refs.json')));
  const eventLabels={
    dw1:[["torch","Torch — treasure acquisition"],["gold","120 gold — treasure acquisition"],["treasure-chest","Treasure chest — native map tile"],["magic-key","Magic Key — treasure acquisition"]],
    dw2:[["copper-sword","Copper Sword — treasure acquisition"],["gold","50 gold — treasure acquisition"],["treasure-chest","Treasure chest — native map tile"],["medical-herb","Medical Herb — shop acquisition"],["antidote-herb","Antidote Herb — shop acquisition"]],
    dw3:[["gold","Royal starting funds — acquisition"],["medical-herb","Medical Herb — shop acquisition"],["antidote-herb","Antidote Herb — shop acquisition"],["wing-of-wyvern","Wing of Wyvern — shop acquisition"],["cypress-stick","Cypress Stick — shop acquisition"],["clothes","Clothes — shop acquisition"],["club","Club — weapon shop acquisition"],["copper-sword","Copper Sword — weapon shop acquisition"],["wayfarers-clothes","Wayfarer's Clothes — shop acquisition"],["leather-armor","Leather Armor — shop acquisition"],["leather-shield","Leather Shield — shop acquisition"]],
    dw4:[["medical-herb","Medical Herb — shop acquisition"],["antidote-herb","Antidote Herb — shop acquisition"],["fairy-water","Fairy Water — shop acquisition"],["wing-of-wyvern","Wing of Wyvern — shop acquisition"],["club","Club — weapon shop acquisition"],["copper-sword","Copper Sword — weapon shop acquisition"],["thorn-whip","Thorn Whip — weapon shop acquisition"],["chain-sickle","Chain Sickle — weapon shop acquisition"]]
  };
  const eventCounts={dw1:132,dw2:355,dw3:562,dw4:1189};
  for(const [game,labels] of Object.entries(eventLabels)){
    for(const [id,label] of labels){
      refs[[game,"Item acquisition",label].join("/")]=eventRefs[game].acquisition[id];
      cases.push([game,game+".nes",eventCounts[game],"Item acquisition",label]);
    }
    for(const [id,ref] of Object.entries(eventRefs[game].sheets)){
      const label="Slime — "+({"hit-flash":"damage flash","screen-shake":"enemy attack screen shake","hit-blink":"damage blink"}[id]);
      refs[[game,"Combat animations",label].join("/")]=ref;
      cases.push([game,game+".nes",eventCounts[game],"Combat animations",label]);
    }
    // Select one additional clip per cartridge in the UI (most complex first).
    // The category ZIP below independently checks all of the remaining clips.
    const representative=Object.values(rosterRefs[game]).filter(c=>!Object.values(higherRefs[game]).includes(c)).sort((a,b)=>Object.keys(b.frames).length-Object.keys(a.frames).length)[0];
    refs[[game,"Combat animations",representative.label].join("/")]=representative.sheet;
    cases.push([game,game+".nes",eventCounts[game],"Combat animations",representative.label]);
    const important={dw1:["monster-39-hit-flash"],dw2:["monster-82-white-flash","monster-81-grayscale-flash"],
      dw3:["monster-132-hit-blink","monster-4-viewport-flash"],dw4:["monster-174-screen-shake","monster-9-viewport-flash"]};
    for(const id of important[game]){
      const clip=higherRefs[game][id];assert.ok(clip,id);refs[[game,"Combat animations",clip.label].join("/")]=clip.sheet;
      cases.push([game,game+".nes",eventCounts[game],"Combat animations",clip.label]);
    }
  }
  for(const [id,ref] of Object.entries(eventRefs.dw2.acquisition))if(ref.shopRow!==undefined){
    refs[["dw2","Item acquisition",ref.label].join("/")]=ref;
    cases.push(["dw2","dw2.nes",eventCounts.dw2,"Item acquisition",ref.label]);
  }
  const purchaseOnly=process.argv.includes("--purchase-only"),spellZIP=process.argv.includes("--spell-zip");
  const selector=process.argv.indexOf("--games"),games=selector<0?null:new Set((process.argv[selector+1]||"").split(","));
  const phaseSelector=process.argv.indexOf("--phase-zip"),phaseFilter=phaseSelector<0?null:new Set((process.argv[phaseSelector+1]||"").split(",").map(value=>/^\d+$/.test(value)?Number(value):value));
  if(purchaseOnly)assert.ok(games?.size===1&&games.has("dw2"));
  if(phaseFilter)assert.ok(games?.size===1&&games.has("dw4")&&[...phaseFilter].every(n=>["king-slime","linguar-split"].includes(n)||(n>=1&&n<=7)));
  if(games)for(const game of games)assert.ok(cases.some(c=>c[0]===game),"Unknown UI fixture game: "+game);
  const sha=b=>createHash("sha256").update(b).digest("hex");
  const validatedPages=new Set(),verifiedClipIds=new Map();
  function allClips(game){
    const old=Object.entries(eventRefs[game].sheets).map(([key,sheet])=>({key,sheet,frames:eventRefs[game].combat,label:"Slime — "+({"hit-flash":"damage flash","screen-shake":"enemy attack screen shake","hit-blink":"damage blink"}[key])}));
    return [...old,...Object.entries(rosterRefs[game]).map(([key,c])=>({key,...c}))];
  }
  async function verifyAnimationPage(game){
    const page=rx("native-page").value,key=game+"/"+page;
    if(validatedPages.has(key))return;
    const labels=rx("native-asset").children.map(o=>o.textContent),entries=allClips(game).filter(c=>labels.includes(c.label));
    assert.equal(entries.length,labels.length);assert.ok(entries.length>0);
    await rx("native-zip").fire("click");
    assert.equal(downloaded.type,"application/zip");
    const zip=await downloaded.arrayBuffer(),dv=new DataView(zip),entryMap=new Map(),decoder=new TextDecoder();
    for(let at=0;dv.getUint32(at,true)===0x04034b50;){
      const size=dv.getUint32(at+18,true),len=dv.getUint16(at+26,true),extra=dv.getUint16(at+28,true);
      const path=decoder.decode(new Uint8Array(zip,at+30,len)),start=at+30+len+extra;
      entryMap.set(path,new Uint8Array(zip,start,size));at=start+size;
    }
    let expected=labels.length*2,seen=verifiedClipIds.get(game)||new Set();
    for(const {key:cid,sheet,frames,label,finalFrame,continuation,spellName,nativeActionKind,legacyLabel,caster,actionName,arrivingMonsterId,encounterSelector} of entries){
      const slug=(legacyLabel||label).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""),asset="combat-animations-"+slug+"-"+cid;
      const path=game+"/animations/"+asset+"/animation.json";
      assert.ok(entryMap.has(path),path);const a=JSON.parse(decoder.decode(entryMap.get(path))),base=path.slice(0,-"animation.json".length);
      assert.equal(a.arrivingMonsterId,arrivingMonsterId);assert.equal(a.encounterSelector,encounterSelector);
      if(caster){assert.deepEqual(a.caster,caster);assert.ok(!Object.hasOwn(a,"monsterId"));}
      if(actionName){assert.equal(a.actionName,actionName);assert.equal(a.nativeActionKind,nativeActionKind);}
      assert.deepEqual(a.timeline,sheet.timeline);assert.equal(a.finalFrame,finalFrame||"normal");if(continuation)assert.deepEqual(a.continuation,continuation);if(spellName){assert.equal(a.spellName,spellName);assert.equal(a.nativeActionKind,nativeActionKind||"spell");}
      assert.equal(sha(mockPixels(entryMap.get(game+"/tracker/1x/"+asset+".png"))),sheet.sha256);
      assert.equal(mockPixels(entryMap.get(game+"/tracker/8x/"+asset+".png")).length,sheet.w*sheet.h*4*64);
      for(const f of a.frames){
        const native=mockPixels(entryMap.get(base+"1x/"+f.key+".png")),scaled=mockPixels(entryMap.get(base+"8x/"+f.key+".png"));
        assert.equal(sha(native),frames[f.key].sha256);assert.equal(scaled.length,native.length*64);
        assert.ok(f.x>=0&&f.y>=0&&f.x+f.w<=sheet.w&&f.y+f.h<=sheet.h);
        const sampled=new Uint8Array(native.length);
        const sb=scaled.byteOffset%4===0?scaled:scaled.slice(),s32=new Uint32Array(sb.buffer,sb.byteOffset,sb.byteLength/4),d32=new Uint32Array(sampled.buffer);
        for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++)d32[y*f.w+x]=s32[y*8*f.w*8+x*8];
        assert.equal(sha(sampled),frames[f.key].sha256);
      }
      expected+=a.frames.length*2+1;assert.ok(!seen.has(cid),"Clip duplicated between pages: "+cid);seen.add(cid);
    }
    assert.equal(dv.getUint16(zip.byteLength-14,true),expected);assert.ok(expected<=601);
    if(rx("native-page").children.length>1)assert.ok(/combat-animations-\d+\.zip$/.test(exported.at(-1)));
    verifiedClipIds.set(game,seen);validatedPages.add(key);
    console.log(game,"animation range",page,entries.length,"clips and",expected,"ZIP entries passed");
  }
  for(const [game,file,count,group,label] of cases.filter(c=>(!games||games.has(c[0]))&&!process.argv.includes("--animation-only")&&!process.argv.includes("--phase-only")&&(!purchaseOnly||refs[[c[0],c[3],c[4]].join("/")]?.shopRow!==undefined))){
    const bytes=new Uint8Array(fs.readFileSync(join(process.argv[romDir+1],file))),before=sha(bytes);
    await window.ForgeExplorer.load({name:file,size:bytes.length,arrayBuffer:async()=>bytes.buffer});
    assert.equal(rx("native-art").hidden,false,game);
    await rx("native-read").fire("click");assert.equal(rx("native-results").hidden,false,rx("native-message").textContent);
    assert.equal(rx("native-group").children.reduce((n,o)=>n+Number(o.textContent.match(/\((\d+)\)$/)[1]),0),count);
    rx("native-group").value=group;await rx("native-group").fire("change");
    let selected=rx("native-asset").children.find(o=>o.textContent===label);
    if(!selected)for(const page of rx("native-page").children){rx("native-page").value=page.value;await rx("native-page").fire("change");selected=rx("native-asset").children.find(o=>o.textContent===label);if(selected)break;}
    assert.ok(selected,label);rx("native-asset").value=selected.value;await rx("native-asset").fire("change");
    const ref=refs[[game,group,label].join("/")];assert.equal(sha(rx("native-preview").data),ref.sha256);
    if(ref.shopRow!==undefined)assert.ok(rx("native-message").textContent.includes(ref.nativePrice+" gold"));
    assert.equal(rx("native-play").hidden,group!=="Combat animations");
    assert.equal(rx("native-sheet").hidden,group!=="Combat animations");
    if(group==="Combat animations"){
      const c=Object.values(rosterRefs[game]).find(c=>c.label===label);
      const finalRef=c?c.frames[c.finalFrame||"normal"]:eventRefs[game].combat.normal;
      await rx("native-play").fire("click");assert.equal(sha(rx("native-preview").data),finalRef.sha256);
      assert.ok(rx("native-message").textContent.includes("effect complete"));
      await rx("native-sheet").fire("click");assert.equal(sha(rx("native-preview").data),ref.sha256);
    }
    await rx("native-png").fire("click");assert.equal(sha(encoded.rgba),ref.sha256);assert.equal(encoded.width,ref.w);
    await rx("native-png8").fire("click");assert.equal(encoded.width,ref.w*8);assert.equal(encoded.height,ref.h*8);
    const sampled=new Uint8ClampedArray(ref.w*ref.h*4);
    for(let y=0;y<ref.h;y++)for(let x=0;x<ref.w;x++)sampled.set(encoded.rgba.subarray((y*8*encoded.width+x*8)*4,(y*8*encoded.width+x*8)*4+4),(y*ref.w+x)*4);
    assert.equal(sha(sampled),ref.sha256);
    if(group==="Combat animations")await verifyAnimationPage(game);
    else{
      await rx("native-zip").fire("click");assert.equal(downloaded.type,"application/zip");
      const zip=await downloaded.arrayBuffer(),dv=new DataView(zip);
      assert.equal(dv.getUint16(zip.byteLength-14,true),rx("native-asset").children.length*2);
    }
    await rx("native-edit").fire("click");assert.equal(namedEditor.meta.sourceGame,game);assert.equal(sha(namedEditor.base.rgba),ref.sha256);
    assert.equal(sha(bytes),before);
    console.log(game,count,"named-art UI selection, 1x/8x canvas, ZIP and Bigger art handoff passed");
  }
  if((!games||games.has("dw4"))&&!process.argv.includes("--animation-only")&&!purchaseOnly){
    const bytes=new Uint8Array(fs.readFileSync(join(process.argv[romDir+1],"dw4.nes"))),before=sha(bytes);
    await window.ForgeExplorer.load({name:"dw4.nes",size:bytes.length,arrayBuffer:async()=>bytes.buffer});await rx("native-read").fire("click");
    rx("native-group").value="Combat animations";await rx("native-group").fire("change");
    for(const phase of phaseFilter||[1,2,3,4,5,6,7,"king-slime","linguar-split"]){
      const segments=Object.values(rosterRefs.dw4).filter(c=>c.continuation?.phase===phase);
      const first=segments[0],last=segments.at(-1);
      let selected=null;
      for(const page of rx("native-page").children){rx("native-page").value=page.value;await rx("native-page").fire("change");selected=rx("native-asset").children.find(o=>o.textContent===first.label);if(selected)break;}
      assert.ok(selected,first.label);rx("native-asset").value=selected.value;await rx("native-asset").fire("change");
      assert.equal(rx("native-phase-play").hidden,false);
      const played=[];
      if(typeof phase==="string")capturePhaseFrame=()=>played.push(sha(rx("native-preview").data));
      mockTimers=[];await rx("native-phase-play").fire("click");capturePhaseFrame=null;
      if(typeof phase==="string"){
        const expected=segments.flatMap(s=>s.sheet.timeline.map(step=>s.frames[step.key].playbackSha256||s.frames[step.key].sha256));
        expected.push(last.frames[last.finalFrame].playbackSha256||last.frames[last.finalFrame].sha256);
        assert.deepEqual(played,expected);
      }
      assert.ok(rx("native-message").textContent.includes("full phase complete"));
      assert.equal(sha(rx("native-preview").data),last.frames[last.finalFrame].playbackSha256||last.frames[last.finalFrame].sha256);
      assert.ok(Math.abs(mockTimers.reduce((n,v)=>n+v,0)*60.0988/1000-last.continuation.nativeReturnFrame)<0.001);
      await rx("native-sheet").fire("click");assert.equal(sha(rx("native-preview").data),first.sheet.sha256);
      console.log("DW4 phase",phase,"full segmented playback, exact delay schedule and final artwork passed");
    }
    assert.equal(sha(bytes),before);
  }
  for(const game of Object.keys(eventCounts).filter(g=>(!games||games.has(g))&&!process.argv.includes("--phase-only")&&!purchaseOnly)){
    const bytes=new Uint8Array(fs.readFileSync(join(process.argv[romDir+1],game+".nes"))),before=sha(bytes);
    await window.ForgeExplorer.load({name:game+".nes",size:bytes.length,arrayBuffer:async()=>bytes.buffer});
    await rx("native-read").fire("click");
    rx("native-group").value="Combat animations";await rx("native-group").fire("change");
    const pages=rx("native-page").children.slice();assert.ok(pages.length>=(game==="dw1"?1:2),"Expected animation pagination for "+game);
    const required=allClips(game).filter(c=>(!phaseFilter||phaseFilter.has(c.continuation?.phase))&&(!spellZIP||c.spellName)),requiredLabels=new Set(required.map(c=>c.label));
    let checked=0;
    for(const page of pages){
      rx("native-page").value=page.value;await rx("native-page").fire("change");
      if((phaseFilter||spellZIP)&&!rx("native-asset").children.some(o=>requiredLabels.has(o.textContent)))continue;
      await verifyAnimationPage(game);checked++;
    }
    assert.ok(required.every(c=>verifiedClipIds.get(game).has(c.key)));
    if(!phaseFilter&&!spellZIP)assert.equal(verifiedClipIds.get(game).size,required.length);
    assert.equal(sha(bytes),before);
    console.log(game,checked,"animation ranges; all",required.length,"requested clips exported exactly once");
  }

}

// Local, authorized Mario cartridge tests. No commercial imagery in fixtures.
// Verify the actual source-ROM entry point using the locally provided files.
const marioRouteDir=process.argv.indexOf("--mario-route-dir");
if(marioRouteDir!==-1){
 const require=createRequire(import.meta.url);
 window.jsnes=require("./emu/jsnes/jsnes.min.js");
 window.ForgeWorkspace={current:"extract",show(mode){this.current=mode;return true;},open(section,mode){assert.equal(section,"nd-panel");this.current=mode;return true;}};
 let runtimeBytes,runtimeGame;
 window.ForgeNESRuntime={openROM:async (bytes,game)=>{runtimeBytes=bytes.slice();runtimeGame=game;return true;}};
 const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
 for(const game of ["smb1","smb2","smb3"]){
   const filename=game+".nes",bytes=new Uint8Array(fs.readFileSync(join(process.argv[marioRouteDir+1],filename))),before=digest(bytes);
   const file={name:filename,size:bytes.length,arrayBuffer:async()=>bytes.buffer};
   window.ForgeWorkspace.current="extract";
   $("native-src-rom").files=[file];await $("native-src-rom").fire("change");
   assert.equal(window.ForgeNative.loaded("src")?.game,game,$("native-src-info").textContent);
   const runtimeSource=window.ForgeNative.romBytes("src");
   assert.ok(runtimeSource instanceof Uint8Array);
   assert.equal(digest(runtimeSource),before);
   runtimeSource[16]^=1;assert.equal(digest(window.ForgeNative.romBytes("src")),before,"runtime cannot mutate the cached source");
   assert.equal($("native-open").disabled,false);
   assert.match($("native-open").textContent,/Extract ROM sprites/);
   assert.equal($("native-png").disabled,true);
   assert.equal($("native-extract-all").disabled,true);
   assert.equal($("native-plan").disabled,true);
   await $("native-open").fire("click");
   assert.equal(window.ForgeWorkspace.current,"explorer");
   assert.equal(rx("native-results").hidden,false,rx("native-message").textContent);
   assert.equal(rx("native-art").hidden,false);
   const count=rx("native-group").children.reduce((n,o)=>n+Number(o.textContent.match(/\((\d+)\)$/)?.[1]||0),0);
   assert.ok(count>0);
   assert.ok(rx("native-asset").children.length>0);
   assert.match($("native-open-status").textContent,/Extracted \d+ named artwork entries/);
   assert.match(rx("native-progress").textContent,new RegExp("Read complete · "+count+" entries"));
   assert.equal(rx("native-read").disabled,false);assert.equal(rx("native-cancel").hidden,true);
   assert.equal(rx("native-discover").hidden,false);
   await rx("native-discover").fire("click");
   assert.equal(window.ForgeWorkspace.current,"extract");
   assert.equal(digest(runtimeBytes),before);
   assert.equal(runtimeGame,game);
   assert.equal(digest(bytes),before);
   console.log(game,count,"named entries reachable from Extract original ROM sprites");
 }
 // A modified ROM must not be advertised as automatically recognized.
 const bytes=new Uint8Array(fs.readFileSync(join(process.argv[marioRouteDir+1],"smb1.nes")));bytes[bytes.length-1]^=1;
 await window.ForgeNative.load("src",{name:"changed.nes",size:bytes.length,arrayBuffer:async()=>bytes.buffer});
 assert.equal(window.ForgeNative.loaded("src"),null);
 assert.equal(digest(window.ForgeNative.romBytes("src")),digest(bytes),"unrecognized iNES remains available for manual runtime inspection");
 assert.match($("native-open").textContent,/Open in ROM Explorer/);
 assert.equal($("native-plan").disabled,true);
 window.ForgeWorkspace.current="extract";
 await $("native-open").fire("click");
 assert.equal(window.ForgeWorkspace.current,"explorer");
 assert.equal(rx("native-art").hidden,true);
 assert.equal(rx("controls").hidden,false);
 // Canceling a ROM switch must preserve the current assembly and workspace.
 await rx("tiles").children[0].click();await rx("board").children[0].click();
 const clean=new Uint8Array(fs.readFileSync(join(process.argv[marioRouteDir+1],"smb1.nes")));
 await window.ForgeNative.load("src",{name:"smb1.nes",size:clean.length,arrayBuffer:async()=>clean.buffer});
 window.ForgeWorkspace.current="extract";window.confirm=()=>false;
 await $("native-open").fire("click");
 assert.equal(window.ForgeWorkspace.current,"extract");
 assert.match($("native-open-status").textContent,/canceled/);
 assert.equal($("native-open").disabled,false);
 window.confirm=()=>true;
}
const marioDir=process.argv.indexOf("--mario-rom-dir");
if(marioDir!==-1){
 const require=createRequire(import.meta.url);
 window.jsnes=require("./emu/jsnes/jsnes.min.js");
 const evidence=JSON.parse(read("../tests/mario-nes/local-replay-evidence.json"));
 const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
 for(const {game,entries} of evidence.games){
  const file=game+".nes",bytes=new Uint8Array(fs.readFileSync(join(process.argv[marioDir+1],file))),before=digest(bytes);
  await window.ForgeExplorer.load({name:file,size:bytes.length,arrayBuffer:async()=>bytes.buffer});
  assert.equal(rx("native-art").hidden,false,game);
  await rx("native-read").fire("click");
  assert.equal(rx("native-results").hidden,false,rx("native-message").textContent);
  for(const category of [...new Set(entries.map(e=>e.category))]){
   rx("native-group").value=category;await rx("native-group").fire("change");
   const selected=entries.filter(e=>e.category===category);
   assert.equal(rx("native-asset").children.length,selected.length);
   for(const e of selected){
    rx("native-asset").value=rx("native-asset").children.find(o=>o.textContent===e.name).value;
    await rx("native-asset").fire("change");
    assert.equal(digest(rx("native-preview").data),e.pixelSHA256,e.name);
    assert.equal(rx("native-play").hidden,!e.distinctFrames);
    if(e.distinctFrames){
     await rx("native-play").fire("click");
     assert.ok(rx("native-message").textContent.includes("effect complete"));
     await rx("native-sheet").fire("click");
    }
    await rx("native-png").fire("click");assert.equal(digest(encoded.rgba),e.pixelSHA256);
    await rx("native-png8").fire("click");assert.equal(encoded.width,e.width*8);assert.equal(encoded.height,e.height*8);
    const sampled=new Uint8ClampedArray(e.width*e.height*4);
    for(let y=0;y<e.height;y++)for(let x=0;x<e.width;x++)sampled.set(encoded.rgba.subarray((y*8*encoded.width+x*8)*4,(y*8*encoded.width+x*8)*4+4),(y*e.width+x)*4);
    assert.equal(digest(sampled),e.pixelSHA256);
    await rx("native-edit").fire("click");assert.equal(namedEditor.meta.sourceGame,game);assert.equal(digest(namedEditor.base.rgba),e.pixelSHA256);
   }
   await rx("native-zip").fire("click");
   assert.equal(downloaded.type,"application/zip");
   const zip=await downloaded.arrayBuffer(),dv=new DataView(zip);
   const expected=selected.reduce((n,e)=>n+2+(e.distinctFrames?2*e.distinctFrames+1:0),0);
   assert.equal(dv.getUint16(zip.byteLength-14,true),expected);
  }
  assert.equal(digest(bytes),before);
  console.log(game,entries.length,"Mario named-art mock UI, preview, animation, PNG scales, category ZIP, editor handoff passed");
 }
}
