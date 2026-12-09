import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const C=vm.runInThisContext(fs.readFileSync(new URL("./explorer-core.js",import.meta.url),"utf8")+"\nForgeExplorerCore");
const rom=new Uint8Array(16+512+16384+8192);
rom.set([78,69,83,26,1,1,4]);
const r=C.regions(rom,"fixture.nes");
assert.equal(r.regions[0].start,16912);
assert.equal(r.regions[0].end,rom.length);
const before=rom.slice();rom[r.regions[0].start]=128;
const p=C.tile(rom,r.regions[0].start,"Nes2");
assert.equal(p[0],1);assert.equal(p[1],0);
assert.throws(()=>C.regions(rom.slice(0,18),"fixture.nes"),/Truncated/);
assert.equal(C.regions(new Uint8Array(1024+512),"fixture.smc").regions[0].start,512);
for(const [format,bytes,expect] of [["Snes2",[128,128],3],["Snes3",[128,128,...Array(14).fill(0),128],7],["Snes4",[128,128,...Array(14).fill(0),128,128],15]]){
 const a=new Uint8Array(C.stride[format]);a.set(bytes);assert.equal(C.tile(a,0,format)[0],expect);
}
const part={indices:p,x:8,y:0,palette:[0,0xff0000,0,0],transparent:true,fx:true,fy:true};
const f=C.compose([part],16,8);
assert.deepEqual([...f.rgba.slice(-4)],[255,0,0,255]);assert.equal(f.rgba[3],0);
assert.throws(()=>C.tile(rom,rom.length-1,"Nes2"));
assert.throws(()=>C.compose([],129,8));
assert.equal(rom[16912],128);assert.equal(before[16912],0);
const gif=C.gif([f,C.compose([{...part,fx:false}],16,8)],150);
assert.equal(Buffer.from(gif.slice(0,6)).toString(),"GIF89a");assert.equal(gif.at(-1),59);
if(process.env.EXPLORER_TEST_GIF)fs.writeFileSync(process.env.EXPLORER_TEST_GIF,gif);
console.log("ROM Explorer core tests passed");
