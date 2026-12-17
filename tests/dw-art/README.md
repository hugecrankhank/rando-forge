# Dragon Warrior artwork evidence

The USA Dragon Warrior payload revision is checked by the existing Forge SHA-256 gate before these fixed-layout readers run. No ROMs, captured artwork, external decoder source or emulator binaries are added by this expansion.

## Dragon Warrior I

- All 40 original monster IDs were exercised independently in the game's native battle initializer on a local user-supplied cartridge, after ordinary startup and movement. The fixture harness set the requested monster ID and entered the original battle renderer, not the Forge parser. This is controlled rendering coverage, not a complete playthrough.
- The 39 ordinary forms were compared against the game's OAM layout, CHR and palette state. The final Dragonlord form requires its native background tiles and attributes in addition to sprite composition. Transparent pixels are normalized to RGBA using Forge's established NES palette; the reference records store only dimensions and hashes. The five boss-classified records include both Dragonlord forms (some also appear as normal encounters).
- All 36 original item/equipment menu-name records were decoded from the cartridge's two name segments and checked against original menu font tiles and palette observed in the running game. This includes one special menu entry (Secret Passage), not a physical item. Long labels wrap at the original segment boundary. These are native label artwork, not standalone item icons, and not individually observed item pickup scenes.
- Existing character and town art remains present (12 entries). Integrated total: 88 entries.
- Run `node v2/test-dw-art.mjs --rom-dir /path/to/local/roms` with `dw1.nes` in that directory. Without a ROM the test validates reference metadata only. The actual ROM test compares all 76 independent reference hashes, checks revision rejection, source immutability and integration counts.

The direct decoder is original Forge implementation using the cartridge layout. Public factual reference for the Dragon Warrior memory map: https://datacrystal.tcrf.net/wiki/Dragon_Warrior:ROM_map . Native code is executed solely during local validation, never as a new Forge runtime dependency. Commercial distribution of Forge does not itself grant rights to distribute extracted game artwork or ROMs.

## Dragon Warrior II

- All original monster IDs 1–82, including final bosses, were rendered in the native battle engine after initializing a normal game. The independent fixture used the game's fixed battle setup and substituted a single monster ID in emulated RAM (no on-disk ROM patch). All native background and sprite tiles were matched back to the compressed data for the assigned monster; every native palette matched its own cartridge descriptor. The observed position and flip recipes are metadata only, including sprite overlays and Malroth's large mixed-layer image.
- The original Forge decompression reader expands the placement-delimited sparse bitmask tile records. The 82 independent native PPU/OAM reference image hashes match its output. Zero unmatched tiles or palettes in the captured monster artwork.
- The native item-name routine was separately executed for both name segments of all 63 possible nonzero IDs: 61 nonblank names and two blank slots. Original menu glyphs (one bitplane) and white-on-transparent menu palette were checked against live PPU state. Names are preserved as written in the cartridge, including spelling and special menu records, not invented item icons.
- Integrated 157 named entries (82 monster IDs, 61 native label records, 14 prior entries). The final five monster IDs are grouped as bosses; other encounters remain in the enemy list. This is rendering/name routine coverage, not a full playthrough or all individual inventory acquisition scenes.
- The shared cartridge test now requires `dw1.nes` and `dw2.nes`. Without ROMs, it verifies the 219 reference records are structurally valid. The native emulator is only a test reference; this art reader is not dependent on executing an emulated game.

## Dragon Warrior III

- The matching USA cartridge has two split item-name lists containing 125 record slots, of which 123 are nonblank. The reader follows the cartridge's actual name pointers and original name-segment boundaries.
- All 123 native labels match independently reconstructed hashes from the cartridge's name records and the live FCEUmm menu font and palette observed during normal gameplay. This validates the entire label table and displayed glyph data, not individual inventory acquisition scenes or all item-name routine calls. Two blank slots are omitted.
- The 139 original battle graphics records were individually rendered by entering the game's own battle sequence after normal startup, selecting one native monster ID in emulated RAM. The original bounded parser matched every native background tile, OAM tile and palette to the compressed record in the appropriate source bank. No observed reference-frame pixel discrepancies. The 137 visible battle names that could be compared in a complete name panel match the native singular names; the two remaining labels are read directly from the verified cartridge name table (Demon Toadstool is clipped in the native display; Shadow enters a special battle message). Native names preserve the original spelling and suffix expansions.
- 11 graphics records are classified as bosses/fixed encounters, including Baramos, Zoma, Kandar and their record variants. Ortega's special record is grouped under Characters. Existing 14 character/art entries remain available; integrated total 276 (139 graphics records, 123 nonblank item labels and 14 prior entries). No claim of full combat animation frames or a full playthrough.

## Dragon Warrior IV

- All 128 inventory IDs were inserted eight at a time into a **local emulated RAM** inventory after normal startup. The original game rendered all 16 inventory pages. Two slots had blank names; the 126 remaining labels preserve their exact original line positions and spelling, including duplicate item names on different IDs. The known compressed item-name format has not been reimplemented: observed glyph placement metadata indexes the original cartridge's font and palette. No captured glyph pixels are bundled.
- Two ordinary monsters (Stag Beetle and Giant Worm) were observed in an unmodified random encounter. Controlled tests subsequently selected each of the 194 original graphics records via the game's native encounter index mapping before its rendering setup. A special fixture for Necrosaro captured the visible initial form; the Linguar fixture renders four copies by design, and only a single visible copy is extracted. The shopkeeper record (ID 173) is labeled as a character rather than a hostile monster.
- All 194 graphics record hashes match original color and tile data decoded from the matching cartridge. For each native visible nontransparent pixel, the reference composition also matched the reference emulator framebuffer's color; there were zero unmatched source tiles, palettes or observed pixel discrepancies. The original bounded decoder supports compressed sparse-bitmask tiles, observed placement/flip metadata, 4 source banks and multiple palettes. 19 entries are grouped as bosses or special fixed encounters; some other enemies can also appear in scripted encounters. Necrosaro's later transformations are separately verified below; individual attack/animation frames are not covered by the initial-record fixtures.
- Initial integrated total: 333 entries (194 battle graphics records, 126 nonblank item labels, 13 existing artwork entries). The subsequent seven transformation entries bring IV to 340. Tests are controlled rendering/menu coverage, not a full playthrough.
- The shared local-ROM test now requires `dw1.nes` through `dw4.nes` and compares 808 independent reference dimensions/hashes, checks exact revision rejection and input immutability. UI-path regression cases test the new label and boss categories, 1x and 8x export, group ZIP and editor handoff. No ROM dumps, extracted game images, save states or external emulator source are committed.

### Necrosaro transformation expansion (December 12, 2026)

The seven additional settled artwork stages are one arm, armless, headless, new body, regrown arms, regrown legs, and the complete final form. These are graphical states, not a claim of eight separate combat phases. Initial record #174 is still present and independently recaptured. All eight rendered states have distinct hashes.

- The matching cartridge was booted normally in a locally built FCEUmm (fb919fb), with original menus and overworld movement. A controlled encounter-selector RAM read hook selected Necrosaro before native battle setup. The cartridge's own transformation dispatcher then ran sequentially from the visible initial state; the fixture invoked it via a tiny RAM-only call stub and waited for each return before moving to the next stage. No ROM byte was altered. This verifies graphical transitions, not an ordinary level-appropriate final-boss playthrough.
- Native background tilemap, CHR-RAM tiles, OAM, sprite priority and palettes were independently read at each settled state. All 18,163 opaque pixels across the eight states were checked against the native emulator's visible RGB framebuffer with zero discrepancies; the initial state also matched the previously committed reference hash.
- The original Forge renderer decodes the native battle stream, bounded special-animation streams, and raw/sparse tile bodies at matching locations within graphics bank 7. Layout metadata stores only positions, palette pointers, source selectors and flips/priority; duplicate identical tile bodies may share a source. The native generated solid erase mask is applied as transparency, not an opaque black tile. No extracted pixels, ROMs or emulator code/binaries are included.
- All seven new source-based output hashes match independent native references. The integrated IV count is 340 entries (194 original graphics records, seven extra transformation stages, 126 item labels, and 13 prior artwork entries). Across I–IV, 808 independent reference checks and 861 integrated named entries are now covered by the cartridge tests. Individual transient animation frames and acquisition scenes are not exhaustively verified.
- Reproduce the independent native reference test on Linux with an unstripped locally built FCEUmm core (tested commit fb919fb): `python tests/dw-art/verify-necrosaro-native.py --core /path/to/fceumm_libretro.so --rom /path/to/dw4.nes`. It checks the exact ROM revision, native framebuffer pixels and normalized image hashes, and writes no game artwork or save states. The ordinary regression remains `node v2/test-dw-art.mjs --rom-dir /path/to/local/roms`. For targeted Explorer UI regression use `node v2/test-explorer-ui.mjs --rom-dir /path/to/local/roms --games dw1,dw2,dw3,dw4`; omitting `--games` preserves the existing full suite.

