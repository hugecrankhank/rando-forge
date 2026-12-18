// Revision-bound comparisons with independent native game-state observations.
// ROMs and decoded graphics are deliberately not part of this repository.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInThisContext} from 'node:vm';
import {join} from 'node:path';
for(const n of ['core','cross','explorer-core','nes-boss-core','nes-discovery-core','smrpg-art','inventory-captures','nes-layouts','scene-captures','snes-art-layouts','snes-art-expansion','nes-art-layouts','nes-art-expansion','ff1-battle-art','dw1-art','dw2-layouts','dw2-art','dw3-monster-layouts','dw3-art','dw4-item-layouts','dw4-monster-layouts','dw4-art','dw-event-layouts','dw-combat-layouts','dw2-remaining-motion','dw3-remaining-motion','dw4-slime-motion','dw4-remaining-motion','dw4-necro-motion','dw-event-art','hub-rom-art'])runInThisContext(readFileSync(new URL(n+'.js',import.meta.url),'utf8'));
const refs=name=>JSON.parse(readFileSync(new URL('../tests/dw-art/'+name+'.json',import.meta.url),'utf8'));
const monsters=refs('dw1-refs'),labels=refs('dw1-items-refs');
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(Object.keys(monsters).length,40);assert.equal(Object.keys(labels).length,36);
for(const list of [monsters,labels])for(const v of Object.values(list)){assert.match(v.sha256,/^[a-f0-9]{64}$/);assert.ok(v.w>0&&v.h>0);}
assert.throws(()=>ForgeDW1Art.enemy(new Uint8Array(16),0),/payload/);
const dw2monsters=refs('dw2-refs'),dw2labels=refs('dw2-items-refs');
assert.equal(Object.keys(dw2monsters).length,82);assert.equal(Object.keys(dw2labels).length,61);
for(const list of [dw2monsters,dw2labels])for(const v of Object.values(list)){assert.match(v.sha256,/^[a-f0-9]{64}$/);assert.ok(v.w>0&&v.h>0);}
for(const [name,count] of [['dw3-items-refs',123],['dw3-monster-refs',139],['dw4-items-refs',126],['dw4-monster-refs',194],['dw4-necrosaro-refs',7]]){const v=refs(name);assert.equal(Object.keys(v).length,count);for(const q of Object.values(v)){assert.match(q.sha256,/^[a-f0-9]{64}$/);assert.ok(q.w>0&&q.h>0);}}
const arg=process.argv.indexOf('--rom-dir');
if(arg<0){console.log('808 native reference records checked; actual cartridge tests require --rom-dir.');process.exit(0);}
const input=new Uint8Array(readFileSync(join(process.argv[arg+1],'dw1.nes'))),before=sha(input),src=await ForgeHubROMArt.identify(input);
assert.equal(src?.game,'dw1');
function compare(q,ref){assert.equal(q.w,ref.w,ref.name);assert.equal(q.h,ref.h,ref.name);assert.equal(sha(q.rgba),ref.sha256,ref.name);}
for(let i=0;i<40;i++)compare(ForgeDW1Art.enemy(src.r,i),monsters[i]);
const items=ForgeDW1Art.items(src.r);assert.equal(items.length,36);
for(const e of items){assert.equal(e.name,labels[e.id].name);compare(e.render(),labels[e.id]);}
const entries=await ForgeHubROMArt.assets(src);assert.equal(entries.length,132);assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
assert.equal(entries.filter(e=>e.group==='Item labels').length,36);
assert.equal(entries.filter(e=>e.group==='Bosses').length,5);
assert.equal(entries.filter(e=>e.group==='Enemies').length,35);
assert.throws(()=>ForgeDW1Art.enemy(src.r,40),/ID/);
const corrupted=src.r.slice();corrupted[0x59e4]=0;corrupted[0x59e5]=0;
assert.throws(()=>ForgeDW1Art.enemy(corrupted,0),/pointer/);
await assert.rejects(ForgeHubROMArt.assets({...src,r:corrupted}),/revision/);
assert.equal(sha(input),before);
console.log('DW1: all 40 native enemy IDs (including boss forms), 36 menu-name records, 132 integrated entries, revision rejection and input immutability passed.');

const in2=new Uint8Array(readFileSync(join(process.argv[arg+1],'dw2.nes'))),hash2=sha(in2),src2=await ForgeHubROMArt.identify(in2);
assert.equal(src2?.game,'dw2');
for(let i=1;i<=82;i++)compare(ForgeDW2Art.enemy(src2.r,i),dw2monsters[i]);
const item2=ForgeDW2Art.items(src2.r);assert.equal(item2.length,61);
for(const e of item2){assert.equal(e.name,dw2labels[e.id].name);compare(e.render(),dw2labels[e.id]);}
const all2=await ForgeHubROMArt.assets(src2);assert.equal(all2.length,355);assert.equal(new Set(all2.map(e=>e.id)).size,all2.length);
assert.equal(all2.filter(e=>e.group==='Item labels').length,61);assert.equal(all2.filter(e=>e.group==='Bosses').length,5);
assert.equal(all2.filter(e=>e.group==='Enemies').length,77);
ForgeDW2Art.add(src2.r,(group,label,render,id)=>{if(group!=='Item labels')assert.equal(label,dw2monsters[id].name);});
assert.throws(()=>ForgeDW2Art.enemy(src2.r,0),/ID/);assert.throws(()=>ForgeDW2Art.enemy(src2.r,83),/ID/);
const corrupt2=src2.r.slice();corrupt2[0x11101]=0;assert.throws(()=>ForgeDW2Art.enemy(corrupt2,1),/descriptor/);
await assert.rejects(ForgeHubROMArt.assets({...src2,r:corrupt2}),/revision/);assert.equal(sha(in2),hash2);
console.log('DW2: all 82 native monster IDs, 61 named item records, 355 integrated entries, revision rejection and input immutability passed.');

