import fs from "node:fs";
const read=name=>fs.readFileSync(new URL(name,import.meta.url),"utf8");

async function tests(C,X,N){
let count=0; const ok=(v,m)=>{if(!v)throw Error(m);count++},same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),reject=(fn,m)=>{let e=false;try{fn()}catch{e=true}ok(e,m)},w16=(a,o,v)=>{a[o]=v&255;a[o+1]=v>>8},lo=a=>((a>>16&127)<<15)+(a&32767);
const pat=(f,i=1)=>N.encode(Array.from({length:64},(_,j)=>(j+i)%4),f), rgba=Uint8Array.from({length:1024},(_,i)=>i%4===3?255:i%4===0?222:90);
for(const f of ["Nes2","Snes3","Snes4"]){let limit=f==="Nes2"?4:f==="Snes3"?8:16;for(let i=0;i<16;i++){let ix=Array.from({length:64},(_,j)=>(j*13+i*3+(j>>3))%limit);ok(same(ix,N.decode(N.encode(ix,f),0,f)),"tile roundtrip "+f)}}
for(let i=0;i<20;i++){const a=Uint8Array.from({length:24+i*17},(_,j)=>i%4===0?j%7:i%4===1?17:i%4===2?j&255:(j*17^(j>>2))&255);ok(same(a,N.decompress(N.compress(a),0).data),"compression roundtrip")}
for(const a of [[0],[0x80,0,0,255],[0xe3,255]])reject(()=>N.decompress(Uint8Array.from(a),0),"bad compressed stream");
const fixtures=[];
{const r=new Uint8Array(131088);r.set([78,69,83,26,8,0,0x12,0]);r[0x6b24]=1;r[0x6b28]=6;r[0x715c]=0x20;r.set([0,0x16,0x27,0x30],16+0x19300+19);r.set(pat("Nes2"),16+32895+0x20*16);fixtures.push(["z1","Zelda I USA Rev 1",r,"wooden-sword",35])}
{const r=new Uint8Array(262160);r.set([78,69,83,26,8,16,0x12,0]);r.set([3,2,0,1,1,1],0x1f11c);for(let bank=1;bank<=5;bank++)for(let page=0;page<4;page++)for(let row=0;row<4;row++)r.set([0,0x12+row,0x16+page,0x30],16+bank*0x4000+0x9e+page*16+row*4);for(let k=0;k<13;k++)for(let i=0;i<8;i++){const p=16+0x20000+k*0x2000+0x8c0+i*32;r.set(pat("Nes2",i),p);r.set(pat("Nes2",i+1),p+16)}fixtures.push(["z2","Zelda II USA",r,"hammer",18])}
{const r=new Uint8Array(131088),b=a=>16+0x4000+a-0x8000;r.set([78,69,83,26,8,0,0x12,0]);w16(r,b(0x86df),0x9100);r.set([248,248],b(0x9100));r.set([0,0x16,0x27,0x30],b(0xa284)+4);for(let i=0;i<10;i++){const a=0x9000+i*8;w16(r,b(0x860b)+2*(0x50+i),a);r.set([0,3,0,i+1,255],b(a));r.set(pat("Nes2",i),16+0x18000+(i+1)*16)}fixtures.push(["m1","Metroid USA",r,"bombs",10])}
for(const jp of [false,true]){const r=new Uint8Array(1048576),d=jp?0x40:0,t=jp?0x483fe:0x48404,o=0x5469+d;r.set([6,24,24,24,45,32,46,9],t);w16(r,o,0x09c0);for(let g=1;g<=0x38;g++)w16(r,o+g*2,0x30);for(const i of Object.values(N.ids.alttp)){if(i>=8)r[t+i]=8;r[t+76+i]=2;r[t+152+i]=1}for(let j=0;j<7;j++)w16(r,0xdd218+16+j*2,0x1234+j*3);for(let p=0x5a;p<=0x5d;p++){const at=0xa0000+(p-0x5a)*0x1000;r[0x4ff3+d+p]=0x80|(at>>15);r[0x50d2+d+p]=0x80|(at>>8&127);r[0x51b1+d+p]=at&255;let data=Uint8Array.from({length:1536},(_,j)=>(j*19+j%7)&255);r.set([0xe3,255],at);r.set(data.subarray(0,1024),at+2);r.set([0xe1,255],at+1026);r.set(data.subarray(1024),at+1028);r[at+1540]=255}fixtures.push(["alttp","ALttP "+(jp?"Japan":"USA"),r,"hookshot",65])}
{const r=new Uint8Array(3145728);w16(r,lo(0x8fe7a7),0x9000);r.set([0,0x90,0x8d],lo(0x8f9000)+6);const pal=new Uint8Array(256);for(let j=0;j<128;j++)w16(pal,j*2,0x1234+j*3);r.set(N.compress(pal),lo(0x8d9000));r.set(N.compress(pat("Snes4")),lo(0xb98000));const ctt=new Uint8Array(0x52*8);for(let i=0;i<8;i++)for(let q=0;q<4;q++)w16(ctt,(0x4a+i)*8+q*2,0x280);r.set(N.compress(ctt),lo(0xb9a09d));for(let i=4;i<21;i++){const o=0x9000+i*16,g=0x8000+(i-4)*256;w16(r,lo(0x84eed7+i*4)+2,o);r.set([0x64,0x87,g&255,g>>8,0,0,0,0,0,0,0,0],lo(0x840000|o));for(let k=0;k<8;k++)r.set(pat("Snes4",k),lo(0x890000|g)+k*32)}fixtures.push(["sm","Super Metroid Japan/USA",r,"morph-ball",21])}
for(const [game,rev,r,id,total] of fixtures){const orig=r.slice(),ctx=N.build(game,r,rev),rec=ctx.named.find(x=>x.id===id);ok(ctx.named.length===total,rev+" item count");ok(N.render(ctx,rec).some((v,i)=>i%4===3&&v),rev+" extract");if(N.aliases(ctx,rec).length)reject(()=>N.replace(ctx,id,rgba,16,16),rev+" shared rejection");const p=N.replace(ctx,id,rgba,16,16,{allowShared:true});ok(same(r,orig),rev+" original untouched");ok(!same(p.bytes,r),rev+" patch changed");ok(p.bytes.length===r.length,rev+" size");const after=N.build(game,p.bytes,rev);ok(same(N.render(after,after.named.find(x=>x.id===id)),p.preview),rev+" exact decode");if(game==="z2"){const a=rec.copies;ok(a.every(q=>same(p.bytes.slice(q,q+32),p.bytes.slice(a[0],a[0]+32))),"all CHR copies")}if(game==="sm"){ok(p.frames===2,"both frames");reject(()=>N.replace(ctx,"missile",rgba,16,16),"read-only CRE")}const hash=N.revisions.find(x=>x[1]===rev)[3],input=game==="alttp"?Uint8Array.from([...new Uint8Array(512),...[]]):r;let actual=r;if(game==="alttp"){actual=new Uint8Array(r.length+512);actual.fill(0xab,0,512);actual.set(r,512)}const identified=await N.identify(actual,async()=>hash);ok(identified.game===game,rev+" ID routing");const bytes=N.output(identified,p);ok(bytes.length===actual.length,rev+" output length");if(game==="alttp")ok(bytes.slice(0,512).every(v=>v===0xab),"copier header preserved");let bad=false;try{await N.identify(actual,async()=>"bad")}catch{bad=true}ok(bad,"reject unknown hash")}
// Synthetic pause-menu data: distinct SNES 2bpp plane order, tile flips,
 // palette row preservation, backdrop removal and fail-closed table checks.
