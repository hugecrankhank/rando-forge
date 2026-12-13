// Final Fantasy (USA), revision-bound native battle art reader.
// All names, tile data, formation records and palettes are read from the
// locally supplied cartridge. Nothing is rasterized or bundled here.
const ForgeFF1BattleArt = (() => {
  const FORM=0x2c400, NAME=0x2d4e0, TEXT=0x2d5e0,
    PALETTE=0x30f20, GRAPHICS=0x1c000;
  const FIRST=[0x12,0x32,0x22,0x56], SIDE=[4,6,4,6];
  const BOSS_MAP=0x2d2e0;
  function requirePayload(r) {
    if(!(r instanceof Uint8Array)||r.length!==0x40000)throw Error("Expected a verified Final Fantasy payload");
  }
  function enemyName(r,id) {
    const pointer=(r[NAME+id*2]|r[NAME+id*2+1]<<8)+0x24000;
    if(pointer<TEXT||pointer>=0x2d950)throw Error("Invalid enemy name pointer");
    let name="";
    for(let i=0;i<16&&pointer+i<0x2d950;i++){
      const c=r[pointer+i];
      if(c===0&&name)return name;
      if(c>=0x8a&&c<=0xa3)name+=String.fromCharCode(65+c-0x8a);
      else if(c>=0xa4&&c<=0xbd)name+=String.fromCharCode(97+c-0xa4);
      else if(c===0xc0)name+=".";
      else if(c===0xff)name+=" ";
      else throw Error("Unsupported enemy name character");
    }
    throw Error("Unterminated enemy name");
  }
  function palette(r,id) {
    if(!Number.isInteger(id)||id<0||id>63)throw Error("Invalid battle palette ID");
    const p=Array.from(r.subarray(PALETTE+id*4,PALETTE+id*4+4));
    if(p.length!==4||p.some(v=>v>63)||p[0]!==15)throw Error("Invalid native battle palette");
    return p.map(v=>ForgeCore.NES[v]);
  }
  function records(r) {
    requirePayload(r);
    const byId=new Map();
    function remember(id,description) {
      if(id<0||id>=128)throw Error("Invalid battle enemy ID");
      const prev=byId.get(id);
      if(prev&&JSON.stringify(prev)!==JSON.stringify(description))throw Error("Conflicting enemy artwork records");
      byId.set(id,description);
    }
    for(let f=0;f<128;f++){
      const a=r.subarray(FORM+f*16,FORM+(f+1)*16),type=a[0]>>>4,bank=a[0]&15;
      if(type>4)throw Error("Unknown battle formation type");
      if(type>=3){
        const id=a[2],picture=a[1];
        if(id<119||picture>4||(type===4)!==(picture===4)||
           (type===3&&bank!==13+(picture>>>1))||(type===4&&bank!==15))
          throw Error("Invalid special battle formation");
        remember(id,{type,bank,picture,palettes:[a[10],a[11]]});
        continue;
      }
      for(let slot=0;slot<4;slot++){
        const q=a[6+slot],alt=slot<2?a[14+slot]:0;
        if(!q&&!alt)continue;
        const id=a[2+slot],picture=(a[1]>>>(2*slot))&3;
        if(id>=119||(type===0&&(picture&1))||(type===1&&!(picture&1)))throw Error("Invalid standard battle formation");
        remember(id,{type:0,bank,picture,palettes:[a[10+((a[13]>>>(7-slot))&1)]]});
      }
    }
    if(byId.size!==128)throw Error("Incomplete enemy art table");
    return Array.from({length:128},(_,id)=>{
      const rec=byId.get(id);if(!rec)throw Error("Missing enemy artwork");
      return {id,name:enemyName(r,id),...rec};
    });
  }
  function render(r,rec) {
    requirePayload(r);
    const {type,bank,picture}=rec;
    if(!Number.isInteger(bank)||bank<0||bank>15||!Number.isInteger(picture)||picture<0||picture>4)throw Error("Invalid enemy picture");
    let w,h,tiles,attrs;
    const colors=rec.palettes.map(id=>palette(r,id)),base=GRAPHICS+bank*0x800;
    if(type===0){
      if(picture>3||colors.length!==1)throw Error("Invalid standard picture");
      w=h=SIDE[picture];tiles=Array.from({length:w*h},(_,i)=>FIRST[picture]+i);
      attrs=tiles.map(()=>0);
    }else if(type===3||type===4){
      if(colors.length!==2||(type===4)!==(picture===4))throw Error("Invalid boss picture");
      const map=BOSS_MAP+picture*0x50,ox=type===4?2:4,oy=type===4?6:8;
      w=type===4?14:8;h=type===4?12:8;
      tiles=Array.from(r.subarray(map,map+w*h));
      const attrBase=map+w*h;
      attrs=tiles.map((t,i)=>{
        const x=ox+i%w,y=oy+Math.floor(i/w),a=r[attrBase+(Math.floor(y/4)-1)*4+Math.floor(x/4)];
        const shift=2*(2*Math.floor((y%4)/2)+Math.floor((x%4)/2)),bank=(a>>>shift)&3;
        if(t&&bank!==1&&bank!==2)throw Error("Invalid visible boss palette quadrant");
        return bank===2?1:0;
      });
    }else throw Error("Unsupported picture type");
    const parts=[];
    for(let i=0;i<tiles.length;i++){
      const t=tiles[i];if(t===0)continue;
      if(t<0x12||t>=0x7a)throw Error("Enemy tile outside battle graphics");
      parts.push({indices:ForgeExplorerCore.tile(r,base+t*16,"Nes2"),x:(i%w)*8,y:Math.floor(i/w)*8,
        palette:colors[attrs[i]],transparent:true});
    }
    if(!parts.length||tiles.length!==w*h)throw Error("Incomplete battle picture");
    const image=ForgeNESBossCore.crop(ForgeExplorerCore.compose(parts,w*8,h*8),{x:0,y:0,w:w*8,h:h*8},{trim:true});
    if(!image.rgba.some((v,i)=>i%4===3&&v))throw Error("Empty battle artwork");
    return image;
  }
  function add(r,register) {
    const list=records(r),bossImages=new Map();
    for(const rec of list){
      // Preserve the existing Imp catalog entry and ID. The native reader
      // still independently resolves and tests enemy ID zero.
      if(rec.id===0)continue;
      const group=rec.type>=3?"Bosses":"Enemies",label=rec.name;
      const image=render(r,rec);
      if(group==="Bosses"&&bossImages.has(label)){
        const prev=bossImages.get(label);
        if(prev.w!==image.w||prev.h!==image.h||!prev.rgba.every((v,i)=>v===image.rgba[i]))
          throw Error("Unexpected difference between fiend forms");
        continue;
      }
      if(group==="Bosses")bossImages.set(label,image);
      register(group,label,()=>({...image,rgba:image.rgba.slice()}));
    }
  }
  return Object.freeze({records,render,add});
})();
