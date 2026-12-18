// Aseprite file round trip: what Rando Forge writes, it reads back pixel for pixel, with durations and tags.
import {createRequire} from 'node:module';const require=createRequire(import.meta.url);const A=require('./ase-file.js');
let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};
const w=16,h=16,frames=[0,1,2].map(f=>{const r=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++)if((i+f)%3===0)r.set([f*80,255-f*60,i&255,255],i*4);return r});
const b=A.write({w,h,frames,durations:[100,200,300],tags:[{name:'Animation',from:0,to:2,dir:2}]});
ok(b[4]===0xE0&&b[5]===0xA5,'magic');ok(new DataView(b.buffer).getUint32(0,true)===b.length,'file size field');
const r=await A.read(b);ok(r.w===16&&r.h===16&&r.frames.length===3,'size and frames');ok(r.durations.join()==='100,200,300','durations');ok(r.tags[0].dir===2&&r.tags[0].to===2&&r.tags[0].name==='Animation','tag');
r.frames.forEach((f,i)=>ok(f.every((v,k)=>v===frames[i][k]),'frame '+(i+1)+' pixels'));
{const few=[0,1].map(f=>{const r=new Uint8ClampedArray(64*4);for(let i=0;i<64;i++)if(i%2===f)r.set([i%4*60,40,200,255],i*4);return r});const fb=A.write({w:8,h:8,frames:few});ok(new DataView(fb.buffer).getUint16(12,true)===8,'few colours: indexed');const fr=await A.read(fb);fr.frames.forEach((f,i)=>ok(f.every((v,k)=>v===few[i][k]),'indexed frame '+(i+1)))}
ok(new DataView(b.buffer).getUint16(12,true)===32,'many colours: RGBA');
let bad=false;try{await A.read(new Uint8Array(200))}catch(e){bad=true}ok(bad,'not an Aseprite file refused');
console.log('Passed '+n+' Aseprite file checks.');
