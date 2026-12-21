# NES Mario 1–3 development gate

**Unreleased; do not merge into production yet.** This change adds three local,
read-only profiles and an item/animation draft capture workflow. It does not
distribute ROMs, original sprite pixels, save states, or renderings.

## Automated named captures

- SMB1 (12): Small Mario standing, right/left walk and jump segments, question-block
  coin and Super Mushroom; follow the mushroom until Mario grows, then capture
  Super Mario standing, walking left/right, jumping right and crouching.
- SMB2 (25): four character-select poses; opening stances and right/left walk,
  jump and crouch segments for Mario, Luigi, Toad and Princess. Select each
  character through the actual menu and check their palettes. Traverse the
  opening descent, enter the exterior door, pluck the first vegetable and
  capture it when fully visible above Mario's head.
- SMB3 (14): two title-demo actor poses and two title-demo movement segments;
  actual World 1-1 Small Mario stance, walking and jumping right, question-block
  coin and Super Mushroom, then Super Mario stance, walking right/left,
  jumping right and crouching after collecting the tracked mushroom.

The NES MMC3 raster split changes the graphics bank at the status bar in SMB3.
End-of-frame OAM decoding can therefore read the wrong graphics. The level
recipes observe the live PPU immediately before its existing partial-frame
renderer, retaining only complete objects from the appropriate raster segment;
the final framebuffer equality test still applies. No graphics or RAM are
modified. The SMB2 animation recipes branch from an in-memory emulator
checkpoint taken at the grounded opening stance, so the left walk and crouch
aren't mislabeled rightward inertia or midair poses. No checkpoint is shipped.

**Total: 51 named entries (32 additional entries over the previous gate).**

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

- Verify native 1-up, Fire Flower, star and other remaining power-up/item
  appearances in SMB1; more character forms and movements.
- Verify SMB2 mushroom, 1-up, cherry, heart, coin, potion, POW, bomb, key,
  star and remaining character actions (carrying, throwing, floating etc.).
- Verify SMB3 1-up, Fire Flower, Super Leaf, star, rarer suits and inventory
  items; remaining in-level directions/forms, enemies and bosses.
- Extend coverage to other ROM revisions only after hash-bound testing.
- Independently replay with a NES-capable REA/Hankulator backend; validate
  manual named draft capture in a real browser. Do not claim an exhaustive
  sprite or animation catalog or move production until these pass.
