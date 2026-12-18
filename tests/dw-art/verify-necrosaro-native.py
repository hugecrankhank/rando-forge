#!/usr/bin/env python3
"""Optional independent native-art regression, using a locally built FCEUmm core.

No screenshots, extracted sprites, ROM copies, or save states are written.
Requires Linux, Python 3, nm, and an unstripped local FCEUmm libretro build
(tested with fb919fb).  This is a test harness, not a Forge runtime dependency.
"""
import argparse
import ctypes as C
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile

P, U, I, B, S, CP = C.c_void_p, C.c_uint, C.c_int, C.c_bool, C.c_size_t, C.c_char_p
HERE = Path(__file__).resolve().parent


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--core", type=Path, required=True)
    ap.add_argument("--rom", type=Path, required=True)
    ap.add_argument("--spell-flashes", action="store_true",
                    help="Replay verified DWIV player casts, enemy cast flashes, damage shakes, escapes and battle outcomes")
    ap.add_argument("--encounter-bounds", action="store_true",
                    help="Trace the encounter table boundary and the two disputed NPC names")
    args = ap.parse_args()
    rom = args.rom.read_bytes()
    assert len(rom) == 524304 and rom[:4] == b"NES\x1a", "Expected USA iNES cartridge"
    assert hashlib.sha256(rom[16:]).hexdigest() == "e49cb745370065a40aff078ae52b5de1c0db137fedcbe93b78ab18d76479deed", "Unsupported cartridge revision"
    initial = json.loads((HERE / "dw4-monster-refs.json").read_text())["174"]
    expected = [initial] + list(json.loads((HERE / "dw4-necrosaro-refs.json").read_text()).values())
    forge_palette = [bytes.fromhex(s) for s in re.findall(r'"([0-9A-F]{6})"', (HERE.parent.parent / "v2/core.js").read_text())[-64:]]
    # RGB from the matching native reference emulator's NES palette. The
    # normalized PNG hash uses the same color convention as Forge's export.
    rgb = {0x30:(255,255,255), 0x27:(255,150,56), 0x17:(172,64,20),
           0x11:(32,92,220), 0x0f:(16,16,16), 0x29:(162,202,32),
           0x19:(88,100,0), 0x16:(208,32,32)}
    libpath = args.core.resolve()
    lib = C.CDLL(str(libpath))
    with open('/proc/self/maps') as mapping:
        base = next(int(line.split('-')[0],16) for line in mapping if str(libpath) in line and line.split()[2]=='00000000')
    symbols = {}
    for line in subprocess.check_output(['nm','-an',str(libpath)], text=True).splitlines():
        p = line.split()
        if len(p)==3 and re.fullmatch('[0-9a-f]+',p[0]): symbols[p[2]]=base+int(p[0],16)
    assert {'RAM','X','ARead','VPage','NTARAM','PALRAM','SPRAM','PPU'} <= symbols.keys(), 'Use an unstripped FCEUmm build'
    ram, cpu = symbols['RAM'], symbols['X']
    def mem(at,n): return C.string_at(at,n)
    def pc(): return C.c_uint16.from_address(cpu+4).value
    fmt, frame, inputs = 0, None, 0
    buf = C.create_string_buffer(rom)
    class Info(C.Structure):
        _fields_ = [('path',CP),('data',P),('size',S),('meta',CP)]
    private = tempfile.TemporaryDirectory(prefix='forge-native-test-')
    directory = private.name.encode()
    @C.CFUNCTYPE(B,U,P)
    def env(cmd,data):
        nonlocal fmt
        if cmd==10: fmt=C.cast(data,C.POINTER(I))[0];return True
        if cmd in (9,31): C.cast(data,C.POINTER(CP))[0]=directory;return True
        if cmd==3: C.cast(data,C.POINTER(B))[0]=True;return True
        return False
    @C.CFUNCTYPE(None,P,U,U,S)
    def video(data,w,h,pitch):
        nonlocal frame
        if data:frame=(C.string_at(data,h*pitch),w,h,pitch,fmt)
    @C.CFUNCTYPE(None,C.c_int16,C.c_int16)
    def audio(a,b):pass
    @C.CFUNCTYPE(S,P,S)
    def audio_batch(data,n):return n
    @C.CFUNCTYPE(None)
    def poll():pass
    @C.CFUNCTYPE(C.c_int16,U,U,U,U)
    def input_state(port,device,index,id):return ((inputs>>id)&1) if port==0 and id<16 else 0
    for name,callback in [('environment',env),('video_refresh',video),('audio_sample',audio),('audio_sample_batch',audio_batch),('input_poll',poll),('input_state',input_state)]:
        getattr(lib,'retro_set_'+name)(callback)
    lib.retro_init();lib.retro_load_game.argtypes=[C.POINTER(Info)];lib.retro_load_game.restype=B
    assert lib.retro_load_game(C.byref(Info(str(args.rom.resolve()).encode(),C.cast(buf,P),len(rom),None)))
    lib.retro_serialize_size.restype=S;lib.retro_serialize.argtypes=[P,S];lib.retro_unserialize.argtypes=[P,S]
    lib.retro_serialize.restype=B;lib.retro_unserialize.restype=B;lib.retro_get_memory_data.restype=P
    controls={'B':0,'START':3,'UP':4,'DOWN':5,'LEFT':6,'RIGHT':7,'A':8}
    def run(n,button='WAIT'):
        nonlocal inputs
        inputs=0 if button=='WAIT' else 1<<controls[button]
        for _ in range(n):lib.retro_run()
        inputs=0
    def checkpoint():
        n=lib.retro_serialize_size();b=C.create_string_buffer(n)
        assert lib.retro_serialize(b,n) and lib.retro_unserialize(b,n)
    def sequence(steps):
        for button,n in steps:run(n,button)
    def rgb_at(x,y):
        data,w,h,pitch,mode=frame
        assert w==256 and h==240,'Unexpected reference framebuffer dimensions'
        if mode==1:
            p=y*pitch+x*4;return data[p+2],data[p+1],data[p]
        p=y*pitch+x*2;v=int.from_bytes(data[p:p+2],'little')
        return (((v>>11)&31)*255//31,((v>>5)&63)*255//63,(v&31)*255//31) if mode==2 else (((v>>10)&31)*255//31,((v>>5)&31)*255//31,(v&31)*255//31)
    def verify(stage):
        pages=(P*8).from_address(symbols['VPage'])
        ch=b''.join(mem(pages[i]+i*1024,1024) for i in range(8))
        nt=mem(symbols['NTARAM'],2048);pal=mem(symbols['PALRAM'],32);oam=mem(symbols['SPRAM'],256)
        assert mem(symbols['PPU'],1)[0]&0x38==0x10,'Unexpected battle pattern-table mode'
        bg,pixels={},{}
        def paint(x,y,tile,p,f,layer):
            if not any(tile):return
            mask=tile==b'\xff'*8+b'\0'*8
            for dy in range(8):
                sy=7-dy if f&2 else dy
                for dx in range(8):
                    sx=7-dx if f&1 else dx;q=((tile[sy]>>(7-sx))&1)|(((tile[sy+8]>>(7-sx))&1)<<1)
                    pt=(x+dx,y+dy)
                    if not q or pt[0]>=256 or pt[1]>=240:continue
                    if layer==0:bg[pt]=1
                    if layer==2 and pt in bg:continue
                    v=pal[p*4+q]&63
                    if mask:
                        assert v==15,'Expected native backdrop erase';pixels.pop(pt,None)
                    else:pixels[pt]=v
        for y in range(30):
            for x in range(32):
                t=nt[y*32+x]
                if t<0x8d:continue
                attr=nt[960+(y//4)*8+x//4];p=(attr>>(2*((y%4)//2*2+(x%4)//2)))&3
                paint(x*8,y*8,ch[4096+t*16:4096+t*16+16],p,0,0)
        for i in range(252,-1,-4):
            y,t,a,x=oam[i:i+4]
            if y<239:paint(x,y+1,ch[t*16:t*16+16],4+(a&3),(a>>6)&3,2 if a&32 else 1)
        assert pixels,'Empty native boss frame'
        x0=min(x for x,y in pixels);y0=min(y for x,y in pixels)
        w=max(x for x,y in pixels)+1-x0;h=max(y for x,y in pixels)+1-y0
        rgba=bytearray(w*h*4)
        for (x,y),v in pixels.items():
            assert rgb_at(x,y)==rgb[v], f'Native framebuffer mismatch at {x},{y} for stage {stage}'
            i=((y-y0)*w+x-x0)*4;rgba[i:i+4]=forge_palette[v]+b'\xff'
        ref=expected[stage];assert (w,h,hashlib.sha256(rgba).hexdigest())==(ref['w'],ref['h'],ref['sha256']), f'Artwork reference mismatch at stage {stage}'
        print(f'Native stage {stage}: {w}x{h}, {len(pixels)} opaque pixels matched',flush=True)
    try:
        # Normal startup, original menus, castle exit and overworld movement.
        sequence([('WAIT',120),('START',2),('WAIT',60),('START',2),('WAIT',50),('A',2),('WAIT',50),('A',2),('WAIT',60)]);checkpoint()
        sequence([('A',2),('WAIT',8)]+[('DOWN',2),('WAIT',8)]*5+[('RIGHT',2),('WAIT',8)]*10+[('A',2),('WAIT',90)]);checkpoint()
        sequence([('A',2),('WAIT',240),('A',2),('WAIT',200),('A',2),('WAIT',120)]);checkpoint()
        sequence([('A',2),('WAIT',70)]*18);checkpoint()
        sequence([('A',2),('WAIT',75)]*32);checkpoint()
        sequence([('B',2),('WAIT',10),('B',2),('WAIT',10)]+[('DOWN',36)]*10);checkpoint()
        sequence([('DOWN',36)]*12);checkpoint()
        sequence([('LEFT',16),('DOWN',100)]);checkpoint()
        run(100,'DOWN');checkpoint()
        sequence([('LEFT',64),('DOWN',240),('DOWN',240),('LEFT',100),('DOWN',150),('RIGHT',100)]);checkpoint()
        if args.encounter_bounds:
            from verify_dw4_casts import verify_encounter_bounds
            verify_encounter_bounds(lib, rom, symbols, run, checkpoint)
            if not args.spell_flashes:
                assert args.rom.read_bytes() == rom
                return
        if args.spell_flashes:
            from verify_dw4_casts import verify_casts
            verify_casts(lib, rom, symbols, run, checkpoint, lambda: frame, rgb_at)
            assert args.rom.read_bytes() == rom, 'Source cartridge was changed'
            return
        # Select the native Necrosaro encounter using a local CPU read hook on
        # encounter selectors only. Restore the read handlers after the setup.
        arr=(P*65536).from_address(symbols['ARead']);R=C.CFUNCTYPE(C.c_uint8,U)
        old={a:arr[a] for a in (0x6e45,0x6e46)};fns={a:R(p) for a,p in old.items()};seen=[]
        @R
        def hook(a):
            fns[a](a);seen.append(a);return 174 if a==0x6e45 else 255
        for a in old:arr[a]=C.cast(hook,P).value
        try:
            for b in ['UP','RIGHT','DOWN','LEFT']*4:
                run(100,b)
                if mem(ram+0x440,1)==b'\xae':run(240);break
            else:raise AssertionError('Could not reach native Necrosaro encounter')
        finally:
            for a,p in old.items():arr[a]=p
        assert seen,'Encounter selector hook was not reached';checkpoint();run(1);verify(0)
        # The original game's own phase dispatcher (bank 20, entry 0x16) is
        # invoked from a six-byte RAM-only test stub. Wait for each native
        # transformation to return before advancing the phase counter.
        ptr=lib.retro_get_memory_data(0);adr=0x7e0
        for stage in range(7):
            C.c_ubyte.from_address(ptr+0xe7e).value=stage
            C.memmove(ram+adr,bytes([0,0x16,0x4f,0x4c,0xe3,7]),6)
            C.c_uint16.from_address(cpu+4).value=adr
            for t in range(180):
                run(30)
                if pc()==adr+3:run(30);break
            else:raise AssertionError(f'Native transformation {stage} failed to return')
            verify(stage+1)
        assert args.rom.read_bytes()==rom, 'Source cartridge was changed'
        print('All eight settled native Necrosaro artwork states matched; cartridge unchanged.')
    finally:
        lib.retro_unload_game();lib.retro_deinit();private.cleanup()

if __name__=='__main__':main()
