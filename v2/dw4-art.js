// Original Dragon Warrior IV native item label renderer. Item IDs and row
// placements were observed in the original inventory screen; glyph art and
// palette are read from the revision-checked user cartridge, never bundled.
const ForgeDW4Art=(()=>{
  function check(r){if(!(r instanceof Uint8Array)||r.length!==0x80000)throw Error('Expected Dragon Warrior IV cartridge payload');}
  function label(row){return row.map(c=>{
    if(c>=11&&c<=36)return String.fromCharCode(86+c);
    if(c>=37&&c<=62)return String.fromCharCode(28+c);
    if(c===0)return ' ';if(c===106)return "'";if(c===101)return '-';throw Error('Unknown menu glyph');
  }).join('').trim();}
  function items(r){
    check(r);const raw=[15,...r.subarray(0x49926,0x49929)];if(raw.some(p=>p>63))throw Error('Invalid menu palette');const palette=raw.map(p=>ForgeCore.NES[p]);
    return Object.entries(ForgeDW4ItemLayouts).map(([key,rows])=>({id:Number(key),name:rows.map(label).filter(Boolean).join(' '),render:()=>{
      const parts=[];
      rows.forEach((row,y)=>row.forEach((g,x)=>{
        if(g>=128)throw Error('Invalid menu glyph');const bytes=new Uint8Array(16);bytes.set(r.subarray(0x63835+g*8,0x6383d+g*8));
        parts.push({x:x*8,y:y*8,indices:ForgeExplorerCore.tile(bytes,0,'Nes2'),palette,transparent:true});
      }));
      const w=8*Math.max(...rows.map(row=>row.length)),h=8*rows.length;
      return ForgeNESBossCore.crop(ForgeExplorerCore.compose(parts,w,h),{x:0,y:0,w,h},{trim:true});
    }}));
  }
  const encounterMap=0x532d5,bankFlags=0x53398;
  function encounterGraphic(r,selector){
    check(r);
    if(!Number.isInteger(selector)||selector<0||selector>=bankFlags-encounterMap)throw Error('Invalid DWIV encounter selector');
    const id=r[encounterMap+selector];
    if(id>=194)throw Error('Invalid encounter graphics record');
    return id;
  }
  function graphicsBank(r,id){
    // Bank 20's selector routine handles six records before reading the packed flags.
    if([0x14,0x2e,0x3f,0xb2,0xc0].includes(id))return 20;
    if(id===0xb1)return 16;
    return 6+((r[bankFlags+(id>>>3)]>>>(7-(id&7)))&1);
  }
  function graphics(r,id){
    check(r);if(!Number.isInteger(id)||id<0||id>=194)throw Error('Invalid monster record ID');
    const at=0x533b1+id*5,n=r[at],ptr=r[at+1]|r[at+2]<<8,pp=(r[at+3]|r[at+4]<<8)+0x48000;
    const bank=graphicsBank(r,id);
    if(!n||ptr<0x8000||ptr>=0xc000||pp<0x5377b||pp>=0x54000)throw Error('Invalid monster descriptor');
    let pos=bank*0x4000+ptr-0x8000,end=(bank+1)*0x4000;
    const read=()=>{if(pos>=end)throw Error('Truncated monster stream');return r[pos++];};
    const tiles=[];
    for(let i=0;i<n;i++){
      let header,commands=0;
      do{if(++commands>128)throw Error('Unterminated monster placements');header=read();read();if(!(header&64))read();}while(!(header&128));
      let fill=0,mask=65535;if(header&8){if(header&1)fill=read();const lo=read();mask=lo|(read()<<8);}
      const tile=Uint8Array.from({length:16},(_,j)=>mask&(1<<(15-j))?read():fill);
      tiles.push(ForgeExplorerCore.tile(tile,0,'Nes2'));
    }
    const count=(r[pp]&15)+(r[pp]>>>4);
    if(!count||count>8||pp+1+3*count>0x54000)throw Error('Invalid monster palette descriptor');
    const palettes=Array.from({length:count},(_,i)=>{
      const raw=[63,...r.subarray(pp+1+i*3,pp+4+i*3)];if(raw.some(c=>c>63))throw Error('Invalid NES palette');return raw.map(c=>ForgeCore.NES[c]);
    });return {tiles,palettes};
  }
  function enemy(r,id,visibleParts){
    check(r);if(!Number.isInteger(id)||id<0||id>=194)throw Error('Invalid monster record ID');
    const layout=ForgeDW4MonsterLayouts[id][2],{tiles,palettes}=graphics(r,id);
    const parts=layout.map(([x,y,t,p,f,behind])=>{
      if(!tiles[t]||!palettes[p]||behind)throw Error('Invalid observed battle layout');
      return {x,y,indices:tiles[t],palette:palettes[p],fx:!!(f&1),fy:!!(f&2),transparent:true};
    });
    const w=Math.ceil(Math.max(...parts.map(p=>p.x+8))/8)*8,h=Math.ceil(Math.max(...parts.map(p=>p.y+8))/8)*8;
    if(visibleParts)return ForgeDWEventArt.composeVisibleParts(parts,w,h,visibleParts);
    return ForgeNESBossCore.crop(ForgeExplorerCore.compose(parts,w,h),{x:0,y:0,w,h},{trim:true});
  }
  // The native transformation routine rewrites CHR-RAM incrementally. These
  // independent, settled-stage placements reference the original battle stream,
  // special animation stream table, exact raw/sparse tile records in graphics
  // bank 7, or the native generated solid erase mask. No captured pixels.
  function transformation(r,id){
    check(r);
    if(!Number.isInteger(id)||id<0||id>ForgeDW4NecroLayouts.length)throw Error('Invalid Necrosaro transformation ID');
    if(id===0)return enemy(r,174);
    const [,offsets,layout]=ForgeDW4NecroLayouts[id-1];
    return transformationLayout(r,offsets,layout);
  }
  function transformationLayout(r,offsets,layout,canvas=null,mask=null,oamRows=null){
    check(r);
    const palettes=offsets.map(at=>{
      if(!Number.isInteger(at)||!((at>=0x53ca0&&at+3<=0x53cac)||(at>=0x52650&&at+3<=0x5265f)||at===0x504d3))throw Error('Invalid transformation palette pointer');
      const raw=[63,...r.subarray(at,at+3)];if(raw.some(c=>c>63))throw Error('Invalid transformation palette');
      return raw.map(c=>ForgeCore.NES[c]);
    });
    const start=0x1c000,end=0x20000,streams=new Map();let initial;
    function decodeAt(at,n,positions){
      if(!Number.isInteger(at)||at<start||at>=end||!Number.isInteger(n)||n<1||n>15)throw Error('Invalid transformation stream pointer');
      let pos=at;
      const read=()=>{if(pos>=end)throw Error('Truncated transformation tile stream');return r[pos++];};
      const tiles=[];
      const body=header=>{
        let fill=0,mask=65535;
        if(header&8){if(header&1)fill=read();const lo=read();mask=lo|(read()<<8);}
        return ForgeExplorerCore.tile(Uint8Array.from({length:16},(_,j)=>mask&(1<<(15-j))?read():fill),0,'Nes2');
      };
      for(let i=0;i<n;i++){
        let h,commands=0;
        do{if(++commands>128)throw Error('Unterminated transformation placements');h=read();if(positions){read();if(!(h&64))read();}}while(!(h&128));
        tiles.push(body(h));
      }
      return tiles;
    }
    function tile(source,index){
      if(!Number.isInteger(source)||!Number.isInteger(index))throw Error('Invalid transformation tile selector');
      if(source===-4){if(index!==0)throw Error('Invalid erase mask');return new Uint8Array(64).fill(1);}
      if(source===-1){initial??=graphics(r,174).tiles;const t=initial[index];if(!t)throw Error('Invalid initial battle tile');return t;}
      if(source===-2){if(index<start||index+16>end)throw Error('Invalid raw transformation tile pointer');return ForgeExplorerCore.tile(r,index,'Nes2');}
      if(source===-3){
        const at=Math.floor(index/4),skip=index%4;
        if(at<start||at+1+skip+2>end||skip>2||(r[at]&0x88)!==0x88)throw Error('Invalid sparse transformation tile pointer');
        let pos=at+1+skip;const read=()=>{if(pos>=end)throw Error('Truncated sparse transformation tile');return r[pos++];};
        const fill=(r[at]&1)?read():0,lo=read(),mask=lo|(read()<<8);
        return ForgeExplorerCore.tile(Uint8Array.from({length:16},(_,j)=>mask&(1<<(15-j))?read():fill),0,'Nes2');
      }
      if(source<0||source>=81)throw Error('Invalid animation stream ID');
      if(!streams.has(source)){
        const count=r[0x53169+source]&15,ptr=r[0x531ba+source*2]|r[0x531bb+source*2]<<8;
        if(ptr<0x8000||ptr>=0xc000)throw Error('Invalid animation graphics pointer');
        streams.set(source,decodeAt(start+ptr-0x8000,count,source<2));
      }
      const t=streams.get(source)[index];if(!t)throw Error('Invalid animation tile index');return t;
    }
    const w=canvas?canvas.width:Math.ceil(Math.max(...layout.map(p=>p[0]+8))/8)*8,h=canvas?canvas.height:Math.ceil(Math.max(...layout.map(p=>p[1]+8))/8)*8;
    if(w<8||h<8||w>256||h>240)throw Error('Invalid transformation dimensions');
    const rgba=new Uint8ClampedArray(w*h*4),bg=new Uint8Array(w*h),spriteSeen=new Uint8Array(w*h);
    // The native PPU evaluates the first eight OAM entries on each scanline,
    // regardless of X coordinate or transparent tile pixels. Lower-numbered
    // opaque sprites also block lower-priority sprites even when behind BG.
    let eligible=null;
    if(oamRows){
      if(oamRows.length!==64||oamRows.some(v=>!Number.isInteger(v)||v<0||v>255)||
        !Array.isArray(canvas.origin)||canvas.origin.length!==2||canvas.origin.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('Invalid transformation OAM metadata');
      eligible=Array.from({length:h},(_,dy)=>{
        const y=canvas.origin[1]+dy,slots=new Set();
        for(let i=0;i<64&&slots.size<8;i++)if(y>=oamRows[i]+1&&y<oamRows[i]+9)slots.add(i);
        return slots;
      });
    }
    for(const [x,y,source,index,p,f,layer,maskMode=0,maskFlip=0,slot=-1] of layout){
      if(![x,y,p,f,layer].every(Number.isInteger)||x<0||y<0||x+8>w||y+8>h||!palettes[p]||f<0||f>3||layer<0||layer>2)throw Error('Invalid transformation placement');
      if(![0,1,2].includes(maskMode)||!Number.isInteger(maskFlip)||maskFlip<0||maskFlip>3||(maskMode&&!mask))throw Error('Invalid transformation mask placement');
      if(eligible&&(layer===0?slot!==-1:!Number.isInteger(slot)||slot<0||slot>=64||oamRows[slot]+1!==canvas.origin[1]+y))throw Error('Invalid transformation sprite slot');
      const indices=tile(source,index),palette=palettes[p];
      for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++){
        const c=indices[(f&2?7-dy:dy)*8+(f&1?7-dx:dx)];if(!c)continue;
        // The effect writes an accumulating 8x8 mask into CHR-RAM and
        // ANDs either it or its complement with both planes of source tiles.
        // Apply it in native CHR coordinates (before the OAM flip).
        if(maskMode){
          const bit=mask[(maskFlip&2?7-dy:dy)*8+(maskFlip&1?7-dx:dx)];
          if((maskMode===1&&!bit)||(maskMode===2&&bit))continue;
        }
        const pos=(y+dy)*w+x+dx;
        if(layer===0)bg[pos]=1;
        else if(eligible){
          if(!eligible[y+dy].has(slot)||spriteSeen[pos])continue;
          spriteSeen[pos]=1;
        }
        if(layer===2&&bg[pos])continue;
        const at=pos*4;
        // A native solid mask removes an erased arm/head. It must not become
        // an opaque black square when the artwork is exported on transparency.
        if(source===-4){if(palette[c]!==0)throw Error('Invalid transformation erase color');rgba.fill(0,at,at+4);continue;}
        const color=palette[c];rgba.set([color>>16&255,color>>8&255,color&255,255],at);
      }
    }
    if(canvas){
      const [x,y,cw,ch]=canvas.crop;
      if(![x,y,cw,ch].every(Number.isInteger)||x<0||y<0||cw<1||ch<1||x+cw>w||y+ch>h)throw Error("Invalid transformation crop");
      return ForgeNESBossCore.crop({w,h,rgba},{x,y,w:cw,h:ch});
    }
    return ForgeNESBossCore.crop({w,h,rgba},{x:0,y:0,w,h},{trim:true});
  }
  // Generate the native mask from observed position order, not pixel bytes.
  // Each track starts full or empty, then toggles each of the 64 positions
  // exactly once. The timeline chooses a prefix of this order.
  function effectMask(d,ref){
    if(ref===null)return null;
    if(!Array.isArray(ref)||ref.length!==2||!ref.every(Number.isInteger))throw Error('Invalid transformation mask reference');
    const [track,step]=ref,mask=new Uint8Array(64);
    if(track===-1){
      if(step!==0&&step!==64)throw Error('Invalid constant transformation mask');
      return mask.fill(step===64?1:0);
    }
    const t=d.maskTracks[track],order=t?.positions;
    if(!t||typeof t.initialFull!=='boolean'||!Array.isArray(order)||order.length!==64||new Set(order).size!==64||
      order.some(v=>!Number.isInteger(v)||v<0||v>=64)||step<0||step>64)throw Error('Invalid transformation mask track');
    mask.fill(t.initialFull?1:0);
    for(let i=0;i<step;i++){
      const bit=order[i];mask[(bit>>3)*8+7-(bit&7)]^=1;
    }
    return mask;
  }
  // Reconstruct an independently observed frame without trimming its anchor.
  function transformationFrame(r,phase,id){
    check(r);
    const d=ForgeDW4NecroMotion[phase],state=d?.states[id];
    if(!state||!Number.isInteger(id)||state.some(i=>!Number.isInteger(i)||!d.parts[i]))throw Error("Invalid transformation frame ID");
    const mask=effectMask(d,d.stateMasks[id]),oam=d.oamTracks[d.stateOam[id]];
    if(!oam)throw Error('Invalid transformation OAM frame');
    const layout=state.map(i=>d.parts[i]);
    // The data lists background placements first, then ascending OAM slots.
    let last=-1,sprites=false;
    for(const p of layout){
      if(p[6]===0){if(sprites)throw Error('Invalid transformation placement order');}
      else{sprites=true;if(p[9]<=last)throw Error('Invalid transformation sprite order');last=p[9];}
    }
    return transformationLayout(r,d.paletteOffsets,layout,d,mask,oam);
  }
  // The source is a local, revision-checked cartridge. Screen coordinates in
  // the outcome catalog are relative to the observed crop, including blanks.
  function outcomeFrame(r,clip,state){
    check(r);
    const {w,h}=clip,rgba=new Uint8ClampedArray(w*h*4);
    function stamp(image,x,y,clipRight=false){
      if(x<0||y<0||(!clipRight&&x+image.w>w)||y+image.h>h)throw Error('Battle outcome placement outside crop');
      const width=Math.min(image.w,w-x);
      for(let row=0;row<image.h;row++)for(let col=0;col<width;col++){
        const from=(row*image.w+col)*4;
        if(image.rgba[from+3])rgba.set(image.rgba.subarray(from,from+4),((row+y)*w+x+col)*4);
      }
    }
    function paint(indices,x,y,palette,scale=1,flipX=false){
      const size=8*scale,pixels=new Uint8ClampedArray(size*size*4);
      for(let row=0;row<size;row++)for(let col=0;col<size;col++){
        const sourceX=Math.floor(col/scale);
        const index=indices[Math.floor(row/scale)*8+(flipX?7-sourceX:sourceX)];
        if(index)pixels.set([...ForgeCore.rgb(ForgeCore.NES[palette[index]]),255],(row*size+col)*4);
      }
      stamp({w:size,h:size,rgba:pixels},x,y);
    }
    if(state.rows){
      const palette=[63,state.deathInk?0x26:r[0x49926]];
      state.rows.forEach((row,y)=>row.forEach((glyph,x)=>{
        if(!Number.isInteger(glyph)||glyph<0||glyph>=128)throw Error('Invalid battle glyph');
        if(!glyph)return;
        const start=0x63835+glyph*8,planes=new Uint8Array(16);
        planes.set(r.subarray(start,start+8));
        paint(ForgeExplorerCore.tile(planes,0,'Nes2'),8*x,8*y,palette);
      }));
    }
    if(clip.arrivingMonsterId!==undefined)stamp(enemy(r,clip.arrivingMonsterId,state.visibleParts),0,0);
    if(state.enemies){
      const pose=enemy(r,clip.monster);
      for(const [x,y] of state.enemies)stamp(pose,x,y,state.clipRight);
    }
    if(state.double){
      const {tileOffset,palette,mirrorTop,x=8,y=16}=state.double;
      // Taloon and Alena reuse the first tile, mirrored, for the upper right.
      const order=mirrorTop?[0,0,1,2]:[0,1,2,3];
      for(const [i,tile] of order.entries()){
        const indices=ForgeExplorerCore.tile(r,tileOffset+tile*16,'Nes2');
        paint(indices,x+(i%2)*16,y+Math.floor(i/2)*16,palette,2,mirrorTop&&i===1);
      }
    }
    if(state.cloud){
      // OAM tile IDs 4..41 are successive 2bpp records in one native strip.
      const {tile,x,y,cols,rows,spacing=8,repeat=false}=state.cloud;
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
        const index=tile+(repeat?0:row*cols+col);
        paint(ForgeExplorerCore.tile(r,0x52191+(index-4)*16,'Nes2'),
          x+col*spacing,y+row*spacing,[63,48,60,44]);
      }
    }
    return {w,h,rgba};
  }
  function slimeFormation(r,clip,key){
    check(r);
    const w=184,h=88,rgba=new Uint8ClampedArray(w*h*4);
    const state=ForgeDW4SlimeMotion.states[key];
    if(!state)throw Error('Unknown Slime formation frame');
    const ordinary=enemy(r,169),claimed=new Uint8Array(w*h),spriteCount=new Uint8Array(h);
    function tilePose(at,cols,rows,palette){
      const parts=[];
      for(let x=0;x<cols;x++)for(let y=0;y<rows;y++){
        const indices=ForgeExplorerCore.tile(r,at+(x*rows+y)*16,'Nes2');
        parts.push({x:x*8,y:y*8,indices,palette:palette.map(c=>ForgeCore.NES[c]),transparent:true});
      }
      return ForgeExplorerCore.compose(parts,cols*8,rows*8);
    }
    function place(image,x,y,sprite=false){
      // Each Slime uses two side-by-side sprite tiles on every occupied scanline.
      // The PPU counts even their transparent rows toward its eight-sprite limit.
      for(let row=0;row<image.h;row++){
        if(sprite){
          const used=spriteCount[y+row];
          spriteCount[y+row]+=2;
          if(used>=8)continue;
        }
        for(let col=0;col<image.w;col++){
          const src=(row*image.w+col)*4,dst=(y+row)*w+x+col;
          if(!image.rgba[src+3]||(sprite&&claimed[dst]))continue;
          rgba.set(image.rgba.subarray(src,src+4),dst*4);
          if(sprite)claimed[dst]=1;
        }
      }
    }
    for(const id of state){
      const [kind,a,b,c]=ForgeDW4SlimeMotion.parts[id];
      // Background Slime, sprite Slime, jumping pose, then compressed pose.
      if(kind<4){
        const pose=kind<2?ordinary:tilePose(kind===2?0x52151:0x52111,2,2,[63,48,21,28]);
        place(pose,a,b,kind!==0);
      }else if(kind===4){
        const king=enemy(r,112,ForgeDW4SlimeMotion.kingParts[a]);
        place(king,56,32);
      }else if(kind===5){
        place(tilePose(0x523d1+a*16,1,1,[63,48,60,44]),b,c);
      }else throw Error('Invalid Slime formation placement');
    }
    return ForgeNESBossCore.crop({w,h,rgba},{x:clip.screenOrigin[0]-48,y:clip.screenOrigin[1]-56,w:clip.w,h:clip.h});
  }
  function add(r,register){
    check(r);const bosses=new Set([143,144,146,147,170,171,172,174,175,176,177,178,179,180,181,188,190,192,193]);
    ForgeDW4MonsterLayouts.forEach(([name],id)=>register(id===173?'Characters':bosses.has(id)?'Bosses':'Enemies',name,()=>enemy(r,id),id));
    ForgeDW4NecroLayouts.forEach(([name],i)=>register('Bosses',name,()=>transformation(r,i+1),`necro-${i+1}`));
    for(const e of items(r))register('Item labels',e.name,e.render,e.id);
  }
  return Object.freeze({items,enemy,encounterGraphic,transformation,transformationFrame,outcomeFrame,slimeFormation,add});
})();
