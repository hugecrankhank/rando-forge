# Rando Forge 2.1.23 — ASE compatibility development checkpoint

**2026-12-12 · development only.** Baseline: main commit `a17437dd61ab8f6a809973262472c25db731d467` (merged PR #33, head `5ca6ef62c59f201aaf676eafdd04a4baa702a83d`). No production release or version change. The original codec blob was `443fed21b2ccff562239d7b248480e09dc5f61d4`.

## Root cause and changes

The codec formerly read every frame/chunk into one mutable palette, then rendered every cel using that final palette. A linked indexed cel stores indices, not resolved RGB; it must use the palette of the frame in which it appears. The decoder now snapshots the inherited palette after each frame's chunks and prefers a modern palette chunk to redundant legacy chunks in that frame.

Other independently reproduced discrepancies fixed:

- Indexed transparency applies to non-background layers; background mask entries render opaque.
- Honor the layer-opacity header flag, cel opacity, ancestor visibility, and cel z-index. Retain effective per-layer alpha for normal image layers and source-over blend the composite.
- Resolve linked image storage independently of the destination cel's position, opacity and z-index.
- Decode legacy 6-bit palette values across their stated 0–63 range. Use legacy header speed if the frame duration is zero.
- Preserve partial alpha by selecting RGBA on export rather than truncating to a binary indexed mask; do not omit translucent-only layers.
- Keep all four animation directions and exact imported durations (including values equal to preset controls and the full WORD range). Imported custom timings show in the duration selector. Hidden overlapping layers do not overwrite the visible image when selecting console colors.
- Distinct per-frame visibility/layout and cel z-index cannot be represented faithfully by the native console-layer model; flatten where indicated and communicate it to the user.

All implementation was written against the [published ASE specification](https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md), not external application source. Existing PNG, tile, ROM, patch, cross-game, library and high-resolution artwork code is untouched. This does not add a general-purpose RGB editing mode to Forge: importing into the console editor still quantizes colors and uses binary transparency. Group hierarchy, group opacity, non-normal blends, tilemaps and finite tag repeat counts are outside current Forge support. Hidden/occluded colors may still be quantized based on available console palettes. File support is not claimed to be lossless for arbitrary Aseprite documents.

## Evidence and actual test coverage

| Test | Result | What was actually executed |
|---|---|---|
| Existing internal round trip | 13/13 assertions passed | Forge writer to Forge reader; pre-existing suite |
| Independent fixtures against merged PR #33 | 2/15 cases passed, 13 failed | Raw and zlib-compressed bytes authored by independent fixture builder; expected pixels specified explicitly; independent structural export checks |
| Same suite against corrected codec | 15/15 passed | 13 input fixtures and 2 independent export checks |
| Timeline integration | Passed | Simulated DOM and deterministic clock: all four directions, exact durations, project validation, import, ASE export, hidden layers, changed layer visibility, z-order |
| Official Aseprite 1.3.18.6 Linux trial | 15/15 files loaded with matching layer/tag name listings | Native executable, read-only CLI, including hidden layer hierarchy. Exit 0 for each; warning for legacy chunk 0x0011. **Not** Aseprite pixel, duration, or save verification; trial disables save. |
| LibreSprite 1.3 PNG/JSON output | 11/15 exact composited pixels; 15/15 exact frame durations; 13/15 tag sets | Native executable: rendered sheet and frame metadata compared with fixture oracles. RGB of fully transparent pixels normalized. |
| LibreSprite-written ASE to Forge | 7/7 exact pixels, durations, tags | Six files resaved by LibreSprite plus an independent three-frame GIF authored using Pillow, converted by LibreSprite. Compared against LibreSprite's own PNG/JSON of saved files; independent GIF ground truth also passed. |
| Existing Forge regression scripts | All applicable checks passed (see log) | Script suite, synthetic fixtures and simulated editor tests. Real ROM-dependent Metroid, Super Metroid and Zelda enemy/boss tests were not executed. |

LibreSprite differences (not counted as Forge passes for cross-app output): `cel-z-order`, `layer-hierarchy`, `legacy-palette-packets`, `legacy-six-bit` pixel mismatches; `frame-palettes` and `forge-indexed-layers` reverse-ping-pong tag interpreted as forward. These features are defined by the current file spec; an older application's different output is not used to override it. Native Aseprite trial also warns that 0x0011 is unsupported. Full paid Aseprite export/reimport and pixel/timing comparisons remain a release gate.

Official binaries were downloaded separately and executed from scratch, never included in Forge or fixtures. A real Chromium UI test could not run (system binary missing and Playwright download returned HTTP 403); the timeline and existing editor checks were run using simulated DOMs. REA Workbench was not found in accessible Library or Dropbox; the Dropbox REA Tool folder contained a terrain-study subfolder, not the app diagnostics build. No REA run is claimed. Direct native app testing substitutes for the accessible part of cross-app validation.

## Reproduce

From the repo root, Node 18+ with DecompressionStream (tested Node 24.24.0):

```sh
node v2/test-ase-file.mjs
node v2/test-ase-compat.mjs --fixtures /tmp/forge-fixtures
node v2/test-ase-timeline.mjs
for f in v2/test-*.mjs; do node "$f"; done
```

The compatibility generator writes 15 .aseprite files and their expected JSON beside them. Open them in a licensed Aseprite build; use frame stepping, layer visibility and tag playback against the expected JSON. For native app automation with independently installed binaries and Pillow:

```sh
python v2/test-ase-external.py --aseprite /path/to/aseprite --libresprite /path/to/libresprite --out /tmp/forge-ase-evidence
```

This script performs read-only native Aseprite listing and actual LibreSprite PNG/JSON/ASE output. See the three result files beside this README for observed baseline, regression and external outcomes.

### Release gate

Use full licensed Aseprite to export and reopen files both ways, comparing pixel RGBA, frame timings, layer visibility and all directions, then conduct a browser smoke test with the real Forge UI. If REA Workbench becomes accessible, capture diagnostics/versions and native test evidence. Keep the main branch and production site unchanged until separately approved; update cache keys only in a release change.
