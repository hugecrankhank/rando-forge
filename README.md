# Rando Forge · Rando Hub

A browser tool for moving item sprites between NES and SNES games, part of [Rando Hub](https://hugecrankhank.github.io/Rando-hub/) by Hank.

- **Quick convert** (the original SNES → NES Sprite Bench): SNES → NES with the best 3 NES colours, NES → SNES 4bpp/2bpp with an editable 15-bit palette, and a YY-CHR style tile sheet for `.nes` / `.chr` files with paste, undo/redo and an Aseprite round trip
- **Artist tools**: keep commissioned 1× and 8× originals, sprite sheets, ZIP backups and Dropbox folders
- **Extraction / import**: pull item and enemy sprites from your own ROM, raw tiles or emulator captures
- **ROM Explorer**: inspect local ROMs or raw VRAM/tile dumps, browse banked graphics, build sprites up to 128×128 with per-tile palettes and flips, and export transparent PNGs, sprite sheets, GIFs or ZIPs. Zelda II tracker naming presets are included; whole-ROM candidate discovery scans all declared file regions at the selected tile alignment, with an optional NES raw byte-by-byte scan up to 1 MiB. Candidates are ranked and paged, not named or verified assets. Save user-defined raw tile layouts to a revision-bound JSON file for automatic 1×/8× batch extraction when the same source is loaded again.
- **NES runtime discovery:** load a local NES ROM in the bundled Apache-2.0 JSNES runtime, inspect active sprite groups and compare framebuffer regions without a saved tile layout. For the original Metroid (USA) ROM, choose **Extract Kraid, Ridley and Mother Brain** here or in ROM Explorer. Forge starts isolated emulators, visits each room and exports one transparent boss pose at 1× or 8× with its in-game palette. **Extract Metroid enemies** scans all five area banks for regular and special encounters, including alternate palettes, Fake Kraid and Tourian defenses. Download individual transparent PNGs or a 1×/8× ZIP with NES palette values.
- **Zelda enemy extraction** supports The Legend of Zelda (USA Rev 1) and Zelda II (USA). Load the ROM in ROM Explorer or NES runtime discovery and choose **Extract Zelda I enemies** or **Extract Zelda II enemies**. The game draws each pose with its room or area palette. Export an individual transparent PNG or download the 1× and 8× gallery ZIP with its NES palette values.
- **NES boss art:** select and crop authorized local captures, remove a background color, trim transparency, and export or send artwork to the Bigger art editor. This is a manual capture workflow, not automatic boss discovery.
- **Sprite editor**: pixel and palette editing, in-game preview, 1×–20× artwork and drafts for all five games

Drop or paste a file anywhere on the page. Exports open straight in YY-CHR (`.chr`) and Aseprite (indexed PNG with the console palette). Your last session is kept in this browser, and the app works offline once loaded (it can be installed like an app).

Editing and ROM extraction run locally. In **Artist tools → Upload pickup art to Cloudflare**, sign in with the owner email, pick the game and tier, then choose a PNG. The uploader writes the selected file and its checksum entry to the private R2 item-art pack.

**Use it:** https://rando-forge.pages.dev/

