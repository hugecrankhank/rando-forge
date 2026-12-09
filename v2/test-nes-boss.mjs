import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const C=vm.runInThisContext(fs.readFileSync(new URL("./nes-boss-core.js",import.meta.url),"utf8")+"\nForgeNESBossCore");
const p={w:9,h:9,rgba:new Uint8ClampedArray(9*9*4)};
for(let y=0;y<9;y++)for(let x=0;x<9;x++){
 const red=x>=2&&x<=6&&y>=2&&y<=6&&!(x===4&&y===4);
 p.rgba.set(red?[240,10,20,255]:[0,0,0,255],(y*9+x)*4);
}
const before=p.rgba.slice(),r={x:0,y:0,w:9,h:9};
const a=C.crop(p,r,{key:[0,0,0],edgesOnly:true,trim:true});
assert.deepEqual([a.w,a.h],[5,5]);
assert.deepEqual([...a.rgba.slice(4*(2*5+2),4*(2*5+2)+4)],[0,0,0,255]);
const b=C.crop(p,r,{key:[0,0,0],edgesOnly:false});
assert.equal(b.rgba[(4*9+4)*4+3],0);
assert.equal(b.rgba[(2*9+2)*4+3],255);
assert.deepEqual(p.rgba,before);
assert.throws(()=>C.crop(p,{x:8,y:8,w:2,h:2}),/inside/);
assert.throws(()=>C.crop(p,{x:0,y:0,w:1,h:1},{key:[0,0,0]}),/transparent/);
assert.throws(()=>C.crop(p,r,{key:[0,0,300]}),/Invalid/);
console.log("NES capture crop, edge mask, trim and immutability tests passed");
