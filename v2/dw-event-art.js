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
  function acquisition(game,r,id){
    const d=config(game,r),entry=ForgeDWEventLayouts[game].find(e=>e[0]===id);
    if(!entry)throw Error('Unknown acquisition event');
    const [, ,rows,pal]=entry;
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
    });
  }
  function add(game,r,register){
    for(const [id,label] of ForgeDWEventLayouts[game])register('Item acquisition',label,()=>acquisition(game,r,id),id);
    for(const c of clips(game,r))register('Combat animations',c.label,c.render,c.id,{animation:c.animation});
  }
  return Object.freeze({supports,acquisition,frame,clips,add});
})();
