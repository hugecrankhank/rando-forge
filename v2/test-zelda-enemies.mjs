import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import fs from "node:fs";
import jsnes from "./emu/jsnes/jsnes.min.js";

const files=["core","cross","native","nes-discovery-core","metroid-bosses","zelda-enemies"];
const source=files.map(name=>fs.readFileSync(new URL(name+".js",import.meta.url),"utf8")).join("\n");
const [enemies,native]=new Function(source+"\nreturn [ForgeZeldaEnemies,ForgeROM]")();
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const expected={
  z1:{
    "Blue Moblin":"7fb5147f9553d56a250bffa255fe75a21063b7e3cce0a4757f5cad1391186145",
    "Zol":"cfafcac405f62d1a9658016ba266c396839679e889540b3a07fd958788c07828",
    "Blue Lanmola":"8a17b09234612bbd84d5b3ccdec579689674b03f2b4f046c38dfbd4a83c4a871",
    "Moldorm":"9046949c709d5d5fa30f29620f301691d64d2e5ba82043edff917b227b3107f9",
    "Patra (orbit)":"7d2b7591bf3b25612c673b4bbf361ec05cf99c273a1487ca6c6d4a0aa4fb38e7"
  },
  z2:{
    "West Hyrule · Geldarm":"04a834c2e2e27235c9d3eb48d1a45b84248db8048132127246576daec7f1eb7a",
    "East Hyrule · Blue Lizalfos":"224e4034b0770811150fcebef3ee953b49f8f53bfad027c26f9c015975786a14",
    "Town · Moa":"acb4f22e7c0347b011bff90d25407761a455852bcc676cb3953ffd3d8023d2e4",
    "Palaces 3, 4, 6 · Wizzrobe":"634eadca47a13a539fa195f6288c544c77641a3ada9f61735c658ff7b4c97832",
    "Great Palace · King Bot":"d59c86066895455edde514f2e5164521ced70c7b20a140b4ce04d29b7daca7c9"
  }
};

// The native editor uses a different RGB rendition of the NES palette.
// Comparing first-seen color indices preserves transparency, shape and color placement.
function indices(rgba){
  const colors=new Map();
  return Array.from({length:rgba.length/4},(_,i)=>{
    if(!rgba[4*i+3]) return 0;
    const key=rgba.slice(4*i,4*i+3).join(",");
    if(!colors.has(key)) colors.set(key,colors.size+1);
    return colors.get(key);
  });
}
await assert.rejects(enemies.extract(new Uint8Array(32),jsnes.NES),/Choose Zelda/);
for(const path of process.argv.slice(2)){
  const rom=fs.readFileSync(path),game=enemies.identify(rom),before=hash(rom);
  assert.ok(expected[game],"unrecognized test ROM");
  const altered=Buffer.from(rom); altered[64]^=1;
  assert.equal(enemies.identify(altered),null);
  const images=await enemies.extract(rom,jsnes.NES);
  const byName=new Map(images.map(p=>[p.name,p]));
  assert.equal(images.length,game==="z1"?58:102);
  assert.equal(images.length,byName.size);
  assert.equal(hash(rom),before);
  for(const p of images){
    assert.equal(p.game,game);
    assert.equal(p.category,"enemy");
    assert.equal(p.rgba.length,p.w*p.h*4);
    assert.ok(Object.keys(p.palettes).length);
    for(const row of Object.values(p.palettes)) assert.ok(row.length===4&&row.every(c=>/^[0-3][0-9A-F]$/.test(c)));
  }
  for(const [name,digest] of Object.entries(expected[game])) assert.equal(hash(byName.get(name).rgba),digest,name);
  if(game==="z1"){
    const ctx=native.build("z1",rom,"Zelda I USA Rev 1");
    for(const actor of ctx.enemies){
      const pose=images.find(p=>p.name.toLowerCase().replace(" ","-")===actor.id);
      assert.deepEqual(indices(pose.rgba),indices(native.render(ctx,actor,4)),actor.id);
    }
    assert.equal(byName.get("Moldorm").tiles,5);
    assert.equal(byName.get("Patra (orbit)").tiles,10);
  }
  console.log(game+" verified "+images.length+" enemy poses");
}
