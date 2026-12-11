// Sprite tiles, draw order, flips and palette indices observed in the opening scenes.
// Each offset addresses an unheadered cartridge payload. The browser reads the pixels.
const ForgeNESLayouts = (() => {
  const scenes = {
    dw1: [
      ["Hero", 16, 16, [[0, 53, 48, 18]], [[0x12250,8,8,0,0], [0x12240,0,8,0,0], [0x12210,8,0,0,0], [0x12200,0,0,0,0]]],
      ["King Lorik", 16, 16, [[0, 53, 48, 7]], [[0x12760,8,8,0,0], [0x12740,0,8,0,0], [0x12720,8,0,0,0], [0x12700,0,0,0,0]]],
      ["Tantegel guard", 16, 16, [[0, 53, 48, 0]], [[0x12830,8,8,0,0], [0x12810,0,8,0,0], [0x12680,8,0,64,0], [0x127d0,0,0,0,0]]],
    ],
    dw2: [
      ["Princess of Moonbrooke", 16, 16, [[0, 54, 48, 19]], [[0x2463,8,8,0,0], [0x2443,0,8,0,0], [0x2473,8,0,0,0], [0x2453,0,0,0,0]]],
      ["King of Moonbrooke", 16, 16, [[0, 54, 48, 23]], [[0x911,8,8,0,0], [0x8f1,0,8,0,0], [0x921,8,0,0,0], [0x901,0,0,0,0]]],
      ["Moonbrooke soldier", 16, 16, [[0, 54, 48, 19]], [[0x55b,8,8,0,0], [0x53b,0,8,0,0], [0x56b,8,0,0,0], [0x54b,0,0,0,0]]],
    ],
    dw3: [
      ["Hero’s mother", 16, 16, [[0, 54, 21, 3]], [[0x218f0,8,8,64,0], [0x21900,0,8,64,0], [0x218b0,8,0,64,0], [0x218a0,0,0,0,0]]],
      ["Hero’s grandfather", 16, 16, [[0, 54, 48, 27]], [[0x21ad0,8,8,0,0], [0x21ac0,0,8,0,0], [0x21a80,8,0,0,0], [0x21ab0,0,0,0,0]]],
    ],
    dw4: [
      ["Ragnar McRyan", 16, 16, [[0, 48, 36, 19]], [[0x37b54,8,8,0,0], [0x37b44,0,8,0,0], [0x37b34,8,0,0,0], [0x37b24,0,0,0,0]]],
      ["King of Burland", 16, 16, [[0, 48, 23, 38]], [[0x38787,8,8,0,0], [0x38777,0,8,0,0], [0x38767,8,0,64,0], [0x38767,0,0,0,0]]],
      ["Royal soldier", 16, 16, [[0, 48, 18, 25]], [[0x38ec7,8,8,0,0], [0x38eb7,0,8,0,0], [0x38ea7,8,0,64,0], [0x38ea7,0,0,0,0]]],
    ],
    cv3: [
      ["Trevor Belmont", 16, 32, [[0, 8, 38, 55]], [[0x40060,0,16,64,0], [0x40070,0,24,64,0], [0x40000,8,0,64,0], [0x40010,8,8,64,0], [0x40020,0,0,64,0], [0x40030,0,8,64,0], [0x40040,8,16,64,0], [0x40050,8,24,64,0]]],
      ["Brazier", 16, 32, [[0, 15, 34, 52], [0, 15, 22, 37]], [[0x50180,0,16,0,0], [0x50190,0,24,0,0], [0x50160,8,0,64,1], [0x50170,8,8,64,1], [0x50160,0,0,0,1], [0x50170,0,8,0,1], [0x50180,8,16,64,0], [0x50190,8,24,64,0]]],
    ],
    crys: [
      ["Hero", 16, 26, [[0, 54, 20, 15]], [[0x503e0,8,18,64,0], [0x503e0,0,18,0,0], [0x50210,8,16,0,0], [0x50200,0,16,0,0], [0x50010,8,8,0,0], [0x50000,0,8,0,0], [0x501b0,8,0,0,0], [0x501a0,0,0,0,0]]],
    ],
  };
  return Object.fromEntries(Object.entries(scenes).map(([game,poses])=>[game,(rom,add)=>{
    for(const [name,w,h,colors,layout] of poses){
      const palettes=colors.map(bank=>bank.map(i=>ForgeCore.NES[i]));
      const parts=layout.map(([offset,x,y,flip,pal])=>({
        indices:ForgeExplorerCore.tile(rom,offset,"Nes2"),x,y,fx:!!(flip&64),fy:!!(flip&128),
        palette:palettes[pal],transparent:true
      }));
      add(name==="Brazier"?"Objects":"Characters",name,()=>{
        const pose=ForgeExplorerCore.compose(parts,Math.ceil(w/8)*8,Math.ceil(h/8)*8);
        return ForgeNESBossCore.crop(pose,{x:0,y:0,w,h},{trim:true});
      });
    }
  }]));
})();