## Combat effects and item acquisition — development 2.1.24

This pass adds **19 named artwork entries**, bringing the four Dragon Warrior catalogs to **880** (92 / 162 / 281 / 345). The existing 808 reference records remain unchanged. The new fixture `dw-event-refs.json` adds 24 independently observed image states (10 combat states, 12 acquisition-message crops, two actual map chest tiles) and five aligned combat-sheet hashes. The native screenshots were captured from the four user-supplied, SHA-256-pinned USA cartridges in the locally built, unstripped FCEUmm reference core at fb919fb; screenshots, save states, ROMs, and emulator code/binaries are not included.

| Cartridge | Native combat clip | Actual acquisition events |
|---|---|---|
| I | Slime damage palette flash; five two-video-frame pulses, three normal frames between pulses | Torch and 120 gold from the opening treasure chests; native closed chest map tile |
| II | Slime damage blink (four three-frame pulses); enemy-attack shake (three up/left cycles, two frames per position) | Copper Sword and 50 gold from the opening treasure chest; native closed chest map tile |
| III | Slime damage blink (four four-frame pulses, three normal frames between pulses) | Royal starting funds; Medical Herb, Antidote Herb, Wing of Wyvern purchases in the starting town |
| IV | Slime damage blink (four three-frame pulses, three normal frames between pulses) | Medical Herb, Antidote Herb, Fairy Water, Wing of Wyvern purchases in the native shop interface |

All acquisition transactions executed cartridge code. I and II's chest sequences and III's king and shop sequence used normal controller inputs. III's opening gift gives 50 gold, and fresh shop replays reduced 50 to 42, 40 or 25, respectively. IV's native shop was opened by controlled encounter selection of its special shopkeeper record (ID 173) after the first chapter had initialized normally; controller input completed separate purchases, with gold changing from 50 to 42, 40, 30 and 25. DW1–III combat was initialized using a controlled native encounter entry; IV used native encounter selection to choose Slime. Subsequent combat actions and timing were driven by controller input and recorded video frames. This is controlled native verification, not four full playthroughs.

The independent visual reference measures the native framebuffer at the documented origins, isolates the actual sprite/visible effect, and normalizes color indices to Forge's existing NES display palette. DW1's full flash silhouette establishes the opaque mask (including black outline pixels); the normal frame preserves those opaque black pixels. II's shake is a viewport translation (up and left), not distinct monster geometry. The other observed hit effect is visibility/palette blanking. Fully transparent frames are intentional. Timing uses actual video-frame counts, stops at the stable post-effect state, and does not invent the duration of that stable state. Acquisition labels are the actual short native event-text region rendered from ROM font glyphs, not invented item icons. The closed chest reference compares every native framebuffer pixel against the corresponding four directly sourced ROM CHR tiles and observed palette.

The original Forge renderer reads the original enemy art, ROM flash palette, ROM glyph/tile bytes and revision-bound position/timing metadata. No emulator runtime was added. Each combat category ZIP includes the standard 1x/8x sheet PNGs, same-sized PNGs for every individual visual frame (including transparent frames), and per-clip `animation.json` with the measured non-looping timeline and final state. The Bigger Art editor receives the aligned sheet or acquisition crop via the existing static-art handoff; it is not an animation-timeline editor.

Regression commands:
- `node v2/test-dw-event-art.mjs --rom-dir /path/to/local/roms` — all 24 native image-state references, five sheet hashes, frame crops and timings, revision rejection, input immutability.
- `node v2/test-dw-art.mjs --rom-dir /path/to/local/roms` — all existing 808 references and the new catalog totals.
- `node v2/test-explorer-ui.mjs --rom-dir /path/to/local/roms --games dw1,dw2,dw3,dw4` — four games' original categories and all 19 new entries, 1x/8x PNGs, ZIP contents including transparent frames and timings, static editor handoff.
- Running without cartridge paths checks metadata and synthetic regressions only.

**Scope:** Slime is the independently verified ordinary combat enemy for this first timing pass. This is not complete monster, boss, spell, attack, or item-acquisition event coverage. Earlier individual monster and item-name coverage remains available. Existing Necrosaro transformation art remains under Bosses. Acquired items represented by text in the original game have not been given fabricated pickup sprites. No ROM or game artwork ships with this patch; commercial distribution of Forge is separate from any rights to game artwork.

## Expanded enemy and boss combat roster — development 2.1.25

This pass adds **68 named artwork entries** (62 timed combat clips and six acquisition-message crops) beyond 2.1.24. The combined catalog now has **948 entries** across the pinned four USA NES cartridges. There are 67 combat clips covering 42 monster IDs (including the four original Slime IDs), and 20 acquisition-art entries (18 verified event crops and two original treasure chest map tiles).

| Cartridge | Added enemy IDs with verified combat effects | Added clips | Added acquisition artwork | Total named entries |
|---|---:|---:|---|---:|
| I | 7 | 7 | Magic Key treasure | 100 |
| II | 9 | 17 | Medical Herb, Antidote Herb purchases | 181 |
| III | 10 | 18 | Cypress Stick, Clothes purchases | 301 |
| IV | 12 | 20 | Club weapon shop purchase | 366 |

`dw-roster-motion-refs.json` contains 188 additional independently measured, aligned frame reference records and 62 corresponding sheet/timing references. A frame can be a whole enemy, a native shifted pose, a partial layer state or an intentional transparent blank; this is a count of observed frame records, not 188 distinct new sprite designs.

### Native observations and verification methodology

- Controlled encounters were initialized from normally booted, initialized private game checkpoints, using the same revision-bound encounter-selection technique as the earlier Slime pass. In I the native battle entry selected the monster ID; II selected the native group record; III selected the native battle group; IV used a local CPU-read hook on encounter setup to select the requested monster record, then restored the handler. ROM contents were never modified.
- Actual native combat ran with ordinary A-button selections. Each encounter was observed for up to 520 video frames. References preserve measured frame counts and stop at the first stable normal post-effect state. Unverified, interrupted or ambiguous cycles were excluded rather than extrapolated.
- Normal enemy bounds and palette/alpha hashes were independently reconstructed from native active CHR, background nametable, OAM, attributes and palette RAM, and checked against the previous verified enemy reference. Native framebuffer RGB was checked for the normal and effect frames, including the surrounding transparent backdrop for viewport translations. Observed sprite and background placement removals and restorations in II/III were matched to exact original placement IDs, so intermediate frames include native layer changes rather than a synthetic opacity fade. For example, larger monsters may retain only their sprite layer while background tiles disappear, then restore one background row at a time. A partial frame remains anchored to the original full enemy bounds.
- The larger IV Troglodyte encounter spawned a reinforcement during observation; the reference isolates the original targeted monster at its verified anchor. The other monster is not included in the extracted target clip.
- Boss sampling now includes Kandar and Kandar Henchman (III, attack-shake clips), Saro's Shadow and Lighthouse Bengal (IV, damage-blink and attack-shake clips). Several other attempted higher-level encounters did not produce a complete verified effect cycle with the opening party and are deliberately excluded. This is not a complete animation roster or every attack/spell.
- All six new acquisitions were completed with normal controller input, not forced transactions: I's Magic Key came from the third opening chest; II's Midenhall tool shop purchase replays reduced 50 gold to 35 and 42; III's weapon/armor shop reduced 50 to 45 and 40; IV's natural weapon shop visit reduced 50 to 20. The recorded item text was visible in the native confirmation after the gold changed (the chest reward was confirmed through the native acquisition message). No fabricated icon is generated.

