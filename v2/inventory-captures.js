// Rando Hub inventory layouts. Compare the same emulated frame with and
// without the inventory entries so the exported icons retain transparency.
const ForgeInventoryCaptures = (() => {
  async function session(r,items,add,options){
    const core=await options.snes.create(options.wasm);
    if(!core.load(r))throw Error("Could not start this cartridge.");
    const names=new Map(items);
    async function run(frames,pad=0){
      for(let n=0;n<frames;n++){
        core.runFrame(pad,0);
        if(n%32===31)await options.checkpoint();
      }
    }
    function capture(id,a,b,x,y,w,h){
      if(!names.has(id))return;
      const rgba=new Uint8ClampedArray(w*h*4);
      let count=0;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const at=(y+j)*a.w+x+i, v=a.d[at];
        if(v===b.d[at])continue;
        count++;rgba.set([(v>>11)*255/31,(v>>5&63)*255/63,(v&31)*255/31,255],(j*w+i)*4);
      }
      if(count>8){
        const pose=ForgeNESBossCore.crop({w,h,rgba},{x:0,y:0,w,h},{trim:true});
        add("Menu items",names.get(id),()=>pose);
      }
    }
    return {core,run,capture};
  }
  async function sb(r,add,options){
    const items=[[1,"Sword of Life"],[2,"Psycho Sword"],[3,"Critical Sword"],[4,"Lucky Blade"],[5,"Zantetsu Sword"],[6,"Spirit Sword"],[7,"Recovery Sword"],[8,"The Soul Blade"],[9,"Iron Armor"],[10,"Ice Armor"],[11,"Bubble Armor"],[12,"Magic Armor"],[13,"Mystic Armor"],[14,"Light Armor"],[15,"Elemental Mail"],[16,"Soul Armor"],[17,"Flame Ball"],[18,"Light Arrow"],[19,"Magic Flare"],[20,"Rotator"],[21,"Spark Bomb"],[22,"Flame Pillar"],[23,"Tornado"],[24,"Phoenix Magic"],[25,"Goat's Food"],[26,"Harp String"],[27,"Pass"],[28,"Dream Rod"],[29,"Leo's Paintbrush"],[30,"Greenwood Leaves"],[31,"Mole's Ribbon"],[32,"Big Pearl"],[33,"Mermaid Tears"],[34,"Mushroom Shoes"],[35,"Mobile Key"],[36,"Thunder Ring"],[37,"Delicious Seeds"],[38,"Actinidia Leaves"],[39,"Door Key"],[40,"Platinum Card"],[41,"VIP Card"],[42,"Emblem A"],[43,"Emblem B"],[44,"Emblem C"],[45,"Emblem D"],[46,"Emblem E"],[47,"Emblem F"],[48,"Emblem G"],[49,"Emblem H"],[50,"Red-Hot Mirror"],[51,"Red-Hot Ball"],[52,"Red-Hot Rod"],[53,"Power Bracelet"],[54,"Shield Bracelet"],[55,"Super Bracelet"],[56,"Medical Herb"],[57,"Strange Bottle"],[58,"Brown Stone"],[59,"Green Stone"],[60,"Blue Stone"],[61,"Silver Stone"],[62,"Purple Stone"],[63,"Black Stone"],[64,"Magic Bell"]];
    const {core:c,run,capture}=await session(r,items,add,options);
    const B=options.snes.BTN;
    const tap = async (k, w) => { await run(6, 1 << B[k]); await run(w || 30); };
    const inGame = () => { const w = c.wram(); return w[0x441] !== 0 && w[0x1B92] !== 0; };
    for (let k = 0; k < 100; k++) { await run(56); await run(4, 1 << (k % 3 === 0 ? B.START : B.A)); }
    for (let t = 0; t < 6 && !inGame(); t++) { await tap('B'); await tap('B'); await tap('UP', 20); await tap('LEFT', 20); await tap('B', 120); }
    if (!inGame()) throw Error('Could not reach the Soul Blazer inventory.');
    for (let i = 0; i < 10; i++) await tap('B', 60);   // (the Master's first words: the menu only opens after them)
    await run(120);
    const st = c.saveState();
    const shot = async (all, items) => {
      c.loadState(st); const w = c.wram(); for (let a = 0x1B1E; a <= 0x1B5D; a++) w[a] = all ? a - 0x1B1E + 1 : 0;
      await run(20); await run(6, 1 << B.X); await run(90);
      if (items) for (const k of ['DOWN', 'DOWN', 'DOWN', 'B']) await tap(k, 60);
      const f = c.frame(); return { w: f.w, d: f.data.slice() };
    };
    const cut=(a,b,x,y,id)=>capture(id,a,b,x,y,16,16);
    let A = await shot(true, false), Z = await shot(false, false);
    for (let p = 0; p < 3; p++) for (let r = 0; r < 4; r++) for (let col = 0; col < 2; col++) cut(A, Z, 48 + p * 64 + col * 16, 48 + r * 16, p * 8 + r * 2 + col + 1);
    A = await shot(true, true); Z = await shot(false, true);
    for (let r = 0; r < 4; r++) for (let col = 0; col < 10; col++) cut(A, Z, 48 + col * 16, 48 + r * 16, 0x19 + r * 10 + col);
  }
  async function iog(r,add,options){
    const items=[[2,"Prison Key"],[3,"Inca Statue A"],[4,"Inca Statue B"],[7,"Diamond Block"],[8,"Wind Melody"],[9,"Lola’s Melody"],[10,"Large Roast"],[11,"Mine Key A"],[12,"Mine Key B"],[13,"Memory Melody"],[14,"Crystal Ball"],[15,"Elevator Key"],[16,"Mu Palace Key"],[17,"Purity Stone"],[18,"Hope Statue"],[19,"Rama Statue"],[20,"Magic Dust"],[23,"Necklace"],[24,"Will"],[25,"Teapot"],[26,"Mushroom Drops"],[29,"Gorgon Flower"],[36,"Aura"],[38,"Journal"],[40,"Apple"],[28,"Black Glasses"],[39,"Crystal Ring"],[22,"Lance Letter"],[37,"Lola’s Letter"],[6,"Herb"],[30,"Hieroglyph 1"],[31,"Hieroglyph 2"],[32,"Hieroglyph 3"],[33,"Hieroglyph 4"],[34,"Hieroglyph 5"],[35,"Hieroglyph 6"]];
    const {core:c,run,capture}=await session(r,items,add,options);
    const BTN=options.snes.BTN;
    const pix = () => c.frame().data.slice();
    const blue = (a) => { let n = 0, t = 0; for (let i = 0; i < a.length; i += 5) { const v = a[i], r = (v >> 11) & 31, g = (v >> 6) & 31, b = v & 31; t++; if (b > r + 4 && b > g + 2) n++; } return n / t; };
    // into the game
    for (let k = 0; k < 30; k++) { await run(50); await run(4, 1 << (k % 2 ? BTN.A : BTN.START)); const w = c.wram(); if (k > 6 && w[0x644] !== 0xFC && w[0x644] !== 0) break; }
    let st = null;
    for (let t = 0; t < 60 && !st; t++) {
      await run(4, 1 << BTN.A); await run(60);
      const before = pix(); if (blue(before) > 0.3) { await run(4, 1 << BTN.SELECT); await run(60); continue; }
      const s0 = c.saveState();
      await run(4, 1 << BTN.SELECT); await run(150); const a1 = pix(); await run(20); const a2 = pix();
      if (blue(a1) > 0.45 && blue(a2) > 0.45) st = s0;
    }
    if (!st) throw Error('Could not reach the Illusion of Gaia inventory.');
    const shot = async (ids) => {
      c.loadState(st); const w = c.wram(); for (let i = 0; i < 16; i++) w[0xAB4 + i] = ids[i] || 0;
      await run(4, 1 << BTN.SELECT); await run(170); const f = c.frame(); return { w: f.w, h: f.h, d: f.data.slice() };
    };
    const Z = await shot([]);
    const all = items.map(([id])=>id);
    for (let p = 0; p < all.length; p += 16) {
      const ids = all.slice(p, p + 16), A = await shot(ids);
      // the item grid (the same on every seed): 4 columns of 22.5 px from x 82, 4 rows of 16 px from y 32
      const x0 = 82, y0 = 32, cw = 22.5, ch = 16;
      ids.forEach((id, n) => {
        const cx = Math.round(x0 + (n % 4) * cw), cy = Math.round(y0 + Math.floor(n / 4) * ch), W = Math.round(cw), H = Math.round(ch);
        capture(id,A,Z,cx,cy,W,H);
      });
    }
  }
  return {sb,iog};
})();
