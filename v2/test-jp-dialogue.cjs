// node v2/test-jp-dialogue.cjs <USA ROM> <Japanese 1.0 ROM>
const fs=require('node:fs'), assert=require('node:assert/strict');
const D=require('./dialogue.js'), J=require('./jp-dialogue.js');
(async()=>{
 const usa=fs.readFileSync(process.argv[2]),target=fs.readFileSync(process.argv[3]);
 const jp=target.subarray(-1048576),g=await D.open(usa);
 const {output,rows,hash}=await J.build(jp,g);
 assert.equal(output.length,2097152);
 assert.equal(hash,'d68e87efff7a563aa55e49e0ff1bff5241eda28f326172800ff32b93f24d4ad2');
 const b=Buffer.from(output);
 assert.equal(b.readUInt16LE(0x7fde),b.reduce((a,x)=>a+x,0)&65535);
 assert.equal(b.readUInt16LE(0x7fdc)^b.readUInt16LE(0x7fde),65535);
 assert.ok(b.subarray(0xe0000,0xe7356).equals(jp.subarray(0xe0000,0xe7356)));
 const keys=new Set();
 for(let i=0;i<10;i++){
   const p=0x657df+i*32;
   for(const c of b.subarray(p,p+24))keys.add(c);
 }
 for(let c=0;c<196;c++)assert(keys.has(c));
 for(let c=208;c<234;c++)assert(keys.has(c));
 assert(b.subarray(0x70000,0x74244).equals(jp.subarray(0x70000,0x74244)));
 const native=await J.build(jp,null,null,true,true);
 assert.equal(native.hash,'930ab3de7f30604cd8aa2de6f8d15bb3208c7b37761476737efa5b72513c966d');
 assert.equal(native.rows.length,0);
 const image=Buffer.from(native.output);
 // Decode both 8-row tiles as the game does. Bytes 16..21 are extra
 // columns, so writing row data there corrupts the top of the glyph.
 const shapes=new Set();
 for(let i=0;i<26;i++){
   const base=0x101000+64*i;
   const glyph=b.subarray(base,base+64);
   assert.deepEqual(glyph,image.subarray(base,base+64));
   const ink=[];
   for(const tile of [0,22]){
     assert.ok(glyph.subarray(tile+16,tile+22).every(x=>x===0));
     for(let y=0;y<8;y++){
       const at=tile+2*y;
       assert.equal(glyph[at]&glyph[at+1],0);
       ink.push(glyph[at+1]>>1);
     }
   }
   assert.ok(ink[12]);
   assert.equal(!!ink[15],'gjpqy'.includes(String.fromCharCode(97+i)));
   if(i===0)assert.deepEqual(ink.slice(6,13),[14,1,15,17,17,19,13]);
   shapes.add(ink.join(','));
 }
 assert.equal(shapes.size,26);
 assert.equal(image.readUInt16LE(0x7fde),image.reduce((a,x)=>a+x,0)&65535);
 assert(image.subarray(0xe0000,0xe7356).equals(jp.subarray(0xe0000,0xe7356)));
 // Independently walk both original and relocated streams. An FB kanji
 // argument is not a terminator. Only line controls and two labels may change.
 function parse(offset,length){
   let col=0,names=0,p=offset;
   const body=[];
   while(p<image.length){
     const c=image[p++];
     if(c===251)return {body,names,end:p};
     if(c>=246&&c<=250){if(c!==250)col=0;continue;}
     body.push(c);
     if(c===254){
       const op=image[p++];body.push(op);
       if([107,108,109,110,119,120,121,122].includes(op))body.push(image[p++]);
       if(op===106){names++;col+=length;}
     }else if(c===252)body.push(image[p++]);
     else {if(c===253)body.push(image[p++]);col++;}
     if(offset>=0x108000)assert(col<=14,'overflow at '+offset.toString(16));
   }
   assert.fail('unterminated Japanese message');
 }
 let original=0xe0000,affected=0,references=0;
 for(let id=0;id<395;id++){
   const src=parse(original,4);
   if(src.names)affected++;
   references+=src.names;
   for(let n=4;n<=12;n++){
     const t=0x103000+2048*(n-4)+2*id;
     const addr=image.readUInt16LE(t+1024)*32768+(image.readUInt16LE(t)&32767);
     if(n===4||!src.names)assert.equal(addr,original);
     const dst=parse(addr,n);
     assert.equal(dst.names,src.names);
     assert.equal(addr>>15,(dst.end-1)>>15);
     if(n>4&&[386,387].includes(id)){
       assert.deepEqual(dst.body,[...src.body.slice(0,8),253,86,...src.body.slice(17)]);
     }else assert.deepEqual(dst.body,src.body);
   }
   original=src.end;
 }
 assert.deepEqual([original,affected,references],[0xe7356,62,69]);
 const jpHeader=Buffer.alloc(512,42);
 const headered=await J.build(Buffer.concat([jpHeader,jp]),null,null,true,true);
 assert(Buffer.from(headered.output).equals(Buffer.concat([jpHeader,image])));
 assert(Buffer.from((await J.build(jp,null,null,false,true)).output).equals(jp));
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
