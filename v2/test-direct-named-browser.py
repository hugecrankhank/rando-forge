"""Optional private-cartridge real Chromium regression for direct extraction.
Supply three local matching ROMs. No ROMs or exported images are committed.
"""
from argparse import ArgumentParser
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from PIL import Image
import hashlib, json

parser=ArgumentParser()
parser.add_argument("--chromium")
parser.add_argument("roms", nargs=3, type=Path)
args=parser.parse_args()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parent.parent
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}/"
def preview(page):
    return page.locator("#native-src-preview").evaluate("""c=>({w:c.width,h:c.height,rgba:[...c.getContext('2d').getImageData(0,0,c.width,c.height).data]})""")
def check_png(page,scale,p):
    with page.expect_download() as dl:
        page.locator("#native-png" if scale==1 else "#native-png8").click()
    d=dl.value
    try:
        with Image.open(d.path()) as im:
            assert im.size==(p["w"]*scale,p["h"]*scale),im.size
            rgba=im.convert("RGBA")
            original=bytes(p["rgba"])
            for y in range(p["h"]*scale):
                for x in range(p["w"]*scale):
                    i=((y//scale)*p["w"]+x//scale)*4
                    assert rgba.getpixel((x,y))==tuple(original[i:i+4])
    finally: d.delete()

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,headless=True,args=["--no-sandbox"])
        for i,file in enumerate(args.roms,1):
            raw=file.read_bytes()
            before=hashlib.sha256(raw).hexdigest()
            context=browser.new_context(service_workers="block",accept_downloads=True)
            page=context.new_page()
            errors=[]
            page.on("pageerror",lambda err:errors.append(str(err)))
            page.route("**/*",lambda route:route.continue_() if route.request.url.startswith(origin) else route.abort())
            page.goto(origin+"v2/#extract",wait_until="load")
            page.locator("#mode-extract").click()
            page.locator("#native-src-rom").set_input_files(str(file.resolve()))
            page.wait_for_function(f'ForgeNative.loaded("src")?.game==="smb{i}" && !document.querySelector("#native-src-item").disabled && document.querySelector("#native-src-item").options.length>0',timeout=120000)
            assert page.evaluate('ForgeWorkspace.current')=="extract"
            assert page.locator("#native-src-preview").is_visible()
            entries=page.locator("#native-src-item option").all_text_contents()
            count=len(entries)
            assert count==(32,42,32)[i-1],(count,entries)
            assert page.locator("#native-plan").is_disabled()
            assert page.locator("#native-extract-all").is_enabled()
            assert page.locator("#native-named-explorer").is_visible()
            with page.expect_download() as bundle:
                page.locator("#native-extract-all").click()
            d=bundle.value
            try:
                data=json.loads(Path(d.path()).read_text())
                assert data["format"]=="sprite-forge-named-artwork"
                assert data["sourceGame"]==f"smb{i}" and len(data["items"])==count
                assert all(len(a["rgba"])==a["width"]*a["height"]*4 for a in data["items"])
                assert any("animation" in a for a in data["items"])
            finally: d.delete()
            # Every named entry must produce a real nonempty preview using this
            # panel, not just be listed in the catalog.
            for j in range(count):
                page.locator("#native-src-item").select_option(index=j)
                p=preview(page)
                assert p["w"]>0 and p["h"]>0 and any(p["rgba"][3::4]),entries[j]
            # Named static artwork is exported at native and 8x sizes.
            static=next(j for j,e in enumerate(entries) if e.startswith("Characters") or e.startswith("Items"))
            page.locator("#native-src-item").select_option(index=static)
            p=preview(page);check_png(page,1,p);check_png(page,8,p)
            anim=next(j for j,e in enumerate(entries) if e.startswith("Animations"))
            page.locator("#native-src-item").select_option(index=anim)
            assert page.locator("#native-named-frame").is_visible()
            page.locator("#native-named-frame").select_option("sheet")
            sh=preview(page);check_png(page,1,sh)
            page.locator("#native-named-frame").select_option("0")
            fr=preview(page);check_png(page,1,fr)
            assert fr["w"]<=sh["w"] and fr["h"]<=sh["h"]
            # Primary action must open the normal sprite editor, not Bigger art.
            # Native dimensions below 32 are padded to tile boundaries without
            # rescaling, and the game remains the matching source/destination.
            def open_sprite(expected):
                assert page.locator("#native-open").inner_text().startswith("Open in sprite editor")
                assert page.locator("#native-open").is_enabled()
                page.locator("#native-open").click()
                page.wait_for_function('ForgeWorkspace.current==="editor" && document.activeElement.id==="editor"')
                meta=page.evaluate('ForgeEditor.meta()')
                assert meta["source"]==f"smb{i}" and meta["target"]==f"smb{i}",meta
                art=page.evaluate('()=>{const a=ForgeEditor.artwork();return {w:a.w,h:a.h,visible:a.rgba.some((v,i)=>i%4===3&&v)}}')
                assert art["visible"] and art["w"]==((expected["w"]+7)//8)*8 and art["h"]==((expected["h"]+7)//8)*8,art
                assert page.locator("#fit").input_value()=="native"
                # Draw a pixel with the regular pencil, then undo, to verify
                # the restored button reaches a writable editor, not a preview.
                old=page.evaluate("ForgeEditor.sprite()")
                pos=next(k for k,v in enumerate(old["pixels"]) if v!=1)
                canvas=page.locator("#editor")
                box=canvas.bounding_box()
                canvas.click(position={"x":(pos%old["w"]+.5)*box["width"]/old["w"],"y":(pos//old["w"]+.5)*box["height"]/old["h"]})
                assert page.evaluate("ForgeEditor.sprite().pixels")!=old["pixels"]
                page.locator("#undo").click()
                assert page.evaluate("ForgeEditor.sprite().pixels")==old["pixels"]
                page.locator("#editor-back-extract").click()
                assert page.locator("#native-src-item").is_enabled()
            open_sprite(fr)
            # Real selected item from each game (Fire flower specifically in SMB1).
            item=next(j for j,e in enumerate(entries) if e.startswith("Items") and (i!=1 or "Fire flower" in e))
            page.locator("#native-src-item").select_option(index=item)
            open_sprite(preview(page))
            # Bigger art remains a distinct action, and larger sheets clearly
            # disable the normal editor rather than silently shrinking artwork.
            oversized=False
            for j,e in enumerate(entries):
                if not e.startswith("Animations"): continue
                page.locator("#native-src-item").select_option(index=j)
                page.locator("#native-named-frame").select_option("sheet")
                pp=preview(page)
                if pp["w"]>32 or pp["h"]>32:
                    assert page.locator("#native-open").is_disabled()
                    assert "too large" in page.locator("#native-named-help").inner_text()
                    oversized=True
                    page.locator("#native-named-frame").select_option("0")
                    assert page.locator("#native-open").is_enabled()
                    break
            assert oversized
            page.locator("#native-named-bigger").click()
            page.wait_for_function('ForgeWorkspace.current==="editor" && document.querySelector("#scale-section").open')
            assert page.locator("#scale-caption").inner_text().startswith("animations-")
            page.locator("#editor-back-extract").click()
            assert page.locator("#native-src-item").is_enabled()
            # Bigger art creates an unsaved project, so the app correctly
            # warns on reload. This disposable test explicitly discards it;
            # never auto-discard a user's real artwork.
            def confirm_reload(dialog):
                if dialog.type=="beforeunload": dialog.accept()
                else: dialog.dismiss()
            page.on("dialog",confirm_reload)
            # Reload retained source and select it again from the ROM shelf.
            page.reload(wait_until="load")
            page.locator("#mode-extract").click()
            page.wait_for_function(f'ForgeNative.loaded("src")?.game==="smb{i}" && !document.querySelector("#native-src-item").disabled',timeout=120000)
            assert page.locator("#native-src-item option").count()==count
            # Unsupported revision must not inherit recognized data.
            changed=bytearray(raw);changed[-1]^=1
            page.locator("#native-src-rom").set_input_files({"name":"modified.nes","mimeType":"application/octet-stream","buffer":bytes(changed)})
            page.wait_for_function('ForgeNative.loaded("src")===null && document.querySelector("#native-open").textContent==="Open in ROM Explorer →"')
            assert page.locator("#native-src-item").is_disabled()
            assert page.locator("#native-src-item option").count()==0
            assert page.locator("#native-png").is_disabled()
            assert not errors,errors
            assert hashlib.sha256(file.read_bytes()).hexdigest()==before
            print(f"SMB{i}: {count} direct nonempty sprite previews; exact 1x/8x PNG, animation frame/sheet, primary sprite editor + distinct Bigger art, retained source, modified-ROM guard passed",flush=True)
            context.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
