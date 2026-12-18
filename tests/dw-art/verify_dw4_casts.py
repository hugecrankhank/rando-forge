"""Replay DWIV casts and enemy battle outcomes on the initialized native core."""
import ctypes as C
import json
import hashlib
from collections import defaultdict
from contextlib import contextmanager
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


def select_party_member(sram, member):
    """Put the chosen party member into Ragnar's opening battle fixture."""
    stats = sram + 30 * member
    C.memmove(stats + 1, sram + 0xb5, 30)
    C.c_uint8.from_address(sram + 0x16a).value = 0x80 + member
    C.c_uint8.from_address(sram + 0xb5).value = 0
    return stats


def prepare_caster(sram, caster, slot):
    """Use the original character record and just one learned battle spell."""
    stats = select_party_member(sram, caster)
    for offset, value in ((2, 500), (4, 200), (13, 999), (15, 200)):
        C.c_uint16.from_address(stats + offset).value = value
    C.c_uint8.from_address(stats + 8).value = 240
    C.memmove(stats + 28, (1 << slot).to_bytes(3, 'little'), 3)
    if (caster, slot) == (0, 16):
        # Thordain requires all four participants to have MP.
        for pos, ally in enumerate((1, 2, 3), 1):
            stats = sram + 30 * ally
            C.memmove(stats + 1, sram + 0xb5, 30)
            C.c_uint8.from_address(stats + 1).value = 128
            for offset, value in ((2, 500), (4, 200), (15, 200)):
                C.c_uint16.from_address(stats + offset).value = value
            C.c_uint8.from_address(sram + 0x16a + pos).value = 0x80 + ally
        C.c_uint8.from_address(sram + 0x165).value = 4


def player_input(t):
    if t in (10, 11):
        return 'DOWN'
    if t in (28, 29, 65, 66, 100, 101) or (t > 135 and t % 19 < 2):
        return 'A'
    return 'WAIT'


def check_sample(record, key, frame, symbols, rgb_at):
    data, w, h, pitch, fmt = frame
    assert (w, h) == (256, 240)
    depth = 4 if fmt == 1 else 2
    if record['effect'] in ('shake', 'flee', 'outcome', 'fusion'):
        # Match every pixel in the aligned display crop on every native frame.
        ref = record['frames'][key]
        x, y = ref['origin']
        crop = b''.join(data[i*pitch + x*depth:i*pitch + (x+ref['w'])*depth]
                        for i in range(y, y + ref['h']))
        assert hashlib.sha256(crop).hexdigest() == record['replay']['displayHashes'][key]
        scene = record['replay'].get('wholeScene')
        if scene:
            x, y, width, height = scene['box']
            area = b''.join(data[i*pitch+x*depth:i*pitch+(x+width)*depth] for i in range(y,y+height))
            assert hashlib.sha256(area).hexdigest() == scene['hashes'][key]
        field = record['replay'].get('enemyField')
        if field:
            x, y, width, height = field['box']
            crop = b''.join(data[i*pitch + x*depth:i*pitch + (x+width)*depth]
                            for i in range(y, y + height))
            assert hashlib.sha256(crop).hexdigest() == field['sha256']
        return
    colors = {16: (186, 186, 186), 18: (56, 56, 255), 20: (192, 0, 192),
              32: (255, 255, 255), 38: (255, 120, 120), 40: (219, 171, 0), 42: (74, 220, 74)}
    row = data[:depth] * w
    uniform = all(data[y*pitch:y*pitch + w*depth] == row for y in range(h))
    assert uniform == (key == 'overlay')
    if uniform:
        code = record['paletteCode']
        assert rgb_at(0, 0) == colors[code]
        pal = C.string_at(symbols['PALRAM'], 32)
        assert all(v == code for i, v in enumerate(pal) if i < 16 or i % 4)


# PRG payload offsets. The 195 selector bytes end where the bank bitset begins.
ENCOUNTER_MAP = 0x532d5
BANK_FLAGS = 0x53398
READ = C.CFUNCTYPE(C.c_uint8, C.c_uint)


@contextmanager
def native_encounter(selector, read_table, run, checkpoint):
    first, second = 0x6e45, 0x6e46
    old = {addr: read_table[addr] for addr in (first, second)}
    handlers = {addr: READ(ptr) for addr, ptr in old.items()}
    seen = False

    @READ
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
        yield
    finally:
        for addr, ptr in old.items():
            read_table[addr] = ptr


