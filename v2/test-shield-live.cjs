// Optional integration test for locally supplied, recognized ALTTP ROMs.
// Run: node v2/test-shield-live.cjs /path/to/one.sfc /path/to/another.smc
// Creates only volatile test saves in emulator memory. No ROM or artwork
// files are modified, written or included in the repository.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const files=process.argv.slice(2);
if(!files.length){console.log('Provide one or more local ROM paths to run the optional integration test.');process.exit(0);}
const S=require(path.join(__dirname,'emu/core.js')), [C,N]=new Function(['core.js','cross.js','native.js'].map(n=>fs.readFileSync(path.join(__dirname,n),'utf8')).join('\n')+'\nreturn [ForgeCore,ForgeROM]')();
function block(state,name) {for(let at=14;at<state.length;){const id=Buffer.from(state.subarray(at,at+3)).toString(),size=Number(Buffer.from(state.subarray(at+4,at+10)).toString());if(!size)throw Error('bad block');if(id===name)return state.subarray(at+11,at+11+size);at+=11+size;}throw Error('missing block '+name);}
(async()=>{
const wasm=fs.readFileSync(path.join(__dirname,'emu/snes9x.wasm'));
let passed=0;
for(const filename of files){
 const raw=fs.readFileSync(filename),before=hash(raw),ctx=await N.identify(new Uint8Array(raw),async b=>hash(b));
 assert.equal(ctx.game,'alttp');
 for(let level=1;level<=3;level++){
 const core=await S.create(wasm);assert.ok(core.load(raw));
 const s=core.sram(),slot=new Uint8Array(0x500),v=new DataView(slot.buffer);
 v.setUint16(ctx.revision.includes('Japan')?0x3e1:0x3e5,0x55aa,true);v.setUint16(0x20c,0xf000,true);v.setUint16(0x20e,0xf000,true);slot[0x36c]=slot[0x36d]=0x18;slot[0x359]=1;slot[0x35a]=level;slot[0x3c5]=2;
 let sum=0;for(let j=0;j<0x4fe;j+=2)sum+=v.getUint16(j,true);v.setUint16(0x4fe,(0x5a5a-sum)&65535,true);s.fill(0);s.set(slot);s.set(slot,0xf00);
 const id=['fighter-shield','fire-shield','mirror-shield'][level-1],rec=ctx.named.find(x=>x.id===id),expected=rec.frames[0][0].pal.slice(4).map(C.word);
 const indexed=N.indexedShield(ctx,rec),rgba=N.render(ctx,rec);
 assert.ok(C.check(indexed));
 assert.deepEqual(indexed.palettes[0].slice(12).map(C.word),expected);
 for(const [j,index] of indexed.pixels.entries()){
  const actual=Array.from(rgba.subarray(j*4,j*4+4));
  assert.deepEqual(actual,index?[...C.rgb(indexed.palettes[0][index]),255]:[0,0,0,0]);
 }
 let stable=0,pal=null;
 for(let f=0;f<4800;f++){
 const w=core.wram(),m=w[0x10],pad=m===27||m===14?(f%60===30?1<<S.BTN.A:0):m===0||m===1?(f%100===50?1<<S.BTN.START:0):0;

 core.runFrame(pad,0);
 if(w[0xf35a]!==level||![7,9].includes(w[0x10])||w[0x11]!==0)continue;
 if(++stable<30)continue;
 const ppu=block(core.saveState(),'PPU'),d=new DataView(ppu.buffer,ppu.byteOffset,ppu.byteLength);
 pal=Array.from({length:4},(_,j)=>d.getUint16(64+(128+5*16+12+j)*2));
 if(pal.every((word,i)=>word===expected[i])){
  console.log(ctx.revision,id,'live CGRAM matches all 4 native color words; gameplay module',w[0x10],'frame',f);break;
 }
 stable=0;
 }
 assert.deepEqual(pal,expected,ctx.revision+' '+id+' live CGRAM');passed++;
 }
 assert.equal(hash(fs.readFileSync(filename)),before);
}
console.log(passed+' live shield palette checks passed. No ROMs or game-art files modified or saved.');
})().catch(e=>{console.error(e);process.exit(1)});
