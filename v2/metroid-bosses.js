// Metroid USA room entry points and engine symbols from the Metroid disassembly:
// https://github.com/nmikstas/metroid-disassembly/tree/master/Source_Files
// All tiles, placements, attributes and RGB values come from the loaded game.
const ForgeMetroidBosses = (() => {
  const encounters = [
    {name:"Kraid", bank:4, area:2, x:8, y:29},
    {name:"Ridley", bank:5, area:4, x:17, y:29},
    {name:"Mother Brain", bank:3, area:3, x:2, y:11}
  ];
  function supports(bytes) {
    return bytes?.length === 16 + 8 * 16384 &&
      [78,69,83,26,8,0].every((v,i) => bytes[i] === v) &&
      (bytes[6] & 0xf4) === 0x10 && (bytes[7] & 0xfc) === 0 &&
      ForgeCore.crc(bytes.subarray(16)) === 0x70080810;
  }
  function smallBoss(nes) {
    const ram = nes.cpu.mem;
    if (ram[0x6987] !== 1) return;
    // GetEnemyType marks the true miniboss slot with bit 6 (also distinguishes fake Kraid).
    for (let slot = 0; slot < 0xc0; slot += 16) {
      if (!(ram[0x40f + slot] & 0x40) || !ram[0x6af4 + slot]) continue;
      const x = ram[0x401 + slot], y = ram[0x400 + slot];
      return ForgeNESDiscovery.assemble(ForgeNESDiscovery.sprites(nes.ppu), 2)
        .find(g => x >= g.x && x < g.x + g.w && y >= g.y && y < g.y + g.h);
    }
  }
  function brain(nes) {
    const ram = nes.cpu.mem, ppu = nes.ppu;
    if (ram[0x98] !== 1 || !ppu.f_bgVisibility) return;
    const word = a => ram[a] | ram[a+1] << 8;
    // Locate the brain structure in the active room, then expand its macro rows.
    // The glass enclosure and machinery are separate room structures.
    const room = ram[0x7000 + ram[0x4f]*32 + ram[0x50]];
    const roomStart = word(word(0x959a) + 2*room);
    let origin;
    for (let a = roomStart+1; a < roomStart+256 && ram[a] < 0xfd; a += 3) {
      if (ram[a+1] === 8) { origin = ram[a]; break; }
    }
    if (origin === undefined) return;
    const x = (origin & 15)*16, y = (origin >> 4)*16;
    const macroTable = word(0x959e), tiles = [];
    let address = word(word(0x959c) + 2*8), width = 0, height = 0;
    for (; height < 15 && ram[address] !== 255; height++) {
      const row = ram[address++], left = row >> 4, count = (row & 15) || 16;
      width = Math.max(width, left+count);
      for (let i = 0; i < count; i++) {
        const macro = macroTable + 4*ram[address++];
        for (let q = 0; q < 4; q++)
          tiles.push({dx:16*(left+i)+8*(q%2), dy:16*height+8*(q>>1), id:ram[macro+q]});
      }
    }
    const w = width*16, h = height*16;
    if (!w || !h || x+w > 256 || y+h > 240) return;
    const rgba = new Uint8ClampedArray(w*h*4);
    function put(dx,dy,c) { rgba.set([c&255,(c>>8)&255,(c>>16)&255,255],4*(dy*w+dx)); }
    const table = ppu.nameTable[ppu.ntable1[0]], bgSlots = new Set();
    for (const {dx,dy,id} of tiles) {
      const cell = (y+dy)/8*32 + (x+dx)/8;
      if (table.tile[cell] !== id) return;
      const tile = ppu.ptTile[(ppu.f_bgPatternTable ? 256 : 0)+id];
      if (tile.pix.some(Boolean)) bgSlots.add(table.attrib[cell] >> 2);
      for (let i = 0; i < 64; i++) {
        const ink = tile.pix[i];
        if (ink) put(dx+i%8, dy+(i>>3), ppu.imgPalette[table.attrib[cell]+ink]);
      }
    }
    // Face and eye accents are OAM sprites layered over the brain structure.
    const sprites = ForgeNESDiscovery.sprites(ppu).filter(s =>
      s.left >= x && s.right < x+w && s.top >= y && s.bottom < y+h);
    if (!sprites.length) return;
    for (const sprite of sprites.reverse()) {
      const behind = ppu.spriteMem[4*sprite.i+2] & 32;
      for (const p of sprite.pixels) {
        const dx = p.x-x, dy = p.y-y;
        if (!behind || !rgba[4*(dy*w+dx)+3]) put(dx,dy,p.c);
      }
    }
    return {x,y,w,h,rgba,bgSlots};
  }
  function paletteRegisters(image,ppu) {
    const result = {};
    function record(layer, slot, base) {
      const start = 0x3f00 + base + slot*4;
      result[layer+" "+slot] = Array.from(ppu.vramMem.slice(start,start+4),
        v=>(v&63).toString(16).padStart(2,"0").toUpperCase());
    }
    for (const slot of image.bgSlots || []) record("background",slot,0);
    for (const s of ForgeNESDiscovery.sprites(ppu)) {
      if (s.left >= image.x && s.right < image.x+image.w && s.top >= image.y && s.bottom < image.y+image.h)
        record("sprite",ppu.spriteMem[s.i*4+2]&3,16);
    }
    return result;
  }
  function matchesFrame(image,frame,backdrop) {
    if (!image || !frame) return false;
    let visible = 0;
    for (let i = 0; i < image.w*image.h; i++) {
      const j = 4*i;
      const rgb = frame[(image.y+Math.floor(i/image.w))*256+image.x+i%image.w];
      if (!image.rgba[j+3]) {
        if (rgb !== backdrop) return false;
        continue;
      }
      visible++;
      if (image.rgba[j] !== (rgb&255) || image.rgba[j+1] !== ((rgb>>8)&255) ||
          image.rgba[j+2] !== ((rgb>>16)&255)) return false;
    }
    return visible > 0;
  }
  async function extract(bytes, NES, {progress=()=>{}, checkpoint=async()=>{}}={}) {
    if (!supports(bytes)) throw Error("Choose the original Metroid (USA) NES ROM.");
    let data = "";
    for (let a=0; a<bytes.length; a+=16384) data += String.fromCharCode(...bytes.subarray(a,a+16384));
    const images = [];
    for (const encounter of encounters) {
      progress(encounter.name);
      let frame;
      const nes = new NES({emulateSound:false, onFrame:buffer=>{frame=buffer}});
      nes.loadROM(data);
      const ram = nes.cpu.mem;
      // Override only the two spawn-coordinate reads on this private emulator.
      // The game performs its normal bank switch, room assembly and palette loads.
      const read = nes.mmap.load.bind(nes.mmap);
      nes.mmap.load = address => {
        if (ram[0x23] === encounter.bank) {
          if (address === 0x95d7) return encounter.x;
          if (address === 0x95d8) return encounter.y;
        }
        return read(address);
      };
      let captured;
      for (let f=0; f<700; f++) {
        if (f%12 === 0) await checkpoint();
        if (f === 90) {
          ram[0x74] = 16 | encounter.area;
          ram[0x24] = encounter.bank+1;
          ram[0x1e] = 1;
          ram[0x1d] = 0;
        }
        nes.frame();
        // The settled area intro shows the boss before Samus or projectiles overlap it.
        if (ram[0x23] !== encounter.bank || ram[0x1e] !== 9 ||
            ram[0x50] !== encounter.x || ram[0x4f] !== encounter.y) continue;
        const image = encounter.bank === 3 ? brain(nes) : smallBoss(nes);
        if (matchesFrame(image,frame,nes.ppu.imgPalette[0])) {
          captured = {...image,name:encounter.name,palettes:paletteRegisters(image,nes.ppu)};
          break;
        }
      }
      if (!captured) throw Error("Could not verify "+encounter.name+" against the rendered room.");
      images.push(captured);
    }
    return images;
  }
  return Object.freeze({supports,extract,matchesFrame,paletteRegisters});
})();
