"""Cuts the sheets of «The Healer» into sprites. The sheets themselves are never written to.

    python3 tools/healer/slice.py PACK check     contact sheets and coordinates, nothing is cut
    python3 tools/healer/slice.py PACK cut       the same, then processed/sprites and processed/tiles
    python3 tools/healer/slice.py PACK drawn     cuts only the sheets of art/healer/drawn, much quicker

PACK is the unpacked The_Healer_Asset_Pack. Needs numpy, scipy, pillow. Boxes were set by hand from the shapes found
on each sheet (x0, y0, x1, y1); a box is only a frame, the real edge comes from the alpha.
"""
import hashlib
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

import masks

HERE = os.path.dirname(os.path.abspath(__file__))
PAD = 6
SHEETS = {
    '02_healer_turnaround.png': {'healer_side': (260, 10, 706, 720), 'healer_front': (848, 10, 1312, 720), 'healer_back': (1456, 10, 1914, 720)},
    '03_helpers.png': {'helper_marta': (46, 50, 409, 700), 'helper_ana': (414, 50, 715, 700), 'helper_luca': (722, 85, 1114, 700),
                       'helper_toma': (1118, 28, 1452, 700), 'helper_til': (1468, 45, 1792, 700), 'helper_agata': (1793, 62, 2146, 700)},
    '05_people_before_after.png': {
        'person_01_sick': (55, 12, 382, 480), 'person_02_sick': (420, 20, 725, 480), 'person_03_sick': (776, 12, 1080, 480), 'person_04_sick': (1126, 14, 1470, 482),
        'person_01_well': (70, 476, 374, 1019), 'person_02_well': (434, 500, 714, 1018), 'person_03_well': (762, 484, 1118, 1018), 'person_04_well': (1150, 505, 1496, 1018)},
    '06_herbs_potions_gardens.png': {
        'herb_01': (12, 38, 345, 362), 'herb_02': (346, 50, 634, 362), 'herb_03': (644, 12, 939, 365), 'herb_04': (939, 14, 1226, 365), 'herb_05': (1214, 22, 1518, 365),
        **{f'potion_0{i + 1}': (x, 372, x + 256, 682) for i, x in enumerate((38, 342, 642, 945, 1245))},
        'garden_01': (14, 700, 323, 988), 'garden_02': (322, 700, 623, 988), 'garden_03': (623, 684, 924, 988), 'garden_04': (923, 690, 1220, 988), 'garden_05': (1219, 688, 1526, 988)},
    # Only what no other sheet has.
    '07_props_reference.png': {'bed_made': (798, 28, 946, 210), 'bed_unmade': (965, 28, 1112, 210), 'cauldron': (1125, 3, 1289, 210),
                               'stall_potions': (598, 644, 812, 818), 'bridge': (770, 844, 936, 997), 'bookcase': (801, 223, 942, 404), 'cabinet': (965, 230, 1120, 392)},
    '08_town.png': {
        'cottage': (10, 9, 292, 239), 'cottage_ruin': (291, 22, 535, 238), 'townhouse': (539, 1, 789, 246), 'townhouse_ruin': (787, 31, 1010, 244),
        'infirmary_cross': (1015, 10, 1306, 241), 'infirmary_cross_ruin': (1302, 21, 1530, 241), 'chapel': (14, 235, 261, 476), 'chapel_ruin': (260, 247, 523, 476),
        'mill': (546, 245, 762, 472), 'mill_ruin': (772, 254, 972, 474), 'bakery': (996, 244, 1277, 470), 'bakery_ruin': (1276, 278, 1525, 468),
        'market_stall': (16, 485, 270, 657), 'market_stall_ruin': (282, 487, 511, 657), 'greenhouse': (513, 480, 759, 654), 'greenhouse_ruin': (762, 484, 964, 654),
        'barn': (969, 471, 1252, 659), 'barn_ruin': (1257, 477, 1534, 660),
        'tree_green': (8, 655, 186, 827), 'tree_autumn': (186, 654, 350, 826), 'tree_blossom': (354, 657, 497, 824), 'tree_snow': (496, 658, 636, 826), 'tree_bare': (638, 661, 765, 825),
        'bush_green': (776, 698, 888, 787), 'bush_white': (888, 697, 1001, 789), 'bush_violet': (1002, 693, 1114, 792), 'bush_berries': (1116, 696, 1210, 790), 'bush_yellow': (1211, 700, 1300, 790),
        'rock_large': (1300, 698, 1433, 789), 'rock_small': (1433, 709, 1532, 786),
        'gate': (3, 835, 246, 996), 'arch_ruin': (240, 830, 406, 991), 'wall_ivy': (404, 868, 585, 982), 'fence': (587, 881, 762, 969), 'signpost': (771, 841, 870, 991),
        'well': (873, 837, 1009, 993), 'fountain': (1011, 834, 1167, 990), 'lamp': (1164, 814, 1235, 988), 'banner': (1236, 820, 1330, 987), 'barrels': (1327, 848, 1526, 991)},
}
FOLK = ('miller', 'baker', 'trader', 'ranger', 'ruta', 'berg')
# Sheets drawn by draw.cjs and remake.py into art/healer/drawn: clean alpha and even cells, so a cell is simply trimmed. x, y, w, h.
DRAWN = {
    '10_lost_things.png': {f'lost_{n}': (i * 320, 0, 320, 320) for i, n in enumerate(('knife', 'music_box', 'book', 'keys', 'flute'))},
    '11_garden_states.png': {n: (i % 3 * 340, i // 3 * 330, 340, 330) for i, n in enumerate(['garden_empty'] + [f'garden_0{k}_half' for k in range(1, 6)])},
    '12_infirmary.png': {'infirmary': (0, 0, 340, 270), 'infirmary_ruin': (340, 0, 300, 270)},
    '13_cat.png': {n: (i * 400, 0, 400, 400) for i, n in enumerate(('cat_walk_1', 'cat_walk_2', 'cat_sit', 'cat_sleep'))},
    '14_supper.png': {'supper': (0, 0, 1000, 500)},
    '23_goods.png': {f'good_{n}': (i * 320, 0, 320, 320) for i, n in enumerate(('wheat', 'flour', 'bread', 'veg', 'soup'))},
    '24_fields.png': {n: (i * 340, 0, 340, 330) for i, n in enumerate(('field_wheat', 'field_wheat_half', 'field_wheat_empty', 'field_veg', 'field_veg_half', 'field_veg_empty'))},
    '28_wild.png': {n: (i * 340, 0, 340, 330) for i, n in enumerate(f'garden_0{k}{v}' for k in (6, 7, 8) for v in ('', '_half', '_empty'))},
    '29_lands.png': {n: (i * 320, 0, 320, 320) for i, n in enumerate(('herb_06', 'herb_07', 'herb_08', 'lost_horn', 'beacon', 'beacon_lit', 'pine', 'pine_snow'))},
    '30_people.png': {**{f'folk_{n}': (i * 400, 0, 400, 560) for i, n in enumerate(FOLK)}, **{f'face_{n}': (i * 400 + 50, 570, 300, 300) for i, n in enumerate(FOLK)}},
    '31_lands_houses.png': {n: (i * 320, 0, 320, 330) for i, n in enumerate(('barn_moss', 'cottage_moss', 'hut', 'hut_ruin', 'cottage_snow', 'townhouse_snow', 'barn_snow', 'potion_06', 'potion_07', 'potion_08'))},
}
TEXTURES = ('15_floor_warm', '16_floor_cold', '17_grass', '18_cobbles', '19_path', '20_water', '25_forest', '26_bog', '27_snow')
FACES = {'healer': (13, 13), 'marta': (455, 13), 'ana': (898, 13), 'luca': (1341, 13), 'toma': (13, 455), 'til': (455, 455), 'agata': (898, 455), 'cat': (1341, 455)}
FACE = 421
# The frame of 3 px is drawn inside the 384 px cell, so the texture itself is 378 px.
TILES = {'floor_warm': (12, 12), 'floor_cold': (408, 12), 'grass': (804, 12), 'cobbles_night': (12, 408), 'path': (408, 408), 'water': (804, 408)}
CELL, RIM = 384, 3


def contact(img, boxes, path):
    bg = Image.new('RGBA', img.size, (255, 0, 200, 255))
    bg.alpha_composite(img)
    d = ImageDraw.Draw(bg)
    font = ImageFont.load_default(15)
    for name, b in boxes.items():
        d.rectangle(b, outline='yellow', width=2)
        d.text((b[0] + 4, b[1] + 3), name, fill='white', font=font, stroke_width=2, stroke_fill='black')
    bg.convert('RGB').save(path, quality=88)


def seam(t):
    """How the step across the joint of two copies compares with an ordinary step inside the tile: about 1 is seamless."""
    t = t.astype(float)
    side = abs(t[:, 0] - t[:, -1]).mean() / abs(np.diff(t, axis=1)).mean()
    top = abs(t[0] - t[-1]).mean() / abs(np.diff(t, axis=0)).mean()
    return round(float(side), 2), round(float(top), 2)


def sheets(pack, cut, out, info):
    """The sheets of the asset pack."""
    for f in sorted(os.listdir(os.path.join(pack, 'assets'))):
        info['sources'][f] = hashlib.sha256(open(os.path.join(pack, 'assets', f), 'rb').read()).hexdigest()
    for f, boxes in SHEETS.items():
        a = masks.load(pack, f)
        img = Image.fromarray(a.astype(np.uint8))
        contact(img, boxes, os.path.join(out, 'contact', f[:-4] + '.jpg'))
        # Shapes are told apart where they are solid; the soft rim goes to the nearest shape.
        solid, _ = nd.label(a[..., 3] > 60, np.ones((3, 3)))
        far, (iy, ix) = nd.distance_transform_edt(solid == 0, return_indices=True)
        lab = np.where((far <= 14) & (a[..., 3] > 0), solid[iy, ix], 0)
        # Crumbs of the painted background are not part of anything.
        lab[np.isin(lab, np.nonzero(np.bincount(lab.ravel()) < 150)[0])] = 0
        where = [((r[0].start + r[0].stop) / 2, (r[1].start + r[1].stop) / 2) if r else (-1, -1) for r in nd.find_objects(lab)]
        for name, (x0, y0, x1, y1) in boxes.items():
            # Frames of neighbours may overlap: a shape belongs to the box that holds its middle.
            mine = [i + 1 for i, (y, x) in enumerate(where) if x0 <= x < x1 and y0 <= y < y1]
            keep = np.where(np.isin(lab, mine)[..., None], a, 0)
            ys, xs = np.nonzero(keep[..., 3] > 12)
            b = (max(0, xs.min() - PAD), max(0, ys.min() - PAD), min(a.shape[1], xs.max() + 1 + PAD), min(a.shape[0], ys.max() + 1 + PAD))
            part = keep[b[1]:b[3], b[0]:b[2]]
            low = part[..., 3] > 128
            row = low.nonzero()[0].max()
            foot = low[max(0, row - 24):row + 1].any(0).nonzero()[0]
            info['sprites'][name] = {'sheet': f, 'box': [int(v) for v in b], 'size': [int(b[2] - b[0]), int(b[3] - b[1])], 'foot': [int((foot.min() + foot.max()) // 2), int(row + 1)]}
            if cut:
                Image.fromarray(part.astype(np.uint8)).save(os.path.join(out, 'sprites', name + '.png'), optimize=True)
    faces = Image.open(os.path.join(pack, 'assets', '04_faces.png')).convert('RGB')
    boxes = {'face_' + n: (x, y, x + FACE, y + FACE) for n, (x, y) in FACES.items()}
    contact(faces.convert('RGBA'), boxes, os.path.join(out, 'contact', '04_faces.jpg'))
    for name, b in boxes.items():
        info['sprites'][name] = {'sheet': '04_faces.png', 'box': list(b), 'size': [FACE, FACE], 'note': 'rounded corners cut away'}
        if cut:
            m = Image.new('L', (FACE * 4, FACE * 4), 0)
            ImageDraw.Draw(m).rounded_rectangle((4, 4, FACE * 4 - 5, FACE * 4 - 5), 160, fill=255)
            face = faces.crop(b).convert('RGBA')
            face.putalpha(m.resize((FACE, FACE), Image.LANCZOS))
            face.save(os.path.join(out, 'sprites', name + '.png'), optimize=True)
    ground = Image.open(os.path.join(pack, 'assets', '09_ground_tiles_3x2.png')).convert('RGB')
    boxes = {n: (x + RIM, y + RIM, x + CELL - RIM, y + CELL - RIM) for n, (x, y) in TILES.items()}
    contact(ground.convert('RGBA'), boxes, os.path.join(out, 'contact', '09_ground_tiles_3x2.jpg'))
    for name, b in boxes.items():
        t = ground.crop(b)
        info['tiles'][name] = {'box': list(b), 'size': list(t.size), 'seam': seam(np.array(t))}
        if cut:
            t.save(os.path.join(out, 'tiles', name + '.png'), optimize=True)


def main(pack, cut, old=True):
    out = os.path.join(HERE, '..', '..', 'art', 'healer', 'processed')
    for d in ('contact', 'sprites', 'tiles'):
        os.makedirs(os.path.join(out, d), exist_ok=True)
    info = {'sources': {}, 'sprites': {}, 'tiles': {}} if old else json.load(open(os.path.join(out, 'coordinates.json')))
    if old:
        sheets(pack, cut, out, info)
    here = os.path.join(HERE, '..', '..', 'art', 'healer', 'drawn')
    for f, cells in DRAWN.items():
        if not os.path.exists(os.path.join(here, f)):
            continue
        img = Image.open(os.path.join(here, f)).convert('RGBA')
        contact(img, {n: (x, y, x + w - 1, y + h - 1) for n, (x, y, w, h) in cells.items()}, os.path.join(out, 'contact', f[:-4] + '.jpg'))
        for name, (x, y, w, h) in cells.items():
            cell = img.crop((x, y, x + w, y + h))
            b = cell.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()
            b = (max(0, b[0] - PAD), max(0, b[1] - PAD), min(w, b[2] + PAD), min(h, b[3] + PAD))
            part = cell.crop(b)
            low = np.array(part)[..., 3] > 128
            row = low.nonzero()[0].max()
            foot = low[max(0, row - 24):row + 1].any(0).nonzero()[0]
            info['sprites'][name] = {'sheet': 'drawn/' + f, 'box': [x + b[0], y + b[1], x + b[2], y + b[3]], 'size': list(part.size), 'foot': [int((foot.min() + foot.max()) // 2), int(row + 1)]}
            if cut:
                part.save(os.path.join(out, 'sprites', name + '.png'), optimize=True)
    for f in TEXTURES:
        if os.path.exists(os.path.join(here, f + '.png')):
            t = Image.open(os.path.join(here, f + '.png')).convert('RGB')
            info['tiles'][f] = {'file': f'drawn/{f}.png', 'size': list(t.size), 'seam': seam(np.array(t))}
    json.dump(info, open(os.path.join(out, 'coordinates.json'), 'w'), indent=1)
    print(len(info['sprites']), 'sprites;', {k: v['seam'] for k, v in info['tiles'].items()})


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] != 'check', sys.argv[2] != 'drawn')