def verify_encounter_bounds(lib, rom, symbols, run, checkpoint):
    """Observe the native banked reader in three valid and two out-of-table trials."""
    payload = memoryview(rom)[16:]
    assert payload[0x51f11:0x51f14] == bytes.fromhex('bd d5 b2')
    assert payload[0x51f53:0x51f56] == bytes.fromhex('b9 98 b3')
    size = lib.retro_serialize_size()
    initial = C.create_string_buffer(size)
    assert lib.retro_serialize(initial, size)
    table = (C.c_void_p * 65536).from_address(symbols['ARead'])
    pages = (C.c_void_p * 32).from_address(symbols['Page'])
    prg = (C.c_void_p * 32).from_address(symbols['PRGptr'])[0]
    pc = C.c_uint16.from_address(symbols['X'] + 4)
    try:
        for selector, graphic, text in [(70, 20, 'Rogue'), (173, 173, 'item shop'),
                                        (194, 193, 'Bakor'), (204, 20, 'Alchemist'),
                                        (206, 173, 'Guardsman')]:
            assert lib.retro_unserialize(initial, size)
            offset = ENCOUNTER_MAP + selector
            addr = 0x8000 + offset % 0x4000
            original = table[addr]
            handler = READ(original)
            reads = []

            @READ
            def observe(address):
                value = handler(address)
                if pc.value == 0xff7b:
                    reads.append((pages[address >> 11] + address - prg, value))
                return value

            try:
                table[addr] = C.cast(observe, C.c_void_p).value
                with native_encounter(selector, table, run, checkpoint):
                    run(1, 'WAIT')
                    assert (offset, graphic) in reads and payload[offset] == graphic
                    assert C.c_uint8.from_address(symbols['RAM'] + 0x440).value == graphic
                    assert text in cast_message(rom, symbols), (selector, cast_message(rom, symbols))
            finally:
                table[addr] = original
    finally:
        assert lib.retro_unserialize(initial, size)
    print('Verified three in-range selectors and two out-of-range reads into the graphics-bank table.')


# SRAM offsets and widths in the US battle records for Ragnar and enemy slot 0.
BATTLE_STATS = {
    'ragnarDefense': (0x1213, 2),
    'enemyDefense': (0x1277, 2),
    'enemyAgility': (0x1274, 1),
    'enemyHP': (0x127e, 2),
    'enemyMP': (0x1280, 1),
    'enemyBounceFlags': (0x1279, 1),
    'enemyIronizeFlags': (0x127b, 1),
}


