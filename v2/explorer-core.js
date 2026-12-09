/* Read-only tile inspection and sprite composition. No game graphics bundled. */
const ForgeExplorerCore = (() => {
  const stride = {Nes2:16,Snes2:16,Snes3:24,Snes4:32};
  const hex = n => "0x"+n.toString(16).toUpperCase();
  function regions(bytes, name="") {
    if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > 32*1024*1024) throw Error("Choose a nonempty file up to 32 MiB");
    if (bytes.length>=16 && [78,69,83,26].every((v,i)=>bytes[i]===v)) {
      const start=16+((bytes[6]&4)?512:0), nes2=(bytes[7]&12)===8;
      const size=(v,hi,unit)=>nes2&&hi===15?2**(v>>2)*((v&3)*2+1):(v+(nes2?hi*256:0))*unit;
      const prg=size(bytes[4],bytes[9]&15,16384),chr=size(bytes[5],bytes[9]>>4,8192);
      if(start+prg+chr>bytes.length||!prg)throw Error("Truncated or invalid NES ROM");
      return {format:"Nes2",regions:[...(chr?[{label:"CHR graphics",start:start+prg,end:start+prg+chr}]:[]),{label:chr?"PRG (raw search)":"PRG (CHR-RAM graphics search)",start,end:start+prg}],note:chr?"CHR tiles use banked graphics; select a palette and assemble tiles.":"CHR-RAM game: graphics may be stored in PRG or generated at runtime. Raw search is not automatic identification."};
    }
    const snes=/\.(sfc|smc)$/i.test(name);
    const start=snes&&bytes.length%1024===512?512:0;
    return {format:snes?"Snes4":"Nes2",regions:[{label:snes?"SNES ROM (raw search)":"Raw tile / VRAM dump",start,end:bytes.length}],note:snes?"Raw SNES data may include code and compressed graphics. Use the decompression option with a known stream offset, or import a VRAM dump.":"Select the tile format for this raw dump."};
  }
  function tile(bytes,at,format) {
    const n=stride[format];
    if(!n||!Number.isInteger(at)||at<0||at+n>bytes.length)throw Error("Tile is outside the selected data");
    return Array.from({length:64},(_,i)=>{
      let v=0;const x=i%8,y=i>>3;
      for(let p=0;p<n/8;p++){
        const off=format==="Nes2"?p*8+y:format==="Snes3"&&p===2?16+y:(p>>1)*16+y*2+(p&1);
        v|=((bytes[at+off]>>(7-x))&1)<<p;
      }
      return v;
    });
  }
  function compose(parts,w,h) {
    if(![w,h].every(v=>Number.isInteger(v)&&v>=8&&v<=128&&v%8===0))throw Error("Canvas must be 8–128 pixels, in steps of 8");
    const rgba=new Uint8ClampedArray(w*h*4);
    for(const p of parts){
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const xx=p.x+x,yy=p.y+y,v=p.indices[(p.fy?7-y:y)*8+(p.fx?7-x:x)];
        if(xx<0||yy<0||xx>=w||yy>=h||(!v&&p.transparent))continue;
        const c=p.palette[v]??0;
        rgba.set([c>>16&255,c>>8&255,c&255,255],(yy*w+xx)*4);
      }
    }
    return {w,h,rgba};
  }
  // GIF89a with a global exact-color palette, transparent index zero, and
  // deliberately simple clear-code LZW blocks. Reject >255 opaque colors.
  function gif(frames,delay=150) {
    if(!frames.length||frames.length>32||!Number.isFinite(delay))throw Error("Choose 1–32 frames");
    const {w,h}=frames[0], colors=new Map(), pal=[0];
    if(![w,h].every(v=>Number.isInteger(v)&&v>0&&v<=128))throw Error("GIF canvas too large");
    const pixels=frames.map(f=>{
      if(f.w!==w||f.h!==h||f.rgba.length!==w*h*4)throw Error("All GIF frames must share a canvas size");
      const ix=new Uint8Array(w*h);
      for(let i=0;i<ix.length;i++){const a=i*4;if(!f.rgba[a+3])continue;const c=f.rgba[a]<<16|f.rgba[a+1]<<8|f.rgba[a+2];if(!colors.has(c)){if(pal.length===256)throw Error("GIF supports 255 opaque colors plus transparency");colors.set(c,pal.length);pal.push(c)}ix[i]=colors.get(c)}
      return ix;
    });
    const out=[], add=(...v)=>out.push(...v), word=n=>add(n&255,n>>8);
    add(...[71,73,70,56,57,97]);word(w);word(h);add(247,0,0);
    for(let i=0;i<256;i++){const c=pal[i]||0;add(c>>16&255,c>>8&255,c&255)}
    add(33,255,11,...Array.from("NETSCAPE2.0",c=>c.charCodeAt(0)),3,1,0,0,0);
    for(const ix of pixels){
      add(33,249,4,9);word(Math.max(2,Math.min(65535,Math.round(delay/10))));add(0,0,44);word(0);word(0);word(w);word(h);add(0,8);
      let bits=0,buf=0,block=[];function code(v){buf|=v<<bits;bits+=9;while(bits>=8){block.push(buf&255);buf>>>=8;bits-=8}}
      for(const i of ix){code(256);code(i)}code(257);if(bits)block.push(buf&255);
      for(let a=0;a<block.length;a+=255){const b=block.slice(a,a+255);add(b.length,...b)}add(0);
    }
    add(59);return Uint8Array.from(out);
  }
  return Object.freeze({stride,hex,regions,tile,compose,gif});
})();
