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
  function add(r,register){for(const e of items(r))register('Item labels',e.name,e.render,e.id);}
  return Object.freeze({items,add});
})();
