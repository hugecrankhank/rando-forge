// Independent specification fixtures. No Forge writer is used to create import inputs.
// Run node v2/test-ase-compat.mjs [--fixtures directory] [--baseline path/to/ase-file.js]
import assert from 'node:assert/strict';
import { deflateSync, inflateSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const args = process.argv.slice(2);
const arg = name => args.includes(name) ? args[args.indexOf(name)+1] : null;
const require = createRequire(import.meta.url);
const A = require(arg('--baseline') ? resolve(arg('--baseline')) : './ase-file.js');
const out = arg('--fixtures');
if (out) mkdirSync(out, {recursive:true});
const words = (...n) => { const b=Buffer.alloc(n.length*2); n.forEach((v,i)=>b.writeUInt16LE(v&65535,i*2)); return b; };
const dwords = (...n) => { const b=Buffer.alloc(n.length*4); n.forEach((v,i)=>b.writeUInt32LE(v,i*4)); return b; };
const bytes = (...n) => Buffer.from(n);
const cat = (...chunks) => Buffer.concat(chunks);
const zero = n => Buffer.alloc(n);
const string = s => { const b=Buffer.from(s); return cat(words(b.length),b); };
const chunk = (id,...body) => {const b=cat(...body);return cat(dwords(b.length+6),words(id),b);};
const layer = (name,{flags=3,type=0,level=0,opacity=255,blend=0}={}) =>
  chunk(0x2004,words(flags,type,level,0,0,blend),bytes(opacity),zero(3),string(name));
const cel = (layerIndex,x,y,w,h,pixels,{compressed=true,opacity=255,z=0}={}) =>
  chunk(0x2005,words(layerIndex,x,y),bytes(opacity),words(compressed?2:0,z),zero(5),words(w,h),compressed?deflateSync(bytes(...pixels)):bytes(...pixels));
const linked = (layerIndex,x,y,from,{opacity=255,z=0}={}) =>
  chunk(0x2005,words(layerIndex,x,y),bytes(opacity),words(1,z),zero(5),words(from));
const modern = (size,first,entries) => chunk(0x2019,dwords(size,first,first+entries.length-1),zero(8),...entries.map(([r,g,b,a,name])=>cat(words(name?1:0),bytes(r,g,b,a),name?string(name):zero(0))));
const legacy = (id,packets) => chunk(id,words(packets.length),...packets.map(([skip,colors])=>cat(bytes(skip,colors.length%256),...colors.map(c=>bytes(...c)))));
const tags = list => chunk(0x2018,words(list.length),zero(8),...list.map(({name,from,to,dir,repeat=0})=>cat(words(from,to),bytes(dir),words(repeat),zero(10),string(name))));
const frame = (duration,...chunks) => {const b=cat(...chunks);return cat(dwords(16+b.length),words(0xf1fa,chunks.length,duration),zero(2),dwords(0),b);};
const file = (depth,frames,{w=8,h=8,trans=0,flags=1,speed=100,colors=4}={}) => {
  const hbuf=zero(128); hbuf.writeUInt16LE(0xa5e0,4);hbuf.writeUInt16LE(frames.length,6);
  hbuf.writeUInt16LE(w,8);hbuf.writeUInt16LE(h,10);hbuf.writeUInt16LE(depth,12);
  hbuf.writeUInt32LE(flags,14);hbuf.writeUInt16LE(speed,18);hbuf[28]=trans;hbuf.writeUInt16LE(colors,32);hbuf[34]=hbuf[35]=1;
  const b=cat(hbuf,...frames); b.writeUInt32LE(b.length);return b;
};
const R=[255,0,0,255], G=[0,255,0,255], B=[0,0,255,255], Y=[255,255,0,255], T=[0,0,0,0];
const dirs=[{name:'Fwd',from:0,to:3,dir:0},{name:'Réverse',from:1,to:3,dir:1},{name:'Bounce',from:0,to:2,dir:2},{name:'Back bounce',from:0,to:3,dir:3}];
const cases = [
  {name:'frame-palettes', data:file(8,[
    frame(73,layer('Ink'),modern(4,0,[T,[...R,'Red'],G,B]),tags(dirs),cel(0,0,0,3,1,[1,2,0])),
    frame(181,modern(4,1,[B]),linked(0,1,1,0)),
    frame(249,linked(0,2,2,1)),
    frame(1000,modern(4,2,[Y]),cel(0,0,0,3,1,[1,2,0],{compressed:false})),
  ]), duration:[73,181,249,1000], tags:dirs, composite:[[[0,0,R],[1,0,G]],[[1,1,B],[2,1,G]],[[2,2,B],[3,2,G]],[[0,0,B],[1,0,Y]]]},
  {name:'legacy-palette-packets',data:file(8,[
    frame(125,legacy(0x0004,[[0,[[0,0,0],[255,0,0]]],[1,[[0,0,255]]]]),layer('Old'),cel(0,0,0,2,1,[1,3])),
    frame(250,legacy(0x0004,[[1,[[0,255,0]]]]),cel(0,0,0,2,1,[1,3])),
  ]),duration:[125,250],composite:[[[0,0,R],[1,0,B]],[[0,0,G],[1,0,B]]]},
  {name:'modern-over-legacy',data:file(8,[
    frame(100,modern(4,0,[T,R,G,B]),legacy(0x0004,[[1,[[0,0,255]]]]),layer('Ink'),cel(0,0,0,2,1,[1,2])),
    frame(100,legacy(0x0004,[[1,[[0,0,255]]]]),modern(4,1,[Y]),cel(0,0,0,2,1,[1,2])),
  ]),composite:[[[0,0,R],[1,0,G]],[[0,0,Y],[1,0,G]]]},
  {name:'legacy-six-bit',data:file(8,[frame(100,legacy(0x0011,[[1,[[63,0,63]]]]),layer('Ink'),cel(0,0,0,1,1,[1]))]),composite:[[[0,0,[255,0,255,255]]]]},
  {name:'background-mask',data:file(8,[frame(100,modern(4,0,[R,G,B,Y]),layer('Paper',{flags:11}),layer('Ink'),cel(0,0,0,8,8,Array(64).fill(2)),cel(1,0,0,3,1,[2,1,2]))],{trans:2}),composite:[Array.from({length:64},(_,i)=>[i%8,Math.floor(i/8),i===1?G:B])],layers:[{name:'Paper',visible:true},{name:'Ink',visible:true}],per:[[Array.from({length:64},(_,i)=>[i%8,Math.floor(i/8),B]),[[1,0,G]]]]},
  {name:'layer-hierarchy',data:file(32,[frame(100,layer('Bottom'),layer('Hidden group',{type:1,flags:2}),layer('Nested',{level:1}),layer('Top'),layer('Hidden',{flags:2}),cel(0,0,0,2,1,[...R,...R]),cel(2,0,0,2,1,[...G,...G]),cel(3,-1,0,2,1,[...Y,...B]),cel(4,1,0,1,1,Y))]),composite:[[[0,0,B],[1,0,R]]],layers:[{name:'Bottom',visible:true},{name:'Nested',visible:false},{name:'Top',visible:true},{name:'Hidden',visible:false}],per:[[[[0,0,R],[1,0,R]],[[0,0,G],[1,0,G]],[[0,0,B]],[[1,0,Y]]]]},
  {name:'opacity-and-alpha',data:file(32,[frame(100,layer('Bottom'),layer('Top',{opacity:128}),cel(0,0,0,1,1,R),cel(1,0,0,2,1,[...B,0,255,0,100],{opacity:128}))]),composite:[[[0,0,[191,0,64,255]],[1,0,[0,255,0,25]]]],per:[[[[0,0,R]],[[0,0,[0,0,255,64]],[1,0,[0,255,0,25]]]]]},
  {name:'old-layer-opacity',data:file(32,[frame(100,layer('Old',{opacity:0}),cel(0,0,0,1,1,R))],{flags:0}),composite:[[[0,0,R]]]},
  {name:'gray-alpha',data:file(16,[frame(100,layer('Gray'),cel(0,0,0,3,1,[128,64,200,255,99,0]))]),composite:[[[0,0,[128,128,128,64]],[1,0,[200,200,200,255]]]],per:[[[[0,0,[128,128,128,64]],[1,0,[200,200,200,255]]]]]},
  {name:'cel-z-order',data:file(32,[frame(100,layer('Low'),layer('High'),cel(0,0,0,1,1,R,{z:1}),cel(1,0,0,1,1,B))]),composite:[[[0,0,R]]]},
  {name:'linked-position-opacity',data:file(32,[frame(55,layer('Ink'),cel(0,0,0,1,1,R)),frame(600,linked(0,2,3,0,{opacity:127})),frame(80,linked(0,4,5,1))]),duration:[55,600,80],composite:[[[0,0,R]],[[2,3,[255,0,0,127]]],[[4,5,R]]]},
  {name:'legacy-duration',data:file(32,[frame(0,layer('Old speed'),cel(0,0,0,1,1,R))],{speed:177}),duration:[177],composite:[[[0,0,R]]]},
  {name:'palette-entry-alpha',data:file(8,[frame(100,layer('Ink'),modern(4,0,[T,[0,200,0,90],B,Y]),cel(0,0,0,3,1,[1,2,0]))]),composite:[[[0,0,[0,200,0,90]],[1,0,B]]],per:[[[[0,0,[0,200,0,90]],[1,0,B]]]]}
];
function rgba(points,w=8,h=8){const p=new Uint8ClampedArray(w*h*4);for(const [x,y,c] of points)p.set(c,(y*w+x)*4);return p;}
let pass=0,fail=0;
const check=async(name,fn)=>{try{await fn();console.log('PASS '+name);pass++;}catch(e){console.log('FAIL '+name+': '+e.message.split('\n')[0]);fail++;}};
for(const c of cases){
  if(out){
    writeFileSync(resolve(out,c.name+'.aseprite'),c.data);
    writeFileSync(resolve(out,c.name+'.expected.json'),JSON.stringify({w:8,h:8,frames:c.composite.map(p=>Array.from(rgba(p))),durations:c.duration||c.composite.map(()=>100),tags:c.tags||[],layerInfo:c.layers,nativeLayerNames:({ 'frame-palettes':['Ink'],'legacy-palette-packets':['Old'],'modern-over-legacy':['Ink'],'legacy-six-bit':['Ink'],'background-mask':['Paper','Ink'],'layer-hierarchy':['Bottom','Hidden group','Nested','Top','Hidden'],'opacity-and-alpha':['Bottom','Top'],'old-layer-opacity':['Old'],'gray-alpha':['Gray'],'cel-z-order':['Low','High'],'linked-position-opacity':['Ink'],'legacy-duration':['Old speed'],'palette-entry-alpha':['Ink'] })[c.name],layerFrames:c.per?.map(f=>f.map(p=>Array.from(rgba(p))))},null,2));
  }
  await check(c.name,async()=>{
    const r=await A.read(c.data);
    assert.equal(r.w,8);assert.equal(r.h,8);assert.equal(r.frames.length,c.composite.length);
    c.composite.forEach((p,i)=>assert.deepEqual(r.frames[i],rgba(p),'composite frame '+i));
    assert.deepEqual(r.durations,c.duration||c.composite.map(()=>100));
    if(c.tags)assert.deepEqual(r.tags,c.tags);
    if(c.layers)assert.deepEqual(r.layerInfo,c.layers);
    if(c.per)c.per.forEach((f,i)=>f.forEach((p,k)=>assert.deepEqual(r.layerFrames[i][k],rgba(p),'layer '+k+', frame '+i)));
  });
}
// Separate structural reader checks Forge's writer, without invoking Forge.read.
function scan(b){
  assert.equal(b.readUInt32LE(0),b.length);assert.equal(b.readUInt16LE(4),0xa5e0);
  const result={depth:b.readUInt16LE(12),frames:[]};let p=128;
  for(let i=0;i<b.readUInt16LE(6);i++){
    assert.equal(b.readUInt16LE(p+4),0xf1fa);const end=p+b.readUInt32LE(p),duration=b.readUInt16LE(p+8),chunks=[];
    const n=b.readUInt32LE(p+12)||b.readUInt16LE(p+6);p+=16;
    for(let j=0;j<n;j++){const len=b.readUInt32LE(p);assert.ok(len>=6&&p+len<=end);chunks.push({type:b.readUInt16LE(p+4),data:b.subarray(p+6,p+len)});p+=len;}
    assert.equal(p,end);result.frames.push({duration,chunks});}
  assert.equal(p,b.length);return result;
}
function celPixels(c,depth){
  const data=c.data,type=data.readUInt16LE(7),w=data.readUInt16LE(16),h=data.readUInt16LE(18);
  assert.ok(type===0||type===2);const pixels=type===2?inflateSync(data.subarray(20)):data.subarray(20);
  assert.equal(pixels.length,w*h*depth/8);return pixels;
}
const exportCases=[
  {name:'forge-indexed-layers',composite:[[[0,0,R]],[[2,0,R]]],input:{w:8,h:8,layers:[{name:'Ink',visible:true},{name:'Hidden',visible:false}],frames:[[rgba([[0,0,R]]),rgba([[0,0,B],[1,0,B]])],[rgba([[2,0,R]]),rgba([])]],durations:[123,65535],tags:[{name:'Back bounce',from:0,to:1,dir:3}]},test(s){
    assert.equal(s.depth,8);assert.deepEqual(s.frames.map(f=>f.duration),[123,65535]);
    const first=s.frames[0].chunks;const l=first.filter(c=>c.type===0x2004);assert.equal(l.length,2);assert.deepEqual(l.map(c=>c.data.readUInt16LE(0)),[3,2]);assert.deepEqual(l.map(c=>c.data.subarray(18).toString()),['Ink','Hidden']);
    const p=first.find(c=>c.type===0x2019).data;assert.equal(p.readUInt32LE(0),3);assert.deepEqual([...p.subarray(28,32)],R);assert.deepEqual([...p.subarray(34,38)],B);
    assert.equal(first.find(c=>c.type===0x2018).data[14],3);
    const c=first.filter(c=>c.type===0x2005);assert.equal(c.length,2);assert.equal(celPixels(c[0],8)[0],1);assert.equal(celPixels(c[1],8)[0],2);assert.equal(celPixels(c[1],8)[1],2);
    assert.equal(s.frames[1].chunks.filter(c=>c.type===0x2005).length,1);
  }},
  {name:'forge-partial-alpha',composite:[[[0,0,[255,0,0,64]],[1,0,[0,0,255,192]]]],input:{w:8,h:8,layers:[{name:'Low',visible:true},{name:'High',visible:true}],frames:[[rgba([[0,0,[255,0,0,64]]]),rgba([[1,0,[0,0,255,192]]])]]},test(s){
    assert.equal(s.depth,32);const c=s.frames[0].chunks.filter(c=>c.type===0x2005);assert.equal(c.length,2);assert.deepEqual([...celPixels(c[0],32).subarray(0,4)],[255,0,0,64]);assert.deepEqual([...celPixels(c[1],32).subarray(4,8)],[0,0,255,192]);
  }}
];
for(const c of exportCases) await check(c.name,async()=>{const b=Buffer.from(A.write(c.input));if(out){writeFileSync(resolve(out,c.name+'.aseprite'),b);writeFileSync(resolve(out,c.name+'.expected.json'),JSON.stringify({w:8,h:8,frames:c.composite.map(p=>Array.from(rgba(p))),durations:c.input.durations||[100],tags:c.input.tags,layerInfo:c.input.layers,nativeLayerNames:c.input.layers.map(L=>L.name)},null,2));}c.test(scan(b));});
console.log(`Compatibility cases: ${pass} passed, ${fail} failed (${cases.length} independent inputs, ${exportCases.length} independent export checks).`);
if(fail)process.exitCode=1;
