// node test-sm-bosses.mjs path/to/super-metroid.sfc   (needs your own ROM; skipped without one)
import fs from 'node:fs';import {createRequire} from 'node:module';const require=createRequire(import.meta.url);
const rom=process.argv[2];if(!rom){console.log('Skipped: pass a Super Metroid ROM path.');process.exit(0)}
const B=require('./sm-boss-art.js'),S=require('./emu/core.js');let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};
const r=await B.capture(new Uint8Array(fs.readFileSync(rom)),null,S,new Uint8Array(fs.readFileSync(new URL('./emu/snes9x.wasm',import.meta.url))));
for(const b of B.LIST){const p=r[b.k];ok(p,b.name+' pulled');ok(p.width>=24&&p.height>=24&&p.width<=320&&p.height<=320,b.name+' size '+p.width+'x'+p.height);let px=0;for(let i=3;i<p.data.length;i+=4)if(p.data[i])px++;ok(px>300,b.name+' has pixels')}
let bad=false;try{await B.capture(new Uint8Array(0x300000),null,S,null)}catch(e){bad=true}ok(bad,'not Super Metroid refused');
console.log('Passed '+n+' boss art checks.');
