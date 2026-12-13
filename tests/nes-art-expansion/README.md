# Rando Forge — NES expansion validation (development only)

The original five-game ROM-editing paths are unchanged. This extends the PR #32 catalog for all seventeen additional NES games with direct, read-only cartridge layouts; the entries are generated from the user's local matching ROM. No ROMs, image pixels, emulator save states, or external emulator code are part of these additions.

| Game | Baseline catalog | Added direct layouts | Current catalog |
|---|---:|---:|---:|
| Mega Man | 6 | 6 | 12 |
| Mega Man II | 8 | 14 | 22 |
| Mega Man III | 8 | 12 | 20 |
| Mega Man IV | 8 | 13 | 21 |
| Mega Man V | 8 | 11 | 19 |
| Mega Man VI | 8 | 11 | 19 |
| Blaster Master | 2 | 8 | 10 |
| Castlevania | 2 | 9 | 11 |
| Castlevania II | 21 | 6 | 27 |
| Castlevania III | 2 | 8 | 10 |
| The Guardian Legend | 21 | 5 | 26 |
| Crystalis | 1 | 9 | 10 |
| Dragon Warrior | 3 | 3 | 6 |
| Dragon Warrior II | 3 | 5 | 8 |
| Dragon Warrior III | 2 | 3 | 5 |
| Dragon Warrior IV | 3 | 2 | 5 |
| Final Fantasy | 17 | 8 | 25 |
| **Total** | **123** | **133** | **256** |

## Reference method and limits

Actual matched cartridges were played with normal controller inputs. JSNES 1.2.1 supplied most of the observations, and a separate local FCEUmm reference build (fb919fb, not shipped) supplied Castlevania III and Dragon Warrior III/IV. Live OAM, active pattern-table bytes, tile flips, palette indices, positions and ordering were used to isolate each pose. The independent raw tile search and renderer matched the resulting normalized RGBA digests and dimensions. The reference hashes are in the existing Forge NES display palette; this is not a measurement of monitor color calibration, background occlusion, sprite-scanline limits or full gameplay. Crystalis has a scanline-split playfield; its frame-end sprite-enable flag was not representative of the visible actor, so the visible actors were checked against the framebuffer. Final Fantasy's Imp is a 32x32 background assembly independently checked against native framebuffer RGB before alpha/palette normalization.

The reconstructed catalog includes 40 Robot Master stage-intro body poses, covering every selectable Robot Master in Mega Man II through VI. The new 36 poses are also independently replayed from standard stage selection using controller inputs in the optional reference replay test. Mega Man IV's two pinned payloads were each checked: all 13 layouts match both actual revisions and the seven new stage-intro routes have matching live replay results on the alternate revision. Confirmed additional artwork includes Stage 1 zombie and wall-candle poses in Castlevania I; an equipped dagger HUD display (not a pickup), a wall candle in Castlevania III, town resident poses in Crystalis, NPC poses in Dragon Warrior I/II, additional Blaster Master airborne poses and Guardian Legend drone/effect artwork. Generic labels are used when specific enemy identity is not established. One overlapping group, unmatched tiles and duplicate crops were deliberately excluded. Named entries are not complete rosters, boss battle animations or complete game coverage.

## Tests

- `node v2/test-nes-art-expansion.mjs` — catalog, metadata and routing, rejects unsupported payloads.
- `node v2/test-nes-art-expansion.mjs --rom-dir /path/to/local/roms` — 133 exact reference comparisons, 13 alternate-revision comparisons, render isolation, trainer wrappers, mapper/header rejection, tamper rejection and unchanged input. Files named mm1.nes through mm6.nes, cv1.nes through cv3.nes, bm.nes, glr.nes, crys.nes, dw1.nes through dw4.nes and ff1.nes. Optional mm4-alt.nes and unsupported cv1-alt.nes.
- `node v2/test-nes-intro-reference.mjs --rom-dir /path/to/local/roms` — independently replays 36 new boss intro observations plus seven alternate-revision observations. The palettes are normalized to Forge colors before digest comparison.
- `node v2/test-hub-rom-art.mjs <local cartridge paths...>` — existing and new integrated named entries, IDs and nonblank output. `node v2/test-explorer-ui.mjs --rom-dir /path/to/local/roms` — actual local cartridges through simulated DOM, preview, 1x/8x canvas content, category ZIP and Bigger art handoff. The latter also expects the eight SNES files described in the SNES readme. It uses canvas doubles and does not claim actual browser PNG encoding.

The previous unsynced local phase was reconstructed from new cartridge observations; the counts in this document are the current branch's results, not cumulative claims across vanished scratch files. Existing emulator-backed artwork is retained, not modified to add another dependency. The new layout renderer needs no emulator. Aseprite remains a reference only. Before commercial distribution, audit license terms for existing bundled emulation cores, game preview artwork and fonts separately. The code reads locally supplied game data and does not convey redistribution rights to game artwork.

## Further expansion: Final Fantasy and Dragon Warrior

The current catalog adds 29 independently matched OAM layouts for Dragon Warrior I–IV (six, six, nine and eight respectively) beyond the table above, plus 123 additional Final Fantasy battle entries from the new native formation reader. The 17 NES profiles now expose 408 integrated named entries. The fixed NES artwork-layout test checks 162 distinct direct layouts and 13 alternate-revision checks, while the separate Final Fantasy reader covers 128 enemy IDs and 124 distinct battle images (the existing Imp remains registered once). See [Final Fantasy battle reader validation](../ff1-battle-art/README.md). Dragon Warrior additions are protagonist and NPC movement poses, not verified battle enemy rosters.
