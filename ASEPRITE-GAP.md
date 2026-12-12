# Rando Forge and Aseprite: what's covered, what's new, what's next

Aseprite is used here as a reference only: a checklist of what a sprite artist expects from an editor. The reference is Aseprite's own published list of commands and tools (`data/gui.xml`) and its published file format description (`docs/ase-file-specs.md`). No Aseprite code is used; Rando Forge's code is its own.

Rando Forge does a lot that Aseprite doesn't. None of it is removed or changed by this work.

## Only in Rando Forge (kept as is)

- Converting sprites between NES and SNES, with each console's colours and tile palettes.
- Reading item sprites, enemies and bosses straight from a player's own ROM, and writing edited sprites back as a ROM, BPS or IPS patch.
- Bosses and mini-bosses captured by playing the ROM out of sight (Super Metroid, Metroid, Zelda I and II).
- Tile palettes (one palette per 8×8 tile, as NES and SNES games draw them).
- Each game's own colour sets, and remembered ROMs.
- In-game previews: how a sprite looks in the game's own scene before it's pushed.
- Hyper Beam colour cycle and two-picture flash, written into the ROM.
- Multi-resolution artwork (1× to 20×) and the artist library, with Dropbox.
- YY-CHR exports, Rando Hub artwork files and the Rando Hub tracker art workflow.

## Already in Rando Forge before this work

Pencil, eraser, fill, colour pick, rectangle select, move, line, box, mirror drawing, darken and lighten shading ink with a ramp, undo and redo, flip and rotate (including free rotation), cut, copy, paste and delete, the system clipboard, palette editing, zoom and a pixel grid, animation frames with onion skin, play and frame duration, PNG strips in and out, and an animated GIF from the colour cycle panel.

## Added in the first round (version 2.1.23)

| Aseprite has | Rando Forge now has |
|---|---|
| Ellipse, filled rectangle and filled ellipse tools | **Ellipse**, **Fill box** and **Fill oval** tools, dragged from corner to corner with a live preview |
| Brush size | **Brush** 1–8 px for the pencil, eraser and shapes; `[` and `]` change it |
| Pixel-perfect pencil | **Pixel perfect** (on by default): L-shaped corners lose their middle pixel, so curves stay one pixel wide |
| Fast strokes without gaps | Strokes fill in every pixel between two pointer positions |
| Dithering ink | **Dither**: the pencil and shapes draw a checkerboard |
| Vertical, horizontal and both-way symmetry | **Mirror** now cycles off → left↔right → top↕bottom → both ways, with guide lines |
| Replace Color | **Replace** tool: every pixel of the tapped colour (same tile palette) becomes the drawing colour |
| Outline effect | **Outline** button: an outline in the drawing colour around what's drawn, or inside the selection |
| Tool keys | B pencil, E eraser, G fill, I pick, M select, V move, L line, U box, Shift+U filled box, O ellipse, Shift+O filled ellipse, R replace |
| Frame menu: remove, move, reverse | **Delete frame**, **◀ Move / Move ▶** and **Reverse order** (each frame keeps its own undo history) |
| Tag directions: forward, reverse, ping-pong | **Play**: Loop, Ping-pong or Reverse, for playback and saved files |
| Export Sprite Sheet with JSON data | **Save sheet + JSON**: the strip PNG plus a JSON in Aseprite's "array" layout, with frame tags |
| .aseprite files | **Save .aseprite** (frames, durations and play direction, indexed) and **Open Aseprite file** (every visible layer flattened, colours fitted to the destination game) |

## Added in the second round (same version)

| Aseprite has | Rando Forge now has |
|---|---|
| Layers: new, duplicate, delete, reorder, show/hide, rename, merge down, flatten | **Layers** panel with all of these, up to 8 layers. Every tool draws on the chosen layer. Exports, the ROM, previews and frames always use every visible layer together, so nothing downstream had to change. Undo covers layer changes. |
| Layers in .aseprite files | **Save .aseprite** keeps the layers (names and hidden ones). **Open Aseprite file** brings image layers back as layers, matched to one set of console palettes. |
| Frame duration per frame | **This frame lasts**: each frame can have its own time. Playback, the sheet JSON and .aseprite use it. |
| Several tags with directions | **Tags**: up to 16 named frame ranges, each forward, reverse or ping-pong. Pick one next to Play to play just it. They're saved in the project, the sheet JSON and .aseprite, and read back from .aseprite. |
| Magic wand, lasso, elliptical marquee, select by colour, invert | **Wand** (touching pixels of one colour, or every pixel of it with **By colour**), **Lasso**, **Oval sel.** and **Invert**. Shaped selections work with Copy, Cut, Delete, Move, Outline and Gradient. |
| Canvas size, sprite size | **Resize canvas** (8 to 32 per side, in the console's 8-pixel tiles, with an anchor) and **Scale 200% / 50%**, applied to every frame and layer. |
| Hue/saturation/lightness | **Adjust colours** (one tile palette or all), matched to the console's own colours. |
| Palette load and save | **Save palette** as .gpl, .act or JASC .pal, and **Load palette** (.gpl, .act, .pal, .hex), matched to the console's colours. |
| Contour, spray, gradient | **Contour** (freehand shape, filled), **Spray** (width from Brush) and **Gradient** (dithered, from the colour where you press to the drawing colour, over the selection). |
| Onion skin over several frames, tiled mode | **Onion skin**: previous, previous and next, or 2 or 3 either side. **Tiled preview** shows the sprite 3 × 3. |
| Tool keys | Also W wand, Q lasso, Shift+M oval select, D contour, Shift+S spray, Shift+G gradient |

## Left out on purpose

- **Layer opacity and blend modes, and RGB colour mode**: NES and SNES sprites have no partial transparency and only the console's palettes. They'd show something the game can't.
- **Slices and tilemap layers**: built for UI art and level tiles, not item, enemy and boss sprites. Tile palettes already cover what these consoles do per tile.
- **Curve and polygon tools**: Line, Contour and the shapes cover these on 8–32 pixel sprites.
- **Text tool, scripting and the extension store**: big features with little use for console sprites.
- **Linked cels**: a layer's copy of a frame is its own picture here; Duplicate frame still copies everything.

## How REA Workbench fits

REA Workbench 1.4 (Dropbox, REA Tool folder) inspects cartridges, traces NES routines and compares Windows emulator and app builds. Its App diagnostics reads an app's architecture, exports and dependencies, not the features it offers, so it can't produce this list on its own. With Aseprite's Windows build it can compare builds over time. The feature list above comes from Aseprite's published command list.

## Compatibility validation (development follow-up; not released)

The independent compatibility checkpoint is documented in [tests/ase-compat](tests/ase-compat/README.md). It includes specification fixtures, native read-only Aseprite trial results, LibreSprite pixel/metadata comparisons, timeline regressions and current release gates. Full licensed Aseprite export verification is still outstanding.
