"""Optional independent DWIV spell verification on the initialized native core."""
import ctypes as C
import json
from collections import defaultdict
from pathlib import Path


def cast_message(rom, symbols):
    """Read the live battle text using the cartridge's font."""
    pages = (C.c_void_p * 8).from_address(symbols['VPage'])
    patterns = b''.join(C.string_at(pages[i] + i * 1024, 1024) for i in range(4, 8))
    payload = memoryview(rom)[16:]
    glyphs = {}
    for tile, char in enumerate('0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', 1):
        start = 0x63835 + 8 * tile
        glyphs[bytes(payload[start:start + 8])] = ord(char)
    table = bytes(glyphs.get(patterns[i:i + 8], 32) for i in range(0, 4096, 16))
    words = C.string_at(symbols['NTARAM'] + 18 * 32, 11 * 32).translate(table).split()
    return b' '.join(words).decode('ascii')


def verify_casts(lib, rom, symbols, run, checkpoint, get_frame, rgb_at):
    refs = json.loads(Path(__file__).with_name('dw4-remaining-motion-refs.json').read_text())
    by_selector = defaultdict(list)
    for record in refs.values():
        if 'replay' in record:
            by_selector[record['replay']['selector']].append(record)
    assert sum(map(len, by_selector.values())) == 43

    # Native output in the reference core's default palette. Forge normalizes
    # the same NES indices to its export palette in the JS cartridge regression.
    colors = {16: (186, 186, 186), 18: (56, 56, 255), 20: (192, 0, 192),
              32: (255, 255, 255), 38: (255, 120, 120), 40: (219, 171, 0)}
    size = lib.retro_serialize_size()
    initial = C.create_string_buffer(size)
    assert lib.retro_serialize(initial, size)
    sram = lib.retro_get_memory_data(0)
    read_table = (C.c_void_p * 65536).from_address(symbols['ARead'])
    read_type = C.CFUNCTYPE(C.c_uint8, C.c_uint)
    first, second = 0x6e45, 0x6e46
    old = {addr: read_table[addr] for addr in (first, second)}
    handlers = {addr: read_type(ptr) for addr, ptr in old.items()}

    for selector, records in sorted(by_selector.items()):
        assert lib.retro_unserialize(initial, size)
        seen = False

        @read_type
        def encounter(addr):
            nonlocal seen
            handlers[addr](addr)
            seen = True
            return selector if addr == first else 255

        try:
            for addr in old:
                read_table[addr] = C.cast(encounter, C.c_void_p).value
            for button in ['UP', 'RIGHT', 'DOWN', 'LEFT'] * 4:
                run(100, button)
                if seen:
                    run(260)
                    break
            assert seen, f'Encounter selector {selector} never reached battle setup'
            checkpoint()
            monster = C.c_uint8.from_address(symbols['RAM'] + 0x440).value
            assert all(record['monsterId'] == monster for record in records)
            samples, messages = {}, {}
            for record in records:
                start = record['sheet']['observedStart']
                end = record['sheet']['observedStableFrame']
                samples[start - 1] = None
                for step in record['sheet']['timeline']:
                    for _ in range(step['durationFrames']):
                        samples[start] = record['paletteCode'] if step['key'] == 'overlay' else None
                        start += 1
                assert start == end
                samples[end] = None
                messages[record['replay']['messageFrame']] = record['nativeSpellMessage']

            for t in range(max(messages) + 1):
                if t % 30 == 0:
                    # Current party HP and the in-battle HP copy in this fixture.
                    for offset in (0xb6, 0x1248):
                        C.c_uint16.from_address(sram + offset).value = 900
                run(1, 'A' if t % 19 < 2 else 'WAIT')
                if t in samples:
                    code = samples[t]
                    data, w, h, pitch, fmt = get_frame()
                    assert (w, h) == (256, 240)
                    depth = 4 if fmt == 1 else 2
                    row = data[:depth] * w
                    uniform = all(data[y*pitch:y*pitch + w*depth] == row for y in range(h))
                    assert uniform == (code is not None), (selector, t, 'video')
                    if uniform:
                        assert rgb_at(0, 0) == colors[code], (selector, t, 'color')
                        pal = C.string_at(symbols['PALRAM'], 32)
                        assert all(v == code for i, v in enumerate(pal) if i < 16 or i % 4)
                if t in messages:
                    text = cast_message(rom, symbols)
                    assert (' ' + messages[t] + ' ') in (' ' + text + ' '), (selector, t, text)
        finally:
            for addr, ptr in old.items():
                read_table[addr] = ptr
    print('Verified 43 native caster messages, complete flash timings and all on-frame pixels.')
