# ALTTP graphics workbench (2.1.50 development candidate)

All processing happens locally with a user-supplied cartridge. There are no ROM images, decoded cartridge images, save files, or copyrighted graphics bundled in this feature.

## Capture enemy, boss, or scenery artwork

1. Open **Extraction / Import**. Load a supported clean ALTTP source cartridge (Japan or USA) and click **Explore ALTTP enemies, bosses & scenery**, or load a compatible local SNES ROM in that panel.
2. Run the emulator. Use keyboard or the on-screen pad. Optionally supply a matching local SRAM file to resume your own progress. Pause and capture a scene when the desired actor or landscape appears.
3. Select **OBJ sprites (transparent)**. Forge automatically groups the visible opaque bounds of hardware sprite parts. Select a candidate to isolate and crop it. Adjust the grouping gap, split different palettes, or check/uncheck individual parts to refine the selection. Nearby actors, shadows or effects can merge.
4. Choose a category and name. Export the selected PNG or open it in Bigger art. **Capture selected group animation** steps the temporary emulator at a chosen interval and follows candidates with sufficiently similar OAM slots, location and scale. Tracking stops when identity becomes ambiguous or the candidate disappears. Consecutive identical samples are combined and their sampling durations are accumulated. These are sampled timings, not a verified game animation timeline.
5. **Capture all visible groups as candidates** saves each current group in the collection as an unreviewed asset, not as a confirmed enemy. Inspect, rename/categorize, remove, export or edit the captured frames in the collection panel. Export the collection as individual transparent PNGs plus bottom-center-aligned animation sheets and a manifest with coordinates and sampled frame durations.
6. Bosses using background-layer graphics may require raw BG maps or the composite screenshot. The automatic groups are not an automatic game-specific actor classifier; the complete named enemy/boss roster and animation coverage remain open.

## Export and edit scenes

**Export scene + available background planes ZIP** includes the exact composite framebuffer PNG, raw transparent OBJ plane, active Mode 0/1 background tilemaps and their word/address metadata, VRAM and the current BGR555 CGRAM palette. Raw planes are *not* camera-aligned and do not simulate hardware priority, clipping, blending, windows or effects. Mode 7 and other modes are not supported for raw BG decoding. The framebuffer remains available for them.

### Redraw a tree, wall, rock, or other background object

- Select a raw BG map and select an 8-pixel-aligned region up to 320 × 320. For a tree, this can include several adjacent tiles.
- Click **Prepare selection & open editor**. Forge compares live native tile indices to both original ROM graphics pointer tables, resolves unambiguous compatible source tiles and remembers their flips and live palette indices. The count of mapped tiles appears in the region note. Unmapped pixels must remain unchanged.
- Draw your own replacement in Bigger art. Keep the original 1× dimensions and native colors, export the PNG, and return to the workbench. Import the PNG into **Edited region PNG** without recapturing or changing cartridges.
- Forge stages the changed source tiles atomically. Conflicting edits to repeated source tiles, ambiguous source matches or palette indices, semitransparent pixels, changed dimensions and conflicting already-staged edits are rejected. Existing staged changes remain intact on failure.
- Review and approve the staged graphics patch, then export the BPS for the exact source ROM (including a copier header when present). Graphics compression must fit the original storage allocation, and modified streams are decompressed again and checked. The ROM's source bytes are unchanged.
- Shared tiles may affect numerous other objects or locations. This changes graphics, not collision, palettes, game behavior, or tilemap layouts. Preview the result in game before using the patch. A composite screenshot is artwork only, not writable ROM input.

### Manual sheet workflow

- **Find source sheet tiles for selection** lists exact native-index candidates for live OBJ and BG tiles. Exact matches are candidates, not proof of the original loader's source; repeated or generated tiles can be ambiguous or unmatched.
- Click a candidate to jump to its ROM sheet and, where possible, its native palette. The full sheet has 16 tiles per row. Open it in Bigger art and draw a replacement using the same footprint and colors.
- Export the edited 1× sheet PNG and import it under the same sheet/palette. The index guide is not the native game palette.
- The browser covers 108 OBJ table entries and 115 BG table entries. BG $71/$72 share physical storage with OBJ $6a/$6b and are listed as aliases; there are 221 distinct banks. 219 have confirmed 2bpp or 3bpp encodings. OBJ $67/$68 are 2048-byte banks of uncertain encoding; binary/preview export is available but patching is disabled.

## Validation

- Both supplied clean revisions were tested locally: headerless Japanese 1.0 and the USA cartridge with a 512-byte copier header. All 223 logical pointers and 221 distinct physical bank spans were validated, including the two aliases.
- Normal controller inputs booted both revisions, registered a temporary local file, advanced the opening dialogue, reached interactive gameplay, and moved the player. Valid Mode 1 graphics snapshots and visible OAM candidate groups were detected.
- A locally generated one-pixel test change in a uniquely matched background tile was staged and applied **in memory**, then each patched cartridge was booted and replayed. The raw live BG region exactly matched the staged edit. The source file hashes remained unchanged; no ROMs, decoded artwork or snapshots were written by the test.
- Synthetic regression tests cover OAM parts, flips/wrap, grouping and cautious tracking, animation sheet alignment, BG maps and crop, source aliases, direct region import, palette restrictions, duplicate-tile conflicts, compressed-size rejection, editor/export wiring and the BPS approval gate.
- Actual Chromium integration smoke remains blocked in the current runner because the installed launcher has no usable browser binary. Full named enemy/boss and animation coverage, actual multi-room enemy encounters and independent REA/Hankulator verification remain release gates. Scene export is not a full world map editor.

Run from repo root:

```sh
node v2/test-alttp-art.mjs
node v2/test-alttp-art-ui.mjs
node v2/test-native.mjs
node v2/test-native-editor.mjs
node v2/test-scene-preview.mjs
ALTTP_ROM=/path/to/local.sfc node v2/test-alttp-art.mjs
ALTTP_ROM=/path/to/local.sfc node v2/test-alttp-art-live.mjs
ALTTP_ROM=/path/to/local.sfc CHROMIUM_PATH=/path/to/chromium node v2/test-alttp-art-browser.mjs
```
