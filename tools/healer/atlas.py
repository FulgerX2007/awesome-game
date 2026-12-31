"""Packs the sprites of art/healer/processed into the one picture the browser game loads.

    python3 tools/healer/atlas.py      writes web/healer/atlas.webp and web/healer/atlas.js

Sizes are in units of the game world. A frame is [x, y, w, h, foot x, foot y, units per pixel].
"""
import json
import os

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SRC = os.path.join(ROOT, 'art', 'healer', 'processed')
SHARP = 3  # pixels per unit: a phone shows about 2.7
MAN, TOWN = 74 / 700, 0.45
SCALE = {
    **{f'healer_{v}': MAN for v in ('side', 'front', 'back')}, **{f'helper_{v}': MAN for v in ('marta', 'ana', 'luca', 'toma', 'til', 'agata')},
    **{f'person_0{i}_{v}': 0.137 for i in (1, 2, 3, 4) for v in ('sick', 'well')},
    **{f'herb_0{i}': 20 / 320 for i in range(1, 6)}, **{f'potion_0{i}': 22 / 300 for i in range(1, 6)}, **{f'garden_0{i}': 0.32 for i in range(1, 6)},
    'bed_made': 0.45, 'bed_unmade': 0.45, 'cauldron': 0.44, 'stall_potions': 0.5, 'bookcase': 0.33, 'cabinet': 0.33,
    'garden_empty': 0.32, **{f'garden_0{i}_half': 0.32 for i in range(1, 6)}, **{'lost_' + n: 0.12 for n in ('knife', 'music_box', 'book', 'keys', 'flute')},
    **{'cat_' + n: 0.125 for n in ('walk_1', 'walk_2', 'sit', 'sleep')}, 'supper': 0.21,
    **{'good_' + n: 0.088 for n in ('wheat', 'flour', 'bread', 'veg', 'soup')}, **{f'field_{n}{v}': 0.32 for n in ('wheat', 'veg') for v in ('', '_half', '_empty')},
    **{f'garden_0{i}{v}': 0.32 for i in (6, 7, 8) for v in ('', '_half', '_empty')}, **{f'herb_0{i}': 0.075 for i in (6, 7, 8)}, **{f'potion_0{i}': 22 / 300 for i in (6, 7, 8)}, 'lost_horn': 0.12, 'beacon': 0.4, 'beacon_lit': 0.4,
    **{f'folk_{n}': 0.137 for n in ('miller', 'baker', 'trader', 'ranger', 'ruta', 'berg')}, **{f'face_{n}': 0.4 for n in ('miller', 'baker', 'trader', 'ranger', 'ruta', 'berg')}, 'pine': 0.52, 'pine_snow': 0.52,
    **{n: TOWN for n in ('barn_moss', 'cottage_moss', 'hut', 'hut_ruin', 'cottage_snow', 'townhouse_snow', 'barn_snow')}, 'tree_snow': 0.52, 'tree_autumn': 0.52,
    'market_stall': 0.5, 'market_stall_ruin': 0.5, 'banner': 0.45, 'fence': 0.4,
    **{b + v: TOWN for b in ('infirmary', 'cottage', 'townhouse', 'bakery', 'barn', 'mill', 'greenhouse') for v in ('', '_ruin')}, 'chapel': 0.5, 'chapel_ruin': 0.5,
    'tree_green': 0.52, 'tree_bare': 0.52, 'tree_blossom': 0.55, 'bush_green': 0.4, 'bush_violet': 0.4, 'rock_small': 0.4, 'rock_large': 0.4,
    'well': 0.58, 'fountain': 0.68, 'lamp': 0.5, 'barrels': 0.36, 'signpost': 0.42, 'pillar_left': 0.62, 'pillar_right': 0.62,
    **{'face_' + n: 0.4 for n in ('healer', 'marta', 'ana', 'luca', 'toma', 'til', 'agata')},
}


def sprite(name, info):
    if name.startswith('pillar'):
        img = Image.open(os.path.join(SRC, 'sprites', 'gate.png'))
        w = img.width
        img = img.crop((0, 0, 78, img.height) if name.endswith('left') else (w - 74, 0, w, img.height))
        return img, (img.width // 2, img.height - 10)
    img = Image.open(os.path.join(SRC, 'sprites', name + '.png'))
    foot = info[name].get('foot', [img.width // 2, img.height])
    if name == 'cauldron':  # the game makes its own steam, in the colour of the brew
        img = img.crop((0, 56, img.width, img.height))
        img.paste((0, 0, 0, 0), (52, 0, 112, 2))
        foot = [foot[0], foot[1] - 56]
    return img, foot


def main():
    info = json.load(open(os.path.join(SRC, 'coordinates.json')))['sprites']
    ready = []
    for name, unit in SCALE.items():
        img, foot = sprite(name, info)
        k = min(1, unit * SHARP) if not name.startswith('face') else 0.4
        size = (max(1, round(img.width * k)), max(1, round(img.height * k)))
        # Premultiplied while shrinking, or the edges pick up colour from the empty pixels.
        small = img.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
        ready.append((name, small, foot[0] * k, foot[1] * k, unit / k))
    ready.sort(key=lambda r: -r[1].height)
    width, x, y, row, frames, places = 2048, 0, 0, 0, {}, []
    for name, img, fx, fy, unit in ready:
        if x + img.width + 2 > width:
            x, y, row = 0, y + row + 2, 0
        places.append((img, x, y))
        frames[name] = [x, y, img.width, img.height, round(fx, 1), round(fy, 1), round(unit, 4)]
        x, row = x + img.width + 2, max(row, img.height)
    sheet = Image.new('RGBA', (width, y + row))
    for img, px, py in places:
        sheet.paste(img, (px, py))
    sheet.save(os.path.join(ROOT, 'web', 'healer', 'atlas.webp'), quality=88, alpha_quality=95, method=6)
    with open(os.path.join(ROOT, 'web', 'healer', 'atlas.js'), 'w') as f:
        f.write("'use strict';\n// Made by tools/healer/atlas.py: [x, y, w, h, foot x, foot y, units per pixel].\nself.HealerAtlas = {\n")
        f.writelines(f'  {n}: {json.dumps(v)},\n' for n, v in frames.items())
        f.write('};\n')
    # Six ground textures side by side; the game cuts them apart again to repeat each.
    names = ('15_floor_warm', '16_floor_cold', '17_grass', '18_cobbles', '19_path', '20_water', '25_forest', '26_bog', '27_snow')
    # Each lies in a cell of 544 with its own edge repeated around it, or compression lets the neighbours in.
    ground = Image.new('RGB', (544 * 3, 544 * 3))
    for i, n in enumerate(names):
        t = Image.open(os.path.join(SRC, '..', 'drawn', n + '.png')).convert('RGB')
        wide = Image.new('RGB', (3072, 3072))
        for k in range(9):
            wide.paste(t, (k % 3 * 1024, k // 3 * 1024))
        ground.paste(wide.crop((992, 992, 2080, 2080)).resize((544, 544), Image.LANCZOS), (i % 3 * 544, i // 3 * 544))
    ground.save(os.path.join(ROOT, 'web', 'healer', 'ground.webp'), quality=90, method=6)
    print('ground', os.path.getsize(os.path.join(ROOT, 'web', 'healer', 'ground.webp')) // 1024, 'KB')
    print(sheet.size, os.path.getsize(os.path.join(ROOT, 'web', 'healer', 'atlas.webp')) // 1024, 'KB')


if __name__ == '__main__':
    main()
