# Rando Forge · Rando Hub

A browser tool for moving item sprites between NES and SNES games, part of [Rando Hub](https://hugecrankhank.github.io/Rando-hub/) by Hank.

- **Quick convert** (the original SNES → NES Sprite Bench): SNES → NES with the best 3 NES colours, NES → SNES 4bpp/2bpp with an editable 15-bit palette, and a YY-CHR style tile sheet for `.nes` / `.chr` files with paste, undo/redo and an Aseprite round trip
- **Artist tools**: keep commissioned 1× and 8× originals, sprite sheets, ZIP backups and Dropbox folders
- **Extraction / import**: pull item and enemy sprites from your own ROM, raw tiles or emulator captures
- **ROM Explorer**: inspect local ROMs or raw VRAM/tile dumps, browse banked graphics, build sprites up to 128×128 with per-tile palettes and flips, and export transparent PNGs, sprite sheets, GIFs or ZIPs. Zelda II tracker naming presets are included; whole-ROM candidate discovery scans all declared file regions at the selected tile alignment, with an optional NES raw byte-by-byte scan up to 1 MiB. Candidates are ranked and paged, not named or verified assets. Save user-defined raw tile layouts to a revision-bound JSON file for automatic 1×/8× batch extraction when the same source is loaded again.
- **NES runtime discovery:** load a local NES ROM in the bundled Apache-2.0 JSNES runtime, inspect active sprite groups and compare framebuffer regions without a saved tile layout. For the original Metroid (USA) ROM, choose **Extract Kraid, Ridley and Mother Brain** here or in ROM Explorer. Forge starts isolated emulators, visits each room and exports one transparent boss pose at 1× or 8× with its in-game palette. **Extract Metroid enemies** scans all five area banks for regular and special encounters, including alternate palettes, Fake Kraid and Tourian defenses. Download individual transparent PNGs or a 1×/8× ZIP with NES palette values.
- **Zelda enemy extraction** supports The Legend of Zelda (USA Rev 1) and Zelda II (USA). Load the ROM in ROM Explorer or NES runtime discovery and choose **Extract Zelda I enemies** or **Extract Zelda II enemies**. The game draws each pose with its room or area palette. Export an individual transparent PNG or download the 1× and 8× gallery ZIP with its NES palette values.
- **NES boss art:** select and crop authorized local captures, remove a background color, trim transparency, and export or send artwork to the Bigger art editor. This is a manual capture workflow, not automatic boss discovery.
- **Characters** (Super Metroid's Samus): every pose and frame (252 poses, about 1,050 frames), drawn the way the game draws her from your own Super Metroid ROM. Show the game's own Samus, a sprite file (`.rdc` as SMZ3 and Rando Hub take them, or a VARIA / Map Rando `.ips`), a ROM with a sprite already in it, or one of the 172 sprites in the Samus sprite library (fetched from each one's own GitHub when picked). Play any pose at the game's speed in Power, Varia or Gravity colours, and save a sprite sheet with a JSON layout, a pose strip, or an Aseprite file with a tag for each pose and the game's own frame timings. No ROM is changed. An `.rdc`'s frames are laid out for SpriteSomething's Samus engine; its code and tables come from tewtal's MIT-licensed combo ROM patch (`v2/sm-samus-engine.json`, `v2/LICENSE-sm-samus-engine.txt`), the same runs Rando Hub uses.
- **Sprite editor**: pixel and palette editing, in-game preview, 1×–20× artwork, game-specific screenshot previews and drafts for 43 SNES and NES games

## SNES and NES game support

Forge includes 20 SNES and 23 NES games from Rando Hub and the NES Mario development profiles. Open **ROM Explorer**, choose your local cartridge, then choose **Read named artwork**. Select a category and an asset to preview its native pixels, edit it in **Bigger art**, or download a 1× PNG, 8× PNG or category ZIP. Large categories offer a range selector. The five original Rando Cross games retain their existing extraction controls.

For the three supported clean NES Mario cartridges, **Extraction / Import** now reads named artwork directly when a source ROM is chosen (including from Your ROMs). Select a sprite or animation in Native source sprite, choose an animation frame or its full sheet, and download native or 8× PNGs, export the named-artwork JSON, or choose **Open in sprite editor** for normal pixel/palette editing. The separate **Open in Bigger art (HD)** button opens larger sheets or multi-resolution art. The console sprite editor accepts frames up to 32 × 32, centered without rescaling; choose an individual frame for larger sheets. Advanced ROM Explorer remains available. Recognition and extraction are local, read-only, and limited to the current revision-bound recipes.

**ALTTP graphics workbench (2.1.50 candidate):** Extraction / Import → ALTTP enemies, bosses & scenery. Automatically group visible OBJ candidates, capture named animation samples and export animation sheets, export raw BG tilemaps and complete scene PNGs, browse 223 logical graphics pointers (221 distinct banks), and prepare a guarded BPS for edited native sheets or uniquely mapped background regions. Both clean Japan and USA ROMs have passed native in-memory region edit and gameplay replay checks. See [ALTTP graphics workflow](v2/ALTTP-ART-WORKFLOW.md) for the tree-redraw workflow and remaining release gates.

Named artwork depends on the cartridge revision. Patched ROMs and other revisions can use manual tile browsing or saved layouts. Editor projects and artwork folders work across all 43 games. The 38 additions use your own screenshots for gameplay backgrounds. Their extraction profiles read artwork and export images. ROM replacement and the five-destination Rando Cross pack continue to use the original profiles.

| New SNES game | Named artwork available |
|---|---|
| Zelda: Third Quest (Satellaview) | 29 pickups |
| Final Fantasy IV | 14 portraits |
| Final Fantasy V | 109 character and job poses |
| Final Fantasy VI | 370 enemies and bosses, 27 espers, 14 portraits and 231 equipment entries that share menu icons |
| Final Fantasy Mystic Quest | 64 menu icons |
| Chrono Trigger | 7 portraits, 7 playable character poses, 56 enemy poses, 23 boss/body-component poses, 10 shared equipment menu icons |
| Secret of Mana | 72 weapon levels, 8 spirits and 10 ring items |
| Super Mario RPG | 38 boss poses |
| Super Mario World | 5 power-ups, 2 Mario poses, 4 enemies, 1 Wendy boss pose |
| Illusion of Gaia | 36 inventory items |
| Soul Blazer | 64 inventory items |
| Terranigma | Ark and Elle |
| EarthBound | 152 enemies and 61 bosses |
| Castlevania: Dracula X | Richter Belmont and a candle |
| Mega Man 7 | 9 Mega Man, Rush and Dr. Light poses, 4 stage enemies, Shirokumachine GTV attack pose, 8 Robot Master stage-select portraits, 4 item-menu icons, a timed hazard and HUD |
| Mega Man X (USA Rev 1.1) | 3 X poses, 3 enemies, 8 Maverick stage-select portraits, Boomer Kuwanger stage-intro pose and HUD |
| Mega Man X2 | 4 X poses, 2 enemies, 2 item icons, 8 Maverick stage-select portraits |
| Mega Man X3 | 6 character poses (including Zero), 1 enemy, 8 Maverick stage-select portraits, 8 stage-intro body poses, 1 life-energy pickup and 2 HUD entries |

| New NES game | Named artwork available |
|---|---|
| Super Mario Bros. | Development: 4 character poses (including two-player Luigi), 22 animation clips (including mushroom growth, invincible Fire Mario, mushroom movement and death bounce), 6 observed items (coin, Super Mushroom, 1-up, Fire Flower, Fireball, Starman) |
| Super Mario Bros. 2 (USA cartridge) | Development: 4 selection poses, 6 in-level character poses, 24 movement clips across all four playable characters (including charged jumps, small Luigi and Princess hovering), 5 carrying/throwing clips, 3 item appearances (2 distinct vegetables, World 1-1 cherry) |
| Super Mario Bros. 3 | Development: 4 title-demo poses (including Raccoon Mario), 2 World 1-1 stances, 21 animation clips (including Raccoon slow fall and tail attack, Super Leaf drift and Super Star bounce), 4 observed items (coin, Super Mushroom, title-demo Super Leaf and Super Star), 1 in-level score-popup effect |
| Final Fantasy | 12 character classes and 5 world-map objects |
| The Guardian Legend | 12 weapons, 7 keys and 2 upgrades |
| Blaster Master | SOPHIA III and the power gauge |
| Crystalis | Hero |
| Dragon Warrior | All 40 native monster records, including both Dragonlord forms; 36 native menu-name records; 40 verified combat clips covering all 40 native monster IDs (including both Dragonlord forms); opening chest acquisition artwork including Magic Key; existing character art |
| Dragon Warrior II | All 82 native monster IDs, including Hargon and Malroth; 61 nonblank native item-name records; 168 verified combat/event clips covering all 82 monster IDs and all five boss records, including 37 named spell/monster pairs, white-flash, critical-hit and flee events; all 26 native buyable shop items, Lottery Ticket bonus and opening chest acquisitions; existing character art |
| Dragon Warrior III | All 139 native battle graphics records, including Zoma and Baramos variants; 123 native item labels; 275 verified combat/event clips covering 138 ordinary battle records and all 11 boss records; 50 named spell/monster flash pairs, native critical-hit damage blink and flee event; starting funds and ten shop acquisitions; existing character art |
| Dragon Warrior IV | All 194 native battle graphics records, seven additional Necrosaro transformation stages, 126 native item labels; 841 verified combat/event clips covering 193 ordinary battle records and all 19 boss records; 110 named enemy spell/item/special-action flash pairs, 66 player cast flashes, 21 named enemy damage shakes, seven flee disappearances, eight status, dodge, weapon and reinforcement clips, 32 additional reinforcement and guard outcomes, six further Slime arrivals and the complete King Slime formation in 20 linked parts, the complete Linguar split in 21 linked parts, Mantam’s party blaze, Esturk’s eerie lights and two Archbison scorching-breath outcomes, nine enemy action outcomes covering mists, fear, preparation, the Sphere of Silence and attacks by Ragnar’s Double, 26 insufficient-MP casts, 31 enemy stat, healing and protection spell outcomes, 38 additional enemy spell outcomes, 16 physical attack status outcomes, four Mystic Doll confusion outcomes, Bomb Crag’s Sacrifice flash and death HUD, four Staff of Thunder and freezing-wave outcomes, 13 further poison-gas and sweet-breath outcomes, damage shakes for all nine Impostor appearances after Transform, nine Impostor Transform outcomes covering all eight permanent characters and both Hero appearances, critical hit and 79 verified Necrosaro transformation segments covering all seven complete native phase timelines, with full-phase playback; eight shop acquisitions; existing character art |
| Castlevania | Simon Belmont and a brazier |
| Castlevania II: Simon’s Quest | 21 inventory icons |
| Castlevania III: Dracula’s Curse | Trevor Belmont and a brazier |
| Mega Man | 6 Robot Master stage-select portraits |
| Mega Man 2, 3, 4, 5 and 6 | 8 Robot Master stage-select portraits per game |

The expanded Chrono Trigger, Super Mario World, and four SNES Mega Man profiles use original, revision-bound direct ROM readers, without emulator execution. See [validation and commercial distribution notes](tests/snes-art-expansion/README.md).

Dragon Warrior combat animation previews play the observed non-looping effects, including full Necrosaro phases across bounded sheets; paged ZIPs include aligned 1×/8× frames, including genuine transparent blink frames, and observed non-looping timing JSON. Item acquisition artwork includes native chest tiles and verified acquisition-message crops. Dragon Warrior validation details and scope: [native cartridge evidence](tests/dw-art/README.md).

Drop or paste a file anywhere on the page. Exports open straight in YY-CHR (`.chr`) and Aseprite (indexed PNG with the console palette). Your last session is kept in this browser, and the app works offline once loaded (it can be installed like an app).

Editing and ROM extraction run locally. In **Artist tools → Upload pickup art to Cloudflare**, sign in with the owner email, pick the game and tier, then choose a PNG. The uploader writes the selected file and its checksum entry to the private R2 item-art pack.

**Use it:** https://rando-forge.pages.dev/


### NES Mario development profiles

The Mario branch is an unreleased candidate. **ROM Explorer → Read named artwork** reads the exact local cartridge revisions. The NES runtime discovery panel also provides each game's item-name list and a **Capture named draft** action for user-selected sprite groups, with transparent 1×/8× frames and measured timings. A draft label does not establish that the selected sprite is the named item. See [Mario validation](tests/mario-nes/README.md) for verified entries, item coverage still pending, and the local REA/Hankulator independent replay gate. No ROMs or decoded assets are bundled.