### Workflow and tests

The Combat Animations category supports **Play effect** (approximate browser playback at the NTSC video rate) and **Show sheet**. Download/export timing remains the measured integer video-frame sequence; the browser preview is not an emulator-cycle timing measurement. A new ROM or selection cancels the current preview. Existing PNG, category ZIP and Bigger Art handoffs continue to export the aligned sheet. Each animation ZIP contains its separately addressable frame images, including fully transparent and partial frames.

- `node v2/test-dw-event-art.mjs --rom-dir /path/to/local/roms`: 198 combat-state hashes, 20 acquisition-art hashes, 67 sheet hashes and measured timelines, frame alignment, malformed placement rejection, exact revision rejection, source immutability.
- `node v2/test-dw-art.mjs --rom-dir /path/to/local/roms`: unchanged 808 original enemy/item/transformation reference hashes.
- `node v2/test-hub-rom-art.mjs /path/to/dw1.nes /path/to/dw2.nes /path/to/dw3.nes /path/to/dw4.nes`: all 948 named entries rendered, valid unique IDs and source revision checks.
- `node v2/test-explorer-ui.mjs --rom-dir /path/to/local/roms --games dw1,dw2,dw3,dw4`: simulated UI playback, sheet restoration, 1x/8x PNG, all new category ZIP frame hashes and timing metadata, Bigger Art handoff. The actual browser's refresh scheduling is not asserted by the simulated UI.

No cartridge files, native captured screenshots, save states, game art, third-party renderer source or reference emulator binaries are included. The original Forge renderers continue to decode local ROM data; only original code, placement IDs, effect timings and normalized verification hashes ship. Commercial distribution of Forge is separate from authorization to distribute game assets.

## Higher-level enemies, boss records, and native spell effects — development 2.1.26

This pass adds **172 named assets**: 164 timed combat clips and eight native purchase confirmation crops. The combined four-game catalog now contains **1,120 named entries**, 231 combat clips across 163 monster IDs, and 28 acquisition-art entries. The new independent reference file covers 515 aligned combat frame records and 164 corresponding sheet/timing records. These are reference records, not 515 entirely new enemy designs.

| Cartridge | Monster IDs with a verified combat effect | Boss-classified native records with an effect | Total combat clips | Acquisition art | All named entries |
|---|---:|---:|---:|---:|---:|
| I | 40/40 | 5/5 | 40 | 4 | 132 |
| II | 41/82 | 5/5 | 69 | 5 | 231 |
| III | 37/139 | 11/11 | 52 | 11 | 339 |
| IV | 45/194 | 19/19 | 70 | 8 | 418 |

**Scope:** Every ROM battle-graphics record classified as a boss in the existing Forge catalog now has at least one independently verified combat-effect clip. This does not assert complete boss attack, spell, critical-hit, or transformation timing coverage. DW1's ordinary damage-color flash is verified for all 40 monster IDs. Other titles still have untested ordinary enemy records; the shopkeeper/special records are not counted as ordinary monsters. The previous seven Necrosaro transformation-stage artwork records remain intact; native combat playback coverage for Necrosaro currently covers the initial form rather than a complete timed transformation sequence.

### Controlled native tests

Native FCEUmm reference sessions used the four original revision-pinned cartridge payloads. Higher-level fights were initialized by the same native encounter-selection mechanisms documented above. Opening characters were insufficient for many high-level encounters, so the local emulator's party stats were raised before battle (current/max HP and combat stats); the original enemy and battle code executed the selected attacks and visual effects. Initial-party and stronger-party reference observations are kept distinct. This was a controlled emulator fixture, not natural full-game progression. The three remaining DW1 monsters needed a second set of higher-attack fixture inputs; all three then produced the native complete red damage pulse.

Native CHR/nametable, OAM and palette observations establish each full monster's exact anchor, opaque mask and palette. The recorded normal state is checked against the previous verified monster record, and each effect is compared to actual native framebuffer RGB for all opaque target pixels. Background/transparent pixels are checked where the screen is not occupied by a native status or dialogue window. Native interface borders are not part of the extracted artwork. For large DW2/DW3 monsters, background and OAM placements are checked independently against native captured states and used to reconstruct the actual cleared/restored parts. Multiple actors in the same encounter are not silently merged into the isolated monster. A cycle is accepted only if it reaches a verified stable normal pose again. No additional clip is published for a failed or ambiguous observation. Repeated monster names such as Zoma and Balzack are distinguished by their original ROM record IDs.

### Additional native effects

- DW1 final Dragonlord: native red damage palette across both background and sprite art, while retaining the true silhouette.
- DW2 Malroth: native white on-hit palette, traced to the original bank-4 immediate operand at payload `0x110c5`; distinct from ordinary damage blink. Native palette writes and framebuffer pixels confirm the white silhouette and exact pulse timings.
- DW2 grayscale spells: ten verified monster-associated grayscale effect clips, including Hargon's actual native Explodet. The original NES palette indices are masked with the native PPU grayscale bit behavior (`index & 0x30`). The animation describes the viewport-wide effect and preserves isolated enemy transparency; other game/UI pixels are not shipped.
- DW3 Surround (Masked Moth) and DW4 Upper (Lilypa): real native 256×240 frame is uniformly color index `0x10` for each flash, with eight one-video-frame pulses alternating with the normal screen. Every pixel of the uniform native framebuffer and the palette state was checked. III's palette-fill immediate is read from payload `0x9809`; IV accepts the observed Y-register palette code and checks the pinned native fill routine signature. Forge exports a small color swatch and a transparent off-state with explicit viewport dimensions, **not** a fictional spell projectile or a screenshot of the original game. The existing preview displays the swatch in the artwork area; it does not flash the whole app.

### Additional acquisitions

The eight new purchase records were completed using actual native shop UI from the previous verified town visits. Local fixture starting gold was set to 1,000 before opening the shops to make the higher-priced equipment affordable; the original shop purchase code and controller confirmation then completed each independent transaction. III: Club (970 remaining), Copper Sword (900), Wayfarer's Clothes (930), Leather Armor (850), Leather Shield (910). IV: Copper Sword (900), Thorn Whip (800), Chain Sickle (450). These are native item-acquisition message crops, not fabricated pickup icons or quest-progression claims.

### Export and regression scope

Long animations now use aligned multi-row sheets within the existing Bigger Art 320×320 base limit, with explicit per-frame x/y rectangles. Other sheets preserve their original layout. Animation groups page by conservative 1x/8x raw pixel budget and ZIP entry count instead of assuming a 250-asset range is always safe. Each range retains PNG sheets, per-frame PNGs (including partial and transparent frames) and precise timing JSON. Ordinary named-art groups keep the old 250-asset paging. The simulated canvas test compresses large mock image payloads to avoid mistaking uncompressed test RGBA for actual PNG file sizes; native image hashes and decoded mock bytes remain independently checked.

- `node v2/test-dw-event-art.mjs --rom-dir /path/to/local/roms`: 713 observed combat-frame hashes, 28 acquisition-art hashes, all 231 sheet hashes and frame timings, anchored multi-row/partial frames, palette-source and malformed-input regression, revision rejection and ROM immutability.
- `node v2/test-dw-art.mjs --rom-dir /path/to/local/roms`: unchanged 808 earlier enemy, item label and Necrosaro-stage references.
- `node v2/test-hub-rom-art.mjs /path/to/dw1.nes /path/to/dw2.nes /path/to/dw3.nes /path/to/dw4.nes`: all 1,120 named entries rendered, unique valid IDs and exact input-revision checks.
- `node v2/test-explorer-ui.mjs --rom-dir /path/to/local/roms --games dw1,dw2,dw3,dw4`: simulated selection, timing playback/restore, PNG exports, Bigger Art handoff and exhaustive multi-range ZIP checks for every clip and both frame scales. Actual browser scheduling is not a measured native timing assertion.

No ROMs, captured screenshots, save states, game art, reference emulator binaries or third-party renderer code are distributed. This branch-only version increment is for development cache separation. Commercial distribution of Forge remains separate from the rights to distribute the extracted game art.

