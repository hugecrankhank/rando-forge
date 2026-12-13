// Original Dragon Warrior IV native item label renderer. Item IDs and row
// placements were observed in the original inventory screen; glyph art and
// palette are read from the revision-checked user cartridge, never bundled.
const ForgeDW4Art=(()=>{
  function check(r){if(!(r instanceof Uint8Array)||r.length!==0x80000)throw Error('Expected Dragon Warrior IV cartridge payload');}
  function label(row){return row.map(c=>{
    if(c>=11&&c<=36)return String.fromCharCode(86+c);
    if(c>=37&&c<=62)return String.fromCharCode(28+c);
    if(c===0)return ' ';if(c===106)return "'";if(c===101)return '-';throw Error('Unknown menu glyph');
  }).join('').trim();}
  function items(r){
    check(r);const raw=[15,...r.subarray(0x49926,0x49929)];if(raw.some(p=>p>63))throw Error('Invalid menu palette');const palette=raw.map(p=>ForgeCore.NES[p]);
    return Object.entries(ForgeDW4ItemLayouts).map(([key,rows])=>({id:Number(key),name:rows.map(label).filter(Boolean).join(' '),render:()=>{
      const parts=[];
      rows.forEach((row,y)=>row.forEach((g,x)=>{
        if(g>=128)throw Error('Invalid menu glyph');const bytes=new Uint8Array(16);bytes.set(r.subarray(0x63835+g*8,0x6383d+g*8));
        parts.push({x:x*8,y:y*8,indices:ForgeExplorerCore.tile(bytes,0,'Nes2'),palette,transparent:true});
      }));
      const w=8*Math.max(...rows.map(row=>row.length)),h=8*rows.length;
      return ForgeNESBossCore.crop(ForgeExplorerCore.compose(parts,w,h),{x:0,y:0,w,h},{trim:true});
    }}));
  }
  function graphics(r,id,bank){
    check(r);if(!Number.isInteger(id)||id<0||id>=194)throw Error('Invalid monster record ID');
    const at=0x533b1+id*5,n=r[at],ptr=r[at+1]|r[at+2]<<8,pp=(r[at+3]|r[at+4]<<8)+0x48000;
    if(!n||!Number.isInteger(bank)||bank<0||bank>=32||ptr<0x8000||ptr>=0xc000||pp<0x5377b||pp>=0x54000)throw Error('Invalid monster descriptor');
    let pos=bank*0x4000+ptr-0x8000,end=(bank+1)*0x4000;
    const read=()=>{if(pos>=end)throw Error('Truncated monster stream');return r[pos++];};
    const tiles=[];
    for(let i=0;i<n;i++){
      let header,commands=0;
      do{if(++commands>128)throw Error('Unterminated monster placements');header=read();read();if(!(header&64))read();}while(!(header&128));
      let fill=0,mask=65535;if(header&8){if(header&1)fill=read();const lo=read();mask=lo|(read()<<8);}
      const tile=Uint8Array.from({length:16},(_,j)=>mask&(1<<(15-j))?read():fill);
      tiles.push(ForgeExplorerCore.tile(tile,0,'Nes2'));
    }
    const count=(r[pp]&15)+(r[pp]>>>4);
    if(!count||count>8||pp+1+3*count>0x54000)throw Error('Invalid monster palette descriptor');
    const palettes=Array.from({length:count},(_,i)=>{
      const raw=[63,...r.subarray(pp+1+i*3,pp+4+i*3)];if(raw.some(c=>c>63))throw Error('Invalid NES palette');return raw.map(c=>ForgeCore.NES[c]);
    });return {tiles,palettes};
  }
  function enemy(r,id){
    check(r);if(!Number.isInteger(id)||id<0||id>=194)throw Error('Invalid monster record ID');
    const [,bank,layout]=ForgeDW4MonsterLayouts[id],{tiles,palettes}=graphics(r,id,bank);
    const parts=layout.map(([x,y,t,p,f,behind])=>{
      if(!tiles[t]||!palettes[p]||behind)throw Error('Invalid observed battle layout');
      return {x,y,indices:tiles[t],palette:palettes[p],fx:!!(f&1),fy:!!(f&2),transparent:true};
    });
    const w=Math.ceil(Math.max(...parts.map(p=>p.x+8))/8)*8,h=Math.ceil(Math.max(...parts.map(p=>p.y+8))/8)*8;
    return ForgeNESBossCore.crop(ForgeExplorerCore.compose(parts,w,h),{x:0,y:0,w,h},{trim:true});
  }
  function add(r,register){
    check(r);const bosses=new Set([143,144,146,147,170,171,172,174,175,176,177,178,179,180,181,188,190,192,193]);
    ForgeDW4MonsterLayouts.forEach(([name],id)=>register(id===173?'Characters':bosses.has(id)?'Bosses':'Enemies',name,()=>enemy(r,id),id));
    for(const e of items(r))register('Item labels',e.name,e.render,e.id);
  }
  return Object.freeze({items,enemy,add});
})();
