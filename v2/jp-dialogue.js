// ALTTP USA to Japanese v1.0. Offsets exclude copier headers.
const JPDialogue=(()=>{
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const jpHash='794e040b02c7591b59ad8843b51e7c619b88f87cddc6083a8e7a4027b96a2271';
const index=id=>id<11?id:id<13?id+384:id-2;
// Lowercase outlines use separate storage in the expanded ROM.
const lower=[
 [14,1,15,17,17,19,13],[16,16,16,22,25,17,17,17,25,22],
 [14,17,16,16,16,17,14],[1,1,1,13,19,17,17,17,19,13],
 [14,17,17,31,16,17,14],[6,9,8,30,8,8,8,8,8,8],
 [13,19,17,17,17,19,13,1,17,14],[16,16,16,22,25,17,17,17,17,17],
 [4,0,0,12,4,4,4,4,4,14],[2,0,0,6,2,2,2,2,2,2,2,18,12],
 [16,16,16,17,18,20,24,20,18,17],[12,4,4,4,4,4,4,4,4,14],
 [26,21,21,21,21,21,21],[22,25,17,17,17,17,17],
 [14,17,17,17,17,17,14],[22,25,17,17,17,25,22,16,16,16],
 [13,19,17,17,17,19,13,1,1,1],[22,25,16,16,16,16,16],
 [15,16,16,14,1,1,30],[8,8,8,30,8,8,8,8,9,6],
 [17,17,17,17,17,19,13],[17,17,17,17,17,10,4],
 [17,17,17,21,21,21,10],[17,17,10,4,10,17,17],
 [17,17,17,17,17,19,13,1,17,14],[31,1,2,4,8,16,31]
];
// Expanded LoROM bank $20. Keep the original 512 compressed font records intact.
function naming(b){
 const put=(p,...bytes)=>b.set(bytes,p),w=(p,x)=>put(p,x,x>>8);
 // Glyphs are two 22-byte tile records, addressed with a 64-byte stride.
 lower.forEach((letter,i)=>{
   const bits=new Uint8Array(16);
   bits.set(letter,'bdfhijklt'.includes(String.fromCharCode(97+i))?3:6);
   const p=0x101000+64*i;
   b.fill(0,p,p+64);
   for(let y=0;y<16;y++){
     const line=bits[y],edge=((line<<1)|(line>>1)|(bits[y-1]||0)|bits[y+1])&~line;
     // The renderer reads eight row pairs per tile and six extra column bytes.
     put(p+22*(y>>3)+2*(y&7),edge<<1,line<<1);
   }
 });
 // The bulk font builder calls from $0EF583. During dialogue only
 // expanded name bytes tagged 02 use this font, preserving ordinary symbols.
 put(0x77511,0x22,0,0x89,0x20,0xb0,0x5a,0xea,0xea,0xea,0xea);
 put(0x100900,
   0xbf,0,0x12,0x7f,0xeb,0x85,0x0e,
   0xc9,0xd0,2,0x90,5,0xc9,0xea,2,0x90,0x13,
   0xa3,4,0xc9,0x85,0xf5,0xd0,0x24,0xa5,0x0e,
   0xc9,0xd0,0,0x90,0x1d,0xc9,0xea,0,0xb0,0x18,
   0xa5,0x0e,0x29,0x3f,0,0x0a,0x0a,0x0a,0x0a,0x0a,0x0a,
   0x18,0x69,0,0x8c,0x85,4,0xa9,0x20,0,0x85,6,0x38,0x6b,
   0xa5,0x0e,0x29,0xff,1,0x85,0x0e,0x18,0x6b);
 // Reorder the original kana in reading groups. All 160 remain selectable.
 // Restore the extra font tiles after the file menu graphics transfer.
 put(0x6592,0x5c,0x50,0x89,0x20);
 put(0x100950,0xa9,0,0x7d,0x8d,0x16,0x21,0xa2,0,0,0xbf,0,0x3a,0x7e,0x8d,0x18,0x21,0xe8,0xe8,0xe0,0,4,0x90,0xf2,0xa9,0x50,0x7f,0x8d,0x16,0x21,0xa2,0,0,0xbf,0,0x62,0x7e,0x8d,0x18,0x21,0xe8,0xe8,0xe0,16,0,0x90,0xf2,0xe2,0x30,0xab,0x6b);
 const kana=[];
 for(let start of [0,13])for(let x of [start,start+7])
   for(let y=0;y<10;y++)for(let i=0;i<5;i++){
     const c=b[0x657df+32*y+x+i];
     if(c<160)kana.push(c);
   }
 check(new Set(kana).size===160,'Invalid kana map');
 const stripes=[];
 function stripe(a,words){
   const n=2*words.length-1;
   stripes.push(a>>8,a&255,n>>8,n&255);
   for(const v of words)stripes.push(v&255,v>>8);
 }
 for(let y=0;y<10;y++){
   const cells=[...Array(8)].map((_,x)=>{
     const i=4*y+x%4;
     if(i<26)return (x<4?170:208)+i;
     if(y===6)return x<4?[201,206][x-2]:[198,199][x-6];
     if(y===7)return 160+x;
     if(y===8)return [168,169,200,204,202,203,205,205][x];
     return [202,203,205,205,204,204,204,204][x];
   });
   cells.push(...kana.slice(8*y,8*y+8),...kana.slice(80+8*y,88+8*y));
   put(0x657df+32*y,...cells);
   for(let h=0;h<2;h++){
     const tiles=cells.map((c,x)=>{
       if(c===204)return 0x188;
       if(c===205)return (x===2||x===6?0x1d4e:0x1d4d)+16*h;
       return 0x1c00+2*(c&240)+(c&15)+16*h;
     });
     for(const [i,n,a] of [[0,5,0x64f7],[5,16,0x60e1],[21,3,0x64e1]]){
       const words=[];
       for(let j=i;j<i+n;j++){
         if(j>i)words.push(cells[j-1]===205&&cells[j]===205?0x1d67+h*16:0x188);
         words.push(tiles[j]);
       }
       stripe(a+32*(y*2+h),words);
     }
   }
 }
 stripes.push(255);
 check(stripes.length<=0x66cee-0x664d1,'Keyboard graphics overflow');
 b.set(stripes,0x664d1);
 w(0x65784,0x13c);
 for(let i=0;i<24;i++)w(0x6591f+2*i,(0x13c+i*16)&511);
 w(0x65963,24);w(0x65969,23);
 // Names occupy $4D0..$4E7 within each checksummed save. Mirror the
 // first four slots to the vanilla field for copy screens and scripts.
 put(0x657be,0x22,0x88,0x89,0x20);
 put(0x100988,0x9f,0xd9,3,0x70,0xda,0xa0,12,0,0x9f,0xd0,4,0x70,
     0xe8,0xe8,0x88,0xd0,0xf7,0xfa,0x6b);
 put(0x65b11,0x22,0xa0,0x89,0x20);
 put(0x1009a0,0x9f,0xd0,4,0x70,0xc0,8,0,0xb0,4,0x9f,0xd9,3,0x70,0x6b);
 for(const p of [0x65b26,0x65caa,0x6552d])w(p,0x4d0);
 put(0x65b31,22);
 put(0x65528,12);put(0x65542,0xea,0xea);
 // Wrap in either direction, including the edit arrows.
 put(0x65aeb,0x22,0xc0,0x89,0x20,0xea);
 put(0x1009c0,0xad,0x12,0x0b,0x10,2,0xa9,11,0xc9,12,0x90,2,0xa9,0,0x6b);
 put(0x65a7a,0,0x8a,0x20);
 for(let i=0;i<12;i++)put(0x100a00+i,40+i*16);
 put(0x65c90,0x22,0x10,0x8a,0x20);
 put(0x100a10,0x98,0x18,0x69,0x65,0x60,0xeb,0x6b);
 // Widen the name box and clear its old title.
 put(0x6643a,0x23);
 for(const p of [0x66448,0x6645c,0x66462,0x66468,0x6646e]){b[p]-=16;b[p+2]=48;}
 put(0x664a4,0x44);put(0x664b8,0x64);
 for(let i=0;i<3;i++){
   w(0x6550c+2*i,6+i*100);
   // Leave a gap after the file sprite for twelve letters.
   for(const p of [0x65ed5,0x65f07,0x65f09])w(p+100*i,0x188);
 }
 w(0x65560,0x5ea);
 for(let i=0;i<8;i++)for(let p of [0x664a7,0x664bb])w(p+2*i,0x87f);
 // Copy boxes only have seven free tiles after each slot number.
 // Draw two rows of six. Keep the vanilla cursor and transfer routines.
 for(const [count,field,step] of [[0x65058,0x6505d,0x65072],[0x651bb,0x651c5,0x651da]]){
   put(count,6);w(field,0x4d0);put(step,0xea,0xea);
 }
 // Leave room below the third source name as well.
 for(const p of [0x66278,0x6627e])put(p+3,24);
 for(const p of [0x66284,0x6628a,0x66290])put(p+1,b[p+1]+64);
 // Extend the destination box one tile below the second line.
 for(const p of [0x65007,0x6500d,0x66385,0x6638b])put(p+3,14);
 for(const p of [0x65013,0x65019,0x6501f,0x66391])put(p,0x12,b[p+1]-0xe0);
 put(0x64f91,0x22,0,0xa0,0x20);
 const extra=[],emit=(...bytes)=>extra.push(...bytes);
 // At the copy screen's upload request, X is the end of the stripe buffer.
 emit(0xc2,0x30,0xae,0,0x10);
 for(const [size,column,slots,selection,stage] of [[192,7,3,0xcc,2],[124,22,2,0xca,3]]){
   emit(0xe0,size,0,0xf0,3,0x82,0,0);
   const skip=extra.length;
   // On selection the game emits a shorter list terminated early.
   emit(0xa5,0x11,0x29,255,0,0xc9,stage,0,0xf0,3,0xa2,stage===2?106:92,0);
   for(let i=0;i<slots;i++){
     const addr=0x6160+column+128*i;
     // Store the two stripe headers in VRAM byte order.
     for(let h=0;h<2;h++){
       const a=addr+32*h;
       emit(0xa9,a>>8,a&255,0x9d,2+h*16,16,0xa9,0,11,0x9d,4+h*16,16);
     }
     if(stage===2)emit(0xa0,2*i,0);
     else {
       // Destination order skips the source. $CA is reused at confirmation.
       emit(0xa0,2*i,0,0x98,0xc5,0xcc,0x90,2,0xc8,0xc8);
     }
     // On confirmation remove the unselected lower lines too.
     emit(0xa5,0x11,0x29,255,0,0xc9,stage,0,0xf0,6,0x98,0xc5,selection,0xd0,0,0xea);
     const clear=extra.length-2;
     emit(0xb9,0xbf,0,0x29,1,0,0xf0,0);
     const empty=extra.length-1;
     emit(0xda,0xbb,0xbf,0x8c,0x84,0);
     // Slot bases are in bank 00. Read SRAM with long indexed loads.
     emit(0xaa,0x7a);
     for(let j=0;j<6;j++){
       emit(0xbf,0xdc+2*j,4,0x70,0x09,0,0x1c,0x99,6+2*j,16,
            0x18,0x69,16,0,0x99,22+2*j,16);
     }
     emit(0xbb,0x80,39);
     for(const p of [clear,empty])extra[p]=extra.length-p-1;
     emit(0xa9,0x88,1);
     for(let j=0;j<6;j++)emit(0x9d,6+2*j,16,0x9d,22+2*j,16);
     emit(0x8a,0x18,0x69,32,0,0xaa);
   }
   extra[skip-2]=(extra.length-skip)&255;extra[skip-1]=(extra.length-skip)>>8;
 }
 emit(0x8e,0,16,0xa9,255,0,0x9d,2,16,0xe2,0x30,0xa9,1,0x85,0x14,0x6b);
 put(0x102000,...extra);
 // Expand up to twelve tiles, trimming only trailing blanks.
 const code=[0xae,0xd9,0x1c,0x86,8,0xaf,0xfe,0x1f,0x70,0xaa,0xbf,0x8a,0x84,0,0xaa];
 for(let i=0;i<12;i++){
   code.push(0xbf,0xd0+2*i,4,0x70,0x48,0x29,15,0,0x85,10,0x68,0x4a,
     0x29,0xf0,0,0x05,10,0xeb,0xc9,0,0xcc,0xd0,5,0xa9,0,0xff,0x80,10,
     0xc9,0,0xd0,0x90,3,0x09,2,0,0xea,0xea,
     0xda,0xa6,8,0x9f,0,0x12,0x7f,0xe8,0xe8,0x86,8,
     0xc9,0,0xff,0xf0,3,0x8e,0xd9,0x1c,0xfa);
 }
 code.push(0xee,0xdd,0x1c,0x6b);
 put(0x76fe9,0xc2,0x30,0x22,0,0x8b,0x20,0x60);
 put(0x100b00,...code);

}
// Cursor positions in JP are fixed. Keep one row per answer.
const short={
  3:'[Speed 0]SAVE AND GO ON[Row2]SAVE AND QUIT[Row3]GO ON NO SAVE',
  388:"[Position 0][Speed 0]> YOUR HOUSE[Row2] SANCTUARY[Choice2]",
  389:"[Position 0][Speed 0]> YOUR HOUSE[Row2] SANCTUARY[Row3] MOUNTAIN CAVE[Choice3]",
  390:'[Speed 0]> CONTINUE[Row2] SAVE AND QUIT[Choice2]'
};
const options={
 139:['YES','NO'],137:['THROW A FEW','NO THANKS'],141:["IT ISN'T","IT IS"],149:['MORE BOMBS','MORE ARROWS'],
 200:['BOTTLE IT','SET IT FREE'],201:['BOTTLE IT','SET IT FREE'],209:["I'LL BUY IT",'NO THANKS'],
 216:['TEMPER IT','JUST VISIT'],217:['YES - 10 R','WAIT'],218:['YES','NEVER MIND'],
 243:['TELL ME','NO THANKS'],254:['PAY RUPEES','NO THANKS'],265:['KEEP QUIET','TELL ALL'],
 283:['ASK HIM','TRY MYSELF'],286:['GIVE 10 R','NEVER'],322:['FLIPPERS','JUST VISIT'],
 323:['PAY 500 R','QUIT'],330:['THROW ITEM','NO THANKS'],352:['PLAY HERE','LATER'],
 382:['OPEN CHEST','ESCAPE'],385:['OPEN CHEST','ESCAPE'],391:['DIG','NO THANKS']
};
const special={' ':255,'.':205,',':200,"'":216,'!':199,'?':198,'-':201,'…':204,'↑':224,'↓':225,'→':226,'←':227,'>':228,
 '[Ankh]':221,'[Waves]':223,'[Snake]':222,'[LinkL]':210,'[LinkR]':211,
 '[1HeartL]':229,'[1HeartR]':231,'[2HeartL]':230,'[3HeartL]':232,'[3HeartR]':233,'[4HeartL]':234,'[4HeartR]':235};
const command={Picture:103,Choice:104,Item:105,Name:106,Window:107,Number:108,Position:109,ScrollSpeed:110,
 Selection:104,Choice3:113,Choice2:114,Color:119,Wait:120,Sound:121};
function atom(t){
 if(t in special)return [special[t]];
 if(/^[A-Z]$/.test(t))return [170+t.charCodeAt(0)-65];
 if(/^[0-9]$/.test(t))return [160+Number(t)];
 const [key,n]=t.slice(1,-1).split(' ');
 if(key==='Speed')return [252,+n];
 check(Object.hasOwn(command,key),'Unsupported symbol '+t);
 return n===undefined?[254,command[key]]:[254,command[key],+n];
}
const width=t=>t==='[Name]'?12:t.startsWith('[Number')||t in special||t.length===1?1:0;
const tokens=s=>s.match(/\[[^\]]+\]|./gu)||[];
const measure=a=>a.reduce((n,t)=>n+width(t),0);
function convert({id,tagged},original=tagged){
 const native=id<=12&&id!==5||id>=388&&id<=390;
 let text=short[id]??tagged;
 const notes=[];
 if(short[id]){
   check(original===tagged,'Edited fixed menu needs manual layout');
   notes.push('Fixed menu layout');
 }
 if(id===11||id===12)notes.push('USA-only cursor stored in spare slot');
 let labels;
 if(!native&&/\[(Choice|Selection)\]$/.test(text)){
   const pos=text.lastIndexOf('>');
   check(pos>=0,'Missing choice cursor');
   const answers=text.slice(pos+1).replace(/\[(Choice|Selection)\]$/,'').split(/\[(?:Scroll|Row3)\]/).map(x=>x.trim());
   const changed=original.slice(original.lastIndexOf('>'))!==text.slice(pos);
   labels=changed?answers:options[id]||answers;
   if(!changed&&options[id])notes.push('Short choice labels');
   check(labels.length===2,'Expected two answers');
   text=text.slice(0,pos);
 }
 // Match the JP scene callbacks and placement flags that differ by region.
 if([48,49,50,51,52,55,56,57,116,124,260,261,262].includes(id)){
   text='[Position 1]'+text;notes.push('JP window position');
 }
 if(id===112){const i=text.lastIndexOf('[Name]');check(i>=0,'Missing name cue');
   text=text.slice(0,i)+'[Picture]'+text.slice(i);notes.push('JP scene cue');}
 if(id===57){text+='[Sound 45]';notes.push('JP sound cue');}
 if(id===274){const i=text.lastIndexOf('[Picture]');text=text.slice(0,i+9)+'[Wait 9]'+text.slice(i+9);}
 if(id===275||id===276)text=text.replace('[Wait 5]','');
 // Convert button glyphs to readable letters. JP has no USA parentheses.
 text=text.replace(/\[([ABXY])\]/g,'$1').replace(/[()]/g,' ').replace(/"/g,"'").replace(/&/g,'AND')
          .replace(/[^\[\]]+|\[[^\]]+\]/g,s=>s.startsWith('[')?s:s.toUpperCase());
 const rows=[],out=[];
 let row=[],col=0,page=0;
 const timed=id>=274&&id<=277;
 function end(){
   rows.push(row.join(''));check(col<=14,'Line exceeds 14 cells');
   for(const t of row)out.push(...atom(t));
   row=[];col=0;page++;
 }
 function br(){
   end();
   if(!timed&&page===3){out.push(250);page=0;}
   out.push(rows.length===1?248:rows.length===2?249:246);
 }
 function add(a){row.push(...a);col+=measure(a)}
 if(native){
   for(const t of tokens(text)){
     if(/^\[Row[123]\]$/.test(t)){if(row.length)end();out.push(246+Number(t[4]));}
     else add([t]);
   }
 }else{
   const clean=text.replace(/\[(?:Row[123]|Scroll|Key)\]/g,' ').replace(/\[([a-zA-Z]+) (\d+)\]/g,'[$1_$2]');
   for(const word of clean.trim().split(/ +/).filter(Boolean)){
     const a=tokens(word.replaceAll('_',' ')),size=measure(a);
     if(col&&size&&col+1+size>14)br();
     if(col&&size)add([' ']);
     for(const t of a){
       if(col+width(t)>14)br();
       add([t]);
     }
   }
   if(labels){
     // Finish the question with room for both answers before the next pause.
     page=0;
     br();
     for(let i=0;i<2;i++){
       if(i)br();
       add(tokens((i?'   ':'  >')+labels[i].replace(/\[[^\]]+\]|[^\[]+/g,s=>s.startsWith('[')?s:s.toUpperCase())));
     }
     add(['[Choice]']);
   }
 }
 end();out.push(251);
 check(out.length<2000,'Record exceeds expanded message limit');
 return {id,slot:index(id),rows,notes,bytes:Uint8Array.from(out)};
}

// Decode the original script one command at a time. A kanji index can
// itself be FB, so splitting the stream on terminators would lose slots.
function japaneseRecords(b){
 const records=[];
 let current=[];
 for(let p=0xe0000;p<0xe7356;){
   const c=b[p++];
   if(c===251){records.push(current);current=[];continue;}
   const n=c===253||c===252?1:c===254?1+Number([107,108,109,110,119,120,121,122].includes(b[p])):0;
   current.push([c,...b.slice(p,p+n)]);p+=n;
 }
 check(records.length===395&&!current.length,'Japanese script boundary mismatch');
 return records;
}
const isName=t=>t[0]===254&&t[1]===106;
function wrapJapanese(tokens,slot,length){
 // The two spawn menus must keep their cursor rows. Retain the house
 // kanji after the name in place of the longer "start from home" suffix.
 if(slot===386||slot===387){
   const cut=tokens.findIndex(isName)+1;
   tokens=[...tokens.slice(0,cut),tokens[cut+1],...tokens.slice(tokens.findIndex(t=>t[0]===248))];
 }
 const bytes=[];
 let col=0,row=1,lines=1,waiting=false;
 function newline(){
   if(lines===3&&!waiting){bytes.push(250);lines=0;}
   bytes.push(row===1?248:row===2?249:246);
   row=Math.min(3,row+1);col=0;lines++;waiting=false;
 }
 for(const t of tokens){
   const c=t[0];
   if(c===247){bytes.push(c);row=lines=1;col=0;waiting=false;continue;}
   if(c===246||c===248||c===249){newline();continue;}
   if(c===250){bytes.push(c);waiting=true;lines=0;continue;}
   const width=isName(t)?length:c===254||c===252?0:1;
   if(col+width>14)newline();
   bytes.push(...t);col+=width;
 }
 return [...bytes,251];
}
function japaneseLayouts(b){
 const records=japaneseRecords(b);
 let p=0x108000,original=0xe0000,count=0,refs=0;
 records.forEach((tokens,slot)=>{
   const names=tokens.filter(isName).length;
   if(names){count++;refs+=names;}
   for(let n=4;n<=12;n++){
     const table=0x103000+(n-4)*2048+slot*2;
     let target=original;
     if(names&&n>4){
       const bytes=wrapJapanese(tokens,slot,n);
       if((p&32767)+bytes.length+1>32768)p=(p+32767)&~32767;
       check(p+bytes.length<b.length,'Japanese layouts exceed expansion');
       b.set(bytes,p);target=p;p+=bytes.length;
     }
     b[table]=target&255;b[table+1]=128|((target>>8)&127);
     b[table+1024]=target>>15;b[table+1025]=0;
   }
   original+=tokens.reduce((n,t)=>n+t.length,1);
 });
 check(count===62&&refs===69,'Japanese name reference mismatch');
 // Find last nonblank tile in positions 5..12. Y indexes the layout
 // table, with zero selecting the original script for short names.
 b.fill(0xea,0x76e86,0x76e98);b.set([0x22,0,0x88,0x20],0x76e86);
 b.set([0xc2,0x30,0xaf,0xfe,0x1f,0x70,0xaa,0xbf,0x8a,0x84,0,0xaa,0xa0,0,0x40,
   0xbf,0xe6,4,0x70,0xc9,0x8c,1,0xd0,10,0xca,0xca,0x98,0x38,0xe9,0,8,0xa8,0xd0,0xed,
   0x84,4,0xad,0xf0,0x1c,0x0a,0x18,0x65,4,0xaa,0xbf,0,0xb0,0x20,0x85,4,
   0xbf,0,0xb4,0x20,0x85,6,0x6b],0x100800);
}

async function build(input,source,project,english=true,japanese=false){
 const file=new Uint8Array(input),header=file.length-1048576;
 check(header===0||header===512,'Invalid target size');
 const base=file.subarray(header);
 check(await digest(base)===jpHash,'Select an unmodified Japanese 1.0 ROM as target.');
 const edits=!japanese&&project?source.restore(project):new Map();
 const rows=japanese?[]:source.rows.map(r=>{
   try{return convert({...r,tagged:edits.get(r.id)??r.tagged},r.tagged)}
   catch(e){throw Error('USA #'+r.id+' · '+e.message)}
 });
 if(!japanese)check(rows.length===397&&new Set(rows.map(r=>r.slot)).size===397,'Invalid mapping');
 if(japanese&&!english)return {output:file,rows,header,hash:jpHash,modified:0};
 const rom=new Uint8Array(2097152).fill(255);
 rom.set(base);if(english)naming(rom);
 if(japanese)japaneseLayouts(rom);
 rom[0x7fd7]=11;
 // Replace only the JP reader's pointer setup. Leave its text decoder and
 // original startup table intact. JSL $208800, with return at $0EEE98.
 if(!japanese){const hook=0x76e86;
 rom.fill(0xea,hook,hook+18);
 rom.set([0x22,0,0x88,0x20],hook);
 // REP #$30 / LDA $1CF0 / ASL / TAX / LDA.l addr,X / STA $04 /
 // LDA.l bank,X / STA $06 / RTL
 rom.set([0xc2,0x30,0xad,0xf0,0x1c,0x0a,0xaa,0xbf,0,0x80,0x20,0x85,4,
          0xbf,0,0x84,0x20,0x85,6,0x6b],0x100800);
 let p=0x108000;
 for(const r of rows){
   if((p&32767)+r.bytes.length+1>32768)p=(p+32767)&~32767;
   const addr=0x100000+2*r.slot;
   rom[addr]=p&255;rom[addr+1]=128|((p>>8)&127);
   rom[addr+1024]=p>>15;rom[addr+1025]=0;
   rom.set(r.bytes,p);r.offset=p;p+=r.bytes.length;
 }
 }
 const sum=rom.reduce((a,b)=>a+b,0)&65535;
 rom.set([255-(sum&255),255-(sum>>8),sum&255,sum>>8],0x7fdc);
 const output=new Uint8Array(header+rom.length);
 output.set(file.subarray(0,header));output.set(rom,header);
 return {output,rows,header,hash:await digest(rom),modified:edits.size};
}
return {build,convert,index};
})();
if(typeof module!=='undefined')module.exports=JPDialogue;
