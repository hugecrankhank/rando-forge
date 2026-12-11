import fs from "node:fs";
const read=f=>fs.readFileSync(new URL(f,import.meta.url),"utf8");
function rotationTests(C,S,M){
 let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),rgb=(p,x,y)=>Array.from(p.rgba.subarray((y*p.w+x)*4,(y*p.w+x)*4+4)),rgba=(w,h)=>({w,h,rgba:new Uint8ClampedArray(w*h*4)});
 const red=[255,0,0,255],blue=[0,0,255,255],green=[0,255,0,128];
 const p=rgba(16,16);M.pixel(p,7,2,red);M.pixel(p,8,2,red);M.pixel(p,7,3,red);M.pixel(p,8,3,red);M.pixel(p,2,7,blue);M.pixel(p,2,8,blue);M.pixel(p,3,7,blue);M.pixel(p,3,8,blue);M.pixel(p,8,8,green);const old=p.rgba.slice();
 const cw=C.rotateRGBA(p,2,false),ccw=C.rotateRGBA(p,-2,false);
 ok(same(rgb(cw,13,7),red),"clockwise 90 moves top to right");ok(same(rgb(ccw,2,8),red),"counterclockwise 90 moves top to left");ok(same(rgb(cw,8,2),blue),"clockwise left to top");ok(same(rgb(cw,7,8),green),"preserve partial alpha");ok(same(p.rgba,old),"source unchanged");ok(same(C.rotateRGBA(p,8).rgba,old),"full circle exact");
 for(const step of [-1,1,2,3,4,5,6,7,8]){const q=C.rotateRGBA(p,step);const allowed=new Set(["0,0,0,0",red.join(","),blue.join(","),green.join(",")]);ok(q.w===16&&q.h===16,"fixed canvas "+step);ok(Array.from({length:256},(_,i)=>i*4).every(i=>allowed.has(Array.from(q.rgba.subarray(i,i+4)).join(","))),"no blended colors "+step);}
 const solid=rgba(16,16);solid.rgba.fill(255);const fit=C.rotateRGBA(solid,1,true),clip=C.rotateRGBA(solid,1,false);
 ok(fit.factor<1&&!fit.mayClip,"fit shrinks oversized diagonal");ok(clip.factor===1&&clip.mayClip,"no fit warns");ok(fit.rgba[3]===0,"transparent corners");
 const rect=rgba(8,16);rect.rgba.fill(255);ok(C.rotateRGBA(rect,2,true).factor===.5,"rectangular quarter-turn fit");
 const selected=rgba(16,16);M.pixel(selected,0,0,blue);M.pixel(selected,4,2,red);const r={x:2,y:2,w:6,h:6};const q=M.rotate(selected,2,r,false).image;ok(same(rgb(q,0,0),blue),"selection outside unchanged");ok(same(rgb(q,7,4),red),"selection centered CW");ok(same(rgb(q,4,2),[0,0,0,0]),"old selected pixel cleared");
 for(const nes of [false,true])for(const w of [8,16,32]){const values=Array.from({length:w*w},(_,i)=>i%7===0?null:i%3===0?0xabcdef:0x808080),s=C.convert(values,w,w,nes,true),old=JSON.stringify(s);const out=S.rotate(s,1,{x:1,y:1,w:w-2,h:w-2},true);ok(C.check(out.sprite),"hardware format valid");ok(JSON.stringify(out.sprite.palettes)===JSON.stringify(s.palettes),"palette preserved");ok(out.sprite.pixels[0]===s.pixels[0]&&out.sprite.banks[0]===s.banks[0],"outside selection unchanged");ok(JSON.stringify(s)===old,"native source immutable");ok(JSON.stringify(S.rotate(s,8).sprite)===old,"native exact full turn");}
 const banked=C.convert(Array(256).fill(C.NES[1]),16,16,true);
 banked.palettes=[1,2,3,4].map(i=>[0,C.NES[i],C.NES[16+i],C.NES[32+i]]);
 banked.banks=[0,1,2,3];banked.pixels[0]=0;banked.pixels[1]=2;
 const turned=S.rotate(banked,2).sprite;
 ok(same(turned.banks,[2,0,3,1])&&turned.pixels[15]===0&&turned.pixels[31]===2,"quarter turn preserves bank and index");
 ok(JSON.stringify(S.rotate(turned,-2).sprite)===JSON.stringify(banked),"reverse turn restores all banked tiles");
 const meta={sourceGame:"sm",targetGame:"sm",item:"twister",display:"pickup"},pr=M.create(meta,p);
 for(const z of M.SCALES){const a=pr.variants[z],snap=M.SCALES.filter(x=>x!==z).map(x=>[x,pr.variants[x].rgba.slice()]);const out=M.rotate(a,1);ok(out.image.w===16*z&&out.image.h===16*z,"scale dimensions "+z);pr.variants[z]=out.image;ok(snap.every(([x,b])=>same(pr.variants[x].rgba,b)),"independent rotation "+z);}
 let rejected=false;try{C.rotateRGBA(p,.5)}catch{rejected=true}ok(rejected,"reject fractional angle");return n;
}
const args=new Function(["core.js","cross.js","selection.js","scale-core.js"].map(read).join("\n")+"\nreturn [ForgeCore,ForgeSelection,ForgeScaleCore]")();
console.log("Passed "+rotationTests(...args)+" rotation checks.");
