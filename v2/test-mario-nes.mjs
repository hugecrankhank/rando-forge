import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {runInThisContext} from "node:vm";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {loadHankulator,verifyHankulator} from "./mario-hankulator-replay.mjs";
const require=createRequire(import.meta.url);
for(const m of ["nes-discovery-core","mario-nes-art"])
  runInThisContext(readFileSync(new URL(m+".js",import.meta.url),"utf8"));
const M=ForgeMarioNESArt;
const hash=b=>createHash("sha256").update(b).digest("hex");
const fixture={w:8,h:8,rgba:new Uint8ClampedArray(8*8*4)};fixture.rgba.set([20,30,40,255]);
const changed={...fixture,rgba:fixture.rgba.slice()};changed.rgba[0]=99;
const seq=M.sheet([fixture,fixture,changed,fixture]);
assert.equal(seq.animation.frames.length,2);
assert.deepEqual(seq.animation.timeline.map(x=>x.durationFrames),[2,1,1]);
assert.equal(seq.image.w,16);assert.equal(seq.image.h,8);
assert.throws(()=>M.sheet([]));assert.throws(()=>M.sheet(Array(121).fill(fixture)));
assert.equal(await M.identify(new Uint8Array(40000)),null);
const ppu={spriteMem:new Uint8Array(256).fill(255),ptTile:Array.from({length:512},()=>({pix:new Uint8Array(64)})),sprPalette:new Uint32Array(16),vramMem:new Uint8Array(16384),f_spVisibility:1,f_spriteSize:0,f_spPatternTable:0,f_spClipping:1};
ppu.spriteMem.set([39,1,0,40,39,2,64,48]);ppu.ptTile[1].pix[0]=1;ppu.ptTile[2].pix[0]=1;ppu.sprPalette[1]=0x281e14;
const sample=M.capture(ppu,[0,1]);assert.deepEqual([sample.w,sample.h,sample.x,sample.y],[16,8,40,40]);
assert.deepEqual([...sample.rgba.slice(0,4)],[20,30,40,255]);assert.deepEqual([...sample.rgba.slice(60,64)],[20,30,40,255]);
const screen=new Uint32Array(256*240);screen[40*256+40]=screen[40*256+55]=0x281e14;
assert.deepEqual(M.match(sample,screen),{matched:2,opaque:2});
assert.throws(()=>M.capture(ppu,[1,1]),/distinct/);assert.throws(()=>M.capture(ppu,[0,2]),/not all visible/);
const bgFrame=new Uint32Array(256*240).fill(0x302010);
bgFrame[41*256+41]=0x281e14;
const rect={x:40,y:40,w:3,h:3},bg=[16,32,48];
const bgSample=M.captureBackground(bgFrame,rect,bg);
assert.equal(bgSample.captureKind,"background-color-keyed");
assert.deepEqual(M.match(bgSample,bgFrame),{matched:1,opaque:1});
assert.deepEqual([...bgSample.rgba.slice(16,20)],[20,30,40,255]);
assert.deepEqual([...bgSample.rgba.slice(0,4)],[0,0,0,0]);
assert.throws(()=>M.captureBackground(bgFrame,rect,bg,[{pixels:[{x:41,y:41}]}]),/OAM overlaps/);
assert.throws(()=>M.captureBackground(bgFrame,{...rect,x:0},bg),/clipped/);
bgFrame[39*256+40]=0;assert.throws(()=>M.captureBackground(bgFrame,rect,bg),/border/);
console.log("Synthetic capture guards, transparency, flip, pixel match and motion timing passed.");