## Remaining combat roster, named native spells, critical hits and transformation motion — development 2.1.27

This branch-only pass adds 557 named timed event clips; the four-game catalog now has 1,677 named entries and 788 combat/event clips. Every ordinary battle record across the four cartridges has at least one independently observed combat effect or flee event. This is coverage of the battle roster, **not** a claim that each possible attack, spell, critical-hit variation or boss transformation is complete.

| Cartridge | Battle records with an observed event | Boss-classified records | Combat/event clips | Combat frame references | Acquisition art | All named entries |
|---|---:|---:|---:|---:|---:|---:|
| I | 40/40 | 5/5 | 40 | 80 | 4 | 132 |
| II | 82/82 | 5/5 | 152 | 473 | 5 | 314 |
| III | 138/139 | 11/11 | 242 | 1,097 | 11 | 529 |
| IV | 193/194 | 19/19 | 354 | 984 | 8 | 702 |
| Total | 453/455 | 40/40 | 788 | 2,634 | 28 | 1,677 |

III's Ortega (135) and IV's special shopkeeper record (173) remain verified static artwork, but were not treated as ordinary opponents. II Metal Babble (66) and III Metal Slime (49) were observed fleeing, not returning to a stable damage pose; their native visible-to-transparent transition is preserved with a one-video-frame boundary and a transparent terminal state. No hit animation is substituted for those two enemies.

### Native reference method and newly identified spell/critical events

- All previously untested ordinary battle records in II–IV were exercised on revision-pinned private ROMs using the native encounter initialization and stronger-party RAM-only fixtures described in earlier passes. The native battle engine ran with normal controller inputs for up to 800 video frames per replay; retries used different controller delays and party stats. Cartridge bytes were never edited. Full normal poses were matched against the earlier independent static-art SHA-256 records. Partial-layer, translated, hidden and grayscale frames were checked against native PPU/OAM/palette state and actual RGB framebuffer pixels; HUD and battle dialogue are excluded from the artwork crop.
- Additional III spells confirmed by the native cast messages: Blazemost, Bounce, Chaos, Defeat, Defence, Explodet, Firebal, Firebane, IceBolt, Increase, Infermost, RobMagic, Sleep, Slow, Snowblast, Snowstorm and StopSpell. IV: Blaze, Blazemore, Blazemost, Blizzard, Chaos, Defeat, Defence, Explodet, Firebal, Firebane, Firevolt, Healall, Healus, Healusall, IceBolt, Increase, Infermore, Infermost, Sleep, StopSpell, Transform and the Staff of Thunder item-use effect. These flash events are distinct named observations, not assertions of unique spell designs. III uses the verified immediate palette operand; IV adds the observed native palette indices 0x12, 0x14, 0x20, 0x26 and 0x28 alongside 0x10. The native reference replay checked the uniform 256×240 framebuffer on every on-state and checked the sampled palette RAM pattern; measured eight single-frame pulses are exported as overlay swatches rather than fabricated projectiles or game screenshots. Eleven additional II grayscale clips preserve the PPU grayscale mask; individual named spells were not attributed without a corresponding native message.
- II Green Dragon and IV Esturk critical-hit clips were identified from actual battle text in independently replayed controller-delay trials. The associated native damage-blink sequence was then matched to the original ROM-derived isolated enemy, including the partial layer states in II. These are verified critical-hit contexts, not evidence of a distinct critical-only visual routine. III critical-hit playback remains unverified; controller-delay trials did not produce a confirmed native critical message.
- This is a controlled native FCEUmm reference session, not a natural start-to-credits playthrough or a REA UI session. Metadata stores ROM source locations, placement selectors, palette references, frame durations and hashes; no screenshots, raw tile bytes, saves, ROMs or reference-emulator binaries are shipped.

### Necrosaro timed transformations

All seven native transformation routines were independently invoked on the initialized cartridge checkpoint, and their unique changing video states were captured until the original routine returned. Existing seven settled artwork references remain unchanged. A new renderer reuses the original cartridge stream reader, including the uniquely matched native transitional palette at payload 0x504d3, and maintains a common per-phase anchor. Only exact source-matched frames in consecutive native ranges are exported; phases with unknown intermediate CHR writes are explicitly partial. No interpolated pixels, timing or gaps are fabricated.

| Native phase | Unique sampled video states | Unique states in exported segments | Segment count | Native routine return (video frames) | Coverage |
|---|---:|---:|---:|---:|---|
| 1 | 65 | 0 | 0 | 77 | Settled artwork only |
| 2 | 65 | 0 | 0 | 78 | Settled artwork only |
| 3 | 64 | 3 | 1 | 79 | Partial |
| 4 | 28 | 28 | 2 | 941 | Complete visible-state timeline |
| 5 | 161 | 31 | 3 | 694 | Partial |
| 6 | 338 | 52 | 7 | 1,078 | Partial |
| 7 | 74 | 74 | 10 | 808 | Complete visible-state timeline |

The 23 bounded segments contain 201 aligned frame references, counting repeated boundary frames needed to join consecutive segments. The exported JSON identifies phase, segment, observed start/end and native return, and whether the complete phase is available. Final settled state holds are not assigned invented durations. The Forge preview explicitly identifies partial phases. The segment sheets fit the existing 320×320 limit and preserve native alpha, background and sprite layering.

### Regression scope

- node v2/test-dw-event-art.mjs --rom-dir /path/to/local/roms: 2,634 native combat frame hashes, 28 acquisition hashes, 788 sheets and their recorded timelines; all ordinary battle records covered; contiguous phase 4/7 segment boundaries, native source checks, exact revision rejection and ROM immutability.
- node v2/test-dw-art.mjs --rom-dir /path/to/local/roms: unchanged 808 earlier static native enemy, item-label and settled transformation reference hashes.
- node v2/test-hub-rom-art.mjs /path/to/dw1.nes /path/to/dw2.nes /path/to/dw3.nes /path/to/dw4.nes: render 1,677 integrated assets, unique IDs, exact revision rejection and cartridge input immutability.
- node v2/test-explorer-ui.mjs --rom-dir /path/to/local/roms --games dw2,dw3,dw4 --animation-only: independent simulated 1x/8x frame and sheet ZIP checks across every animation range; no real-browser scheduling assertion. Omit --animation-only to also exercise native selection, sheet playback/restoration, individual PNG export and Bigger Art handoff.
- Existing ROM and artwork workflows remain separate; unrecognized revisions still use manual exploration. No production change, merge, publish, or art bundle is implied by this development version.

## Complete Necrosaro transformation phases and III critical-hit replay — development 2.1.28

This pass completes the seven separately invoked Necrosaro native transformation-effect timelines and adds a message-confirmed III critical-hit clip. The total catalog is **1,734 named assets, 845 combat/event clips, 3,410 frame references, and 28 item-acquisition references**. The 453 ordinary battle records and 40 boss records remain covered; the two special noncombat records retain their static artwork.

| Cartridge | Combat/event clips | Combat-state references | All named entries |
|---|---:|---:|---:|
| I | 40 | 80 | 132 |
| II | 152 | 473 | 314 |
| III | 243 | 1,104 | 530 |
| IV | 410 | 1,753 | 758 |
| Total | 845 | 3,410 | 1,734 |

### Native mask, sprite-priority and alpha verification

The previously unresolved tiles were not additional undocumented sprite drawings. Native CHR-RAM observations established that the transformation routine uses a changing 8×8 mask, applying either the mask or its complement to both bitplanes of a ROM-sourced tile. All changed tiles were matched to an independently observed unmasked/exact source in the **same CHR slot**, with source placement/flip metadata. Eleven native cycles each toggle 64 positions, observed frame by frame. Forge now reconstructs those masks from the observed position order and step count; no image pixel bytes or captured game assets are stored. The runtime preserves correct source orientation, background transparency, and OAM priority, evaluates the first eight sprites per NES scanline (including transparent or offscreen-X entries), and respects a higher-priority sprite behind the background. This corrects the first reveal of phase 5, where the mask sprite sometimes lies beyond the eighth sprite on its scanline.