for(const jp of [false,true]){
 const r=new Uint8Array(1048576),delta=jp?0x40:0,shift=jp?0:0x20,base=0x6f649-shift;
 r.set([0xf5,0x20,0xf5,0x20,0xf5,0x20,0xf5,0x20],base);
 const menuTile=Array.from({length:64},(_,i)=>(i%8+Math.floor(i/8)*2)%4);
 const tile=N.encode(menuTile,"Snes2");
 ok(same(N.decode(tile,0,"Snes2"),menuTile),"SNES BG3 2bpp planar roundtrip");
 for(const [j,p] of [0x6a,0x6b,0x69].entries()){
  const at=0xa0000+j*0x1000,graphic=new Uint8Array(2048);
  for(let i=0;i<128;i++)graphic.set(tile,i*16);
  r[0x4ff3+delta+p]=0x80|(at>>15);r[0x50d2+delta+p]=0x80|(at>>8&127);r[0x51b1+delta+p]=at&255;
  r.set(N.compress(graphic),at);
 }
 for(let row=0;row<8;row++)for(let j=0;j<4;j++)w16(r,0xdd660+row*8+j*2,j===1?row+1:j===2?0x400+row:0);
 const a=0x6f6c9-shift;[0x2400,0x6401,0xac02,0xec03].forEach((v,i)=>w16(r,a+i*2,v));
 const ctx={game:"alttp",revision:"ALttP "+(jp?"Japan":"USA"),stores:{rom:r}};
 const inventory=N.buildAlttpInventory(ctx),rod=inventory.find(x=>x.id==="fire-rod"),editable=N.indexedNative(ctx,rod),rgba=N.render(ctx,rod);
 ok(inventory.length===46,"inventory has separate named catalog");
 ok(rod.display==="inventory"&&!rod.writable,"inventory protected from ROM patch targets");
 ok(rod.frames[0].map(t=>t.word).join(",")===[0x2400,0x6401,0xac02,0xec03].join(","),"menu tile words read directly");
 ok(C.check(editable)&&editable.nativeLayout==="combined","mixed native BG3 rows represented losslessly");
 for(let q=0;q<4;q++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const i=((q>>1)*8+y)*16+(q&1)*8+x,v=menuTile[((q&2)?7-y:y)*8+((q&1)?7-x:x)];
  const expected=v===1||v===2?v+(q>=2?2:0):0;
  ok(editable.pixels[i]===expected,"menu backdrop and flip index");
  ok(rgba[i*4+3]===(expected?255:0),"menu backing transparent");
  if(expected)ok(C.word(editable.palettes[0][expected])===(v===1?(q>=2?4:2):(q>=2?0x403:0x401)),"native menu palette word");
 }
 r[base]=0;reject(()=>N.buildAlttpInventory(ctx),"unknown inventory layout rejected");
}
// A synthetic cartridge contains different sentinel palette words in each
// shield row. Verify the palette is selected by item level, not by the
// shared pickup palette attribute. No commercial pixels are in fixtures.
for(const [,rev,base] of fixtures.filter(x=>x[0]==="alttp")){
 const r=base.slice(),jp=rev.includes("Japan"),table=jp?0x483fe:0x48404;
 const sword=[0x0001,0x03e0,0x7c00],shieldWords=[[0x7fff,0x0421,0x001f,0x000f],[0x03ff,0x0842,0x7c1f,0x7c00],[0x4210,0x0c63,0x7fe0,0x3def]];
 sword.forEach((w,i)=>w16(r,0xdd630+i*2,w));
 shieldWords.flat().forEach((w,i)=>w16(r,0xdd648+i*2,w));
 for(let i=4;i<=6;i++)r[table+152+i]=5;
 const before=r.slice(),ctx=N.build("alttp",r,rev);
 for(const [i,id] of ["fighter-shield","fire-shield","mirror-shield"].entries()){
  const rec=ctx.named.find(x=>x.id===id),expected=[0,...sword,...shieldWords[i]].map(C.fromWord);
  ok(rec.frames.flat().every(t=>same(t.pal,expected)),rev+" "+id+" dynamic equipment palette");
  ok(!rec.writable,rev+" "+id+" stays extraction-only");
  const rgba=N.render(ctx,rec);
  const colors=Array.from({length:256},(_,j)=>rgba[j*4+3]?rgba[j*4]<<16|rgba[j*4+1]<<8|rgba[j*4+2]:null);
  const editor=N.indexedShield(ctx,rec);
  ok(C.check(editor),rev+" "+id+" valid indexed editor sprite");
  ok(same(editor.palettes[0].slice(9),expected.slice(1)),rev+" "+id+" preserved native slots 9–15");
  ok(editor.pixels.every((v,j)=>v?editor.palettes[0][v]===colors[j]&&v>=9:colors[j]===null),rev+" "+id+" exact indexed editor round trip");
  for(const t of rec.frames[0]){
   const indices=N.decode(ctx.stores[t.store],t.at,t.format);
   ok(indices.every((v,j)=>editor.pixels[(t.y+(j>>3))*16+t.x+(j%8)]===(v?v+8:0)),rev+" "+id+" original tile indices retained");
  }
 }
 ok(same(r,before),rev+" shield palette read leaves ROM unchanged");
}
// The whole ALTTP item catalog must retain native palette indices,
// including identical tile graphics that select different equipment rows.
for(const [,rev,base] of fixtures.filter(x=>x[0]==="alttp")){
 const r=base.slice(),table=rev.includes("Japan")?0x483fe:0x48404;
 const bytes=(at,words)=>words.forEach((w,j)=>w16(r,at+j*2,w));
 const main=Array.from({length:4},(_,i)=>Array.from({length:7},(_,j)=>(i+1)*0x421+j*0x81));
 main.forEach((p,i)=>bytes(0xdd218+i*30+16,p));
 const swords=[[0x0001,0x001f,0x000f],[0x03e0,0x0200,0x0210],[0x7c00,0x4000,0x7c1f],[0x7fff,0x03ff,0x7fe0]];
 const shields=[[0x001f,0x0421,0x03e0,0x1111],[0x2222,0x0421,0x3333,0x4444],[0x5555,0x0421,0x6666,0x7777]];
 const crystal=[0x1020,0x1021,0x1022,0x1023,0x1024,0x1025,0x1026];
 bytes(0xdd630,swords.flat());bytes(0xdd648,shields.flat());bytes(0xdd446+4*14,crystal);
 r[table+152]=5;r[table+153]=255;
 for(const n of [2,3,4,5,6,0x49])r[table+152+n]=5;
 r[table+152+0x20]=6;
 for(const [i,prop] of [[7,1],[8,2],[0x1d,4]])r[table+152+i]=prop;
 const before=r.slice(),ctx=N.build("alttp",r,rev);
 ok(ctx.named.length===65,rev+" all items retain native catalog coverage");
 for(const rec of ctx.named){
  const n=rec.number,row=r[table+152+n];
  let words=rec.paletteKind==="sword"?[...swords[n===0x49?0:n],...shields[0]]:rec.paletteKind==="shield"?[...swords[0],...shields[n-4]]:rec.paletteKind==="crystal"?crystal:main[row-1];
  ok(!!words,rev+" "+rec.id+" has mapped native palette source");
  const paletteFrames=n===1?[words,main[0],main[3]]:[words];
  ok(rec.frames.length===paletteFrames.length,rev+" "+rec.id+" correct palette frame count");
  for(const [f,expected] of paletteFrames.entries()){
   const sprite=N.indexedAlttp(ctx,rec,f),rgba=N.render(ctx,rec,f);
   ok(C.check(sprite),rev+" "+rec.id+" editable hardware-indexed frame");
   ok(same(sprite.palettes[0].slice(9).map(C.word),expected),rev+" "+rec.id+" exact palette words");
   ok(sprite.pixels.every((v,j)=>{const a=rgba.slice(j*4,j*4+4);return v?same(a,[...C.rgb(sprite.palettes[0][v]),255]):same(a,[0,0,0,0])}),rev+" "+rec.id+" editor and PNG pixel equality");
  }
 }
 const tempered=ctx.named.find(r=>r.id==="tempered-sword"),golden=ctx.named.find(r=>r.id==="golden-sword");
 ok(!same(tempered.frames[0][0].pal,golden.frames[0][0].pal),rev+" distinct tempered/golden palette");
 ok(same(r,before),rev+" all native palette reads leave ROM unchanged");
}
// Every supported non-ALTTP item frame must preserve the native
// preview's colors and transparency when entering the console editor.
for(const [game,rev,r] of fixtures.filter(f=>f[0]!=="alttp")){
 const ctx=N.build(game,r,rev);
 for(const rec of ctx.named)for(let f=0;f<rec.frames.length;f++){
  const p=N.indexedNative(ctx,rec,f),rgba=N.render(ctx,rec,f);
  ok(C.check(p),game+" "+rec.id+" indexed frame "+f);
  ok(p.pixels.every((v,i)=>same(Array.from(rgba.slice(i*4,i*4+4)),v?[...C.rgb(p.palettes[p.banks[(i>>7)*2+((i%16)>>3)]][v]),255]:[0,0,0,0])),game+" "+rec.id+" exact indexed RGBA");
 }
 if(game==="sm")ok(ctx.named.every(r=>r.frames.length===2&&r.poses.length===2),"all common and major SM animation frames exposed");
 if(game==="m1")ok(ctx.named.every(r=>r.frames.length===4),"all Metroid palette phases exposed");
}
// Synthetic NES palette phases and odd sprite pattern-table selection.
{
 const r=fixtures[0][2].slice(),slots=0x6b24,fo=0x7137,ft=0x715c,pals=16+0x19300+19;
 r[slots+0x22]=0x19;r[fo+0x19]=1;r[ft+1]=0xf3;
 r[slots+0x18]=0x16;r[fo+0x16]=2;r[ft+2]=0x30;
 r[slots+0x23]=0x14;r[fo+0x14]=3;r[ft+3]=0x40;r[ft+4]=0x42;
 r[0x6b6c+0x14]=2;r.set([0,1,2,3,0,4,5,6],pals+4);
 r.set(pat("Nes2"),0x8e8f);r.set(pat("Nes2",2),0x8e9f);
 const ctx=N.build("z1",r,"Zelda I USA Rev 1"),heart=ctx.named.find(x=>x.id==="heart"),rupee=ctx.named.find(x=>x.id==="rupee-1"),fairy=ctx.named.find(x=>x.id==="fairy");
 ok(heart.frames.length===2&&heart.frames[0][0].at===0x8e8f,"odd pattern-table heart recovered");
 ok(!heart.writable&&!fairy.writable,"shared heart and fairy graphics stay extraction-only");
 ok(same(heart.frames[0][0].pal.codes,[15,4,5,6])&&same(heart.frames[1][0].pal.codes,[15,1,2,3]),"distinct original heart flashing palette codes");
 ok(rupee.frames.length===2&&same(rupee.frames[0][0].pal.codes,heart.frames[0][0].pal.codes),"rupee flash palette phases");
 ok(fairy.frames.length===2&&fairy.frames[1][0].at-fairy.frames[0][0].at===32,"fairy alternate frame uses native tile pair");
 reject(()=>N.replace(ctx,"heart",rgba,16,16,{allowShared:true}),"odd heart tile write safety");
 for(let f=0;f<2;f++)ok(C.check(N.indexedNative(ctx,heart,f)),"heart indexed editor phase");
}
// Synthetic room metadata proves a major item takes its room's tileset
// rather than always inheriting the first tileset. No commercial data.
{
 const r=fixtures.find(f=>f[0]==="sm")[2].slice(),room=lo(0x8fa000),a=room+2;
 w16(r,room,0xe5e6);r.set([0,0x80,0xc2,6],a);w16(r,a+8,0x8000);w16(r,a+10,0x8000);w16(r,a+20,0xb000);
 w16(r,lo(0x8fb000),0xeed7+19*4);w16(r,lo(0x8fb000)+6,0);
 w16(r,lo(0x8fe7a7)+12,0x9100);r.set([0,0xa0,0x8d],lo(0x8f9100)+6);
 const room2=lo(0x8fa040),a2=room2+2; r.set(r.subarray(a,a+26),a2);w16(r,room2,0xe5e6);r[a2+3]=7;w16(r,lo(0x8fe7a7)+14,0x9100);
 const p=new Uint8Array(256);for(let i=0;i<128;i++)w16(p,i*2,0x4567+i);r.set(N.compress(p),lo(0x8da000));
 const ctx=N.build("sm",r,"Super Metroid Japan/USA"),rec=ctx.named.find(v=>v.id==="morph-ball");
 ok(same(rec.roomTilesets,[6,7])&&rec.poses[0]==="tileset-6-frame-1","SM selects actual pickup room tileset");
 ok(rec.frames[0][0].pal[1]===C.fromWord(0x4568),"SM uses actual room palette word");
 ok(rec.frames.length===2&&same(rec.roomPaletteFrames[6],rec.roomPaletteFrames[7]),"deduplicated palette retains all verified room context mappings");
}
// Same visible RGB may have two different legal NES hardware codes.
// Retain original codes until a swatch is actually edited.
const indexedNES={w:8,h:8,nes:true,palettes:[[0,C.NES[0x30],C.NES[0x20],C.NES[0x0f]]],paletteCodes:[[15,0x30,0x20,0x0f]],banks:[0],pixels:Array(64).fill(1)};
ok(same(Array.from(C.paletteBytes(indexedNES)),[15,0x30,0x20,0x0f]),"duplicate NES RGB native codes retained");
indexedNES.palettes[0][1]=C.NES[0x16];
ok(C.paletteBytes(indexedNES)[1]===0x16,"edited NES swatch uses new hardware code");
// Use two asymmetric tiles and different palette rows to catch layout and color regressions.
const enemyRom=fixtures[0][2].slice(),enemyChr=16+53595,enemyPal=16+0x19300+19;
enemyRom[0x6e14+8]=0x1b;enemyRom[0x6e14+10]=0x21;
for(const [index,attr] of [[0x1b,2],[0x21,1]]){
 enemyRom.set([0xb4,0xb0,0xb0,0xb8,0xb2,0xb2],0x6e93+index);
 enemyRom.set([attr,attr|128,attr,attr,attr|128,attr],0x6f5f+index);
}
enemyRom.set([0,1,2,3,0,0x16,0x27,0x30],enemyPal+4);
for(let tile=0xb0;tile<0xbc;tile++)enemyRom.set(pat("Nes2",tile),enemyChr+(tile-0x8e)*16);
const z1=N.build("z1",enemyRom,"Zelda I USA Rev 1");
for(const rec of z1.enemies){
 ok(rec.poses.length===8&&rec.frames.length===8,"all eight poses for "+rec.id);
 const l=N.render(z1,rec,2),r=N.render(z1,rec,6);
 ok(l.every((value,i)=>{
  const pixel=i>>2,mirrored=(pixel&~15)+15-(pixel%16);
  return value===r[mirrored*4+i%4];
 }),rec.id+" right faces opposite left");
 ok(rec.frames[4][0].fy&&rec.frames[4][0].at===rec.frames[0][0].at+16,"up flips tile order and rows");
 reject(()=>N.replace(z1,rec.id,rgba,16,16),rec.id+" has no enemy ROM write path");
}
ok(z1.enemies.length===2&&!same(N.render(z1,z1.enemies[0]),N.render(z1,z1.enemies[1])),"distinct red and blue Octoroks");
for(const [g,pickups] of Object.entries(X.nativePickups))for(const [id,code] of Object.entries(pickups)){
 ok(X.catalog[g].includes(id)&&N.ids[g][id]===code&&!X.verifiedCatalog(g,id),g+" native-only catalog entry "+id);
}
return {assertions:count,fixtures:fixtures.map(f=>f[1])};
}

const result=await new Function([read("core.js"),read("cross.js"),read("native.js"),tests.toString(),"return tests(ForgeCore,ForgeCross,ForgeROM);"].join("\n"))();
console.log(JSON.stringify(result,null,2));
