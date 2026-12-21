# NES Mario 1–3 development gate

**Unreleased; do not merge into production yet.** This change adds three local,
read-only profiles and an item/animation draft capture workflow. It does not
distribute ROMs, original sprite pixels, save states, or renderings.

## Automated named captures

- SMB1: Small Mario standing, right/left walk and jump segments, question-block
  coin, Super Mushroom. The pickup paths are controller-driven from fresh boot.
- SMB2: four character-select poses, Mario opening stance, walk, jump, crouch.
- SMB3: two title-demo actor poses and two title-demo movement segments. World
  map capture failed the current-PPU vs framebuffer check; stage entry and
  in-level animations have not been verified. Excluded rather than guessed.

Each entry is captured by isolated OAM indices from the original cartridge.
Frames are aligned to hardware tile origins, transparent index zero is retained,
and every accepted opaque pixel must agree exactly with the rendered scene.
Frame durations are observed rather than fabricated. Clips are bounded segments
(not claimed complete animation cycles). Tests replay two fresh independent
runs of the same JSNES core and verify output hashes, unchanged local ROM,
revision mismatch rejection, and frame timing.

The available REA ALTTP campaign exposes the generic Workstation learning
adapter; the NES tests actually run via this adapter when `--rea-core` is
supplied. REA classifies the result **adapter-reported-unverified**. It does not
have a native NES autonomous replay core in this campaign, so this is independent
deterministic replay in one emulator, not independent emulator certification.
No existing REA knowledge dataset or production tracker is modified.

## Run

```sh
node v2/test-mario-nes.mjs
node v2/test-hub-rom-art.mjs /path/to/smb1.nes /path/to/smb2.nes /path/to/smb3.nes
node v2/test-mario-nes.mjs /path/to/smb1.nes /path/to/smb2.nes /path/to/smb3.nes --rea-core /path/to/REA/dev/app/core.mjs --report /tmp/mario-evidence.json
```

No private source code from REA is committed; the external core path is
optional. The report includes only hashes, sizes, frame counts, and comparison
metadata, not the images or ROM contents.

## Remaining release blockers

- Verify native 1-up, Fire Flower, star, and other power-up/item appearances in
  SMB1; all SMB2 and SMB3 item presets still need automatic named recipes.
- Validate SMB2 other playable characters in-level, and SMB3 level-entry and
  in-level movement, crouch, transformations, enemies and bosses.
- Extend coverage to other ROM revisions only after hash-bound testing.
- Independently replay with a NES-capable REA/Hankulator backend; validate
  manual named draft capture in a real browser. Do not claim an exhaustive
  sprite or animation catalog or move production until these pass.
