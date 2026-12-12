# Rando Forge — development validation: SNES artwork expansion

Base: PR #32, commit 807fd6e14e5bc3eac800fd5b7078d2cbf6f1af3f. This is a development-only change, not a production deployment.

| Game | Before | After | Native reference matches |
|---|---:|---:|---:|
| Mega Man X2 | 1 | 16 | 16 |
| Chrono Trigger | 7 | 103 | 11 |
| Super Mario World | 5 | 12 | 7 |
| Total | 13 | 131 | 34 |

All 131 entries were read twice from actual matching local cartridges, checked for stable IDs, dimensions, nonblank pixels, alpha, determinism, independent returned buffers, and unchanged input. Hashes reject wrong revisions, altered files, and mismatched game IDs; optional 512-byte copier headers are handled by identification. The new paths do not invoke an emulator. The JSON reference file contains hashes and dimensions only: actual local Snes9x object-layer selections, framebuffer interior crops, and (for ten CT icons) VRAM plus PPU palette samples. No original game imagery, ROM, or emulator state is committed.

Independent native samples exposed a CT graphics-layout mismatch (class 0 uses eight tile columns), corrected and checked against Crono's reference pose. CT enemies and bosses are curated assembly records, not every animation or all components of multipart battles. The X2 boss portraits are 32×32 stage-select interiors, not battle sprites. SMW Wendy is one observed pipe pose. CT equipment glyphs are verified against native VRAM and CGRAM, not on-screen icon regions.

## Reproduction

Run `node v2/test-snes-art-expansion.mjs` for synthetic compression, pointer, revision rejection, original route and page wiring tests. For real verification, run `node v2/test-snes-art-expansion.mjs --rom-dir /path/to/local/cartridges` with mmx2.smc, ct.sfc and smw.sfc. Optional z1.nes, z2.nes, m1.nes, alttp-jp.sfc and sm.sfc exercise the original native read and in-memory patch preview round trip. The original five matched cartridges yielded 34, 18, 10, 65 and 21 named slots respectively, all nonblank; source files remained unchanged. Do not supply ROM images as fixtures or publish captured game assets.

23 Node test scripts completed with exit status 0 including real original Metroid boss/enemy, Zelda I/II enemy and Super Metroid boss tests, artist and editor tests, and 3,585 five-game cross regression assertions. This does not establish full gameplay or complete visual coverage of the new games.

## Format references and distribution

The readers are original Rando Forge code based on byte-format facts and observations of user-provided cartridges. References: [SMW compression](https://smw-editor.github.io/docs/smw-rom/compression-methods/); [Chrono Trigger tables](https://frameadvance.net/claims/chrono-trigger-tables/); [Capcom SNES graphics format notes](https://wiki.superfamicom.org/mega-man-x3) (X2 table and streams checked directly). Aseprite is solely an interoperability/file-format reference ([published ASE file specification](https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md)); no Aseprite code, binary or UI is included in these additions. The ASE compatibility branch is separate.

Snes9x served as a local comparison reference. The existing repository already bundles Snes9x WASM; the [upstream Snes9x license](https://github.com/snes9xgit/snes9x/blob/master/LICENSE) restricts commercial use. It was left unchanged here to preserve existing workflows. Replace that dependency with an appropriately licensed or original core, or obtain permission, before a commercial distribution. Review existing game preview artwork, fonts, and other dependencies separately. Extraction does not convey rights to redistribute copyrighted game artwork. This is a technical assessment, not legal clearance.

