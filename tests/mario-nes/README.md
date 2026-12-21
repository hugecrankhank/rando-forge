# NES Mario 1–3 development gate

**Unreleased; do not merge into production yet.** This change adds three local,
read-only profiles and an item/animation draft capture workflow. It does not
distribute ROMs, original sprite pixels, save states, or renderings.

## Automated named captures

- SMB1 (32): Small and Super Mario standing, walks, jumps and crouch,
  question-block coin and mushroom; preserve the 16-, 24- and 32-pixel
  growth transformation immediately after the actual mushroom collection,
  traverse the pipes, reveal the hidden 1-up, and cross the first pit.
  Strike the lower question block, capture the Fire Flower and its palette
  cycle, collect it, and capture the Fire Mario stance, firing, walking and
  jumping in both directions, crouching and the fired projectile. Preserve
  the observed Super Mushroom and 1-up movement timing. Cross the second
  pit, reveal a Starman from the lower brick pair, capture its bounce and
  palette changes, collect it, verify the live invincibility timer, and
  capture invincible Fire Mario. Select two-player mode, capture Mario’s
  death bounce and Luigi’s genuine turn in World 1-1. Only the first input
  port is exposed by the current independent replay API, so Luigi movement
  remains pending rather than being simulated.
- SMB2 (42): four character-select poses; opening stances and right/left walk,
  jump, crouch and charged-jump segments for all four characters. The
  prior 45-frame crouch did not fully charge the jump; the corrected clips
  use 60-frame charges and 40-frame jumps with at least 20 pixels higher
  ascent than each ordinary jump, verified by the test. Princess also has
  stationary and directional hovering with measured stable height. Traverse the opening
  descent and exterior door, pluck the first large vegetable, capture Mario
  walking with it, throw it at the approaching enemy, then pluck the smaller
  vegetable from the second grass sprout. Capture the unobscured throw
  follow-through and separated projectile in flight. A separate Luigi input
  history opens the exterior door, plucks a vegetable, carries and throws it,
  then demonstrates the actual small Luigi form after damage and a left-facing
  walk cycle; camera scrolling keeps the actor centered. A separate branch
  uses Luigi’s charged jump to reach a genuine World 1-1 cherry. The cherry
  is rendered as a background tile; the capture preserves exact foreground
  RGB, verifies a flat sky-color border and rejects overlapping OAM pixels.
  Appearance is verified; collection remains unverified.
- SMB3 (32): title-demo actor poses and movement segments; actual World 1-1
  Small Mario stance, walking/jumping right, walking/jump facing left, coin
  still plus spinning animation, and Super Mushroom, then Super Mario stance,
  walking and jumping both ways and crouching after collecting the mushroom.
  Observe mushroom movement through eight rotating OAM pairs, plus Super
  Mario running and skid-turn inputs. The prior claimed in-level Super Leaf
  was actually a rising 100-point score popup; correct the item label and
  retain it as an effect. In-level Super Leaf and Raccoon Mario collection
  remain unverified. The distinct built-in title
  demonstration reveals the Super Star and its bounce, the genuine leaf
  still and drifting clip,
  and Raccoon Mario’s airborne/standing poses, slow fall, right walk and
  tail attack. No demo scene is represented as an in-level capture.

The NES MMC3 raster split changes the graphics bank at the status bar in SMB3.
End-of-frame OAM decoding can therefore read the wrong graphics. The level
recipes observe the live PPU immediately before its existing partial-frame
renderer, retaining only complete objects from the appropriate raster segment;
the final framebuffer equality test still applies. No graphics or RAM are
modified. The SMB2 animation recipes branch from an in-memory emulator
checkpoint taken at the grounded opening stance, so the left walk and crouch
aren't mislabeled rightward inertia or midair poses. No checkpoint is shipped.

**Total: 106 named entries (3 additional entries over the previous gate).**

Each entry is captured locally from the original cartridge by isolated OAM
indices or a guarded flat-background capture.
Frames are aligned to hardware tile origins, transparent index zero is retained,
and every accepted opaque pixel must agree exactly with the rendered scene.
Frame durations are observed rather than fabricated. Clips are bounded segments
(not claimed complete animation cycles). Tests replay two fresh independent
runs of the same JSNES core and verify output hashes, unchanged local ROM,
revision mismatch rejection, and frame timing.

## Independent Hankulator/REA gate

All 106 named entries (228 distinct visual frames across 1,788 sampled animation frames per run) matched the first-party
Hankulator NES WASM core on local ROMs, using the same controller inputs from
fresh boot. Hankulator's composite palette model differs from JSNES, so the
independent comparison requires an exact per-color-class foreground pattern
with a nearby, distinct color mapping, overscan adjustment, and bounded timing
and position tolerance (±3 frames and ±6 pixels). It is **not** a claim that
the two RGB palettes or all gameplay pixels are byte-identical. A solid
background and incorrect or merged color classes fail the matcher fixtures.
For explicitly background-keyed captures, the independent matcher also
checks every transparent pixel and the exterior one-pixel border for the
same distinct nearby background RGB class; occlusions and non-flat
backgrounds fail this stricter gate.
The original JSNES gate still requires exact rendered opaque RGB and two
identical replay hashes. The individual Hankulator results were SMB1 85/85,
SMB2 75/75, and SMB3 68/68 distinct frames; there is no cross-core save-state conversion or
artwork written into the repository.

