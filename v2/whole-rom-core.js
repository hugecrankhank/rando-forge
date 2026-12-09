/* Generic raw graphics candidate indexing. Scores are heuristics, not proof of
   sprite identity, composition, palette, or that bytes are graphics at all. */
const ForgeWholeROM = ((C) => {
  const SHAPES=[[1,1],[1,2],[2,1],[2,2],[3,3],[4,4]];
  const PAGE=24, PER_REGION=128, MAX_WINDOWS=2200000, MAX_DEEP_BYTES=1048576;
  const hash=(bytes,at,n)=>{let h=2166136261;for(let i=0;i<n;i++)h=Math.imul(h^bytes[at+i],16777619);return h>>>0};
  function same(bytes,a,b,n){for(let i=0;i<n;i++)if(bytes[a+i]!==bytes[b+i])return false;return true}
  function imageParts(bytes,at,format,cols,rows,palette){
    if(!SHAPES.some(([x,y])=>x===cols&&y===rows)||!Object.hasOwn(C.stride,format))throw Error("Invalid candidate shape or tile format.");
    const stride=C.stride[format],parts=[];
    for(let i=0;i<cols*rows;i++){const offset=at+i*stride;parts.push({x:(i%cols)*8,y:Math.floor(i/cols)*8,indices:C.tile(bytes,offset,format),palette:palette.slice(),fx:false,fy:false,transparent:true,origin:{offset,format}})}
    return parts;
  }
  function candidateScore(bytes,at,format,cols,rows){
    const stride=C.stride[format],n=stride*cols*rows,w=cols*8,h=rows*8;
    // Skip empty, repeated uniform and nearly empty byte runs before decoding.
    let nonzero=0,nonff=0;for(let i=0;i<n;i++){const v=bytes[at+i];if(v)nonzero++;if(v!==255)nonff++}
    if(!nonzero||!nonff||nonzero<Math.max(1,cols*rows))return -1;
    const px=new Uint8Array(w*h);let positive=0,colors=0,border=0,borderClear=0,solidPairs=0,pairs=0;
    for(let j=0;j<cols*rows;j++){
      const tile=C.tile(bytes,at+j*stride,format),ox=(j%cols)*8,oy=Math.floor(j/cols)*8;
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=tile[y*8+x];px[(oy+y)*w+ox+x]=v;if(v){positive++;colors|=1<<v}}
    }
    const density=positive/(w*h);
    if(density<0.04||density>0.97)return -1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,v=px[i];
      if(x===0||y===0||x===w-1||y===h-1){border++;if(!v)borderClear++}
      if(x+1<w&&(v||px[i+1])){pairs++;if(v&&v===px[i+1])solidPairs++}
      if(y+1<h&&(v||px[i+w])){pairs++;if(v&&v===px[i+w])solidPairs++}
    }
    let distinct=0;while(colors){distinct+=colors&1;colors>>>=1}
    // Favor visually coherent runs with a transparent margin. Raw code may
    // score well too; palette choices remain guesses.
    return Math.round(100*(0.45*(pairs?solidPairs/pairs:0)+0.35*borderClear/border+0.15*(1-Math.abs(density-.45))+0.05*Math.min(1,distinct/3)));
  }
  function plan(bytes,regions,{format,cols=2,rows=2,deep=false}){
    if(!(bytes instanceof Uint8Array)||!Object.hasOwn(C.stride,format)||!SHAPES.some(([x,y])=>x===cols&&y===rows)||!Array.isArray(regions)||!regions.length||regions.length>8)throw Error("Invalid candidate scan settings.");
    const stride=C.stride[format],span=stride*cols*rows;
    if(deep&&format!=="Nes2")throw Error("Byte-by-byte scan is available for NES 2bpp only.");
    const ranges=regions.map(r=>{
      if(!r||typeof r.label!=="string"||!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.end<=r.start||r.end>bytes.length)throw Error("Invalid source region.");
      // CHR regions have defined tile alignment; PRG/raw regions in deep mode
      // scan every possible complete starting byte offset.
      const step=deep&&!r.label.startsWith("CHR graphics")?1:stride;
      return {...r,step,windows:Math.max(0,Math.floor((r.end-r.start-span)/step)+1)};
    });
    if(deep&&ranges.filter(r=>r.step===1).reduce((s,r)=>s+r.end-r.start,0)>MAX_DEEP_BYTES)throw Error("Byte-by-byte scanning is limited to 1 MiB of raw regions. Use aligned scan for larger ROMs.");
    const total=ranges.reduce((s,r)=>s+r.windows,0);
    if(total>MAX_WINDOWS||total*cols*rows>4000000)throw Error("Too many candidate windows; choose a smaller candidate shape, aligned scan, or a smaller source file.");
    return {ranges,total,stride,span,format,cols,rows};
  }
  async function scan(bytes,regions,options,{progress=()=>{},canceled=()=>false,yieldFn=()=>new Promise(r=>setTimeout(r,0))}={}){
    const p=plan(bytes,regions,options),result=[],stats=[];let visited=0;
    for(const region of p.ranges){
      const best=[],byHash=new Map();let found=0;
      for(let i=0;i<region.windows;i++){
        if(canceled())throw Error("Scan canceled.");
        const at=region.start+i*region.step,score=candidateScore(bytes,at,p.format,p.cols,p.rows);visited++;
        if(score>=0){
          found++;
          if(best.length<PER_REGION||score>best[best.length-1].score){
            const h=hash(bytes,at,p.span),bucket=byHash.get(h)||[];
            if(!bucket.some(v=>same(bytes,v.offset,at,p.span))){
              const candidate={offset:at,region:region.label,regionStart:region.start,score,format:p.format,cols:p.cols,rows:p.rows,hash:h};
              let j=best.findIndex(v=>v.score<score);if(j<0)j=best.length;best.splice(j,0,candidate);bucket.push(candidate);byHash.set(h,bucket);
              if(best.length>PER_REGION){const removed=best.pop(),b=byHash.get(removed.hash),k=b.indexOf(removed);b.splice(k,1);if(!b.length)byHash.delete(removed.hash)}
            }
          }
        }
        if((visited&1023)===0){progress({visited,total:p.total,region:region.label});await yieldFn()}
      }
      result.push(...best);stats.push({region:region.label,windows:region.windows,plausible:found,retained:best.length});
    }
    if(canceled())throw Error("Scan canceled.");
    progress({visited,total:p.total,region:"Complete"});
    return {candidates:result,stats,visited,total:p.total};
  }
  return Object.freeze({SHAPES,PAGE,PER_REGION,plan,scan,candidateScore,imageParts});
})(ForgeExplorerCore);
