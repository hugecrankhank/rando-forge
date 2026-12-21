from playwright.sync_api import sync_playwright
from pathlib import Path
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

# Optional real-browser regression. Supply your own clean, recognized ROMs.
# No ROM bytes, screenshots, or exported sprites are written by this test.
parser=ArgumentParser(description="Test local NES sprite discovery handoffs in Chromium.")
parser.add_argument("--chromium", help="Override the Playwright Chromium executable")
parser.add_argument("roms", nargs=3, type=Path, metavar="ROM", help="Three local clean cartridges in SMB1, SMB2, SMB3 order")
args=parser.parse_args()
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass
root=Path(__file__).resolve().parent.parent
server=ThreadingHTTPServer(("127.0.0.1", 0),partial(QuietHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}/"

def wait_frames(page, n, timeout=25000):
    start=int(page.locator('#nd-frames').inner_text())
    page.wait_for_function('(n)=>Number(document.querySelector("#nd-frames").textContent)>=n',arg=start+n,timeout=timeout)

def test_play(page):
    # Controller input is delivered through the real page's keyboard handlers.
    page.locator('#nd-run').click()
    wait_frames(page,90)
    page.locator('#nd-screen').focus()
    page.keyboard.down('Enter')
    wait_frames(page,12)
    page.keyboard.up('Enter')
    wait_frames(page,90)
    page.locator('#nd-run').click()
    page.locator('#nd-scan').click()
    count=page.locator('#nd-results .nd-card').count()
    for _ in range(3):
        if count:break
        page.locator('#nd-run').click()
        page.locator('#nd-screen').focus()
        page.keyboard.down('Enter')
        wait_frames(page,12)
        page.keyboard.up('Enter')
        page.keyboard.down('ArrowRight')
        wait_frames(page,60)
        page.keyboard.up('ArrowRight')
        page.locator('#nd-run').click()
        page.locator('#nd-scan').click()
        count=page.locator('#nd-results .nd-card').count()
    assert count>0,page.locator('#nd-status').inner_text()
    capture=page.get_by_role('button',name='Capture named draft').first
    assert capture.is_visible()
    page.locator('#nd-step').click()
    capture.click()
    assert 'earlier scan' in page.locator('#nd-status').inner_text(),page.locator('#nd-status').inner_text()
    return count,int(page.locator('#nd-frames').inner_text())

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox'])
        for i in range(1,4):
            context=browser.new_context(service_workers='block')
            page=context.new_page()
            errors=[]
            page.on('pageerror',lambda err:errors.append(str(err)))
            page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin) else route.abort())
            page.goto(origin+'v2/#extract',wait_until='load')
            page.wait_for_function('!!window.ForgeNative && !!window.ForgeNESRuntime?.openROM')
            page.locator('#native-src-rom').set_input_files(str(args.roms[i-1]))
            page.wait_for_function(f'ForgeNative.loaded("src")?.game==="smb{i}"')
            assert page.evaluate('ForgeNative.romBytes("src") instanceof Uint8Array')
            page.locator('#nd-panel > summary').click()
            page.locator('#nd-source').click()
            page.wait_for_function(f'!document.querySelector("#nd-mario-controls").hidden && document.querySelector("#nd-game").value==="smb{i}"')
            assert page.locator('#nd-mario-name option').count()>0
            page.locator('#nd-port').select_option('2')
            assert 'Controller 2 selected' in page.locator('#nd-status').inner_text()
            page.locator('#nd-screen').focus()
            page.keyboard.down('z')
            page.locator('#nd-step').click()
            page.keyboard.up('z')
            assert page.locator('#nd-frames').inner_text()=='2'
            page.locator('#nd-port').select_option('1')
            groups,frames=test_play(page)
            print(f'SMB{i}: native source handoff, {frames} actual emulated frames, {groups} candidate groups, stale capture refused',flush=True)
            page.locator('#mode-explorer').click()
            page.locator('#rx-file').set_input_files(str(args.roms[i-1]))
            discover=page.locator('#rx-native-discover')
            discover.wait_for(state='visible')
            # Cancel a real local read and verify controls recover. Retry
            # on the first profile to check the actual completed UI state.
            page.locator('#rx-native-read').click()
            cancel=page.locator('#rx-native-cancel')
            cancel.wait_for(state='visible')
            assert page.locator('#rx-native-progress-bar').is_visible()
            cancel.click()
            page.wait_for_function('document.querySelector("#rx-native-progress").textContent.includes("Read canceled")')
            assert page.locator('#rx-native-results').is_hidden()
            assert page.locator('#rx-native-read').is_enabled()
            if i==1:
                page.locator('#rx-native-read').click()
                page.wait_for_function('document.querySelector("#rx-native-progress").textContent.includes("Read complete · 32 entries")',timeout=120000)
                assert page.locator('#rx-native-results').is_visible()
            discover.click()
            page.wait_for_function(f'ForgeWorkspace.current==="extract" && document.querySelector("#nd-panel").open && document.querySelector("#nd-game").value==="smb{i}" && Number(document.querySelector("#nd-frames").textContent)===1')
            assert page.locator('#nd-mario-controls').is_visible()
            assert not errors,errors
            print(f'SMB{i}: direct Explorer discovery handoff, read cancel, player-two input passed; no browser errors',flush=True)
            context.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()
