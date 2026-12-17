// node v2/test-jp-dialogue.cjs <USA ROM> <Japanese 1.0 ROM>
const fs=require('node:fs'), assert=require('node:assert/strict');
const D=require('./dialogue.js'), J=require('./jp-dialogue.js');
(async()=>{
 const usa=fs.readFileSync(process.argv[2]),target=fs.readFileSync(process.argv[3]);
 const jp=target.subarray(-1048576),g=await D.open(usa);
 const {output,rows,hash}=await J.build(jp,g);
 assert.equal(output.length,2097152);
 assert.equal(hash,'c5eb91c782d3b76bf29f1e1a2e087d325313f5137a6e4e5fff8736a2e3ea5562');
 const b=Buffer.from(output);
 assert.equal(b.readUInt16LE(0x7fde),b.reduce((a,x)=>a+x,0)&65535);
 assert.equal(b.readUInt16LE(0x7fdc)^b.readUInt16LE(0x7fde),65535);
 assert.ok(b.subarray(0xe0000,0xe7356).equals(jp.subarray(0xe0000,0xe7356)));
 assert.equal(new Set(rows.map(r=>r.slot)).size,397);
 assert.deepEqual([0,10,11,12,13,31,81,396].map(i=>rows[i].slot),[0,10,395,396,11,29,79,394]);
 for(const r of rows){
   const t=0x100000+r.slot*2;
   const p=b.readUInt16LE(t+1024)*32768+(b.readUInt16LE(t)&32767);
   assert.equal(p,r.offset);
   assert.equal(b.indexOf(251,p),p+r.bytes.length-1);
   assert.ok(b.subarray(p,p+r.bytes.length).equals(r.bytes));
   assert.ok((p&32767)+r.bytes.length<32768);
 }
 const header=Buffer.alloc(512,0x42);
 const withHeader=await J.build(Buffer.concat([header,jp]),g,g.build().project);
 assert.ok(Buffer.from(withHeader.output).equals(Buffer.concat([header,b])));
 const custom=g.build(new Map([[13,g.rows[13].tagged.replace('house','home')]])).project;
 const edited=await J.build(jp,g,custom,false);
 assert.ok(edited.rows[13].rows.join(' ').includes('HOME.'));
 assert.ok(jp.subarray(0x65000,0x67000).equals(edited.output.subarray(0x65000,0x67000)));
 await assert.rejects(J.build(usa,g));
 await assert.rejects(J.build(jp,g,{messages:[]}));
 await assert.rejects(J.build(output,g));
 const bad=Buffer.from(jp);bad[123]^=1;await assert.rejects(J.build(bad,g));
 console.log('PASS',rows.length,'records, headers, checksums, edits, validation and naming switch');
})();
