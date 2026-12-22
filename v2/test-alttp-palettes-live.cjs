// Optional read-only audit of the complete ALTTP native item catalog.
// node v2/test-alttp-palettes-live.cjs /path/to/usa.smc /path/to/japan.sfc
// ROM files and graphics stay local; only volatile test SRAM is initialized.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),hash=b=>require("node:crypto").createHash("sha256").update(b).digest("hex");
const files=process.argv.slice(2);
if(!files.length){console.log("Provide recognized local ALTTP ROM paths.");process.exit(0);}
const S=require(path.join(__dirname,"emu/core.js"));
const [C,N]=new Function(["core.js","cross.js","native.js"].map(n=>fs.readFileSync(path.join(__dirname,n),"utf8")).join("\n")+"\nreturn [ForgeCore,ForgeROM]")();
const swordIds=["fighter-sword","master-sword","tempered-sword","golden-sword"],shieldIds=["fighter-shield","fire-shield","mirror-shield"];
function block(state,name){for(let at=14;at<state.length;){const id=Buffer.from(state.subarray(at,at+3)).toString(),size=Number(Buffer.from(state.subarray(at+4,at+10)).toString());if(!size||at+11+size>state.length)throw Error("Bad snapshot");if(id===name)return state.subarray(at+11,at+11+size);at+=11+size;}throw Error("Missing block "+name);}
async function boot(raw,revision,sword,shield){
 const core=await S.create(fs.readFileSync(path.join(__dirname,"emu/snes9x.wasm")));assert.ok(core.load(raw));
 const s=core.sram(),slot=new Uint8Array(0x500),v=new DataView(slot.buffer);
 v.setUint16(revision.includes("Japan")?0x3e1:0x3e5,0x55aa,true);v.setUint16(0x20c,0xf000,true);v.setUint16(0x20e,0xf000,true);
 slot[0x36c]=slot[0x36d]=0x18;slot[0x359]=sword;slot[0x35a]=shield;slot[0x3c5]=2;
 let sum=0;for(let j=0;j<0x4fe;j+=2)sum+=v.getUint16(j,true);v.setUint16(0x4fe,(0x5a5a-sum)&65535,true);s.fill(0);s.set(slot);s.set(slot,0xf00);
 let stable=0;
 for(let f=0;f<4800;f++){
  const w=core.wram(),m=w[0x10],pad=m===27||m===14?(f%60===30?1<<S.BTN.A:0):m===0||m===1?(f%100===50?1<<S.BTN.START:0):0;
  core.runFrame(pad,0);
  if(w[0xf359]!==sword||w[0xf35a]!==shield||![7,9].includes(w[0x10])||w[0x11]!==0){stable=0;continue;}
  if(++stable<30)continue;
  const ppu=block(core.saveState(),"PPU"),d=new DataView(ppu.buffer,ppu.byteOffset,ppu.byteLength);
  return {core,row:n=>Array.from({length:7},(_,j)=>d.getUint16(64+(128+n*16+9+j)*2)),frame:f};
 }
 throw Error("Did not reach stable gameplay: "+revision+" sword "+sword+" shield "+shield);
}
// Exercise the cartridge's boss-prize palette loader with an isolated
// seeded WRAM fixture after reaching playable state. This is not a boss
// defeat/playthrough: the real award object executes its own game code.
function crystalAwardProbe(core,expected){
 const w=core.wram(),d=new DataView(w.buffer,w.byteOffset,w.byteLength);
 const k=Array.from({length:5},(_,i)=>i).find(i=>w[0xc4a+i]===0);
 assert.notEqual(k,undefined,"free effect slot");
 const x=(d.getUint16(0x22,true)+32)&65535,y=d.getUint16(0x20,true);
 d.setUint16(0x402,0x8000,true);w[0x4c2]=1;
 w[0xc4a+k]=0x29;w[0xc5e+k]=0x20;w[0x39f+k]=0;w[0xc54+k]=2;w[0x29e+k]=32;w[0x294+k]=0;
 w[0xbfa+k]=y&255;w[0xc0e+k]=y>>8;w[0xc04+k]=x&255;w[0xc18+k]=x>>8;
 w[0xc22+k]=0;w[0xc2c+k]=0;w[0x3b1+k]=9;w[0x385+k]=0;
 for(let f=0;f<12;f++){
  core.runFrame(0,0);
  if(w[0xc4a+k]!==0x29||w[0x39f+k]!==1||w[0xab1]!==4)continue;
  const ppu=block(core.saveState(),"PPU"),view=new DataView(ppu.buffer,ppu.byteOffset,ppu.byteLength);
  const actual=Array.from({length:7},(_,j)=>view.getUint16(64+(128+6*16+9+j)*2));
  if(actual.every((v,j)=>v===expected[j]))return;
 }
 throw Error("Crystal award probe did not confirm row 6");
}
(async()=>{
 let audited=0,liveCount=0,crystalAwardProbes=0,variants=0;
 for(const file of files){
  const raw=fs.readFileSync(file),before=hash(raw),ctx=await N.identify(new Uint8Array(raw),async b=>hash(b));
  assert.equal(ctx.game,"alttp");assert.equal(ctx.named.length,65);const r=raw.subarray(ctx.header),table=ctx.revision.includes("Japan")?0x483fe:0x48404;
  const words=(at,n)=>Array.from({length:n},(_,j)=>r.readUInt16LE(at+j*2)&0x7fff),main=row=>words(0xdd218+(row-1)*30+16,7),gear=(s,h)=>[...words(0xdd630+(s-1)*6,3),...words(0xdd648+(h-1)*8,4)];
  const expected=new Map(),seen=new Map();
  for(const rec of ctx.named){
   const p=r[table+152+rec.number],s=swordIds.indexOf(rec.id),h=shieldIds.indexOf(rec.id);
   const base=s>=0?gear(s+1,1):h>=0?gear(1,h+1):rec.id==="crystal"?words(0xdd446+4*14,7):main(p);
   if(s<0&&h<0&&rec.id!=="crystal"){assert.ok([1,2,4].includes(p));assert.deepEqual(main(p),words(0xdd218+(p-1)*30+16+120,7),"ordinary palette invariant across worlds");}
   const frames=rec.id==="master-sword"?[base,main(1),main(4)]:[base];assert.equal(rec.frames.length,frames.length);
   for(const [f,pal] of frames.entries()){
    const indexed=N.indexedAlttp(ctx,rec,f),rgba=N.render(ctx,rec,f);assert.ok(C.check(indexed));
    assert.deepEqual(indexed.palettes[0].slice(9).map(C.word),pal);
    for(const [j,v] of indexed.pixels.entries()){assert.ok(v===0||v>=9&&v<=15);assert.deepEqual(Array.from(rgba.subarray(j*4,j*4+4)),v?[...C.rgb(indexed.palettes[0][v]),255]:[0,0,0,0]);}
    if(f){variants++;continue;}
    expected.set(rec.id,{palette:pal,prop:p,indices:[...new Set(indexed.pixels.filter(Boolean))]});
    const hsh=hash(rgba);(seen.get(hsh)??seen.set(hsh,[]).get(hsh)).push(rec.id);
   }
   audited++;
  }
  const duplicates=[...seen.values()].filter(a=>a.length>1);assert.deepEqual(duplicates,[["bee","good-bee"]],"unexpected identical item rasters");
  // Four test saves exercise all native equipment levels and the ordinary
  // palette rows loaded by the actual cartridge's rendering routines.
  for(let s=1;s<=4;s++){
   const h=(s-1)%3+1,live=await boot(raw,ctx.revision,s,h),g=live.row(5);
   assert.deepEqual(g,gear(s,h),ctx.revision+" equipment CGRAM");
   const sword=expected.get(swordIds[s-1]);for(const i of sword.indices)assert.equal(g[i-9],sword.palette[i-9]);liveCount++;
   if(s<=3){const shield=expected.get(shieldIds[h-1]);for(const i of shield.indices)assert.equal(g[i-9],shield.palette[i-9]);liveCount++;}
   if(s===1){
    for(const [id,p] of expected){if(swordIds.includes(id)||shieldIds.includes(id))continue;if(id==="crystal")continue;
     const row=live.row(p.prop);for(const i of p.indices)assert.equal(row[i-9],p.palette[i-9],id+" live CGRAM");liveCount++;
    }
    // Master Sword flash rows are also checked against their live palette banks.
    assert.deepEqual(live.row(1),main(1));assert.deepEqual(live.row(4),main(4));
    crystalAwardProbe(live.core,expected.get("crystal").palette);crystalAwardProbes++;console.log(ctx.revision,"seeded crystal award: real game loaded matching CGRAM row 6");
   }
   console.log(ctx.revision,"sword tier",s,"shield tier",h,"gameplay palette matches, frame",live.frame);
  }
  assert.equal(hash(fs.readFileSync(file)),before);
  console.log(ctx.revision,"65 native items audited; 64 verified against gameplay palette banks; crystal award palette separately exercised with a seeded award object.");
 }
 console.log(JSON.stringify({audited,livePaletteItems:liveCount,crystalAwardProbes,masterSwordExtraPaletteFrames:variants,romsUnchanged:true}));
})().catch(e=>{console.error(e);process.exit(1);});
