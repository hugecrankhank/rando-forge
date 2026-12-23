// Optional local browser smoke with user's own ROM. Never writes decoded art.
import fs from "node:fs";
import assert from "node:assert/strict";
import http from "node:http";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)("playwright");
if(!process.env.ALTTP_ROM){console.log("SKIP: set ALTTP_ROM to a local clean ALTTP ROM.");process.exit(0);}
const root=path.dirname(fileURLToPath(import.meta.url)),index=fs.readFileSync(path.join(root,"index.html"),"utf8");
const panel=index.slice(index.indexOf('<details class="tool-section panel" id="aa-panel">'),index.indexOf('<details class="tool-section panel" id="nd-panel">'));
assert(panel.startsWith("<details")&&panel.endsWith("\n"));
const rom=fs.readFileSync(process.env.ALTTP_ROM);
const fixture='<!doctype html><html><meta charset="utf-8"><button id="aa-jump" hidden>Open</button>'+panel+
'<script src="core.js"></script><script src="cross.js"></script><script src="native.js"></script><script src="artist-core.js"></script><script src="emu/core.js"></script><script src="alttp-art-core.js"></script><script>window.ForgeScaleEditor={start:(meta,art)=>{window.opened={meta,w:art.w,h:art.h,bytes:art.rgba.length}}};window.ForgeWorkspace={open:()=>document.querySelector("#aa-panel").open=true};</script><script src="alttp-art-ui.js"></script></html>';
const server=http.createServer((req,res)=>{if(req.url==="/"){res.setHeader("Content-Type","text/html");res.end(fixture);return;}const dir=path.resolve(root,"."+req.url);if(!dir.startsWith(root+path.sep)){res.writeHead(404).end();return;}try{const file=fs.readFileSync(dir);res.setHeader("Content-Type",dir.endsWith(".wasm")?"application/wasm":"application/javascript");res.end(file);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]});const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:"+server.address().port);
 await page.locator("#aa-panel summary").click();await page.locator("#aa-file").setInputFiles({name:"local.sfc",mimeType:"application/octet-stream",buffer:rom});
 await page.locator("#aa-live").waitFor({state:"visible",timeout:30000});assert.equal(await page.locator("#aa-sheet option").count(),221);
 await page.locator("#aa-run").click();await page.waitForTimeout(4500);await page.locator("#aa-capture").click();
 await page.locator("#aa-capture-controls").waitFor({state:"visible"});assert.equal(await page.locator("#aa-view").inputValue(),"screen");
 await page.locator("#aa-view").selectOption("bg0");assert((await page.locator("#aa-view-note").innerText()).includes("raw")|| (await page.locator("#aa-view-note").innerText()).includes("Raw"));
 await page.locator("#aa-x").fill("0");await page.locator("#aa-y").fill("0");await page.locator("#aa-w").fill("16");await page.locator("#aa-h").fill("16");await page.locator("#aa-h").press("Tab");
 await page.locator("#aa-match").click();await page.waitForTimeout(100);assert((await page.locator("#aa-match-note").innerText()).includes("live tiles"));
 await page.locator("#aa-name").fill("local-test-region");await page.locator("#aa-category").selectOption("scenery");
 await page.locator("#aa-edit").click();await page.waitForFunction(()=>window.opened?.w===16);
 assert.equal(await page.evaluate(()=>window.opened.meta.sourceGame),"alttp");assert.equal(await page.evaluate(()=>window.opened.bytes),1024);
 await page.locator("#aa-sheet").selectOption("0");await page.locator("#aa-sheet-edit").click();await page.waitForFunction(()=>window.opened?.w===128);
 assert.equal(await page.locator("#aa-bps").isDisabled(),true);
 await page.locator("#aa-view").selectOption("objects");
 assert.equal(await page.locator("#aa-oam-chooser").isVisible(),true);await page.locator("#aa-oam-none").click();assert.equal(await page.locator("#aa-oam input:checked").count(),0);
 await page.locator("#aa-view").selectOption("screen");await page.locator("#aa-name").fill("test-scene");await page.locator("#aa-add-frame").click();await page.waitForFunction(()=>document.querySelector("#aa-frame-note").textContent.includes("1 frame(s)"));
 assert.equal(await page.locator("#aa-export-frames").isDisabled(),false);
 assert.deepEqual(errors,[]);console.log("PASS: live browser capture on mobile viewport; 221 distinct sheet entries, BG source lookup, editor handoff contract, OAM toggles, named frame collection, patch approval gate. No artwork downloaded.");
}finally{await browser?.close();server.close();}
