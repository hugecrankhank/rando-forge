// Engine symbols for the original US game: nmikstas/metroid-disassembly, banks 1–5 and 7.
// Names describe enemy types. The uploaded ROM supplies encounters, poses, tiles and colors.
const ForgeMetroidEnemies = (() => {
  const areas = [
    {bank:1, area:0, name:"Brinstar", names:{2:"Waver",3:"Ripper",4:"Skree",5:"Zoomer",6:"Rio",7:"Zeb"}, swarm:"Mellow"},
    {bank:2, area:1, name:"Norfair", names:{0:"Geruta",2:"Ripper II",6:"Nova",7:"Gamet",11:"Squeept",12:"Multiviola",13:"Dragon",14:"Polyp"}, swarm:"Mella"},
    {bank:3, area:3, name:"Tourian", names:{0:"Metroid",1:"Metroid"}},
    {bank:4, area:2, name:"Kraid's Lair", names:{0:"Sidehopper",1:"Sidehopper",3:"Ripper",4:"Skree",5:"Zeela",7:"Geega",8:"Fake Kraid"}, swarm:"Memu"},
    {bank:5, area:4, name:"Ridley's Lair", names:{0:"Holtz",2:"Dessgeega",3:"Dessgeega",6:"Viola",7:"Zebbo",12:"Multiviola"}}
  ];
  const word = (r,a) => r[a] | r[a+1]<<8;
  function encounters(r) {
    const types = new Set(), specials = new Map();
    const rooms = word(r,0x959a), end = word(r,0x959c);
    for (let entry=rooms; entry<end; entry+=2) {
      let a=word(r,entry)+1;
      while (r[a]<0xfd || r[a]===0xfe) a+=r[a]===0xfe ? 1 : 3;
      if (r[a++]!==0xfd) continue;
      while (r[a]!==255) {
        const kind=r[a]&15, size={1:3,2:2,4:2,6:1,7:3}[kind];
        if (!size) throw Error("Unrecognized Metroid room record.");
        if (kind===1 || kind===7) types.add(r[a+1]);
        a+=size;
      }
    }
    for (let row=word(r,0x9598); row!==65535; row=word(r,row+1)) {
      for (let room=row+3;;room+=r[room+1]) {
        for (let a=room+2; r[a];) {
          const kind=r[a]&15, size=[0,3,3,1,2,2,1,1,1,2,1][kind];
          if (!size) throw Error("Unrecognized Metroid special encounter.");
          if (kind===1) types.add(r[a+1]);
          if (!specials.has(kind)) specials.set(kind,{x:r[room],y:r[row]});
          a+=size;
        }
        if (r[room+1]===255) break;
      }
    }
    return {types:[...types].filter(id=>!(id&64)).sort((a,b)=>a-b),specials};
  }

  async function enter(data,NES,area,checkpoint,room) {
    let frame;
    const nes=new NES({emulateSound:false,onFrame:buffer=>{frame=buffer}});
    nes.loadROM(data);
    const r=nes.cpu.mem, read=nes.mmap.load.bind(nes.mmap);
    if (room) nes.mmap.load = a => {
      if (r[0x23]===area.bank && a===0x95d7) return room.x;
      if (r[0x23]===area.bank && a===0x95d8) return room.y;
      return read(a);
    };
    for (let i=0;i<700;i++) {
      if (i%12===0) await checkpoint();
      if (i===90) {
        r[0x74]=16|area.area; r[0x24]=area.bank+1; r[0x1e]=1; r[0x1d]=0;
      }
      nes.frame();
      if (r[0x23]===area.bank && (room ? r[0x1e]===9 : (r[0x1e]===3 || r[0x1e]===9)) && nes.ppu.f_spVisibility &&
          (!room || (r[0x50]===room.x && r[0x4f]===room.y && r[0x98]===1))) return {nes,frame};
    }
    throw Error("Could not initialize "+area.name+".");
  }

  function drawPose(nes,frame,tough) {
    const cpu=nes.cpu,r=cpu.mem,ppu=nes.ppu;
    // Stage a single object on the private emulator and call the native DrawEnemy routine.
    // Its normal placement and attribute logic emits the complete pose into shadow OAM.
    r[0x4b]=0; r[0x6af7]=frame; r[0x400]=112; r[0x401]=128;
    r[0x6afb]=r[0xff]&1; r[0x6b]=tough?0xa3:0; r[0x5b]=0;
    r.fill(255,0x200,0x300);
    cpu.push(0x05); cpu.push(0xff); cpu.REG_PC=0xdd8b-1; cpu.irqRequested=false;
    for (let n=0;cpu.REG_PC!==0x05ff;n++) {
      if (n>=10000) throw Error("Enemy draw routine timed out.");
      cpu.emulate();
    }
    for (let i=0;i<256;i++) {
      ppu.spriteMem[i]=r[0x200+i];
      ppu.spriteRamWriteUpdate(i,r[0x200+i]);
    }
    const groups=ForgeNESDiscovery.assemble(ForgeNESDiscovery.sprites(ppu),16);
    ppu.startFrame();
    ppu.renderSpritesPartially(0,240,true);
    ppu.renderSpritesPartially(0,240,false);
    if (groups.length!==1 || !ForgeMetroidBosses.matchesFrame(groups[0],ppu.buffer,ppu.imgPalette[0]))
      throw Error("Enemy pose did not match the NES sprite renderer.");
    return {...groups[0],palettes:ForgeMetroidBosses.paletteRegisters(groups[0],ppu)};
  }

  function defense(nes,frame,cannon) {
    const r=nes.cpu.mem,p=nes.ppu,table=p.nameTable[p.ntable1[0]];
    let cell,cols,rows,barrel;
    if (cannon) {
      // The mount is a background macro. Its animated barrel is a separate hardware sprite.
      const slot=Array.from({length:16},(_,i)=>i*8).find(i=>r[0x6bf4+i] && !r[0x6bf8+i]);
      if (slot===undefined) return;
      const x=r[0x6bf6+slot]&240,y=r[0x6bf5+slot]&240;
      cell=(y>>3)*32+(x>>3); cols=rows=2;
      barrel=ForgeNESDiscovery.sprites(p).find(s=>s.right>=x-8 && s.left<x+8 &&
        s.top>=y && s.bottom<y+16 && s.left<x);
      if (!barrel) return;
    } else {
      // Zebetite status records point to the first destructible tile in room RAM.
      const slot=Array.from({length:5},(_,i)=>i*8).find(i=>r[0x758+i]===1);
      if (slot===undefined) return;
      cell=word(r,0x759+slot)&1023;
      const def=word(r,0x97a7+2*16);
      cols=r[def]&15; rows=r[def]>>4;
      for(let j=0;j<rows*cols;j++)
        if(table.tile[cell+32*Math.floor(j/cols)+j%cols]!==r[def+1+j]) return;
    }
    const left=8*(cell%32),top=8*(cell>>5),x=Math.min(left,barrel?.left??left);
    const w=left+8*cols-x,h=8*rows,rgba=new Uint8ClampedArray(w*h*4),bgSlots=new Set();
    function put(px,py,c) {rgba.set([c&255,c>>8&255,c>>16&255,255],4*((py-top)*w+px-x))}
    for(let j=0;j<cols*rows;j++) {
      const addr=cell+32*Math.floor(j/cols)+j%cols,attr=table.attrib[addr];
      const tile=p.ptTile[table.tile[addr]+256*p.f_bgPatternTable];
      bgSlots.add(attr>>2);
      for(let k=0;k<64;k++) if(tile.pix[k])
        put(left+8*(j%cols)+k%8,top+8*Math.floor(j/cols)+(k>>3),p.imgPalette[attr+tile.pix[k]]);
    }
    if(barrel) for(const pixel of barrel.pixels) {
      const i=4*((pixel.y-top)*w+pixel.x-x);
      if (!(p.spriteMem[4*barrel.i+2]&32) || !rgba[i+3]) put(pixel.x,pixel.y,pixel.c);
    }
    const image={x,y:top,w,h,rgba,bgSlots};
    if(ForgeMetroidBosses.matchesFrame(image,frame,p.imgPalette[0]))
      return {...image,palettes:ForgeMetroidBosses.paletteRegisters(image,p)};
  }

  async function extract(bytes,NES,{progress=()=>{},checkpoint=async()=>{}}={}) {
    if (!ForgeMetroidBosses.supports(bytes)) throw Error("Choose the original Metroid (USA) NES ROM.");
    let data="";
    for(let i=0;i<bytes.length;i+=16384) data+=String.fromCharCode(...bytes.subarray(i,i+16384));
    const images=[];
    for(const area of areas) {
      progress(area.name);
      const {nes}=await enter(data,NES,area,checkpoint),r=nes.cpu.mem;
      const {types,specials}=encounters(r), used=new Set();
      function add(name,pose,alternate=false) {
        if (!name) throw Error("Unrecognized swarm in "+area.name+".");
        const baseName=area.name+" · "+name;
        const fullName=baseName+(alternate?" (alternate)":"");
        if (alternate) {
          const base=images.find(image=>image.name===baseName);
          if (base && base.w===pose.w && base.h===pose.h &&
              base.rgba.every((value,i)=>value===pose.rgba[i]) &&
              JSON.stringify(base.palettes)===JSON.stringify(pose.palettes)) return;
        }
        if (!used.has(fullName)) images.push({...pose,name:fullName,category:"enemy"});
        used.add(fullName);
      }
      const frameFor=sequence=>r[word(r,0x95a6)+sequence];
      for(const id of types) {
        const type=id&63, tough=Boolean(id&128);
        if (!area.names[type]) throw Error("Unknown enemy "+type+" in "+area.name+".");
        // Polyp's stationary emitter draws its lava via the native projectile sequence.
        const seq=area.bank===2 && type===14 ? r[0x978b+2*r[0x9b97]] : r[0x963b+2*type];
        add(area.names[type],drawPose(nes,frameFor(seq),tough),tough && type!==8);
      }
      if (specials.has(3)) add(area.swarm,drawPose(nes,frameFor(r[0x95e4]),false));
      if (specials.has(8)) {
        const type=r[0xa1a2]; // Rinka generator sets this enemy type. Use its mature pose.
        add("Rinka",drawPose(nes,frameFor(r[0x965b+2*type]),false));
      }
      if (specials.has(5) && specials.has(7)) {
        const room=await enter(data,NES,area,checkpoint,specials.get(6));
        let cannon,zebetite;
        for(let i=0;i<120 && !(cannon && zebetite);i++) {
          if(i%12===0) await checkpoint();
          cannon??=defense(room.nes,room.nes.ppu.buffer,true);
          zebetite??=defense(room.nes,room.nes.ppu.buffer,false);
          room.nes.frame();
        }
        if (!cannon || !zebetite) throw Error("Could not verify Tourian defenses.");
        add("Cannon",cannon); add("Zebetite",zebetite);
      }
    }
    return images;
  }
  return Object.freeze({extract});
})();
