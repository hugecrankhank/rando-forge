// Optional local ROM audit. No ROMs, graphics, or save files are written.
// node v2/test-native-palette-cross-live.cjs /path/to/rom-dir
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),hash=b=>require("node:crypto").createHash("sha256").update(b).digest("hex");
const dir=process.argv[2];if(!dir){console.log("Supply a private directory with z1.nes, z2.nes, m1.nes and sm.sfc.");process.exit(0);}
const {NES}=require("./emu/jsnes/jsnes.min.js");
const [C,N]=new Function(["core","cross","native"].map(n=>fs.readFileSync(path.join(__dirname,n+".js"),"utf8")).join("\n")+"\nreturn [ForgeCore,ForgeROM]")();
const roms={z1:"z1.nes",z2:"z2.nes",m1:"m1.nes",sm:"sm.sfc"},counts={z1:34,z2:18,m1:10,sm:21};
const rgbCodes=c=>[0,...c.slice(1).map(v=>C.NES[v&63])];
function machine(bytes){const n=new NES({emulateSound:false});n.loadROM(Buffer.from(bytes).toString("binary"));return n;}
function call(n,address,slot=0){const c=n.cpu;c.push(0x05);c.push(0xff);c.REG_PC=address-1;c.REG_X=slot;c.irqRequested=false;for(let i=0;c.REG_PC!==0x05ff;i++){if(i>=50000)throw Error("Draw routine did not return");c.emulate();}}
function m1Probe(raw,ctx){
 const n=machine(raw),r=n.cpu.mem;let ready=false;
 for(let i=0;i<700;i++){if(i===90){r[0x74]=16;r[0x24]=2;r[0x1e]=1;r[0x1d]=0;}n.frame();if(r[0x23]===1&&[3,9].includes(r[0x1e])){ready=true;break;}}
 assert.ok(ready,"Brinstar initialized");
 const colors=Array.from(n.ppu.vramMem.slice(0x3f10,0x3f20));
 const snapshot=JSON.stringify(n.toJSON());
 for(const rec of ctx.named)for(const [f,row] of [1,0,2,3].entries()){
  n.fromJSON(JSON.parse(snapshot));const r=n.cpu.mem;
  // Seed one pickup in volatile RAM, then execute the original item renderer.
  r[0x748]=rec.number;r[0x749]=112;r[0x74a]=112;r[0x74b]=r[0xff]&1;r[0x74f]=0x50+rec.number;
  r[0x4b]=0x40;r[0x2d]=row*2;r[0x5b]=0;r.fill(255,0x200,0x300);r.fill(0xa0,0x6000,0x6800);
  r[0x30d]=10;r[0x30e]=10;r[0x30c]=r[0xff]&1;call(n,0xdb42);
  assert.equal(r[0x5b],rec.frames[f].length*4);
  for(const [j,t] of rec.frames[f].entries()){
   const a=0x200+j*4,attr=r[a+2],actualRow=attr&3;
   assert.equal(r[a+1],(t.at-16-0x18000)/16);
   assert.equal(!!(attr&64),t.fx);assert.equal(!!(attr&128),t.fy);
   assert.deepEqual(Array.from(t.pal),rgbCodes(colors.slice(actualRow*4,actualRow*4+4)),rec.id+" actual OAM / live PPU colors");
  }
 }
 return 40;
}
function z2Probe(raw,ctx){
 const n=machine(raw);for(let i=0;i<200;i++)n.frame();const r=n.cpu.mem;
 // Call the cartridge's hold-up drawing path, using a staged item ID.
 r[0x80]=0x0c;r[0x29]=100;r[0xcc]=112;
 for(const rec of ctx.named){
  r[0x49d]=rec.number;call(n,0xed1b);const row=r[0x222]&3;
  assert.equal(row,r[0x226]&3);
  const pal=Array.from(raw.subarray(16+4*0x4000+0x9e+row*4,16+4*0x4000+0x9e+row*4+4));
  assert.deepEqual(Array.from(rec.frames[0][0].pal),rgbCodes(pal),rec.id+" actual hold-up palette selector");
 }
 return ctx.named.length;
}
// Snes9x is an independent reference for the native room palette loader.
// Create a valid in-memory save fixture at an existing load station; never
// claim this as a completed route or a naturally collected item.
async function smProbe(raw,ctx){
 const S=require("./emu/core.js"),wasm=fs.readFileSync(path.join(__dirname,"emu/snes9x.wasm")),lo=a=>((a>>16&127)<<15)+(a&32767);
 const slotOffset=raw.readUInt16LE(lo(0x81812b));
 const block=(state,name)=>{for(let a=14;a<state.length;){const id=Buffer.from(state.subarray(a,a+3)).toString(),size=Number(Buffer.from(state.subarray(a+4,a+10)).toString());if(!size||a+11+size>state.length)throw Error("Invalid emulator snapshot");if(id===name)return state.subarray(a+11,a+11+size);a+=11+size;}throw Error("Missing "+name);};
 let checked=0,rooms=0;
 for(const [area,station,expectedSet] of [[0,0,0],[0,8,2],[1,8,6],[1,10,7],[2,8,10],[2,9,9],[4,8,11],[4,17,12]]){
  const core=await S.create(wasm);assert.ok(core.load(raw));const s=core.sram(),dv=new DataView(s.buffer,s.byteOffset,s.byteLength);
  s.fill(0);const slot=new Uint8Array(0x65c),v=new DataView(slot.buffer);
  v.setUint16(0x20,99,true);v.setUint16(0x22,99,true);v.setUint16(0x154,5,true);v.setUint16(0x156,station,true);v.setUint16(0x158,area,true);
  let sum=0;for(let i=0;i<slot.length;i+=2)sum=(sum+v.getUint16(i,true))&65535;
  s.set(slot,slotOffset);for(const a of [0,0x1ff0]){dv.setUint16(a,sum,true);dv.setUint16(a+8,(~sum)&65535,true);}
  let ready=false,view;
  for(let f=0;f<3000;f++){
   const w=core.wram();view=new DataView(w.buffer,w.byteOffset,w.byteLength);
   const pad=(f%120===40?1<<S.BTN.START:0)|(f%120===80?1<<S.BTN.A:0);
   core.runFrame(pad,0);if(view.getUint16(0x998,true)===8){ready=true;break;}
  }
  assert.ok(ready,"SM test room reached gameplay");
  for(let i=0;i<90;i++)core.runFrame(0,0);
  const state=view.getUint16(0x7bb,true),set=raw[lo(0x8f0000|state)+3];
  assert.equal(set,expectedSet,"Actual loaded tileset");rooms++;
  const ppu=block(core.saveState(),"PPU"),p=new DataView(ppu.buffer,ppu.byteOffset,ppu.byteLength);
  const liveRows=Array.from({length:8},(_,row)=>Array.from({length:15},(_,j)=>p.getUint16(64+(row*16+j+1)*2)&0x7fff));
  for(const rec of ctx.named)for(const [f,pose] of rec.poses.entries()){
   if(!pose.startsWith("tileset-"+set+"-"))continue;
   for(const t of rec.frames[f]){
    const words=t.pal.slice(1).map(C.word);
    const used=[...new Set(N.decode(ctx.stores[t.store],t.at,t.format).filter(Boolean))];
    // Room palette FX can modify unused swatches (e.g. Plasma Beam).
    // Require every actually drawn color to match its exact hardware row.
    assert.ok(used.every(i=>liveRows[t.paletteRow][i-1]===words[i-1]),rec.id+" tileset "+set+" live CGRAM used colors");
   }checked++;
  }
  console.log("SM live palette bank: tileset",set,"room",view.getUint16(0x79b,true).toString(16));
 }
 console.log("SM: "+rooms+" seeded load-station gameplay palette probes; "+checked+" catalog frame/room-palette comparisons");
 return checked;
}
(async()=>{
 let total=0,variants=0;for(const [g,file] of Object.entries(roms)){
  const p=path.join(dir,file),raw=fs.readFileSync(p),before=hash(raw),ctx=await N.identify(new Uint8Array(raw),async b=>hash(b));assert.equal(ctx.game,g);assert.equal(ctx.named.length,counts[g]);
  let frames=0;for(const rec of ctx.named){
   if(g==="sm")assert.ok(rec.roomTilesets.length>0,rec.id+" actual ROM item room");
   for(let f=0;f<rec.frames.length;f++){
    const z=N.indexedNative(ctx,rec,f),pixels=N.render(ctx,rec,f);assert.ok(C.check(z),rec.id+" indexed");
    assert.ok(pixels.some((v,i)=>i%4===3&&v!==0),rec.id+" nonempty");
    for(const [i,v] of z.pixels.entries()){const bank=z.banks[(i>>7)*2+((i%16)>>3)];assert.deepEqual(Array.from(pixels.slice(i*4,i*4+4)),v?[...C.rgb(z.palettes[bank][v]),255]:[0,0,0,0]);}
    frames++;
   }
  }
  let probes=0;if(g==="m1")probes=m1Probe(raw,ctx);if(g==="z2")probes=z2Probe(raw,ctx);if(g==="sm")probes=await smProbe(raw,ctx);
  assert.equal(hash(fs.readFileSync(p)),before,"original ROM unchanged");total+=ctx.named.length;variants+=frames;
  console.log(g+": "+ctx.named.length+" items, "+frames+" pixel-exact frames, "+probes+" native runtime comparisons");
 }
 console.log(JSON.stringify({items:total,frames:variants,romsUnchanged:true}));
})().catch(e=>{console.error(e);process.exit(1)});
