'use strict';
const ForgeCross = (function cross(C){
"use strict";
const profiles={
z1:{game:"Zelda1",name:"The Legend of Zelda",nes:true,formats:["Nes2"],note:"Capture decoded CHR-RAM tiles and sprite palette from the emulator. Do not assume CHR-ROM."},
z2:{game:"Zelda2",name:"Zelda II",nes:true,formats:["Nes2"],note:"Capture decoded PPU pattern tiles, observed tile order and palette. Verify mapper and ROM revision separately."},
m1:{game:"Metroid",name:"Metroid",nes:true,formats:["Nes2"],note:"Capture decoded PPU pattern tiles and actual sprite palette. Verify mapper and ROM revision separately."},
alttp:{game:"Alttp",name:"A Link to the Past",nes:false,formats:["Snes2","Snes4"],note:"Capture decoded VRAM tiles and CGRAM palette; cartridge graphics may be compressed."},
sm:{game:"SuperMetroid",name:"Super Metroid",nes:false,formats:["Snes2","Snes4"],note:"Capture decoded VRAM tiles and CGRAM palette, including the observed sprite layout and flips."}
};
const catalog={
z1:["wooden-sword","white-sword","magical-sword","blue-candle","red-candle","bow","raft","ladder","whistle","power-bracelet","magical-key","bombs-4","boomerang","magical-boomerang","blue-ring","red-ring","magical-rod","book-of-magic","letter","bait","blue-potion","red-potion","magical-shield","key","compass","map","heart-container","heart","triforce","clock","fairy"],
z2:["candle","handy-glove","raft","boots","flute","cross","hammer","magical-key","sword","shield","trophy","mirror","water-of-life","child","key","p-bag","magic-container","heart-container","blue-jar","red-jar","1-up-doll","shield-spell","jump-spell","life-spell","fairy-spell","fire-spell","reflect-spell","spell-spell","thunder-spell","down-thrust","up-thrust","crystal"],
m1:["morph-ball","bombs","long-beam","ice-beam","wave-beam","varia-suit","high-jump-boots","screw-attack","missile","energy-tank"],
alttp:["hookshot","hammer","lamp","flippers","book","fire-rod","ice-rod","mirror","boots","fighter-sword","master-sword","tempered-sword","golden-sword","bombs-3","bow","silver-arrows","blue-boomerang","red-boomerang","mushroom","magic-powder","bombos","ether","quake","shovel","flute","bug-net","bottle","cane-of-somaria","cane-of-byrna","magic-cape","moon-pearl","power-glove","titans-mitt","fighter-shield","fire-shield","mirror-shield","blue-mail","red-mail","half-magic","small-magic","red-potion","green-potion","blue-potion","bee","good-bee","fairy","heart-container","piece-of-heart","heart","small-key","big-key","compass","map","green-pendant","blue-pendant","red-pendant","crystal","triforce-piece"],
sm:["morph-ball","bombs","charge-beam","ice-beam","wave-beam","spazer","plasma-beam","varia-suit","gravity-suit","high-jump-boots","space-jump","screw-attack","speed-booster","grappling-beam","x-ray-scope","spring-ball","missile","super-missile","power-bomb","energy-tank","reserve-tank","hyper-beam"]
};
// Standalone titles in Rando Hub's roll-games.js and open-rom.js. Stable Hub IDs
// namespace editable artwork. Named ROM decoding is revision-specific.
const crossIds = Object.keys(profiles);
const snesTitles = [
  ["tq", "Zelda: Third Quest", "wooden-sword boomerang bow raft ladder"],
  ["ff6", "Final Fantasy VI", "magicite potion phoenix-down"],
  ["ff4", "Final Fantasy IV", "crystal package sand-ruby magma-key"],
  ["ff5", "Final Fantasy V", "potion phoenix-down tent"],
  ["ffmq", "Final Fantasy Mystic Quest", "elixir wither-seed multi-key"],
  ["ct", "Chrono Trigger", "pendant gate-key bent-hilt bent-sword"],
  ["som", "Secret of Mana", "sword spear whip axe bow boomerang javelin glove"],
  ["smrpg", "Super Mario RPG", "mushroom flower-tab frog-coin"],
  ["smw", "Super Mario World", "super-mushroom fire-flower cape-feather starman 1-up-mushroom"],
  ["iog", "Illusion of Gaia", "red-jewel herbs crystal-ring"],
  ["sb", "Soul Blazer", "soul-blade dream-rod medical-herb"],
  ["terra", "Terranigma", "crystal-spear magirock small-bulb"],
  ["eb", "EarthBound", "sound-stone franklin-badge bicycle"],
  ["cvdx", "Castlevania: Dracula X", "axe dagger holy-water cross"],
  ["mm7", "Mega Man 7", "freeze-cracker thunder-bolt rush-jet"],
  ["mmx", "Mega Man X", "shotgun-ice storm-tornado heart-tank sub-tank"],
  ["mmx2", "Mega Man X2", "crystal-hunter bubble-splash heart-tank sub-tank"],
  ["mmx3", "Mega Man X3", "acid-burst frost-shield heart-tank sub-tank"],
];
const nesTitles = [
  ["smb1", "Super Mario Bros.", "super-mushroom 1-up-mushroom fire-flower super-star coin fireball"],
  ["smb2", "Super Mario Bros. 2", "mushroom 1-up-mushroom vegetable pow-block bomb key cherry heart coin magic-potion super-star"],
  ["smb3", "Super Mario Bros. 3", "super-mushroom 1-up-mushroom fire-flower super-leaf super-star frog-suit tanooki-suit hammer-suit p-wing magic-whistle music-box cloud anchor hammer coin fireball"],
  ["ff1", "Final Fantasy", "lute crown crystal herb key tnt adamant slab ruby rod floater chime tail cube bottle oxyale canoe"],
  ["glr", "The Guardian Legend", "laser-saber fireball enemy-eraser"],
  ["bm", "Blaster Master", "hyper-crusher crusher-beam hover"],
  ["crys", "Crystalis", "sword-of-wind sword-of-fire sword-of-water sword-of-thunder"],
  ["dw1", "Dragon Warrior", "rainbow-drop staff-of-rain silver-harp"],
  ["dw2", "Dragon Warrior II", "silver-key golden-key watergate-key"],
  ["dw3", "Dragon Warrior III", "thiefs-key magic-key final-key"],
  ["dw4", "Dragon Warrior IV", "zenithian-sword zenithian-shield zenithian-helm"],
  ["cv1", "Castlevania", "dagger axe holy-water stopwatch"],
  ["cv2", "Castlevania II: Simon’s Quest", "holy-water oak-stake red-crystal"],
  ["cv3", "Castlevania III: Dracula’s Curse", "dagger axe holy-water stopwatch"],
  ["mm1", "Mega Man", "rolling-cutter thunder-beam ice-slasher"],
  ["mm2", "Mega Man 2", "atomic-fire air-shooter leaf-shield"],
  ["mm3", "Mega Man 3", "needle-cannon magnet-missile shadow-blade"],
  ["mm4", "Mega Man 4", "flash-stopper rain-flush pharaoh-shot"],
  ["mm5", "Mega Man 5", "gravity-hold crystal-eye star-crash"],
  ["mm6", "Mega Man 6", "flame-blast blizzard-attack plant-barrier"],
];
for (const [nes, titles] of [[false, snesTitles], [true, nesTitles]]) {
  for (const [id, name, items] of titles) {
    profiles[id] = {game: id, name, nes, formats: nes ? ["Nes2"] : ["Snes2","Snes4"],
      note: "Use ROM Explorer for tiles and saved layouts, or import an emulator capture."};
    catalog[id] = items.split(" ");
  }
}
// Items Rando Forge can't write into the game's ROM: they're for artwork (sheets, drafts, exports) only, and why.
const artOnly={
 z2:{"shield-spell":"Spells are taught by the wise men in the towns and only show up as words in the magic menu, so the ROM has no picture for them. Draw one here for trackers, maps and other artwork.","jump-spell":"Spells are taught by the wise men in the towns and only show up as words in the magic menu, so the ROM has no picture for them. Draw one here for trackers, maps and other artwork.","life-spell":"Spells are taught by the wise men in the towns and only show up as words in the magic menu, so the ROM has no picture for them. Draw one here for trackers, maps and other artwork.","fairy-spell":"Spells are taught by the wise men in the towns and only show up as words in the magic menu, so the ROM has no picture for them. Draw one here for trackers, maps and other artwork.","fire-spell":"Spells are taught by the wise men in the towns and only show up as words in the magic menu, so the ROM has no picture for them. Draw one here for trackers, maps and other artwork.","reflect-spell":"Spells are taught by the wise men in the towns and only show up as words in the magic menu, so the ROM has no picture for them. Draw one here for trackers, maps and other artwork.","spell-spell":"Spells are taught by the wise men in the towns and only show up as words in the magic menu, so the ROM has no picture for them. Draw one here for trackers, maps and other artwork.","thunder-spell":"Spells are taught by the wise men in the towns and only show up as words in the magic menu, so the ROM has no picture for them. Draw one here for trackers, maps and other artwork.","down-thrust":"The sword moves are taught by the knights in Mido and Kasuto and are never shown as an item, so the ROM has no picture for them. Draw one here for trackers, maps and other artwork.","up-thrust":"The sword moves are taught by the knights in Mido and Kasuto and are never shown as an item, so the ROM has no picture for them. Draw one here for trackers, maps and other artwork.",crystal:"Each palace's crystal is drawn from that palace's own graphics when Link sets it in the statue, which Rando Forge doesn't read yet, so there's no ROM picture to replace. One picture covers all six palaces: the trackers show each palace's number with it.",
  sword:"Link starts Zelda II already holding his sword, so the game never shows it as an item: it's drawn as part of Link. There's no item picture in the ROM to replace.",
  shield:"Link starts Zelda II already holding his shield, so the game never shows it as an item: it's drawn as part of Link. There's no item picture in the ROM to replace.",
  mirror:"The mirror is found by searching under a table in Saria and never appears on screen, so the ROM has no item picture for it."},
 alttp:{"silver-arrows":"In the original game the silver arrows are an upgrade from the fairy at the pyramid, not a pickup, and the randomizer's silver-arrows item is past the item picture table Rando Forge reads, so there's no ROM picture to replace yet.",
  "half-magic":"Half magic is handed over in a scene rather than picked up, and its item number is past the 76 items in the picture table Rando Forge reads.",
  "triforce-piece":"Triforce pieces only exist in randomizer modes like Triforce Hunt. The original ROM has no picture for them."},
 sm:{"hyper-beam":"Hyper Beam is a Rando Hub add-on, not one of Super Metroid's own items. Its picture comes from your Rando Forge artwork file instead of the ROM."}};
const artNote=(g,id)=>artOnly[g]?.[id]||"";
// The items Rando Cross can already grant at run time (the catalogue above grew past these for artwork).
const runtime={z1:["wooden-sword","white-sword","magical-sword","blue-candle","red-candle","bow","raft","ladder","whistle","power-bracelet","magical-key","bombs-4"],alttp:["hookshot","hammer","lamp","flippers","book","fire-rod","ice-rod","mirror","boots","fighter-sword","master-sword","tempered-sword","golden-sword","bombs-3"]};
// These native artwork IDs also have sheet slots. Runtime grants use the original catalog.
const nativePickups={
 z1:{"rupee-1":0x18,"rupees-5":0x0f,arrow:0x08,"silver-arrow":0x09},
 alttp:{"rupee-1":0x34,"rupees-5":0x35,"rupees-20":0x36,"rupees-50":0x41,"rupees-100":0x40,"rupees-300":0x46,arrow:0x43,"arrows-10":0x44,"bomb-1":0x27,"bombs-10":0x31}
};
for(const [game,pickups] of Object.entries(nativePickups))catalog[game].push(...Object.keys(pickups));
const ids=Object.keys(profiles),displays=["pickup","ground","inventory","tracker"],verifiedCatalog=(g,id)=>(g==="z1"||g==="alttp")&&(id===undefined||runtime[g].includes(id)),validId=id=>typeof id==="string"&&/^[a-z0-9][a-z0-9._-]{0,99}$/.test(id),hash=h=>typeof h==="string"&&/^[a-f0-9]{64}$/.test(h),key=p=>JSON.stringify([p.sourceGame,p.item,p.targetGame,p.display]);
function project(p){return !!p&&p.schema===2&&Object.hasOwn(profiles,p.sourceGame)&&Object.hasOwn(profiles,p.targetGame)&&validId(p.item)&&displays.includes(p.display)&&C.check(p.sprite)&&p.sprite.nes===profiles[p.targetGame].nes}
function batch({sourceGame,item,display,w,h,colors,multi}){if(!Object.hasOwn(profiles,sourceGame)||!validId(item)||!displays.includes(display))throw Error("Choose a valid source item ID and display variant");return crossIds.map(targetGame=>({schema:2,sourceGame,item,targetGame,display,sprite:C.convert(colors,w,h,profiles[targetGame].nes,multi&&profiles[targetGame].nes),review:"draft"}))}
function coverage(items){const index=new Map(items.filter(project).map(p=>[key(p),p]));return crossIds.map(source=>({source,items:catalog[source].map(item=>({item,destinations:crossIds.map(target=>{const v=index.get(key({sourceGame:source,item,targetGame:target,display:"pickup"}));return {target,status:!v?"missing":v.review==="approved"?"approved":"draft"}})}))}))}
function captureMetadata(p){const c=p.capture;return c&&c.sourceGame===p.sourceGame&&c.item===p.item&&hash(c.rom_sha256)&&hash(c.dump_sha256)&&profiles[p.sourceGame]?.formats.includes(c.format)?{rom_sha256:c.rom_sha256,dump_sha256:c.dump_sha256,format:c.format,verification:"recorded capture provenance; reverify local files before use"}:null}
function pack(items,approvedOnly=true){const map=new Map();for(const p of items){if(!project(p)||approvedOnly&&p.review!=="approved")continue;map.set(key(p),p)}return {format:"rando-cross-sprite-pack",version:1,verification:"visual review only; no ROM placement or runtime verification",items:[...map.values()].sort((a,b)=>key(a).localeCompare(key(b))).map(p=>({recipient:profiles[p.sourceGame].game,item_id:p.item,destination:profiles[p.targetGame].game,display:p.display,format:p.sprite.nes?"Nes2":"Snes4",width_tiles:p.sprite.w/8,height_tiles:p.sprite.h/8,tiles:[...C.encode(p.sprite)],palette_bytes:[...C.paletteBytes(p.sprite)],palette_banks:p.sprite.banks.slice(),rgba:p.sprite.pixels.flatMap((n,i)=>{const t=Math.floor(Math.floor(i/p.sprite.w)/8)*(p.sprite.w/8)+Math.floor((i%p.sprite.w)/8);return n?[...C.rgb(p.sprite.palettes[p.sprite.banks[t]][n]),255]:[0,0,0,0]}),review:p.review==="approved"?"approved":"draft",catalog_id_verified:verifiedCatalog(p.sourceGame,p.item),...(p.sourceGame==="sm"&&p.item==="hyper-beam"?{custom_item:{namespace:"rando-hub",native_item_code:0xf710,addon:"hyper-beam",runtime_placement:"not verified"}}:{}),source_capture:captureMetadata(p),layout:"8x8 row-major; index 0 transparent"}))}}
function romPayload(g,rom){if(!Object.hasOwn(profiles,g)||!(rom instanceof Uint8Array))throw Error("Invalid ROM input");const nes=profiles[g].nes,ines=rom.length>=16&&rom[0]===78&&rom[1]===69&&rom[2]===83&&rom[3]===26;if(nes){if(!ines||rom.length<16+16384)throw Error("Expected an iNES ROM");return rom}if(ines||rom.length<32768)throw Error("Expected an SNES ROM");return rom.length%1024===512?rom.subarray(512):rom}
function capture(spec,dump,romHash,dumpHash){if(!spec||spec.version!==1||!hash(spec.rom_sha256)||!hash(spec.dump_sha256)||romHash!==spec.rom_sha256||dumpHash!==spec.dump_sha256)throw Error("Capture or ROM SHA-256 mismatch");const g=ids.find(k=>profiles[k].game===spec.game);if(!g||!profiles[g].formats.includes(spec.format)||!validId(spec.item_id))throw Error("Invalid game, item ID or format");const planes=spec.format==="Snes4"?4:2,stride=planes*8,wt=spec.width_tiles,ht=spec.height_tiles;if(!(dump instanceof Uint8Array)||!dump.length||dump.length>65536||dump.length%stride)throw Error("Capture must be tile aligned and at most 64 KiB");if(![wt,ht].every(n=>Number.isInteger(n)&&n>=1&&n<=8)||!Array.isArray(spec.tiles)||spec.tiles.length!==wt*ht)throw Error("Invalid tile dimensions or layout");if(!Array.isArray(spec.palette)||spec.palette.length!==(1<<planes)||!spec.palette.every((p,i)=>Array.isArray(p)&&p.length===4&&p.every(n=>Number.isInteger(n)&&n>=0&&n<=255)&&p[3]===(i?255:0)))throw Error("Invalid captured RGBA palette");const w=wt*8,h=ht*8,rgba=new Uint8ClampedArray(w*h*4);spec.tiles.forEach((t,i)=>{if(!t||!Number.isInteger(t.index)||t.index<0||t.index>=dump.length/stride||typeof t.flip_x!=="boolean"||typeof t.flip_y!=="boolean")throw Error("Invalid tile index or flip");const tx=i%wt,ty=Math.floor(i/wt),base=t.index*stride;for(let y=0;y<8;y++)for(let x=0;x<8;x++){let n=0;const sy=t.flip_y?7-y:y,sx=t.flip_x?7-x:x;for(let p=0;p<planes;p++){const at=spec.format==="Nes2"?p*8+sy:(p>>1)*16+sy*2+(p&1);n|=((dump[base+at]>>(7-sx))&1)<<p}rgba.set(n?spec.palette[n]:[0,0,0,0],((ty*8+y)*w+tx*8+x)*4)}});return {sourceGame:g,item:spec.item_id,w,h,rgba}}

function makeSpec({sourceGame,item,format,wt,ht,layout,paletteBytes,romHash,dumpHash,dump}){if(!Object.hasOwn(profiles,sourceGame)||!profiles[sourceGame].formats.includes(format)||!validId(item))throw Error("Choose a valid item and source format for this game");if(![wt,ht].every(n=>Number.isInteger(n)&&n>=1&&n<=8))throw Error("Capture dimensions must be 1–8 tiles per axis");const planes=format==="Snes4"?4:2,count=1<<planes,stride=planes*8;if(!(paletteBytes instanceof Uint8Array)||paletteBytes.length!==(format==="Nes2"?count:count*2))throw Error("Palette must contain exactly "+(format==="Nes2"?count:count*2)+" bytes");if(format==="Nes2"&&paletteBytes.some(n=>n>63))throw Error("NES palette entries must be $00–$3F");const tiles=String(layout).trim().split(/[\s,]+/).filter(Boolean).map(token=>{const m=/^(0x[0-9a-f]+|\d+)(h?v?|vh)$/i.exec(token);if(!m)throw Error("Invalid tile entry "+token+"; use 0, 1h, 2v, 3hv");return {index:Number(m[1]),flip_x:m[2].toLowerCase().includes("h"),flip_y:m[2].toLowerCase().includes("v")}});if(tiles.length!==wt*ht)throw Error("Provide exactly "+wt*ht+" row-major tile entries");const palette=Array.from({length:count},(_,i)=>{const c=format==="Nes2"?C.NES[paletteBytes[i]]:C.fromWord((paletteBytes[i*2]|paletteBytes[i*2+1]<<8)&0x7fff);return [...C.rgb(c),i?255:0]});const spec={version:1,game:profiles[sourceGame].game,item_id:item,rom_sha256:romHash,dump_sha256:dumpHash,format,width_tiles:wt,height_tiles:ht,tiles,palette};capture(spec,dump,romHash,dumpHash);return spec}
return {crossIds,profiles,catalog,nativePickups,artOnly,artNote,ids,displays,verifiedCatalog,validId,key,project,batch,coverage,pack,romPayload,capture,captureMetadata,makeSpec}})(ForgeCore);
