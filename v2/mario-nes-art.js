// Local ROM-only NES capture profiles. No cartridge graphics, save states or
// pixel data are distributed. Candidates are captured from live OAM or an isolated rendered tile.
const ForgeMarioNESArt = (() => {
  "use strict";
  const profiles = Object.freeze({
    smb1: {name:"Super Mario Bros.", hash:"2c4b3fb28c9eedc750949b5bcf8614208fd6165998995435787e93dc659bd1d5",header:[2,1,1,0],
      items:["Super mushroom","1-up mushroom","Fire flower","Super star","Coin","Fireball"]},
    smb2: {name:"Super Mario Bros. 2", hash:"bbaed03936b187f165f197973561b924307f802912578631c03fd28f3a45f245",header:[8,16,64,0],
      items:["Mushroom","1-up mushroom","Vegetable","POW block","Bomb","Key","Cherry","Heart","Coin","Magic potion","Super star"]},
    smb3: {name:"Super Mario Bros. 3", hash:"a4e8ea06ca01664ff995194a6f5de29a967ddf1e479156fde18fac0a557ae48b",header:[16,16,64,0],
      items:["Super mushroom","1-up mushroom","Fire flower","Super leaf","Super star","Frog suit","Tanooki suit","Hammer suit","P-wing","Magic whistle","Music box","Cloud","Anchor","Hammer","Coin","Fireball"]}
  });
  const supports=game=>Object.hasOwn(profiles,game);
  const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  async function identify(bytes){
    if(!(bytes instanceof Uint8Array)||bytes.length<16||![78,69,83,26].every((v,i)=>bytes[i]===v)||(bytes[7]&12)===8)return null;
    const start=16+((bytes[6]&4)?512:0),r=bytes.subarray(start);
    const candidates=Object.keys(profiles).filter(g=>{const h=profiles[g].header;return bytes[4]===h[0]&&bytes[5]===h[1]&&(bytes[6]&0xf9)===(h[2]&0xf9)&&(bytes[7]&0xf0)===(h[3]&0xf0)&&r.length===h[0]*16384+h[1]*8192;});
    if(!candidates.length)return null;
    const hash=await digest(r),game=candidates.find(g=>profiles[g].hash===hash);
    if(!game)return null;
    const file=new Uint8Array(r.length+16);file.set([78,69,83,26,...profiles[game].header]);file.set(r,16);
    return {game,hash,r:r.slice(),file};
  }
  // Isolate OAM entries, not connected screen regions, to avoid adjacent
  // enemies / HUD. Preserve the tile origin so animation frames don't jitter
  // when transparent edge pixels change. Refuse partially clipped objects.
  function capture(ppu,slots,{maxSize=64,required=true}={}){
    if(!Array.isArray(slots)||!slots.length||new Set(slots).size!==slots.length||slots.some(x=>!Number.isInteger(x)||x<0||x>63))throw Error("Choose distinct OAM indices (0–63).");
    const sp=ForgeNESDiscovery.sprites(ppu).filter(s=>slots.includes(s.i)),size=ppu.f_spriteSize?16:8;
    if(!sp.length||(required&&sp.length!==slots.length))throw Error("Selected sprite tiles are not all visible.");
    const left=Math.min(...sp.map(s=>ppu.spriteMem[4*s.i+3])),top=Math.min(...sp.map(s=>ppu.spriteMem[4*s.i]+1));
    const right=Math.max(...sp.map(s=>ppu.spriteMem[4*s.i+3]+8)),bottom=Math.max(...sp.map(s=>ppu.spriteMem[4*s.i]+1+size));
    const w=right-left,h=bottom-top;
    if(w>maxSize||h>maxSize||left<0||top<0||right>256||bottom>240||(ppu.f_spClipping===0&&left<8))throw Error("Selected actor is clipped or slots are no longer adjacent.");
    const rgba=new Uint8ClampedArray(w*h*4);
    for(const s of [...sp].sort((a,b)=>b.i-a.i))for(const p of s.pixels){const k=((p.y-top)*w+p.x-left)*4;rgba.set([p.c&255,p.c>>8&255,p.c>>16&255,255],k);}
    return {w,h,rgba,x:left,y:top,slots:sp.map(s=>s.i),paletteIndices:Array.from({length:16},(_,i)=>ppu.vramMem[0x3f10+i]&63)};
  }
  // Background items are not necessarily hardware sprites. Key only a
  // known flat background, require a full surrounding border of that color,
  // and reject every overlapping opaque OAM pixel before accepting the crop.
  function captureBackground(frame,rect,bg,sprites=[]){
    const {x,y,w,h}=rect;
    if(!frame||frame.length!==256*240||![x,y,w,h].every(Number.isInteger)||w<1||h<1||w>64||h>64||x<1||y<1||x+w>=256||y+h>=240)throw Error("Background capture is clipped or invalid.");
    if(!Array.isArray(bg)||bg.length!==3||bg.some(c=>!Number.isInteger(c)||c<0||c>255))throw Error("Choose an exact background RGB.");
    const key=bg[0]|bg[1]<<8|bg[2]<<16;
    for(let row=y-1;row<=y+h;row++)for(let col=x-1;col<=x+w;col++){
      if(row!==y-1&&row!==y+h&&col!==x-1&&col!==x+w)continue;
      if((frame[row*256+col]&0xffffff)!==key)throw Error("Background border is not flat.");
    }
    if(sprites.some(s=>s.pixels.some(p=>p.x>=x&&p.x<x+w&&p.y>=y&&p.y<y+h)))throw Error("OAM overlaps the background capture.");
    const rgba=new Uint8ClampedArray(w*h*4);let opaque=0;
    for(let row=0;row<h;row++)for(let col=0;col<w;col++){
      const c=frame[(y+row)*256+x+col]&0xffffff;if(c===key)continue;
      rgba.set([c&255,c>>8&255,c>>16&255,255],(row*w+col)*4);opaque++;
    }
    if(!opaque||opaque===w*h)throw Error("Background crop has no isolated foreground.");
    return {x,y,w,h,rgba,slots:[],captureKind:"background-color-keyed",backgroundRGB:bg.slice()};
  }
  function match(p,frame){
    if(!frame||frame.length!==256*240)return {matched:0,opaque:0};
    let matched=0,opaque=0;
    for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){
      const i=(y*p.w+x)*4;if(!p.rgba[i+3])continue;opaque++;
      const v=frame[(p.y+y)*256+p.x+x]&0xffffff,c=p.rgba[i]|p.rgba[i+1]<<8|p.rgba[i+2]<<16;if(v===c)matched++;
    }
    return {matched,opaque};
  }
  const clone=p=>({...p,rgba:p.rgba.slice()});
  const equal=(a,b)=>a.w===b.w&&a.h===b.h&&a.rgba.every((x,i)=>x===b.rgba[i]);
  // Keep observed duration, including repeated frames. Use a common bottom
  // aligned canvas, while retaining native tile widths/height in metadata.
  function sheet(samples){
    if(!Array.isArray(samples)||!samples.length||samples.length>120)throw Error("Capture 1–120 consecutive frames.");
    const w=Math.max(...samples.map(p=>p.w)),h=Math.max(...samples.map(p=>p.h)),frames=[],timeline=[],unique=[];
    if(w>64||h>64)throw Error("Animation bounds exceed 64 pixels.");
    for(const p of samples){
      let k=unique.findIndex(q=>equal(p,q));if(k<0){k=unique.length;unique.push(clone(p));}
      const key="frame-"+String(k+1).padStart(3,"0"),last=timeline.at(-1);
      if(last?.key===key)last.durationFrames++;else timeline.push({key,durationFrames:1});
    }
    const cols=Math.min(8,unique.length),width=cols*w,height=Math.ceil(unique.length/cols)*h,rgba=new Uint8ClampedArray(width*height*4);
    unique.forEach((p,i)=>{
      const x=i%cols*w,y=Math.floor(i/cols)*h;
      frames.push({key:"frame-"+String(i+1).padStart(3,"0"),x,y,w,h,nativeWidth:p.w,nativeHeight:p.h,...(p.paletteIndices?{paletteIndices:p.paletteIndices}: {})});
      for(let r=0;r<p.h;r++)rgba.set(p.rgba.subarray(r*p.w*4,(r+1)*p.w*4),((y+h-p.h+r)*width+x)*4);
    });
    return {image:{w:width,h:height,rgba},animation:{kind:"observed-nes-sprite",frameRate:60.0988,frames,timeline,finalFrame:timeline.at(-1).key,observedFrames:samples.length,loop:false}};
  }
  // Deterministic isolated input-driven scenes. No arbitrary RAM writes.
  async function add(game,_rom,register,opts){
    const src=await identify(opts.source.file);if(!src||src.game!==game||src.hash!==opts.source.hash)throw Error("Mario cartridge revision mismatch.");
    if(!opts.jsnes?.NES)throw Error("NES runtime unavailable.");
    let raw="", framebuffer, frameNo=0, raster=null;
    const inputTrace=[];
    for(let i=0;i<src.file.length;i+=16384)raw+=String.fromCharCode(...src.file.subarray(i,i+16384));
    const core=new opts.jsnes.NES({emulateSound:false,onFrame:b=>{framebuffer=Uint32Array.from(b)}});
    core.loadROM(raw);
    async function advance(count,keys=[]){
      for(const k of keys)core.buttonDown(1,k);
      try{for(let i=0;i<count;i++){if(raster)raster.clear();if(opts.observeCapture)inputTrace[frameNo]=keys.reduce((m,k)=>m|1<<k,0);core.frame();frameNo++;if(frameNo%60===0)await opts.checkpoint?.();}}
      finally{for(const k of keys)core.buttonUp(1,k);}
    }
    function pose(slots,expected,required=true,maxSize=32){
      if(typeof slots==="function")slots=slots(frameNo);
      // MMC3 can replace the sprite CHR bank at the HUD split. Only use
      // render-time snapshots whose complete bounds were in that raster
      // segment and whose opaque pixels match the completed framebuffer.
      const candidates=raster?.get(slots.join(","))||[];
      const p=raster?candidates.find(q=>(!expected||expected(q))&&match(q,framebuffer).opaque>0&&match(q,framebuffer).matched===match(q,framebuffer).opaque):capture(core.ppu,slots,{maxSize,required});
      if(!p)throw Error("No exact render-time sprite match at frame "+frameNo);
      if(expected&&(!expected(p)))throw Error("Unexpected Mario capture bounds at frame "+frameNo);
      const evidence=match(p,framebuffer);
      if(!evidence.opaque||evidence.matched!==evidence.opaque)throw Error("Sprite was obscured or did not match the rendered frame at "+frameNo);
      return {...p,sourceFrame:frameNo,evidence};
    }
    function watchRaster(slotGroups){
      raster=new Map();
      const ppu=core.ppu,render=ppu.renderFramePartially;
      if(typeof render!=="function")throw Error("NES runtime lacks raster observation.");
      ppu.renderFramePartially=function(start,count){
        if(count>0&&this.f_spVisibility){
          for(const slots of slotGroups){
            try{
              const q=capture(this,slots,{maxSize:32,required:true});
              if(q.y<start||q.y+q.h>start+count)continue;
              const k=slots.join(","),list=raster.get(k)||[];
              list.push(q);raster.set(k,list);
            }catch{/* No complete sprite in this raster segment. */}
          }
        }
        return render.call(this,start,count);
      };
    }
    function observe(name,group,samples){if(opts.observeCapture)opts.observeCapture({name,group,samples,inputMasks:Uint8Array.from(inputTrace.slice(0,frameNo))});}
    function still(group,name,slots,expected,maxSize=32){
      const p=pose(slots,expected,true,maxSize);observe(name,group,[p]);register(group,name,()=>clone(p),undefined,{nativeCapture:{sourceFrame:p.sourceFrame,matched:p.evidence.matched,opaque:p.evidence.opaque,paletteIndices:p.paletteIndices}});
    }
    function stillBackground(group,name,rect,bg,expectedOpaque){
      const p=captureBackground(framebuffer,rect,bg,ForgeNESDiscovery.sprites(core.ppu));
      const evidence=match(p,framebuffer);
      if(evidence.opaque!==expectedOpaque||evidence.matched!==evidence.opaque)throw Error("Unexpected background object at frame "+frameNo);
      observe(name,group,[{...p,sourceFrame:frameNo,evidence}]);
      register(group,name,()=>clone(p),undefined,{nativeCapture:{sourceFrame:frameNo,...evidence,captureKind:p.captureKind,backgroundRGB:p.backgroundRGB}});
    }
    async function motion(name,slots,frames,keys,expected,required=true,maxSize=32){
      const samples=[];for(let i=0;i<frames;i++){await advance(1,typeof keys==="function"?keys(i):keys);samples.push(pose(slots,expected,required,maxSize));}
      observe(name,"Animations",samples);
      const built=sheet(samples);
      register("Animations",name,()=>clone(built.image),undefined,{animation:built.animation,nativeCapture:{startFrame:samples[0].sourceFrame,endFrame:samples.at(-1).sourceFrame,matched:samples.reduce((n,p)=>n+p.evidence.matched,0),opaque:samples.reduce((n,p)=>n+p.evidence.opaque,0),
        screenBounds:{startX:samples[0].x,startY:samples[0].y,endX:samples.at(-1).x,endY:samples.at(-1).y,minY:Math.min(...samples.map(p=>p.y)),minHeight:Math.min(...samples.map(p=>p.h)),maxHeight:Math.max(...samples.map(p=>p.h))}}});
    }
    if(game==="smb1"){
      const slots=[5,6,7,8],small=p=>p.w===16&&p.h===16&&p.y>=110&&p.y<=193;
      await advance(120);await advance(1,[3]);await advance(160);
      still("Characters","Small Mario standing",slots,small);
      await motion("Small Mario walking right",slots,75,[7],small);
      await motion("Small Mario jumping right",slots,24,[7,0],small);
      core.reloadROM();frameNo=0;
      await advance(120);await advance(1,[3]);await advance(160);await advance(65,[7]);
      await advance(30,[6]);
      await motion("Small Mario walking left",slots,18,[6],small);
      await motion("Small Mario jumping left",slots,24,[6,0],small);
      // Restart a new live run to isolate a first question-block coin and
      // the observed first mushroom, using only controller inputs.
      core.reloadROM();frameNo=0;
      await advance(120);await advance(1,[3]);await advance(160);
      await advance(150,[7]);await advance(10);await advance(20,[0]);
      still("Items","Coin from question block",[52,53],p=>p.w<=8&&p.h===16);
      core.reloadROM();frameNo=0;
      await advance(120);await advance(1,[3]);await advance(160);
      await advance(140,[7]);await advance(50,[7,0]);await advance(40,[7]);await advance(60);
      await advance(22,[6]);await advance(10);await advance(80,[0]);await advance(5);await advance(80,[0]);
      still("Items","Super mushroom",[10,11,12,13],p=>p.w===16&&p.h===16);
      const rotatingItem=f=>[[10,11,12,13],[28,29,30,31],[42,43,44,45]][f%3];
      const mushroomState=structuredClone(core.toJSON()),mushroomFrame=frameNo;
      await motion("Super mushroom moving",rotatingItem,12,[],p=>p.w===16&&p.h===16);
      core.fromJSON(structuredClone(mushroomState));frameNo=mushroomFrame;
      // Follow the moving mushroom and wait for the growth animation to end.
      const bigSlots=[1,2,3,4,5,6,7,8],big=p=>p.w===16&&p.h===32;
      await advance(76,[7]);
      await motion("Mario mushroom growth transformation",bigSlots,49,i=>i<14?[7]:[],p=>p.w===16&&[16,24,32].includes(p.h),false);
      await advance(25);
      if(core.cpu.mem[0x756]!==1)throw Error("Super Mushroom did not increase Mario's size.");
      still("Characters","Super Mario standing",bigSlots,big);
      const grownState=structuredClone(core.toJSON()),grownFrame=frameNo;
      await motion("Super Mario walking left",bigSlots,40,[6],big);
      await advance(35);
      await motion("Super Mario walking right",bigSlots,30,[7],big);
      await motion("Super Mario jumping right",bigSlots,40,[7,0],big);
      await advance(45);
      await motion("Super Mario crouching",bigSlots,20,[5],p=>p.w===16&&[16,24,32].includes(p.h),false);
      // Resume from the actually collected mushroom, traverse the four
      // pipes and reveal the hidden 1-up before the first pit.
      core.fromJSON(structuredClone(grownState));frameNo=grownFrame;
      for(let i=0;i<5;i++){await advance(40,[7,0]);await advance(50,[7]);}
      await advance(10,[7]);await advance(20);await advance(40,[0]);await advance(45);
      still("Items","1-up mushroom from hidden block",[28,29,30,31],p=>p.w===16&&p.h===16&&p.y===113);
      const oneUpState=structuredClone(core.toJSON()),oneUpFrame=frameNo;
      await motion("1-up mushroom moving",rotatingItem,12,[],p=>p.w===16&&p.h===16);
      core.fromJSON(structuredClone(oneUpState));frameNo=oneUpFrame;
      // After crossing the pit, strike the lower question block while big.
      await advance(30);await advance(29,[7]);await advance(60,[7,0]);await advance(20,[7]);await advance(20);
      await advance(27,[7]);await advance(30);await advance(30,[0]);await advance(80);
      await advance(20,[6]);await advance(15);await advance(40,[0]);await advance(60);
      const itemSlots=f=>[[10,11,12,13],[28,29,30,31],[42,43,44,45]][f%3];
      still("Items","Fire flower",itemSlots,p=>p.w===16&&p.h===16&&p.y===128);
      await motion("Fire flower palette cycling",itemSlots,20,[],p=>p.w===16&&p.h===16&&p.y===128);
      // Jump onto the block from the side to collect the flower.
      await advance(20,[7]);await advance(20);await advance(40,[6,0]);await advance(60);
      if(core.cpu.mem[0x756]!==2)throw Error("Fire Flower was not collected.");
      await advance(30,[7]);await motion("Fire Mario firing right",bigSlots,20,[1],big);
      still("Characters","Fire Mario stance",bigSlots,big);
      still("Items","Fireball in flight",[32],p=>p.w===8&&p.h===8&&p.x>130);
      const fireState=structuredClone(core.toJSON()),fireFrame=frameNo;
      await advance(35);
      await motion("Fire Mario crouching",bigSlots,20,[5],p=>p.w===16&&[16,24,32].includes(p.h),false);
      core.fromJSON(structuredClone(fireState));frameNo=fireFrame;
      await advance(35);
      await motion("Fire Mario walking left",bigSlots,30,[6],big);
      await advance(25);
      const leftFireState=structuredClone(core.toJSON()),leftFireFrame=frameNo;
      await motion("Fire Mario jumping left",bigSlots,24,[6,0],big);
      core.fromJSON(structuredClone(leftFireState));frameNo=leftFireFrame;
      await motion("Fire Mario firing left",bigSlots,20,[1],big);
      core.fromJSON(structuredClone(leftFireState));frameNo=leftFireFrame;
      await motion("Fire Mario walking right",bigSlots,20,[7],big);
      await motion("Fire Mario jumping right",bigSlots,18,[7,0],big);
      // Fresh branch from the genuine Fire Flower collection. Cross the
      // second pit and strike the right brick of the lower two-brick pair.
      core.fromJSON(structuredClone(fireState));frameNo=fireFrame;
      await advance(55,[7,1]);await advance(60,[7,0,1]);await advance(1);
      await advance(10,[7,1]);await advance(1,[7]);await advance(30,[7,1]);
      await advance(18,[7]);await advance(10,[6]);await advance(12);
      await advance(25,[0]);await advance(55);
      still("Items","Starman from World 1-1 brick",rotatingItem,p=>p.w===16&&p.h===16&&p.y<119);
      await motion("Starman bouncing and palette cycling",rotatingItem,16,[],p=>p.w===16&&p.h===16&&p.y<119);
      await advance(60,[7,0,1]);
      if(core.cpu.mem[0x79f]===0)throw Error("Starman was not collected.");
      await motion("Invincible Fire Mario running right",bigSlots,20,[7,1],big);
      // Select two players. Let Mario lose a life to the first Goomba;
      // player two's turn must genuinely be selected by the game.
      core.reloadROM();frameNo=0;
      await advance(120);await advance(1,[2]);await advance(10);await advance(1,[3]);await advance(160);
      await advance(180,[7]);await advance(43);
      await motion("Small Mario death bounce",slots,32,[],p=>p.w===16&&p.h===16&&p.y>=100&&p.y<181);
      await advance(360);
      if(core.cpu.mem[0x753]!==1)throw Error("Two-player Luigi turn did not start.");
      still("Characters","Small Luigi two-player stance",slots,small);
    }else if(game==="smb2"){
      await advance(120);await advance(8,[3]);await advance(180);
      for(const [name,slots,x] of [["Mario",[4,5,6,7],72],["Luigi",[8,9,10,11],104],["Toad",[12,13,14,15],136],["Princess",[16,17,18,19],168]])still("Characters",name+" selection pose",slots,p=>p.x===x&&p.w===16&&p.h===32);
      await advance(8,[0]);await advance(600);
      still("Characters","Mario opening stance",[8,9,10,11],p=>p.w===16&&p.h===32);
      await motion("Mario walking right",[8,9,10,11],18,[7],p=>p.w===16&&p.h===32);
      core.reloadROM();frameNo=0;
      await advance(120);await advance(8,[3]);await advance(180);await advance(8,[0]);await advance(600);
      await motion("Mario jumping",[8,9,10,11],24,[0],p=>p.w===16&&p.h===32);
      core.reloadROM();frameNo=0;
      await advance(120);await advance(8,[3]);await advance(180);await advance(8,[0]);await advance(600);
      await motion("Mario crouching",[8,9,10,11],16,[5],p=>p.w===16&&[16,32].includes(p.h),false);
      // Each selection is made with actual menu inputs and verified via the
      // character-specific palette observed in the opening level.
      const actor=[8,9,10,11],tall=p=>p.w===16&&p.h===32;
      for(const [character,selection,colors] of [
        ["Luigi",1,[1,42,54]],["Toad",2,[1,48,39]],["Princess",3,[6,37,54]]
      ]){
        core.reloadROM();frameNo=0;
        await advance(120);await advance(8,[3]);await advance(180);
        for(let i=0;i<selection;i++){await advance(8,[7]);await advance(8);}
        await advance(8,[0]);await advance(600);
        const p=pose(actor,tall);
        if(colors.some((c,i)=>p.paletteIndices[i+1]!==c))throw Error("Unexpected playable character palette: "+character);
        still("Characters",character+" opening stance",actor,tall);
        // Branch each input clip from the same live, grounded opening
        // state. This is an in-memory emulator checkpoint, not a RAM edit
        // or distributed save. It avoids direction-change inertia and
        // attempting to crouch while still airborne.
        const checkpoint=structuredClone(core.toJSON()),origin=frameNo;
        const restore=()=>{core.fromJSON(structuredClone(checkpoint));frameNo=origin;};
        await motion(character+" walking right",actor,18,[7],tall);
        restore();
        await motion(character+" walking left",actor,18,[6],tall);
        restore();
        await motion(character+" jumping",actor,24,[0],tall);
        restore();
        await motion(character+" crouching",actor,16,[5],p=>p.w===16&&[16,32].includes(p.h),false);
        restore();
        await advance(60,[5]);
        await motion(character+" charged jump",actor,40,[0],p=>p.w===16&&[16,32].includes(p.h),false);
        if(character==="Princess"){
          restore();await advance(12,[0]);await advance(2);
          await motion("Princess hovering",actor,30,[0],tall);
          restore();await advance(12,[0]);await advance(2);
          await motion("Princess hovering right",actor,24,[0,7],tall);
          restore();await advance(12,[0]);await advance(2);
          await motion("Princess hovering left",actor,24,[0,6],tall);
        }
      }
      core.reloadROM();frameNo=0;
      await advance(120);await advance(8,[3]);await advance(180);await advance(8,[0]);await advance(600);
      const marioStart=structuredClone(core.toJSON()),marioFrame=frameNo;
      await motion("Mario walking left",actor,18,[6],tall);
      core.fromJSON(structuredClone(marioStart));frameNo=marioFrame;
      await advance(60,[5]);
      await motion("Mario charged jump",actor,40,[0],p=>p.w===16&&[16,32].includes(p.h),false);
      // Traverse the opening descent and enter the first exterior door.
      // Pull the first grass sprout, then wait until the vegetable is held
      // above the player's head (complete and unobscured).
      core.reloadROM();frameNo=0;
      await advance(120);await advance(8,[3]);await advance(180);await advance(8,[0]);await advance(600);
      await advance(70,[7]);await advance(100);await advance(50,[7]);await advance(100);
      await advance(112,[7]);await advance(20,[4]);await advance(120);
      await advance(44,[7]);await advance(12);await advance(32,[1]);
      const heldState=structuredClone(core.toJSON()),heldFrame=frameNo;
      await advance(4);
      still("Items","Vegetable from first grass sprout",[4,5],p=>p.w===16&&p.h===16&&p.y===170);
      core.fromJSON(structuredClone(heldState));frameNo=heldFrame;
      await motion("Mario carrying vegetable walking right",[4,5,8,9,10,11],24,[7],p=>p.w===16&&p.h===38,true,48);
      // Throw at the approaching enemy, then pluck the next grass sprout.
      const carriedState=structuredClone(core.toJSON()),carriedFrame=frameNo;
      await advance(1,[1]); // The first release frame overlaps the player's head.
      await motion("Mario vegetable throw follow-through",actor,14,[],tall);
      core.fromJSON(structuredClone(carriedState));frameNo=carriedFrame;
      await advance(1,[1]);await advance(4);
      const thrownSlots=[40,20,32,28,48,36,24,44,16,40,20].map(i=>[i,i+1]);
      await motion("Vegetable thrown in flight",f=>thrownSlots[f-1606],11,[],p=>p.w===16&&p.h===16&&p.x>=120&&p.y>=168&&p.y<=174);
      core.fromJSON(structuredClone(carriedState));frameNo=carriedFrame;
      await advance(1,[1]);await advance(24);await advance(10,[7]);await advance(14);await advance(32,[1]);await advance(4);
      still("Items","Small vegetable from second grass sprout",[4,5],p=>p.w===16&&p.h===16&&p.y===170);
      // Open the exterior door as Luigi, whose movement differs from
      // Mario. Use a separate input-only replay and retain the complete
      // carried vegetable plus actor instead of cutting off the item.
      core.reloadROM();frameNo=0;
      await advance(120);await advance(8,[3]);await advance(180);await advance(8,[7]);await advance(8);await advance(8,[0]);await advance(600);
      await advance(70,[7]);await advance(100);await advance(50,[7]);await advance(100);await advance(112,[7]);await advance(20,[4]);await advance(120);
      await advance(44,[7]);await advance(12);await advance(32,[1]);await advance(24,[7]);await advance(1,[1]);await advance(24);await advance(10,[7]);await advance(14);await advance(32,[1]);await advance(4);
      await advance(1,[1]);await advance(76,[7]);await advance(12);await advance(32,[1]);await advance(4);
      await advance(1,[1]);await advance(20,[7]);await advance(40,[7,0]);await advance(20,[7]);await advance(20);await advance(30,[7]);await advance(20);
      await advance(36,[7]);await advance(14);await advance(20,[4]);await advance(120);await advance(10,[7]);await advance(8);await advance(20,[4]);await advance(120);
      await advance(44,[7]);await advance(12);await advance(32,[1]);await advance(4);
      const carried=[4,5,8,9,10,11],held=p=>p.w===16&&p.h>=36&&p.h<=44;
      still("Characters","Luigi holding vegetable",carried,held,48);
      await motion("Luigi carrying vegetable walking right",carried,30,[7],held,true,48);
      await advance(1,[1]);
      await motion("Luigi vegetable throw follow-through",actor,14,[],tall);
      await advance(11);
      const threwState=structuredClone(core.toJSON()),threwFrame=frameNo;
      // Continue the live Luigi route with a charged jump over the wall.
      // The cherry is a background tile against isolated flat sky, not OAM.
      await advance(65,[7,0]);await advance(30,[7]);await advance(60,[7,0]);await advance(20,[7]);await advance(50);
      await advance(60,[5]);await advance(60,[0,7]);await advance(40,[7]);await advance(12);
      stillBackground("Items","Cherry in World 1-1",{x:154,y:112,w:16,h:16},[60,171,255],96);
      core.fromJSON(structuredClone(threwState));frameNo=threwFrame;
      await advance(20,[7]);await advance(40,[7,0]);await advance(15,[7]);
      await advance(30,[7]);await advance(40,[7,0]);await advance(20,[7]);
      await advance(48,[7]);await advance(40);
      const smallLuigi=p=>p.w===16&&p.h===32&&p.rgba.reduce((n,c,i)=>n+(i%4===3&&c===255?1:0),0)<300;
      still("Characters","Small Luigi after damage",actor,smallLuigi);
      // Camera scroll holds Luigi at screen center during this leftward
      // movement; label the observed facing/walk cycle, not screen travel.
      await motion("Small Luigi left-facing walk cycle",actor,12,[6],smallLuigi);
    }else{
      await advance(190);
      const title=p=>p.w===16&&p.h===32;
      still("Characters","Mario title demo pose",[4,5,7,8],title);
      still("Characters","Luigi title demo pose",[10,11,13,14],title);
      await motion("Mario title demo walking left",[4,5,7,8],20,[],title);
      await motion("Luigi title demo jumping right",[10,11,13,14],45,[],title);
      // The built-in demonstration actually collects a leaf and changes
      // Mario into Raccoon Mario. Title-demo evidence is explicitly distinct
      // from the separate World 1-1 item/character captures.
      await advance(165);
      const titleStar=p=>p.w===16&&p.h===16&&p.x>=208&&p.x<=228&&p.y>=130&&p.y<=177;
      still("Items","Super Star title demo",[16,17],titleStar);
      await motion("Super Star title demo bounce",[16,17],18,[],titleStar);
      await advance(47);
      await motion("Super Leaf title demo drifting",[20,21],50,[],p=>p.w===16&&p.h===16);
      still("Items","Super Leaf title demo",[20,21],p=>p.w===16&&p.h===16);
      await advance(60);
      const raccoon=[4,5,6,7,8],raccoonBounds=p=>p.w===24&&p.h===32;
      still("Characters","Raccoon Mario title demo airborne",raccoon,raccoonBounds);
      await motion("Raccoon Mario title demo slow fall left",raccoon,55,[],raccoonBounds);
      await advance(55);
      await motion("Raccoon Mario title demo walking right",raccoon,30,[],raccoonBounds);
      await motion("Raccoon Mario title demo tail attack",[4,5,6,7,8,9],15,[],raccoonBounds,false);
      await advance(100);
      still("Characters","Raccoon Mario title demo stance",raccoon,raccoonBounds);
      // Enter World 1-1 through the live world map, not the title demo.
      core.reloadROM();frameNo=0;
      await advance(120);await advance(8,[3]);await advance(180);await advance(8,[3]);await advance(220);
      await advance(10,[7]);await advance(50);await advance(10,[4]);await advance(50);await advance(10,[0]);await advance(149);
      const actor=[10,11],small=p=>p.w===16&&p.h===16;
      const bigActor=[10,11,13,14];
      const rotatingPairs=[28,52,22,58,16,40,34,46].map(i=>[i,i+1]);
      watchRaster([actor,bigActor,[28],[22],[16],[58],[52],[40],[34],...rotatingPairs]);
      await advance(1);
      still("Characters","Small Mario World 1-1 stance",actor,small);
      await motion("Small Mario World 1-1 walking right",actor,50,[7],small);
      await motion("Small Mario World 1-1 jumping right",actor,55,[7,0],small);
      await advance(15,[7]);await advance(12);
      await advance(30,[0]);
      still("Items","Coin from World 1-1 question block",[28],p=>p.w===8&&p.h===16);
      await motion("World 1-1 question-block coin spinning",f=>[[22],[16],[58],[52],[40],[34]][f-979],6,[],p=>p.w===8&&p.h===16&&p.y<40&&p.x>110);
      await advance(14);await motion("Small Mario World 1-1 walking left",actor,10,[6],small);await advance(8);await motion("Small Mario World 1-1 jump facing left",actor,20,[0],small);await advance(20);
      await advance(15,[6]);await advance(10);await advance(20,[0]);
      still("Items","Super mushroom from World 1-1",[28,29],small);
      await motion("World 1-1 super mushroom moving",f=>rotatingPairs[(f-1101)%8],12,[],p=>small(p)&&p.y===50);
      // The same moving item is collected in the level, rather than
      // substituting the red title-sequence pose for Super Mario.
      await advance(8);await advance(60,[6]);await advance(70);
      const big=p=>p.w===16&&p.h===32;
      still("Characters","Super Mario World 1-1 stance",bigActor,big);
      // Test the running acceleration and opposite input from the same
      // genuinely grown character. Restore the raster observer after state load.
      const superState=structuredClone(core.toJSON()),superFrame=frameNo;
      // Hit the next question block while big. The rising object is the
      // 100-point score popup (not a leaf); preserve it as an effect.
      await advance(36,[7]);await advance(12);await advance(24,[0]);await advance(30);
      still("Effects","100-point popup from World 1-1 question block",[16,17],p=>small(p)&&p.y===79);
      const scoreSlots=[28,52,28,16,34,16,58,46,22,28,58,52,52,40,16,16].map(i=>[i,i+1]);
      await motion("100-point popup rising",f=>scoreSlots[f-1354],16,[],p=>small(p)&&p.y>=67&&p.y<=78);
      core.fromJSON(structuredClone(superState));frameNo=superFrame;
      watchRaster([actor,bigActor,[28],[22],[16],[58],[52],[40],[34],...rotatingPairs]);
      await motion("Super Mario World 1-1 running right",bigActor,30,[7,1],big);
      await motion("Super Mario World 1-1 skid turning left",bigActor,12,[6,1],big);
      core.fromJSON(structuredClone(superState));frameNo=superFrame;
      watchRaster([actor,bigActor,[28],[22],[16],[58],[52],[40],[34],...rotatingPairs]);
      await motion("Super Mario World 1-1 walking right",bigActor,30,[7],big);
      await motion("Super Mario World 1-1 jumping right",bigActor,30,[7,0],big);
      await advance(60);
      await motion("Super Mario World 1-1 crouching",bigActor,16,[5],big);
      await motion("Super Mario World 1-1 walking left",bigActor,25,[6],big);
      await motion("Super Mario World 1-1 jumping left",bigActor,12,[6,0],big);
    }
  }
  return Object.freeze({profiles,supports,identify,capture,captureBackground,match,sheet,add});
})();
