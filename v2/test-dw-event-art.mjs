// Real-ROM checks for native combat effects and acquisition artwork.
// Reference SHA-256 values were measured independently from emulator video;
// no game images or cartridge bytes are present in the fixture JSON.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInThisContext} from 'node:vm';
import {join} from 'node:path';
for(const n of ['core','cross','explorer-core','nes-boss-core','nes-discovery-core','smrpg-art','inventory-captures','nes-layouts','scene-captures','snes-art-layouts','snes-art-expansion','nes-art-layouts','nes-art-expansion','ff1-battle-art','dw1-art','dw2-layouts','dw2-art','dw3-monster-layouts','dw3-art','dw4-item-layouts','dw4-monster-layouts','dw4-art','dw-event-layouts','dw-combat-layouts','dw2-remaining-motion','dw3-remaining-motion','dw4-slime-motion','dw4-remaining-motion','dw4-necro-motion','dw-event-art','hub-rom-art'])
  runInThisContext(readFileSync(new URL(n+'.js',import.meta.url),'utf8'));
const refs=JSON.parse(readFileSync(new URL('../tests/dw-art/dw-event-refs.json',import.meta.url),'utf8'));
const roster=JSON.parse(readFileSync(new URL('../tests/dw-art/dw-roster-motion-refs.json',import.meta.url),'utf8'));
const higher=JSON.parse(readFileSync(new URL('../tests/dw-art/dw-higher-motion-refs.json',import.meta.url),'utf8'));
for(const game of Object.keys(roster)){
  Object.assign(roster[game],higher[game]);
  if(game!=='dw1')Object.assign(roster[game],JSON.parse(readFileSync(new URL('../tests/dw-art/'+game+'-remaining-motion-refs.json',import.meta.url),'utf8')));
}
Object.assign(roster.dw4,JSON.parse(readFileSync(new URL('../tests/dw-art/dw4-necro-motion-refs.json',import.meta.url),'utf8')));
Object.assign(roster.dw4,JSON.parse(readFileSync(new URL('../tests/dw-art/dw4-outcome-refs.json',import.meta.url),'utf8')));
Object.assign(roster.dw4,JSON.parse(readFileSync(new URL('../tests/dw-art/dw4-reinforcement-refs.json',import.meta.url),'utf8')));
Object.assign(roster.dw4,JSON.parse(readFileSync(new URL('../tests/dw-art/dw4-slime-formation-refs.json',import.meta.url),'utf8')));
Object.assign(roster.dw4,JSON.parse(readFileSync(new URL('../tests/dw-art/dw4-split-and-breath-refs.json',import.meta.url),'utf8')));
Object.assign(roster.dw4,JSON.parse(readFileSync(new URL('../tests/dw-art/dw4-double-and-breath-refs.json',import.meta.url),'utf8')));
Object.assign(roster.dw4,JSON.parse(readFileSync(new URL('../tests/dw-art/dw4-staff-and-wave-refs.json',import.meta.url),'utf8')));
Object.assign(roster.dw4,JSON.parse(readFileSync(new URL('../tests/dw-art/dw4-status-attack-refs.json',import.meta.url),'utf8')));
Object.assign(roster.dw4,JSON.parse(readFileSync(new URL('../tests/dw-art/dw4-enemy-spell-outcome-refs.json',import.meta.url),'utf8')));
Object.assign(roster.dw4,JSON.parse(readFileSync(new URL('../tests/dw-art/dw4-stat-and-healing-refs.json',import.meta.url),'utf8')));
Object.assign(roster.dw4,JSON.parse(readFileSync(new URL('../tests/dw-art/dw4-insufficient-mp-refs.json',import.meta.url),'utf8')));
const sha=b=>createHash('sha256').update(b).digest('hex');
let count=0;
for(const [game,r] of Object.entries(refs)){
  for(const category of ['combat','acquisition','sheets'])for(const f of Object.values(r[category])){
    assert.match(f.sha256,/^[0-9a-f]{64}$/);assert.ok(f.w>0&&f.h>0);assert.equal(f.framebufferMismatches,0);
    if(category!=='sheets')count++;
  }
  assert.ok(ForgeDWEventArt.supports(game));
}
assert.equal(count,63);
let rosterFrames=0,rosterSheets=0;
for(const entries of Object.values(roster))for(const clip of Object.values(entries)){
  rosterSheets++;
  for(const ref of [...Object.values(clip.frames),clip.sheet]){
    assert.match(ref.sha256,/^[0-9a-f]{64}$/);assert.ok(ref.w>0&&ref.h>0);assert.equal(ref.framebufferMismatches,0);
  }
  rosterFrames+=Object.keys(clip.frames).length;
}
assert.equal(rosterSheets,1319);assert.equal(rosterFrames,4724);
// All native combat records are covered, excluding noncombat special records.
for(const [game,start,end,exclude] of [['dw2',1,82,[]],['dw3',0,138,[135]],['dw4',0,193,[173]]]){
  const covered=new Set([start,...Object.values(roster[game]).filter(c=>!c.caster).map(c=>c.monsterId)]);
  assert.deepEqual([...covered].sort((a,b)=>a-b),Array.from({length:end-start+1},(_,i)=>i+start).filter(id=>!exclude.includes(id)));
}
const stages=Object.values(roster.dw4).filter(c=>c.continuation&&c.monsterId===174);
for(const phase of [1,2,3,4,5,6,7]){
  const segments=stages.filter(c=>c.continuation.phase===phase);
  assert.ok(segments.every(c=>c.continuation.completePhase));assert.equal(segments[0].continuation.observedStart,0);
  const terminal=segments.at(-1).continuation;assert.equal(terminal.finalSegment,true);assert.equal(terminal.observedEnd+terminal.terminalHoldFrames,terminal.nativeReturnFrame);
  assert.ok(segments.slice(0,-1).every(c=>!c.continuation.finalSegment));
  const d=ForgeDW4NecroMotion[phase];assert.ok(d.maskTracks.every(t=>t.positions.length===64&&new Set(t.positions).size===64));
  assert.equal(new Set(segments.flatMap(c=>Object.keys(c.frames))).size,d.states.length);
  for(let i=1;i<segments.length;i++){
    assert.equal(segments[i-1].continuation.observedEnd,segments[i].continuation.observedStart);
    assert.equal(segments[i-1].frames[segments[i-1].finalFrame].sha256,segments[i].frames[segments[i].sheet.timeline[0].key].sha256);
  }
}
assert.equal(stages.length,79);assert.deepEqual(Object.values(ForgeDW4NecroMotion).map(d=>d.states.length),[65,65,64,28,167,430,79]);
assert.equal(Object.values(ForgeDW4NecroMotion).reduce((n,d)=>n+d.maskTracks.length,0),11);
assert.equal(Object.values(roster.dw3).filter(c=>c.nativeCriticalMessage&&c.monsterId===124).length,1);
for(const [g,n] of [['dw2',37],['dw3',50],['dw4',110]]){
  const spells=Object.values(roster[g]).filter(c=>c.spellName&&!c.caster);
  assert.equal(new Set(spells.map(c=>c.monsterId+'/'+c.spellName.toLowerCase())).size,n);
  assert.equal(spells.length,n);
}
const playerCasts=Object.values(roster.dw4).filter(c=>c.caster);
assert.deepEqual([0,1,2,3,4].map(id=>playerCasts.filter(c=>c.caster.id===id).length),[18,12,12,12,12]);
assert.equal(new Set(playerCasts.map(c=>c.caster.id+'/'+c.spellName)).size,66);
assert.ok(!ForgeDWEventArt.supports('z1'));
const arg=process.argv.indexOf('--rom-dir');
if(arg<0){console.log('63 original/acquisition event references, five original sheets, 4724 roster combat frames and 1319 roster sheets structurally checked; use --rom-dir for cartridge tests.');process.exit(0);}
function compare(p,ref){
  assert.equal(p.w,ref.w);assert.equal(p.h,ref.h);assert.equal(sha(p.rgba),ref.sha256);
  assert.equal(p.rgba.filter((v,i)=>i%4===3&&v>0).length,ref.nativeOpaquePixels);
}
for(const [game,expected] of Object.entries(refs)){
  const bytes=new Uint8Array(readFileSync(join(process.argv[arg+1],game+'.nes'))),before=sha(bytes);
  const source=await ForgeHubROMArt.identify(bytes);
  assert.equal(source?.game,game);
  for(const [key,ref] of Object.entries(expected.combat))compare(ForgeDWEventArt.frame(game,source.r,key),ref);
  for(const [key,ref] of Object.entries(expected.acquisition))compare(ForgeDWEventArt.acquisition(game,source.r,key),ref);
  const assets=await ForgeHubROMArt.assets(source),acq=assets.filter(a=>a.group==='Item acquisition'),animations=assets.filter(a=>a.group==='Combat animations');
  assert.equal(acq.length,Object.keys(expected.acquisition).length);assert.equal(animations.length,Object.keys(expected.sheets).length+Object.keys(roster[game]).length);
  for(const clip of ForgeDWEventArt.clips(game,source.r)){
    const rr=roster[game][clip.id],e=rr?.sheet||expected.sheets[clip.id],sheet=clip.render(),a=clip.animation;
    if(rr){assert.equal(a.monsterId,rr.monsterId);assert.equal(clip.label,rr.label);assert.throws(()=>clip.frame('invalid'),/frame/);}
    compare(sheet,e);assert.equal(a.loop,false);assert.equal(a.finalFrame,rr?.finalFrame||'normal');
    if(rr?.continuation){assert.deepEqual(a.continuation,rr.continuation);assert.equal(a.timeline.reduce((n,f)=>n+f.durationFrames,0),a.continuation.observedEnd-a.continuation.observedStart);}
    assert.deepEqual(a.timeline,e.timeline);
    assert.equal(a.frames.length,new Set(a.frames.map(f=>f.key)).size);
    assert.ok(a.frames.every(f=>f.x>=0&&f.y>=0&&f.x+f.w<=sheet.w&&f.y+f.h<=sheet.h&&f.w===a.frameWidth&&f.h===a.frameHeight));
    for(const [i,f] of a.frames.entries())for(const e of a.frames.slice(i+1))assert.ok(f.x+f.w<=e.x||e.x+e.w<=f.x||f.y+f.h<=e.y||e.y+e.h<=f.y);
    if(rr?.caster){assert.deepEqual(a.caster,rr.caster);assert.ok(!Object.hasOwn(a,'monsterId'));}
    if(rr?.actionName){assert.equal(a.actionName,rr.actionName);assert.equal(a.nativeActionKind,rr.nativeActionKind);}
    if(rr?.spellName){assert.equal(a.spellName,rr.spellName);assert.equal(a.nativeActionKind,rr.nativeActionKind||'spell');}
    assert.equal(a.arrivingMonsterId,rr?.arrivingMonsterId);assert.equal(a.encounterSelector,rr?.encounterSelector);
    if(rr?.effect==='outcome')assert.deepEqual(a.viewport,{w:256,h:240,mode:'battle-display-crop',origin:rr.frames[rr.sheet.timeline[0].key].origin});
    if(rr?.effect==='overlay')assert.deepEqual(a.viewport,{w:256,h:240,mode:'solid-color-overlay',paletteIndex:rr.paletteCode??16});
    if(rr?.effect==='gray')assert.deepEqual(a.viewport,{w:256,h:240,mode:'nes-grayscale-mask',paletteIndexMask:48});
    for(const f of a.frames){
      const rgba=new Uint8ClampedArray(f.w*f.h*4);
      for(let y=0;y<f.h;y++)rgba.set(sheet.rgba.subarray(((f.y+y)*sheet.w+f.x)*4,((f.y+y)*sheet.w+f.x+f.w)*4),y*f.w*4);
      const frameRef=rr?rr.frames[f.key]:expected.combat[f.key];
      compare({w:f.w,h:f.h,rgba},frameRef);
      if(rr)compare(clip.frame(f.key),frameRef);
      assert.equal(f.visible,frameRef.nativeOpaquePixels>0);
    }
    assert.ok(a.timeline.every(f=>a.frames.some(p=>p.key===f.key)&&Number.isInteger(f.durationFrames)&&f.durationFrames>0));
    const registered=animations.find(x=>x.label===clip.label);assert.deepEqual(registered.animation,a);
    if(rr?.legacyLabel)assert.equal(registered.id,"combat-animations-"+rr.legacyLabel.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+clip.id);
    compare(registered.render(),e);
  }
  if(game==='dw2'){
    const shopRefs=Object.entries(expected.acquisition).filter(([,e])=>e.shopRow!==undefined);
    assert.equal(shopRefs.length,25);
    const bought=new Set([59,60,...shopRefs.filter(([,e])=>e.bonusOfItemId===undefined).map(([,e])=>e.itemId)]);
    assert.deepEqual([...bought].sort((a,b)=>a-b),[...new Set(source.r.subarray(0x19f8a,0x19f8a+19*6))].filter(v=>v!==0).sort((a,b)=>a-b));
    for(const [key,e] of shopRefs){
      assert.equal(e.goldBefore-e.goldAfter,e.nativePrice);assert.ok(e.inventoryCountAfter>e.inventoryCountBefore);
      const a=acq.find(a=>a.id.endsWith('-'+key));assert.ok(a,key);
      assert.equal(a.purchase.itemId,e.itemId);assert.equal(a.purchase.nativePrice,e.nativePrice);
      const wrong=source.r.slice();wrong[0x19f8a+e.shopRow*6+e.shopSlot]^=1;
      assert.throws(()=>ForgeDWEventArt.acquisition(game,wrong,key),/shop table/);
    }
  }
  if(game==='dw4'){
    // A video frame can keep identical RGB while the PPU changes alpha.
    // Every phase must finish on the same exact settled artwork as before.
    for(const [phase,d] of Object.entries(ForgeDW4NecroMotion)){
      const terminal=d.clips.at(-1);
      const frame=ForgeDW4Art.transformationFrame(source.r,phase,Number(terminal.finalFrame));
      const trimmed=ForgeNESBossCore.crop(frame,{x:0,y:0,w:frame.w,h:frame.h},{trim:true}),settled=ForgeDW4Art.transformation(source.r,Number(phase));
      assert.equal(trimmed.w,settled.w);assert.equal(trimmed.h,settled.h);assert.equal(sha(trimmed.rgba),sha(settled.rgba));
    }
  }
  if(game==='dw2'||game==='dw3'){
    const art=game==='dw2'?ForgeDW2Art:ForgeDW3Art,id=game==='dw2'?2:1;
    assert.throws(()=>art.enemy(source.r,id,[100000]),/placements/);
    assert.throws(()=>art.enemy(source.r,id,[0,0]),/placements/);
    const blank=art.enemy(source.r,id,[]),full=art.enemy(source.r,id);
    assert.equal(blank.w,full.w);assert.equal(blank.h,full.h);assert.ok(blank.rgba.every(v=>v===0));
  }
  if(game==='dw2'){
    assert.throws(()=>ForgeDW2Art.enemy(source.r,82,undefined,'invalid'),/palette mode/);
    const wrong=source.r.slice();wrong[0x110c5]=0;
    assert.throws(()=>ForgeDWEventArt.rosterClips(game,wrong).find(c=>c.id==='monster-82-white-flash').frame('white'),/white flash/);
  }
  if(game==='dw3'){
    const wrong=source.r.slice();wrong[0x9809]=0;
    assert.throws(()=>ForgeDWEventArt.rosterClips(game,wrong).find(c=>c.id==='monster-4-viewport-flash').frame('overlay'),/palette source/);
  }
  const changed=source.r.slice();changed[0]^=1;
  await assert.rejects(ForgeHubROMArt.assets({...source,r:changed}),/revision/);
  assert.throws(()=>ForgeDWEventArt.frame(game,source.r,'invalid'),/frame/);
  assert.throws(()=>ForgeDWEventArt.acquisition(game,source.r,'invalid'),/acquisition/);
  assert.equal(sha(bytes),before);
  console.log(game,Object.keys(expected.combat).length+Object.values(roster[game]).reduce((n,c)=>n+Object.keys(c.frames).length,0),'native combat frame hashes,',acq.length,'acquisition artwork hashes,',animations.length,'timed clip sheets, revision rejection and ROM immutability passed');
}
