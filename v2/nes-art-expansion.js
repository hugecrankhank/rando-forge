// Original local reconstruction of verified cartridge scenes.
const ForgeNESArtExpansion = (() => {
  function supports(game) { return Object.hasOwn(ForgeNESArtLayouts, game); }
  function add(game, rom, register) {
    if (!supports(game)) throw Error("No verified NES artwork profile");
    for (const recipe of ForgeNESArtLayouts[game]) {
      const palettes = recipe.colors.map(row => {
        if (row.length !== 4 || row.some(color => !Number.isInteger(color) || color < 0 || color > 63))
          throw Error("Invalid NES palette");
        return row.map(i => ForgeCore.NES[i]);
      });
      if (!recipe.parts.length) throw Error("Empty NES artwork layout");
      const parts = recipe.parts.map(([offset,x,y,flip,palette]) => {
        if (![x,y].every(v=>Number.isInteger(v)&&v>=0&&v<128) ||
            ![0,64,128,192].includes(flip) || !palettes[palette])
          throw Error("Invalid NES sprite layout");
        return {indices:ForgeExplorerCore.tile(rom,offset,"Nes2"),x,y,
          fx:!!(flip&64),fy:!!(flip&128),palette:palettes[palette],transparent:true};
      });
      const w = Math.ceil(Math.max(...parts.map(p=>p.x+8))/8)*8;
      const h = Math.ceil(Math.max(...parts.map(p=>p.y+8))/8)*8;
      const image = ForgeNESBossCore.crop(ForgeExplorerCore.compose(parts,w,h),{x:0,y:0,w,h},{trim:true});
      if (!image.rgba.some((v,i)=>i%4===3&&v)) throw Error("Empty NES sprite pose");
      register(recipe.group,recipe.label,()=>({...image,rgba:image.rgba.slice()}));
    }
  }
  return Object.freeze({supports,add});
})();
