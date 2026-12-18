# Final Fantasy NES — original native battle artwork reader

Development only. The USA revision must match the existing Forge SHA-256 gate. The browser's new table-driven reader needs only the user's local cartridge. It does not need an emulator, ship game art or copy another extractor. The existing Imp entry remains unchanged; 118 new standard enemy entries and five special boss entries are registered. The 148-entry FF1 integrated catalog also retains the prior character, vehicle and other art.

## Native format observations

All offsets here refer to the unheadered cartridge payload. The observed 128 formation records begin at 0x2c400, 16 bytes per record; each indicates a pattern bank, record type, picture selectors, enemy IDs, two palettes, per-slot palette selection and A/B enemy quantities. The 119 standard enemy IDs have consistent graphics-bank, picture and palette assignments across all formations. Each regular 0x800-byte graphics bank has two 32x32 and two 48x48 pictures, using NES 2bpp tiles; the observed first tile indices are 0x12, 0x32, 0x22 and 0x56 in selector order. The palette table starts at 0x30f20. Enemy names are decoded from the original pointer/string tables, rather than shipping a separately copied game text list.

The special fiend and Chaos tile maps and attribute bytes were matched directly to the live nametable and to ROM ranges starting at 0x2d2e0. The fiend maps are 8x8 tiles with 16 attribute bytes, and Chaos uses a 14x12 map followed by 16 attribute bytes. Attributes select the two original formation palettes by NES screen-space 2x2 tile quadrant. Duplicate versions of Lich, Kary, Kraken and Tiamat have identical normalized pixels, so each pair is presented once. All 128 IDs are nevertheless independently tested. This table reader intentionally rejects unsupported record types, invalid pointers, tiles, palettes, conflicting assignments and incomplete data.

Format context: [Final Fantasy ROM map](https://datacrystal.tcrf.net/wiki/Final_Fantasy/ROM_map), [battle formations](https://tasvideos.org/GameResources/NES/FinalFantasy1), [pattern tables and formation palette choice](https://ffhacksterex.digitaldreamers.org/editors.html), [formation record offset](https://tasvideos.org/Forum/Topics/7168?CurrentPage=1&Highlight=175492), and [name pointer table locations](https://ragegames.neocities.org/hackersdatabase). The loader is original JavaScript, derived from byte observations and the pinned cartridge's actual runtime rendering; no external extractor implementation is included.

## Verification

Normal controller-only encounters confirmed Imp, Wolf, Madpony and GrIMP. To cover the entire roster without claiming a full playthrough, the local reference driver starts from normal controller input on the matching ROM, then selects a formation by setting the native game's documented-by-observation RAM input at the point the original loader reads it. This is a test-only intervention in emulator RAM, not a ROM patch or shipped feature. The ROM performs the actual battle drawing itself. The reference checker reads the active name and attribute tables, reconstructs the game-visible region from the actual PPU pattern data and checks every RGB pixel against the emulator framebuffer before converting to Forge's normalized NES palette with transparent zero. Source tile banks and used palette ranges were also matched to the cartridge. The reference JSON stores only dimensions, hashes, formation numbers, coordinates and format metadata; it includes no sprite pixels, ROM bytes, screenshots or save states.

99 controlled formations reproduced all 128 original enemy IDs. All 128 direct extraction digests matched their native references, representing 124 distinct images (four duplicate fiend pairs). A later independent live replay re-executed the original cartridge and matched the same 128 reference hashes. This is emulator-based graphics verification, not physical-hardware timing, gameplay or commercial licensing certification.

Run:

- `node v2/test-ff1-battle-art.mjs`: metadata, wiring and rejection of malformed payloads.
- `node v2/test-ff1-battle-art.mjs --rom-dir /path/to/roms`: all 128 source art checks, bounds/format rejection, integrated catalog IDs, render isolation and unchanged input.
- `node v2/test-ff1-battle-art.mjs --rom-dir /path/to/roms --live`: full reproducible native battle-renderer reference test. The local cartridge must be named ff1.nes. No save state files required or created.
- `node v2/test-explorer-ui.mjs --rom-dir /path/to/roms`: simulated DOM tests covering preview, 1x/8x exports, ZIP and Bigger Art handoff. Tests use canvas doubles rather than a physical browser.

No Aseprite code and no new third-party emulator code is distributed. Existing emulator and artwork licensing remain separate considerations before commercial distribution.
