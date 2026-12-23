// Read-only audit of actual Hankulator/REA captured menu frames.
// Usage: node v2/test-native-inventory-live.cjs <clean ROM> <capture prefix> <suffixes...>
// Each suffix corresponds to a same-frame .hks and 256x224 RGB888 .rgb pair.
// Captures remain private; no ROM contents, screenshots or state bytes are emitted.
// Alpha 20/21 RPSS v3, both one- and two-cartridge HKS1 checkpoints.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const [C,N]=new Function(["core","cross","native"].map(n=>fs.readFileSync(path.join(__dirname,n+".js"),"utf8")).join("\n")+"\nreturn [ForgeCore,ForgeROM]")();
const [romPath,prefix,...suffixes]=process.argv.slice(2);
if(!romPath||!prefix||!suffixes.length){console.log("Supply a private original ROM and matching REA/Hankulator menu capture pairs.");process.exit(0);}
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
(async()=>{
 const raw=fs.readFileSync(romPath),before=hash(raw),ctx=await N.identify(new Uint8Array(raw),async b=>hash(b));
 assert.equal(ctx.game,"alttp");assert.equal(ctx.inventory.length,46);
 const positions=[[7,4],[7,7],[7,10],[7,13],[7,16],[10,4],[10,7],[10,10],[10,13],[10,16],[13,4],[13,7],[13,10],[13,13],[13,16],[16,4],[16,7],[16,10],[16,13],[16,16],[27,4],[27,8],[27,12],[27,16],[23,22],[23,25],[23,28],[27,28]];
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const covered=new Set();let matches=0,tiles=0,pixels=0;
 for(const suffix of suffixes){
  const state=fs.readFileSync(prefix+suffix+".hks"),screen=fs.readFileSync(prefix+suffix+".rgb");
  assert([456037,912048].includes(state.length));assert.equal(state.subarray(0,4).toString(),"HKS1");assert.equal(state.subarray(35,39).toString(),"RPSS");assert.equal(state.readUInt16LE(39),3);
  assert.equal(screen.length,256*224*3);
  const w=state.subarray(102,102+131072);assert.equal(w[0x10],14);assert.equal(w[0x11],1);
  assert(state.subarray(0x2f12b,0x2f12b+0x800).equals(w.subarray(0x1000,0x1800)),"live menu tilemap and WRAM map match");
  for(const [row,col] of positions){
   const words=[0,1,2,3].map(i=>w.readUInt16LE(0x1000+(row+(i>>1))*64+(col+(i&1))*2));
   const candidates=ctx.inventory.flatMap(rec=>rec.frames.flatMap((p,f)=>same(p.map(t=>t.word),words)?[{rec,f,p}]:[]));
   for(const {rec,f,p} of candidates){
    covered.add(rec.id+"/"+f);matches++;
    for(const t of p){
     const at=0x3012b+(t.word&1023)*16;assert(Buffer.from(ctx.stores[t.store].subarray(t.at,t.at+16)).equals(state.subarray(at,at+16)),rec.id+" actual VRAM tile");
     for(let i=0;i<4;i++)assert.equal(C.word(t.pal[i]),state.readUInt16LE(0x3212b+t.row*8+i*2),rec.id+" live CGRAM");
     tiles++;
    }
    const rgba=N.render(ctx,rec,f),indexed=N.indexedNative(ctx,rec,f);assert(C.check(indexed));
    for(let j=0;j<256;j++){
     const a=j*4,v=indexed.pixels[j],expected=v?indexed.palettes[0][v]:0;
     assert.equal(rgba[a+3],v?255:0);
     assert.equal(rgba[a+3]?C.word(rgba[a]<<16|rgba[a+1]<<8|rgba[a+2]):0,C.word(expected));
     if(v){const pix=((row-3)*8-1+(j>>4))*256+col*8+(j&15),actual=screen[pix*3]<<16|screen[pix*3+1]<<8|screen[pix*3+2];assert.equal(C.word(expected),C.word(actual),rec.id+" rendered pixel "+j);pixels++;}
    }
   }
  }
 }
 const total=ctx.inventory.reduce((n,r)=>n+r.frames.length,0);
 const missing=ctx.inventory.flatMap(r=>r.frames.flatMap((_,f)=>covered.has(r.id+"/"+f)?[]:[r.id+"/"+f]));
 assert.deepEqual(missing,[],"all inventory frames shown in actual native menu");assert.equal(hash(fs.readFileSync(romPath)),before);
 console.log(JSON.stringify({revision:ctx.revision,frames:total,uniqueVerified:covered.size,matches,tiles,pixels,romUnchanged:true}));
})().catch(e=>{console.error(e);process.exitCode=1;});
