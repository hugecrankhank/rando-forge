# Dragon Warrior artwork evidence

The USA Dragon Warrior payload revision is checked by the existing Forge SHA-256 gate before these fixed-layout readers run. No ROMs, captured artwork, external decoder source or emulator binaries are added by this expansion.

## Dragon Warrior I

- All 40 original monster IDs were exercised independently in the game's native battle initializer on a local user-supplied cartridge, after ordinary startup and movement. The fixture harness set the requested monster ID and entered the original battle renderer, not the Forge parser. This is controlled rendering coverage, not a complete playthrough.
- The 39 ordinary forms were compared against the game's OAM layout, CHR and palette state. The final Dragonlord form requires its native background tiles and attributes in addition to sprite composition. Transparent pixels are normalized to RGBA using Forge's established NES palette; the reference records store only dimensions and hashes. The five boss-classified records include both Dragonlord forms (some also appear as normal encounters).
- All 36 original item/equipment menu-name records were decoded from the cartridge's two name segments and checked against original menu font tiles and palette observed in the running game. This includes one special menu entry (Secret Passage), not a physical item. Long labels wrap at the original segment boundary. These are native label artwork, not standalone item icons, and not individually observed item pickup scenes.
- Existing character and town art remains present (12 entries). Integrated total: 88 entries.
- Run `node v2/test-dw-art.mjs --rom-dir /path/to/local/roms` with `dw1.nes` in that directory. Without a ROM the test validates reference metadata only. The actual ROM test compares all 76 independent reference hashes, checks revision rejection, source immutability and integration counts.

The direct decoder is original Forge implementation using the cartridge layout. Public factual reference for the Dragon Warrior memory map: https://datacrystal.tcrf.net/wiki/Dragon_Warrior:ROM_map . Native code is executed solely during local validation, never as a new Forge runtime dependency. Commercial distribution of Forge does not itself grant rights to distribute extracted game artwork or ROMs.
