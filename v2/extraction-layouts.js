/* Portable, revision-bound extraction layouts authored by the user.
   No predefined game-specific offsets, artwork or ROM bytes. */
const ForgeExtractionLayouts = ((C) => {
  const LIMIT=16;
  const id=v=>typeof v==="string"&&/^[a-z0-9][a-z0-9-]{0,99}$/.test(v);
  async function fingerprint(bytes){
    if(!(bytes instanceof Uint8Array)||!bytes.length||!globalThis.crypto?.subtle)throw Error("A loaded file and secure browser context are required to fingerprint layouts.");
    return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
  }
  function validAsset(a,bytes){
    if(!a||!id(a.name)||!["z1","z2","m1","alttp","sm","other"].includes(a.game)||!id(a.category)||!id(a.item)||![a.w,a.h].every(n=>Number.isInteger(n)&&n>=8&&n<=128&&n%8===0)||!Array.isArray(a.parts)||a.parts.length<1||a.parts.length>a.w*a.h/64)throw Error("Invalid extraction layout metadata.");
    const seen=new Set();
    for(const p of a.parts){
      const n=C.stride[p?.format],key=p?.x+","+p?.y;
      if(!Object.hasOwn(C.stride,p?.format)||!Number.isInteger(p.offset)||p.offset<0||p.offset+n>bytes.length||![p.x,p.y].every(v=>Number.isInteger(v)&&v>=0&&v%8===0)||p.x+8>a.w||p.y+8>a.h||seen.has(key)||!Array.isArray(p.palette)||p.palette.length!==2**(n/8)||!p.palette.every(c=>Number.isInteger(c)&&c>=0&&c<=0xffffff)||!["fx","fy","transparent"].every(k=>typeof p[k]==="boolean"))throw Error("Invalid tile location, format, palette or canvas position.");
      seen.add(key);
    }
    return a;
  }
  function parts(a,bytes){
    validAsset(a,bytes);
    return a.parts.map(p=>({x:p.x,y:p.y,indices:C.tile(bytes,p.offset,p.format),palette:p.palette.slice(),fx:p.fx,fy:p.fy,transparent:p.transparent,origin:{offset:p.offset,format:p.format}}));
  }
  function extract(a,bytes){
    const image=C.compose(parts(a,bytes),a.w,a.h);
    if(!image.rgba.some((v,i)=>i%4===3&&v))throw Error("Layout "+a.name+" is completely transparent.");
    return image;
  }
  function manifest(hash,assets){
    if(!/^[0-9a-f]{64}$/.test(hash)||!Array.isArray(assets)||!assets.length||assets.length>LIMIT)throw Error("Save 1–"+LIMIT+" layouts from a fingerprinted source.");
    return {format:"rando-forge-extraction-layouts",version:1,sha256:hash,assets};
  }
  function verify(doc,hash,bytes){
    if(!doc||doc.format!=="rando-forge-extraction-layouts"||doc.version!==1)throw Error("Unsupported layout file.");
    if(doc.sha256!==hash)throw Error("Layout file belongs to another ROM or graphics dump. Load the exact original.");
    const m=manifest(hash,doc.assets),names=new Set();
    for(const a of m.assets){if(names.has(a.name))throw Error("Duplicate layout name.");extract(a,bytes);names.add(a.name)}
    return manifest(hash,m.assets.map(a=>({name:a.name,game:a.game,category:a.category,item:a.item,w:a.w,h:a.h,parts:a.parts.map(p=>({x:p.x,y:p.y,offset:p.offset,format:p.format,palette:p.palette.slice(),fx:p.fx,fy:p.fy,transparent:p.transparent}))})));
  }
  function fromAssembly(meta,partsMap,bytes){
    const a={...meta,parts:[...partsMap.values()].map(p=>{
      if(!p.origin)throw Error("Save layouts from raw file tiles only. A decompressed stream may still be exported manually.");
      return {x:p.x,y:p.y,offset:p.origin.offset,format:p.origin.format,palette:p.palette.slice(),fx:p.fx,fy:p.fy,transparent:p.transparent};
    })};
    extract(a,bytes);
    return a;
  }
  return Object.freeze({LIMIT,fingerprint,validAsset,parts,extract,manifest,verify,fromAssembly});
})(ForgeExplorerCore);