Hankulator source: private `retro-platform` commit
`6078e70c533934d9cec008c922ef9cc9d1fe953a`; isolated branch
`test/forge-nes-hankulator-replay`, build commit
`564ae47001fd4ea9d7313e9be4e8b94312811110`, Actions run 50850504089,
artifact 17458044004 (ZIP SHA-256
`bff850d441eb186709fa2b28dd7a41c8021ffea3ed397681272fd600eada224c`).
Only the emulator WASM was built in CI; the ROMs and gameplay analysis stayed
local. The compiled core is not bundled in Forge. Pass an authorized local
WASM file to the optional verification command.

The actual REA Workstation learning adapter executes both local verification
paths when given `--rea-core` and `--hank-wasm`. REA still labels its learning
adapter result **adapter-reported-unverified**, because its built-in
autonomous NES campaign is not yet a separate certifying engine. The
independent Hankulator replay is real and is recorded separately.
Each game was replayed separately using both cores through REA’s learning
mode. The report records the three verification runs; no cross-core emulator
state was passed between them.
No production ROMs, tracker assets, REA datasets, or live builds were changed.

## Local extraction routing and responsiveness

The Extract original ROM sprites source action recognizes the cartridge and
opens ROM Explorer automatically. Named readers report actual registered
entry counts (not an invented percent), a visible activity indicator, and
completion. Cancel read invalidates the current job immediately; at the next
cooperative checkpoint, the reader stops. Source changes, cancellation, and
reader failures cannot expose partial results or overwrite a newer read.
Read again works without reselecting the ROM. For readers without frequent
yield checkpoints cancellation cannot interrupt a synchronous computation
mid-step, but stale results are never committed.

Synthetic UI fixtures verify progress, duplicate clicks, cancel/retry, error
recovery and stale result rejection on source switch. The optional local
routing tests check all three recognized cartridge revisions, unsupported
revision fallback to manual mode, cancellation of an assembly-clearing ROM
switch, and successful completion counts.

The live NES panel accepts the same named-only iNES source from the
extraction workspace, including unrecognized iNES revisions for manual
inspection. Returned fallback bytes are isolated copies. Player 1/Player 2
routing releases buttons on the old port before switching, and Step advances
with the held input before clearing it. The draft recording metadata records
the selected port. The synthetic NES program independently reads the two
controller registers and verifies actual port isolation; local boot/input
smoke tests exercise both the handoff and the player-two path for all three
supported titles. This is **not** independent two-port Hankulator
certification or verification of new named character poses.
The optional Chromium test additionally exercises the actual page, game
input loop, direct discovery handoff, visible read cancellation, a successful
retry and stale capture rejection without writing commercial artwork files.


## Run

```sh
node v2/test-mario-nes.mjs
node v2/test-hub-rom-art.mjs /path/to/smb1.nes /path/to/smb2.nes /path/to/smb3.nes
node v2/test-explorer-ui.mjs --mario-route-dir /path/to/roms --mario-rom-dir /path/to/roms
node v2/test-nes-discovery-ui.mjs --mario-runtime-dir /path/to/roms
python v2/test-mario-discovery-browser.py /path/to/smb1.nes /path/to/smb2.nes /path/to/smb3.nes
node v2/test-mario-nes.mjs /path/to/smb1.nes /path/to/smb2.nes /path/to/smb3.nes --rea-core /path/to/REA/dev/app/core.mjs --hank-wasm /path/to/hankulator.wasm --report /tmp/mario-evidence.json
```

No private source code from REA is committed; the external core path is
optional. The report includes only hashes, sizes, frame counts, and comparison
metadata, not the images or ROM contents.

## Remaining release blockers

- Verify remaining gameplay scenes and Luigi movement (requires second-port replay support) in SMB1.
- Verify SMB2 mushroom, 1-up, cherry collection, heart, coin, potion, POW, bomb, key,
  star and remaining character actions (other playable characters carrying
  and throwing, remaining small/star forms, etc.).
- Verify SMB3 1-up, Fire Flower, in-level Super Leaf collection/Raccoon Mario, in-level star, rarer suits and inventory
  items; remaining in-level directions/forms, enemies and bosses.
- Extend coverage to other ROM revisions only after hash-bound testing.
- Continue cross-core replay as new recipes are discovered; validate manual
  named draft capture in a real browser. Do not claim an exhaustive sprite or
  animation catalog or move production until these pass.