The cartridge routines were replayed from the same initialized reference checkpoint. Native return frames and all earlier visually changing RGB states matched the original independent FCEUmm capture. A second pass sampled changing PPU state as well as framebuffer RGB. This matters because an opaque black pixel can be indistinguishable from the black backdrop in an RGB screenshot; the actual PPU can still change the exported alpha. All **974 unique per-phase PPU states** were matched against original source tiles, the native framebuffer, palette and sprite evaluation. Deduplication of anchored RGBA instead of RGB alone retains 103 additional transparent/opaque state changes; all 898 unique per-phase artwork states are now included. The final trimmed RGBA of every phase independently matches the corresponding previously verified settled-stage hash, including phase 6's last mask update at native return.

| Native phase | Unique RGB states | Unique checked PPU states | Unique anchored RGBA states | Segments | Native return (video frames) |
|---|---:|---:|---:|---:|---:|
| 1 | 65 | 71 | 65 | 6 | 77 |
| 2 | 65 | 72 | 65 | 6 | 78 |
| 3 | 64 | 69 | 64 | 4 | 79 |
| 4 | 28 | 38 | 28 | 2 | 941 |
| 5 | 161 | 185 | 167 | 12 | 694 |
| 6 | 338 | 449 | 430 | 39 | 1,078 |
| 7 | 74 | 90 | 79 | 10 | 808 |

All phases are complete within the controlled native routine; this is not an uninterrupted natural boss fight with intervening battle-turn timings. The 79 bounded sheets include 970 frame-reference records (including repeated boundary/overlapping frames). Exports include the native screen-coordinate origin, phase/segment, observed start and end, complete phase flag, terminal segment flag, and the independently measured final hold through native return. No hold downstream of the routine return is inferred. A **Play full phase** control plays all contiguous segments in order, with the measured terminal hold, while preserving the existing sheet, individual effect playback, ROM Explorer ZIP, and Bigger Art workflows. Browser playback is approximate; the integer frame counts in exported JSON are exact to the tested native replay.

### Dragon Warrior III critical-hit confirmation

A longer normal-controller replay from the original Green Dragon encounter (record 124) produced the native critical-hit message at video frame 972. A reinforcement was visible to the right; the extracted clip isolates the previously verified Green Dragon bounds. Its actual partial-layer blink began at 1037 and returned to its visible normal state at 1071. Seven aligned frame references and the measured non-looping timeline were verified. The controlled private fixture periodically restored test-party HP to keep replaying rounds; original combat and enemy logic, ROM revision and source artwork were unmodified. This establishes critical-hit contexts for II, III and IV, not an exhaustive list of separate attack variants, nor evidence that critical hits have unique artwork in every game.

### Regression

- Run test-dw-event-art.mjs with --rom-dir against all four private NES cartridges: 3,410 native combat-frame hashes; 845 sheet/timeline hashes; 28 acquisition hashes; all seven phases' segment continuity, final settled-state hashes, mask tracks, exact revision rejection and ROM immutability.
- Run test-dw-art.mjs and test-hub-rom-art.mjs against the same cartridges: 808 unchanged static native reference hashes and all 1,734 integrated assets, unique validated IDs and cartridge integrity.
- Run test-explorer-ui.mjs with --rom-dir and --games dw4 --phase-only: all seven full-phase simulated playbacks, exact scheduled native durations, terminal artwork and sheet restoration; use --animation-only --phase-zip 1,2,3,4,5,6,7 to exhaustively verify the transformation-range ZIPs and their 1x/8x artwork, timeline and coordinate metadata. The normal exhaustive animation-range test remains available.
- Existing five-game routing/native regression, Zelda enemy pose, Metroid enemy/boss and Super Metroid boss tests remain independent. No production site, main branch, ROM, artwork library, or release was modified. Reference work ran in FCEUmm with private ROMs and controlled native checkpoints, not in REA's UI. No reference emulator code, ROMs, game-art bytes, saves or images are shipped.

## Native spell-by-enemy expansion and complete DWII shop inventory acquisition — development 2.1.29

This pass adds **110 named assets**: 85 additional independently observed named spell/action clips and 25 II acquisition-message crops. The catalog now contains **1,844 named assets, 930 combat/event clips, 3,580 combat-frame references and 53 acquisition references**. All prior ordinary enemy and boss record coverage, critical-hit contexts and seven complete Necrosaro transformation phases remain intact.

| Cartridge | Combat/event clips | Named spell/action contexts | Combat frame references | Acquisition artwork | All named entries |
|---|---:|---:|---:|---:|---:|
| I | 40 | — | 80 | 4 | 132 |
| II | 168 | 37 | 505 | 30 | 355 |
| III | 275 | 50 | 1,168 | 11 | 562 |
| IV | 447 | 60 | 1,827 | 8 | 795 |
| Total | 930 | 147 | 3,580 | 53 | 1,844 |

### Spell names and native effect evidence

The private FCEUmm reference replays exercised 410 previously initialized native encounter checkpoints across II–IV (81, 137 and 192 respectively). Native controller menu inputs were replayed for up to 1,600 video frames; the latter part of longer trials periodically restored controlled test-party HP to permit additional rounds, without modifying the enemy properties, battle routines or cartridge. The renderer keeps precise native timings, PPU grayscale masks and uniform-screen palette samples. The original frame hashes and independent captures verify the actual pixels. Spell names come from native battle-message glyph IDs immediately before/after the effect, not from a guessed AI or spell list. Reinforcement casts were attributed only to identifiable original battle records; II's isolated grayscale art is additionally verified against the target monster's previous static reference and all captured state changes during the pulse. The original 21 II grayscale sequences were independently re-replayed on their exact controller schedules to verify the actual spell names and each timed grayscale-on/off transition. Twenty generic labels now have a native spell name; the existing Hargon Explodet label and all legacy asset export IDs remain preserved.

- **II:** 37 named spell/monster contexts across 11 different spells. In addition to already observed Sleep, Surround, Defence, Firebane, Defeat, Increase, Stopspell and Explodet, the new native cast observations include Heal, Firebal and Healall. Sixteen additional verified contexts include actual Malroth Healall, Healer Heal, Bazuzu Firebane/Explodet and other enemy-specific cast messages. A shared grayscale presentation is not a unique sprite design.
- **III:** 50 named spell/monster contexts spanning 24 distinct observed spell names; 32 new contexts include Blaze, Beat, Heal, Healus, Healall and Healmore as well as additional casters for previously supported spells.
- **IV:** 60 named spell/item/special-action contexts spanning 28 action names (26 spell names, Staff of Thunder item use, freezing waves special action); 37 new contexts include Beat, Blaze, Healmore, Sleepmore, Snowstorm, and actual Master Malice/Esturk freezing-waves messages. The flash samples were validated against the complete uniform native framebuffer and native palette RAM on every on-state.

The animation JSON carries the observed action name and action kind; existing spell presentations remain their actual native grayscale or solid-color viewport effects, not invented projectiles or artwork. This is observed spell-context coverage, not a claim that all theoretical enemy AI choices, player spells or spell outcomes have been exercised.

### II native shop acquisitions

The cartridge's 19 six-slot shop rows at payload 0x19f8a and the original 16-bit item price table at 0x19ffc were independently identified by tracing the actual merchant's read routine. All 26 distinct buyable item IDs are covered. The two initial Midenhall herbs already had ordinary-controller purchase references. The additional 24 items were purchased in a controlled fixture selecting alternative **valid original shop row indices** at the native shop initialization; this did not replace shop goods, prices, names or the actual purchase code. Merchant location/greeting is from the initialized Midenhall checkpoint, so these are not claims that each shop was visited naturally in the world. The original purchase process ran with actual controller inputs and source ROM table values, with private party gold set to 60,000 (65,535 for the 65,000-gold Mink Coat). Each transaction independently confirmed all of:

- Original cartridge shop row/slot and item ID, exact ROM-listed price, actual gold debit, and the item added to the original party inventory.
- Actual native confirmation text from the screen, with every live glyph matched to the original cartridge's font and the normalized RGBA crop independently hashed. The shop renderer rejects mismatched original table/price pointers even before composing text.
- Jailor's Key (item 57): original concealed tool-shop slot in row 17, native secret-offer dialogue, confirmation and 2,000-gold deduction. The subsequent confirmation purchases the actual key rather than treating a blank menu row as nonexistent.
- The native Lottery Ticket bonus (item 51) was awarded alongside a verified purchase, confirmed by the additional inventory entry and native bonus-message crop. It is an acquisition, not a distinct buyable shop listing.

