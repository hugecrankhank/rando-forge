// Original, bounded Dragon Warrior II ROM reader. Layout observations store only
// tile indexes/positions; all color and graphic bytes are decoded from the ROM.
const ForgeDW2Art=(()=>{
  function check(r){if(!(r instanceof Uint8Array)||r.length!==0x40000)throw Error('Expected Dragon Warrior II cartridge payload');}
  const word=(r,p)=>r[p]|(r[p+1]<<8);
  function table(r,selector,count){
    const bank=selector>>>5,base=bank*0x4000,ptr=word(r,base+2*(selector&31));
    if(ptr<0x8000||ptr>=0xc000)throw Error('Invalid name pointer');
    let at=base+ptr-0x8000;const out=[];
    for(let i=0;i<count;i++){
      const name=[];while(at<base+0x4000&&r[at]!==255&&name.length<32)name.push(r[at++]);
      if(r[at++]!==255)throw Error('Unterminated menu name');out.push(name);
    }return out;
  }
  function names(r,selectors,counts){
    const first=[...table(r,selectors[0],counts[0]),...table(r,selectors[2],counts[1])],second=[...table(r,selectors[1],counts[0]),...table(r,selectors[3],counts[1])];
    return first.map((a,i)=>({first:a,second:second[i],codes:second[i].length?[...a,95,...second[i]]:a}));
  }
  function label(codes){return codes.map(c=>{
    if(c>=10&&c<=35)return String.fromCharCode(97+c-10);
    if(c>=36&&c<=61)return String.fromCharCode(65+c-36);
    if(c===64||c===103)return "'";if(c===95)return ' ';if(c<10)return String(c);throw Error('Unknown menu character');
  }).join('');}
  function graphics(r,id,paletteMode){
    check(r);if(![undefined,"gray"].includes(paletteMode))throw Error("Invalid native palette mode");if(!Number.isInteger(id)||id<1||id>82)throw Error('Invalid monster ID');
    const at=0x110fc+id*5,n=r[at],ptr=word(r,at+1),pp=word(r,at+3);
    if(!n||n>100||ptr<0x8000||ptr>=0xc000||pp<0x8000||pp>=0xc000)throw Error('Invalid monster descriptor');
    let pos=ptr-0x4000;const read=()=>{if(pos>=0x8000)throw Error('Truncated monster stream');return r[pos++];};
    const tiles=[];
    for(let i=0;i<n;i++){
      // Each tile starts with one or more placement commands. Bit 7 ends
      // that list, bit 6 selects the shorter background placement record.
      let h,commands=0;
      do{if(++commands>128)throw Error('Unterminated monster placements');h=read();read();if(!(h&64))read();}while(!(h&128));
      let fallback=0,mask=65535;
      if(h&8){if(h&1)fallback=read();const lo=read();mask=lo|(read()<<8);}
      const bytes=Uint8Array.from({length:16},(_,j)=>mask&(1<<(15-j))?read():fallback);
      tiles.push(ForgeExplorerCore.tile(bytes,0,'Nes2'));
    }
    const pa=pp+0x8000,palCount=(r[pa]&15)+(r[pa]>>>4);
    if(!palCount||palCount>8||pa+1+3*palCount>0x14000)throw Error('Invalid monster palette descriptor');
    const palettes=Array.from({length:palCount},(_,j)=>{
      const v=[15,...r.subarray(pa+1+j*3,pa+4+j*3)];if(v.some(c=>c>63))throw Error('Invalid NES palette');return v.map(c=>ForgeCore.NES[paletteMode==="gray"?(c&0x30):c]);
    });return {tiles,palettes};
  }
  function compose(parts){
    if(!parts.length)throw Error('Empty monster layout');
    const w=Math.ceil(Math.max(...parts.map(p=>p.x+8))/8)*8,h=Math.ceil(Math.max(...parts.map(p=>p.y+8))/8)*8;
    return ForgeNESBossCore.crop(ForgeExplorerCore.compose(parts,w,h),{x:0,y:0,w,h},{trim:true});
  }
  function enemy(r,id,visibleParts,paletteMode){
    const {tiles,palettes}=graphics(r,id,paletteMode),layout=ForgeDW2Layouts[id-1];
    const parts=layout.map(([x,y,t,p,f,behind])=>{
      if(!tiles[t]||!palettes[p]||behind)throw Error('Invalid observed monster layout');
      return {x,y,indices:tiles[t],palette:palettes[p],fx:!!(f&1),fy:!!(f&2),transparent:true};
    });
    if(visibleParts===undefined)return compose(parts);
    return partial(parts,visibleParts);
  }
  function partial(parts,visibleParts){
    const w=Math.ceil(Math.max(...parts.map(p=>p.x+8))/8)*8,h=Math.ceil(Math.max(...parts.map(p=>p.y+8))/8)*8;
    return ForgeDWEventArt.composeVisibleParts(parts,w,h,visibleParts);
  }
  function items(r){
    check(r);const records=names(r,[0xd1,0xd2,0xd8,0xd9],[32,31]),palette=[...r.subarray(0xfc91,0xfc95)].map(c=>ForgeCore.NES[c]);
    return records.map((rec,i)=>({id:i+1,name:label(rec.codes),render:()=>{
      const rows=rec.codes.length>16?[rec.first,rec.second]:[rec.codes],parts=[];
      rows.forEach((row,y)=>row.forEach((c,x)=>{
        if(c>=128)throw Error('Unsupported menu glyph');
        const glyph=new Uint8Array(16);glyph.set(r.subarray(0x3043+c*8,0x3043+c*8+8));
        parts.push({x:x*8,y:y*8,indices:ForgeExplorerCore.tile(glyph,0,'Nes2'),palette,transparent:true});
      }));return compose(parts);
    }})).filter(e=>e.name.trim());
  }
  function add(r,register){
    check(r);const monsters=names(r,[0xd4,0xd5,0xda,0xdb],[50,32]);
    monsters.forEach((m,i)=>{const id=i+1;register(id>=78?'Bosses':'Enemies',label(m.codes),()=>enemy(r,id),id);});
    for(const item of items(r))register('Item labels',item.name,item.render,item.id);
  }
  return Object.freeze({enemy,items,add});
})();
