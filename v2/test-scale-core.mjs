import fs from "node:fs";
const M=new Function(["core.js","cross.js","scale-core.js"].map(f=>fs.readFileSync(new URL(f,import.meta.url),"utf8")).join("\n")+"\nreturn ForgeScaleCore")();
function tests(M){
 let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),reject=(f,m)=>{let e=false;try{f()}catch{e=true}ok(e,m)};
 const meta={sourceGame:"sm",targetGame:"sm",item:"hyper-beam",display:"pickup"};
 for(const [w,h] of [[8,10],[16,16],[17,17],[32,24],[64,64]]){
 const base={w,h,rgba:Uint8ClampedArray.from({length:w*h*4},(_,i)=>i%4===3?i%12===3?0:255:(i*17)&255)},raw=base.rgba.slice(),high=M.resize(base,w*8,h*8);
 high.rgba.set([240,255,32,255],4*(high.w+1));
 const p=M.create(meta,base,[{...high,scale:8}]);ok(M.validate(p)===p,"valid project "+w);ok(same(p.variants[1].rgba,raw),"1x original");ok(same(p.variants[8].rgba,high.rgba),"original 8x preserved");
 for(const z of M.SCALES){const a=p.variants[z];ok(a.w===w*z&&a.h===h*z&&a.rgba.length===a.w*a.h*4,"exact dimensions "+z);ok(a.rgba!==base.rgba&&a.rgba!==high.rgba,"independent array "+z);if(z!==8)ok(same(M.resize(a,w,h).rgba,raw),"nearest-neighbor "+z);const snapshots=M.SCALES.filter(x=>x!==z).map(x=>[x,p.variants[x].rgba.slice()]);const old=M.copy(a);const history=[];M.historyPush(history,a);M.line(a,0,0,Math.min(5,a.w-1),Math.min(5,a.h-1),[255,0,64,255],1);ok(!same(a.rgba,old.rgba),"actual pixel change "+z);ok(snapshots.every(([x,b])=>same(p.variants[x].rgba,b)),"only selected scale changes "+z);ok(same(history.pop().rgba,old.rgba),"undo snapshots "+z)}
 ok(same(base.rgba,raw),"source input unchanged");ok(p.variants[1].rgba!==p.variants[2].rgba,"no shared storage");
 }
 const p={w:7,h:9,rgba:new Uint8ClampedArray(7*9*4)};
 M.line(p,0,0,6,8,[255,4,9,255]);ok(M.color(p,0,0)[3]===255&&M.color(p,6,8)[3]===255,"stroke endpoints");M.fill(p,0,0,[0,255,9,255]);ok(M.color(p,0,0)[1]===255&&M.color(p,6,8)[3]===255,"fill same region");
 const r=M.rect(p,5,6,1,1);ok(r.x===1&&r.y===1&&r.w===5&&r.h===6,"reverse selection");const c=M.read(p,r);M.erase(p,r);ok(M.read(p,r).rgba.every(x=>x===0),"cut selection");M.paste(p,c,r.x,r.y,false);ok(same(M.read(p,r).rgba,c.rgba),"paste exact");const moved=M.move(p,r,100,100);ok(moved.x===2&&moved.y===3,"bounded selection move");ok(same(M.read(p,moved).rgba,c.rgba),"moved pixels exact");const q=M.copy(p);M.flip(p,false);M.flip(p,false);ok(same(p.rgba,q.rgba),"horizontal flip roundtrip");M.flip(p,true);M.flip(p,true);ok(same(p.rgba,q.rgba),"vertical flip roundtrip");
 const b={w:2,h:2,rgba:Uint8ClampedArray.of(240,255,32,255,0,0,0,0,0,0,0,0,11,23,47,255)},out=M.resize(b,40,40);ok(M.color(out,0,0)[0]===240&&M.color(out,39,0)[3]===0&&M.color(out,39,39)[0]===11,"preserved transparency and colors");const high=M.create(meta,b);const before=M.copy(high.variants[8]);high.variants[1].rgba[0]=0;high.variants[20]=M.resize(high.variants[1],40,40);ok(same(high.variants[8].rgba,before.rgba),"reset one scale only");
 reject(()=>M.create({...meta,item:"../bad"},b),"reject unsafe names");reject(()=>M.create(meta,{w:321,h:1,rgba:new Uint8ClampedArray(1284)}),"oversized base");{const big=M.create(meta,{w:166,h:183,rgba:new Uint8ClampedArray(166*183*4)});ok(Object.keys(big.variants).join()==="1,2,4"&&big.variants[4].w===664,"big art: only the scales that fit");ok(M.validate(big)===big||!!M.validate(big),"big art validates")}reject(()=>M.resize(b,1281,1),"oversized image");reject(()=>M.create(meta,b,[{...b,scale:8}]),"reject mismatched master");reject(()=>M.validate({...high,key:"bad"}),"bad identity");ok(M.filename(high,20)==="sm-hyper-beam-sm-pickup-20x.png","filename");
 return n;
}
console.log("Passed "+tests(M)+" resolution and independent pixel edit assertions.");
