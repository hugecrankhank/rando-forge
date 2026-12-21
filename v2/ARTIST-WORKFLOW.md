# Rando Forge — commissioned artwork

## Choose a workspace

Artist tools manages original 1x and 8x files, Dropbox, sheets and backups. Extraction / import reads clean ROM item graphics, standalone image files, raw tiles and emulator captures; ROM replacement and manual patching are separate optional collapsed tools. Sprite editor / export is the shared editing surface, destination preview, console conversion and saved variants. Opening artwork automatically opens the editor. Switching workspaces keeps the current loaded files, unsaved editor pixels and import mappings. Collapse any unused tool by clicking its heading; the one-line note stays visible. The last selected workspace is remembered locally.

## Work on a Hub game

In ROM Explorer, load your local ROM and choose **Read named artwork**. Pick an asset, then **Open in Bigger art** to edit at its original dimensions. Some games run an opening scene or inventory menu locally before the artwork appears. Download a single asset or export a category with both 1× and 8× versions. The [per-game artwork list](../README.md#snes-and-nes-game-support) describes the available categories.

Mega Man X (USA Rev 1.1), X2, X3, Mega Man 7, Chrono Trigger and Super Mario World have expanded, read-only native extraction profiles that check the exact supported cartridge revision before extracting. These entries do not execute the emulator. Boss portraits and body components are labeled separately from battle sprites. No ROM or extracted game artwork is provided by these profiles; use local files and export only artwork you have rights to distribute.

Use the game filter in Artist tools to work on that game's sheet. Under Game preview, you can save a local screenshot for any of the 43 titles. Auto preview uses the target game's screenshot. The Rando Cross batch command still produces the five crossover destinations.

## Import and preserve masters

Use the Artist sprite library & sheets section. Choose individual image files, an artwork folder, a ZIP archive, or a grid sprite sheet. PNG is recommended for pixel artwork and transparency. Other supported formats are WebP, GIF (first decoded frame for conversion), JPEG and BMP. Each original file is retained unchanged in local IndexedDB; grid-sheet imports are lossless PNG crops rather than copies of the entire source sheet.

Suggested paths: `sm/pickup/1x/hyper-beam.png` and `sm/pickup/8x/hyper-beam.png`. Standard and high-resolution masters are keyed by game, item ID, display type, and scale. Filename inference is a convenience: confirm the mapping before saving. Existing masters require explicit overwrite approval. Native-equivalent canvas sizes normally match; different dimensions require an explicit override. Limits: 64 native pixels per axis, 600 masters, 16 MiB per image, and 96 MiB per library. Backup ZIP restores the original bytes, names and mapping metadata. Browser storage is not a remote backup.

## Sprite sheets

The five-game catalog has 80 starter items, including the independent Hyper Beam row. Choose 8, 16, 24, 32 or 64 native-pixel cells. Export the 1x sheet, 8x sheet and layout JSON. Missing artwork stays transparent, and coordinates at 8x are eight times the native coordinates. Master images are centered without rescaling. Custom items are included in their source game's section. A sheet import may be sliced in row-major order with explicit cell dimensions, spacing and margins; '-' skips a cell.

## Conversion and ROM workflow

Open a standard master in the editor (preferred for console artwork). The 8x master can generate a native-sized nearest-neighbor draft, preserving the original. Five-game batch generation prefers 1x when both are available and preserves previously saved variants. Review and approve drafts before exporting sprite packs. Use the current edited sprite as artwork for the existing graphics-only native ROM replacement preview. NES/SNES palette and size constraints still apply. High-resolution masters are not native ROM graphics.

## Zelda pickups and enemies

In Extraction / import, load Zelda I USA Rev 1 or a supported ALttP ROM and choose a pickup under Native source sprite. Zelda I includes the single rupee (red phase), five rupees, regular and silver arrows, and four bombs. ALttP includes six rupee denominations, one or ten arrows, and one, three or ten bombs. The pixel editor and PNG downloads use the artwork from the selected ROM.

With Zelda I loaded, choose a red or blue Octorok in the Enemies group, then pick a direction and walk frame. Open that pose in the editor or download its 1× or 8× PNG. Enemy poses are available for extraction only.

## Hyper Beam

`sm / hyper-beam` is a dedicated custom item with separate standard and 8x master slots, not a vanilla Super Metroid pickup. The Rando Hub add-on identifies it using base item code `0xF710`; sprite-pack export records that identity. Rando Forge manages the artwork and does not install the custom PLM or grant logic itself. Rando Hub standalone Super Metroid generators install the commissioned Hyper Beam artwork during seed creation. Rando Cross runtime grant support is separate. A native clean-ROM replacement can replace an existing slot with its picture, but does not award the Hyper Beam.

## Tests

Run `node v2/test-artist.mjs` from the repository root. The 50-assertion suite checks filename mapping, resolution pairing, overwrite protection, sheet coordinates, image downsampling, ZIP integrity, exact metadata restoration and five-game Hyper Beam export. A simulated DOM/IndexedDB workflow also passed 15 assertions; real browser rendering, the commissioned files and gameplay remain to be tested.

## Multi-resolution artwork editor

Use Edit separate 1×–20× artwork variants in the native editor, or Edit full-resolution artwork on an artist master. This creates independent 1×, 2×, 4×, 8×, 10× and 20× canvases from the base image, omitting any scales that exceed the 1280-pixel side limit. An artist master retains its actual resolution and, where dimensions match, the corresponding 1× or 8× original is preserved too. The native tile editor and original artist library are unchanged. Each scale has its own history, painting, selection and clipboard tools; editing zoom is independent from artwork dimensions. Regenerate only the selected larger scale explicitly from the current 1×. Save resolution project uses a separate IndexedDB database keyed by source item, target game, display and base dimensions. Reopen saved projects from the list. Export one exact-size transparent PNG or a ZIP of all available scales with a manifest. Restore an exported resolution ZIP to recover all available canvases; individual PNGs can also be imported at their matching resolution. This ZIP is an artwork backup, not a native ROM patch or an artist master pack. Use Send 1× to console editor to explicitly convert the base artwork to native palettes and tiles. Larger art is not used as ROM tile data.

## Importing enlarged pixel artwork

Image import reads the actual image dimensions, not the filename. Oversized images automatically use Fit (nearest), with transparent-padding trimming enabled by default. Uncheck the trim option to preserve the original canvas framing. Use Trim transparent padding or Use full image to adjust the crop and reconvert. Native / center performs no scaling and refuses a crop larger than the selected destination, avoiding accidental center clipping. The source image and saved master originals are never changed by these conversions. SNES palette conversion still limits a native sprite to fifteen opaque colors plus transparency.

## Rotate artwork

Both editors support Rotate −45° (counterclockwise) and Rotate +45° (clockwise). Select a rectangle to rotate only that area; otherwise rotate the complete canvas. Rotation keeps the existing image dimensions and uses nearest-neighbor sampling. Fit rotated artwork is enabled by default, shrinking only when visible rotated bounds would exceed the canvas/selection. Disable Fit to keep scale, accepting possible edge clipping. Consecutive rotation clicks use the same starting artwork and an accumulated angle, so returning to 0° restores the original pixels exactly. Other edits, switching resolutions, selection changes, and undo/redo end that rotation sequence. Each rotation can be undone. Native NES multi-palette tiles may require nearest-color mapping to their existing tile palette; RGBA artwork rotations preserve sampled colors and alpha. Larger-resolution edits do not change the native 1× artwork.

## Game-scene preview

Pickup-scale preview can follow the destination game automatically, use one of the bundled original gameplay captures, or display a plain background. Eight pixel-resolution gameplay references cover the five games; screenshots retain their original HUD/actors. See preview-scenes/README.md for attribution. Item magnification 1× compares the native footprint. Click the scene or use position sliders and arrow keys to move the item; Hide item compares with the unmodified scene. Import one local screenshot per game to preview other rooms or your own seed; these are kept in a separate browser database. Higher-resolution screenshot inputs are scaled to a 256-pixel-wide viewport, so use a native-size emulator capture for the most faithful scale. Multi-resolution projects have a collapsible preview using the same scene controls and native-equivalent footprint. Only the preview canvases receive background pixels: artwork exports, library entries, tiles and ROM patches remain unchanged.

### NES Mario development profiles

1. Load a matching local NES Mario cartridge in ROM Explorer and choose **Read named artwork** for observed, repeatable poses and animations.
2. For additional items, use **Extraction / import → NES runtime discovery**, run your ROM until the actor or pickup is visible, pause, and scan. Choose its item name (or a custom character/action name), frame count and held input. Click **Capture named draft** on the correct card. A ZIP stores transparent native and 8× frames, timing and provenance.
3. Inspect the draft before approving it. Slot changes, clipping, or a pixel disagreement stop capture. Background-layer items require the existing raw tile / screenshot workflow. The presets do not imply automatic extraction or verified semantic labels.