These are native acquisition-message art crops, not stand-alone item icons. The existing chest and gold art and all earlier labels remain available. III/IV's additional shop/quest acquisitions beyond the earlier verified samples remain to be expanded, as do II nonshop quest/source acquisitions.

### Regression

- test-dw-event-art.mjs against four exact local cartridges: 3,580 combat-frame hashes, 930 sheet/timeline hashes, 53 acquisition-art hashes, all 26 original II buyable IDs, all 147 named action contexts, prior grayscale export IDs, source-row/price mismatch rejection, seven terminal transformation-art checks and ROM immutability.
- test-dw-art.mjs and test-hub-rom-art.mjs: 808 previous static native hashes and 1,844 integrated named assets.
- test-explorer-ui.mjs with --rom-dir /path/to/local/roms --games dw2 --purchase-only: all 25 new acquisition selections, 1x/8x PNG, item category ZIP, displayed price and Bigger Art handoff. With --animation-only --spell-zip, per-game II/III/IV tests verify each named action's sheets, frame ZIPs at both scales, action metadata and measured timings. DWIV --phase-only rechecks seven full transformation previews.
- Existing original five-game routing and native synthetic tests are retained. Production, main, release assets, and Cloudflare are unchanged. Only original Forge decoder code, ROM-relative selectors, timing and verification metadata are stored. No ROM, captured image, save state, emulator binary/source or extracted sprite pixels are distributed.

## Dragon Warrior IV spell casts in development 2.1.30

ROM Explorer adds 43 caster/spell combinations across 38 enemies. Seven spell names appear for the first time in the IV flash catalog, including Bounce and Ironize from Spectet, Sap from Ducksbill, SpeedUp from Pixie, Heal from Healer, Surround from Orc and Infernos from Conjurer. IV now has 103 named spell, item and special-action flashes among 490 combat/event clips. Its 838 entries bring the four-game catalog to 1,887.

Each new entry has a complete native cast message identifying the caster and spell. The USA cartridge produced eight single-frame full-screen fills separated by normal frames for each of these casts. For every on-frame, the native replay checks all 61,440 displayed pixels and the active palette entries. The reference records give the native encounter selector, graphics record, message frame, effect boundaries and normalized frame/sheet hashes. The exported transparent frame represents the inactive overlay. The ZIP carries the full viewport dimensions and original NTSC timing.

Reproduce the native check with an unstripped FCEUmm build at fb919fb and the revision-checked local cartridge:

```sh
python -B tests/dw-art/verify-necrosaro-native.py --core /path/to/fceumm_libretro.so --rom /path/to/dw4.nes --spell-flashes
```

The fixture reaches the overworld using the original startup sequence, selects native encounters, and replenishes Ragnar's HP in emulated memory to permit additional rounds. The game chooses its actions and runs its own battle and display code. This covers observed enemy casts. Player-cast spells and other enemy choices still require separate replays.

The cartridge regressions checked 1,913 IV combat-frame hashes, eight acquisition-art hashes, all 490 timed sheets and all seven settled Necrosaro transformations. Across I–IV, all 1,887 named entries rendered. The simulated ROM Explorer ZIP check exported all 103 named IV action clips once, comparing their frame and sheet exports at 1× and 8×. In Chromium, Spectet's Ironize was selected, played and exported from the ordinary ROM Explorer controls.

## Player spell casts and enemy actions in development 2.1.31

Dragon Warrior IV gained 100 cartridge-verified clips. The catalog contains 590 combat/event clips and 938 named entries. The four Dragon Warrior games together have 1,987 entries.

| New coverage | Clips | What the export shows |
|---|---:|---|
| Player spell casts | 66 | Cast flashes for 52 spell names. Hero has 18 clips, and Cristo, Nara, Mara and Brey have 12 each. Each ZIP records the player character ID and name. |
| Additional enemy spell casts | 6 | Chameleon Humanoid using Heal, Demonite using Explodet, Ouphnest using Upper, Phantom Messenger using Sap and Beat, and Maskan using Infermore. |
| Enemy damage reactions | 21 | The on-screen shake when a named enemy action damages Ragnar. These include fireball, freezing wind, scorching gas, violent blaze, blizzard and Roric's Boomerang. |
| Enemy escapes | 7 | The last visible frame and first empty frame for Metal Slime, Metal Babble, King Metal, Kordra, Monjar, Mad Clown and Baby Salamand. |

