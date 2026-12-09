import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import jsnes from "./emu/jsnes/jsnes.min.js";

const files=["core.js","nes-discovery-core.js","metroid-bosses.js","metroid-enemies.js"];
const source=files.map(name=>fs.readFileSync(new URL(name,import.meta.url),"utf8")).join("\n");
const enemies=new Function(source+"\nreturn ForgeMetroidEnemies;")();
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
await assert.rejects(enemies.extract(new Uint8Array(1024),jsnes.NES),/Metroid \(USA\)/);
if (process.argv[2]) {
  const rom=fs.readFileSync(process.argv[2]), before=digest(rom);
  const images=await enemies.extract(rom,jsnes.NES);
  assert.equal(digest(rom),before);
  const species=new Set(images.map(image=>image.name.split(" · ")[1].replace(" (alternate)","")));
  assert.deepEqual([...species].sort(),[
    "Cannon","Dessgeega","Dragon","Fake Kraid","Gamet","Geega","Geruta","Holtz",
    "Mella","Mellow","Memu","Metroid","Multiviola","Nova","Polyp","Rinka","Rio",
    "Ripper","Ripper II","Sidehopper","Skree","Squeept","Viola","Waver","Zeb",
    "Zebbo","Zebetite","Zeela","Zoomer"
  ].sort());
  assert.equal(images.length,53);
  assert.equal(new Set(images.map(p=>p.name)).size,53);
  const reference={
    // Independently matched to gameplay in Brinstar rooms (4,14), (5,14) and (9,14).
    "Brinstar · Skree":"04ff86211692991c1127e28dace5f83e716da3f221c306f6e16a50bd26bcf540",
    "Brinstar · Zoomer":"5cee32f9bb7be577f6b526bca574023224c712af6a045a985ce1dd86e0dd199a",
    "Brinstar · Rio":"93b2f0bcb4c94666003664ef38c0f3945792fbc4da83abbb1323606f63b88756",
    "Tourian · Cannon":"1ce64f87d148b97df037a1a9b203414671f0472819914adbcb96e8abb9098b37",
    "Tourian · Zebetite":"3bc71599c1ad95393b2ef4f403601e3c3ecaad29b88a73be35f4b70805a8f6db"
  };
  for (const p of images) {
    assert.equal(p.category,"enemy");
    assert.ok(p.w>0 && p.h>0 && p.rgba.length===p.w*p.h*4);
    assert.ok(Object.keys(p.palettes).length>0);
    if (reference[p.name]) assert.equal(digest(p.rgba),reference[p.name],p.name);
  }
  console.log("Metroid USA enemy roster, palettes and representative pose checks passed.");
} else console.log("Unsupported ROM rejected. Supply a Metroid (USA) ROM path to test enemy extraction.");
