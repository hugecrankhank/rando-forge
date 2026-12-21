/* Generic, read-only grouping of live NES OAM graphics. No game-specific layouts. */
const ForgeNESDiscovery = (() => {
  const W=256,H=240;
  // JSNES 1.2.1 framebuffer and PPU palette use little-endian RGB24.
  function color(c){return [c&255,c>>8&255,c>>16&255,255]}
  function frame(buffer){
    if(!buffer||buffer.length!==W*H)throw Error("Expected a 256×240 NES frame.");
    const rgba=new Uint8ClampedArray(W*H*4);
    for(let i=0;i<buffer.length;i++){const c=buffer[i],k=i*4;rgba[k]=c&255;rgba[k+1]=c>>8&255;rgba[k+2]=c>>16&255;rgba[k+3]=255}
    return {w:W,h:H,rgba};
  }
  function sprites(ppu){
    if(!ppu||!ppu.spriteMem||ppu.spriteMem.length!==256||!Array.isArray(ppu.ptTile)||!ppu.sprPalette)throw Error("Compatible NES graphics state required.");
    if(ppu.f_spVisibility!==1)return [];
    const out=[],height=ppu.f_spriteSize?16:8;
    for(let i=0;i<64;i++){
      const y=ppu.spriteMem[i*4]+1,tile=ppu.spriteMem[i*4+1],a=ppu.spriteMem[i*4+2],x=ppu.spriteMem[i*4+3];
      if(y>=H||x>=W)continue;
      const base=height===16?(tile&254)+((tile&1)?256:0):tile+(ppu.f_spPatternTable?256:0);
      const pixels=[];
      for(let py=0;py<height&&y+py<H;py++)for(let px=0;px<8&&x+px<W;px++){
        if(x+px<8&&ppu.f_spClipping===0)continue;
        const sy=a&128?height-1-py:py,sx=a&64?7-px:px;
        const v=ppu.ptTile[base+(sy>>3)]?.pix?.[(sy&7)*8+sx];
        if(v>0&&v<=3)pixels.push({x:x+px,y:y+py,c:ppu.sprPalette[(a&3)*4+v]});
      }
      if(!pixels.length)continue;
      const xs=pixels.map(p=>p.x),ys=pixels.map(p=>p.y);
      out.push({i,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys),pixels});
    }
    return out;
  }
  function assemble(sprites,gap=1){
    if(!Number.isInteger(gap)||gap<0||gap>16||sprites.length>64)throw Error("Invalid sprite grouping distance.");
    const parent=sprites.map((_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
    const near=(a,b)=>a.left<=b.right+gap+1&&b.left<=a.right+gap+1&&a.top<=b.bottom+gap+1&&b.top<=a.bottom+gap+1;
    for(let i=0;i<sprites.length;i++)for(let j=i+1;j<sprites.length;j++)if(near(sprites[i],sprites[j]))parent[root(j)]=root(i);
    const groups=new Map();
    sprites.forEach((s,i)=>{const k=root(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(s)});
    return [...groups.values()].map(compose).sort((a,b)=>a.y-b.y||a.x-b.x);
  }
  // The caller can also supply all hardware sprites belonging to one known actor.
  function compose(g){
    if(!g.length)return;
    const x=Math.min(...g.map(s=>s.left)),y=Math.min(...g.map(s=>s.top)),w=Math.max(...g.map(s=>s.right))-x+1,h=Math.max(...g.map(s=>s.bottom))-y+1;
    const rgba=new Uint8ClampedArray(w*h*4);
    for(const s of [...g].sort((a,b)=>b.i-a.i))for(const p of s.pixels)rgba.set(color(p.c),((p.y-y)*w+p.x-x)*4);
    return {x,y,w,h,rgba,tiles:g.length,slots:g.map(s=>s.i),kind:"sprite"};
  }
  // Compare two user-selected frames with the same camera/background. Only pixels
  // different in the current image are retained; these are candidates, not semantic objects.
  function changes(before,after,minPixels=8){
    if(!before||!after||before.w!==W||before.h!==H||after.w!==W||after.h!==H||before.rgba.length!==W*H*4||after.rgba.length!==W*H*4)throw Error("Choose two compatible NES frames.");
    if(!Number.isInteger(minPixels)||minPixels<1||minPixels>1024)throw Error("Invalid component threshold.");
    const mask=new Uint8Array(W*H),q=new Int32Array(W*H),out=[];
    for(let i=0;i<mask.length;i++){const k=i*4;mask[i]=before.rgba[k]!==after.rgba[k]||before.rgba[k+1]!==after.rgba[k+1]||before.rgba[k+2]!==after.rgba[k+2]?1:0}
    for(let seed=0;seed<mask.length;seed++){
      if(!mask[seed])continue;
      let head=0,tail=0,l=W,r=-1,t=H,b=-1;
      const add=i=>{if(mask[i]){mask[i]=0;q[tail++]=i}};
      add(seed);
      while(head<tail){const i=q[head++],x=i%W,y=Math.floor(i/W);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);if(x)add(i-1);if(x<W-1)add(i+1);if(y)add(i-W);if(y<H-1)add(i+W)}
      if(tail<minPixels)continue;
      const w=r-l+1,h=b-t+1,rgba=new Uint8ClampedArray(w*h*4);
      for(let n=0;n<tail;n++){const i=q[n],x=i%W,y=Math.floor(i/W);rgba.set(after.rgba.subarray(i*4,i*4+4),((y-t)*w+x-l)*4)}
      out.push({x:l,y:t,w,h,rgba,kind:"difference",pixels:tail});
    }
    return out.sort((a,b)=>b.pixels-a.pixels).slice(0,64);
  }
  return Object.freeze({frame,sprites,assemble,compose,changes});
})();
