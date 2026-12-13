// Original Dragon Warrior acquisition and animation reader. All artwork is
// decoded locally from the pinned cartridge; native observations supply only
// placement, palette references, event timing, and glyph IDs.
const ForgeDWEventArt=(()=>{
  const definitions={
    dw1:{length:0x14000,font:0x11000,stride:16,palette:0x1a56,art:()=>ForgeDW1Art,id:0,w:19,h:18,x:0,y:0,
      clips:[['hit-flash','Slime — damage flash',['normal','flash'],[ ['flash',2],['normal',3],['flash',2],['normal',3],['flash',2],['normal',3],['flash',2],['normal',3],['flash',2] ]]]},
    dw2:{length:0x40000,font:0x3043,stride:8,palette:0xfc92,art:()=>ForgeDW2Art,id:1,w:17,h:18,x:2,y:2,
      clips:[['screen-shake','Slime — enemy attack screen shake',['normal','up','left'],Array.from({length:3},()=>[['up',2],['normal',2],['left',2],['normal',2]]).flat().slice(0,-1)],
        ['hit-blink','Slime — damage blink',['normal','hidden'],[['hidden',3],['normal',3],['hidden',3],['normal',3],['hidden',3],['normal',3],['hidden',3]]]]},
    dw3:{length:0x80000,font:0x175f9,stride:8,palette:0x9632,art:()=>ForgeDW3Art,id:0,w:15,h:16,x:0,y:0,
      clips:[['hit-blink','Slime — damage blink',['normal','hidden'],[['hidden',4],['normal',3],['hidden',4],['normal',3],['hidden',4],['normal',3],['hidden',4]]]]},
    dw4:{length:0x80000,font:0x63835,stride:8,palette:0x49926,art:()=>ForgeDW4Art,id:0,w:15,h:16,x:0,y:0,
      clips:[['hit-blink','Slime — damage blink',['normal','hidden'],[['hidden',3],['normal',3],['hidden',3],['normal',3],['hidden',3],['normal',3],['hidden',3]]]]}
  };
  function config(game,r){
    const d=definitions[game];
    if(!d||!(r instanceof Uint8Array)||r.length!==d.length)throw Error('Invalid Dragon Warrior event cartridge payload');
    return d;
  }
  const supports=game=>Object.hasOwn(definitions,game);
  function colors(codes){
    if(codes.length!==4||codes.some(n=>!Number.isInteger(n)||n<0||n>63))throw Error('Invalid native event palette');
    return codes.map(n=>ForgeCore.NES[n]);
  }
  // Authentic shop table and price indices observed in the pinned DWII ROM.
  // Keep the verification tied to the native row/slot, rather than silently
  // treating an arbitrary inventory glyph crop as a verified transaction.
  function shopPurchase(game,r,m){
    if(game!=='dw2'||!m||![m.itemId,m.shopRow,m.shopSlot,m.nativePrice].every(Number.isInteger)||
      m.itemId<1||m.itemId>63||m.shopRow<0||m.shopRow>=19||m.shopSlot<0||m.shopSlot>=6||m.nativePrice<1||m.nativePrice>65535)throw Error('Invalid native shop metadata');
    const paid=m.bonusOfItemId??m.itemId;
    if(!Number.isInteger(paid)||paid<1||paid>63||(m.bonusOfItemId!==undefined&&m.itemId!==51))throw Error('Invalid native shop bonus');
    const item=r[0x19f8a+m.shopRow*6+m.shopSlot],at=0x19ffc+paid*2,price=r[at]|r[at+1]<<8;
    if(item!==paid||price!==m.nativePrice)throw Error('Native shop table or price mismatch');
    return {...m};
  }
  function acquisition(game,r,id){
    const d=config(game,r),entry=ForgeDWEventLayouts[game].find(e=>e[0]===id);
    if(!entry)throw Error('Unknown acquisition event');
    const [, ,rows,pal,shop]=entry;
    if(shop)shopPurchase(game,r,shop);
    if(pal){
      const palette=colors(pal);
      if(rows.length!==4||rows.some(at=>!Number.isInteger(at)||at<0||at+16>r.length))throw Error('Invalid treasure tile source');
      return ForgeExplorerCore.compose(rows.map((at,i)=>({x:(i%2)*8,y:(i>>1)*8,indices:ForgeExplorerCore.tile(r,at,'Nes2'),palette,transparent:false})),16,16);
    }
    const palette=colors([15,...r.subarray(d.palette,d.palette+3)]),w=rows[0].length*8,h=rows.length*8,parts=[];
    for(let y=0;y<rows.length;y++){
      if(rows[y].length*8!==w)throw Error('Invalid event glyph row');
      for(let x=0;x<rows[y].length;x++){
        const c=rows[y][x];if(c===-1)continue;
        if(!Number.isInteger(c)||c<0||c>=128)throw Error('Invalid event glyph');
        const at=d.font+c*d.stride,bytes=new Uint8Array(16);
        bytes.set(r.subarray(at,at+d.stride));
        parts.push({x:x*8,y:y*8,indices:ForgeExplorerCore.tile(bytes,0,'Nes2'),palette,transparent:true});
      }
    }
    // Acquisition text can span more than the 128px manual tile board.
    // Keep the native line break and transparent blank cells at full width.
    if(!Number.isInteger(w)||w<8||w>176||h<8||h>80)throw Error('Invalid event text canvas');
    const rgba=new Uint8ClampedArray(w*h*4);
    for(const p of parts)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      const index=p.indices[y*8+x];if(!index)continue;
      rgba.set([...ForgeCore.rgb(p.palette[index]),255],((p.y+y)*w+p.x+x)*4);
    }
    return {w,h,rgba};
  }
  function frame(game,r,key){
    const d=config(game,r),valid=new Set(d.clips.flatMap(c=>c[2]));
    if(!valid.has(key))throw Error('Unknown combat frame');
    const rgba=new Uint8ClampedArray(d.w*d.h*4);
    if(key==='hidden')return {w:d.w,h:d.h,rgba};
    const p=d.art().enemy(r,d.id),x=d.x-(key==='left'?2:0),y=d.y-(key==='up'?2:0);
    if(x<0||y<0||x+p.w>d.w||y+p.h>d.h)throw Error('Combat frame exceeds observed bounds');
    // DW1's native hit routine replaces all nonzero sprite palette entries.
    // Its opaque black silhouette pixels must flash as well.
    const flashCode=key==='flash'?r[0x1a7f]:null;
    if(flashCode!==null&&(flashCode>63||r.subarray(0x1a7f,0x1a8b).some(v=>v!==flashCode)))throw Error('Invalid damage-flash palette');
    const flash=flashCode===null?null:ForgeCore.rgb(ForgeCore.NES[flashCode]);
    for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
      const at=(j*p.w+i)*4,to=((j+y)*d.w+x+i)*4;if(!p.rgba[at+3])continue;
      if(flash)rgba.set([...flash,255],to);else rgba.set(p.rgba.subarray(at,at+4),to);
    }
    return {w:d.w,h:d.h,rgba};
  }
  // Preserve the full native enemy anchor while background and sprite placements
  // are erased/restored separately. A partial image must not be independently
  // trimmed, or its apparent position changes. Only ROM-derived tiles are drawn.
  function composeVisibleParts(parts,w,h,visibleParts){
    if(!Array.isArray(visibleParts)||visibleParts.some(i=>!Number.isInteger(i)||i<0||i>=parts.length)||new Set(visibleParts).size!==visibleParts.length)throw Error('Invalid visible monster placements');
    const full=ForgeExplorerCore.compose(parts,w,h),selected=new Set(visibleParts);
    let left=w,top=h,right=-1,bottom=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(full.rgba[(y*w+x)*4+3]){
      left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
    }
    if(right<left)throw Error('Empty monster anchor');
    const pw=right-left+1,ph=bottom-top+1,rgba=new Uint8ClampedArray(pw*ph*4);
    const image=ForgeExplorerCore.compose(parts.filter((_,i)=>selected.has(i)),w,h);
    for(let y=0;y<ph;y++)rgba.set(image.rgba.subarray(((top+y)*w+left)*4,((top+y)*w+left+pw)*4),y*pw*4);
    return {w:pw,h:ph,rgba};
  }
  function rosterFrame(game,r,clip,key){
    const d=config(game,r),state=clip.states.find(s=>s.key===key);
    if(!state)throw Error('Unknown roster combat frame');
    const rgba=new Uint8ClampedArray(clip.w*clip.h*4);
    if(state.mode==='slime-formation')return ForgeDW4Art.slimeFormation(r,clip,state.pose);
    if(state.mode==='hidden')return {w:clip.w,h:clip.h,rgba};
    if(game==='dw4'&&state.mode==='outcome')return ForgeDW4Art.outcomeFrame(r,clip,state);
    if(state.mode==='overlay'){
      if(clip.kind!=='native-screen-overlay'||!(game==='dw3'?[0x10]:[0x10,0x12,0x14,0x20,0x26,0x28,0x2a]).includes(clip.paletteCode))throw Error('Invalid native screen overlay');
      const code=clip.paletteOffset===null?clip.paletteCode:r[clip.paletteOffset];
      // III's native palette fill has an immediate color operand. IV passes
      // the observed palette color in Y to its native fill routine.
      if(code!==clip.paletteCode||(game==='dw3'&&r[clip.paletteOffset-1]!==0xa9)||
         (game==='dw4'&&(r[0x5042c]!==0x98||r[0x5042e]!==0x9d)))throw Error('Invalid screen flash palette source');
      const color=[...ForgeCore.rgb(ForgeCore.NES[code]),255];
      for(let i=0;i<rgba.length;i+=4)rgba.set(color,i);
      return {w:clip.w,h:clip.h,rgba};
    }
    const p=d.art().enemy(r,clip.monster,state.mode==='parts'?state.parts:undefined,state.mode==='gray'?'gray':undefined);
    const x=clip.pad-(state.mode==='left'?2:0),y=clip.pad-(state.mode==='up'?2:0);
    if(x<0||y<0||p.w+clip.pad!==clip.w||p.h+clip.pad!==clip.h)throw Error('Invalid roster combat frame bounds');
    let color=null;
    if(state.mode==='flash'){
      const code=r[0x1a7f];
      if(game!=='dw1'||code>63||r.subarray(0x1a7f,0x1a8b).some(v=>v!==code))throw Error('Invalid native damage flash palette');
      color=ForgeCore.rgb(ForgeCore.NES[code]);
    }else if(state.mode==='white'){
      // Malroth's native hit routine fills both palettes with its immediate
      // white operand (bank 4, CPU $90c5), not ordinary enemy visibility blink.
      const code=r[0x110c5];
      if(game!=='dw2'||r[0x110c4]!==0xa9||code!==0x30)throw Error('Invalid native white flash palette');
      color=ForgeCore.rgb(ForgeCore.NES[code]);
    }
    for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
      const at=(j*p.w+i)*4,to=((j+y)*clip.w+x+i)*4;
      if(p.rgba[at+3])rgba.set(color?[...color,255]:p.rgba.subarray(at,at+4),to);
    }
    return {w:clip.w,h:clip.h,rgba};
  }
  function rosterClips(game,r){
    config(game,r);
    const extra={dw1:[],dw2:ForgeDW2RemainingMotion,dw3:ForgeDW3RemainingMotion,dw4:ForgeDW4RemainingMotion};
    return ForgeDWCombatLayouts[game].concat(extra[game]).map(clip=>{
      const {id,label,w,h,states,timeline}=clip,cols=clip.cols||states.length,
        width=w*cols,height=h*Math.ceil(states.length/cols);
      if(width>320||height>320)throw Error('Native combat sheet exceeds editor bounds');
      const animation={schema:1,kind:clip.kind||'native-combat-effect',timingUnit:'NTSC video frames',loop:false,
        ...(clip.caster ? {caster:{...clip.caster}} : {monsterId:clip.monster}),
        frameWidth:w,frameHeight:h,frames:states.map((s,i)=>({key:s.key,x:(i%cols)*w,y:Math.floor(i/cols)*h,w,h,visible:s.mode!=='hidden'})),
        timeline:timeline.map(f=>({...f})),finalFrame:clip.finalFrame||'normal'};
      if(clip.encounterSelector!==undefined){
        if(game!=='dw4'||ForgeDW4Art.encounterGraphic(r,clip.encounterSelector)!==clip.monster)throw Error('Battle outcome encounter mismatch');
        animation.encounterSelector=clip.encounterSelector;
      }
      if(clip.arrivingMonsterId!==undefined)animation.arrivingMonsterId=clip.arrivingMonsterId;
      if(clip.screenOrigin)animation.viewport={w:256,h:240,mode:'battle-display-crop',origin:[...clip.screenOrigin]};
      if(clip.continuation)animation.continuation={...clip.continuation};
      if(clip.playbackBounds)animation.viewport.playbackBounds=[...clip.playbackBounds];
      if(clip.spellName){animation.spellName=clip.spellName;animation.nativeActionKind=clip.nativeActionKind||'spell';}
      if(clip.actionName){animation.actionName=clip.actionName;animation.nativeActionKind=clip.nativeActionKind;}
      if(clip.kind==='native-screen-overlay')animation.viewport={w:256,h:240,mode:'solid-color-overlay',paletteIndex:clip.paletteCode};
      if(states.some(s=>s.mode==='gray'))animation.viewport={w:256,h:240,mode:'nes-grayscale-mask',paletteIndexMask:0x30};
      const frame=key=>rosterFrame(game,r,clip,key);
      return {id,label,animation,legacyLabel:clip.legacyLabel,frame,render:()=>{
        const rgba=new Uint8ClampedArray(width*height*4);
        animation.frames.forEach(f=>{const p=frame(f.key);for(let y=0;y<h;y++)rgba.set(p.rgba.subarray(y*w*4,(y+1)*w*4),((f.y+y)*width+f.x)*4);});
        return {w:width,h:height,rgba};
      }};
    });
  }
  function transformationClips(r){
    config('dw4',r);
    return Object.entries(ForgeDW4NecroMotion).flatMap(([phase,d])=>d.clips.map(clip=>{
      const [, ,w,h]=d.crop,cols=clip.cols,width=w*cols,height=h*Math.ceil(clip.states.length/cols);
      if(width>320||height>320||!clip.states.includes(Number(clip.finalFrame)))throw Error('Invalid transformation sheet');
      const frame=key=>{
        if(!clip.states.includes(Number(key))||String(Number(key))!==key)throw Error('Unknown transformation frame');
        return ForgeDW4Art.transformationFrame(r,phase,Number(key));
      };
      const animation={schema:1,kind:'native-boss-transformation',timingUnit:'NTSC video frames',loop:false,monsterId:174,
        frameWidth:w,frameHeight:h,frames:clip.states.map((id,i)=>({key:String(id),x:i%cols*w,y:Math.floor(i/cols)*h,w,h,visible:true})),
        timeline:clip.timeline.map(f=>({...f})),finalFrame:clip.finalFrame,continuation:{...clip.continuation}};
      return {id:clip.id,label:clip.label,animation,frame,render:()=>{
        const rgba=new Uint8ClampedArray(width*height*4);
        for(const f of animation.frames){const p=frame(f.key);for(let y=0;y<h;y++)rgba.set(p.rgba.subarray(y*w*4,(y+1)*w*4),((f.y+y)*width+f.x)*4);}
        return {w:width,h:height,rgba};
      }};
    }));
  }
  function clips(game,r){
    const d=config(game,r);
    return d.clips.map(([id,label,keys,timeline])=>{
      const animation={schema:1,kind:'native-combat-effect',timingUnit:'NTSC video frames',loop:false,
        frameWidth:d.w,frameHeight:d.h,
        frames:keys.map((key,i)=>({key,x:i*d.w,y:0,w:d.w,h:d.h,visible:key!=='hidden'})),
        timeline:timeline.map(([key,durationFrames])=>({key,durationFrames})),finalFrame:'normal'};
      return {id,label,animation,render:()=>{
        const w=d.w*keys.length,h=d.h,rgba=new Uint8ClampedArray(w*h*4);
        keys.forEach((key,i)=>{const p=frame(game,r,key);for(let y=0;y<h;y++)rgba.set(p.rgba.subarray(y*d.w*4,(y+1)*d.w*4),(y*w+i*d.w)*4);});
        return {w,h,rgba};
      }};
    }).concat(rosterClips(game,r),game==='dw4'?transformationClips(r):[]);
  }
  function add(game,r,register){
    for(const [id,label,,,shop] of ForgeDWEventLayouts[game])register('Item acquisition',label,()=>acquisition(game,r,id),id,shop?{purchase:shopPurchase(game,r,shop)}:{});
    for(const c of clips(game,r)){
      const details={animation:c.animation};
      // Display newly identified spell names without renaming old exports.
      if(c.legacyLabel)details.id='combat-animations-'+c.legacyLabel.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+c.id;
      register('Combat animations',c.label,c.render,c.id,details);
    }
  }
  return Object.freeze({supports,acquisition,frame,clips,rosterClips,composeVisibleParts,add});
})();
