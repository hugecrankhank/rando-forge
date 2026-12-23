import fs from "node:fs";
const read=name=>fs.readFileSync(new URL(name,import.meta.url),"utf8");
async function regression(core,cross,selection,app,native,html,workspace,frames){
  let n=0,active=null,scroll=null,exported=[],encoded=null;
  const ok=(v,m)=>{if(!v)throw Error(m);n++};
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
    click(){if(this.download)exported.push(this.download);else return this.fire("click")}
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
    toBlob(fn){encoded={width:this.width,height:this.height,rgba:this.data.slice()};fn({type:"image/png",size:this.data.length})}
  }
  const elements={};for(const m of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){const [full,tag,attrs,id]=m,e=tag==="canvas"?new Canvas():new El(tag);const value=attrs.match(/\bvalue="([^"]*)"/);e.value=value?.[1]||"";e.hidden=/\bhidden\b/.test(attrs);e.open=/\bopen\b/.test(attrs);e.checked=/\bchecked\b/.test(attrs);e.disabled=/\bdisabled\b/.test(attrs);if(tag==="canvas"){e.width=+(attrs.match(/\bwidth="(\d+)"/)?.[1]||16);e.height=+(attrs.match(/\bheight="(\d+)"/)?.[1]||16)}if(tag==="select"){const tail=html.slice(m.index+full.length).split("</select>")[0],opts=[...tail.matchAll(/<option([^>]*)>([^<]*)<\/option>/g)];const o=opts.find(x=>/\bselected\b/.test(x[1]))||opts[0];if(o)e.value=o[1].match(/\bvalue="([^"]*)"/)?.[1]??o[2];}elements[id]=e}
  const $=id=>{if(!elements[id])throw Error("Missing element "+id);return elements[id]};
  const document={getElementById:$,createElement:tag=>tag==="canvas"?new Canvas():new El(tag),body:new El("body"),addEventListener(){},get activeElement(){return active}};
  const window={document,confirm:()=>true};
  const storage=new Map(),localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
  const fakeUrl={createObjectURL:()=>"blob:fixture",revokeObjectURL(){}};
  const fakeBlob=class {constructor(a,o){this.type=o?.type;this.parts=a}};
  const event=class{constructor(type){this.type=type}};
  let render;
  const rgba=new Uint8ClampedArray(1024);for(let y=1;y<15;y++)for(let x=3;x<13;x++)rgba.set([x%2?248:0,y%2?248:0,248,255],(y*16+x)*4);
  // Synthetic hardware-indexed shield: unused and duplicate palette entries
  // must not be reordered by opening it as ordinary RGB artwork.
  const indexed={w:16,h:16,nes:false,palettes:[[0,0,0,0,0,0,0,0,0,0x000000,0x0000ff,0xffffff,0x10ef31,0x10ef31,0x8439ff,0xc6ff00]],banks:[0,0,0,0],pixels:Array(256).fill(0)};
  const words=[0,0,0,0,0,0,0,0,0,0x0000,0x7c00,0x7fff,0x1722,0x1722,0x59f0,0x03f8];
  indexed.palettes[0]=words.map(w=>[w&31,w>>5&31,w>>10&31].reduce((a,v)=>(a<<8)|Math.round(v*255/31),0));
  const shieldRgba=new Uint8ClampedArray(1024);
  for(let y=1;y<15;y++)for(let x=3;x<13;x++){const j=y*16+x,v=12+(x+y)%4,c=indexed.palettes[0][v];indexed.pixels[j]=v;shieldRgba.set([c>>16&255,c>>8&255,c&255,255],j*4);}
  const records=["bombs-3","speed-booster","missile","super-missile","mirror-shield","tempered-sword","golden-sword","hookshot","master-sword"].map(id=>({id,writable:false,note:"fixture"}));let game="sm";
  const indexedIds=new Set(["mirror-shield","tempered-sword","golden-sword","hookshot","master-sword"]);
  Object.assign(records.find(r=>r.id==="master-sword"),{paletteVariants:true,poses:["native","flash-row-1","flash-row-4"]});
  const N={identify:async()=>({game,revision:game==="sm"?"Super Metroid Japan/USA":game==="z2"?"Zelda II USA":"ALttP Japan",hash:"a".repeat(64),inventory:game==="alttp"?[{id:"hookshot",display:"inventory",writable:false,note:"Native inventory",poses:undefined}]:[],named:game==="z2"?Array.from({length:18},(_,i)=>({id:"fixture-"+i,writable:false,note:"fixture"})):records.filter(x=>game==="sm"?x.id!=="bombs-3"&&!indexedIds.has(x.id):x.id==="bombs-3"||indexedIds.has(x.id))}),render:(_c,r)=>indexedIds.has(r?.id)?shieldRgba:rgba,indexedNative:(_c,r)=>indexedIds.has(r?.id)?indexed:(()=>{const p=game==="z2"?[0,0x001fb2,0xffffff,0x000000]:[0,...Array.from({length:15},(_,i)=>i===0?0xffffff:0x0000ff)];const pixels=Array.from({length:256},(_,i)=>rgba[i*4+3]?1:0);return {w:16,h:16,nes:game==="z2",palettes:[p],banks:[0,0,0,0],pixels}})(),aliases:()=>[]};
  // Image files use the browser decoder in production. Exercise its exact
  // import callback using a synthetic RGBA raster with transparent margins.
  const big=new Uint8ClampedArray(1254*1254*4);
  for(let y=130;y<1060;y++)for(let x=217;x<1037;x++){const insideX=x-217,insideY=y-130;const c=insideX<180||insideX>=640?[112,64,144,255]:insideY>330&&insideY<600&&insideX>320&&insideX<490?[240,248,32,255]:[32,96,0,255];big.set(c,(y*1254+x)*4)}
  const FakeImage=class{constructor(){this.naturalWidth=this.naturalHeight=this.width=this.height=1254;this.data=big}async decode(){}};
  const run=new Function("document","window","localStorage","ForgeROM","URL","Blob","Event","setTimeout","Image",core+"\n"+cross+"\n"+selection+"\n"+workspace+"\n"+frames+"\n"+app+"\n"+native+"\nreturn window.ForgeEditor;");
  const E=run(document,window,localStorage,N,fakeUrl,fakeBlob,event,()=>{},FakeImage);
  ok(typeof E.importNative==="function","editor boot");
  const W=window.ForgeWorkspace;
  ok(W.current==="artist"&&!$("workspace-artist").hidden&&$("workspace-extract").hidden&&$("workspace-editor").hidden,"artist is default");
  ok($("project-settings").hidden,"project settings hidden in artist");
  await $("mode-extract").fire("click");
  ok(W.current==="extract"&&!$("workspace-extract").hidden&&$("workspace-artist").hidden,"extract navigation");
  ok(!$("project-settings").hidden&&!$("project-settings").open,"basic extraction hides advanced settings");
  $("raw-import-section").open=true;await $("raw-import-section").fire("toggle");
  ok($("project-settings").open,"advanced raw tile tools open shared settings");
  $("artist-import-section").open=false;await $("mode-artist").fire("click");
  ok(!$("artist-import-section").open,"collapse state retained");
  ok($("mode-artist").attrs["aria-pressed"]==="true"&&$("mode-extract").attrs["aria-pressed"]==="false","active mode announced");
  await $("mode-extract").fire("click");
  const file={name:"fixture.sfc",size:1,arrayBuffer:async()=>new ArrayBuffer(1)};
  $("native-src-rom").files=[file];await $("native-src-rom").fire("change");
  ok(!$("native-open").disabled,"source ROM opens");
  for(const id of ["speed-booster","missile","super-missile","mirror-shield","tempered-sword","golden-sword","hookshot","master-sword","bombs-3"]){
    if(id==="mirror-shield"){game="alttp";await $("native-src-rom").fire("change")}
    $("native-src-item").value=id;await $("native-src-item").fire("change");
    $("target").value="z1";$("frame").value="8x8";$("fit").value="fit";$("alpha").value=0;$("multi").checked=true;
    await $("mode-extract").fire("click");scroll=null;active=null;await $("native-open").fire("click");
    ok(W.current==="editor"&&!$("workspace-editor").hidden&&$("workspace-extract").hidden&&$("project-settings").open,id+" auto switches to editor");
    ok($("native-open-status").textContent.startsWith("Opened "),id+" success");
    ok($("item").value===id&&$("source-game").value===game&&$("target").value===game,id+" native destination");
    ok($("frame").value==="16x16"&&$("fit").value==="native"&&+$("alpha").value===128&&!$("multi").checked,id+" resets incompatible settings");
    ok(scroll===$("sprite-editor")&&active===$("editor"),id+" jumps and focuses");
    ok($("target-info").textContent.startsWith("SNES 4bpp")&&E.artwork().rgba.some((v,i)=>i%4===3&&v),id+" actual painted output");
    ok($("editor-context").textContent.includes(id.replace(/-/g," ")),id+" visible context");
    const expectedRgba=indexedIds.has(id)?shieldRgba:rgba;
    if(indexedIds.has(id)){
      ok(JSON.stringify(E.sprite().palettes)===JSON.stringify(indexed.palettes),"native hardware swatches retained in editor");
      ok(JSON.stringify(E.sprite().pixels)===JSON.stringify(indexed.pixels),"duplicate-color native indices retained in editor");
      ok(E.artwork().rgba.every((v,i)=>v===shieldRgba[i]),"native editor canvas matches exact pixels");
      ok($("editor-context").textContent.includes("Native palette slots preserved"),"indexed import status");
    }
    await $("native-png").fire("click");
    ok(exported.at(-1)===game+"-"+id+"-1x.png"&&encoded.width===16&&encoded.height===16&&encoded.rgba.every((v,i)=>v===expectedRgba[i]),id+" original PNG");
    await $("native-png8").fire("click");
    ok(exported.at(-1)===game+"-"+id+"-8x.png"&&encoded.width===128&&encoded.height===128,id+" scaled PNG");
    ok(encoded.rgba.every((v,i)=>v===expectedRgba[(Math.floor(Math.floor(i/4)/128/8)*16+Math.floor((Math.floor(i/4)%128)/8))*4+i%4]),id+" exact nearest neighbor");
    if(id==="master-sword"){
      ok(!$("native-pose-label").hidden&&$("native-pose").children.length===3&&$("native-pose").value==="0","native sword palette is default");
      $("native-pose").value="2";await $("native-pose").fire("change");await $("native-png").fire("click");
      ok(exported.at(-1)==="alttp-master-sword-flash-row-4-1x.png","alternate sword flash gets distinct PNG name");
    }
  }
  await $("mode-extract").fire("click");
  $("native-src-item").value="hookshot";await $("native-src-item").fire("change");
  ok(!$("native-source-view-label").hidden,"ALTTP offers distinct artwork views");
  $("native-source-view").value="inventory";await $("native-source-view").fire("change");
  ok($("native-src-item").value==="hookshot"&&$("native-src-item").children.length===1,"inventory view preserves matching item");
  ok($("native-extract-all").textContent.includes("inventory"),"separate inventory bulk export");
  await $("native-open").fire("click");ok($("display").value==="inventory"&&$("item").value==="hookshot","inventory opens with matching display and item ID");
  await $("native-png").fire("click");ok(exported.at(-1)==="alttp-hookshot-inventory-1x.png","inventory PNG distinct filename");
  await $("mode-extract").fire("click");$("native-source-view").value="pickup";await $("native-source-view").fire("change");
  ok($("native-src-item").value==="hookshot","return to native pickup with selection");
  await $("native-open").fire("click");ok($("display").value==="pickup","pickup view remains unchanged");
  $("native-src-item").value="bombs-3";await $("native-src-item").fire("change");await $("native-open").fire("click");
  const edited=Array.from(E.artwork().rgba);
  $("artist-search").value="hookshot";$("artist-pending").hidden=false;
  await $("editor-back-artist").fire("click");
  ok(W.current==="artist"&&$("artist-search").value==="hookshot"&&!$("artist-pending").hidden,"artist view and pending mappings preserved");
  await $("mode-editor").fire("click");
  ok(JSON.stringify(Array.from(E.artwork().rgba))===JSON.stringify(edited),"switches preserve editor pixels");
  ok(storage.get("sprite-forge-v2-workspace")==="editor","last workspace preference saved");
  await $("editor-back-extract").fire("click");
  ok(W.current==="extract"&&$("native-src-item").value==="bombs-3"&&!$("native-png").disabled,"ROM source and selection survive navigation");
  const art={game:"sm",item:"hyper-beam",display:"pickup",w:16,h:16,rgba,scale:1,name:"Hyper Beam master"};
  E.importArtist(art);
  ok(W.current==="editor"&&!$("workspace-editor").hidden&&$("item").value==="hyper-beam","artist opens shared editor");
  // Regression: native mode previously cropped the center of a large PNG.
  // The newly loaded image must reset that mode and retain all colors.
  $("target").value="sm";$("source-game").value="sm";$("frame").value="16x16";$("fit").value="native";$("alpha").value=255;
  $("auto-trim").checked=true;
  $("image").files=[{name:"16x16 Hyper Beam Pickup Sprite.png",size:65536}];
  await $("image").fire("change");
  ok($("fit").value==="fit"&&+$("alpha").value===128,"oversized import resets inherited native scaling and alpha cutoff");
  ok(+$("cx").value===217&&+$("cy").value===130&&+$("cw").value===820&&+$("ch").value===930,"trimmed transparent margins");
  ok($("source-info").textContent.includes("1254 × 1254"),"true source dimensions retained");
  const artPixels=E.artwork().rgba;
  const visibleColors=new Set(Array.from({length:artPixels.length/4},(_,i)=>i*4).filter(i=>artPixels[i+3]).map(i=>Array.from(artPixels.subarray(i,i+3)).join(",")));
  ok(visibleColors.size===3,"all visible source color groups survive native conversion");
  ok(artPixels.some((v,i)=>i%4===3&&v===0),"fitted aspect ratio preserves transparency");
  const beforeCrop=Array.from(artPixels);
  $("fit").value="native";await $("convert").fire("click");
  ok($("status").classes.has("error")&&$("status").textContent.includes("does not rescale"),"oversized native crop rejected visibly");
  ok(JSON.stringify(Array.from(E.artwork().rgba))===JSON.stringify(beforeCrop),"failed conversion leaves previous sprite intact");
  await $("full-source").fire("click");
  ok($("fit").value==="fit"&&+$("cw").value===1254&&+$("ch").value===1254,"full image button restores crop");
  await $("trim-source").fire("click");
  ok(+$("cw").value===820&&+$("ch").value===930,"manual trim restores visible bounds");
  ok(JSON.stringify(Array.from(E.artwork().rgba))===JSON.stringify(beforeCrop),"manual trim produces identical output");
  $("auto-trim").checked=false;$("fit").value="native";
  $("image").files=[{name:"Keep transparent padding.png",size:65536}];await $("image").fire("change");
  ok(+$("cx").value===0&&+$("cy").value===0&&+$("cw").value===1254&&$("fit").value==="fit","disabled trimming preserves full image and fits");
  ok(W.current==="editor"&&scroll===$("sprite-editor"),"image import remains in editor");
  const baseRot=E.artwork().rgba.slice(),eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  $("rotate-fit").checked=true;await $("rotate-cw").fire("click");const angle45=E.artwork().rgba.slice();
  ok(!eq(angle45,baseRot),"native rotation changed the pixels");ok($("status").textContent.includes("45°"),"native rotation status");
  await $("rotate-ccw").fire("click");ok(eq(E.artwork().rgba,baseRot),"opposite turns recover starting art");
  for(let i=0;i<8;i++)await $("rotate-cw").fire("click");
  ok(eq(E.artwork().rgba,baseRot),"eight clicks recover exact native image");
  await $("undo").fire("click");ok(!eq(E.artwork().rgba,baseRot),"rotation is undoable");await $("redo").fire("click");ok(eq(E.artwork().rgba,baseRot),"rotation is redoable");
 await $("rotate-cw-90").fire("click");
 ok(!eq(E.artwork().rgba,baseRot)&&$("status").textContent.includes("clockwise 90°"),"quarter turn from toolbar");
 await $("undo").fire("click");ok(eq(E.artwork().rgba,baseRot),"quarter turn is one undo step");
 for(let i=0;i<4;i++)await $("rotate-ccw-90").fire("click");
 ok(eq(E.artwork().rgba,baseRot)&&$("status").textContent.includes("counterclockwise 90°"),"four quarter turns restore exact pixels");
  for(const game of ["z1","z2","m1"]){
    $("target").value=game;await $("convert").fire("click");
    const picker=$("color-edit").children[0],original=picker.children[0].attrs["aria-label"];
    picker.open=true;await picker.fire("toggle");
    const entries=picker.children[1].children;
    const entry=entries.find(b=>b.children[0].children[1]==="$05 · #800024");
    ok(entry?.children[0].children[0].style.backgroundColor==="#800024",game+" shows the matching swatch");
    ok(entries.filter(b=>b.attrs["aria-pressed"]==="true").length===1,"one active NES color");
    await entry.onclick();
    ok($("color-edit").querySelector("summary").attrs["aria-label"].includes("$05 · #800024"),"swatch selection updates current color");
    await $("undo").fire("click");
    ok($("color-edit").querySelector("summary").attrs["aria-label"]===original,"swatch edit undo");
  }
  const first=E.sprite();
  await $("frames-duplicate").fire("click");
  ok($("frames-count").textContent==="Frame 2 of 2","duplicate opens an independent frame");
  await $("flip-x").fire("click");
  const second=E.sprite();
  await $("frames-list").children[0].onclick();
  ok(JSON.stringify(E.sprite())===JSON.stringify(first),"frame switching preserves original");
  await $("frames-list").children[1].onclick();
  ok(JSON.stringify(E.sprite())===JSON.stringify(second),"frame switching preserves edit");
  await $("undo").fire("click");
  ok(JSON.stringify(E.sprite())===JSON.stringify(first),"undo follows the active frame");
  const saved=JSON.parse(localStorage.getItem("sprite-forge-v2-project"));
  ok(saved.animation.active===1&&saved.animation.frames.length===2,"autosave includes the timeline");
  await $("frames-export-strip").fire("click");
  ok(encoded.width===first.w*2&&encoded.height===first.h,"strip export keeps both complete cells");
  $("frames-output-scale").value="8";await $("frames-export-one").fire("click");
  ok(encoded.width===first.w*8&&encoded.height===first.h*8,"single-frame 8x export");
  // Arbitrary native artwork: keep source game, pad without resizing,
  // and send the visible sprite to the normal console editor.
  const small=new Uint8ClampedArray(12*20*4);
  for(let y=0;y<20;y++)for(let x=0;x<12;x++)small.set([252,188,60,255],(y*12+x)*4);
  const direct=E.importNativeArtwork("smb1","fixture-frame",{w:12,h:20,rgba:small},"fixture");
  ok(direct.w===16&&direct.h===24&&W.current==="editor","variable sprite imports to tile-aligned pixel editor");
  ok(E.meta().source==="smb1"&&E.meta().target==="smb1"&&$("fit").value==="native","same game and no resizing");
  const nativeArt=E.artwork();
  let visible=0;for(let i=3;i<nativeArt.rgba.length;i+=4)if(nativeArt.rgba[i])visible++;
  ok(visible===12*20&&nativeArt.rgba[(2*16+2)*4+3]===255&&nativeArt.rgba[3]===0,"original dimensions centered with transparent padding");
  const nativeNES={w:16,h:16,nes:true,palettes:[[0,0xffffff,0xffffff,0],[0,0x001fb2,0xff7757,0]],paletteCodes:[[15,0x30,0x20,15],[15,1,0x26,15]],banks:[0,1,0,1],pixels:Array.from({length:256},(_,i)=>i%5?i%3+1:0)};
  const nativeNESRgba=Uint8ClampedArray.from(nativeNES.pixels.flatMap((v,i)=>{const c=nativeNES.palettes[nativeNES.banks[(i>>7)*2+((i%16)>>3)]][v];return v?[c>>16&255,c>>8&255,c&255,255]:[0,0,0,0]}));
  E.importNative("m1","fixture-native",nativeNESRgba,"test",nativeNES);
  ok(JSON.stringify(E.sprite())===JSON.stringify(nativeNES),"NES native indices, banks and codes preserved");
  ok(E.artwork().rgba.every((v,i)=>v===nativeNESRgba[i]),"NES native pixels including opaque black preserved");
  await $("png").fire("click");
  ok(encoded.rgba.every((v,i)=>v===nativeNESRgba[i]),"NES editor PNG matches extraction");
  const beforeOversize=JSON.stringify(E.sprite());
  let large=false;try{E.importNativeArtwork("smb1","fixture-sheet",{w:33,h:16,rgba:new Uint8ClampedArray(33*16*4)},"fixture")}catch{large=true}
  ok(large&&JSON.stringify(E.sprite())===beforeOversize,"oversize sheet rejected without changing editor");
  let bad=false;try{E.importNative("sm","missile",new Uint8ClampedArray(1024),"fixture")}catch{bad=true}
  ok(bad,"transparent rejected");
  await $("mode-extract").fire("click");window.ForgeEditor=null;await $("native-open").fire("click");
  ok($("native-open-status").classes.has("error")&&$("native-open-status").textContent.includes("did not initialize"),"local visible bridge failure");
  ok(!$("native-png").disabled,"fallback export remains available");
  // PR #25: ROM source menu stays concise, including after Explorer navigation.
  game="z2";await $("native-src-rom").fire("change");
  ok($("native-src-item").children.length===18,"Zelda II source lists only the 18 native fixture entries");
  ok($("native-src-info").textContent==="Zelda II USA · 18 item sprites · aaaaaaaaaaaa…","ROM tab omits long art-only explanations");
  await $("mode-explorer").fire("click");ok(W.current==="explorer"&&$("workspace-extract").hidden,"Explorer opens separately");
  await $("mode-extract").fire("click");ok($("native-src-info").textContent==="Zelda II USA · 18 item sprites · aaaaaaaaaaaa…","ROM info preserved across Explorer navigation");

  return n;
}

console.log("Passed "+await regression(...["core.js","cross.js","selection.js","app.js","native-workbench.js","index.html","workspace.js","frames.js"].map(read))+" workspace, editor import and PNG assertions.");
