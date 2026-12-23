# MathMagic asset manifest

Every file under `assets/` is listed here with where it came from and its license. Licenses were checked
in the packs themselves (each pack's `LICENSE.txt` is kept next to its files). No ripped or commercial assets.

## Final assets (from third-party packs)

| Asset | Files in the project | Source | License | Attribution |
|---|---|---|---|---|
| KayKit Adventurers Character Pack 2.0 (FREE), by Kay Lousberg | `assets/models/heroes/*`: six heroes (Mage, Knight, Ranger, Barbarian, Rogue, Hooded Rogue) and the shared `Rig_Medium` animations (`Rig_Medium_General.glb`, `Rig_Medium_MovementBasic.glb`) | Supplied by the project owner (`KayKit_Adventurers_2.0_FREE.zip`); https://kaylousberg.itch.io/kaykit-adventurers | CC0 1.0 (`heroes/LICENSE.txt`) | Not required. Credited anyway: "Kay Lousberg, www.kaylousberg.com" |
| Kenney Mini Forest 1.0, by Kenney | `assets/models/kenney_forest/*`: floating grass platform, wooden deck (the lift), tall and small pines, plants, grass patches, tent, ladder, rope fence, stumps, rocks; one shared `Textures/colormap.png` | Supplied by the project owner (`kenney_mini-forest_1.0.zip`); https://kenney.nl/assets | CC0 1.0 (`kenney_forest/LICENSE.txt`) | Not required. Credited anyway: "Kenney, www.kenney.nl" |
| Ultimate Stylized Nature Pack (May 2022), by Quaternius | `assets/models/nature/*`: 6 bushes, 5 flower clumps, 2 grass tufts, 3 plants (`.gltf` + `.bin`), textures shared in `nature/textures/` at 512 px | Supplied by the project owner as `AllModels.blend` (its texture paths name this pack); converted with `tools/mathmagic/nature.py`; https://quaternius.com/packs/ultimatestylizednature.html | CC0 1.0, per the pack page (`nature/LICENSE.txt`) | Not required. Credited anyway: "Quaternius" |
| KayKit Medieval Hexagon Pack 1.0, by Kay Lousberg | `assets/models/hexagon/*` (hex tiles for ground and sea, trees, rocks, hills, mountains, clouds, houses, windmill, well, tower, tent, fence, flags, barrel, crate, sack; one shared atlas `hexagons_medieval.png`) | https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0 | CC0 1.0 | Not required. Credited anyway |
| KayKit Dungeon Remastered 1.0, by Kay Lousberg | `assets/models/dungeon/*` (gold chest, column, pillar, lit torch, banner) | https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0 | CC0 1.0 | Not required. Credited anyway |
| Particle Pack, by Kenney | `assets/particles/*.png`: six particle textures (sparkle, twinkle, glow, magic, smoke, dirt) used by `Fx`; the heart icon in `assets/ui/icons/heart.png` | https://opengameart.org/content/particle-pack-80-sprites (uploaded by Kenney); converted by `tools/mathmagic/kenney.py`: the brightness becomes the alpha, shrunk from 512 to 128 px | CC0 1.0 (`particles/LICENSE.txt`) | Not required. Credited anyway: "Kenney, www.kenney.nl" |
| Game Icons, by Kenney | `assets/ui/icons/*.png`: pause, settings, map, back, play, restart, hint, locked, hero, shop (white, 100 px, tinted by the theme) | https://opengameart.org/content/game-icons (uploaded by Kenney); copied by `tools/mathmagic/kenney.py` | CC0 1.0 (`ui/icons/LICENSE.txt`) | Not required. Credited anyway |
| UI Pack, by Kenney | `assets/ui/stars/star.png`, `star_empty.png` (a finished and an unfinished level, the star over the chest) | https://opengameart.org/content/ui-pack (uploaded by Kenney); copied by `tools/mathmagic/kenney.py` | CC0 1.0 (`ui/stars/LICENSE.txt`) | Not required. Credited anyway |
| Platformer Kit, by Kenney | `assets/models/kenney_platformer/jewel.glb` (the magic gems, recoloured pink), `platform.glb` (the old wooden planks of the broken bridges) | https://opengameart.org/content/platformer-kit (uploaded by Kenney); copied as they are by `tools/mathmagic/kenney.py`. Its glTF files leave out metallicFactor (read as metal), so `Art.kenney()` gives each surface a matte material of its colour | CC0 1.0 (`kenney_platformer/LICENSE.txt`) | Not required. Credited anyway |
| Golos Text, by The Golos Text Project Authors | `assets/fonts/GolosText.ttf` (Latin, Cyrillic, Romanian diacritics) | https://github.com/googlefonts/golos-text (copied from `godot/pins`) | SIL Open Font License 1.1 | License kept in `assets/fonts/OFL-GolosText.txt` |
| DejaVu Sans (13-glyph subset: ● ◆ ♥ ♡ ✦ ★ ☆ ◀ ▶ ! ? −) | `assets/fonts/Symbols.ttf` | https://dejavu-fonts.github.io/, cut with `pyftsubset` from the system font | Bitstream Vera / DejaVu license (free, redistributable) | License kept in `assets/fonts/LICENSE-DejaVu.txt` |

KayKit and Kenney Mini Forest are both flat-shaded pastel low-poly with one small color atlas per pack, so
they sit together without a style clash (checked side by side in renders before use). The Quaternius plants
are textured, so they are used only as small ground decor (bushes behind the path, flowers and grass in
front), where the extra detail reads as richness rather than a different style. Only the files listed
are copied; the rest of each pack (weapons, the Kenney archer) is not in the project. The KayKit Adventurers
1.0 Mage used by the first version was replaced by the 2.0 heroes and removed.

## Original assets (made for this game)

| Asset | Files | How | License |
|---|---|---|---|
| Sound effects (23) and the music loop | `assets/audio/*.wav` | Synthesized by `tools/mathmagic/sounds.py` (numpy): tones, sweeps and filtered noise | CC0, part of this repository |
| Counting stones, gate bars and rune plate, the stone slabs and empty spots of the bridges, energy machine and meter, lift, rune crystals, Stone Guardian's eyes, core and shield, warning rings | built in code (`scripts/`) from Godot primitive meshes | Original | Same as the code |
| The Stone Guardian | `scripts/bosses/stone_guardian.gd` assembles it from the hexagon pack's rocks and mountain plus primitives | Original design | Same as the code |
| Shop items: hats, capes, friends | `scripts/world/outfit.gd`: hats and the cloud are primitives, capes are the heroes' own capes recoloured, the pebble is the hexagon pack's rock and the gem sprite the Platformer Kit's jewel, both with eyes | Original | Same as the code |
| The Crystal Guardian | the same script with `kind = "crystal"`: the same rocks in other tints, with prism crystals grown on the head and shoulders | Original design | Same as the code |
| The Island of Multiplication | levels 6–10 use the packs above and no new files; its sunset look is colours in `LevelEnvironment.THEMES`. The posts and coloured spots of the bridges of spans are primitives (`grid_bridge_puzzle.gd`) | Original | Same as the code |
| UI theme, buttons, counting view, HUD, menus | `scripts/ui/*` | Drawn in code; the icons, hearts and stars on them are the Kenney sprites above | Same as the code |

## Placeholder geometry

These pieces are code-built primitives that do their job and read clearly, but are not modeled art yet.
Replacing one means swapping the mesh in its script; the puzzle logic does not depend on the look.

- gate bars and rune plate (`gate_puzzle.gd`), the stone slabs the child adds to a bridge (`bridge_puzzle.gd`)
- energy machine body, crystal and meter (`energy_puzzle.gd`), lift deck (`lift.gd`)
- rune pedestals and light beams (`boss_rune.gd`), the Guardian's shield bubble and warning rings
- sign posts (`sign_post.gd`): the Platformer Kit sign is too small a board for a line of text

Not used from the supplied `AllModels.blend`: its trees (birch, maple, pine, palm, "normal", dead) and rocks.
Their textures were not packed into the file (only paths to the author's own disk), so they render blank; the
birches do have textures, but their yellow foliage clashes with the island's teal trees. With the original
pack's texture files, `tools/mathmagic/nature.py` can export the trees too.

Replaced by pack models since the first version: the floating platforms (now Kenney islands, `ground.gd`
style "island") and the lift deck (Kenney wooden deck).

## Not used

Sources checked but not used: Quaternius (its downloads go through Google Drive), OpenGameArt and itch.io
(not needed). Kenney's site was blocked by the build network; its Mini Forest pack came as a supplied file, and
the Particle Pack, Game Icons, UI Pack and Platformer Kit were taken from Kenney's own uploads on OpenGameArt (CC0 on the pages
and in each zip's `License.txt`).
