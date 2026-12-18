// Original, revision-bound Dragon Warrior reader. ROM bytes are the only art source.
const ForgeDW1Art=(()=>{
  function check(r){if(!(r instanceof Uint8Array)||r.length!==0x14000)throw Error("Expected Dragon Warrior cartridge payload");}
  function word(r,a){return r[a]|r[a+1]<<8;}
  function strings(r,start,end){
    const out=[];let at=start;
    while(at<end){let stop=at;while(stop<end&&r[stop]!==255)stop++;if(stop===end)throw Error("Unterminated name table");
      out.push(Array.from(r.subarray(at,stop)));at=stop+1;}
    return out;
  }
  function label(codes){
    return codes.map(c=>{if(c>=10&&c<=35)return String.fromCharCode(97+c-10);
      if(c>=36&&c<=61)return String.fromCharCode(65+c-36);
      if(c===64)return "'";if(c===95)return " ";if(c<10)return String(c);throw Error("Unknown menu character");}).join("");
  }
  function names(r,a,b,c){
    const left=strings(r,a,b),right=strings(r,b,c);
    if(left.length!==right.length)throw Error("Inconsistent name tables");
    return left.map((base,i)=>{const second=right[i],codes=second.length?[...base,95,...second]:base;return {name:label(codes),first:base,second,codes};});
  }
  function pal(r,at,n=4){const raw=[15,...r.subarray(at,at+3)];if(raw.length!==n||raw.some(v=>v>63))throw Error("Invalid NES palette");return raw.map(v=>ForgeCore.NES[v]);}
  function part(r,offset,x,y,palette,flags=0){
    return {indices:ForgeExplorerCore.tile(r,offset,"Nes2"),x,y,palette,fx:!!(flags&64),fy:!!(flags&128),transparent:true};
  }
  function compose(parts){
    if(!parts.length)throw Error("Empty Dragon Warrior artwork");
    const x=Math.min(...parts.map(p=>p.x)),y=Math.min(...parts.map(p=>p.y));
    const w=Math.ceil((Math.max(...parts.map(p=>p.x+8))-x)/8)*8,
      h=Math.ceil((Math.max(...parts.map(p=>p.y+8))-y)/8)*8;
    const p=ForgeExplorerCore.compose(parts.map(a=>({...a,x:a.x-x,y:a.y-y})),w,h);
    return ForgeNESBossCore.crop(p,{x:0,y:0,w,h},{trim:true});
  }
  function enemy(r,id){
    check(r);if(!Number.isInteger(id)||id<0||id>=40)throw Error("Invalid monster ID");
    const parts=[];
    if(id<39){
      const ptr=word(r,0x59e4+id*2),mirror=!!(ptr&0x8000);
      let at=0x4000+(ptr&0x7fff);if(at<0x5a32||at>=0x5e30)throw Error("Invalid enemy layout pointer");
      const start=at;
      while(at-start<160&&r[at]){
        const t=r[at],y=r[at+1],x=r[at+2],dx=(x>>>2)-28;
        parts.push(part(r,0x13000+t*16,132+(mirror?-dx:dx),69+(y&63),pal(r,0x1aaf+12*id+3*(x&3)),(y&192)^(mirror?64:0)));
        at+=3;
      }
      if(r[at]!==0||!parts.length)throw Error("Unterminated monster sprite layout");
      return compose(parts.reverse());
    }
    // Native final-form background map and attributes, plus all 64 OAM entries.
    const attributes=new Map();
    for(let i=19;i<23;i++){
      const at=0x3bf8+i*3,addr=word(r,at+1);
      if(addr<0x23c0||addr>0x23ff)throw Error("Invalid final form attribute address");
      attributes.set(addr,r[at]);
    }
    const bg=[];
    for(let i=0;i<19;i++){
      const at=0x3bf8+i*3,pos=word(r,at+1)-2-0x2000;
      if(pos<0||pos>=960)throw Error("Invalid final form tile address");
      const x=pos%32,y=Math.floor(pos/32);
      const a=attributes.get(0x23c0+Math.floor(y/4)*8+Math.floor(x/4))||0;
      const quadrant=(a>>>(2*(2*Math.floor((y%4)/2)+Math.floor((x%4)/2))))&3;
      bg.push(part(r,0x10000+r[at]*16,x*8,y*8,pal(r,0x3d41+quadrant*3)));
    }
    for(let i=63;i>=0;i--){
      const at=0x3c3d+i*4,y=r[at],t=r[at+1]===255?r[at+2]:r[at+1],a=r[at+2],x=r[at+3];
      if(y>=239||x>248)throw Error("Invalid final form sprite position");
      parts.push(part(r,0x10000+t*16,x,y+1,pal(r,0x3d4f+3*(a&3)),a));
    }
    return compose([...bg,...parts]);
  }
  function items(r){
    check(r);
    const first=[...strings(r,0x7ab7,0x7b8f),...strings(r,0x7b8f,0x7bb7)],
      second=[...strings(r,0x7bb7,0x7c4f),...strings(r,0x7c4f,0x7c70)];
    if(first.length!==36||second.length!==36)throw Error("Invalid item name table");
    return first.map((a,i)=>{
      const b=second[i],codes=b.length?[...a,95,...b]:a,rows=codes.length>16?[a,b]:[codes],parts=[];
      const name=label(codes);
      for(let y=0;y<rows.length;y++)for(let x=0;x<rows[y].length;x++){
        const c=rows[y][x];parts.push(part(r,0x11000+c*16,x*8,y*8,pal(r,0x1a56)));
      }
      return {id:i,name,render:()=>compose(parts)};
    });
  }
  function add(r,register){
    check(r);const list=names(r,0x7c70,0x7da2,0x7e0e);
    if(list.length!==40)throw Error("Invalid monster name count");
    for(let id=0;id<40;id++){
      const name=list[id].name+(id===38?" (first form)":id===39?" (final form)":"");
      const group=[24,30,33,38,39].includes(id)?"Bosses":"Enemies";
      register(group,name,()=>enemy(r,id));
    }
    for(const item of items(r))register("Item labels",item.name,item.render);
  }
  return Object.freeze({enemy,items,add});
})();
