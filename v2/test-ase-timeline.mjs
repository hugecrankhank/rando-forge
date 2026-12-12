// Deterministic simulated timeline: actual codec + editor timeline, no browser required.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const require=createRequire(import.meta.url), A=require('./ase-file.js');
const dir=mkdtempSync(join(tmpdir(),'forge-ase-timeline-'));
try {
  execFileSync(process.execPath,[new URL('./test-ase-compat.mjs',import.meta.url).pathname,'--fixtures',dir]);
  const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
  class El {
    constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.value='';this.textContent='';this.disabled=false;this.checked=false;}
    get options(){return this.children.filter(c=>c.tag==='option');}
    append(...nodes){for(const n of nodes)if(typeof n==='object')n.parent=this;this.children.push(...nodes);}
    replaceChildren(){this.children=[];this.value='';}
    remove(){this.parent.children=this.parent.children.filter(n=>n!==this);}
    setAttribute(){}
  }
  const elements=new Map(), $=id=>{if(!elements.has(id))elements.set(id,new El());return elements.get(id);};
  for(const [id,options] of [['frames-speed',[125,250,500]],['frame-duration',[0,50,75,100,125,150,200,250,300,400,500,750,1000]]]){
    for(const v of options){const e=new El('option');e.value=String(v);$(id).append(e);}$(id).value=String(options[0]);
  }
  $('frames-mode').value='loop';
  $('frames-preview').getContext=()=>({drawImage(){}});
  const handlers=new Map(), calls=[], downloads=[];
  let active, pending;
  const editor={$,
    on:(id,event,fn)=>handlers.set(id+':'+event,fn),
    current:()=>active,frame:()=>[8,8],history:()=>({}),
    select:p=>{active=p;timeline.render()},importStrip:p=>{active=p;timeline.render()},
    convert:(colors,w,h)=>core.convert(colors,w,h,false),
    spriteCanvas:p=>({width:p.w,height:p.h,getContext:()=>({getImageData:()=>{const data=new Uint8ClampedArray(p.w*p.h*4);p.pixels.forEach((v,i)=>{if(v)data.set([...core.rgb(p.palettes[p.banks[0]][v]),255],i*4)});return {data};}})}),
    preview:p=>calls.push(p.duration||Number($('frames-speed').value)),draw(){},
    name:()=> 'fixture',save:(filename,bytes)=>downloads.push({filename,bytes})
  };
  const core=new Function(read('./core.js')+'\nreturn ForgeCore')();
  active=core.convert(Array(64).fill(null),8,8,false);
  const window={ForgeAse:A,addEventListener(){}}, document={createElement:tag=>new El(tag),addEventListener(){}};
  const factory=new Function('window','document','ForgeAse','ForgeCore','setTimeout','clearTimeout','clearInterval',read('./frames.js')+'\nreturn window.createForgeFrames;');
  const timeline=factory(window,document,A,core,(fn,ms)=>{pending={fn,ms};return 1},()=>{pending=null},()=>{pending=null})(editor);
  const fire=async(id,event='click',target=$(id))=>handlers.get(id+':'+event)({target});
  async function importFile(name) {
    const f=readFileSync(join(dir,name+'.aseprite'));
    await fire('frames-ase-file','change',{value:'x',files:[{size:f.length,name:name+'.aseprite',arrayBuffer:async()=>f}]});
    assert.match($('frames-note').textContent,/^Opened /);
  }
  await importFile('frame-palettes');
  const s=timeline.snapshot().animation;
  assert.deepEqual(s.frames.map(p=>p.duration),[73,181,249,1000]);
  assert.deepEqual(s.tags.map(t=>t.dir),[0,1,2,3]);
  assert.equal(timeline.valid(s,active),true);
  assert.equal($('frame-duration').value,'73');
  assert.ok($('frame-duration').options.some(o=>o.value==='73'&&o.textContent.includes('imported')));
  $('frames-list').children[1].onclick();
  assert.equal($('frame-duration').value,'181');
  // All four directions; fake clock records exact delay for each actual displayed frame.
  for(const [tag,expected] of [[0,[73,181,249,1000,73]],[1,[1000,249,181,1000]],[2,[73,181,249,181,73]],[3,[1000,249,181,73,181,249,1000]]]){
    $('tag-list').value=String(tag);calls.length=0;
    await fire('frames-play');
    for(let i=1;i<expected.length;i++){assert.equal(pending.ms,expected[i-1]);pending.fn();}
    assert.deepEqual(calls,expected);
    await fire('frames-play');
  }
  await fire('frames-export-ase');
  const saved=await A.read(downloads.at(-1).bytes);
  assert.deepEqual(saved.tags.map(t=>t.dir),[0,1,2,3]);assert.deepEqual(saved.durations,[73,181,249,1000]);
  await importFile('legacy-palette-packets');
  assert.deepEqual(timeline.snapshot().animation.frames.map(p=>p.duration),[125,250]);
  await importFile('forge-indexed-layers');
  const layered=timeline.snapshot().animation;
  assert.equal(layered.frames[0].layers.length,2);
  assert.equal(layered.frames[0].layers[1].visible,false);
  assert.equal(core.rgb(active.palettes[0][active.pixels[0]]).join(','),'255,0,0','hidden overlap cannot replace visible palette color');
  assert.equal(core.rgb(active.palettes[0][active.layers[1].pixels[0]]).join(','),'0,0,255','hidden overlay remains editable');
  assert.equal(layered.frames[1].duration,65535);
  assert.equal(timeline.valid(layered,active),true);
  // Aseprite layer flags are document-wide, whereas Forge can toggle them per frame.
  const changed=structuredClone(layered);
  changed.frames[1].layers[1].visible=true;
  changed.frames[1].layers[1].pixels[2]=changed.frames[1].layers[0].pixels[2];
  timeline.restore(changed);editor.select(changed.frames[0]);
  await fire('frames-export-ase');
  const flattened=await A.read(downloads.at(-1).bytes);
  assert.equal(flattened.layerInfo.length,1);
  assert.match($('frames-note').textContent,/saved flattened/);
  await importFile('cel-z-order');
  assert.ok(!active.layers);assert.match($('frames-note').textContent,/z-order was baked/);
  assert.equal(core.rgb(active.palettes[0][active.pixels[0]]).join(','),'255,0,0');
  console.log('Timeline PASS: four directions, exact frame delays, imported duration display, project validation, ASE re-export, hidden layers, changing visibility and z-order flattening.');
} finally {rmSync(dir,{recursive:true,force:true});}
