// CPU symbols: aldonunez/zelda1-disassembly and FiendsOfTheElements/z2disassembly.
// Names identify actors. Their drawing code, graphics, OAM attributes and colors come from the ROM.
const ForgeZeldaEnemies = (() => {
  const titles={z1:"Zelda I",z2:"Zelda II"};
  const word=(bytes,a)=>bytes[a]|bytes[a+1]<<8;
  const bankOffset=(bank,address)=>16+bank*0x4000+(address&0x3fff);
  function identify(bytes) {
    if (!bytes || ![78,69,83,26,8].every((v,i)=>bytes[i]===v) ||
        (bytes[6]&0xf4)!==0x10 || (bytes[7]&0xfc)!==0) return null;
    const z1=bytes[5]===0 && bytes.length===131088;
    const z2=bytes[5]===16 && bytes.length===262160;
    if (!z1 && !z2) return null;
    const crc=ForgeCore.crc(bytes.subarray(16));
    return z1 && crc===0xeaf7ed72?"z1":z2 && crc===0xba322865?"z2":null;
  }

  function machine(bytes,NES) {
    const nes=new NES({emulateSound:false});
    let data="";
    for(let i=0;i<bytes.length;i+=16384) data+=String.fromCharCode(...bytes.subarray(i,i+16384));
    nes.loadROM(data);
    nes.ppu.f_spVisibility=1;
    nes.ppu.f_spClipping=1;
    nes.ppu.f_spriteSize=1;
    return nes;
  }
  function reset(nes,bank) {
    const cpu=nes.cpu,r=cpu.mem;
    r.fill(0,0,0x8000);
    nes.mmap.write(0x8000,0x80);
    nes.mmap.loadRomBank(bank,0x8000);
    nes.mmap.loadRomBank(7,0xc000);
    cpu.REG_SP=0x1ff;
    cpu.REG_ACC=cpu.REG_X=cpu.REG_Y=0;
    cpu.F_CARRY=cpu.F_SIGN=cpu.F_OVERFLOW=cpu.F_DECIMAL=0;
    cpu.F_ZERO=1;
    r.fill(255,0x200,0x300);
  }
  function call(cpu,address,slot=0,acc=0) {
    // JSNES stores PC one byte before the next instruction. RTS returns to this sentinel.
    cpu.push(0x05); cpu.push(0xff);
    cpu.REG_PC=address-1; cpu.REG_X=slot; cpu.REG_ACC=acc; cpu.irqRequested=false;
    for(let i=0;cpu.REG_PC!==0x05ff;i++) {
      if(i>=50000) throw Error("The Zelda actor routine did not return.");
      cpu.emulate();
    }
  }
  function palette(ppu,bytes,start,backdrop) {
    ppu.vramMem[0x3f00]=backdrop&63;
    for(let i=0;i<16;i++) ppu.vramMem[0x3f10+i]=(bytes[start+i]===255?backdrop:bytes[start+i])&63;
    ppu.updatePalettes();
  }
  function capture(nes,multipart=false) {
    const p=nes.ppu,r=nes.cpu.mem;
    for(let i=0;i<256;i++) {
      p.spriteMem[i]=r[0x200+i];
      p.spriteRamWriteUpdate(i,p.spriteMem[i]);
    }
    const sprites=ForgeNESDiscovery.sprites(p);
    const groups=multipart && sprites.length?[ForgeNESDiscovery.compose(sprites)]:ForgeNESDiscovery.assemble(sprites,16);
    if(groups.length!==1) return;
    const pose=groups[0];
    p.startFrame();
    p.renderSpritesPartially(0,240,true);
    p.renderSpritesPartially(0,240,false);
    if(!ForgeMetroidBosses.matchesFrame(pose,p.buffer,p.imgPalette[0]))
      throw Error("The exported pixels differ from the NES renderer.");
    return {...pose,palettes:ForgeMetroidBosses.paletteRegisters(pose,p)};
  }

  const z1Names={
    1:"Blue Lynel",2:"Red Lynel",3:"Blue Moblin",4:"Red Moblin",5:"Blue Goriya",6:"Red Goriya",
    7:"Red Octorok",8:"Red Octorok",9:"Blue Octorok",10:"Blue Octorok",11:"Red Darknut",12:"Blue Darknut",
    13:"Blue Tektite",14:"Red Tektite",15:"Blue Leever",16:"Red Leever",17:"Zora",18:"Vire",19:"Zol",
    20:"Gel",21:"Gel",22:"Pols Voice",23:"Like Like",26:"Peahat",27:"Blue Keese",28:"Red Keese",
    29:"Black Keese",30:"Armos",32:"Boulder",33:"Ghini",34:"Flying Ghini",35:"Blue Wizzrobe",
    36:"Red Wizzrobe",39:"Wallmaster",40:"Rope",42:"Stalfos",43:"Bubble",44:"Blue Bubble",
    45:"Red Bubble",48:"Gibdo",58:"Red Lanmola",59:"Blue Lanmola",65:"Moldorm",71:"Patra (orbit)",72:"Patra (expanding orbit)",73:"Blade Trap",74:"Blade Trap"
  };
  function z1Roster(bytes) {
    const encountered=new Map();
    function record(id,scene) {
      if(id===31) id=32; // boulder generator
      const key=id+"-"+scene.level;
      if(z1Names[id] && !encountered.has(key)) encountered.set(key,{...scene,id});
    }
    // The room attribute banks are shared between dungeons. The rotated map mask
    // identifies which rooms belong to this dungeon and therefore which CHR set to load.
    for(const quest of [0x8000,0x802a]) for(let level=0;level<=9;level++) {
      const block=bankOffset(6,word(bytes,bankOffset(6,quest+2*level)));
      const info=bankOffset(6,word(bytes,bankOffset(6,0x8014+2*level)));
      let map=info;
      if(quest===0x802a && level) {
        const replacement=word(bytes,bankOffset(6,0x83a4+2*(level-1)));
        map=bankOffset(6,replacement)-0x29;
      }
      for(let room=0;room<128;room++) {
        const column=((room&15)+bytes[map+45])&15;
        if(level && !(bytes[map+63+column] & (128>>(room>>4)))) continue;
        const scene={level,room,block};
        if(!level && (bytes[block+room]&8)) record(17,scene);
        const attr=bytes[block+256+room],id=(attr&63)|((bytes[block+384+room]&128)>>1);
        const count=bytes[info+36+(attr>>6)];
        if(id>=0x62) {
          const list=bankOffset(5,word(bytes,bankOffset(5,0x873f+2*(id-0x62))));
          for(let i=0;i<count;i++) record(bytes[list+i],scene);
        } else if(count || id>=0x32) record(id,scene);
      }
    }
    // These child and terrain actors are instantiated by the engine outside the room lists.
    for(const scene of [...encountered.values()]) {
      for(const [child,parent] of [[20,19],[28,18],[34,33]]) if(scene.id===parent) record(child,scene);
    }
    const overworld=[...encountered.values()].find(scene=>!scene.level);
    record(30,overworld); // a touched statue becomes Armos
    return [...encountered.values()].sort((a,b)=>a.id-b.id);
  }
  function z1Pose(nes,bytes,{id,level,room,block}) {
    const r=nes.cpu.mem,p=nes.ppu;
    reset(nes,4);
    function patterns(src,dst,size) {for(let i=0;i<size;i++) p.writeMem(dst+i,bytes[src+i])}
    patterns(bankOffset(2,0x807f),0,0x700);
    patterns(bankOffset(1,0x8db4),0x700,0x1e0);
    if(!level) patterns(bankOffset(3,0x915b),0x8e0,0x720);
    else {
      patterns(bankOffset(3,0x9cbb),0x8e0,0x100);
      for(const [table,dst,size] of [[0x8000,0x9e0,0x220],[0x8014,0xc00,0x400]]) {
        const source=word(bytes,bankOffset(3,table+level*2));
        patterns(bankOffset(3,source),dst,size);
      }
    }
    const info=bankOffset(6,word(bytes,bankOffset(6,0x8014+2*level)));
    palette(p,bytes,info+19,bytes[info+3]);
    // Zelda copies common executable code and data into cartridge RAM on entering a level.
    for(const [src,dst,size] of [[bankOffset(1,0xa500),0x6c90,0x1270],[bankOffset(6,0x9cd8),0x67f0,0x8e],[info,0x6b7e,252]])
      for(let i=0;i<size;i++) r[dst+i]=bytes[src+i];
    if(!level) {
      // Decode this room's terrain and select the sprite palette used with its tile object.
      for(let i=0;i<768;i++) r[0x687e+i]=bytes[block+i];
      r[0xeb]=room;
      nes.mmap.loadRomBank(5,0x8000);
      call(nes.cpu,0xa9f4); // LayoutRoomOW
      call(nes.cpu,0x8941); // SetupTileObjectOW
      const type=r[0x35a],odd=r[0x68fe+room]&1;
      let selector=0x7a;
      if(type===0x65) selector=0x20;
      if(type===0x66) selector=odd?0x20:0x22;
      if(type===0x62) selector=odd?0x24:0x22;
      const src=bankOffset(6,word(bytes,bankOffset(6,0xa000+selector)))+3;
      for(let i=0;i<4;i++) p.vramMem[0x3f1c+i]=bytes[src+i];
      p.updatePalettes();
      nes.mmap.loadRomBank(4,0x8000);
    }
    r[0x340]=1; r[0x10]=level; r[0x12]=5; r[0x350]=id;
    r[0x71]=128; r[0x85]=136; r[0x70]=64; r[0x84]=104; r[0x99]=2;
    r[0x18]=42; r[0x19]=32;
    call(nes.cpu,0xfcda,1,id);
    r[0x406]=0; r[0x29]=0;
    // Use an emerged burrower and a visible Wallmaster/Wizzrobe phase.
    if([15,16,17].includes(id)) {r[0xad]=3; r[0x29]=32; r[0x99]=2}
    if(id===39) r[0xad]=1;
    if(id===36) r[0xad]=0x48;
    if([16,36,39].includes(id)) r[0x66c]=1;
    const segmented=[58,59,65].includes(id), orbit=id===71||id===72;
    const lastSlot=segmented?5:orbit?9:1;
    if(segmented || orbit) for(let i=0;i<5;i++) r[0x346+i]=bytes[bankOffset(5,0xb059)+i];
    if(orbit) for(let slot=2;slot<=lastSlot;slot++) {
      r[0x3bc+slot]=0x20;
      r[0x4bf+slot]=r[0xfaef+r[0x34f+slot]];
    }
    let best;
    for(let frame=0;frame<(lastSlot>1?160:64);frame++) {
      r.fill(255,0x200,0x300); r[0x15]=frame; r[0x340]=1;
      for(let slot=lastSlot;slot>0;slot--) {
        const type=r[0x34f+slot];
        if(!type) continue;
        r[0x340]=slot;
        if(r[0x28+slot]) r[0x28+slot]--;
        call(nes.cpu,0xfb74,slot,type);
        if(!r[0x405+slot] && !(r[0x4bf+slot]&5)) call(nes.cpu,0x77d4,slot);
      }
      if(orbit && !r[0xac+9]) continue; // all eight satellite eyes must be active
      const pose=capture(nes,lastSlot>1);
      if(!pose || (segmented && pose.tiles<5)) continue;
      if(lastSlot===1) return pose;
      if(pose.x<=0 || pose.y<=0 || pose.x+pose.w>=256 || pose.y+pose.h>=240) continue;
      if(!best || pose.w*pose.h>best.w*best.h) best=pose;
    }
    return best;
  }

  const field={3:"Myu",4:"Bot",5:"Bit",6:"Moa",7:"Ache",10:"Acheman",13:"Red Deeler",
    14:"Blue Deeler",16:"Bago Bago",17:"Octorok",18:"Octorok"};
  const west={...field,20:"Orange Moblin",21:"Red Moblin",22:"Blue Moblin",23:"Orange Daira",24:"Red Daira",
    25:"Orange Goriya",26:"Red Goriya",27:"Blue Goriya",28:"Lowder",30:"Moby",31:"Megmat",32:"Geldarm",34:"Spear Moblin"};
  const east={...field,20:"Tektite",21:"Girubokku",22:"Leever",23:"Boon",24:"Basilisk",
    25:"Scorpion",26:"Red Lizalfos",27:"Orange Lizalfos",28:"Blue Lizalfos",29:"Boulder-tossing Lizalfos"};
  const palace={3:"Myu",4:"Bot",6:"Bubble",7:"Moa",9:"Falling Block",12:"Wosu",13:"Dripper",14:"Bubble",
    17:"Rope",18:"Rope",24:"Orange Iron Knuckle",25:"Red Iron Knuckle",26:"Blue Iron Knuckle",28:"Mau",
    31:"Red Stalfos",35:"Blue Stalfos"};
  const palaceA={...palace,10:"Ra",16:"Bago Bago",29:"Mago",30:"Guma"};
  const palaceB={...palace,16:"Flame",29:"Wizzrobe",30:"Doomknocker"};
  const great={3:"Myu",4:"Bot",6:"Moa",7:"Ache",10:"Acheman",16:"Fire Bago Bago",17:"Fire Rope",18:"Fire Rope",
    20:"Bubble",21:"Bubble",22:"Ra",23:"Big Bubble",24:"Orange Fokka",25:"Red Fokka",26:"Blue Fokka",
    29:"Fokkeru",30:"King Bot"};
  const contexts=[
    {name:"West Hyrule",bank:1,names:west,children:{15:16,29:30,33:34},sets:[0,1]},
    {name:"East Hyrule",bank:2,names:east,children:{15:16},sets:[0]},
    {name:"Town",bank:3,names:{6:"Moa"},children:{},sets:[0]},
    {name:"Palaces 1, 2, 5",bank:4,chrIndex:0,names:palaceA,children:{8:9,11:12,15:16,27:28},sets:[0]},
    {name:"Palaces 3, 4, 6",bank:4,chrIndex:2,names:palaceB,children:{8:9,11:12,27:28},sets:[1]},
    {name:"Great Palace",bank:5,chrIndex:10,names:great,children:{15:16},sets:[0]}
  ];
  function z2Roster(bytes,context) {
    const entries=new Map(),{bank,names,children}=context;
    function add(id,header) {
      if(children[id]) add(children[id],header);
      if(names[id]) entries.set(id+"-"+header,{id,header});
    }
    for(const set of context.sets) {
      const layouts=word(bytes,bankOffset(7,0xc4c3+2*set));
      const enemies=word(bytes,bankOffset(7,0xc4c7+2*set));
      const count=(enemies-layouts)/2;
      const pointers=Array.from({length:count},(_,i)=>word(bytes,bankOffset(bank,enemies+2*i)));
      for(let i=0;i<count;i++) {
        const addr=word(bytes,bankOffset(bank,layouts+i*2));
        const ptr=pointers[i];
        if(addr<0x8000 || addr>=0xc000 || ptr<0x7000 || ptr>=0x7400) continue;
        const header=bytes[bankOffset(bank,addr+3)];
        const start=bankOffset(bank,0x88a0+ptr-0x7000), size=bytes[start];
        if(!(size&1) || ptr+size>0x7400) continue;
        for(let j=2;j<size;j+=2) add(bytes[start+j]&63,header);
        // A large overworld encounter selects the following length-prefixed list.
        // Honor the next room pointer so a neighboring scene cannot supply its palette.
        if(bank<=2 && !pointers.includes(ptr+size)) {
          const next=start+size, extra=bytes[next];
          const limit=Math.min(0x7400,...pointers.filter(p=>p>ptr));
          if((extra&1) && ptr+size+extra<=limit)
            for(let j=2;j<extra;j+=2) add(bytes[next+j]&63,header);
        }
      }
    }
    return [...entries.values()];
  }
  function z2Pose(nes,bytes,ctx,id,header) {
    const {bank}=ctx,r=nes.cpu.mem,p=nes.ppu;
    reset(nes,bank);
    const chr=ctx.chrIndex===undefined ? bank : bytes[bankOffset(7,0xcd2a+ctx.chrIndex)];
    nes.mmap.load8kVromBank(chr*2,0);
    const base=ctx.names===palaceB?0xa900:0x9400;
    for(let i=0;i<0x2a1;i++) r[0x6d00+i]=r[base+i];
    const bg=(header<<1)&0x70, pal=(header>>2)&0x30;
    palette(p,r,0x809e+pal,r[0x800e+bg]);
    r[0xa1]=id; r[0x2a]=104; r[0xcd]=112; r[0x91]=0x60; r[0x60]=2;
    r[0x707]=bank===5?5:bank===4?(base===0xa900?4:3):bank===3?2:0;
    r[0x769]=bank; r[0x70b]=chr; r[0xb6]=1;
    if(bank===1 && id===32) call(nes.cpu,word(r,0x6d45+2*id));
    if(bank<=2 && (id===13 || id===14)) r[0x2a]=32; // show the spider with its silk
    call(nes.cpu,0xef11);
    return capture(nes);
  }
  async function extract(bytes,NES,{progress=()=>{},checkpoint=async()=>{}}={}) {
    const game=identify(bytes);
    if(!game) throw Error("Choose Zelda I (USA Rev 1) or Zelda II (USA).");
    const nes=machine(bytes,NES),images=[],seen=new Map();
    function add(name,pose) {
      if(!pose) throw Error("Could not verify the pose for "+name+".");
      const versions=seen.get(name)||[];
      if(versions.some(v=>v.w===pose.w && v.h===pose.h && v.rgba.every((c,i)=>c===pose.rgba[i]))) return;
      versions.push(pose); seen.set(name,versions);
      images.push({...pose,game,category:"enemy",name:name+(versions.length>1?" (variant "+versions.length+")":"")});
    }
    if(game==="z1") {
      for(const scene of z1Roster(bytes)) {
        progress(z1Names[scene.id]); await checkpoint();
        add(z1Names[scene.id],z1Pose(nes,bytes,scene));
      }
    } else {
      for(const ctx of contexts) {
        progress(ctx.name); await checkpoint();
        for(const {id,header} of z2Roster(bytes,ctx)) {
          add(ctx.name+" · "+ctx.names[id],z2Pose(nes,bytes,ctx,id,header));
        }
      }
    }
    return images;
  }
  return Object.freeze({identify,extract,titles:Object.freeze(titles)});
})();
