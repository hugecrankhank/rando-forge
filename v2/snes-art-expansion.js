// Read-only, revision-bound cartridge artwork. Original format readers and
// location/layout metadata; no ROM bytes, artwork, emulator or Aseprite code.
// See tests/snes-art-expansion/README.md for references and verification.
const ForgeSNESArt = (() => {
  const C = ForgeExplorerCore, F = ForgeCore;
  const checkRange = (b, at, n) => {
    if (!(b instanceof Uint8Array) || !Number.isInteger(at) || !Number.isInteger(n) || at < 0 || n < 0 || at + n > b.length)
      throw Error("Graphic source outside cartridge");
  };
  function u16(b, at) { checkRange(b, at, 2); return b[at] | b[at + 1] << 8; }
  function u24(b, at) { checkRange(b, at, 3); return b[at] | b[at + 1] << 8 | b[at + 2] << 16; }
  function loROM(address) {
    if (!Number.isInteger(address) || address < 0 || address > 0xffffff || (address & 0xffff) < 0x8000) throw Error("Invalid LoROM pointer");
    return ((address >>> 16) & 0x7f) * 0x8000 + (address & 0x7fff);
  }
  function hiROM(address) {
    if (address < 0xc00000 || address > 0xffffff) throw Error("Invalid HiROM pointer");
    return address - 0xc00000;
  }
  function nativePalette(r, size, ranges) {
    const out = Array(size).fill(0);
    for (const [start, offset, length] of ranges) {
      if (start < 0 || start + length > size) throw Error("Invalid palette slice");
      checkRange(r, offset, length * 2);
      for (let i = 0; i < length; i++) out[start + i] = F.fromWord(u16(r, offset + i * 2));
    }
    return out;
  }
  // Capcom X2 compressed stream: MSB-first flags, literal bytes or a 6-bit
  // repeat count and a 10-bit backward distance. Output length is in the ROM's
  // directory, not in the stream.
  function x2Lz(r, at, size) {
    if (!Number.isInteger(size) || size < 1 || size > 65536) throw Error("Invalid X2 graphic length");
    const out = new Uint8Array(size);
    let pos = 0;
    const read = () => { checkRange(r, at, 1); return r[at++]; };
    while (pos < size) {
      const flags = read();
      for (let bit = 7; bit >= 0 && pos < size; bit--) {
        if (!(flags & 1 << bit)) { out[pos++] = read(); continue; }
        const command = read(), count = command >>> 2, distance = ((command & 3) << 8) | read();
        if (!count || !distance || distance > pos || count > size - pos) throw Error("Invalid X2 graphic copy");
        for (let k = 0; k < count; k++, pos++) out[pos] = out[pos - distance];
      }
    }
    return out;
  }
  // X1 packs eight output bytes per mask. Zero bits repeat the supplied
  // constant, set bits consume literal bytes. Bound both source and output.
  function x1Rle(r, at, size) {
    if (!Number.isInteger(size) || size < 8 || size > 65536 || size % 8) throw Error("Invalid X1 graphic length");
    const result = new Uint8Array(size);
    let position = 0;
    const read = () => { checkRange(r, at, 1); return r[at++]; };
    while (position < size) {
      const mask = read(), fill = read();
      for (let bit = 7; bit >= 0; bit--) result[position++] = (mask & (1 << bit)) ? read() : fill;
    }
    return result;
  }
  // Independently checked directories in the pinned US cartridge revisions.
  // X1's first entry is not a usable cartridge graphics pointer.
  const capcomDirectory = {
    mmx:[0x376f4,169,1], mmx2:[0x37a01,165,0],
    mmx3:[0x37732,221,0], mm7:[0xe993,184,0]
  };
  function capcomBank(game, r, id) {
    const [start,count,min] = capcomDirectory[game];
    if (!Number.isInteger(id) || id < min || id >= count) throw Error("Unknown Capcom graphic bank");
    const row = start + id * 5, length = u16(r,row + 3);
    if (!length || length % 32) throw Error("Capcom record is not a tile bank");
    const address = u24(r,row), at = game === "mm7" ? hiROM(address) : loROM(address);
    return game === "mmx" ? x1Rle(r,at,length) : x2Lz(r,at,length);
  }
  // LC_LZ2: short/extended commands, literal/fill/sequence/absolute copy.
  // The SMW bank directory supplies a fixed expected output size.
  function smwLz(r, at, size) {
    if (!Number.isInteger(size) || size < 1 || size > 65536) throw Error("Invalid SMW graphic length");
    const out = new Uint8Array(size);
    let pos = 0;
    const read = () => { checkRange(r, at, 1); return r[at++]; };
    while (true) {
      const cmd = read();
      if (cmd === 255) {
        if (pos !== size) throw Error("Incomplete SMW graphic");
        return out;
      }
      let kind = cmd >>> 5, count = (cmd & 31) + 1;
      if (kind === 7) { kind = (cmd >>> 2) & 7; count = (((cmd & 3) << 8) | read()) + 1; }
      if (kind > 4 || count > size - pos) throw Error("Invalid SMW graphic command");
      let a = 0, b = 0, from = 0;
      if (kind === 4) { from = read() << 8 | read(); if (from >= pos) throw Error("Invalid SMW graphic copy"); }
      else if (kind) { a = read(); if (kind === 2) b = read(); }
      for (let k = 0; k < count; k++) {
        out[pos++] = kind === 0 ? read() : kind === 1 ? a : kind === 2 ? (k & 1 ? b : a) :
          kind === 3 ? (a + k) & 255 : out[from + k];
      }
    }
  }
  function smwBank(r, id) {
    if (id === 0x32) return smwLz(r, 0x40000, 23808); // special player 4bpp file
    if (!Number.isInteger(id) || id < 0 || id >= 0x28) throw Error("Unknown SMW sprite graphic bank");
    const address = r[0x3992 + id] | r[0x39c4 + id] << 8 | r[0x39f6 + id] << 16;
    return smwLz(r, loROM(address), 3072);
  }
  // CT packet LZ: initial segment length, fixed-width relative distances,
  // continuation byte and packet boundary. Literal/backreference flags are LSB-first.
  function ctLz(r, start, limit = 65536) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 65536) throw Error("Invalid CT graphic limit");
    let p = start + 2, end = p + u16(r, start);
    checkRange(r, end, 1);
    const width = r[end] >= 0xc0 ? 11 : 12, mask = (1 << width) - 1, out = new Uint8Array(limit);
    let pos = 0, commands = 8;
    const put = value => { if (pos === limit) throw Error("CT graphic exceeds limit"); out[pos++] = value; };
    const read = () => { if (p >= end) throw Error("Truncated CT graphic packet"); return r[p++]; };
    while (true) {
      if (p === end) {
        commands = r[p++] & 63;
        if (!commands) return out.slice(0, pos);
        const next = start + u16(r, p); p += 2;
        if (next <= p) throw Error("Invalid CT packet boundary");
        checkRange(r, next, 1); end = next;
      }
      const flags = read(), count = flags === 0 ? 8 : commands;
      for (let bit = 0; bit < count; bit++) {
        if (bit >= 8 || !(flags & 1 << bit)) { put(read()); continue; }
        const pair = read() | read() << 8, distance = pair & mask, length = (pair >>> width) + 3;
        if (!distance || distance > pos) throw Error("Invalid CT graphic copy");
        for (let j = 0; j < length; j++) put(out[pos - distance]);
      }
      commands = 8;
    }
  }

  function compose(parts, opaque = false) {
    if (!parts.length) throw Error("No sprite tiles");
    const x = Math.min(...parts.map(p => p.x)), y = Math.min(...parts.map(p => p.y));
    const w = Math.ceil((Math.max(...parts.map(p => p.x + 8)) - x) / 8) * 8;
    const h = Math.ceil((Math.max(...parts.map(p => p.y + 8)) - y) / 8) * 8;
    const image = C.compose(parts.map(p => ({...p, x:p.x - x, y:p.y - y, transparent:!opaque})), w, h);
    if (!image.rgba.some((v,i) => (i & 3) === 3 && v)) throw Error("Empty sprite pose");
    return opaque ? image : ForgeNESBossCore.crop(image, {x:0,y:0,w,h}, {trim:true});
  }

  // Terranigma streams declare the output length and start with a literal.
  // MSB-first control bits select literal, short or long overlapping copies.
  // Verify all source and destination bounds and the explicit end marker.
  function terraLz(r, at) {
    checkRange(r, at, 4);
    if (r[at] !== 0) throw Error("Invalid Terranigma graphic header");
    const size = u16(r, at + 1);
    if (!size) throw Error("Invalid Terranigma graphic length");
    const out = new Uint8Array(size);
    out[0] = r[at + 3]; at += 4;
    let pos = 1, flags = 0, mask = 0;
    const read = () => { checkRange(r, at, 1); return r[at++]; };
    const bit = () => {
      if (mask === 0) { flags = read(); mask = 128; }
      const value = (flags & mask) !== 0; mask >>>= 1; return value;
    };
    while (true) {
      if (bit()) {
        if (pos === size) throw Error("Terranigma graphic overflow");
        out[pos++] = read(); continue;
      }
      let distance, count;
      if (bit()) {
        const high = read(), low = read();
        distance = 8192 - ((high << 5) | (low >>> 3));
        count = low & 7;
        if (count) count += 2;
        else {
          count = read();
          if (count === 0) {
            if (pos !== size) throw Error("Incomplete Terranigma graphic");
            return out;
          }
          count++;
        }
      } else {
        count = Number(bit()) * 2 + Number(bit()) + 2;
        distance = 256 - read();
      }
      if (distance > pos || count > size - pos) throw Error("Invalid Terranigma graphic copy");
      for (let i = 0; i < count; i++, pos++) out[pos] = out[pos - distance];
    }
  }

  function layouts(game, r, add) {
    const cache = new Map(), readBank = id => {
      if (!cache.has(id)) cache.set(id, game === "smw" ? smwBank(r,id) : game === "terra" ? terraLz(r,id) : capcomBank(game,r,id));
      return cache.get(id);
    };
    for (const recipe of ForgeSNESLayouts[game]) {
      const palettes = recipe.paletteSlices.map(p => nativePalette(r, p.size, p.ranges));
      const parts = recipe.parts.map(([x,y,bank,at,flags,pal,format]) => {
        const b = bank === -1 ? r : readBank(bank), offset = bank === -1 ? at : at * C.stride[format];
        const indices = C.tile(b, offset, format).map(v => recipe.paletteSlices[pal].mask?.includes(v) ? 0 : v);
        if (indices.some(v => v >= palettes[pal].length)) throw Error("Unmapped sprite color");
        return {x,y,indices,palette:palettes[pal],fx:!!(flags & 1),fy:!!(flags & 2)};
      });
      const pose = compose(parts, recipe.opaque === true);
      add(recipe.group, recipe.label, () => ({...pose, rgba:pose.rgba.slice()}));
    }
  }

  // Chrono's first seven records are playable characters; enemy descriptors
  // are ten bytes. Assembly words select 8x8 source tiles; signed coordinates
  // place their 16x16 cells. Supported size classes 0–2 have distinct layouts.
  function ctPose(r, kind, id, frame = 0, cache = new Map()) {
    if (!Number.isInteger(id) || id < 0 || id >= (kind === "pc" ? 7 : 251) ||
        !Number.isInteger(frame) || frame < 0 || frame > 31 || !["pc","enemy"].includes(kind))
      throw Error("Invalid Chrono sprite descriptor");
    const rec = kind === "pc" ? 0x24f000 + id * 5 : 0x24f600 + id * 10;
    checkRange(r, rec, 5);
    const [gfx,assembly,pal,,info] = r.subarray(rec,rec + 5);
    const size = info & 3, groups = [4,8,12][size], columns = [8,16,8][size];
    if (!groups) throw Error("Unverified Chrono sprite size class");
    const direct = kind === "pc" || id >= 248;
    const src = hiROM(u24(r,0x242000 + gfx * 3));
    const table = hiROM(u24(r,0x242300 + assembly * 3));
    const nextPtr = (base, ptr) => {
      let end = r.length;
      for (let i = 0; i < 256; i++) {
        const candidate = u24(r,base + i * 3) - 0xc00000;
        if (candidate > ptr && candidate < end) end = candidate;
      }
      return end;
    };
    const key = (direct ? "raw" : "lz") + gfx;
    if (!cache.has(key)) cache.set(key, direct ? r.subarray(src,nextPtr(0x242000,src)) : ctLz(r,src));
    const data = cache.get(key), start = table + frame * groups * 10;
    if (start + groups * 10 > nextPtr(0x242300,table)) throw Error("Chrono frame exceeds assembly region");
    checkRange(r,start,groups * 10);
    const palette = nativePalette(r,13,[[1,0x240000 + pal * 24,12]]), parts = [];
    const signed = n => n > 127 ? n - 256 : n;
    for (let g = 0; g < groups; g++) {
      const x = signed(r[start + groups * 8 + g * 2]), y = signed(r[start + groups * 8 + g * 2 + 1]);
      for (let q = 0; q < 4; q++) {
        const row = Math.floor(g / (columns / 2)) * 2 + Math.floor(q / 2), col = (g % (columns / 2)) * 2 + q % 2;
        const word = u16(r,start + (row * columns + col) * 2), at = (word & 1023) * 32;
        const indices = C.tile(data,at,"Snes4");
        if (indices.some(v => v > 12)) throw Error("Chrono effect/weapon palette requires scene context");
        if (indices.some(Boolean)) parts.push({x:x+(q%2)*8,y:y+Math.floor(q/2)*8,indices,palette,fx:!!(word&0x4000),fy:!!(word&0x8000)});
      }
    }
    return compose(parts);
  }
  const ctCharacters = [["Crono",0],["Marle",0],["Lucca",0],["Robo",0],["Frog",0],["Ayla",1],["Magus",0]];
  // Curated, successfully assembled record IDs (not a blanket promise that
  // every enemy or multi-component encounter has one complete pose).
  const ctEnemies = [[0,"Nu"],[1,"Reptite"],[2,"Terrasaur"],[3,"Kilwala"],[4,"Krawlie"],[5,"Hench"],[12,"Blue Imp"],[13,"Green Imp"],[14,"Stone Imp"],[15,"Mud Imp"],[16,"Roly"],[17,"Poly"],[18,"Rolypoly"],[19,"Roly Rider"],[21,"Blue Eaglet"],[22,"Gold Eaglet"],[23,"Red Eaglet"],[25,"Avian Chaos"],[26,"Imp Ace"],[27,"Bantam Imp"],[28,"Gnasher"],[29,"Gnawer"],[38,"Fly Trap"],[39,"Meat Eater"],[40,"Man Eater"],[49,"Guard"],[50,"Sentry"],[51,"Free Lancer"],[52,"Outlaw"],[72,"Diablos"],[73,"Gargoyle"],[74,"Grimalkin"],[76,"T'pole"],[77,"Croaker"],[78,"Amphibite"],[79,"Bull Frog"],[82,"Scouter"],[83,"Flyclops"],[84,"Bugger"],[85,"Debugger"],[86,"Debuggest"],[93,"Shitake"],[94,"Hetake"],[95,"Rubble"],[113,"Goblin"],[114,"Ogre"],[121,"Winged Ape"],[122,"Cave Ape"],[125,"Beast"],[126,"Blue Beast"],[127,"Red Beast"],[134,"Rat"],[135,"Gremlin"],[136,"Runner"],[140,"Bug"],[141,"Beetle"]];
  const ctBosses = [[37,"Queen Zeal (human pose)"],[144,"Yakra"],[146,"Gato"],[149,"Golem (component)"],[153,"Masa and Mune"],[154,"Azala"],[155,"Nizbel"],[156,"Nizbel II"],[157,"Slash"],[159,"Flea"],[161,"Dalton"],[166,"Ozzie"],[168,"Great Ozzie"],[169,"Heckran"],[176,"Queen Zeal (head component)"],[179,"Zombor (component)"],[184,"Mega Mutant (component)"],[188,"Black Tyrano (head component)"],[189,"Rust Tyrano (head component)"],[190,"Mother Brain"],[192,"Atropos XR"],[199,"Yakra XIII"],[209,"Giga Gaia (component)"]];
  const ctIcons = ["Katana","Bow","Gun","Arm","Sword","Fist","Scythe","Helmet","Armor","Accessory"];
  function ct(r,add) {
    const cache = new Map();
    const pose = (group,label,kind,id,frame) => {
      const image = ctPose(r,kind,id,frame,cache);
      add(group,label,() => ({...image,rgba:image.rgba.slice()}));
    };
    ctCharacters.forEach(([label,frame],id) => pose("Characters",label,"pc",id,frame));
    ctEnemies.forEach(([id,label]) => pose("Enemies",label,"enemy",id,0));
    ctBosses.forEach(([id,label]) => pose("Bosses",label,"enemy",id,0));
    // The equipment-name record's leading character references the fixed 8x8
    // menu glyph table; these are shared equipment-type icons, not unique items.
    const pal = nativePalette(r,4,[[1,0x3f9c6a,3]]);
    ctIcons.forEach((label,i) => {
      const glyph = 0x20 + i;
      const indices = C.tile(r,0x3f8c60 + glyph * 16,"Snes2");
      const image = C.compose([{x:0,y:0,indices,palette:pal,transparent:true}],8,8);
      add("Equipment menu icons",label,() => ({...image,rgba:image.rgba.slice()}));
    });
  }
  return Object.freeze({ct, ...Object.fromEntries(["mmx","mmx2","mmx3","mm7","smw","cvdx","terra"].map(game=>[game,(r,add)=>layouts(game,r,add)])),
    ctPose,ctLz,terraLz,x1Rle,x2Lz,smwLz,loROM,hiROM});
})();