def verify_casts(lib, rom, symbols, run, checkpoint, get_frame, rgb_at):
    refs = json.loads(Path(__file__).with_name('dw4-remaining-motion-refs.json').read_text())
    refs.update(json.loads(Path(__file__).with_name('dw4-outcome-refs.json').read_text()))
    refs.update(json.loads(Path(__file__).with_name('dw4-reinforcement-refs.json').read_text()))
    refs.update(json.loads(Path(__file__).with_name('dw4-slime-formation-refs.json').read_text()))
    refs.update(json.loads(Path(__file__).with_name('dw4-split-and-breath-refs.json').read_text()))
    refs.update(json.loads(Path(__file__).with_name('dw4-double-and-breath-refs.json').read_text()))
    refs.update(json.loads(Path(__file__).with_name('dw4-staff-and-wave-refs.json').read_text()))
    refs.update(json.loads(Path(__file__).with_name('dw4-status-attack-refs.json').read_text()))
    refs.update(json.loads(Path(__file__).with_name('dw4-enemy-spell-outcome-refs.json').read_text()))
    refs.update(json.loads(Path(__file__).with_name('dw4-stat-and-healing-refs.json').read_text()))
    refs.update(json.loads(Path(__file__).with_name('dw4-insufficient-mp-refs.json').read_text()))
    trials = defaultdict(list)
    for record in refs.values():
        replay = record.get('replay')
        if replay:
            selector = replay['selector']
            assert 0 <= selector < BANK_FLAGS - ENCOUNTER_MAP, ('Out-of-table encounter', selector)
            assert rom[16 + ENCOUNTER_MAP + selector] == record.get('monsterId', 0)
            caster = record.get('caster', {}).get('id', -1)
            trial = (replay['selector'], caster, replay.get('slot', -1), replay.get('inputShift', 0),
                     replay.get('transformTarget', -1), replay.get('femaleHero', False), replay.get('hpSupportEnd', -1))
            trials[trial].append(record)
    assert sum(map(len, trials.values())) == 394

    size = lib.retro_serialize_size()
    initial = C.create_string_buffer(size)
    assert lib.retro_serialize(initial, size)
    sram = lib.retro_get_memory_data(0)
    read_table = (C.c_void_p * 65536).from_address(symbols['ARead'])
    for (selector, caster, slot, shift, target, female_hero, hp_support_end), records in sorted(trials.items()):
        assert lib.retro_unserialize(initial, size)
        if caster >= 0:
            prepare_caster(sram, caster, slot)
        hp_offset = 0xb6
        if target >= 0:
            hp_offset = select_party_member(sram, target) - sram + 2
            if female_hero:
                assert target == 0
                # Hero appearance option written by the original new-quest menu.
                C.c_uint8.from_address(sram + 0x15c).value = 1
        with native_encounter(selector, read_table, run, checkpoint):
            monster = C.c_uint8.from_address(symbols['RAM'] + 0x440).value
            assert all(record.get('monsterId', 0) == monster for record in records)
            samples, messages, enemy_records = defaultdict(list), defaultdict(list), {}
            enemy_groups = {}
            zero_hp_frames = set()
            battle_stats = defaultdict(list)
            for record in records:
                replay = record['replay']
                if 'battleStat' in replay:
                    stat = replay['battleStat']
                    changes = stat['changes']
                    last = stat.get('throughFrame', replay['messageFrame']) + 1
                    assert last <= record['sheet']['observedStableFrame'] + replay.get('stableCheckFrames', 0) + 1
                    assert changes[0][0] == record['sheet']['observedStart'] - 1
                    for (first, value), end in zip(changes, [t for t, _ in changes[1:]] + [last]):
                        assert first < end <= last
                        for tick in range(first, end):
                            battle_stats[tick].append((stat['field'], value))
                zero_hp_frames.update(record['replay'].get('zeroHPFrames', []))
                preceding = record['replay'].get('precedingFlash')
                if preceding:
                    flash = refs[preceding['id']]
                    assert flash['effect'] == 'overlay' and flash['monsterId'] == monster
                    assert flash['spellName'] == record['actionName']
                    tick = preceding['start']
                    samples[tick - 1].append((flash, 'normal'))
                    for step in flash['sheet']['timeline']:
                        for _ in range(step['durationFrames']):
                            samples[tick].append((flash, step['key']))
                            tick += 1
                    samples[tick].append((flash, 'normal'))
                start = record['sheet']['observedStart']
                end = record['sheet']['observedStableFrame']
                if record.get('continuation', {}).get('observedStart', 0) == 0:
                    samples[start - 1].append((record, record['replay'].get('beforeKey', 'normal')))
                for step in record['sheet']['timeline']:
                    for _ in range(step['durationFrames']):
                        samples[start].append((record, step['key']))
                        start += 1
                assert start == end
                final = record.get('finalFrame', 'normal')
                for t in range(end, end + record['replay'].get('stableCheckFrames', 0) + 1):
                    samples[t].append((record, final))
                if record['effect'] == 'shake':
                    damage = record['replay']['damage']
                    unit = 'Point' if damage == 1 else 'Points'
                    msg = f"{record['nativeActionMessage']} Ragnar gets {damage} Damage {unit}"
                elif record['effect'] in ('flee', 'outcome', 'fusion'):
                    msg = record['nativeActionMessage']
                else:
                    msg = record['nativeSpellMessage']
                messages[record['replay']['messageFrame']].append(msg)
                enemy_groups.update(record['replay'].get('enemyGroups', []))
                enemy_records.update(record['replay'].get('enemyRecords', []))
                for frame_no, extra in record['replay'].get('messages', []):
                    messages[frame_no].append(extra)

            for t in range(max(max(samples), max(messages), max(enemy_records, default=0), max(enemy_groups, default=0), max(zero_hp_frames, default=0)) + 1):
                if caster < 0 and t % 30 == 0 and (hp_support_end < 0 or t < hp_support_end):
                    for offset in (hp_offset, 0x1248):
                        C.c_uint16.from_address(sram + offset).value = 900
                button = player_input(t) if caster >= 0 else ('A' if (t+shift) % 19 < 2 else 'WAIT')
                run(1, button)
                for field, expected in battle_stats.get(t, ()):
                    offset, width = BATTLE_STATS[field]
                    observed = int.from_bytes(C.string_at(sram + offset, width), 'little')
                    assert observed == expected, (selector, t, field, expected, observed)
                if t in zero_hp_frames:
                    assert C.c_uint16.from_address(sram + hp_offset).value == 0, (selector, t, 'HP')
                if t in enemy_groups:
                    observed = C.string_at(symbols['RAM'] + 0x440, 4).hex()
                    assert observed == enemy_groups[t], (selector, t, observed)
                if t in enemy_records:
                    observed = C.c_uint8.from_address(symbols['RAM'] + 0x440).value
                    assert observed == enemy_records[t], (selector, t, observed)
                for record, key in samples.get(t, ()):
                    try:
                        check_sample(record, key, get_frame(), symbols, rgb_at)
                    except AssertionError as exc:
                        raise AssertionError((record['label'], t, key)) from exc
                for msg in messages.get(t, ()):
                    text = cast_message(rom, symbols)
                    assert (' ' + msg + ' ') in (' ' + text + ' '), (selector, t, msg, text)
    print('Verified 394 player and enemy replays, battle messages, native timings and display pixels.')
