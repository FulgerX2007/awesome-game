"""Alpha for the sheets of «The Healer». Sheets 02, 03, 05, 06 carry real alpha; 07 has a painted light
checkerboard and 08 a painted black background, so theirs is worked out here, edge by edge."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

EIGHT = np.ones((3, 3), bool)


def load(pack, name):
    img = Image.open(os.path.join(pack, 'assets', name))
    if img.mode == 'RGBA':
        a = np.array(img).astype(np.float32)
        # The generator left "solid" at 250..254 and dust below 8: make them truly solid and truly empty.
        al = a[..., 3]
        al[al < 8] = 0
        al[al >= 246] = 255
        a[al == 0] = 0
        return a
    return black(np.array(img.convert('RGB'))) if name.startswith('08') else white(np.array(img.convert('RGB')))


def reach(cand, holes, seeds=()):
    """The background: what touches the border of the sheet, big enclosed gaps, and points named by hand."""
    lab, n = nd.label(cand)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    size = np.bincount(lab.ravel())
    keep = np.zeros(n + 1, bool)
    keep[edge] = True
    if holes:
        keep |= size >= holes
    for x, y in seeds:
        keep[lab[y, x]] = True
    keep[0] = False
    return keep[lab]


# Lamps on sheet 08 were painted with a glow over black. Cut out, that glow is a dark smudge: in these places
# everything dark that hangs on the background belongs to it. x0, y0, x1, y1, brightest smudge.
SMUDGE = [(256, 125, 276, 185, 70), (1281, 125, 1300, 185, 70), (249, 540, 270, 600, 70), (224, 870, 246, 940, 70), (1160, 832, 1234, 908, 60)]


def black(rgb):
    f = rgb.astype(np.float32)
    top = f.max(2)
    bg = reach(top <= 9, 60)
    for x0, y0, x1, y1, t in SMUDGE:
        part = (slice(y0, y1), slice(x0, x1))
        lab, n = nd.label(bg[part] | (top[part] <= t))
        bg[part] |= np.isin(lab, np.unique(lab[bg[part]]))
    # Next to the background a pixel is paint mixed with black: its share of paint is its light against the
    # light of the paint just inside. Dividing by that share takes the black out of the colour again.
    near = nd.binary_dilation(bg, EIGHT, 2) & ~bg
    ref = nd.maximum_filter(np.where(bg, 0, top), 5)
    al = np.where(bg, 0, 1).astype(np.float32)
    al[near] = np.clip(top[near] / np.maximum(ref[near] * 0.6, 1), 0, 1)
    out = np.zeros(f.shape[:2] + (4,), np.float32)
    out[..., :3] = np.clip(f / np.maximum(al, 0.25)[..., None], 0, 255)
    out[..., 3] = al * 255
    out[al == 0] = 0
    return out


def white(rgb):
    f = rgb.astype(np.float32)
    grey = f.max(2) - f.min(2)
    bg = reach((f.min(2) >= 236) & (grey <= 7), 0)
    near = nd.binary_dilation(bg, EIGHT, 2) & ~bg
    dark = 250 - f.min(2)
    ref = nd.maximum_filter(np.where(bg, 0, dark), 5)
    al = np.where(bg, 0, 1).astype(np.float32)
    al[near] = np.clip(dark[near] / np.maximum(ref[near] * 0.75, 1), 0, 1)
    out = np.zeros(f.shape[:2] + (4,), np.float32)
    k = np.maximum(al, 0.25)[..., None]
    out[..., :3] = np.clip((f - 250 * (1 - k)) / k, 0, 255)
    out[..., 3] = al * 255
    out[al == 0] = 0
    return out
