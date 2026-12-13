// Revision-bound comparisons with independent native game-state observations.
// ROMs and decoded graphics are deliberately not part of this repository.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInThisContext} from 'node:vm';
import {join} from 'node:path';
for(const n of ['core','cross','explorer-core','nes-boss-core','nes-discovery-core','smrpg-art','inventory-captures','nes-layouts','scene-captures','snes-art-layouts','snes-art-expansion','nes-art-layouts','nes-art-expansion','ff1-battle-art','dw1-art','dw2-layouts','dw2-art','hub-rom-art'])runInThisContext(readFileSync(new URL(n+'.js',import.meta.url),'utf8'));
const refs=name=>JSON.parse(readFileSync(new URL('../tests/dw-art/'+name+'.json',import.meta.url),'utf8'));
const monsters=refs('dw1-refs'),labels=refs('dw1-items-refs');
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(Object.keys(monsters).length,40);assert.equal(Object.keys(labels).length,36);
for(const list of [monsters,labels])for(const v of Object.values(list)){assert.match(v.sha256,/^[a-f0-9]{64}$/);assert.ok(v.w>0&&v.h>0);}
assert.throws(()=>ForgeDW1Art.enemy(new Uint8Array(16),0),/payload/);
const dw2monsters=refs('dw2-refs'),dw2labels=refs('dw2-items-refs');
assert.equal(Object.keys(dw2monsters).length,82);assert.equal(Object.keys(dw2labels).length,61);
for(const list of [dw2monsters,dw2labels])for(const v of Object.values(list)){assert.match(v.sha256,/^[a-f0-9]{64}$/);assert.ok(v.w>0&&v.h>0);}
const arg=process.argv.indexOf('--rom-dir');
if(arg<0){console.log('219 native reference records checked; actual cartridge tests require --rom-dir.');process.exit(0);}
const input=new Uint8Array(readFileSync(join(process.argv[arg+1],'dw1.nes'))),before=sha(input),src=await ForgeHubROMArt.identify(input);
assert.equal(src?.game,'dw1');
function compare(q,ref){assert.equal(q.w,ref.w,ref.name);assert.equal(q.h,ref.h,ref.name);assert.equal(sha(q.rgba),ref.sha256,ref.name);}
for(let i=0;i<40;i++)compare(ForgeDW1Art.enemy(src.r,i),monsters[i]);
const items=ForgeDW1Art.items(src.r);assert.equal(items.length,36);
for(const e of items){assert.equal(e.name,labels[e.id].name);compare(e.render(),labels[e.id]);}
const entries=await ForgeHubROMArt.assets(src);assert.equal(entries.length,88);assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
assert.equal(entries.filter(e=>e.group==='Item labels').length,36);
assert.equal(entries.filter(e=>e.group==='Bosses').length,5);
assert.equal(entries.filter(e=>e.group==='Enemies').length,35);
assert.throws(()=>ForgeDW1Art.enemy(src.r,40),/ID/);
const corrupted=src.r.slice();corrupted[0x59e4]=0;corrupted[0x59e5]=0;
assert.throws(()=>ForgeDW1Art.enemy(corrupted,0),/pointer/);
await assert.rejects(ForgeHubROMArt.assets({...src,r:corrupted}),/revision/);
assert.equal(sha(input),before);
console.log('DW1: all 40 native enemy IDs (including boss forms), 36 menu-name records, 88 integrated entries, revision rejection and input immutability passed.');

const in2=new Uint8Array(readFileSync(join(process.argv[arg+1],'dw2.nes'))),hash2=sha(in2),src2=await ForgeHubROMArt.identify(in2);
assert.equal(src2?.game,'dw2');
for(let i=1;i<=82;i++)compare(ForgeDW2Art.enemy(src2.r,i),dw2monsters[i]);
const item2=ForgeDW2Art.items(src2.r);assert.equal(item2.length,61);
for(const e of item2){assert.equal(e.name,dw2labels[e.id].name);compare(e.render(),dw2labels[e.id]);}
const all2=await ForgeHubROMArt.assets(src2);assert.equal(all2.length,157);assert.equal(new Set(all2.map(e=>e.id)).size,all2.length);
assert.equal(all2.filter(e=>e.group==='Item labels').length,61);assert.equal(all2.filter(e=>e.group==='Bosses').length,5);
assert.equal(all2.filter(e=>e.group==='Enemies').length,77);
ForgeDW2Art.add(src2.r,(group,label,render,id)=>{if(group!=='Item labels')assert.equal(label,dw2monsters[id].name);});
assert.throws(()=>ForgeDW2Art.enemy(src2.r,0),/ID/);assert.throws(()=>ForgeDW2Art.enemy(src2.r,83),/ID/);
const corrupt2=src2.r.slice();corrupt2[0x11101]=0;assert.throws(()=>ForgeDW2Art.enemy(corrupt2,1),/descriptor/);
await assert.rejects(ForgeHubROMArt.assets({...src2,r:corrupt2}),/revision/);assert.equal(sha(in2),hash2);
console.log('DW2: all 82 native monster IDs, 61 named item records, 157 integrated entries, revision rejection and input immutability passed.');
