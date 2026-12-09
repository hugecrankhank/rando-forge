import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import vm from "node:vm";
// The UMD loader sees DOM IDs as window globals in real browsers.
const page = fs.readFileSync(new URL("index.html",import.meta.url),"utf8");
const globals = Object.fromEntries([...page.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],{}]));
const browser = vm.createContext(globals);
vm.runInContext("self = this",browser);
vm.runInContext(fs.readFileSync(new URL("./emu/jsnes/jsnes.min.js",import.meta.url),"utf8"),browser);
const NES = browser.jsnes?.NES;
assert.equal(typeof NES,"function","JSNES must initialize on the page window");
const sources = ["core.js","nes-discovery-core.js","metroid-bosses.js"];
const core = new Function(sources.map(f=>fs.readFileSync(new URL(f,import.meta.url),"utf8")).join("\n")+";return ForgeMetroidBosses")();
const sha = bytes=>createHash("sha256").update(bytes).digest("hex");
const fake = new Uint8Array(16+8*16384);
fake.set([78,69,83,26,8,0,16]);
await assert.rejects(core.extract(fake,NES),/Metroid \(USA\)/);
if (!process.argv[2]) {
  console.log("Metroid unsupported-ROM check passed. Supply a Metroid (USA) .nes path for the three real-room tests.");
} else {
  const bytes = fs.readFileSync(process.argv[2]), before = sha(bytes);
  // Recorded from the USA encounters, reviewed against independently rendered room crops.
  const expected = [
    ["Kraid",24,32,402,3,"0373faa3a4f5ffb603f3311fef3c94078b991facf14dc78fbbbb459343ba53cf"],
    ["Ridley",31,40,521,3,"ef3a51897c2549f9ed5af2c86e56bd9b6e97d470e47bf3c712d91628d2fb67e9"],
    ["Mother Brain",48,64,1342,5,"822b31a1dea81b5d18ee005d6dcfcd33055feba1f1052410a93439844944aae4"]
  ];
  const images = await core.extract(bytes,NES);
  const actual = images.map(({name,w,h,rgba})=>{
    const colors = new Set(); let opaque = 0;
    for(let i=0;i<rgba.length;i+=4) if(rgba[i+3]){
      assert.equal(rgba[i+3],255); opaque++; colors.add(rgba.slice(i,i+3).join(","));
    }
    return [name,w,h,opaque,colors.size,sha(rgba)];
  });
  assert.deepEqual(actual,expected);
  assert.deepEqual(images.map(p=>p.palettes),[
    {"sprite 2":["0F","27","1B","36"]},
    {"sprite 2":["0F","14","13","29"]},
    {"background 2":["0F","16","20","00"],"sprite 2":["0F","27","16","30"]}
  ]);
  assert.equal(sha(bytes),before);
  console.log("All three Metroid USA room poses, palette colors, alpha masks and source integrity passed.");
}