const args=process.argv.slice(2),ri=args.indexOf("--rea-core"),oi=args.indexOf("--report"),hi=args.indexOf("--hank-wasm");
const reaPath=ri>=0?args[ri+1]:null,output=oi>=0?args[oi+1]:null;
const paths=args.filter((_,i)=>!(ri>=0&&(i===ri||i===ri+1))&&!(oi>=0&&(i===oi||i===oi+1))&&!(hi>=0&&(i===hi||i===hi+1)));
const hank=hi>=0?loadHankulator(args[hi+1]):null;
const jsnes=require("./emu/jsnes/jsnes.min.js");
async function verify(){
 const games=[];
 for(const filename of paths){
  const rom=new Uint8Array(readFileSync(filename)),before=hash(rom),src=await M.identify(rom);assert.ok(src);
  // Same named game cannot accept one altered payload byte.
  const wrong=rom.slice();wrong[wrong.length-1]^=1;assert.equal(await M.identify(wrong),null);
  const header=rom.slice();header[6]^=16;assert.equal(await M.identify(header),null);
  const runs=[],cases=[];
  for(let repeat=0;repeat<2;repeat++){
   const entries=[];
   await M.add(src.game,src.r,(category,name,render,_,details)=>{
    const a=render(),b=render();
    assert.equal(a.rgba.length,a.w*a.h*4);assert.ok(a.rgba.some((v,i)=>i%4===3&&v===255));
    assert.ok(a.rgba.every((v,i)=>i%4!==3||v===0||v===255));assert.notEqual(a.rgba,b.rgba);
    assert.deepEqual(a.rgba,b.rgba);
    const evidence=details.nativeCapture;
    assert.equal(evidence.matched,evidence.opaque,name+" exact original framebuffer comparison");
    if(name==="Cherry in World 1-1"){assert.equal(evidence.captureKind,"background-color-keyed");assert.equal(evidence.opaque,96);}
    if(details.animation){const anim=details.animation;
      assert.equal(anim.timeline.reduce((s,x)=>s+x.durationFrames,0),anim.observedFrames);
      assert.ok(anim.timeline.every(t=>anim.frames.some(f=>f.key===t.key)));
      if(name==="Mario mushroom growth transformation"){assert.equal(evidence.screenBounds.minHeight,16);assert.equal(evidence.screenBounds.maxHeight,32);assert.ok(anim.frames.some(f=>f.nativeHeight===24));}
      if(src.game==="smb2"){
        const b=evidence.screenBounds;
        if(name.endsWith("walking left"))assert.ok(b.endX<b.startX,name+" actual leftward movement");
        if(name==="Small Luigi left-facing walk cycle")assert.ok(anim.frames.length>=2,name+" observed moving frames");
        if(name.endsWith("walking right"))assert.ok(b.endX>b.startX,name+" actual rightward movement");
        if(name.endsWith("jumping"))assert.ok(b.minY<b.startY-10,name+" actual upward movement");
        if(name.endsWith("crouching"))assert.equal(b.minHeight,16,name+" actual crouch bounds");
        if(name.endsWith("charged jump")){
          const ordinary=entries.find(e=>e.name===name.replace("charged jump","jumping"));
          assert.ok(ordinary?.screenBounds,name+" ordinary jump reference");
          assert.ok(b.minY<b.startY-80&&b.minY<=ordinary.screenBounds.minY-20,name+" fully charged jump exceeds ordinary height");
        }
        if(name.startsWith("Princess hovering")){
          assert.ok(Math.abs(b.endY-b.startY)<=4&&b.startY-b.minY<=4,name+" actual sustained hover");
          if(name.endsWith("right"))assert.ok(b.endX>b.startX+10);
          if(name.endsWith("left"))assert.ok(b.endX<b.startX-10);
        }
      }
    }
    if(src.game==="smb3"&&details.animation){
      const b=evidence.screenBounds;
      if(name==="Raccoon Mario title demo slow fall left")assert.ok(b.endX<b.startX&&b.endY>b.startY);
      if(name==="Raccoon Mario title demo walking right")assert.ok(b.endX>b.startX);
      if(name==="Raccoon Mario title demo tail attack")assert.ok(details.animation.frames.length>=2);
    }
    entries.push({category,name,width:a.w,height:a.h,pixelSHA256:hash(a.rgba),...evidence,
      ...(details.animation?{distinctFrames:details.animation.frames.length,observedFrames:details.animation.observedFrames}: {})});
   },{source:src,jsnes,checkpoint:async()=>{},...(hank&&repeat===0?{observeCapture:c=>cases.push(c)}:{})});
   runs.push(entries);
  }
  assert.deepEqual(runs[0],runs[1]);assert.equal(hash(rom),before);assert.equal(hash(src.r),src.hash);
  const expected={smb1:32,smb2:42,smb3:32}[src.game];assert.equal(runs[0].length,expected);
  const independent=hank?verifyHankulator(hank,src.file,cases):undefined;
  if(independent){
   assert.equal(independent.entries.length,runs[0].length,"Hankulator entry coverage");
   for(const e of runs[0]){
    const match=independent.entries.find(v=>v.name===e.name&&v.group===e.category);
    assert.ok(match,e.name+" Hankulator coverage");
    assert.equal(match.distinctFrames,e.distinctFrames??1,e.name+" distinct frame coverage");
   }
   const passed=independent.entries.filter(e=>e.distinctFrames===e.matchedFrames).length;
   console.log(src.game+": Hankulator "+passed+"/"+independent.entries.length+" complete distinct-frame matches; "+independent.entries.reduce((n,e)=>n+e.matchedFrames,0)+"/"+independent.entries.reduce((n,e)=>n+e.distinctFrames,0)+" individual frames.");
  }
  games.push({game:src.game,romPayloadSHA256:src.hash,wholeROMUnchanged:true,replays:2,entries:runs[0],...(independent?{hankulator:independent}:{})});
  console.log(src.game+": "+expected+" entries, exact framebuffer pixels, two identical input-driven replays");
 }
 return {schema:"rando-forge.nes-mario-capture-evidence.v1",emulator:"JSNES 1.2.1",classification:"local input-driven replay and framebuffer comparison",games};
}
if(paths.length){
 let report;
 if(reaPath){
  // Actual REA Workstation learning mode calls the adapter, which executes
  // Forge's live cartridge tests. REA labels adapter results unverified
  // because its existing autonomous gameplay core does not support NES.
  const REA=await import(pathToFileURL(resolve(reaPath)).href);
  const result=await REA.runMode("learning",{}, {adapter:async()=>verify()});
  assert.equal(result.status,"collected");assert.equal(result.classification,"adapter-reported-unverified");
  report={rea:{mode:"learning",status:result.status,classification:result.classification,coreSHA256:hash(readFileSync(reaPath))},...result.evidence};
  console.log("REA learning adapter collected actual replay evidence; independent NES REA certification remains pending.");
 }else report=await verify();
 if(output)writeFileSync(output,JSON.stringify(report,null,2)+"\n");
 if(hank)assert.ok(report.games.every(g=>g.hankulator?.entries.every(e=>e.matchedFrames===e.distinctFrames)),"Hankulator cross-core gate failed; inspect the replay report.");
}
