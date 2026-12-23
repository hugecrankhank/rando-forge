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
 // The pinned native reader identifies the ROM before we accept a pointer table.
 // IDs $00–$0b are uncompressed 3bpp; $0c–$6b are compressed graphics.
 function sheets(ctx){
  if(ctx?.game!=="alttp"||!["ALttP Japan","ALttP USA"].includes(ctx.revision)||ctx.stores.rom.length!==1048576)throw Error("Graphics sheet editing requires a recognized clean ALTTP cartridge.");
  const r=ctx.stores.rom,delta=ctx.revision==="ALttP Japan"?0x40:0,ptr=[0x4ff3+delta,0x50d2+delta,0x51b1+delta],list=[];
  for(let id=0;id<0x6c;id++){
   const [b,h,l]=ptr.map(a=>r[a+id]);if(h<0x80)throw Error("Invalid graphics pointer "+hex(id));const at=((b&127)<<15)|((h&127)<<8)|l;
   if(at>=r.length||(id&&at<=list[id-1].at))throw Error("Unexpected graphics table layout at "+hex(id));
   let data,length,compressed=id>=12;
   if(compressed){const d=ForgeROM.decompress(r,at,false,2048);data=d.data;length=d.length;}else{length=1536;data=r.slice(at,at+length);}
   if(at+length>r.length||![1536,2048].includes(data.length))throw Error("Unexpected graphics sheet size at "+hex(id));
   if(id&&list[id-1].at+list[id-1].length>at)throw Error("Overlapping graphics sheets.");
   const format=data.length===1536?"Snes3":id>=0x69?"Snes2":null;
   list.push({id,at,length,compressed,data,format});
  }
  return list;
 }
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
 return {hex,crop,frame,snapshot,objects,objectLayer,background,sheets,sheetImage,tileLookup,sourceMatches,replaceSheet,patch};
})();
