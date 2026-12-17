// node v2/test-jp-dialogue.cjs <USA ROM> <Japanese 1.0 ROM>
const fs=require('node:fs'), assert=require('node:assert/strict');
const D=require('./dialogue.js'), J=require('./jp-dialogue.js');
(async()=>{
 const usa=fs.readFileSync(process.argv[2]),target=fs.readFileSync(process.argv[3]);
 const jp=target.subarray(-1048576),g=await D.open(usa);
 const {output,rows,hash}=await J.build(jp,g);
 assert.equal(output.length,2097152);
 assert.equal(hash,'de8b7217641c12c5c5f8a09f8c95bae6d5a03c5bc926b503bb72ee492a6bd3bd');
 const b=Buffer.from(output);
 assert.equal(b.readUInt16LE(0x7fde),b.reduce((a,x)=>a+x,0)&65535);
 assert.equal(b.readUInt16LE(0x7fdc)^b.readUInt16LE(0x7fde),65535);
 assert.ok(b.subarray(0xe0000,0xe7356).equals(jp.subarray(0xe0000,0xe7356)));
 // Verify both keyboard halves and the shared font's packed record boundaries.
 const codes=new Set();
 for(let i=0;i<26;i++){
   const p=0x657df+32*(i>>2)+i%4;
   assert.equal(b[p],170+i);
   assert.equal(b[p+4],i===12?106:i===7?107:80+i);
   codes.add(b[p]);codes.add(b[p+4]);
 }
 assert.equal(codes.size,52);
 assert(!codes.has(0x5c)); // File-copy label
 const pop=v=>v.toString(2).replaceAll('0','').length;
 let pos=0x70000;
 for(let i=0;i<512;i++){
   const m=0x73844+i*5;
   const size=buf=>buf.subarray(m,m+5).reduce((n,x)=>n+pop(x),0);
   assert.equal(size(b),size(jp));
   const end=pos+size(b);
   if(i>=160||!codes.has(i)){
     assert(b.subarray(pos,end).equals(jp.subarray(pos,end)));
     assert(b.subarray(m,m+5).equals(jp.subarray(m,m+5)));
   }
   pos=end;
 }
 assert.equal(pos,0x73844);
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
 assert.ok(jp.subarray(0x70000,0x74244).equals(edited.output.subarray(0x70000,0x74244)));
 await assert.rejects(J.build(usa,g));
 await assert.rejects(J.build(jp,g,{messages:[]}));
 await assert.rejects(J.build(output,g));
 const bad=Buffer.from(jp);bad[123]^=1;await assert.rejects(J.build(bad,g));
 console.log('PASS',rows.length,'records, headers, checksums, edits, validation and naming switch');
})();