**Native replay.** The existing `--spell-flashes` command above now replays 143 cases, including all 100 additions. It starts from the game's original overworld setup. For player trials, it fills a temporary party record for the selected caster, enables one battle spell and supplies HP and MP. Controller inputs select Spell, the spell and any requested target. The Hero's fixture name is A in native dialogue. Thordain was cast with Hero, Cristo, Nara and Mara present with MP. The fixture uses the original encounter, menu, spell and display routines. Background on the character record format is available in the [DWIV save-state reference](https://www.world-of-nintendo.com/faqs/nes/dragon_warrior_4_save_s.shtml).

The verifier reads the caster and spell from live battle-text tiles and checks each frame of the 256×240 cast flash against the native framebuffer and palette. The transparent frame in the export represents normal gameplay between fills. The spell clips cover the casting flash. Revive on a living target and one observed Chance roll, for example, establish the flash without establishing every possible spell outcome.

For the 21 damage reactions, the native action message, actual damage value and aligned enemy crop are checked on the same controller replay. Each crop matches its visible, up or left reference throughout the 33-frame shake. For an escape, the last visible pose matches the existing cartridge artwork and the next native frame is empty at the same position. The verifier checks another 15 frames to confirm that disappearance. The export ends on the hidden frame.

**Remaining observations.** Poison Lizard's poison gas, Bebanbar's sweet breath, Necrodain's Sword of Lethargy, called reinforcements and Impostor's post-Transform appearance are examples with native battle text but without a verified separate animation for the outcome in this pass. The full enemy action and outcome matrix remains open.

Cartridge regressions matched 2,134 IV combat-frame hashes, eight acquisition hashes, all 590 timed sheets, and the existing settled Necrosaro references. The full ROM Explorer regression exported all 590 IV combat clips exactly once across 97 ZIP ranges and compared their sheets, frames and timing metadata. Chromium exercised Hero's Thordain, Mara's Blaze, Demonite's Explodet, Roric's Boomerang and King Metal fleeing through ROM Explorer. The downloaded native and 8× PNGs and timing JSON for those five clips matched the fixtures.

## Enemy battle outcomes in development 2.1.32

Nine clips cover five enemy actions on the US NES cartridge. In ROM Explorer, open Dragon Warrior IV and select **Combat animations**. Each exported animation records the origin of its crop in the 256 × 240 battle display, its NTSC frame durations and its final pose.

| Enemy action | Clips | Observed result |
|---|---:|---|
| Poison Lizard’s poison gas | 2 | On success the status line changes to PO and holds after the message clears. A dodge displays the two-line breath message. |
| Bebanbar’s sweet breath | 2 | The status line shows SL for 32 frames, then returns to its original display as Ragnar wakes. A separate replay shows the dodge message. |
| Necrodain’s Sword of Lethargy | 2 | One use puts Ragnar to sleep. The resisted use displays the mist message, clears it and displays the resistance message. |
| Troglodyte reinforcements | 2 | B appears to the right of the caller. In a later round B calls C into the vacant position on the left. The caller stays visible through each arrival. |
| Impostor’s Transform | 1 | After the cast flash, the cloud expands in three steps. The enemy field clears for five frames. Ragnar’s double appears, four sparks fade, and the double holds. This replay covers Ragnar as the target. |

The native replay command with `--spell-flashes` checks 152 cases. The nine new cases replay the original battle routines and match the message and every video frame in each exported crop, followed by a final-pose check. The status and resistance cases also check that the enemy field stays still. The Transform replay checks the battle record change from `0x7e` to `0xf6`. Forge reads the font, enemy art, cloud tiles and enlarged character pose from the supplied cartridge. The references contain hashes, screen positions and timing.

Real-cartridge regressions matched 2,162 combat-frame references and all 599 timed Dragon Warrior IV sheets. All nine new clips played in Chromium, and the downloaded sheets, individual frames at 1× and 8×, and timing JSON matched their references.

## Impostor’s party doubles in development 2.1.33

Dragon Warrior IV has 607 combat clips and 955 named entries. In **ROM Explorer → Combat animations**, select an **Impostor — Transform** outcome to see the cloud expand, the original enemy disappear and the copied character settle. The existing Ragnar clip keeps its export ID and pixels.

| Target | Enemy battle record | Artwork used by the double |
|---|---|---|
| Hero, male | `0xf0` | Male Hero pose |
| Cristo | `0xf1` | Cristo pose |
| Nara | `0xf2` | Nara pose |
| Mara | `0xf3` | Mara pose |
| Brey | `0xf4` | Brey pose |
| Taloon | `0xf5` | Taloon pose, mirrored upper-right tile |
| Ragnar | `0xf6` | Ragnar pose |
| Alena | `0xf7` | Alena pose, mirrored upper-right tile |
| Hero, female | `0xf8` | Female Hero pose |

The native replay fixture places one target in the active party and selects the Impostor encounter. The Hero is named A in both trials. The female Hero fixture uses the appearance flag observed after selecting Female on the original new-quest screen. The ROM chooses when to cast Transform and draws the result. In all eight added trials the verifier checks the shape-change message, the new enemy record, each frame in the 48 × 56 crop, a 25-frame settled hold, and the later battle message naming the double.

The battle renderer doubles both dimensions of the character tiles. Mara’s observed large-cloud stage lasts four frames. The other eight observed versions last three. Timing and palette come from each replay. Coverage here is for the permanent party.

## Reinforcements and guard arrivals in development 2.1.34

Dragon Warrior IV has 639 combat/event clips and 987 named entries. The 32 new clips cover 23 calling enemy records. In **ROM Explorer → Combat animations**, select the caller by name. Each arrival export identifies the caller, the arriving monster, the crop’s position on the battle screen and the timing in NTSC video frames.

| Outcome | Clips | Observations |
|---|---:|---|
| An ally answers a reinforcement call | 25 | Includes separate B, C and D arrivals for both Maskan and Leaping Maskan. |
| An ally comes to help while the caller is on guard | 3 | Arrop, Grislysaber and Mantam each gain a second member of their own species. |
| A call ends without an arrival | 4 | Sea Worm, Viceter, Guzzle Ray and Leaping Maskan display “But nothing happens.” The verifier checks the message and the stationary enemy field. |

### Calls answered by another species

| Caller | Ally that appears |
|---|---|
| Rogue Knight | Healer |
| Conjurer | Thevro and, on a separate call in the same fight, Healer |
| Dragonpup | Butterfly Dragon |
| Phantom Messenger and Skullknight | Phantom Knight |
| Ryvern and Green Dragon | Podokesaur |
| Ryvernlord | Bharack |
| Saroknight | Chillanodon |
| Master Necrodain | Rogue Wisper |

The native verifier reads the battle message and enemy group records, then compares the crop against the emulator framebuffer for every frame through the settled hold. On mixed-species calls where the battle window only says “appears,” the new group record and the complete sprite identify the ally. Dragonpup’s Butterfly Dragon, for example, takes three video frames to appear. The partial frames use the visible cartridge tile placements and keep the completed sprite’s position. The Slime reinforcement trial uses battle record 169.

Run the existing native replay command with `--spell-flashes` to include these encounters. The fixtures store sprite IDs, observed placements, battle messages and hashes. Forge decodes the artwork from the supplied cartridge.

## King Slime formation in development 2.1.35

In **ROM Explorer → Combat animations**, select any **Slime — King Slime formation** part and choose **Play full phase**. The 20 sheets fit the editor’s 320-pixel limit. Full playback keeps the same 184 × 88 battle area across all sheets. Each animation JSON includes the sheet’s native screen origin and the common playback bounds. Six separate clips cover Slime-C through Slime-H answering calls. With the existing Slime-B arrival, the sequence accounts for all seven reinforcements.

The US NES replay starts with calling Slime record 169. After eight are on screen, the ROM moves them into a stack, compresses them and draws King Slime. The battle group temporarily clears before switching to record 112. The verifier identifies the result by the battle record and settled artwork. The final native dialogue in this encounter reads “Turns into Slime.”

| Replay event | NTSC frame |
|---|---:|
| The battle window announces the Slimes | 1015 |
| First visible movement | 1052 |
| Old battle group clears | 1184 |
| King Slime battle record appears | 1225 |
| Crown and body begin to appear | 1228 |
| Last spark clears | 1241 |
| Battle commands return | 1278 |

The phase takes 263 video frames and has 138 distinct visible states. The last 37 frames hold the settled King Slime. The renderer decodes the normal, jumping and compressed poses and the spark tiles from the cartridge. It preserves the native sprite order and eight-sprite scanline limit while the actors overlap.

The native replay checks every frame against both the segment crop and the full battle area. The full-phase UI test checks the displayed pixels and delays across segment boundaries. To repeat it with a local cartridge, run `node v2/test-explorer-ui.mjs --rom-dir <rom-directory> --games dw4 --phase-only --phase-zip king-slime`. The native replay is included in the existing `--spell-flashes` command. Dragon Warrior IV now has 665 combat/event entries and 1,013 named entries.

## Mist, fear and post-Transform actions in development 2.1.36

Nine new clips bring Dragon Warrior IV to 674 combat/event entries and 1,022 named entries. The US cartridge replay checks each frame of each clip and its battle message.

| Enemy | Verified outcome |
|---|---|
| Spite Spirit | The party summons mysterious mists. A separate roar makes Ragnar cower and then freeze in fear. |
| Noctabat | Eerie mists engulf the area. |
| Infurnus Shadow | Ragnar resists the shrieking roar. |
| Saroknight | The Sphere of Silence has no effect on Ragnar. |
| Bisonbear and Leaonar | Bisonbear takes a deep breath. Leaonar builds up power. Each has its own preparation clip. |
| Impostor | After Transform, Ragnar’s Double lands a six-point hit in one turn and Ragnar evades an attack in another. |

The eight battle-text clips read their glyphs from the local ROM and preserve the native line timing. The enemy field stays still during those eight sequences. For the hit, the replay follows the encounter from Impostor to the transformed enemy record and checks the double’s two-pixel shake, including each three-frame hold. The six damage points belong to this replay. The normal test commands above include all nine clips.

## Linguar split and enemy breath actions in development 2.1.37

In **ROM Explorer → Combat animations**, open **Linguar — Split (part 1)** and choose **Play full phase**. The US cartridge first shows two Linguar. On alternating video frames their images shift right, with the rightmost image clipped at the NES screen edge. A third Linguar appears at frame 408 of the encounter replay and a fourth at frame 466. The full sequence runs for 215 NTSC frames from the split announcement to the command window. Its 21 linked sheets fit the editor, and each sheet can also be exported individually.

| Additional clip | Native result in the verified encounter |
|---|---|
| Mantam party’s raging blaze | All three Mantam move during the damage shake. Ragnar takes 35 damage. |
| Esturk’s eerie lights | Esturk acts while asleep. Ragnar takes 51 damage and the enemy field shakes. |
| Archbison’s scorching breath | One clip captures the paralysis indicator in Ragnar’s status panel. A separate clip shows the dodge message. |

The Esturk references preserve 348 opaque black pixels identified in the native pattern tables and palettes. These pixels share the framebuffer color of the transparent backdrop.

The local-cartridge replay checks every displayed split frame against the battle field and each new action against its observed crop. The UI test checks all split frames and their timing in full-phase playback. Run it with `node v2/test-explorer-ui.mjs --rom-dir <rom-directory> --games dw4 --phase-only --phase-zip linguar-split`. Dragon Warrior IV has 699 combat/event entries and 1,047 named entries in this development build.

## Impostor attacks after Transform and breath outcomes in development 2.1.38

Eight new Impostor clips follow the native battle from the Transform announcement to a later attack by the double. Together with Ragnar, the damage shakes cover both Hero appearances, Cristo, Nara, Mara, Brey, Taloon and Alena. Transform and the later attack now read the same character tiles and palettes from the local cartridge. The replay verifies the transformed record, attack message, damage message and display crop on every shake frame. The Hero’s save-file name in the test is A.

| Enemy | Poison gas | Sweet breath |
|---|---|---|
| Savnuck | Poisoned and dodged | |
| Green Dragon | Poisoned | |
| Fury Face | Dodged | Asleep and dodged |
| Fairy Dragon, Guardian and Man-Eater Chest | | Asleep and dodged for each enemy |
| Noctabat | | Dodged |

The thirteen breath clips start at the attacker’s announcement. Each checks the observed delay to the HUD status change or two-line dodge message and the stationary enemy field. Two additional encounters announced Alchemist and Guardsman while selecting graphics records cataloged as Rogue Knight and Shopkeeper. Those encounters are excluded from these counts. Dragon Warrior IV now has 720 combat/event entries and 1,068 named entries.

## Encounter selectors, Staff of Thunder and freezing waves in development 2.1.39

The US cartridge maps **195 encounter selectors (0–194)** to **194 graphics records (0–193)**. Selectors 187 and 190 both map to graphic 171. The selector map begins at PRG payload offset `0x532D5` and ends immediately before `0x53398`. All offsets here exclude the iNES header. The next 25 bytes select the graphics bank with one bit per graphics record. The cartridge handles six exceptional bank choices before consulting those bits. Forge now reads those banks from the cartridge and checks selectors on the new clips.

| Selector | Observed byte offset | Result in the US cartridge replay |
|---|---|---|
| 70 | `0x5331B` | Rogue Knight, graphic 20 |
| 173 | `0x53382` | Item shop, graphic 173 |
| 194 | `0x53397` | Bakor, graphic 193, last valid selector |
| 204 | `0x533A1` | Forced Alchemist encounter reads bank flags with value 20 |
| 206 | `0x533A3` | Forced Guardsman encounter reads bank flags with value 173 |

The banked CPU reader at `$FF7B` returned each observed byte from its mapped PRG address. Bank 20's code indexes the selector table at `$9F11` and the separate bank flags at `$9F53`. The out-of-range trials explain the previous name mismatch. They provide no valid enemy-to-graphics mapping for either NPC. Every cataloged native replay now checks its selector and expected graphic before entering battle. To reproduce the five control trials, add `--encounter-bounds` to the native verifier command above.

| Actor | New combat clips |
|---|---|
| Karon | The Staff of Thunder’s three-line lightning-bolt message and the two-pixel damage shake when Ragnar takes 27 damage in this replay. |
| Master Malice and Esturk | A separate freezing-wave clip for each actor shows the blinding-lights message, the pause as it clears and the message that the spell effect wears off. The native message rows and timing differ between encounters. |

The native verifier checks the existing yellow staff flash and both white wave flashes in the same encounters as their new outcomes. Each of the four new animation exports records its encounter selector and graphics record. Dragon Warrior IV has 724 combat/event entries and 1,072 named entries in this build.

## Physical status attacks, Chaos and Sacrifice in development 2.1.40

Sixteen enemy attacks change Ragnar’s status panel. Each clip starts at the attacker’s announcement. The first status update appears nine to eleven NTSC frames later. The Giant Bantam clip also captures Ragnar waking up 32 frames after falling asleep.

| Status | Verified attackers |
|---|---|
| Poison | Demon Toadstool, Poison Arrop, Crested Viper, Ryvern |
| Sleep | Giant Bantam, Arrop, Chameleon Humanoid, Vampdog, Jumbat |
| Paralysis | Ouphnest, Demighoul, Hambalba, Pit Viper, Spite Spirit-B, Zapangler, Zappersaber |

Mystic Doll’s Chaos changes Ragnar’s HUD to CF. Three further clips show subsequent turns in that encounter. Ragnar can display the Copper Sword discard message, stand dazed, or brandish a weapon, fall and take two damage. The discard clip verifies the displayed message. The native replay checks the cast and confusion message before each follow-up.

Bomb Crag’s Sacrifice fills the screen with NES palette index `$2A` for eight alternating frames. The status clip shows the HUD turning red (`$26`), its HP counter updating from 900 to zero and its status changing to DE one frame later. In this controlled replay the HP fixture stops at frame 3748, before the flash or cast. The verifier reads zero HP from the party record at frame 3790, the HUD updates at frames 3827 and 3828, and the death message appears in full at frame 3879. The source glyphs and native timings are preserved in the export.

The 22 new clips bring Dragon Warrior IV to 746 combat/event entries and 1,094 named entries. The native verifier and the ROM Explorer export tests include every new clip.

## Enemy spell outcomes in development 2.1.41

The US cartridge produced 38 additional caster-specific clips across seven spells. Each clip begins when the full cast announcement appears. Its replay checks the caster and result in the live battle text, the encounter selector, the pixels in every frame of the exported region, and the stationary enemy field.

| Spell | Observed outcomes | Clips |
|---|---|---:|
| Beat | Two lethal casts and three resisted casts | 5 |
| Defeat | Three lethal casts and three resisted casts | 6 |
| Sleep | Two sleep status changes and three resisted casts | 5 |
| Sleepmore | Three sleep status changes and two resisted casts | 5 |
| Surround | Four mirage status changes and two resisted casts | 6 |
| Chaos | Chaos Hopper confusion and four resisted casts | 5 |
| StopSpell | Six resisted casts | 6 |

Resisted casts preserve the result message at its observed position below the caster announcement, including the two-line death-spell message. Successful status clips show Ragnar’s SL, SR or CF status. In the five lethal casts, the HUD turns red four NTSC frames after the announcement, shows zero HP 49 frames later, and switches to DE on the following frame. The timed HP support for the controlled encounter ends before the cast. The replay independently checks zero HP in the party record when the result message appears and when the HUD reaches DE.

These clips bring the Dragon Warrior IV catalog to 784 combat/event entries and 1,132 named entries.

## Stat, healing and protection spells in development 2.1.42

These 31 caster-specific clips show the result text after the cast announcement. The verified region includes the native line breaks, pauses between rows, final hold and clear. The enemy field remains stationary throughout the sampled result text, including Spectet’s Bounce and Ironize messages.

| Spells | Clips | Result shown on the US ROM |
|---|---:|---|
| Defence and Sap | 14 | Nine casts lower Ragnar’s displayed Defense Power by 7 or 14 points. Five casts display the resistance message. |
| Upper and Increase | 7 | Seven named casters receive defense increases ranging from 22 to 240 points in these encounters. |
| SpeedUp | 1 | Pixie’s Agility increases by 15 points. |
| Heal, Healall, Healus and Healusall | 7 | Each message names the caster whose wounds heal. The ROM does not display a recovery amount. |
| Bounce and Ironize | 2 | Spectet’s radiant wall and ironization each produce a two-line result that holds for 47 NTSC frames. |

The native replay checks the battle record on every frame from just before the announcement through the result. It follows Ragnar’s defense, the active enemy’s defense, agility or HP, and Spectet’s relevant status flags. Across the seven healing encounters the enemy recovered 7 to 29 HP. The five resisted casts left Ragnar’s defense unchanged.

The catalog now contains 815 Dragon Warrior IV combat/event clips and 1,163 named entries.

## Enemy casts with insufficient MP in development 2.1.43

The US cartridge produced 26 caster/spell pairs across 23 enemies and 19 spells. In each replay, the full cast announcement precedes the result by 22 NTSC frames. The result appears one or two rows below the announcement’s first line, depending on where the caster’s name and spell wrap. It stays visible for 17 frames in 25 encounters and 22 frames for Troubadour’s Healus in the recorded input sequence.

The replay checks the native cast announcement, the result text, every frame in the cropped message region, and the active enemy’s MP through the final blank hold. Nineteen attempts had zero MP available. Seven attempts had 2, 3 or 6 MP remaining. All 26 preserved the caster’s MP balance. Each fixture records its encounter selector, input phase, screen coordinates, MP value, frame counts and pixel hashes. The Dragon Warrior IV catalog now contains 841 combat/event clips and 1,189 named entries.
