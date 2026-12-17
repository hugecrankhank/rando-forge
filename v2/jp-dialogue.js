// ALTTP USA to Japanese v1.0. Offsets exclude copier headers.
const JPDialogue=(()=>{
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const jpHash='794e040b02c7591b59ad8843b51e7c619b88f87cddc6083a8e7a4027b96a2271';
const index=id=>id<11?id:id<13?id+384:id-2;
// Each 40-bit mask indexes the nonzero font bytes. Keep the exact original
// length per glyph so that kana outside the substituted range never move.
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
// Leave 0x5c (the file-copy menu) and the small 0x57 slot intact.
const codeFor=i=>i===12?0x6a:i===7?0x6b:0x50+i;
function installLower(b){
 let p=0x70000;
 for(let c=0;c<=0x6b;c++){
  const start=0x73844+c*5;
  let n=0;
  for(let i=0;i<40;i++)n+=b[start+(i>>3)]>>(7-i%8)&1;
  if(c>=0x50&&c!==0x5c&&c!==0x57){
   const index=c===0x6a?12:c===0x6b?7:c-0x50;
   const letter=String.fromCharCode(index+97);
   const bits=new Uint8Array(16);
   bits.set(lower[index],'bdfhijklt'.includes(letter)?1:4);
   const data=new Uint8Array(40);
   for(let y=0;y<14;y++){
    const line=bits[y], edge=((line<<1)|(line>>1)|(bits[y-1]||0)|bits[y+1])&~line;
    // Two leading blank rows, six raster rows, then the extension columns and lower tile.
    const a=(y<6?0:6)+y*2;
    data[a]=edge;data[a+1]=line;
   }
   const used=data.reduce((a,v)=>a+Number(v!==0),0);
   check(used<=n,'Font overflow '+letter+' '+used+'/'+n);
   let spare=n-used,at=p;
   b.fill(0,start,start+5);
   data.forEach((v,i)=>{
    if(!v&&spare===0)return;
    if(!v)spare--;
    b[start+(i>>3)]|=128>>(i%8);b[at++]=v;
   });
  }
  p+=n;
 }
}
function naming(input,english){
 const b=new Uint8Array(input),w=(p,x)=>{b[p]=x;b[p+1]=x>>8};
 if(english){
  // Put A at the initial cursor, rotating the grid and the scroll offsets together.
  for(const [p,n] of [[0x6591f,2],...[...Array(10)].map((_,i)=>[0x657df+32*i,1])]){
    const r=b.slice(p,p+32*n);
    for(let i=0;i<32*n;i++)b[p+i]=r[(i+26*n)%(32*n)];
  }
  w(0x65784,0x13c);
  installLower(b);
  // Second set of four columns mirrors punctuation and editing controls.
  for(let y=0;y<9;y++)for(let x=0;x<4;x++){
    const cell=0x657df+y*32+x;
    b[cell+4]=y*4+x<26?codeFor(y*4+x):b[cell];
  }
  w(0x65963,8);w(0x65967,7);w(0x65969,0);
  b[0x65977]=9;b[0x6597a]=8;
  const glyphs={N:[17,25,25,21,19,19,17],A:[14,17,17,31,17,17,17],
    M:[17,27,21,21,17,17,17],E:[31,16,16,30,16,16,31]};
  const stripes=[];
  function stripe(addr,data){
    const len=data.length-1;stripes.push(addr>>8,addr&255,len>>8,len&255,...data);
  }
  for(let y=0;y<14;y++){
    let a=0x66911+62*y+4+22*2;
    stripe(0x64f7+32*y,b.slice(a,a+14));
  }
  for(const a of [0x66cc9,0x66cdb])stripes.push(...b.slice(a,a+18));
  // The extra keys cross the horizontal SNES tilemap boundary.
  for(let y=0;y<18;y++){
    if(y===14||y===15)continue;
    let bytes=[];
    if(y>=16){
      const a=0x66cc9+18*(y-16)+4;bytes=[...b.slice(a,a+14)];
    }else{
      for(let x=0;x<4;x++){
        const c=b[0x657df+(y>>1)*32+x+4];
        const tile=0x1c00+2*(c&240)+(c&15)+16*(y&1);
        if(x)bytes.push(136,1);
        bytes.push(tile&255,tile>>8);
      }
    }
    stripe(0x64ff+32*y,bytes.slice(0,2));
    stripe(0x60e0+32*y,bytes.slice(2));
  }
  for(let half=0;half<2;half++){
    const tiles=[];
    for(const c of 'NAME'){
      let bits=[];
      for(let j=0;j<8;j++){
        let y=half*8+j;
        bits.push(y===0||y===15?0:glyphs[c][(y-1)>>1]<<2);
      }
      for(const v of bits)tiles.push(255,0);
      for(const v of bits)tiles.push(v,0);
    }
    stripe(0x2860+half*256,tiles);
    for(let k=0;k<8;k++)w(0x664a7+half*20+k*2,k%2===0?0x886+(k>>1)+16*half:0x890);
  }
  stripes.push(255);b.set(stripes,0x664d1);
 }
 return b;
}
// Cursor positions in JP are fixed. Keep one row per answer.
const short={
  3:'[Speed 0]SAVE AND GO ON[Row2]SAVE AND QUIT[Row3]GO ON NO SAVE',
  388:"[Position 0][Speed 0]>[Name]'S HOUSE[Row2] SANCTUARY[Choice2]",
  389:"[Position 0][Speed 0]>[Name]'S HOUSE[Row2] SANCTUARY[Row3] MOUNTAIN CAVE[Choice3]",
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
const width=t=>t==='[Name]'?4:t.startsWith('[Number')||t in special||t.length===1?1:0;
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

async function build(input,source,project,english=true){
 const file=new Uint8Array(input),header=file.length-1048576;
 check(header===0||header===512,'Invalid target size');
 const base=file.subarray(header);
 check(await digest(base)===jpHash,'Select an unmodified Japanese 1.0 ROM as target.');
 const edits=project?source.restore(project):new Map();
 const rows=source.rows.map(r=>{
   try{return convert({...r,tagged:edits.get(r.id)??r.tagged},r.tagged)}
   catch(e){throw Error('USA #'+r.id+' · '+e.message)}
 });
 check(rows.length===397&&new Set(rows.map(r=>r.slot)).size===397,'Invalid mapping');
 const rom=new Uint8Array(2097152).fill(255);
 rom.set(naming(base,english));
 rom[0x7fd7]=11;
 // Replace only the JP reader's pointer setup. Leave its text decoder and
 // original startup table intact. JSL $208800, with return at $0EEE98.
 const hook=0x76e86;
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
 const sum=rom.reduce((a,b)=>a+b,0)&65535;
 rom.set([255-(sum&255),255-(sum>>8),sum&255,sum>>8],0x7fdc);
 const output=new Uint8Array(header+rom.length);
 output.set(file.subarray(0,header));output.set(rom,header);
 return {output,rows,header,hash:await digest(rom),modified:edits.size};
}
return {build,convert,index};
})();
if(typeof module!=='undefined')module.exports=JPDialogue;
