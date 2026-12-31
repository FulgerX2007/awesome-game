"""Makes new people, houses and potions out of the cut sprites by changing the colour of one material at a time.

    python3 tools/healer/remake.py      reads art/healer/processed/sprites, writes art/healer/drawn/30_people.png and 31_lands_houses.png

The drawing itself is not touched: light and shade stay, only hue, saturation and brightness of the chosen pixels move.
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.join(HERE, '..', '..', 'art', 'healer')
sprite = lambda n: Image.open(os.path.join(ART, 'processed', 'sprites', n + '.png')).convert('RGBA')

# hue from, to (degrees, may wrap), saturation from, to, brightness from, to
BLUE, OLIVE = (205, 265, .2, 1, 0, 1), (48, 130, .18, 1, 0, .62)
DARK_BROWN, RUST = (325, 46, .1, 1, .04, .6), (340, 24, .35, .9, .1, .68)
CLOTH, ROOF, GLOW = (15, 50, .02, .32, .7, 1), (335, 22, .5, 1, .2, 1), (32, 62, .62, 1, .8, 1)


def hsv(a):
    top, low = a.max(2), a.min(2)
    d, (r, g, b) = np.maximum(top - low, 1e-6), (a[..., i] for i in range(3))
    return np.where(top == r, ((g - b) / d) % 6, np.where(top == g, (b - r) / d + 2, (r - g) / d + 4)) * 60, (top - low) / np.maximum(top, 1e-6), top


def dye(img, *changes, rows=(0, 1), keep=.4, blur=2.2):
    """Each change is (material, hue, saturation, brightness): a new hue, a new mean saturation, a factor for brightness.
    What a pixel is made of is judged on a blurred copy, so the grain of the paint leaves no speckles. keep: how much of the old saturation stays."""
    a = np.array(img).astype(float)
    _, sat0, top0 = hsv(a[..., :3] / 255)
    w = np.stack([np.array(Image.fromarray((a[..., i] * a[..., 3] / 255).astype('uint8')).filter(ImageFilter.GaussianBlur(blur))).astype(float) for i in range(3)], 2)
    n = np.array(Image.fromarray(a[..., 3].astype('uint8')).filter(ImageFilter.GaussianBlur(blur))).astype(float)
    hue, sat, top = hsv(np.clip(w / np.maximum(n, 1)[..., None], 0, 1))
    y = np.arange(a.shape[0])[:, None] / a.shape[0]
    out = a[..., :3] / 255
    for (h0, h1, s0, s1, v0, v1), to, s, k in changes:
        inside = (hue >= h0) & (hue <= h1) if h0 < h1 else (hue >= h0) | (hue <= h1)
        m = inside & (sat >= s0) & (sat <= s1) & (top >= v0) & (top <= v1) & (y >= rows[0]) & (y <= rows[1])
        soft = np.array(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))) / 255.
        ns, nv = np.clip(sat0 * keep + s * (1 - keep), 0, 1), np.clip(top0 * k, 0, 1)
        h6 = to / 60
        c, i = nv * ns, int(h6) % 6
        x, z = c * (1 - abs(h6 % 2 - 1)), np.zeros_like(c)
        rgb = np.stack([(c, x, z), (x, c, z), (z, c, x), (z, x, c), (x, z, c), (c, z, x)][i], 2) + (nv - c)[..., None]
        out = out * (1 - soft[..., None]) + rgb * soft[..., None]
    a[..., :3] = out * 255
    return Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA')


PEOPLE = {
    'miller': ('person_03_well', [(DARK_BROWN, 212, .1, 1.9), (OLIVE, 214, .6, 1.25)], (225, 158)),
    'baker': ('person_02_well', [(BLUE, 6, .75, 1.35)], (190, 125)),
    'trader': ('person_01_well', [(RUST, 42, .7, 1.45), (DARK_BROWN, 285, .35, 1.0)], (165, 135)),
    'ranger': ('person_01_well', [(RUST, 100, .5, .95), (CLOTH, 75, .32, .72)], (165, 135)),
    'ruta': ('person_02_well', [(BLUE, 172, .55, 1.05), (CLOTH, 44, .5, .97)], (190, 125)),
    'berg': ('person_03_well', [(DARK_BROWN, 34, .04, 2.6), (OLIVE, 356, .75, 1.35)], (225, 158)),
}


def people():
    sheet = Image.new('RGBA', (400 * len(PEOPLE), 560 + 320), (0, 0, 0, 0))
    for i, (name, (src, changes, (cx, cy))) in enumerate(PEOPLE.items()):
        # hands, faces and hair keep their colour: hair is dark brown too, so those changes start below the chin
        name, src = src, sprite(src)
        low, old = [c for c in changes if c[0] in (DARK_BROWN, RUST)], 'person_03' in name
        body = src
        for c in changes:
            body = dye(body, c, rows=(0, 1) if old or c not in low else (.33, .52) if c[0] is RUST else (.4, 1), keep=.25 if old else .4)
        sheet.alpha_composite(body, (400 * i + (400 - body.width) // 2, 560 - 12 - body.height))
        face = Image.new('RGBA', (300, 300), (0, 0, 0, 0))
        mask = Image.new('L', (300, 300), 0)
        ImageDraw.Draw(mask).rounded_rectangle((2, 2, 297, 297), 44, fill=255)
        back = np.zeros((300, 300, 4), 'uint8')
        yy, xx = np.mgrid[0:300, 0:300]
        k = np.clip(np.hypot(xx - 120, yy - 110) / 260, 0, 1)[..., None]
        back[..., :3] = np.array([112, 92, 142]) * (1 - k) + np.array([52, 40, 78]) * k
        back[..., 3] = 255
        back = Image.fromarray(back, 'RGBA')
        back.alpha_composite(body.crop((cx - 150, cy - 150, cx + 150, cy + 150)) if cx + 150 <= body.width and cy >= 150 else shift(body, cx, cy))
        face.paste(back, (0, 0), mask)
        sheet.alpha_composite(face, (400 * i + 50, 570))
    sheet.save(os.path.join(ART, 'drawn', '30_people.png'), optimize=True)


def shift(img, cx, cy):
    out = Image.new('RGBA', (300, 300), (0, 0, 0, 0))
    out.paste(img, (150 - cx, 150 - cy))
    return out


def houses():
    moss, slate = [(ROOF, 95, .42, .62)], [(ROOF, 172, .34, .66)]
    snow = lambda n, low: dye(sprite(n), (ROOF, 214, .1, 1.5), rows=(0, low), keep=.06)
    glass = lambda hue, s, k: dye(sprite('potion_01'), ((52, 135, .1, 1, .2, 1), hue, s, k))
    dark = [(GLOW, 232, .42, .34)]
    row = [dye(sprite('barn'), *moss, rows=(0, .5)), dye(sprite('cottage'), *moss, rows=(0, .6)), dye(sprite('cottage'), *slate, rows=(0, .6)), dye(dye(sprite('cottage'), *slate, rows=(0, .6)), *dark, blur=1), snow('cottage', .6), snow('townhouse', .42), snow('barn', .5),
           glass(350, .8, 1.0), glass(182, .62, 1.05), glass(48, .2, 1.2)]
    sheet = Image.new('RGBA', (320 * len(row), 330), (0, 0, 0, 0))
    for i, p in enumerate(row):
        sheet.alpha_composite(p, (320 * i + (320 - p.width) // 2, 330 - 12 - p.height))
    sheet.save(os.path.join(ART, 'drawn', '31_lands_houses.png'), optimize=True)


if __name__ == '__main__':
    people()
    houses()
