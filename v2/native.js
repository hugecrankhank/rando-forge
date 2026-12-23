'use strict';
const ForgeROM = (function native(C,X){
"use strict";
const revisions=[
["z1","Zelda I USA Rev 1",131088,"89232edf4f9b52e3cb872094bc78973de080befca2ddea893b6e936066514d4e"],
["z2","Zelda II USA",262160,"ad8c0fbcf092bf84b48e69fd3964eea4ed91bfe62abc352943d537979782680c"],
["m1","Metroid USA",131088,"e6e6b7014685adae447ebb3833242815747bc1e5df83ade79f693fb67cf565b6"],
["alttp","ALttP Japan",1048576,"794e040b02c7591b59ad8843b51e7c619b88f87cddc6083a8e7a4027b96a2271"],
["alttp","ALttP USA",1048576,"66871d66be19ad2c34c927d6b14cd8eb6fc3181965b6e517cb361f7316009cfb"],
["sm","Super Metroid Japan/USA",3145728,"12b77c4bc9c1832cee8881244659065ee1d84c70c3d29e6eaf92e6798cc2ca72"]];
const ids={
z1:{"bombs-4":0,"wooden-sword":1,"white-sword":2,"magical-sword":3,whistle:5,"blue-candle":6,"red-candle":7,bow:10,"magical-key":11,raft:12,ladder:13,"power-bracelet":20,"red-ring":19,"blue-ring":18,boomerang:29,"magical-boomerang":30,"magical-rod":16,"book-of-magic":17,letter:21,bait:4,compass:0x16,map:0x17,key:0x19,"heart-container":0x1a,triforce:0x1b,"magical-shield":0x1c,"blue-potion":0x1f,"red-potion":0x20,clock:0x21,heart:0x22,fairy:0x23,...X.nativePickups.z1},
z2:{candle:0,"handy-glove":1,raft:2,boots:3,flute:4,cross:5,hammer:6,"magical-key":7,key:8,"p-bag":10,"magic-container":14,"heart-container":15,"blue-jar":16,"red-jar":17,"1-up-doll":18,child:21,trophy:20,"water-of-life":19},
m1:Object.fromEntries(["bombs","high-jump-boots","long-beam","screw-attack","morph-ball","varia-suit","wave-beam","ice-beam","energy-tank","missile"].map((k,i)=>[k,i])),
alttp:{"fighter-sword":0x49,"master-sword":1,"tempered-sword":2,"golden-sword":3,"fire-rod":7,"ice-rod":8,hammer:9,hookshot:10,lamp:18,mirror:26,book:29,flippers:30,boots:75,"bombs-3":40,
 /* item numbers from the ALttP randomizer's item table (Rando Hub's randomizer/kara Items.py); the generic dungeon keys, compass and map are the vanilla ones */
 "fighter-shield":0x04,"fire-shield":0x05,"mirror-shield":0x06,bow:0x0b,"blue-boomerang":0x0c,"magic-powder":0x0d,bee:0x0e,bombos:0x0f,ether:0x10,quake:0x11,shovel:0x13,flute:0x14,"cane-of-somaria":0x15,bottle:0x16,"piece-of-heart":0x17,"cane-of-byrna":0x18,"magic-cape":0x19,"power-glove":0x1b,"titans-mitt":0x1c,"moon-pearl":0x1f,crystal:0x20,"bug-net":0x21,"blue-mail":0x22,"red-mail":0x23,"small-key":0x24,compass:0x25,mushroom:0x29,"red-boomerang":0x2a,"red-potion":0x2b,"green-potion":0x2c,"blue-potion":0x2d,"big-key":0x32,map:0x33,"green-pendant":0x37,"red-pendant":0x38,"blue-pendant":0x39,fairy:0x3d,"heart-container":0x3e,heart:0x42,"small-magic":0x45,"good-bee":0x48,...X.nativePickups.alttp},
sm:Object.fromEntries(["energy-tank","missile","super-missile","power-bomb","bombs","charge-beam","ice-beam","high-jump-boots","speed-booster","wave-beam","spazer","spring-ball","varia-suit","gravity-suit","x-ray-scope","plasma-beam","grappling-beam","space-jump","screw-attack","morph-ball","reserve-tank"].map((k,i)=>[k,i]))};
// Both preview and indexed editor use one NES display palette. The cartridge supplies hardware color codes.
const nesRGB=C.NES;
// Game addresses follow the Rando Hub ROM sprite readers and ALttP native pickup tables.
const stride=f=>f==="Nes2"||f==="Snes2"?16:f==="Snes3"?24:32,lo=a=>{if((a&65535)<32768)throw Error("Invalid LoROM address");return ((a>>16&127)<<15)+(a&32767)},range=(b,a,n)=>{if(!Number.isInteger(a)||a<0||a+n>b.length)throw Error("ROM graphics range out of bounds");return b.subarray(a,a+n)},u16=(b,a)=>{range(b,a,2);return b[a]|b[a+1]<<8},equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function decode(b,at,format){const n=format==="Nes2"||format==="Snes2"?2:format==="Snes3"?3:4;range(b,at,stride(format));return Array.from({length:64},(_,i)=>{const x=i%8,y=i>>3;let v=0;for(let p=0;p<n;p++){const pos=format==="Nes2"?p*8+y:format==="Snes3"&&p===2?16+y:(p>>1)*16+y*2+(p&1);v|=((b[at+pos]>>(7-x))&1)<<p}return v})}
function encode(ix,f){const n=f==="Nes2"||f==="Snes2"?2:f==="Snes3"?3:4,b=new Uint8Array(stride(f));if(ix.length!==64||ix.some(v=>!Number.isInteger(v)||v<0||v>=1<<n))throw Error("Invalid tile indices");for(let i=0;i<64;i++)for(let p=0;p<n;p++)if(ix[i]>>p&1){const y=i>>3,pos=f==="Nes2"?p*8+y:f==="Snes3"&&p===2?16+y:(p>>1)*16+y*2+(p&1);b[pos]|=128>>(i%8)}return b}
function decompress(b,start,sm=false,limit=65536){let p=start,out=[];const read=()=>{if(p>=b.length)throw Error("Truncated compressed graphics");return b[p++]};for(let guard=0;guard<65536;guard++){const c=read();if(c===255)return {data:Uint8Array.from(out),length:p-start};let op=c>>5,n=(c&31)+1;if(op===7){op=(c>>2)&7;n=(((c&3)<<8)|read())+1}if(out.length+n>limit)throw Error("Graphics decompression limit exceeded");if(op===0){for(let i=0;i<n;i++)out.push(read())}else if(op===1){const v=read();for(let i=0;i<n;i++)out.push(v)}else if(op===2){const v=read(),w=read();for(let i=0;i<n;i++)out.push(i&1?w:v)}else if(op===3){const v=read();for(let i=0;i<n;i++)out.push(v+i&255)}else if(op===4||sm&&op>=5){const a=op>=6?out.length-read():read()|read()<<8;if(a<0||a>=out.length)throw Error("Invalid compressed graphics backreference");const invert=sm&&(op&1)?255:0;for(let i=0;i<n;i++){if(a+i>=out.length)throw Error("Invalid backreference");out.push(out[a+i]^invert)}}else throw Error("Unknown compression command")}throw Error("No graphics stream terminator")}
function compress(data){const n=data.length,best=new Int32Array(n+1),choices=Array(n);for(let i=n-1;i>=0;i--){let cost=Infinity,chosen;const max=Math.min(1024,n-i),test=(op,len,arg,extra)=>{for(let k=1;k<=len;k++){const v=(k<=32?1:2)+(op===0?k:extra)+best[i+k];if(v<cost){cost=v;chosen={op,k,arg}}}};test(0,max,0,0);let run=1;while(run<max&&data[i+run]===data[i])run++;test(1,run,data[i],1);if(max>=2){let k=2;while(k<max&&data[i+k]===data[i+(k&1)])k++;test(2,k,data[i]|data[i+1]<<8,2)}run=1;while(run<max&&data[i+run]===((data[i]+run)&255))run++;test(3,run,data[i],1);let len=0,at=0;for(let a=0;a<i;a++){if(data[a]!==data[i])continue;let k=1;while(k<max&&data[a+k]===data[i+k])k++;if(k>len){len=k;at=a;if(k===max)break}}if(len)test(4,len,at,2);best[i]=cost;choices[i]=chosen}const out=[];for(let i=0;i<n;){const {op,k,arg}=choices[i],len=k-1;if(k<=32)out.push(op<<5|len);else out.push(0xe0|op<<2|len>>8,len&255);if(op===0)for(let j=0;j<k;j++)out.push(data[i+j]);else{out.push(arg&255);if(op===2||op===4)out.push(arg>>8)}i+=k}out.push(255);return Uint8Array.from(out)}
const part=(at,x,y,pal,format="Nes2",fx=false,fy=false,store="rom")=>({at,x,y,pal,format,fx,fy,store});
const item=(number,frames,note="",writable=true)=>({number,frames,note,writable});
function build(game,r,revision){const entries=new Map(),enemies=[],stores={rom:r},packs={},add=(id,record)=>entries.set(id,record);
const palNES=a=>Object.defineProperty([0,...Array.from(a.slice(1,4),v=>nesRGB[v&63])],"codes",{value:[15,...Array.from(a.slice(1,4),v=>v&63)]});
if(game==="z1"){
 const slots=range(r,0x6b24,36),po=range(r,0x6b6c,36),desc=range(r,0x6b48,36),fo=range(r,0x7137,37),ft=range(r,0x715c,48),pals=range(r,16+0x19300+19,16);if(slots[0]!==1||slots[4]!==6||ft[0]!==0x20)throw Error("Zelda I item table mismatch");
 // The gameplay renderer uses 8x16 OAM sprites. An odd tile selects
 // pattern table 1; the heart uses a shared HUD tile pair in that table.
 const z1Pal=row=>palNES(pals.subarray((row&3)*4,(row&3)*4+4));
 const z1Parts=(tl,p)=>{
  if(tl===undefined||(tl&1&&tl!==0xf3))return null;
  const parts=[],pair=(tile,x,flip)=>{
   if(tile>254)throw Error("Bad Zelda I tile pair");
   for(let k=0;k<2;k++){
    const i=tile+k,at=tile===0xf3?0x8e8f+k*16:i<0x70?16+32895+i*16:16+19892+(i-0x70)*16;
    range(r,at,16);parts.push(part(at,x,k*8,p,"Nes2",flip));
   }
  };
  if(tl===0xf3||tl>=0x20&&tl<0x62)pair(tl,4,false);
  else if(tl<0x7c){pair(tl,0,false);pair(tl,tl<0x6c?7:8,true);}
  else{pair(tl,0,false);pair(tl+2,8,false);}
  return parts;
 };
 for(let t=0;t<36;t++){
  let s=slots[t];if(s>=po.length)continue;
  let v=po[s];
  if([0,2,4,7,11].includes(s))v=(v+(desc[t]===0x30?255:desc[t]&15))&255;
  const flashing=[0x16,0x19,0x1a,0x1b].includes(s);
  // Default to the familiar red phase for rupees and hearts; retain
  // the existing blue default for the Triforce fragment.
  if(flashing)v=s===0x16||s===0x19?2:1;
  if(s===0&&v===2)s=0x20;
  const tl=ft[fo[s]],parts=z1Parts(tl,z1Pal(v));
  if(!parts)continue;
  let note="Common gameplay graphics; shared graphics may appear elsewhere.";
  const frames=[parts],poses=[];
  if(flashing){
   frames.push(z1Parts(tl,z1Pal(v===1?2:1)));
   poses.push("palette-row-"+v,"palette-row-"+(v===1?2:1));
   note+=" Both native flashing palette phases.";
  }else if(t===0x23&&s===0x14){
   const wing=z1Parts(ft[fo[s]+1],z1Pal(v));
   if(wing){frames.push(wing);poses.push("frame-1","frame-2");note+=" Both native fairy wing frames.";}
  }
  if(tl===0xf3)note+=" Shared HUD graphics; ROM replacement disabled.";
  if(t===0x23&&poses.length)note+=" Shared animation graphics; ROM replacement disabled.";
  add(t,{...item(t,frames,note,tl!==0xf3&&!(t===0x23&&poses.length)),...(poses.length?{poses,paletteVariants:true}:{})});
 }
 // Rev 1 object animation tables and the overworld CHR bank loaded at PPU $08E0.
 for(const [id,type] of [["red-octorok",7],["blue-octorok",9]]){
  const start=r[0x6e14+type+1],frames=[],poses=[];
  for(const [facing,offset] of [["down",2],["left",0],["up",1],["right",0]]){
   for(let step=0;step<2;step++){
    const index=start+3*step+offset;
    const tile=r[0x6e93+index],attr=r[0x6f5f+index];
    const mirrored=facing==="up"||facing==="down",right=facing==="right";
    const pal=palNES(pals.subarray((attr&3)*4)),fy=!!(attr&128),parts=[];
    for(let side=0;side<2;side++)for(let row=0;row<2;row++){
     const column=mirrored?0:right?1-side:side;
     const chr=tile+2*column+(fy?1-row:row);
     if(chr<0x8e||chr>0xff)continue;
     const fx=!!(attr&64)!==(right||(mirrored&&side===1));
     parts.push(part(16+53595+(chr-0x8e)*16,side*8,row*8,pal,"Nes2",fx,fy));
    }
    poses.push(facing+"-"+(step+1));frames.push(parts);
   }
  }
  if(frames.every(parts=>parts.length===4))enemies.push({id,poses,frames,writable:false});
 }

}
else if(game==="z2"){
 const base=16+0x20000;if(r.length!==base+0x20000||r[4]!==8||r[5]!==16)throw Error("Zelda II CHR layout mismatch");
 // The pickup / hold-up renderer uses row 1 for IDs below $10, and
 // the ROM's own selector table at $F10C for IDs $10–$15.
 const spritePal=(bank,page,row)=>palNES(range(r,16+bank*0x4000+0x9e+page*16+row*4,4));
 const paletteRow=n=>n<16?1:r[0x1f10c+n]&3;
 const normalPal=n=>spritePal(4,0,paletteRow(n));
 for(let i=0;i<8;i++){const rel=0x88c0+i*32,at=base+rel,p=normalPal(i),parts=[part(at,4,0,p),part(at+16,4,8,p)],copies=[];for(let k=0;k<13;k++){const q=base+k*0x2000+(rel%0x2000);if(!equal(range(r,q,32),range(r,at,32)))throw Error("Zelda II item bank copy mismatch");copies.push(q)}add(i,{...item(i,[parts],"Native pickup palette row; updates 13 matching CHR copies."),copies})}
 /* The rest of Zelda II's items, as Rando Hub's Zelda II tracker reads them: the top tile (the bottom one follows), and
    whether the right half is the left one mirrored. Keys, bags, jars and the doll are in every CHR page; the containers
    only in the overworld and town pages, the trophy and the Water of Life in West Hyrule's, the child in East Hyrule's. */
 const more={8:[0x8660],10:[0x8720],14:[0x1820,1],15:[0x1800,1],16:[0x88a0],17:[0x88a0],18:[0x8a80],19:[0x3300,1],20:[0x32e0,1],21:[0x5300,1]},
  note={8:"Small key; all CHR pages that hold it are updated.",10:"Point bag: the 50, 100, 200 and 500 bags all use this one picture.",14:"Mirrored 16×16; native pickup palette.",15:"Mirrored 16×16; native pickup palette.",16:"The blue and red magic jars share this picture.",17:"The blue and red magic jars share this picture.",18:"1-up doll.",19:"Side quest: the Water of Life (West Hyrule pages).",20:"Side quest: the trophy (West Hyrule pages).",21:"Side quest: the kidnapped child (East Hyrule pages)."};
 for(const [n,[rel,mirror]] of Object.entries(more)){const at=base+rel,p=normalPal(+n);
  const parts=mirror?[part(at,0,0,p),part(at,8,0,p,"Nes2",true),part(at+16,0,8,p),part(at+16,8,8,p,"Nes2",true)]:[part(at,4,0,p),part(at+16,4,8,p)];
  const src=range(r,at,32),copies=src.some(v=>v)?Array.from({length:16},(_,k)=>base+k*0x2000+(rel%0x2000)).filter(q=>equal(range(r,q,32),src)):[at];
  const frames=[parts],poses=["native"];
  // Area/room palette pages can change jars and the doll. Offer only
  // distinct ROM rows, with the standard palace palette as the default.
  if(+n===16||+n===17||+n===18){
   const seen=new Set([p.join(",")]);
   for(const bank of [1,2,3,4,5])for(let page=0;page<4;page++){
    const pal=spritePal(bank,page,paletteRow(+n)),key=pal.join(",");
    if(seen.has(key))continue;seen.add(key);
    frames.push(parts.map(t=>({...t,pal})));poses.push("bank-"+bank+"-page-"+page);
   }
  }
  add(+n,{...item(+n,frames,note[n]+" Native item palette (standard palace page by default)."+(copies.length>1?" Updates "+copies.length+" matching CHR copies.":"")),copies,...(frames.length>1?{poses,paletteVariants:true}:{})})}
}
else if(game==="m1"){
 const b1=a=>{if(a<0x8000||a>=0xc000)throw Error("Invalid Metroid bank-1 pointer");return 16+0x4000+a-0x8000},chr=16+0x18000,pals=Array.from({length:4},(_,i)=>palNES(range(r,b1(0xa284)+i*4,4))),p=pals[1],signed=v=>v>127?v-256:v;
 for(let i=0;i<10;i++){const o=b1(u16(r,b1(0x860b)+2*(0x50+i))),ctrl=r[o];if(r[o+1]!==3)throw Error("Metroid item frame mismatch");const po=b1(u16(r,b1(0x86df)+2*(ctrl&15))),parts=[];let attr=ctrl&0xc0,pos=o+3,k=0,ended=false;for(let j=0;j<16;j++){const t=range(r,pos++,1)[0];if(t===255){ended=true;break}if(t===253){attr=range(r,pos++,1)[0]&0xc0;continue}if(t===254){k++;continue}if(t>=0x9a)throw Error("Metroid item tile out of range");const y=8+signed(range(r,po+k*2,2)[0]),x=8+signed(r[po+k*2+1]);k++;parts.push(part(chr+t*16,x,y,p,"Nes2",!!(attr&64),!!(attr&128)))}if(!ended||!parts.length)throw Error("Unrecognized Metroid item layout");const rows=[1,0,2,3],frames=rows.map(row=>parts.map((t,j)=>({...t,pal:pals[j===1&&[2,6,7].includes(i)?(i===7?1:0):row]})));
  add(i,{...item(i,frames,"Brinstar native pickup palette cycle; beam orb keeps its assigned color. Other areas may load different rows."),poses:rows.map(row=>"palette-row-"+row),paletteVariants:true})}
}
else if(game==="sm"){
 // Read the actual tileset choices of the room states containing each item
 // PLM, including ordinary, Chozo and hidden variants. A fixed Crateria
 // palette is not correct for an item found in another area's tileset.
 const palettes=new Map(),getPalette=set=>{
  if(!palettes.has(set)){
   const ts=lo(0x8f0000|u16(r,lo(0x8fe7a7)+set*2)),pl=range(r,ts+6,3);
   const data=decompress(r,lo(pl[0]|pl[1]<<8|pl[2]<<16),true,512).data;
   if(data.length!==256)throw Error("Invalid Super Metroid tileset palette");
   palettes.set(set,data);
  }
  return palettes.get(set);
 };
 const pal=(set,n)=>[0,...Array.from({length:15},(_,i)=>C.fromWord(u16(getPalette(set),(n*16+i+1)*2)))];
 const states=new Set(),roomSets=Array.from({length:21},()=>new Set()),bank=lo(0x8f8000),end=bank+0x8000;
 // Default room-state marker and conditional room-state pointers. Validate
 // level-data pointer, tileset, enemy pointers and terminated PLM lists.
 for(let a=bank;a<end-4;a++){
  const code=u16(r,a);
  if(code===0xe5e6)states.add(a+2);
  else if([0xe5ff,0xe612,0xe629,0xe652,0xe669].includes(code)){
   const p=u16(r,a+2+([0xe612,0xe629].includes(code)?1:0));
   if(p>=0x8000&&p<=0xffe5)states.add(bank+(p&0x7fff));
  }
 }
 for(const a of states){
  if(a+26>=end)continue;
  const set=r[a+3],plm=u16(r,a+20);
  if(set>28||r[a+2]<0xc0||r[a+2]>0xcf||u16(r,a)<0x8000||plm<0x8000||u16(r,a+8)<0x8000||u16(r,a+10)<0x8000)continue;
  const found=new Set();let terminated=false;
  for(let j=bank+(plm&0x7fff),k=0;k<128&&j+6<end;k++,j+=6){
   const id=u16(r,j);if(!id){terminated=true;break;}if(id<0x8000)break;
   if(id>=0xeed7&&id<0xefd3&&(id-0xeed7)%4===0)found.add(((id-0xeed7)/4)%21);
  }
  if(terminated)for(const i of found)roomSets[i].add(set);
 }
 // The synthetic harness has no real rooms; unknown contexts are clearly
 // marked as previews and never misrepresented as verified room palettes.
 const addSM=(i,templates,note,writable)=>{
  const sets=[...roomSets[i]].sort((a,b)=>a-b),frames=[],poses=[],seen=new Map(),roomPaletteFrames={};
  for(const set of sets.length?sets:[0]){
   const pair=templates.map(f=>f.map(({row,...t})=>({...t,pal:pal(set,row),paletteRow:row})));
   const key=JSON.stringify(pair.map(parts=>parts.map(t=>t.pal)));
   if(seen.has(key)){roomPaletteFrames[set]=seen.get(key);continue;}
   const indexes=[frames.length,frames.length+1];seen.set(key,indexes);roomPaletteFrames[set]=indexes;
   for(const [f,parts] of pair.entries()){frames.push(parts);poses.push("tileset-"+set+"-frame-"+(f+1));}
  }
  add(i,{...item(i,frames,note+(sets.length?" Room-specific native palettes; default tileset "+sets[0]+". Other native item-room palettes are selectable.":" Tileset 0 preview; no item room identified."),writable),poses,paletteVariants:true,roomTilesets:sets,roomPaletteFrames});
 };
 stores.cre=decompress(r,lo(0xb98000),true).data;const ctt=decompress(r,lo(0xb9a09d),true).data;
 for(let i=0;i<4;i++){const frames=[0,1].map(f=>Array.from({length:4},(_,q)=>{
  const e=u16(ctt,(0x4a+i*2+f)*8+q*2),at=((e&1023)-0x280)*32;
  range(stores.cre,at,32);return {...part(at,(q&1)*8,(q>>1)*8,[], "Snes4",!!(e&0x4000),!!(e&0x8000),"cre"),row:e>>10&7};
 }));addSM(i,frames,"Both native animation frames. Compressed shared common tiles; extraction only.",false);}
 for(let i=4;i<21;i++){
  const h=lo(0x84eed7+i*4),o=lo(0x840000|u16(r,h+2));let j=-1;
  for(let k=0;k<60;k++)if(r[o+k]===0x64&&r[o+k+1]===0x87){j=k;break;}
  if(j<0)throw Error("Super Metroid major item loader mismatch");
  const at=lo(0x890000|u16(r,o+j+2));range(r,at,256);
  const frames=[0,1].map(f=>Array.from({length:4},(_,q)=>({...part(at+(f*4+q)*32,(q&1)*8,(q>>1)*8,[],"Snes4"),row:r[o+j+4+f*4+q]&7})));
  addSM(i,frames,"Both native animation frames.",true);
 }
}
else if(game==="alttp"){
 const jp=revision.includes("Japan"),delta=jp?0x40:0,table=jp?0x483fe:0x48404,ofs=0x5469+delta;const pointers=[0x4ff3+delta,0x50d2+delta,0x51b1+delta];
 if(!equal(range(r,table,8),Uint8Array.of(6,24,24,24,45,32,46,9))||u16(r,ofs)!==0x09c0)throw Error("ALttP native item table mismatch");
 for(let p=0x5a;p<=0x5d;p++){const [b,h,l]=pointers.map(a=>r[a+p]),at=lo(b<<16|h<<8|l),d=decompress(r,at,false,1536),key="sheet"+p;if(d.data.length!==1536)throw Error("ALttP graphics sheet size mismatch");stores[key]=d.data;packs[key]={at,length:d.length}}
 // The receipt renderer draws the high half (indices 9–15) of its OAM
 // palette row. Rows 1–4 come from the main sprite palette, row 5 is
 // equipment-dependent, and the crystal award loads environment row 4.
 const readColors=(at,n)=>Array.from({length:n},(_,j)=>C.fromWord(u16(r,at+j*2)));
 const mainPalette=row=>[0,...readColors(0xdd218+(row-1)*30+16,7)];
 const gearPalette=(sword,shield)=>[0,...readColors(0xdd630+sword*6,3),...readColors(0xdd648+shield*8,4)];
 const crystalPalette=()=>[0,...readColors(0xdd446+4*14,7)];
 for(let i=0;i<76;i++){
  const g=r[table+i],wide=r[table+76+i],prop=r[table+152+i];
  if(g>0x38||![0,2].includes(wide)||prop!==255&&(prop>7||prop<1))continue;
  const sword=i<=3||i===0x49,shield=i>=4&&i<=6,crystal=i===0x20;
  // In clean ROMs sword pixels use indices 1–3 plus the outline at 5,
  // which is identical for all three shield levels. Shield pickups use
  // 4–7 only. The first unrelated gear row fills unused swatches.
  let palette,kind,note,writable=false;
  if(sword){palette=gearPalette(i===0x49?0:i,0);kind="sword";note="Native sword equipment palette from this ROM. Extraction only.";}
  else if(shield){palette=gearPalette(0,i-4);kind="shield";note="Native shield equipment palette from this ROM. Extraction only.";}
  else if(crystal){palette=crystalPalette();kind="crystal";note="Native crystal award palette (dungeon sprite environment row 4). Extraction only.";}
  else if(prop>=1&&prop<=4){palette=mainPalette(prop);kind="static";writable=[1,2,4].includes(prop);note="Native pickup palette, high 3bpp graphics. Shared sheets must recompress within their original span.";}
  else continue; // Never present an unmapped state-dependent row as native.
  const ptr=u16(r,ofs+g*2),high=g===0x23||g>=0x37?0x5d:g===0x0c||g>=0x24?0x5c:0x5b,parts=[];
  for(let y=0;y<2;y++)for(let x=0;x<(wide===2?2:1);x++){const a=ptr+y*0x180+x*24,k="sheet"+(a<1536?0x5a:high),at=a%1536;if(a>=3072||at+24>1536)throw Error("ALttP pickup tile outside sheet");parts.push(part(at,wide===2?x*8:4,y*8,palette,"Snes3",false,false,k))}
  const frames=[parts];
  // The Master Sword's receive animation flashes through rows 5, 1, 4.
  // Default to the native equipped palette; expose the two flash choices
  // without treating their colors as separate inventory items.
  if(i===1&&prop===255){
   for(const row of [1,4])frames.push(parts.map(t=>({...t,pal:mainPalette(row)})));
   add(i,{...item(i,frames,note+" Pickup flash palettes are optional.",false),paletteKind:kind,poses:["native","flash-row-1","flash-row-4"],paletteVariants:true});
  }else add(i,{...item(i,frames,note,writable),paletteKind:kind});
 }
}
else throw Error("Unsupported game");
const named=Object.entries(ids[game]).flatMap(([id,n])=>entries.has(n)?[{id,...entries.get(n)}]:[]);
 const ctx={game,revision,stores,packs,entries,named,enemies};
 if(game==="alttp"){try{ctx.inventory=buildAlttpInventory(ctx);}catch(e){ctx.inventory=[];ctx.inventoryError=e.message;}}
 return ctx;
}
// ALTTP BG3 pause-menu tile descriptors (4 native words per icon). Offsets
// are the Japanese table addresses; the USA revision is 0x20 bytes earlier.
// The menu is not the OBJ receipt renderer. These are independent graphics.
const menuIconOffsets={
 bow:[0x6f659,0x6f651,0x6f669],"blue-boomerang":0x6f679,"red-boomerang":0x6f681,
 hookshot:0x6f691,"bombs-3":0x6f6a1,mushroom:0x6f6b1,"magic-powder":0x6f6b9,
 "fire-rod":0x6f6c9,"ice-rod":0x6f6d9,bombos:0x6f6e9,ether:0x6f6f9,quake:0x6f709,
 lamp:0x6f719,hammer:0x6f729,shovel:0x6f739,flute:0x6f741,"bug-net":0x6f759,book:0x6f769,
 bottle:0x6f781,"red-potion":0x6f789,"green-potion":0x6f791,"blue-potion":0x6f799,
 fairy:0x6f7a1,bee:0x6f7a9,"good-bee":0x6f7b1,"cane-of-somaria":0x6f7c1,
 "cane-of-byrna":0x6f7d1,"magic-cape":0x6f7e1,mirror:0x6f7f9,
 "power-glove":0x6f811,"titans-mitt":0x6f819,boots:0x6f829,flippers:0x6f839,"moon-pearl":0x6f849,
 "fighter-sword":0x6f861,"master-sword":0x6f869,"tempered-sword":0x6f871,"golden-sword":0x6f879,
 "fighter-shield":0x6f889,"fire-shield":0x6f891,"mirror-shield":0x6f899,
 "green-mail":0x6f8a1,"blue-mail":0x6f8a9,"red-mail":0x6f8b1,map:0x6f8d1,compass:0x6f8d9
};
function buildAlttpInventory(ctx){
 const r=ctx.stores.rom,jp=ctx.revision.includes("Japan"),delta=jp?0x40:0,pointers=[0x4ff3+delta,0x50d2+delta,0x51b1+delta];
 const shift=jp?0:0x20,base=0x6f649-shift;
 if(!equal(range(r,base,8),Uint8Array.of(0xf5,0x20,0xf5,0x20,0xf5,0x20,0xf5,0x20)))throw Error("Native ALTTP inventory tile table mismatch");
 // BG3 menu sheets are loaded as 2bpp sets: $000–07f, $080–0ff,
 // and $100–17f. The 4-color rows are the ROM's HUD palette table.
 const menuStores={};
 for(const [page,sheet] of [0x6a,0x6b,0x69].entries()){
  const [b,h,l]=pointers.map(a=>r[a+sheet]),at=lo(b<<16|h<<8|l),d=decompress(r,at,false,2048);
  if(d.data.length!==2048)throw Error("Native ALTTP inventory graphics sheet size mismatch");
  menuStores["menu"+page]=d.data;
 }
 const pals=Array.from({length:8},(_,row)=>Array.from({length:4},(_,i)=>C.fromWord(u16(r,0xdd660+row*8+i*2))));
 const records=Object.entries(menuIconOffsets).map(([id,offset])=>{
  const offsets=Array.isArray(offset)?offset:[offset],frames=offsets.map(a=>Array.from({length:4},(_,i)=>{
   const word=u16(r,a-shift+i*2),tile=word&1023,row=word>>10&7,page=tile>>7;
   if(page>2)throw Error("Native ALTTP menu tile outside graphics sheets");
   return {...part((tile&127)*16,(i&1)*8,(i>>1)*8,pals[row],"Snes2",!!(word&0x4000),!!(word&0x8000),"menu"+page),word,row};
  }));
  return {id,number:ids.alttp[id],frames,display:"inventory",writable:false,
   note:"Native pause-menu BG3 graphics and HUD palette; backdrop index 3 removed. Extraction and editor only.",menuOffsets:offsets.map(a=>a-shift),
   ...(id==="bow"?{poses:["with-arrows","without-arrows","silver-arrows"],paletteVariants:true}:{})};
 });
 Object.assign(ctx.stores,menuStores);return records;
}
// BG3 index zero is hardware-transparent, index three is the menu's
// black backing tile, not part of the item. Keep indices 1/2 in their
// original slots for a single row; remap mixed rows losslessly.
function indexedInventory(ctx,rec,frame=0){
 const parts=rec.frames[frame],rows=[...new Set(parts.map(t=>t.row))],palette=Array(16).fill(0),pixels=Array(256).fill(0),mixed=rows.length>1;
 for(const [j,row] of rows.entries()){
  const t=parts.find(p=>p.row===row);
  palette[j*2+1]=t.pal[1];palette[j*2+2]=t.pal[2];
 }
 for(const t of parts){const ix=decode(ctx.stores[t.store],t.at,"Snes2"),j=rows.indexOf(t.row);
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=ix[(t.fy?7-y:y)*8+(t.fx?7-x:x)];if(v===1||v===2)pixels[(t.y+y)*16+t.x+x]=j*2+v;}
 }
 return {w:16,h:16,nes:false,palettes:[palette],banks:[0,0,0,0],pixels,nativeLayout:mixed?"combined":"slots"};
}
// For native ALttP item editing, retain the decoded hardware color indices.
// The ROM stores 3bpp graphics, expanded in-game to the high 4bpp half.
// Unused editor swatches remain zero; index 0 is always transparent.
function indexedAlttp(ctx,rec,frame=0){
 if(ctx.game!=="alttp"||!rec.paletteKind)return null;
 const parts=rec.frames[frame],pal=parts[0].pal,pixels=Array(256).fill(0),palette=Array(16).fill(0);
 for(let i=1;i<=7;i++)palette[i+8]=pal[i];
 for(const t of parts){
  if(t.format!=="Snes3"||!equal(t.pal,pal))throw Error("Unexpected native ALttP item palette layout");
  const ix=decode(ctx.stores[t.store],t.at,t.format);
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
   const v=ix[(t.fy?7-y:y)*8+(t.fx?7-x:x)],xx=t.x+x,yy=t.y+y;
   if(v&&xx>=0&&xx<16&&yy>=0&&yy<16)pixels[yy*16+xx]=v+8;
  }
 }
 return {w:16,h:16,nes:false,palettes:[palette],banks:[0,0,0,0],pixels};
}
// Compose the same pixels as render(), but keep native swatch order and
// indices whenever the editor can represent them. Mixed SNES banks are
// combined losslessly if at most 15 opaque colors occur. NES allows four
// 3-color tile banks; mixed palettes within a tile must also fit exactly.
function indexedNative(ctx,rec,frame=0){
 if(ctx.game==="alttp")return rec.display==="inventory"?indexedInventory(ctx,rec,frame):indexedAlttp(ctx,rec,frame);
 const parts=rec.frames[frame],nes=ctx.game!=="sm",limit=nes?4:16,format=nes?"Nes2":"Snes4";
 if(!parts?.length||parts.some(t=>t.format!==format||t.pal.length!==limit))return null;
 const cells=Array(256).fill(null);
 for(const t of parts){
  const ix=decode(ctx.stores[t.store],t.at,t.format);
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
   const v=ix[(t.fy?7-y:y)*8+(t.fx?7-x:x)],xx=t.x+x,yy=t.y+y;
   if(v&&xx>=0&&xx<16&&yy>=0&&yy<16)cells[yy*16+xx]={v,pal:t.pal};
  }
 }
 const palettes=[],paletteCodes=[],banks=[],pixels=Array(256).fill(0);let combined=false;
 const regions=nes?Array.from({length:4},(_,j)=>Array.from({length:64},(_,i)=>((j>>1)*8+(i>>3))*16+(j&1)*8+(i&7))):[Array.from({length:256},(_,i)=>i)];
 for(const region of regions){
  const active=region.map(i=>cells[i]).filter(Boolean);
  // Transparent regions may use any existing palette, but should not
  // introduce an extra bank or reserve an invented black color.
  if(!active.length){banks.push(0);continue;}
  let pal=active[0].pal,exact=active.every(c=>equal(c.pal,pal));
  if(!exact){
   combined=true;
   const used=[...new Set(active.map(c=>c.pal[c.v]))];
   if(used.length>=limit)return null;
   pal=[0,...used];while(pal.length<limit)pal.push(0);
  }
  let bank=palettes.findIndex((p,j)=>equal(p,pal)&&(!nes||equal(paletteCodes[j],pal.codes||[])));
  if(bank<0){bank=palettes.length;palettes.push([...pal]);if(nes)paletteCodes.push(pal.codes?[...pal.codes]:[]);}
  if(bank>=(nes?4:1))return null;
  banks.push(bank);
  for(const i of region){const c=cells[i];if(c)pixels[i]=exact?c.v:pal.indexOf(c.pal[c.v],1);}
 }
 if(!palettes.length){palettes.push([...parts[0].pal]);if(nes)paletteCodes.push(parts[0].pal.codes?[...parts[0].pal.codes]:[]);}
 const out={w:16,h:16,nes,palettes,banks:nes?banks:[0,0,0,0],pixels,...(nes?{paletteCodes}:{}),nativeLayout:combined?"combined":"slots"};
 return C.check(out)?out:null;
}
const indexedShield=(ctx,rec,frame=0)=>rec.paletteKind==="shield"?indexedAlttp(ctx,rec,frame):null;
function render(ctx,rec,frame=0){const rgba=new Uint8ClampedArray(1024);if(rec.display==="inventory"){const s=indexedInventory(ctx,rec,frame);for(let i=0;i<256;i++)if(s.pixels[i])rgba.set([...C.rgb(s.palettes[0][s.pixels[i]]),255],i*4);return rgba;}for(const t of rec.frames[frame]){const ix=decode(ctx.stores[t.store],t.at,t.format);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=ix[(t.fy?7-y:y)*8+(t.fx?7-x:x)],xx=t.x+x,yy=t.y+y;if(v&&xx>=0&&xx<16&&yy>=0&&yy<16)rgba.set([...C.rgb(t.pal[v]),255],(yy*16+xx)*4)}}return rgba}
function aliases(ctx,rec){const keys=new Set(rec.frames.flat().map(t=>t.store+":"+t.at));return [...ctx.entries].filter(([n,x])=>n!==rec.number&&x.frames.flat().some(t=>keys.has(t.store+":"+t.at))).map(([n])=>Object.keys(ids[ctx.game]).find(k=>ids[ctx.game][k]===n)||"native #"+n.toString(16))}
function fit(rgba,w,h,parts){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>64||h>64||rgba.length!==w*h*4)throw Error("Invalid replacement artwork");let l=w,r=-1,t=h,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(rgba[(y*w+x)*4+3]>=128){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}if(r<l)throw Error("Replacement is transparent");const minX=Math.max(0,Math.min(...parts.map(p=>p.x))),maxX=Math.min(16,Math.max(...parts.map(p=>p.x+8))),minY=Math.max(0,Math.min(...parts.map(p=>p.y))),maxY=Math.min(16,Math.max(...parts.map(p=>p.y+8)));const sw=r-l+1,sh=b-t+1,z=Math.min(1,(maxX-minX)/sw,(maxY-minY)/sh),dw=Math.max(1,Math.floor(sw*z)),dh=Math.max(1,Math.floor(sh*z)),ox=minX+Math.floor((maxX-minX-dw)/2),oy=minY+Math.floor((maxY-minY-dh)/2),out=new Uint8ClampedArray(1024);for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){const a=((t+Math.min(sh-1,Math.floor(y*sh/dh)))*w+l+Math.min(sw-1,Math.floor(x*sw/dw)))*4;out.set(rgba.subarray(a,a+4),((oy+y)*16+ox+x)*4)}return out}
function checksum(rom){const at=0x7fdc;rom.set([255,255,0,0],at);let sum=0,split=rom.length===0x300000?0x200000:rom.length;for(let i=0;i<rom.length;i++)sum=(sum+rom[i]*(i>=split?2:1))&65535;rom.set([(sum^65535)&255,(sum^65535)>>8,sum&255,sum>>8],at)}
function replace(ctx,id,rgba,w,h,{allowShared=false}={}){const rec=ctx.named.find(x=>x.id===id);if(!rec||!rec.writable)throw Error("This native item is extraction-only");const shared=aliases(ctx,rec);if(shared.length&&!allowShared)throw Error("Shared native tiles: "+shared.join(", ")+". Explicitly allow global replacement to proceed.");const stores=Object.fromEntries(Object.entries(ctx.stores).map(([k,v])=>[k,v.slice()])),dst=stores.rom,changes=[],seen=new Set(),image=fit(rgba,w,h,rec.frames[0]);
 for(const t of rec.frames.flat()){const key=t.store+":"+t.at;if(seen.has(key))continue;seen.add(key);const ix=Array(64).fill(0);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const xx=t.x+(t.fx?7-x:x),yy=t.y+(t.fy?7-y:y);if(xx<0||xx>=16||yy<0||yy>=16)continue;const j=(yy*16+xx)*4;if(image[j+3]>=128){const v=image[j]<<16|image[j+1]<<8|image[j+2];ix[y*8+x]=C.near(v,t.pal,1)}}const bytes=encode(ix,t.format);range(stores[t.store],t.at,bytes.length);stores[t.store].set(bytes,t.at);changes.push({store:t.store,at:t.at,length:bytes.length})}
 if(rec.copies){const first=rec.frames[0][0].at,bytes=dst.slice(first,first+32);for(const at of rec.copies){dst.set(bytes,at);changes.push({store:"rom",at,length:32})}}
 for(const [key,pack] of Object.entries(ctx.packs)){if(equal(ctx.stores[key],stores[key]))continue;const b=compress(stores[key]);if(b.length>pack.length)throw Error("Compressed "+key+" requires "+b.length+" bytes; original capacity is "+pack.length+". Try a simpler sprite.");dst.set(b,pack.at);const d=decompress(dst,pack.at,false,1536);if(!equal(d.data,stores[key]))throw Error("Compressed graphics verification failed");changes.push({store:"rom",at:pack.at,length:b.length})}
 const before=ctx.stores.rom;if(equal(before,dst))throw Error("Replacement produces no changes");if(ctx.game==="sm"||ctx.game==="alttp"){checksum(dst);changes.push({store:"rom",at:0x7fdc,length:4})}
 const allowed=changes.filter(t=>t.store==="rom");for(let i=0;i<dst.length;i++)if(dst[i]!==before[i]&&!allowed.some(t=>i>=t.at&&i<t.at+t.length))throw Error("Unexpected write outside graphics range");
 const preview=render({...ctx,stores},rec);if(!preview.some((v,i)=>i%4===3&&v))throw Error("Native result is transparent");return {bytes:dst,preview,shared,changes,frames:new Set(rec.frames.map(parts=>parts.map(t=>t.store+":"+t.at+":"+t.x+":"+t.y+":"+t.fx+":"+t.fy).join("|"))).size,note:rec.note}}
async function identify(input,digest){if(!(input instanceof Uint8Array))throw Error("Choose a ROM file");const nes=input.length>=16&&equal(input.subarray(0,4),Uint8Array.of(78,69,83,26)),header=nes?0:input.length%1024===512?512:0,r=input.subarray(header),possible=revisions.filter(p=>p[2]===r.length&&(nes===X.profiles[p[0]].nes));if(!possible.length)throw Error("Unsupported ROM size or format");const hash=await digest(r),rev=possible.find(p=>p[3]===hash);if(!rev)throw Error("Unknown or patched ROM. Native tools accept only the pinned clean revisions.");const ctx=build(rev[0],r.slice(),rev[1]);return {...ctx,hash,header,original:input.slice()}}
function output(ctx,result){const b=ctx.original.slice();b.set(result.bytes,ctx.header);return b}
return {revisions,ids,decode,encode,decompress,compress,build,render,buildAlttpInventory,indexedShield,indexedAlttp,indexedNative,aliases,replace,identify,output}})(ForgeCore,ForgeCross);

