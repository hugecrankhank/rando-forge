// Native artwork tables also used by Rando Hub's trackers. Only a recognized
// cartridge payload can select an adapter. Copier and iNES headers are external.
const ForgeHubROMArt = (() => {
  const revisions = {
    crys: "5ad644d368f70b61700b74a1d04778888efcbbf98d5435d79f9fcefd23ac39c2",
    cv3: "6e8d289635ac39479ff1d36733aa3f8b9650593ab972cedb8e2cdbfc03aaa739",
    dw4: "e49cb745370065a40aff078ae52b5de1c0db137fedcbe93b78ab18d76479deed",
    dw3: "f91a8bfc25bd267f5ae77bafa7fc650f77f8e50067869e99682b32d5b410644e",
    dw2: "c15ab051ff066f018cf4b0159780c58026114bb47a6376ef81c1571a39a8fe9b",
    dw1: "abc5bcb459316a7d245065149ea72b5a8317f62fa6ed578569e15b670d3c0022",
    bm: "7a26c62a9b1605cbedf7cd5b2672aa0fc15b688b227a6cb57dbf74aa71a05f1c",
    cv1: "7eba1637cd2fdbc4f0732eb5249e32d827dbdadbd7e165f961440af4310880dc",
    terra: "93ba50d853e98e1ca227a2ca72389c0e3ac18d6b50c946b3f618c16c2d3edd38",
    cvdx: "367725a149a471411e4f72ad77603b61fb101c9cab4521be5647e13708cc97ba",
    mmx3: "65b03268afac296330e8ff8d60dd0825879e13ed658b37713c034a3bd074f1d7",
    mmx2: "f3246755f608a1e1dc9c848b61da3b824c7853b29b3be40df6fc7f2793a887ed",
    mmx: "b8f70a6e7fb93819f79693578887e2c11e196bdf1ac6ddc7cb924b1ad0be2d32",
    mm7: "a255fec32453739903a1954149f19bc9658f4a415600b44badf1d4e5e13a16f9",
    mm6: "2037babe50fed7a13b6f6559914cb81497245c9477592e6f8da183df09a3609a",
    mm5: "4ddb728c3a007f1aa7184b60a1355cfd376cae46edc007fd48e6bcf41207cdb7",
    mm4: ["ed8bc89c9cd44bf566666451779d7db2da3d9c211ff2a4824372c172b554e05b", "a1fda74d03a9dd0c168b1ecae66803d78723cf7ccd85a482dedf017b97e660e8"],
    mm3: "5b85c1ff632c6ac34742ac87b9c8ddee9a13827caf1212ecfa1d11f1f9dece50",
    mm2: "1e588d435e75d80c5c0b578b4fa8d196f2cf4346c11c9a7b7e435d768828ad01",
    mm1: "5314ad0c406161195b6bb100ee11304bab8af121bba85992be896d5cb26b109e",
    glr: "d18ad8b76f9d067858dc8012ee84119c90524cdc3f4d555dd5a752a6f469fe6b",
    tq: "d7f11a179de8d08fa1e9d9b2fb3b25dba58a931c2ff1f07044a3acea7d978c5b",
    iog: "32adc048fd89228a4310c03df243e83de7d436cdb2460b4cc83ade20d359b2bd",
    sb: "8438da09de8ce9aded3bb08644543f7b60fb60cffc68ce2d67d6a0643f2ecfc2",
    eb: "a8fe2226728002786d68c27ddddf0b90a894db52e4dfe268fdf72a68cae5f02e",
    smw: "0838e531fe22c077528febe14cb3ff7c492f1f5fa8de354192bdff7137c27f5b",
    ff4: "680535dc1c4196c53b40dc9c2c9bc159a77802ab8d4b474bef5dc0281c15ad06",
    ff6: "0f51b4fca41b7fd509e4b8f9d543151f68efa5e97b08493e4b2a0c06f5d8d5e2",
    ff5: "c6858d5c02894a6cc71f4dd452c7f288b319d1952ca56fdb185b4bf5e26244a2",
    ct: "06d1c2b06b716052c5596aaa0c2e5632a027fee1a9a28439e509f813c30829a9",
    som: "4c15013131351e694e05f22e38bb1b3e4031dedac77ec75abecebe8520d82d5f",
    smrpg: "740646f3535bfb365ca44e70d46ab433467b142bd84010393070bd0b141af853",
    ffmq: "f71817f55febd32fd1dce617a326a77b6b062dd0d4058ecd289f64af1b7a1d05",
    cv2: "9575ec31c1c658fd6b77ae1d69e4861ecada8570e4eebf51409941486e4b4ef4",
    ff1: "fa456d852372173ea31b192459ba1a2026f779df67793327ba6e132476c1d034"
  };
  const nesHeaders = {
    crys: [16, 16, 66, 0],
    cv3: [16, 16, 80, 0],
    dw4: [32, 0, 18, 0],
    dw3: [32, 0, 18, 0],
    dw2: [16, 0, 18, 0],
    dw1: [4, 2, 18, 0],
    bm: [8, 16, 16, 0],
    cv1: [8, 0, 33, 0],
    mm6: [32, 0, 64, 0],
    mm5: [16, 32, 64, 0],
    mm4: [32, 0, 64, 0],
    mm3: [16, 16, 64, 0],
    mm2: [16, 0, 16, 0],
    mm1: [8, 0, 33, 0],
    glr: [8, 0, 33, 8],
    cv2: [8, 16, 16, 0],
    ff1: [16, 0, 18, 0],
  };
  const word = (r, at) => r[at] | r[at+1] << 8;
  const palette = (r, at, count) => Array.from({length:count}, (_,i) => ForgeCore.fromWord(word(r, at+i*2)));
  const nesPalette = indices => indices.map(i => ForgeCore.NES[i]);
  function grid(r, at, format, cols, rows, pal, order, transparent=true) {
    const parts = [];
    for (let i=0; i<cols*rows; i++) {
      const tile = order ? order[i] : i;
      if (tile < 0) continue;
      parts.push({indices: ForgeExplorerCore.tile(r, at + tile*ForgeExplorerCore.stride[format], format),
        x: i%cols*8, y: Math.floor(i/cols)*8, palette:pal, transparent});
    }
    return ForgeExplorerCore.compose(parts, cols*8, rows*8);
  }
  function ff6(r, add) {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?/:\"'-.";
    const name = (at,len) => Array.from(r.subarray(at,at+len), b=>b===0xff?"":letters[b-0x80]||" ").join("").trim();
    const portraitOrder = [0,1,2,3,8,16,17,18,19,9,4,5,6,7,10,20,21,22,23,11,12,13,14,15,24];
    "Terra Locke Cyan Shadow Edgar Sabin Celes Strago Relm Setzer Mog Gau Gogo Umaro".split(" ").forEach((label,i) =>
      add("Portraits",label,()=>grid(r,0x2d1d00+i*800,"Snes4",5,5,palette(r,0x2d5860+i*32,16),portraitOrder)));
    for (let i=0; i<255; i++) {
      const at = 0x12b300+i*13, icon = r[at];
      if (icon>=0xd8 && icon<=0xe7) add("Equipment menu icons",name(at+1,12),()=>grid(r,0x47fc0+icon*16,"Snes2",1,1,palette(r,0x18e800,4)));
    }
    const espers = "Ramuh Ifrit Shiva Siren Terrato Shoat Maduin Bismark Stray Palidor Tritoch Odin Raiden Bahamut Alexandr Crusader Ragnarok Kirin ZoneSeek Carbunkl Phantom Sraphim Golem Unicorn Fenrir Starlet Phoenix".split(" ");
    for (let i=0; i<384+espers.length; i++) {
      const label = i<384 ? name(0xfc050+i*10,10) : espers[i-384];
      if (!label || i===262) continue; // GhostTrain uses a battle background.
      const e=0x127000+i*5, g=word(r,e), big=!!(r[e+2]&0x80), side=big?16:8;
      const mould=0x120000+word(r,0x12a820+(big?2:0))+r[e+4]*side*side/8;
      const order=[]; let count=0;
      for(let cell=0;cell<side*side;cell++) order.push(r[mould+(cell>>3)] & (128>>(cell%8)) ? count++ : -1);
      if (!count) continue;
      const format=g&0x8000?"Snes3":"Snes4", at=0x297000+(g&0x7fff)*8;
      add(i<384?"Enemies and bosses":"Espers",label,()=>{
        const pal=palette(r,0x127820+(((r[e+2]&3)<<8)|r[e+3])*16,16);
        const pose=grid(r,at,format,side,side,pal,order);
        return ForgeNESBossCore.crop(pose,{x:0,y:0,w:pose.w,h:pose.h},{trim:true});
      },i);
    }
  }
  function ff5(r,add) {
    const jobs = "Knight|Monk|Thief|Dragoon|Ninja|Samurai|Berserker|Hunter|Mystic Knight|White Mage|Black Mage|Time Mage|Summoner|Blue Mage|Red Mage|Trainer|Chemist|Geomancer|Bard|Dancer|Mimic|Freelancer".split("|");
    ["Bartz","Lenna","Galuf","Faris","Krile"].forEach((who,c)=>jobs.forEach((job,j)=>{
      if(c===2 && j===20)return; // No Galuf Mimic pose in the Japanese cartridge.
      const k=c*22+j;
      add("Job sprites",who+" · "+job,()=>grid(r,0x120000+k*0x600,"Snes4",2,3,palette(r,0x14a3c0+k*32,16)));
    }));
  }
  function ct(r,add) {
    const order=[3,6,5,1,2,4,0];
    ["Crono","Marle","Lucca","Robo","Frog","Ayla","Magus"].forEach((label,i)=>
      add("Portraits",label,()=>grid(r,0x3f0000+i*0x480,"Snes4",6,6,palette(r,0x3f1f80+order[i]*32,16),null,false)));
  }
  function som(r,add) {
    function entry(group,label,i) {
      add(group,label,()=>{
        const p=0x18fd7e+i*2, at=0x128400+(i<50?r[p]&127:r[p])*96;
        const colors=palette(r,0x12c900+r[p+1]*10,5);
        const rgba=new Uint8ClampedArray(16*16*4);
        for(let y=0;y<16;y++) for(let x=0;x<16;x++) {
          const row=at+((y>>3)*2+(x>>3))*24+(y%8)*3, shift=7-x%8;
          const c=(r[row]>>shift&1)|(r[row+1]>>shift&1)<<1|(r[row+2]>>shift&1)<<2;
          if(c>0&&c<6) rgba.set([...ForgeCore.rgb(colors[c-1]),255],(y*16+x)*4);
        }
        return {w:16,h:16,rgba};
      });
    }
    ["Glove","Sword","Axe","Spear","Whip","Bow","Boomerang","Javelin"].forEach((s,w)=>{
      for(let n=0;n<9;n++)entry("Weapons",s+" "+(n+1),50+w*9+n);
    });
    ["Gnome","Undine","Salamando","Sylphid","Luna","Dryad","Shade","Lumina"].forEach((s,i)=>entry("Spirits",s,42+i));
    ["Candy","Chocolate","Royal Jam","Faerie Walnut","Medical Herb","Cup of Wishes","Magic Rope","Flammie Drum","Moogle Belt","Midge Mallet"].forEach((s,i)=>entry("Items",s,185+i));
  }
  function ff1(r,add) {
    const palettes=[[15,40,24,33],[15,22,48,54]].map(nesPalette);
    "Fighter|Thief|Black Belt|Red Mage|White Mage|Black Mage|Knight|Ninja|Master|Red Wizard|White Wizard|Black Wizard".split("|").forEach((label,i)=>
      add("Characters",label,()=>grid(r,0x25000+i*512,"Nes2",2,3,palettes[r[0x3203c+i]])));
    const vehicles=[["Ship",8,39,48],["Airship",14,39,48],["Canoe",0,18,54],["Bridge",1,39,54],["Canal",2,18,33]];
    for(const [label,i,a,b] of vehicles)add("World map",label,()=>grid(r,0x9c00+i*64,"Nes2",2,2,nesPalette([0,15,a,b])));
  }
  function cv2(r,add) {
    const items={"Dracula’s Rib":78,"Dracula’s Heart":79,"Dracula’s Eyeball":80,"Dracula’s Nail":81,"Dracula’s Ring":82,Dagger:84,"Silver Knife":85,"Golden Knife":111,"Holy Water":87,Diamond:112,"Sacred Flame":105,"Oak Stake":89,"White Crystal":94,"Blue Crystal":110,"Red Crystal":95,"Silk Bag":92,"Magic Cross":90,Laurels:88,Garlic:109,Fangs:77,Whip:91};
    for(const [name,n] of Object.entries(items))add("Menu items",name,()=>grid(r,0x20000+n*16,"Nes2",1,1,nesPalette([15,18,32,21])));
  }
  // The two formats share the short/extended command header. EarthBound has
  // additional bit-reversed and backwards copies, and counts pairs for word runs.
  function unpack(r, at, expected, earthbound) {
    const out=new Uint8Array(expected);
    let pos=0;
    function next(){if(at>=r.length)throw Error("Truncated graphic.");return r[at++]}
    while(true){
      const h=next();
      if(h===255)break;
      let op=h>>5, length=1+(h&31);
      if(op===7){op=(h>>2)&7;length=1+((h&3)<<8)+next()}
      if(earthbound&&op===2)length*=2;
      if(pos+length>expected)throw Error("Sprite exceeds expected dimensions.");
      let a=0,b=0,src=0;
      if(op>=4)src=(next()<<8)|next();
      else if(op){a=next();if(op===2)b=next()}
      for(let i=0;i<length;i++){
        let v;
        if(op>=4){
          const p=src+(earthbound&&op===6?-i:i);
          if(p<0||p>=pos)throw Error("Invalid sprite back-reference.");
          v=out[p];
          if(earthbound&&op===5){
            v=((v&0x55)<<1)|((v>>1)&0x55);
            v=((v&0x33)<<2)|((v>>2)&0x33);
            v=((v<<4)|(v>>4))&255;
          }
        }else if(op===0)v=next();
        else if(op===1)v=a;
        else if(op===2)v=i%2?b:a;
        else v=a+i;
        out[pos++]=v;
      }
    }
    if(pos!==expected)throw Error("Incomplete sprite.");
    return out;
  }
  function earthbound(r,add){
    const sizes=[null,[32,32],[64,32],[32,64],[64,64],[128,64],[128,128]];
    const gfx=new Map();
    for(let i=0;i<231;i++){
      const row=0x159589+i*94, sprite=word(r,row+28);
      if(!sprite)continue;
      const name=[];
      for(const c of r.subarray(row+1,row+26)){if(!c)break;name.push(String.fromCharCode(c-0x30))}
      const label=name.join("").trim();
      const ptr=0xe62ee+(sprite-1)*5;
      const [w,h]=sizes[r[ptr+4]];
      add(r[row+86]?"Bosses":"Enemies",label,()=>{
        if(!gfx.has(sprite)){
          const at=(word(r,ptr)+(r[ptr+2]<<16))-0xc00000;
          gfx.set(sprite,unpack(r,at,w*h/2,true));
        }
        const order=[];
        for(let y=0;y<h/8;y++)for(let x=0;x<w/8;x++)
          order.push(((y>>2)*(w/32)+(x>>2))*16+y%4*4+x%4);
        return grid(gfx.get(sprite),0,"Snes4",w/8,h/8,palette(r,0xe6514+r[row+53]*32,16),order);
      },i);
    }
  }
  function marioWorld(r,add){
    const at=(r[0x39f6]&0x7f)*0x8000+((r[0x39c4]<<8|r[0x3992])&0x7fff);
    const gfx=unpack(r,at,128*24,false);
    for(const [n,label,tile] of [[116,"Super Mushroom",0x24],[117,"Fire Flower",0x26],[118,"Super Star",0x48],[119,"Cape Feather",0x0e],[120,"1-Up Mushroom",0x24]]){
      const pal=(r[0x3f3fe+n]>>1)&7;
      const colors=[0,0xffffff,...palette(r,0x3250+(4+pal)*12,6)];
      add("Power-ups",label,()=>grid(gfx,0,"Snes3",2,2,colors,[tile,tile+1,tile+16,tile+17]));
    }
  }
  function ff4(r,add){
    ["Dark Knight Cecil","Kain","Rydia","Tellah","Edward","Rosa","Yang","Palom","Porom","Paladin Cecil","Cid","Adult Rydia","Edge","FuSoYa"].forEach((label,i)=>
      add("Portraits",label,()=>grid(r,0xed3c0+i*384,"Snes3",4,4,palette(r,0x686d0+i*16,8))));
  }
  function thirdQuest(r,add){
    const pics={"Sword":[44,16,47],"White Sword":[44,16,43],"Magical Sword":[44,16,41],"Bow":[224,8,47],"Arrow":[64,16,41],"Silver Arrows":[64,16,43],"Boomerang":[72,16,47],"Magical Boomerang":[72,16,43],"Bomb":[78,16,43],"Blue Candle":[96,16,43],"Red Candle":[96,16,41],"Ocarina":[202,16,43],"Meat":[98,16,47],"Rod":[168,16,43],"Raft":[196,16,47],"Book":[228,8,47],"Blue Ring":[198,16,43],"Red Ring":[198,16,41],"Ladder":[194,16,47],"Bracelet":[200,16,47],"Letter":[74,16,43],"Map":[74,16,47],"Compass":[76,16,41],"Shield":[104,16,47],"Heart Container":[102,16,41],"Key":[226,8,39],"Triforce":[160,16,41],"Potion":[100,16,43],"Rupee":[225,8,43]}
;
    for(const [label,[t,width,attr]] of Object.entries(pics)){
      const row=8+((attr>>1)&7),pal=palette(r,row===15?0x41700:0x7f800+row*32,16);
      add("Items",label,()=>{
        const parts=[];
        for(let y=0;y<2;y++)for(let x=0;x<width/8;x++){
          const tile=t+y*16+x,at=tile*32+(tile<64?0x41800:0);
          parts.push({indices:ForgeExplorerCore.tile(r,at,"Snes4"),x:x*8+(16-width)/2,y:y*8,palette:pal,transparent:true});
        }
        return ForgeExplorerCore.compose(parts,16,16);
      });
    }
  }
  function guardianLegend(r,add){
    const colors=nesPalette([0,...r.subarray(95001,95004)]);
    const weapons=["Multi-Bullet","Back Fire","Wave Attack","Bullet Shield","Grenade","Fireball","Area Blaster","Repeller","Hyper Laser","Saber Laser","Cutter Laser","Enemy Eraser"];
    weapons.forEach((label,k)=>add("Weapons",label,()=>grid(r,34316+(128+4*k)*16,"Nes2",2,2,colors,[0,2,1,3])));
    ["Crescent","Hook","Wave","Square","Cross","Triangle","Bar"].forEach((label,k)=>add("Keys",label+" Key",()=>{
      const tiles=new Uint8Array(64);
      for(let q=0;q<4;q++){
        const p0=37580+(4*k+q)*8,p1=37516+q*8;
        tiles.set(r.subarray(p0,p0+8),16*q);
        tiles.set(r.subarray(p1,p1+8),16*q+8);
      }
      return grid(tiles,0,"Nes2",2,2,colors,[0,2,1,3]);
    }));
    for(const [name,at] of [["Attack",74],["Shield",58]])add("Upgrades",name,()=>grid(r,at,"Nes2",1,1,colors));
  }
  // Stage-select portraits follow Rando Hub's per-title screen coordinates.
  // Run the local ROM to the selected frame, including each game's boot delays.
  const megaManSelect={"mm1": [["Cut Man", "Ice Man", "Bomb Man", "Fire Man", "Elec Man", "Guts Man"], [[69, 15, 48, 46], [167, 79, 48, 46], [139, 143, 48, 46], [69, 143, 48, 46], [41, 79, 48, 46], [139, 15, 48, 46]]], "mm2": [["Heat Man", "Air Man", "Wood Man", "Bubble Man", "Quick Man", "Flash Man", "Metal Man", "Crash Man"], [[42, 82, 45, 45], [106, 18, 45, 45], [170, 82, 45, 45], [42, 18, 45, 45], [170, 18, 45, 45], [106, 146, 45, 45], [42, 146, 45, 45], [170, 146, 45, 45]]], "mm3": [["Needle Man", "Magnet Man", "Gemini Man", "Hard Man", "Top Man", "Snake Man", "Spark Man", "Shadow Man"], [[184, 15, 48, 48], [104, 143, 48, 48], [24, 143, 48, 48], [24, 79, 48, 48], [184, 79, 48, 48], [104, 15, 48, 48], [24, 15, 48, 48], [184, 143, 48, 48]]], "mm4": [["Bright Man", "Toad Man", "Drill Man", "Pharaoh Man", "Ring Man", "Dust Man", "Dive Man", "Skull Man"], [[184, 79, 48, 48], [24, 143, 48, 48], [104, 143, 48, 48], [24, 79, 48, 48], [24, 15, 48, 48], [184, 143, 48, 48], [104, 15, 48, 48], [184, 15, 48, 48]]], "mm5": [["Gravity Man", "Wave Man", "Stone Man", "Gyro Man", "Star Man", "Charge Man", "Napalm Man", "Crystal Man"], [[104, 15, 48, 48], [24, 143, 48, 48], [24, 15, 48, 48], [184, 143, 48, 48], [104, 143, 48, 48], [24, 79, 48, 48], [184, 79, 48, 48], [184, 15, 48, 48]]], "mm6": [["Blizzard Man", "Wind Man", "Plant Man", "Flame Man", "Yamato Man", "Tomahawk Man", "Knight Man", "Centaur Man"], [[24, 15, 48, 48], [104, 15, 48, 48], [24, 79, 48, 48], [184, 15, 48, 48], [24, 143, 48, 48], [184, 79, 48, 48], [104, 143, 48, 48], [184, 143, 48, 48]]]};
  async function megaMan(r,add,options,game){
    const [bosses,cells]=megaManSelect[game];
    let screen;
    const nes=new options.jsnes.NES({emulateSound:false,onFrame:buffer=>{screen=buffer}});
    const header=options.source.file;
    let data="";
    for(let i=0;i<header.length;i+=16384)data+=String.fromCharCode(...header.subarray(i,i+16384));
    nes.loadROM(data);
    async function run(n){
      for(let i=0;i<n;i++){nes.frame();if(i%30===29)await options.checkpoint()}
    }
    await run(200);
    for(let k=0;k<(game==="mm1"?1:6);k++){
      nes.buttonDown(1,options.jsnes.Controller.BUTTON_START);await run(4);
      nes.buttonUp(1,options.jsnes.Controller.BUTTON_START);await run(game==="mm1"?300:90);
    }
    const frame=ForgeNESDiscovery.frame(screen);
    bosses.forEach((name,i)=>{
      const [x,y,w,h]=cells[i];
      add("Stage-select portraits",name,()=>ForgeNESBossCore.crop(frame,{x,y,w,h}));
    });
  }
  const extractors={...ForgeInventoryCaptures,...ForgeSceneCaptures,...ForgeNESLayouts,tq:thirdQuest,glr:guardianLegend,
    ...Object.fromEntries(Object.keys(megaManSelect).map(id=>[id,(r,add,opts)=>megaMan(r,add,opts,id)])),ff6,ff5,ff4,ct(r,add){ct(r,add);ForgeSNESArt.ct(r,add);},som,ff1,cv2, eb:earthbound,smw(r,add){marioWorld(r,add);ForgeSNESArt.smw(r,add);},mmx:ForgeSNESArt.mmx,mmx2:ForgeSNESArt.mmx2,mmx3:ForgeSNESArt.mmx3,mm7:ForgeSNESArt.mm7,
    terra:ForgeSNESArt.terra, async cvdx(r,add,opts) {
      ForgeSNESArt.cvdx(r,add);
      // Preserve the existing candle capture until its compressed source is verified.
      await ForgeSceneCaptures.cvdx(r,(group,label,render)=>{if(group==="Objects")add(group,label,render);},opts);
    },
    smrpg(r,add) {
      for(const [label,id] of Object.entries(ForgeMarioBosses.bosses))
        add("Bosses",label,()=>ForgeMarioBosses.render(r,id));
    },
    ffmq(r,add) {
      const items = [[0, "Elixir", "k"], [1, "Tree Wither", "k"], [2, "Wakewater", "k"], [3, "Venus Key", "k"], [4, "Multi Key", "k"], [5, "Mask", "k"], [6, "Magic Mirror", "k"], [7, "Thunder Rock", "k"], [8, "Captain's Cap", "k"], [9, "Libra Crest", "k"], [10, "Gemini Crest", "k"], [11, "Mobius Crest", "k"], [12, "Sand Coin", "k"], [13, "River Coin", "k"], [14, "Sun Coin", "k"], [15, "Sky Coin", "k"], [16, "Cure Potion", "c"], [17, "Heal Potion", "c"], [18, "Seed", "c"], [19, "Refresher", "c"], [20, "Exit", "s"], [21, "Cure", "s"], [22, "Heal", "s"], [23, "Life", "s"], [24, "Quake", "s"], [25, "Blizzard", "s"], [26, "Fire", "s"], [27, "Aero", "s"], [28, "Thunder", "s"], [29, "White", "s"], [30, "Meteor", "s"], [31, "Flare", "s"], [32, "Steel Sword", "w"], [33, "Knight Sword", "w"], [34, "Excalibur", "w"], [35, "Axe", "w"], [36, "Battle Axe", "w"], [37, "Giant's Axe", "w"], [38, "Cat Claw", "w"], [39, "Charm Claw", "w"], [40, "Dragon Claw", "w"], [41, "Bomb", "w"], [42, "Jumbo Bomb", "w"], [43, "Mega Grenade", "w"], [44, "Morning Star", "w"], [45, "Bow of Grace", "w"], [46, "Ninja Star", "w"], [47, "Steel Helm", "a"], [48, "Moon Helm", "a"], [49, "Apollo Helm", "a"], [50, "Steel Armor", "a"], [51, "Noble Armor", "a"], [52, "Gaia's Armor", "a"], [53, "Replica Armor", "a"], [54, "Mystic Robes", "a"], [55, "Flame Armor", "a"], [56, "Black Robe", "a"], [57, "Steel Shield", "a"], [58, "Venus Shield", "a"], [59, "Aegis Shield", "a"], [60, "Ether Shield", "a"], [61, "Charm", "a"], [62, "Magic Ring", "a"], [63, "Cupid Locket", "a"]];
      for(const [id,label] of items){
        const tile=(id>>3)*32+(id%8)*2;
        const pal=palette(r,0x3d8e4+(r[0x21800+id]>>2)*16,8);
        add("Menu items",label,()=>grid(r,0x20000,"Snes3",2,2,pal,[tile,tile+1,tile+16,tile+17]));
      }
    }
  };
  async function identify(bytes) {
    if(typeof ForgeMarioNESArt!=="undefined"){
      const mario=await ForgeMarioNESArt.identify(bytes);
      if(mario)return mario;
    }
    const nes=bytes[0]===78&&bytes[1]===69&&bytes[2]===83&&bytes[3]===26;
    const start=nes?16+((bytes[6]&4)?512:0):bytes.length%1024===512?512:0;
    const r=bytes.subarray(start);
    if(!globalThis.crypto?.subtle)return null;
    const sha=await crypto.subtle.digest("SHA-256",r);
    const hash=Array.from(new Uint8Array(sha),n=>n.toString(16).padStart(2,"0")).join("");
    const game=Object.keys(revisions).find(id=>[].concat(revisions[id]).includes(hash) && ForgeCross.profiles[id].nes===nes);
    if(!game)return null;
    if(!nes)return {game,r,hash,file:bytes};
    const [prg,chr,flags6,flags7]=nesHeaders[game];
    if(bytes[4]!==prg||bytes[5]!==chr||(bytes[6]&0xf9)!==(flags6&0xf9)||(bytes[7]&0xf0)!==(flags7&0xf0))return null;
    // The bundled NES core expects an iNES header and no trainer.
    const file=new Uint8Array(16+r.length);
    file.set([78,69,83,26,prg,chr,flags6&0xfb,flags7&0xf0]);
    file.set(r,16);
    return {game,r,hash,file};
  }
  async function assets(source,options={}) {
    if (["mmx","mmx2","mmx3","mm7","ct","smw","cvdx","terra"].includes(source?.game) || ForgeNESArtExpansion.supports(source?.game)) {
      if (!(source.r instanceof Uint8Array)) throw Error("Identify the original cartridge first.");
      source={...source,r:source.r.slice()};
      const actual=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",source.r)),n=>n.toString(16).padStart(2,"0")).join("");
      if (actual !== source.hash || ![].concat(revisions[source.game]).includes(actual)) throw Error("Unsupported cartridge revision; use manual ROM Explorer.");
      if (ForgeNESArtExpansion.supports(source.game)) {
        const [prg,chr,flags6,flags7]=nesHeaders[source.game];
        const file=new Uint8Array(source.r.length+16);
        file.set([78,69,83,26,prg,chr,flags6&0xfb,flags7&0xf0]);file.set(source.r,16);
        source={...source,file};
      }
    }
    const list=[];
    function add(group,label,render,number,details={}) {
      const slug=label.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
      list.push({group,label,id:(group.toLowerCase().replaceAll(" ","-")+"-"+slug+(number===undefined?"":"-"+number)),render,...details});
      options.onProgress?.({count:list.length});
    }
    if(typeof ForgeMarioNESArt!=="undefined"&&ForgeMarioNESArt.supports(source.game)){
      await ForgeMarioNESArt.add(source.game,source.r,add,{...options,source});
      return list;
    }
    await extractors[source.game](source.r,add,{...options,source});
    if (ForgeNESArtExpansion.supports(source.game)) ForgeNESArtExpansion.add(source.game,source.r,add);
    if (source.game==="ff1") ForgeFF1BattleArt.add(source.r,add);
    if (source.game==="dw4") ForgeDW4Art.add(source.r,add);
    if (source.game==="dw3") ForgeDW3Art.add(source.r,add);
    if (source.game==="dw2") ForgeDW2Art.add(source.r,add);
    if (source.game==="dw1") ForgeDW1Art.add(source.r,add);
    if (ForgeDWEventArt.supports(source.game)) ForgeDWEventArt.add(source.game,source.r,add);
    return list;
  }
  return {identify,assets};
})();
