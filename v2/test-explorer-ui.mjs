import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {join} from "node:path";
import {createRequire} from "node:module";
const read=name=>fs.readFileSync(new URL(name,import.meta.url),"utf8");
const html=read("index.html");
let active=null,scroll=null,exported=[],encoded=null;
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
      putImageData(im,x,y){for(let j=0;j<im.height;j++)for(let i=0;i<im.width;i++)c.data.set(im.data.subarray((j*im.width+i)*4,(j*im.width+i)*4+4),((y+j)*c.width+x+i)*4)},
      getImageData(x,y,w,h){let d=new Uint8ClampedArray(w*h*4);for(let j=0;j<h;j++)for(let i=0;i<w;i++)d.set(c.data.subarray(((y+j)*c.width+x+i)*4,((y+j)*c.width+x+i)*4+4),(j*w+i)*4);return {width:w,height:h,data:d}},
      fillRect(x,y,w,h){const v=parseInt(String(this.fillStyle).slice(1,7),16)||0;for(let j=Math.max(0,y);j<Math.min(c.height,y+h);j++)for(let i=Math.max(0,x);i<Math.min(c.width,x+w);i++)c.data.set([v>>16&255,v>>8&255,v&255,255],(j*c.width+i)*4)},
      clearRect(){c.data.fill(0)},strokeRect(){},save(){},restore(){},setLineDash(){},
      drawImage(src,...a){let sx=0,sy=0,sw=src.width,sh=src.height,dx,dy,dw,dh;if(a.length===8)[sx,sy,sw,sh,dx,dy,dw,dh]=a;else{[dx,dy,dw=sw,dh=sh]=a;}for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){const tx=dx+x,ty=dy+y;if(tx<0||ty<0||tx>=c.width||ty>=c.height)continue;const i=((sy+Math.floor(y*sh/dh))*src.width+sx+Math.floor(x*sw/dw))*4;c.data.set(src.data.subarray(i,i+4),(ty*c.width+tx)*4)}}
    }}
    toBlob(fn){encoded={width:this.width,height:this.height,rgba:this.data.slice()};fn(new Blob([this.data],{type:"image/png"}))}
  }
  const elements={};for(const m of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){const [full,tag,attrs,id]=m,e=tag==="canvas"?new Canvas():new El(tag);const value=attrs.match(/\bvalue="([^"]*)"/);e.value=value?.[1]||"";e.hidden=/\bhidden\b/.test(attrs);e.open=/\bopen\b/.test(attrs);e.checked=/\bchecked\b/.test(attrs);e.disabled=/\bdisabled\b/.test(attrs);if(tag==="canvas"){e.width=+(attrs.match(/\bwidth="(\d+)"/)?.[1]||16);e.height=+(attrs.match(/\bheight="(\d+)"/)?.[1]||16)}if(tag==="select"){const tail=html.slice(m.index+full.length).split("</select>")[0],opts=[...tail.matchAll(/<option([^>]*)>([^<]*)<\/option>/g)];const o=opts.find(x=>/\bselected\b/.test(x[1]))||opts[0];e.options=opts.map(x=>({value:x[1].match(/\bvalue="([^"]*)"/)?.[1]??x[2]}));if(o)e.value=o[1].match(/\bvalue="([^"]*)"/)?.[1]??o[2];}elements[id]=e}
  const $=id=>{if(!elements[id])throw Error("Missing element "+id);return elements[id]};
  const document={getElementById:$,createTextNode:s=>s,createElement:tag=>tag==="canvas"?new Canvas():new El(tag),body:new El("body"),addEventListener(){},get activeElement(){return active}};

