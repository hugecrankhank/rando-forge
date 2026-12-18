// Original Dragon Warrior III item-label reader. No standalone item icons are
// invented for items represented by text in the native inventory interface.
const ForgeDW3Art=(()=>{
  function check(r){if(!(r instanceof Uint8Array)||r.length!==0x80000)throw Error('Expected Dragon Warrior III cartridge payload');}
  const word=(r,p)=>r[p]|(r[p+1]<<8);
  function strings(r,start,end,count){
    const records=[];if(start<0xaa28||start>=end||end>0xc000)throw Error('Invalid item name pointer');
    for(let at=start;at<end;){
      const codes=[];while(at<end&&r[at]!==255&&codes.length<32)codes.push(r[at++]);
      if(at>=end||r[at++]!==255)throw Error('Unterminated item name');records.push(codes);
    }
    if(records.length!==count)throw Error('Invalid item-name record count');return records;
  }
  function label(codes){return codes.map(c=>{
    if(c>=11&&c<=36)return String.fromCharCode(86+c);
    if(c>=37&&c<=62)return String.fromCharCode(28+c);
    if(c===104)return "'";if(c===107)return '-';if(c===80)return ' ';if(c>=1&&c<=10)return String(c-1);throw Error('Unknown menu glyph');
  }).join('');}
  function items(r){
    check(r);const a=word(r,0xaa0e),b=word(r,0xaa1e),c=word(r,0xaa10),d=word(r,0xaa20),e=word(r,0xaa12);
    const first=[...strings(r,a,b,64),...strings(r,b,c,61)],second=[...strings(r,c,d,64),...strings(r,d,e,61)];
    const raw=[15,...r.subarray(0x9632,0x9635)];if(raw.some(p=>p>63))throw Error('Invalid menu palette');const palette=raw.map(p=>ForgeCore.NES[p]);
    return first.map((f,i)=>{
      const s=second[i],codes=s.length?[...f,80,...s]:f,name=label(codes);
      return {id:i,name,render:()=>{
        const rows=codes.length>16?[f,s]:[codes],parts=[];
        rows.forEach((row,y)=>row.forEach((g,x)=>{
          if(g>=128)throw Error('Invalid menu glyph');const bytes=new Uint8Array(16);bytes.set(r.subarray(0x175f9+g*8,0x17601+g*8));
          parts.push({x:x*8,y:y*8,indices:ForgeExplorerCore.tile(bytes,0,'Nes2'),palette,transparent:true});
        }));
        const w=8*Math.max(...rows.map(row=>row.length)),h=8*rows.length;
        return ForgeNESBossCore.crop(ForgeExplorerCore.compose(parts,w,h),{x:0,y:0,w,h},{trim:true});
      }};
    }).filter(e=>e.name.trim());
  }
  function monsterNames(r){
    // These records use distinct singular/plural suffix tokens; the singular
    // forms below match the native battle name display (including its spelling).
    check(r);const a=word(r,0xaa12),b=word(r,0xaa22),c=word(r,0xaa14),d=word(r,0xaa24);
    const left=[...strings(r,a,b,64),...strings(r,b,c,75)],right=[...strings(r,c,d,64),...strings(r,d,0xba4a,75)];
    const endings=['y','an','ol','i','','','a',''];
    const decodePart=row=>row.map(g=>g>=160&&g<=167?endings[g-160]:label([g])).join('');
    return left.map((row,i)=>[decodePart(row),decodePart(right[i])].filter(Boolean).join(' '));
  }
  function graphics(r,id,bank){
    check(r);if(!Number.isInteger(id)||id<0||id>=139)throw Error('Invalid monster record ID');
    const at=0x9112+id*5,n=r[at],ptr=word(r,at+1),pp=word(r,at+3);
    if(!n||![2,3].includes(bank)||ptr<0x8000||ptr>=0xc000||pp<0x93c9||pp>=0xaa00)throw Error('Invalid monster descriptor');
    let pos=bank*0x4000+ptr-0x8000,end=(bank+1)*0x4000;
    const read=()=>{if(pos>=end)throw Error('Truncated monster stream');return r[pos++];};
    const tiles=[];
    for(let i=0;i<n;i++){
      let header,commands=0;
      do{if(++commands>128)throw Error('Unterminated monster placements');header=read();read();if(!(header&64))read();}while(!(header&128));
      let fill=0,mask=65535;if(header&8){if(header&1)fill=read();const lo=read();mask=lo|(read()<<8);}
      const tile=Uint8Array.from({length:16},(_,j)=>mask&(1<<(15-j))?read():fill);tiles.push(ForgeExplorerCore.tile(tile,0,'Nes2'));
    }
    const count=(r[pp]&15)+(r[pp]>>>4);
    if(!count||count>8||pp+1+3*count>0xaa00)throw Error('Invalid monster palette descriptor');
    const palettes=Array.from({length:count},(_,i)=>{
      const raw=[15,...r.subarray(pp+1+i*3,pp+4+i*3)];if(raw.some(c=>c>63))throw Error('Invalid NES palette');return raw.map(c=>ForgeCore.NES[c]);
    });return {tiles,palettes};
  }
  function enemy(r,id,visibleParts){
    check(r);if(!Number.isInteger(id)||id<0||id>=139)throw Error('Invalid monster record ID');
    const [bank,layout]=ForgeDW3MonsterLayouts[id],{tiles,palettes}=graphics(r,id,bank);
    const parts=layout.map(([x,y,t,p,f,behind])=>{
      if(!tiles[t]||!palettes[p]||behind)throw Error('Invalid observed battle layout');
      return {x,y,indices:tiles[t],palette:palettes[p],fx:!!(f&1),fy:!!(f&2),transparent:true};
    });
    const w=Math.ceil(Math.max(...parts.map(p=>p.x+8))/8)*8,h=Math.ceil(Math.max(...parts.map(p=>p.y+8))/8)*8;
    if(visibleParts!==undefined)return ForgeDWEventArt.composeVisibleParts(parts,w,h,visibleParts);
    return ForgeNESBossCore.crop(ForgeExplorerCore.compose(parts,w,h),{x:0,y:0,w,h},{trim:true});
  }
  function add(r,register){
    const bosses=new Set([101,111,129,130,131,132,133,134,136,137,138]);
    monsterNames(r).forEach((name,id)=>register(id===135?'Characters':bosses.has(id)?'Bosses':'Enemies',name,()=>enemy(r,id),id));
    for(const e of items(r))register('Item labels',e.name,e.render,e.id);
  }
  return Object.freeze({items,enemy,monsterNames,add});
})();