for(const [game,art,count,total] of [['dw3',ForgeDW3Art,123,562],['dw4',ForgeDW4Art,126,1189]]){
  const expected=refs(game+'-items-refs');assert.equal(Object.keys(expected).length,count);
  const file=new Uint8Array(readFileSync(join(process.argv[arg+1],game+'.nes'))),original=sha(file),source=await ForgeHubROMArt.identify(file);
  assert.equal(source?.game,game);const records=art.items(source.r);assert.equal(records.length,count);
  for(const e of records){assert.equal(e.name,expected[e.id].name);compare(e.render(),expected[e.id]);}
  const integrated=await ForgeHubROMArt.assets(source);assert.equal(integrated.length,total);assert.equal(new Set(integrated.map(e=>e.id)).size,total);
  assert.equal(integrated.filter(e=>e.group==='Item labels').length,count);
  if(game==='dw3'){
    const battle=refs('dw3-monster-refs'),names=ForgeDW3Art.monsterNames(source.r);assert.equal(names.length,139);
    for(let id=0;id<139;id++){assert.equal(names[id],battle[id].name);compare(ForgeDW3Art.enemy(source.r,id),battle[id]);}
    assert.equal(integrated.filter(e=>e.group==='Bosses').length,11);
    assert.ok(integrated.some(e=>e.group==='Characters'&&e.label==='Ortega'));
    assert.throws(()=>ForgeDW3Art.enemy(source.r,139),/ID/);
    const invalid=source.r.slice();invalid[0x9112]=0;assert.throws(()=>ForgeDW3Art.enemy(invalid,0),/descriptor/);
    console.log('DW3: all 139 native battle graphics record hashes, including 11 boss-classified entries and special Ortega, matched.');
  }
  if(game==='dw4'){
    const battle=refs('dw4-monster-refs');for(let id=0;id<194;id++)compare(ForgeDW4Art.enemy(source.r,id),battle[id]);
    const lookup=selector=>ForgeDW4Art.encounterGraphic(source.r,selector);
    assert.deepEqual([...new Set(Array.from({length:195},(_,i)=>lookup(i)))].sort((a,b)=>a-b),Array.from({length:194},(_,i)=>i));
    assert.deepEqual([70,173,187,190,194].map(lookup),[20,173,171,171,193]);
    for(const selector of [-1,0.5,195,204,206,255])assert.throws(()=>lookup(selector),/encounter selector/);
    const mismatched=source.r.slice();
    mismatched[0x532d5+129]=lookup(165);
    assert.throws(()=>ForgeDWEventArt.clips('dw4',mismatched),/encounter mismatch/);
    const stages=refs('dw4-necrosaro-refs');
    compare(ForgeDW4Art.transformation(source.r,0),battle[174]);
    const digests=new Set([battle[174].sha256]);
    for(let i=1;i<=7;i++){
      const expectedStage=stages[i],rendered=ForgeDW4Art.transformation(source.r,i);
      compare(rendered,expectedStage);assert.equal(expectedStage.framebufferMismatches,0);
      assert.ok(expectedStage.nativeOpaquePixels>0);digests.add(expectedStage.sha256);
      assert.ok(rendered.rgba.some((v,j)=>j%4===3&&v===0));
    }
    assert.equal(digests.size,8); // initial + seven visually distinct transformations
    ForgeDW4Art.add(source.r,(group,label,render,id)=>{
      if(group==='Item labels')return;
      if(typeof id==='string'&&id.startsWith('necro-'))assert.equal(label,stages[Number(id.slice(6))].name);
      else assert.equal(label,battle[id].name);
    });
    assert.equal(integrated.filter(e=>e.group==='Bosses').length,26);
    assert.throws(()=>ForgeDW4Art.transformation(source.r,8),/ID/);
    assert.throws(()=>ForgeDW4Art.transformation(source.r,-1),/ID/);
    const invalidPalette=source.r.slice();invalidPalette[0x5265c]=255;
    assert.throws(()=>ForgeDW4Art.transformation(invalidPalette,7),/palette/);
    console.log('DW4: all seven Necrosaro transformation-stage native hashes matched, including final form.');
    assert.ok(integrated.some(e=>e.group==='Characters'&&e.label==='Shopkeeper (special battle record)'));
    assert.throws(()=>ForgeDW4Art.enemy(source.r,194),/ID/);
    const invalid=source.r.slice();invalid[0x533b1]=0;assert.throws(()=>ForgeDW4Art.enemy(invalid,0),/descriptor/);
    console.log('DW4: all 194 native battle graphics record hashes, including 19 original boss-classified entries and special shopkeeper, matched.');
  }
  assert.throws(()=>art.items(new Uint8Array(1)),/payload/);
  const modified=source.r.slice();modified[modified.length-1]^=1;
  await assert.rejects(ForgeHubROMArt.assets({...source,r:modified}),/revision/);assert.equal(sha(file),original);
  console.log(game.toUpperCase()+': '+count+' nonblank native menu labels, '+total+' integrated entries, revision rejection and input immutability passed.');
}
