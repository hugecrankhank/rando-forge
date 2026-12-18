# Rando Forge — development validation: SNES artwork expansion

Base: PR #32, commit 807fd6e14e5bc3eac800fd5b7078d2cbf6f1af3f. This is a development-only change, not a production deployment.

| Game | Before | After | Native reference matches |
|---|---:|---:|---:|
| Mega Man X | 2 | 16 | 16 |
| Mega Man X2 | 1 | 16 | 16 |
| Mega Man X3 | 2 | 26 | 26 |
| Mega Man 7 | 2 | 28 | 28 |
| Chrono Trigger | 7 | 103 | 11 |
| Super Mario World | 5 | 12 | 7 |
| Total | 19 | 201 | 104 |

All 201 entries were read twice from actual matching local cartridges, checked for stable IDs, dimensions, nonblank pixels, alpha, determinism, independent returned buffers, and unchanged input. Hashes reject wrong revisions, altered files, and mismatched game IDs; optional 512-byte copier headers are handled by identification. The new paths do not invoke an emulator. Mega Man X USA Rev 1.0 was explicitly rejected; the supported Rev 1.1 file matched. The JSON reference file contains hashes and dimensions only: actual local Snes9x object-layer selections, framebuffer interior crops, and VRAM plus PPU palette samples (ten CT and four MM7 menu icons). The MM7 menu icons use palette values before screen color math. For overlapping character poses, the selected native object entries were isolated before comparison. No original game imagery, ROM, or emulator state is committed.

Independent native samples exposed a CT graphics-layout mismatch (class 0 uses eight tile columns), corrected and checked against Crono's reference pose. CT enemies and bosses are curated assembly records, not every animation or all components of multipart battles. The X2 boss portraits are 32×32 stage-select interiors, not battle sprites. SMW Wendy is one observed pipe pose. The second pass adds all 24 stage-select portrait interiors for Mega Man X, X3 and 7; X1 Boomer Kuwanger and all eight X3 stage-intro body poses (not battle poses). The other seven X1 stage-intro body poses did not have a fully verified source tile mapping and are deliberately excluded. Four MM7 enemies, one Freeze Man stage miniboss with attack effect, four item-menu icons and one timed bomb object are included. Generic stage-specific names are used where a precise enemy identity was not established. X1 pickup sprites, MM7 Robot Master battle poses, remaining enemy rosters and animations remain unverified. CT equipment glyphs are verified against native VRAM and CGRAM, not on-screen icon regions.

## Reproduction

Run `node v2/test-snes-art-expansion.mjs` for synthetic compression, pointer, revision rejection, original route and page wiring tests. For real verification, run `node v2/test-snes-art-expansion.mjs --rom-dir /path/to/local/cartridges` with mmx.smc (USA Rev 1.1), mmx2.smc, mmx3.smc, mm7.smc, ct.sfc and smw.sfc. Optional mmx10.smc checks rejection of the alternate revision. Optional z1.nes, z2.nes, m1.nes, alttp-jp.sfc and sm.sfc exercise the original native read and in-memory patch preview round trip. The original five matched cartridges yielded 34, 18, 10, 65 and 21 named slots respectively, all nonblank; source files remained unchanged. Do not supply ROM images as fixtures or publish captured game assets.

23 Node test scripts completed with exit status 0 including real original Metroid boss/enemy, Zelda I/II enemy and Super Metroid boss tests, artist and editor tests, and 3,585 five-game cross regression assertions. Run `node v2/test-explorer-ui.mjs --rom-dir /path/to/local/cartridges` for the simulated DOM with real cartridges: six named-art routes, group counts, reference-matched 1×/8× canvas content, category ZIP entry count, and Bigger art handoff. Test doubles model PNG/canvas calls; actual browser launch was blocked by the missing Chromium executable in the executor, so standalone browser encoding and visual interaction are not claimed.

The expanded boss sizes revealed that a valid big-art backup with five available resolutions was wrongly rejected by the six-scale restore check. A new 97×59 synthetic fixture fails before the fix and passes after it; the existing six-scale fixture remains intact. The restore gate now checks the exact dimension-permitted scales, rejects unexpected/duplicate entries and retains the original 1280-pixel limit.

This does not establish full gameplay or complete visual coverage of the new games.

## Format references and distribution

The readers are original Rando Forge code based on byte-format facts and observations of user-provided cartridges. References: [Mega Man X mask/run format](https://github-wiki-see.page/m/Selicre/piped/wiki/Megaman-X) (format facts only); [X3 directory and format](https://wiki.superfamicom.org/mega-man-x3); MM7 source directory at 0xE993 was found by inspecting the cartridge; 184 five-byte HiROM records decoded with the existing LZ format, and selected artwork tiles matched native VRAM. [SMW compression](https://smw-editor.github.io/docs/smw-rom/compression-methods/); [Chrono Trigger tables](https://frameadvance.net/claims/chrono-trigger-tables/); [Capcom SNES graphics format notes](https://wiki.superfamicom.org/mega-man-x3) (X2 table and streams checked directly). Aseprite is solely an interoperability/file-format reference ([published ASE file specification](https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md)); no Aseprite code, binary or UI is included in these additions. The ASE compatibility branch is separate.

Snes9x served as a local comparison reference. The existing repository already bundles Snes9x WASM; the [upstream Snes9x license](https://github.com/snes9xgit/snes9x/blob/master/LICENSE) restricts commercial use. It was left unchanged here to preserve existing workflows. Replace that dependency with an appropriately licensed or original core, or obtain permission, before a commercial distribution. Review existing game preview artwork, fonts, and other dependencies separately. Extraction does not convey rights to redistribute copyrighted game artwork. This is a technical assessment, not legal clearance.


## Dracula X and Terranigma expansion (reconstructed and extended)

The matching USA Dracula X and Europe Terranigma cartridge revisions were tested directly with original bounded readers and a local independent Snes9x graphics reference. The new direct entries do not invoke Snes9x. Dracula X has 17 distinct character layouts covering stationary, jumping, whip and five stair-climbing poses, plus the existing runtime Candle (18 integrated entries). The compressed tile origins for the observed small heart and skeleton still have not been verified, so these are not registered automatically. Terranigma provides 20 direct character/NPC poses, including Ark's directional movement, Elle's walking/departure and three town residents. The old two initial scene entries retain their labels; the direct images isolate actors without the shadow. Some earlier unsynced captures were replaced by new observations rather than recovered byte-for-byte.

Terranigma's original LZ reader validates the declared output length, input range, overlap distance and terminator. The decoded 8192-byte graphics banks were checked against real VRAM tiles; palette slices contain all used indices matched to original palette words. Published format references: [graphics bank locations](https://www.terranigma.be/index.php/Graphics) and [ROM map](https://datacrystal.tcrf.net/wiki/Terranigma/ROM_map). This extends the previous six SNES profiles to eight: 238 direct tested entries, 141 native reference hashes, plus the legacy Candle checked through integration. Add cvdx.smc and terra.smc to the real-cartridge test directory. No new emulator code or ROM bytes are committed. The prior Snes9x commercial licensing caveat remains.
