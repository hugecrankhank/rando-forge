# ALTTP graphics workbench (2.1.49 candidate)

All processing happens locally with a user-supplied cartridge. There are no ROM images, decoded cartridge images, save files, or copyrighted graphics bundled in this feature.

## Capture enemy, boss, or scenery artwork

1. Open **Extraction / Import**. Load a clean ALTTP source cartridge (Japan or USA) and click **Explore ALTTP enemies, bosses & scenery**, or load a compatible local SNES ROM in that panel.
2. Run the emulator. Use keyboard or the on-screen pad. Optionally supply a matching local SRAM file to resume your own progress. Pause and capture a scene when the desired actor or landscape appears.
3. Select **OBJ sprites (transparent)** to isolate hardware sprite parts. Check only the relevant OAM parts. Bosses that use backgrounds may also require raw BG maps or the composite screenshot.
4. Drag a region or enter its native pixel coordinates. Choose a category and name. Export a PNG, open the exact region in **Bigger art**, or add successive manually captured animation frames to a named collection and export its ZIP. Frame names are user labels, not automatic recognition. A capture is not a complete automated enemy/boss roster.
5. To export a scene, choose **Export scene + available background planes ZIP**. The package includes the exact framebuffer PNG, raw transparent OBJ plane, active Mode 0/1 background tilemaps and their word/address metadata, VRAM and the current BGR555 CGRAM palette. The raw planes are *not* camera-aligned nor composited with hardware priority, clipping, blending, windows or effects. Mode 7 and other modes are not supported for raw BG decoding. The framebuffer remains available for them.

## Redraw a tree, wall, rock, or other object

- Choose a raw BG map and select the tile-aligned area containing the desired object. Use **Find source sheet tiles for selection** to compare its live tile indices to the clean ROM's source sheets. Exact matches are candidates, not proof of the original loader's source; repeated or generated tiles may be ambiguous or unmatched.
- Click a candidate to jump to its ROM sheet and (where possible) its live palette. Note the sheet ID and tile column/row. The full sheet has 16 tiles per row. Open the sheet in Bigger art and draw your own replacement using the same footprint and existing colors.
- Export the edited **1× PNG** and return to the same sheet/palette in the workbench. Import the PNG. The original source remains unchanged. An index guide is an editing aid, not the native in-game color palette.
- Stage multiple sheets if needed. Review and approve the staged graphics patch, then export the BPS for the exact source ROM. Changes are limited to the sheet data and checksum; the compressed replacement must fit its original storage allocation and must re-decode byte-for-byte. Ambiguous new colors, fractional alpha, changed dimensions and unverified encodings are rejected.
- Shared tiles can affect many scenes or game actors. This changes graphics, not collision or object behavior. Preview in game before using a patch. Scene PNGs are suitable for artwork and mockups, not direct ROM patching.

## Coverage and validation

- 108 indexed ROM graphics banks on the available Japanese 1.0 cartridge: 103 3bpp, 3 confirmed 2bpp, 2 encoding-uncertain binary/export-only banks. The native identification code supports the pinned clean Japanese and USA revisions, but the USA table and live appearance are still to be independently verified.
- Synthetic unit tests cover snapshot format, palettes, OAM flipping / wrap and subset isolation, BG map decoding, cropping, exact tile lookup, sheet import, compression capacity rejection, and ROM-preserving patch generation. Synthetic UI wiring tests exercise the source-to-editor and export actions.
- With a local clean Japanese cartridge, the bundled Snes9x core boots and provides valid Mode 1 PPU snapshot data; all 108 sheet pointers are validated. No decoded artwork is written by these tests.
- Browser smoke is provided but requires an installed Chromium binary. It has not run successfully in the current runner (missing Chromium executable). Full in-game verification of each enemy/boss / environment, independent REA/Hankulator replay and USA regression remain release gates.

Run from repo root:

```sh
node v2/test-alttp-art.mjs
node v2/test-alttp-art-ui.mjs
node v2/test-native.mjs
node v2/test-scene-preview.mjs
ALTTP_ROM=/path/to/local.sfc node v2/test-alttp-art.mjs
ALTTP_ROM=/path/to/local.sfc CHROMIUM_PATH=/path/to/chromium node v2/test-alttp-art-browser.mjs
```
