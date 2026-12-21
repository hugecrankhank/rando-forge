import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {NES}=require("./emu/jsnes/jsnes.min.js");
const C=vm.runInThisContext(fs.readFileSync(new URL("./nes-discovery-core.js",import.meta.url),"utf8")+"\nForgeNESDiscovery");
// Original synthetic NROM test program: two adjacent geometric tiles and
// a separate geometric tile, no commercial game graphics or logic.
const rom=new Uint8Array(16+16384+8192);rom.set([78,69,83,26,1,1]);
const code=[];
const emit=(...a)=>code.push(...a),lda=v=>emit(0xa9,v),sta=a=>emit(0x8d,a&255,a>>8),write=(a,v)=>{lda(v);sta(a)};
emit(0x78,0xd8,0xa2,0xff,0x9a);
write(0x2000,0);write(0x2001,0);
write(0x2006,0x3f);write(0x2006,0x10);
for(const v of [0x0f,0x16,0x21,0x30,0x0f,0x12,0x22,0x30,0x0f,0x19,0x29,0x30,0x0f,0x15,0x25,0x30])write(0x2007,v);
write(0x2003,0);
emit(0xa2,0,0xa9,0xff);const loop=code.length;sta(0x2004);emit(0xe8,0xd0,(loop-(code.length+2))&255); // branch fixed below
code[code.length-1]=(loop-code.length)&255;
write(0x2003,0);
for(const v of [39,1,0,40,39,2,0,48,89,1,1,100])write(0x2004,v);
write(0x2001,0x14);
// The synthetic program latches and reads the independent A buttons on
// both NES controller registers, storing only each first bit.
const forever=0x8000+code.length;
write(0x4016,1);write(0x4016,0);
emit(0xad,0x16,0x40,0x29,1);sta(0);
emit(0xad,0x17,0x40,0x29,1);sta(1);
emit(0x4c,forever&255,forever>>8);
rom.set(code,16);for(const off of [0x3ffa,0x3ffc,0x3ffe])rom.set([0,128],16+off);
// Opaque synthetic checker/solid tiles.
rom.fill(255,16+16384+16,16+16384+24);rom.fill(255,16+16384+32,16+16384+40);
let frame;const nes=new NES({emulateSound:false,onFrame:b=>{frame=C.frame(b)}});
nes.loadROM(String.fromCharCode(...rom));for(let i=0;i<5;i++)nes.frame();
assert.equal(frame.w,256);assert.equal(frame.h,240);
const sprites=C.sprites(nes.ppu);
assert.equal(sprites.length,3);
const groups=C.assemble(sprites,1);assert.equal(groups.length,2);
assert.deepEqual([groups[0].x,groups[0].y,groups[0].w,groups[0].h,groups[0].tiles],[40,40,16,8,2]);
assert.deepEqual([groups[1].x,groups[1].y,groups[1].w,groups[1].h],[100,90,8,8]);
// Exact dynamic palette agreement with rendered synthetic scene.
assert.deepEqual([...groups[0].rgba.slice(0,4)],[...frame.rgba.slice((40*256+40)*4,(40*256+40)*4+4)]);
const base={w:256,h:240,rgba:new Uint8ClampedArray(256*240*4)},after={...base,rgba:base.rgba.slice()};
for(let y=12;y<14;y++)for(let x=5;x<9;x++)after.rgba.set([255,16,0,255],(y*256+x)*4);
const diff=C.changes(base,after,4);assert.deepEqual([diff.length,diff[0].x,diff[0].y,diff[0].w,diff[0].h],[1,5,12,4,2]);
assert.equal(C.changes(base,after,9).length,0);
assert.throws(()=>C.assemble(sprites,99),/distance/);
nes.buttonDown(1,0);nes.frame();assert.deepEqual([nes.cpu.mem[0],nes.cpu.mem[1]],[1,0]);
nes.buttonUp(1,0);nes.buttonDown(2,0);nes.frame();assert.deepEqual([nes.cpu.mem[0],nes.cpu.mem[1]],[0,1]);
nes.buttonUp(2,0);nes.frame();assert.deepEqual([nes.cpu.mem[0],nes.cpu.mem[1]],[0,0]);
console.log("JSNES synthetic ROM: live sprite grouping, exact palette and changed-region tests passed");
