#!/usr/bin/env python3
"""MathMagic: copies the few sprites and models the game uses out of four Kenney packs (CC0), straight from
their zips.

    python3 -I tools/mathmagic/kenney.py kenney_particlePack.zip Kenney_gameIcons.zip kenney_ui-pack.zip \
        kenney_platformerKit_0.zip

The packs (as uploaded by Kenney to OpenGameArt): Particle Pack, Game Icons, UI Pack, Platformer Kit. Which zip
is which is told by its name. Output, with each pack's licence next to its files:
  godot/mathmagic/assets/particles/<name>.png  particle textures: Kenney draws them white on black with no alpha,
                                                so the brightness becomes the alpha and the colour is set to white
                                                (Godot tints them); shrunk from 512 to 128 px
  godot/mathmagic/assets/ui/icons/<name>.png   white icons (Game Icons, 2x = 100 px) plus the heart from the
                                                particle pack, tinted in the game
  godot/mathmagic/assets/ui/stars/<name>.png   the gold star and the empty star of the UI Pack
  godot/mathmagic/assets/models/kenney_platformer/<name>.glb  Platformer Kit models, as they are (flat colours,
                                                no textures; each sits in a 1 x 1 cell from its corner)
Needs Pillow.
"""
import io
import os
import sys
import zipfile

from PIL import Image

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../godot/mathmagic/assets"))

# game name -> file in the pack
PARTICLES = {
    "sparkle": "PNG/star_07.png",  # a four-point star with a soft core: the default burst
    "twinkle": "PNG/star_04.png",  # a thin four-point star: confetti and the "use me" hint
    "glow": "PNG/circle_05.png",   # a soft round dot: water drops and flashes
    "magic": "PNG/magic_05.png",   # a star with a halo: runes and the Guardian's shield
    "smoke": "PNG/smoke_04.png",   # a dust puff: the Guardian's slam
    "dirt": "PNG/dirt_02.png",     # stone crumbs: rocks breaking
}
PARTICLE_SIZE = 128
ICONS = {
    "pause": "PNG/White/2x/pause.png",
    "settings": "PNG/White/2x/gear.png",
    "map": "PNG/White/2x/menuGrid.png",
    "back": "PNG/White/2x/arrowLeft.png",
    "play": "PNG/White/2x/right.png",
    "restart": "PNG/White/2x/return.png",
    "hint": "PNG/White/2x/question.png",
    "locked": "PNG/White/2x/locked.png",
    "hero": "PNG/White/2x/singleplayer.png",
    "shop": "PNG/White/2x/shoppingBasket.png",
}
HEART = "PNG/symbol_01.png"  # from the particle pack
ICON_SIZE = 100
MODELS = ["jewel", "platform"]  # the gems; the old planks of the broken bridges
STARS = {
    "star": "PNG/Yellow/Double/star.png",
    "star_empty": "PNG/Grey/Double/star_outline_depth.png",
}


def white_from_brightness(im: Image.Image, size: int) -> Image.Image:
    """Kenney's particles are light on black without alpha: brightness -> alpha, colour -> white."""
    a = im.convert("L")
    if a.size != (size, size):
        a = a.resize((size, size), Image.LANCZOS)
    out = Image.new("RGBA", a.size, (255, 255, 255, 0))
    out.putalpha(a)
    return out


def read(z: zipfile.ZipFile, name: str) -> Image.Image:
    return Image.open(io.BytesIO(z.read(name)))


def licence(z: zipfile.ZipFile, folder: str) -> None:
    name = next(n for n in z.namelist() if os.path.basename(n).lower() == "license.txt")
    with open(os.path.join(folder, "LICENSE.txt"), "wb") as f:
        f.write(z.read(name))


def save(im: Image.Image, path: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, optimize=True)
    print(os.path.relpath(path, ROOT), im.size)


def main(zips: list[str]) -> None:
    packs = {}
    for p in zips:
        low = os.path.basename(p).lower()
        key = ("particles" if "particle" in low else "icons" if "icon" in low else "platformer" if "platformer" in low
               else "ui" if "ui" in low else None)
        if key is None:
            sys.exit("unknown pack: " + p)
        packs[key] = zipfile.ZipFile(p)
    if set(packs) != {"particles", "icons", "ui", "platformer"}:
        sys.exit("need the Particle Pack, Game Icons, UI Pack and Platformer Kit zips")

    z = packs["particles"]
    folder = os.path.join(ROOT, "particles")
    for name, src in PARTICLES.items():
        save(white_from_brightness(read(z, src), PARTICLE_SIZE), os.path.join(folder, name + ".png"))
    licence(z, folder)

    folder = os.path.join(ROOT, "ui", "icons")
    z = packs["icons"]
    for name, src in ICONS.items():
        im = read(z, src).convert("RGBA")
        if im.size != (ICON_SIZE, ICON_SIZE):
            im = im.resize((ICON_SIZE, ICON_SIZE), Image.LANCZOS)
        save(im, os.path.join(folder, name + ".png"))
    licence(z, folder)
    # the heart is a soft white sprite in the particle pack; tighten it to its shape and keep it as an icon
    # the heart is shaded (lit from the top) on black: a solid alpha from its shape, the shading kept as lightness
    lum = read(packs["particles"], HEART).convert("L")
    top = lum.getextrema()[1] or 1
    shade = lum.point(lambda v: int(255 * (0.6 + 0.4 * v / top)))
    heart = Image.merge("RGBA", (shade, shade, shade, lum.point(lambda v: min(255, v * 8))))
    heart = heart.crop(heart.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    side = max(heart.size)
    sq = Image.new("RGBA", (side, side), (255, 255, 255, 0))
    sq.paste(heart, ((side - heart.width) // 2, (side - heart.height) // 2))
    save(sq.resize((ICON_SIZE, ICON_SIZE), Image.LANCZOS), os.path.join(folder, "heart.png"))

    folder = os.path.join(ROOT, "ui", "stars")
    z = packs["ui"]
    for name, src in STARS.items():
        save(read(z, src).convert("RGBA"), os.path.join(folder, name + ".png"))
    licence(z, folder)

    folder = os.path.join(ROOT, "models", "kenney_platformer")
    os.makedirs(folder, exist_ok=True)
    z = packs["platformer"]
    for name in MODELS:
        path = os.path.join(folder, name + ".glb")
        with open(path, "wb") as f:
            f.write(z.read("Models/GLTF format/%s.glb" % name))
        print(os.path.relpath(path, ROOT))
    licence(z, folder)


if __name__ == "__main__":
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    main(sys.argv[1:])
