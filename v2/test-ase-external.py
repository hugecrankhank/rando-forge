#!/usr/bin/env python3
"""Optional native cross-app check. Requires Node, Pillow and separately licensed/installed apps.
Official Aseprite trial: read-only layer and tag listing. LibreSprite: real PNG/JSON and ASE exports.
Run: python v2/test-ase-external.py --aseprite /path/to/aseprite --libresprite /path/to/libresprite --out /tmp/forge-compat
No third-party application code is incorporated into Forge.
"""
import argparse
import json
import pathlib
import subprocess
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
ap = argparse.ArgumentParser(description=__doc__)
ap.add_argument('--aseprite', required=True)
ap.add_argument('--libresprite', required=True)
ap.add_argument('--out', required=True, type=pathlib.Path)
args = ap.parse_args()
out = args.out.resolve()
out.mkdir(parents=True, exist_ok=True)
fixtures = out/'fixtures'
fixtures.mkdir(exist_ok=True)
def command(cmd):
    p = subprocess.run([str(x) for x in cmd], capture_output=True, text=True, timeout=40)
    return {'exit': p.returncode, 'stdout': p.stdout, 'stderr': p.stderr}
def run(cmd):
    r=command(cmd)
    if r['exit']: raise RuntimeError(str(r))
    return r
def canonical(pixels):
    return [tuple(p) if p[3] else (0,0,0,0) for p in pixels]
def expected_pixels(frame):
    return canonical([frame[i:i+4] for i in range(0,len(frame),4)])
def sheet(app, src, dest):
    dest.mkdir(exist_ok=True, parents=True)
    png, data = dest/(src.stem+'.png'), dest/(src.stem+'.json')
    r=command([app,'-b','--list-layers','--list-tags',src,'--sheet',png,'--data',data,'--format','json-array'])
    if r['exit'] or not (png.exists() and data.exists()): raise RuntimeError(str(r))
    meta=json.loads(data.read_text())
    im=Image.open(png).convert('RGBA')
    result=[]
    for f in meta['frames']:
        a=f['frame']
        crop=im.crop((a['x'],a['y'],a['x']+a['w'],a['y']+a['h']))
        result.append(canonical(list(crop.get_flattened_data() if hasattr(crop,'get_flattened_data') else crop.getdata())))
    return result, [f['duration'] for f in meta['frames']], meta['meta'].get('frameTags', []), r
def compare(expected, rendered, durations, tags):
    pixels=[expected_pixels(f) for f in expected['frames']]
    mismatches=[]
    for i,(a,b) in enumerate(zip(pixels,rendered)):
        if a!=b:
            different=[(j,x,y) for j,(x,y) in enumerate(zip(a,b)) if x!=y]
            mismatches.append({'frame':i,'count':len(different),'first':different[:2]})
    directions=['forward','reverse','pingpong','pingpong_reverse']
    exp_tags=sorted((t['name'],t['from'],t['to'],directions[t['dir']]) for t in (expected.get('tags') or []))
    app_tags=sorted((t['name'],t['from'],t['to'],t['direction']) for t in tags)
    return {'pixel_match':len(pixels)==len(rendered) and not mismatches,'pixel_mismatches':mismatches,
        'duration_match':expected['durations']==durations,'expected_durations':expected['durations'],'actual_durations':durations,
        'tags_match':exp_tags==app_tags,'expected_tags':exp_tags,'actual_tags':app_tags}
report={'aseprite_version':command([args.aseprite,'--version']),
        'libresprite_version':command([args.libresprite,'--version']),
        'fixture_generation':run(['node',HERE/'test-ase-compat.mjs','--fixtures',fixtures]),
        'native_aseprite_read_only':{},'libresprite_sheet_comparison':{},'libresprite_saved_import':{}}
for expected_file in sorted(fixtures.glob('*.expected.json')):
    name=expected_file.name.removesuffix('.expected.json')
    src=fixtures/(name+'.aseprite')
    exp=json.loads(expected_file.read_text())
    a=command([args.aseprite,'-b','--all-layers','--list-layer-hierarchy','--list-tags','-v',src])
    # Trial can report a save limitation at startup; that is not a read failure.
    listing=a['stdout']+'\n'+a['stderr']
    a['expected_layer_names']=exp['nativeLayerNames']
    a['expected_tag_names']=[t['name'] for t in (exp.get('tags') or [])]
    a['reported_names_match']=all(n in listing for n in a['expected_layer_names']+a['expected_tag_names'])
    report['native_aseprite_read_only'][name]=a
    actual,d,t,log=sheet(args.libresprite,src,out/'libresprite-sheets')
    result=compare(exp,actual,d,t); result['app_log']=log
    report['libresprite_sheet_comparison'][name]=result

# Real LibreSprite writer outputs, including a GIF authored solely with Pillow.
saved=out/'libresprite-saved';saved.mkdir(exist_ok=True)
sources=[]
for n in ('frame-palettes','forge-indexed-layers','forge-partial-alpha','opacity-and-alpha','linked-position-opacity','gray-alpha'):
    sources.append(fixtures/(n+'.aseprite'))
gif=saved/'independent-animation.gif'
images=[]
for i,col in enumerate(((255,0,0,255),(0,255,0,255),(0,0,255,255))):
    im=Image.new('RGBA',(8,8),(0,0,0,0));im.putpixel((i,i),col);images.append(im)
images[0].save(gif,save_all=True,append_images=images[1:],duration=[70,180,250],loop=0,disposal=2,transparency=0)
sources.append(gif)
deco="""const fs=require('node:fs'); const A=require(process.argv[1]);
A.read(fs.readFileSync(process.argv[2])).then(r=>console.log(JSON.stringify({frames:r.frames.map(x=>Array.from(x)),durations:r.durations,tags:r.tags,layerInfo:r.layerInfo}))).catch(e=>{console.error(e);process.exitCode=1});"""
for src in sources:
    file=saved/(src.stem+'.aseprite')
    write=run([args.libresprite,'-b',src,'--save-as',file])
    render,ds,ts,log=sheet(args.libresprite,file,out/'resaved-sheets')
    forge=json.loads(run(['node','-e',deco,HERE/'ase-file.js',file])['stdout'])
    res=compare(forge,render,ds,ts)
    res['libresprite_save_log']=write
    res['libresprite_render_log']=log
    if src==gif:
        known=[[0]*256 for _ in range(3)]
        for i,col in enumerate(((255,0,0,255),(0,255,0,255),(0,0,255,255))):
            j=(i*8+i)*4;known[i][j:j+4]=col
        res['independent_gif_ground_truth']=forge['durations']==[70,180,250] and all(expected_pixels(a)==expected_pixels(b) for a,b in zip(forge['frames'],known)) and len(forge['frames'])==3
    report['libresprite_saved_import'][src.stem]=res
(out/'report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
for section in ('native_aseprite_read_only','libresprite_sheet_comparison','libresprite_saved_import'):
    print(section)
    for name,r in report[section].items():
        print(' ',name,'exit='+str(r['exit'])+' names='+str(r['reported_names_match']) if 'exit' in r else 'pixels='+str(r['pixel_match'])+' durations='+str(r['duration_match'])+' tags='+str(r['tags_match'])+((' independent GIF='+str(r['independent_gif_ground_truth'])) if 'independent_gif_ground_truth' in r else ''))
