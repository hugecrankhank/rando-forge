// Local SNES graphics inspection. No cartridge graphics are stored in this source.
"use strict";
const ForgeAlttpArt = (() => {
 const hex=(v,n=2)=>v.toString(16).padStart(n,"0"), eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const rgb=w=>ForgeCore.rgb(ForgeCore.fromWord(w&0x7fff));
 const image=(w,h)=>({w,h,rgba:new Uint8ClampedArray(w*h*4)});
 const u16=(b,a)=>b[a]|b[a+1]<<8;
 function crop(p,r){
  if(![r.x,r.y,r.w,r.h].every(Number.isInteger)||r.x<0||r.y<0||r.w<1||r.h<1||r.x+r.w>p.w||r.y+r.h>p.h)throw Error("Choose a region inside the image.");
  const out=image(r.w,r.h);for(let y=0;y<r.h;y++)out.rgba.set(p.rgba.subarray(((r.y+y)*p.w+r.x)*4,((r.y+y)*p.w+r.x+r.w)*4),y*r.w*4);return out;
 }
 function frame(p){
  if(!p||!Number.isInteger(p.w)||!Number.isInteger(p.h)||p.w<1||p.h<1||p.w>512||p.h>478||p.data.length!==p.w*p.h)throw Error("Invalid emulator frame.");
  const out=image(p.w,p.h);for(let i=0;i<p.data.length;i++){const v=p.data[i];out.rgba.set([Math.round((v>>11)*255/31),Math.round((v>>5&63)*255/63),Math.round((v&31)*255/31),255],i*4)}return out;
 }
 function snapshot(bytes){
  if(!(bytes instanceof Uint8Array)||bytes.length>16*1024*1024)throw Error("Invalid SNES graphics snapshot.");
  const ascii=(a,n)=>String.fromCharCode(...bytes.subarray(a,a+n));
  if(ascii(0,14)!=="#!s9xsnp:0014\n")throw Error("Use the bundled Snes9x snapshot format (0014).");
  const b={};for(let a=14;a<bytes.length;){if(a+11>bytes.length||!/^.{3}:\d{6}:$/.test(ascii(a,11)))throw Error("Invalid snapshot block header.");const key=ascii(a,3),n=Number(ascii(a+4,6));if(!n||a+11+n>bytes.length||Object.hasOwn(b,key))throw Error("Truncated or duplicate snapshot block.");b[key]=bytes.subarray(a+11,a+11+n);a+=11+n;}
  if(b.PPU?.length<1984||!b.PPU||b.VRA?.length!==65536||!b.FIL||b.FIL.length<0x2134)throw Error("Missing or unsupported PPU, VRAM or register data.");
  const dv=new DataView(b.PPU.buffer,b.PPU.byteOffset,b.PPU.byteLength);
  const colors=Array.from({length:256},(_,i)=>dv.getUint16(64+i*2)&0x7fff);
  return {ppu:b.PPU,vram:b.VRA,regs:b.FIL,colors};
 }
 function pixel(p,address,bpp,x,y){
  let n=0;for(let k=0;k<bpp;k++){const a=(address+(k>>1)*16+y*2+(k&1))&65535;n|=(p.vram[a]>>(7-x)&1)<<k}return n;
 }
 function objects(p){
  const settings=p.regs[0x2101],mode=settings>>5,base=(settings&3)<<14,nameSelect=((settings>>3&3)+1)*8192;
  const sizes=[[[8,8],[16,16]],[[8,8],[32,32]],[[8,8],[64,64]],[[16,16],[32,32]],[[16,16],[64,64]],[[32,32],[64,64]],[[16,32],[32,64]],[[16,32],[32,32]]][mode];
  const d=new DataView(p.ppu.buffer,p.ppu.byteOffset,p.ppu.byteLength),out=[];
  for(let slot=0;slot<128;slot++){
   const a=576+slot*11,x=d.getInt16(a),rawY=d.getUint16(a+2),name=d.getUint16(a+6)&511,pal=p.ppu[a+9]&7,[w,h]=sizes[p.ppu[a+10]?1:0],y=rawY>=256-h?rawY-256:rawY;
   if(x>=256||x+w<=0||y>=224||y+h<=0)continue;
   const o={slot,x,y,w,h,name,palette:pal,priority:p.ppu[a+8],flipX:!!p.ppu[a+4],flipY:!!p.ppu[a+5],base,nameSelect};
   const art=image(w,h);let visible=false;
   for(let py=0;py<h;py++)for(let px=0;px<w;px++){
    const sx=o.flipX?w-1-px:px,sy=o.flipY?h-1-py:py;
    const tile=((name+(sy>>3)*16)&240)|((name+(sx>>3))&15);
    const addr=(base+tile*32+(name&256?nameSelect:0))&65535,n=pixel(p,addr,4,sx&7,sy&7);
    if(n){art.rgba.set([...rgb(p.colors[128+pal*16+n]),255],(py*w+px)*4);visible=true;}
   }
   if(visible)out.push({...o,art});
  }
  return out;
 }
 function objectLayer(items,slots=null){
  const out=image(256,224),subset=slots===null?items:items.filter(o=>slots.includes(o.slot));
  // The layer is raw OBJ data, without BG occlusion, color math or scanline limits.
  for(const o of [...subset].sort((a,b)=>b.slot-a.slot))for(let y=0;y<o.h;y++)for(let x=0;x<o.w;x++){
   const dx=o.x+x,dy=o.y+y,i=(y*o.w+x)*4;if(dx>=0&&dx<out.w&&dy>=0&&dy<out.h&&o.art.rgba[i+3])out.rgba.set(o.art.rgba.subarray(i,i+4),(dy*out.w+dx)*4);
  }
  return out;
 }
 // Candidates group *visible* opaque bounds, not guessed game objects.
 // Adjacent actors can still merge; the user may select/deselect individual parts.
 function opaqueBounds(o){
  let x0=256,y0=224,x1=-1,y1=-1;
  for(let y=0;y<o.h;y++)for(let x=0;x<o.w;x++){
   const dx=o.x+x,dy=o.y+y;if(dx<0||dx>=256||dy<0||dy>=224||!o.art.rgba[(y*o.w+x)*4+3])continue;
   x0=Math.min(x0,dx);y0=Math.min(y0,dy);x1=Math.max(x1,dx);y1=Math.max(y1,dy);
  }
  return x1<0?null:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
 }
 function groupObjects(items,gap=2,samePalette=false){
  if(!Number.isInteger(gap)||gap<0||gap>16)throw Error("Group gap must be 0–16 pixels.");
  const parts=items.map(o=>({o,b:opaqueBounds(o)})).filter(v=>v.b),p=parts.map((_,i)=>i);
  const root=i=>{while(p[i]!==i){p[i]=p[p[i]];i=p[i];}return i;};
  for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
   const a=parts[i],b=parts[j];
   if(samePalette&&a.o.palette!==b.o.palette)continue;
   const dx=Math.max(0,a.b.x-(b.b.x+b.b.w),b.b.x-(a.b.x+a.b.w)),dy=Math.max(0,a.b.y-(b.b.y+b.b.h),b.b.y-(a.b.y+a.b.h));
   if(dx<=gap&&dy<=gap){const x=root(i),y=root(j);if(x!==y)p[y]=x;}
  }
  const sets=new Map();
  for(let i=0;i<parts.length;i++){const key=root(i),a=sets.get(key)||[];a.push(parts[i]);sets.set(key,a);}
  return [...sets.values()].map(set=>{
   const x=Math.min(...set.map(v=>v.b.x)),y=Math.min(...set.map(v=>v.b.y)),r=Math.max(...set.map(v=>v.b.x+v.b.w)),b=Math.max(...set.map(v=>v.b.y+v.b.h));
   return {bounds:{x,y,w:r-x,h:b-y},slots:set.map(v=>v.o.slot).sort((a,b)=>a-b),palettes:[...new Set(set.map(v=>v.o.palette))].sort((a,b)=>a-b)};
  }).sort((a,b)=>a.bounds.y-b.bounds.y||a.bounds.x-b.bounds.x||a.slots[0]-b.slots[0]);
 }
 function trackGroup(previous,groups,maxDistance=32){
  if(!previous?.bounds||!previous.slots.length)throw Error("Select a candidate group first.");
  const p=previous.bounds,cx=p.x+p.w/2,cy=p.y+p.h/2,rank=[];
  for(const g of groups){const b=g.bounds,d=Math.hypot(b.x+b.w/2-cx,b.y+b.h/2-cy);
   const same=g.slots.filter(i=>previous.slots.includes(i)).length,overlap=same/Math.max(g.slots.length,previous.slots.length);
   // Stop rather than transfer to an unrelated object. Different hardware slot
   // numbering is not silently assumed to mean the same actor.
   if(!same||overlap<0.5||d>maxDistance||b.w>Math.max(16,p.w*2)||b.h>Math.max(16,p.h*2)||p.w>Math.max(16,b.w*2)||p.h>Math.max(16,b.h*2))continue;
   const pal=g.palettes.some(v=>previous.palettes.includes(v))?1:0,score=overlap*100+pal*8-d;rank.push({g,score});
  }
  rank.sort((a,b)=>b.score-a.score);
  return !rank.length||(rank.length>1&&rank[0].score-rank[1].score<12)?null:rank[0].g;
 }
 function animationSheets(frames,maxSide=2048){
  if(!Array.isArray(frames)||!frames.length||!Number.isInteger(maxSide)||maxSide<8||maxSide>2048)throw Error("Invalid animation sheet request.");
  const w=Math.max(...frames.map(f=>f.art.w)),h=Math.max(...frames.map(f=>f.art.h));if(w<1||h<1||w>maxSide||h>maxSide)throw Error("Frame exceeds animation sheet dimensions.");
  const cols=Math.min(8,Math.floor(maxSide/w)),rows=Math.floor(maxSide/h),perPage=cols*rows,pages=[];
  for(let start=0;start<frames.length;start+=perPage){
   const slice=frames.slice(start,start+perPage),ncols=Math.min(cols,slice.length),out=image(ncols*w,Math.ceil(slice.length/ncols)*h),entries=[];
   for(let i=0;i<slice.length;i++){
    const f=slice[i],x=(i%ncols)*w,y=Math.floor(i/ncols)*h,dx=x+Math.floor((w-f.art.w)/2),dy=y+h-f.art.h;
    for(let py=0;py<f.art.h;py++)out.rgba.set(f.art.rgba.subarray(py*f.art.w*4,(py+1)*f.art.w*4),((dy+py)*out.w+dx)*4);
    entries.push({index:start+i,x:dx,y:dy,w:f.art.w,h:f.art.h,cell:{x,y,w,h},frame:f.meta?.frame??null,duration_frames:f.meta?.duration_frames??null});
   }
   pages.push({art:out,entries,anchor:"bottom-center"});
  }
  return pages;
 }
 function background(p,layer){
  if(!Number.isInteger(layer)||layer<0||layer>3)throw Error("Choose a BG layer.");
  const mode=p.regs[0x2105]&7,bpp=(mode===0?[2,2,2,2]:mode===1?[4,4,2]:[])[layer];if(!bpp)throw Error("Raw tilemaps support active Mode 0/1 backgrounds only.");
  const sc=p.regs[0x2107+layer],cols=sc&1?64:32,rows=sc&2?64:32,size=p.regs[0x2105]&(0x10<<layer)?16:8,mapBase=(sc&0xfc)<<9,chrBase=((p.regs[0x210b+(layer>>1)]>>((layer&1)*4))&15)<<13;
  const out=image(cols*size,rows*size),entries=[],palBase=mode===0?layer*32:0;
  for(let ty=0;ty<rows;ty++)for(let tx=0;tx<cols;tx++){
   const address=(mapBase+((ty>>5)*(cols>>5)+(tx>>5))*2048+((ty&31)*32+(tx&31))*2)&65535;
   const word=p.vram[address]|p.vram[(address+1)&65535]<<8,tile=word&1023,palette=word>>10&7,flipX=!!(word&0x4000),flipY=!!(word&0x8000);
   entries.push({x:tx,y:ty,address,word,tile,palette,flipX,flipY,priority:!!(word&0x2000)});
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const sx=flipX?size-1-x:x,sy=flipY?size-1-y:y,t=(tile+(sx>>3)+(sy>>3)*16)&1023;
    const n=pixel(p,chrBase+t*bpp*8,bpp,sx&7,sy&7);
    if(n)out.rgba.set([...rgb(p.colors[palBase+palette*(1<<bpp)+n]),255],((ty*size+y)*out.w+tx*size+x)*4);
   }
  }
  return {...out,layout:{mode,layer:layer+1,cols,rows,tileSize:size,bpp,mapBase:mapBase&65535,chrBase:chrBase&65535,entries}};
 }
 // Two revision-pinned graphics pointer tables share 223 entries in
 // parallel bank/high/low columns. The 115 BG entries precede 108 OBJ
 // entries. BG $71/$72 alias OBJ $6a/$6b, so keep one physical bank per
 // storage location; edits to either logical alias refer to the same bank.
 function sheets(ctx){
  if(ctx?.game!=="alttp"||!["ALttP Japan","ALttP USA"].includes(ctx.revision)||ctx.stores.rom.length!==1048576)throw Error("Graphics sheet editing requires a recognized clean ALTTP cartridge.");
  const r=ctx.stores.rom,delta=ctx.revision==="ALttP Japan"?0x40:0,ptr=[0x4f80+delta,0x505f+delta,0x513e+delta],list=[],physical=new Map();
  function read(kind,nativeId,index){
   const [b,h,l]=ptr.map(a=>r[a+index]);if(h<0x80)throw Error("Invalid graphics pointer "+kind+" "+hex(nativeId));const at=((b&127)<<15)|((h&127)<<8)|l;
   if(at>=r.length)throw Error("Graphics pointer outside cartridge.");
   const compressed=kind==="background"||nativeId>=12;
   let data,length;if(compressed){const d=ForgeROM.decompress(r,at,false,2048);data=d.data;length=d.length;}else{length=1536;data=r.slice(at,at+length);}
   if(at+length>r.length||![1536,2048].includes(data.length))throw Error("Unexpected graphics sheet size at "+kind+" "+hex(nativeId));
   const format=data.length===1536?"Snes3":(kind==="sprite"&&nativeId>=0x69||kind==="background"&&nativeId>=0x71)?"Snes2":null;
   const prior=physical.get(at);
   if(prior){if(!eq(prior.data,data)||prior.length!==length||prior.format!==format||kind!=="background"||!(nativeId===0x71&&prior.nativeId===0x6a||nativeId===0x72&&prior.nativeId===0x6b))throw Error("Unexpected graphics pointer alias.");prior.aliases.push({kind,nativeId});return prior;}
   const item={id:kind==="sprite"?nativeId:0x100+nativeId,kind,nativeId,at,length,compressed,data,format,aliases:[]};list.push(item);physical.set(at,item);return item;
  }
  for(const [kind,count,offset] of [["sprite",108,115],["background",115,0]]){
   let last=-1;for(let i=0;i<count;i++){const s=read(kind,i,offset+i);if(s.at<=last)throw Error("Unexpected graphics pointer order.");last=s.at;}
  }
  const byAddress=[...list].sort((a,b)=>a.at-b.at);
  for(let i=1;i<byAddress.length;i++)if(byAddress[i-1].at+byAddress[i-1].length>byAddress[i].at)throw Error("Overlapping graphics sheets.");
  if(list.length!==221)throw Error("Expected 221 distinct graphics banks (223 logical pointers).");
  return list;
 }
 function sheetLabel(s){return (s.kind==="background"?"BG":"OBJ")+" $"+hex(s.nativeId??s.id)+(s.aliases?.length?" / "+s.aliases.map(a=>"BG $"+hex(a.nativeId)).join(", "):"");}
 function sheetImage(s,palette,format=s.format){
  const stride={Snes2:16,Snes3:24,Snes4:32}[format];if(!stride||s.data.length%stride||palette.length!==1<<(stride/8))throw Error("Choose a compatible sheet encoding and palette.");
  const count=s.data.length/stride,out=image(128,Math.ceil(count/16)*8);
  for(let t=0;t<count;t++){const ix=ForgeROM.decode(s.data,t*stride,format);for(let i=0;i<64;i++)if(ix[i])out.rgba.set([...rgb(palette[ix[i]]),255],(((t>>4)*8+(i>>3))*out.w+(t&15)*8+(i&7))*4);}
  return out;
 }
 // Build an exact native-index lookup; no image matching or guessed ROM offsets.
 // 3bpp sheets may be loaded into either half of a live 4bpp row.
 function tileLookup(list){
  const map=new Map(),key=ix=>ix.join(",");
  const add=(ix,record)=>{if(ix.every(v=>v===0)||ix.every(v=>v===8))return;const k=key(ix),a=map.get(k)||[];a.push(record);map.set(k,a);};
  for(const s of list){if(!s.format)continue;const stride=s.format==="Snes3"?24:16;
   for(let i=0;i<s.data.length/stride;i++){const ix=ForgeROM.decode(s.data,i*stride,s.format),base={sheet:s.id,tile:i};
    add(ix,{...base,encoding:"native indices"});
    if(s.format==="Snes3"){add(ix.map(n=>n?n+8:0),{...base,encoding:"upper palette, transparent zero"});add(ix.map(n=>n+8),{...base,encoding:"upper palette, opaque zero"});}
   }
  }
  return map;
 }
 function sourceMatches(p,list,view,rect,objects=[],index=tileLookup(list)){
  if(![rect.x,rect.y,rect.w,rect.h].every(Number.isInteger)||rect.x<0||rect.y<0||rect.w<1||rect.h<1)throw Error("Choose a valid region.");
  const tiles=new Map(),add=(address,bpp,paletteStart)=>{address&=65535;tiles.set(address+":"+bpp+":"+paletteStart,{address,bpp,paletteStart})};
  const overlap=(x,y,w,h)=>x<rect.x+rect.w&&y<rect.y+rect.h&&x+w>rect.x&&y+h>rect.y;
  if(view.layout){
   const l=view.layout;
   for(const e of l.entries){if(!overlap(e.x*l.tileSize,e.y*l.tileSize,l.tileSize,l.tileSize))continue;
    for(let y=0;y<l.tileSize/8;y++)for(let x=0;x<l.tileSize/8;x++){
     const dx=e.x*l.tileSize+x*8,dy=e.y*l.tileSize+y*8;if(!overlap(dx,dy,8,8))continue;
     const sx=e.flipX?l.tileSize/8-1-x:x,sy=e.flipY?l.tileSize/8-1-y:y,t=(e.tile+sx+sy*16)&1023;add(l.chrBase+t*l.bpp*8,l.bpp,(l.mode===0?(l.layer-1)*32:0)+e.palette*(1<<l.bpp));
    }
   }
  }else{
   for(const o of objects)for(let y=0;y<o.h/8;y++)for(let x=0;x<o.w/8;x++){
    if(!overlap(o.x+x*8,o.y+y*8,8,8))continue;
    const sx=o.flipX?o.w/8-1-x:x,sy=o.flipY?o.h/8-1-y:y,t=((o.name+sy*16)&240)|((o.name+sx)&15);
    add(o.base+t*32+(o.name&256?o.nameSelect:0),4,128+o.palette*16);
   }
  }
  if(tiles.size>128)throw Error("Select a smaller region (at most 128 distinct live tiles).");
  return [...tiles.values()].map(t=>{const ix=Array.from({length:64},(_,i)=>pixel(p,t.address,t.bpp,i&7,i>>3));return {...t,matches:index.get(ix.join(","))||[]};});
 }
 // A tile-aligned raw BG selection can be edited directly if the changed
 // live tiles have a unique compatible source. We never infer ROM offsets
 // from RGB screenshots and never change tilemap words, palettes or collision.
 function backgroundRegionPlan(p,list,view,rect,index=tileLookup(list)){
  const l=view.layout;if(!l||![rect.x,rect.y,rect.w,rect.h].every(v=>Number.isInteger(v)&&v%8===0)||rect.w<8||rect.h<8||rect.w>320||rect.h>320)throw Error("Select an 8-pixel-aligned BG region up to 320 × 320.");
  const before=crop(view,rect),cells=[],format=l.bpp===4?"Snes3":l.bpp===2?"Snes2":null;
  if(!format)throw Error("Unsupported BG source encoding.");
  for(let y=0;y<rect.h;y+=8)for(let x=0;x<rect.w;x+=8){
   const px=rect.x+x,py=rect.y+y,tx=Math.floor(px/l.tileSize),ty=Math.floor(py/l.tileSize),entry=l.entries[ty*l.cols+tx];
   const dx=(px%l.tileSize)>>3,dy=(py%l.tileSize)>>3,sub=l.tileSize/8,sx=entry.flipX?sub-1-dx:dx,sy=entry.flipY?sub-1-dy:dy;
   const tile=(entry.tile+sx+sy*16)&1023,addr=(l.chrBase+tile*l.bpp*8)&65535,paletteStart=(l.mode===0?(l.layer-1)*32:0)+entry.palette*(1<<l.bpp);
   const ix=Array.from({length:64},(_,i)=>pixel(p,addr,l.bpp,i&7,i>>3));
   const candidates=(index.get(ix.join(","))||[]).filter(m=>list.find(s=>s.id===m.sheet)?.format===format&&(l.bpp===4||m.encoding==="native indices"));
   const unique=[...new Map(candidates.map(m=>[m.sheet+":"+m.tile+":"+m.encoding,m])).values()];
   const match=unique.length===1?unique[0]:null;
   cells.push({x,y,flipX:entry.flipX,flipY:entry.flipY,address:addr,paletteStart,candidates:unique,match});
  }
  return {rect:{...rect},before,cells,matched:cells.filter(c=>c.match).length,layer:l.layer,colors:p.colors.slice(),bpp:l.bpp};
 }
 function encodedRegionChanges(plan,edited,list,staged=new Map()){
  const {before,cells,colors,bpp}=plan;
  if(edited.w!==before.w||edited.h!==before.h||edited.rgba.length!==before.rgba.length)throw Error("Edited selection PNG must keep the exact original dimensions.");
  const pending=new Map(staged),tileUses=new Map(),changes=[];
  const strideFor=s=>s.format==="Snes3"?24:16;
  const rgbaFor=(n,c,m)=>{const v=m.encoding==="native indices"?n:m.encoding==="upper palette, opaque zero"?n+8:n?n+8:0;return v?[...rgb(colors[c.paletteStart+v]),255]:[0,0,0,0];};
  for(const c of cells){
   const changedPixels=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++){const i=((c.y+y)*before.w+c.x+x)*4;if(!eq(before.rgba.subarray(i,i+4),edited.rgba.subarray(i,i+4)))changedPixels.push({x,y,i});}
   if(!c.match){if(changedPixels.length)throw Error("Changed tile at ("+c.x+","+c.y+") has "+c.candidates.length+" source matches. Select a uniquely mapped region or edit its verified sheet manually.");continue;}
   const m=c.match,s=list.find(s=>s.id===m.sheet),stride=strideFor(s),key=m.sheet+":"+m.tile,original=ForgeROM.decode(s.data,m.tile*stride,s.format),next=original.slice(),max=1<<(stride/8);
   for(const {x,y,i} of changedPixels){
    const target=edited.rgba.subarray(i,i+4);if(target[3]!==0&&target[3]!==255)throw Error("Only fully opaque or fully transparent pixels are supported.");
    const compatible=Array.from({length:max},(_,n)=>n).filter(n=>{const p=rgbaFor(n,c,m);return p[3]===target[3]&&(p[3]===0||eq(p,target));});
    if(compatible.length!==1)throw Error("Pixel at ("+(c.x+x)+","+(c.y+y)+") does not map to one native palette index.");
    next[(c.flipY?7-y:y)*8+(c.flipX?7-x:x)]=compatible[0];
   }
   const prior=tileUses.get(key);if(prior&&!eq(prior.next,next))throw Error("Repeated source tile "+key+" has conflicting artwork in the selection. Shared tiles must have identical native pixels.");
   tileUses.set(key,{m,s,original,next});
  }
  for(const {m,s,original,next} of tileUses.values()){
   if(eq(original,next))continue;
   const stride=strideFor(s),offset=m.tile*stride,current=pending.get(s.id)||s.data;
   const oldBytes=s.data.subarray(offset,offset+stride),newBytes=ForgeROM.encode(next,s.format),now=current.subarray(offset,offset+stride);
   if(!eq(now,oldBytes)&&!eq(now,newBytes))throw Error("Tile "+m.sheet+":"+m.tile+" already has a different staged edit. Unstage or finish that edit first.");
   const data=current.slice();data.set(newBytes,offset);pending.set(s.id,data);changes.push({sheet:m.sheet,tile:m.tile});
  }
  if(!changes.length)throw Error("No changed source tiles in this selection.");
  return {staged:pending,changes,bpp};
 }
 function replaceSheet(s,edited,palette){
  if(!s.format)throw Error("Unverified encoding: export only.");
  const before=sheetImage(s,palette),stride={Snes2:16,Snes3:24}[s.format];
  if(edited.w!==before.w||edited.h!==before.h||edited.rgba.length!==before.rgba.length)throw Error("Edited PNG must match the original sheet dimensions.");
  const result=s.data.slice(),colors=palette.map(rgb);
  for(let t=0;t<s.data.length/stride;t++){
   const old=ForgeROM.decode(s.data,t*stride,s.format),ix=old.slice();
   for(let i=0;i<64;i++){const at=(((t>>4)*8+(i>>3))*before.w+(t&15)*8+(i&7))*4,rgba=edited.rgba.subarray(at,at+4);
    if(eq(rgba,before.rgba.subarray(at,at+4)))continue;
    if(rgba[3]===0){ix[i]=0;continue;}
    if(rgba[3]!==255)throw Error("Only fully opaque or fully transparent pixels are supported.");
    const candidates=colors.map((c,j)=>j&&eq(c,rgba.subarray(0,3))?j:0).filter(Boolean);
    if(candidates.length!==1)throw Error("Edited pixel is not an unambiguous native palette color at tile "+hex(t)+".");
    ix[i]=candidates[0];
   }
   result.set(ForgeROM.encode(ix,s.format),t*stride);
  }
  return result;
 }
 function patch(ctx,list,changes){
  const clean=ctx.stores.rom,out=clean.slice(),report=[];
  if(!changes.size)throw Error("No changed graphics sheets staged.");
  for(const [id,data] of changes){
   const s=list.find(v=>v.id===id);
   if(!s||!s.format||!(data instanceof Uint8Array)||data.length!==s.data.length)throw Error("Invalid staged sheet.");
   if(eq(data,s.data))continue;
   const packed=s.compressed?ForgeROM.compress(data):data;
   if(packed.length>s.length)throw Error("Sheet $"+hex(id)+" exceeds original storage by "+(packed.length-s.length)+" bytes.");
   out.set(packed,s.at);
   const decoded=s.compressed?ForgeROM.decompress(out,s.at,false,data.length).data:out.subarray(s.at,s.at+s.length);
   if(!eq(decoded,data))throw Error("Re-decoding failed for sheet $"+hex(id));
   report.push({id,at:s.at,originalBytes:s.length,newBytes:packed.length});
  }
  if(!report.length)throw Error("No graphics bytes changed.");
  out.set([255,255,0,0],0x7fdc);let sum=0;for(const v of out)sum=(sum+v)&65535;out.set([(sum^65535)&255,(sum^65535)>>8,sum&255,sum>>8],0x7fdc);
  const bytes=ctx.original.slice();bytes.set(out,ctx.header);
  return {bytes,report};
 }
 return {hex,crop,frame,snapshot,objects,objectLayer,groupObjects,trackGroup,animationSheets,background,sheets,sheetLabel,sheetImage,tileLookup,sourceMatches,backgroundRegionPlan,encodedRegionChanges,replaceSheet,patch};
})();