const Option=class extends El{constructor(text,value){super("option");this.textContent=text;this.value=value}};
let imported=null,downloaded,namedEditor=null;
const window={document,confirm:()=>true,addEventListener(){},ForgeEditor:{importArtist:p=>imported=p},ForgeROMs:{list:async()=>[]},ForgeScaleEditor:{start:async(meta,base)=>{namedEditor={meta,base}}}};
const fakeURL={createObjectURL:b=>{downloaded=b;return "blob:fixture"},revokeObjectURL(){}};
new Function("document","window","Option","URL","setTimeout",["core.js","cross.js","artist-core.js","native.js","explorer-core.js","extraction-layouts.js","whole-rom-core.js","nes-boss-core.js","nes-discovery-core.js","smrpg-art.js","inventory-captures.js","nes-layouts.js","scene-captures.js","snes-art-layouts.js","snes-art-expansion.js","nes-art-layouts.js","nes-art-expansion.js","ff1-battle-art.js","dw1-art.js","dw2-layouts.js","dw2-art.js","dw3-monster-layouts.js","dw3-art.js","dw4-item-layouts.js","dw4-monster-layouts.js","dw4-art.js","dw-event-layouts.js","dw-combat-layouts.js","dw-event-art.js","hub-rom-art.js","explorer.js"].map(read).join("\n"))(document,window,Option,fakeURL,fn=>queueMicrotask(fn));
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
  cases.push(...[["cvdx","cvdx.smc",18,"Characters","Richter airborne whip extension"],["terra","terra.smc",20,"Characters","Elle walking"],["mm1","mm1.nes",12,"Enemies","Helmet rotor robot"],["mm2","mm2.nes",22,"Enemies","Wood Man stage bat robot"],["mm3","mm3.nes",20,"Bosses","Top Man stage-intro pose"],["mm4","mm4.nes",21,"Bosses","Bright Man stage-intro pose"],["mm5","mm5.nes",19,"Bosses","Napalm Man stage-intro pose"],["mm6","mm6.nes",19,"Bosses","Tomahawk Man stage-intro pose"],["bm","bm.nes",10,"Enemies","Cavern creature"],["cv1","cv1.nes",11,"Enemies","Stage 1 zombie walking"],["cv2","cv2.nes",27,"Characters","Simon rear-facing pose"],["cv3","cv3.nes",10,"Characters","Trevor kneeling"],["glr","glr.nes",26,"Enemies","Red corridor drone"],["crys","crys.nes",10,"Characters","Hero front-facing"],["dw1","dw1.nes",100,"Characters","Tantegel guard (side pose)"],["dw2","dw2.nes",181,"Characters","Moonbrooke soldier (front pose)"],["dw3","dw3.nes",301,"Characters","Hero\u2019s mother (side pose)"],["ff1","ff1.nes",148,"Enemies","Imp"],["dw4","dw4.nes",366,"Characters","Royal guard (front pose)"]]);
  cases.push(["ff1","ff1.nes",148,"Bosses","CHAOS"]);
  for(const [game,count,group,refFile,id] of [["dw1",100,"Bosses","dw1-refs",39],["dw1",100,"Item labels","dw1-items-refs",0],["dw2",181,"Bosses","dw2-refs",82],["dw2",181,"Item labels","dw2-items-refs",1],["dw3",301,"Item labels","dw3-items-refs",0],["dw3",301,"Bosses","dw3-monster-refs",133],["dw4",366,"Item labels","dw4-items-refs",14],["dw4",366,"Bosses","dw4-monster-refs",174]]){
    const ref=JSON.parse(read("../tests/dw-art/"+refFile+".json"))[id];refs[[game,group,ref.name].join("/")]=ref;
    cases.push([game,game+".nes",count,group,ref.name]);
  }
  for(const [id,ref] of Object.entries(JSON.parse(read("../tests/dw-art/dw4-necrosaro-refs.json")))){
    refs[["dw4","Bosses",ref.name].join("/")]=ref;
    cases.push(["dw4","dw4.nes",366,"Bosses",ref.name]);
  }
  const eventRefs=JSON.parse(read("../tests/dw-art/dw-event-refs.json"));
  const rosterRefs=JSON.parse(read("../tests/dw-art/dw-roster-motion-refs.json"));
  const eventLabels={
    dw1:[["torch","Torch — treasure acquisition"],["gold","120 gold — treasure acquisition"],["treasure-chest","Treasure chest — native map tile"],["magic-key","Magic Key — treasure acquisition"]],
    dw2:[["copper-sword","Copper Sword — treasure acquisition"],["gold","50 gold — treasure acquisition"],["treasure-chest","Treasure chest — native map tile"],["medical-herb","Medical Herb — shop acquisition"],["antidote-herb","Antidote Herb — shop acquisition"]],
    dw3:[["gold","Royal starting funds — acquisition"],["medical-herb","Medical Herb — shop acquisition"],["antidote-herb","Antidote Herb — shop acquisition"],["wing-of-wyvern","Wing of Wyvern — shop acquisition"],["cypress-stick","Cypress Stick — shop acquisition"],["clothes","Clothes — shop acquisition"]],
    dw4:[["medical-herb","Medical Herb — shop acquisition"],["antidote-herb","Antidote Herb — shop acquisition"],["fairy-water","Fairy Water — shop acquisition"],["wing-of-wyvern","Wing of Wyvern — shop acquisition"],["club","Club — weapon shop acquisition"]]
  };
  const eventCounts={dw1:100,dw2:181,dw3:301,dw4:366};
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
    const representative=Object.values(rosterRefs[game]).sort((a,b)=>Object.keys(b.frames).length-Object.keys(a.frames).length)[0];
    refs[[game,"Combat animations",representative.label].join("/")]=representative.sheet;
    cases.push([game,game+".nes",eventCounts[game],"Combat animations",representative.label]);
  }
  const selector=process.argv.indexOf("--games"),games=selector<0?null:new Set((process.argv[selector+1]||"").split(","));
  if(games)for(const game of games)assert.ok(cases.some(c=>c[0]===game),"Unknown UI fixture game: "+game);
  const sha=b=>createHash("sha256").update(b).digest("hex");
  for(const [game,file,count,group,label] of cases.filter(c=>!games||games.has(c[0]))){
    const bytes=new Uint8Array(fs.readFileSync(join(process.argv[romDir+1],file))),before=sha(bytes);
    await window.ForgeExplorer.load({name:file,size:bytes.length,arrayBuffer:async()=>bytes.buffer});
    assert.equal(rx("native-art").hidden,false,game);
    await rx("native-read").fire("click");assert.equal(rx("native-results").hidden,false,rx("native-message").textContent);
    assert.equal(rx("native-group").children.reduce((n,o)=>n+Number(o.textContent.match(/\((\d+)\)$/)[1]),0),count);
    rx("native-group").value=group;await rx("native-group").fire("change");
    const selected=rx("native-asset").children.find(o=>o.textContent===label);
    assert.ok(selected);rx("native-asset").value=selected.value;await rx("native-asset").fire("change");
    const ref=refs[[game,group,label].join("/")];assert.equal(sha(rx("native-preview").data),ref.sha256);
    assert.equal(rx("native-play").hidden,group!=="Combat animations");
    assert.equal(rx("native-sheet").hidden,group!=="Combat animations");
    if(group==="Combat animations"){
      const c=Object.values(rosterRefs[game]).find(c=>c.label===label);
      const finalRef=c?c.frames.normal:eventRefs[game].combat.normal;
      await rx("native-play").fire("click");assert.equal(sha(rx("native-preview").data),finalRef.sha256);
      assert.ok(rx("native-message").textContent.includes("effect complete"));
      await rx("native-sheet").fire("click");assert.equal(sha(rx("native-preview").data),ref.sha256);
    }
    await rx("native-png").fire("click");assert.equal(sha(encoded.rgba),ref.sha256);assert.equal(encoded.width,ref.w);
    await rx("native-png8").fire("click");assert.equal(encoded.width,ref.w*8);assert.equal(encoded.height,ref.h*8);
    const sampled=new Uint8ClampedArray(ref.w*ref.h*4);
    for(let y=0;y<ref.h;y++)for(let x=0;x<ref.w;x++)sampled.set(encoded.rgba.subarray((y*8*encoded.width+x*8)*4,(y*8*encoded.width+x*8)*4+4),(y*ref.w+x)*4);
    assert.equal(sha(sampled),ref.sha256);
    await rx("native-zip").fire("click");
    assert.equal(downloaded.type,"application/zip");const zip=await downloaded.arrayBuffer(),dv=new DataView(zip);
    if(group==="Combat animations"){
      // The existing category sheet export stays intact, with per-frame PNGs
      // and a per-clip timing JSON added only to this new category.
      const entryMap=new Map(),decoder=new TextDecoder();
      for(let at=0;dv.getUint32(at,true)===0x04034b50;){
        const size=dv.getUint32(at+18,true),len=dv.getUint16(at+26,true),extra=dv.getUint16(at+28,true);
        const path=decoder.decode(new Uint8Array(zip,at+30,len)),start=at+30+len+extra;
        entryMap.set(path,new Uint8Array(zip,start,size));at=start+size;
      }
      let expected=rx("native-asset").children.length*2;
      const oldClips=Object.entries(eventRefs[game].sheets).map(([key,sheet])=>({key,sheet,frames:eventRefs[game].combat,label:"Slime — "+({"hit-flash":"damage flash","screen-shake":"enemy attack screen shake","hit-blink":"damage blink"}[key])}));
      const newClips=Object.entries(rosterRefs[game]).map(([key,c])=>({key,...c}));
      for(const {key,sheet,frames,label} of [...oldClips,...newClips]){
        const slug=label.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
        const path=game+"/animations/combat-animations-"+slug+"-"+key+"/animation.json";
        assert.ok(entryMap.has(path),path);const a=JSON.parse(decoder.decode(entryMap.get(path))),base=path.slice(0,-"animation.json".length);
        assert.deepEqual(a.timeline,sheet.timeline);assert.equal(a.finalFrame,"normal");
        for(const f of a.frames){
          const native=entryMap.get(base+"1x/"+f.key+".png"),scaled=entryMap.get(base+"8x/"+f.key+".png");
          assert.equal(sha(native),frames[f.key].sha256);assert.equal(scaled.length,native.length*64);
        }
        expected+=a.frames.length*2+1;
      }
      assert.equal(dv.getUint16(zip.byteLength-14,true),expected);
    }else assert.equal(dv.getUint16(zip.byteLength-14,true),rx("native-asset").children.length*2);
    await rx("native-edit").fire("click");assert.equal(namedEditor.meta.sourceGame,game);assert.equal(sha(namedEditor.base.rgba),ref.sha256);
    assert.equal(sha(bytes),before);
    console.log(game,count,"named-art UI selection, 1x/8x canvas, ZIP and Bigger art handoff passed");
  }
}
