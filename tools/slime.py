"""Mends the title on the cover: the slime runs over S, L and O and stops, so the P gets some too.

Used by cut_menu.py. Needs Pillow and numpy.
"""
from PIL import Image, ImageFilter
import numpy as np

# Where the slime comes from (left, top, right, bottom on the cover) and how far it is moved: the stem and the foot from the L,
# the top of the bowl, a drop inside it and its lower edge from the O, and a drop under the foot from the L.
PATCHES = [
    ((845, 88, 915, 332), (348, 0)),
    ((915, 88, 929, 120), (348, 0)),
    ((1097, 88, 1182, 192), (180, 4)),
    ((1077, 112, 1098, 175), (204, 4)),
    ((1092, 268, 1182, 326), (180, -80)),
    ((944, 298, 970, 348), (300, 0)),
]


def green(a):
    r, g, b = (a[..., i].astype(int) for i in range(3))
    return (g - b > 34) & (g >= r - 4) | (g - r > 12) & (g > b + 4)


# Everything of the P that is still bare after that gets the colour of the nearest slime, block by block, because the picture is made of pixels this big.
LETTER, BLOCK = (1190, 88, 1362, 306), 4
RIM, DARK = (66, 120, 48), 118


def slimed(img):
    """The cover with slime on all four letters."""
    out = img.copy()
    l, t, r, b = LETTER
    bare = np.array(img.crop(LETTER)).astype(int)
    letter = (bare[..., 0] > 165) & (bare[..., 1] > 140) & (bare[..., 2] > 105)
    done = np.zeros(letter.shape, bool)
    for box, (dx, dy) in PATCHES:
        part = img.crop(box)
        mask = Image.fromarray((green(np.array(part)) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7))
        at = (box[0] + dx, box[1] + dy)
        out.paste(part, at, mask)
        whole = Image.new('L', img.size)
        whole.paste(mask, at)
        done |= np.array(whole.crop(LETTER)) > 127
    a = np.array(out.crop(LETTER)).astype(int)
    # The dark edge of a patch does not belong in the middle of the letter, the dark drops inside it do
    deep = np.array(Image.fromarray((done * 255).astype('uint8')).filter(ImageFilter.MinFilter(4 * BLOCK + 1))) > 127
    wet = done & (deep | (a[..., 1] > DARK))
    ys, xs = np.nonzero(wet & (a[..., 1] - a[..., 0] > 30) & (a[..., 1] > DARK))
    inner = np.array(Image.fromarray((letter * 255).astype('uint8')).filter(ImageFilter.MinFilter(2 * BLOCK + 1))) > 127
    for y in range(0, letter.shape[0], BLOCK):
        for x in range(0, letter.shape[1], BLOCK):
            here = (slice(y, y + BLOCK), slice(x, x + BLOCK))
            dry = letter[here] & ~wet[here]
            if not dry.any():
                continue
            k = np.argmin((ys - y - 2) ** 2 + (xs - x - 2) ** 2)
            a[here][dry] = a[ys[k], xs[k]]
            a[here][dry & ~inner[here]] = RIM
    out.paste(Image.fromarray(a.astype('uint8')), (l, t))
    return out
