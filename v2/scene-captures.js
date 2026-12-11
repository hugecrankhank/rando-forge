// Read named poses from a repeatable point in the cartridge. Only the object
// layer is used, so the background and HUD never become part of an actor.
const ForgeSceneCaptures = (() => {
  const snesScenes = {
    mm7: [5400, [["Characters","Mega Man",12,110,40,49],["Characters","Rush",92,115,40,46]]],
    mmx: [1800, [["Characters","X",106,84,42,47],["HUD","Life energy meter",5,40,20,60]]],
    mmx2: [3000, [["Characters","X",188,8,40,48]]],
    mmx3: [4200, [["Characters","X",187,23,42,47],["HUD","Extra life",143,30,28,38]]],
    cvdx: [2400, [["Characters","Richter Belmont",45,140,39,59],["Objects","Candle",130,140,22,40]]],
    terra: [4200, [["Characters","Ark",35,73,26,46],["Characters","Elle",60,73,27,46]]]
  };
  const nesScenes = {
    bm: [1200, [["Vehicles","SOPHIA III",92,135],["HUD","Power gauge",16,161]]],
    cv1: [1200, [["Characters","Simon Belmont",42,162],["Objects","Brazier",88,163]]]
  };

  function snapshotBlocks(state) {
    const ascii = (at,n) => String.fromCharCode(...state.subarray(at,at+n));
    if(ascii(0,14)!=="#!s9xsnp:0014\n")throw Error("Unsupported SNES graphics snapshot.");
    const blocks={};
    for(let at=14;at<state.length;){
      const name=ascii(at,3),size=Number(ascii(at+4,6));
      if(!Number.isInteger(size)||size<=0||at+11+size>state.length)throw Error("Incomplete graphics snapshot.");
      blocks[name]=state.subarray(at+11,at+11+size);
      at+=11+size;
    }
    return blocks;
  }

  function objectLayer(state) {
    const {PPU,VRA,FIL}=snapshotBlocks(state);
    const data=new DataView(PPU.buffer,PPU.byteOffset,PPU.byteLength);
    const rgba=new Uint8ClampedArray(256*224*4);
    const settings=FIL[0x2101],base=(settings&3)<<14,nameSelect=(settings>>3&3)<<13;
    // Only the square size modes used by the supported scenes are needed.
    const sizes=[[8,16],[8,32],[8,64],[16,32],[16,64],[32,64]][settings>>5];
    if(!sizes)throw Error("Unexpected object size mode.");
    for(let i=127;i>=0;i--){
      const at=576+i*11,x=data.getInt16(at),y=data.getUint16(at+2),name=data.getUint16(at+6);
      const side=sizes[PPU[at+10]?1:0],colorBase=128+PPU[at+9]*16;
      for(let py=Math.max(0,-y);py<Math.min(side,224-y);py++)for(let px=Math.max(0,-x);px<Math.min(side,256-x);px++){
        const sx=PPU[at+4]?side-1-px:px,sy=PPU[at+5]?side-1-py:py;
        const tile=(name&256)|((name+(sy>>3)*16)&240)|((name+(sx>>3))&15);
        const row=(base+tile*32+(tile&256?nameSelect:0)+(sy%8)*2)&65535;
        let index=0;
        for(let p=0;p<4;p++)index|=(VRA[(row+(p>>1)*16+(p&1))&65535]>>(7-sx%8)&1)<<p;
        if(index)rgba.set([...ForgeCore.rgb(ForgeCore.fromWord(data.getUint16(64+(colorBase+index)*2))),255],((y+py)*256+x+px)*4);
      }
    }
    return {w:256,h:224,rgba};
  }

  async function snesScene(game,rom,add,options) {
    const [frames,regions]=snesScenes[game],core=await options.snes.create(options.wasm);
    if(!core.load(rom))throw Error("Could not start the SNES cartridge.");
    for(let n=1;n<=frames;n++){
      const button=game!=="terra"||n<1100||(n>2300&&n<2800)?"START":n%330>=220?"B":"A";
      core.runFrame(n%110>=60&&n%110<65?1<<options.snes.BTN[button]:0,0);
      if(n%60===0)await options.checkpoint();
    }
    const layer=objectLayer(core.saveState());
    for(const [group,label,x,y,w,h] of regions){
      const pose=ForgeNESBossCore.crop(layer,{x,y,w,h},{trim:true});
      add(group,label,()=>pose);
    }
  }

  async function nesScene(game,rom,add,options) {
    const [frames,regions]=nesScenes[game],core=new options.jsnes.NES({emulateSound:false});
    let data="";
    for(let i=0;i<options.source.file.length;i+=16384)data+=String.fromCharCode(...options.source.file.subarray(i,i+16384));
    core.loadROM(data);
    for(let n=1;n<=frames;n++){
      if(n%120===60)core.buttonDown(1,options.jsnes.Controller.BUTTON_START);
      if(n%120===66)core.buttonUp(1,options.jsnes.Controller.BUTTON_START);
      core.frame();
      if(n%60===0)await options.checkpoint();
    }
    const poses=ForgeNESDiscovery.assemble(ForgeNESDiscovery.sprites(core.ppu));
    for(const [group,label,x,y] of regions){
      const pose=poses.find(p=>p.x===x&&p.y===y);
      if(!pose)throw Error("Could not find "+label+" in the expected scene.");
      add(group,label,()=>pose);
    }
  }

  return Object.fromEntries([...Object.keys(snesScenes),...Object.keys(nesScenes)].map(game=>[
    game,(rom,add,options)=>(snesScenes[game]?snesScene:nesScene)(game,rom,add,options)
  ]));
})();
