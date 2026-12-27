# Asset log

No entry, no asset.

| File | Name | Maker | Link | Licence | Date | Changes made |
|---|---|---|---|---|---|---|
| `assets/icons/*.png` | Vaultfall icon | Made for this game | None | Own work | 27 Dec 2026 | None |
| `assets/models/hero.bin`, `hero.webp`, `hero-glow.webp` | Universal Base Characters, Standard: Superhero Male, and the Simple Parted hair | Quaternius | https://quaternius.com/packs/universalbasecharacters.html | CC0 1.0 | 27 Dec 2026 | Cut to 7,419 triangles, fingers joined to the hands, original suit painted by our own script |
| `assets/models/hero.bin` (movement) | Universal Animation Library 1, Standard | Quaternius | https://quaternius.com/packs/universalanimationlibrary.html | CC0 1.0 | 27 Dec 2026 | Seven clips: idle, jog, cast idle, cast, cross punch, roll, chest hit |
| `assets/models/hero.bin` (movement) | Universal Animation Library 2, Standard | Quaternius | https://quaternius.com/packs/universalanimationlibrary2.html | CC0 1.0 | 27 Dec 2026 | Two clips: overhand throw, ninja landing |
| `assets/models/swarmer.bin`, `shooter.bin`, `bruiser.bin` | Cyberpunk Game Kit: 2 Legs, Flying Gun and Large enemies | Quaternius | https://quaternius.com/packs/cyberpunkgamekit.html | CC0 1.0 | 27 Dec 2026 | Cut to 1,500 triangles or fewer, recoloured, movements stored as pictures |
| `assets/models/vault.bin`, `floor.webp` | Ultimate Modular Sci-Fi Pack | Quaternius | https://quaternius.com/packs/ultimatemodularscifi.html | CC0 1.0 | 27 Dec 2026 | 23 pieces, simplified and recoloured; floor tiles photographed from above |

Effects, markers, health bars and sounds are made in code, and so are the marks, wreckage, alarm lamps, fire and steam in the rooms, the boilers, presses, booths and stacks of crates, and the cages, lockers and shelves in the later missions. So is the ship's cabin, apart from its walls and crates, which are Vault pieces. The ship's crew and the people you rescue are the hero model from the table, repainted when the game runs, with hair, clothes and tools made in code. The same goes for the Warden Breaker, the Support drone and the Shieldbearer's shield; the Shieldbearer's body is the Bruiser model from the table, made smaller, and the elite is the same model made bigger.

**Where the copies came from.** The maker's site could not be reached from the build machine, so the files came from public GitHub copies: the characters and animations from `NafisRayan/animate-rigged-humanoid-no-blender` (complete packs, with Quaternius's own CC0 licence files), and the robots and Vault pieces from `trebeljahr/quaternius-showcase`. The licence was read on the maker's own pages on 27 December 2026.

**Watch for:** newer Quaternius packs use the Quaternius Asset License, which does not allow the files to be passed on. This repository is public, so check each pack's own page for CC0 before using it.

## Code from others

| File | Name | Link | Licence |
|---|---|---|---|
| `vendor/three-0.187.0.min.js` | Three.js 0.187.0, including its BufferGeometryUtils | https://threejs.org | MIT, see `vendor/three-LICENSE.txt` |
