"""Cuts the hidden rooms out of a Gemini sheet (4x4 grid on pink): the hole in the wall, the heap that blocks it, and furniture.

Usage: python tools/cut_hidden.py
Input: assets/gfx/sources/hidden.png   Output: assets/gfx/props/*.png, assets/gfx/dungeon/{hole-*,heap}.png
Needs Pillow and numpy (pip install pillow numpy).
"""
import numpy as np
from PIL import Image, ImageFilter, ImageOps

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 4, 4
# Cell, name and size in world pixels ('w' for the width, 'h' for the height). "-open" is a thing after it has been used.
THINGS = [
    (1, 'dungeon/heap', 'w', 42), (2, 'props/predecessor', 'w', 48), (3, 'props/hoard', 'w', 34),
    (4, 'props/bloodaltar', 'w', 50), (5, 'props/bloodaltar-open', 'w', 50),
    (8, 'props/geode', 'w', 31), (9, 'props/maptable', 'w', 49),
    (12, 'props/lookingglass', 'h', 45), (13, 'props/lookingglass-open', 'h', 45),
]
# Pairs of frames that have to stay in one place: cells, name and height of the first one in world pixels.
PAIRS = [((10, 11), 'gambler', 41), ((14, 15), 'obelisk', 52)]
# The shrine is drawn at an angle: the part of its width up to the middle of the niche is mirrored.
SHRINE, SHRINE_TALL, SHRINE_MIDDLE = ((6, 'wayshrine'), (7, 'wayshrine-open')), 46, 0.405

# The hole in the wall: how far from its edge the broken bricks reach, in pixels of the sheet, from the least to the most,
# the size of the patches that differ, and the size of the picture of each side.
RING, PATCH = (30, 64), (44, 30)
HOLE = {'n': (49, 36), 's': (49, 15), 'w': (18, 48), 'e': (18, 48)}


def sized(sheet, i, side, size, colors=36):
    img = cut(sheet, i, COLS, ROWS, limit=40)
    return shrink(img, size * DENSITY / (img.width if side == 'w' else img.height), colors)


def cell_of(sheet, i):
    w, h = sheet.width / COLS, sheet.height / ROWS
    c, r = i % COLS, i // COLS
    return sheet.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h)))


def pair(sheet, cells, tall):
    """Two frames of one size, the middle of the cell stays in the middle and the lowest pixel at the bottom."""
    parts, k = [], None
    for i in cells:
        img = cut(sheet, i, COLS, ROWS, limit=40)
        k = k or tall * DENSITY / img.height
        a = np.array(cell_of(sheet, i).convert('RGB')).astype(int)
        solid = np.minimum(a[..., 0], a[..., 2]) - a[..., 1] <= 40
        left = np.where(solid.any(axis=0))[0][0]
        parts.append((outlined(shrink(img, k, 40), OUTLINE), round((left - a.shape[1] / 2) * k)))
    half, high = max(max(-x, p.width + x) for p, x in parts) + 1, max(p.height for p, _ in parts)
    strip = Image.new('RGBA', (half * 2 * len(parts), high))
    for i, (p, x) in enumerate(parts):
        strip.alpha_composite(p, (i * half * 2 + half + x, high - p.height))
    return strip


def shrine(sheet, i):
    """Seen straight from the front: the left half of the front and its mirror image."""
    img = cut(sheet, i, COLS, ROWS, limit=40)
    half = img.crop((0, 0, round(img.width * SHRINE_MIDDLE), img.height))
    out = Image.new('RGBA', (half.width * 2, img.height))
    out.paste(half, (0, 0))
    out.paste(ImageOps.mirror(half), (half.width, 0))
    return outlined(shrink(out, SHRINE_TALL * DENSITY / img.height, 36), OUTLINE)


def hole(sheet, rubble=True):
    """The opening with a ragged ring of broken bricks around it; the rest of the painted wall is left out."""
    img = cell_of(sheet, 0).convert('RGB')
    a = np.array(img).astype(int)
    pink = np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 40
    dark = (a.sum(axis=2) < 75) & ~pink
    # The biggest dark spot is the opening; joints between the bricks are thin and disappear here
    opening = Image.fromarray((dark * 255).astype('uint8')).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(13))
    # Every patch of the wall is broken off at its own distance from the opening
    grown, reach = opening, np.where(np.array(opening) > 0, 0, 999)
    for step in range(4, RING[1] + 4, 4):
        grown = grown.filter(ImageFilter.MaxFilter(9))
        reach = np.where((np.array(grown) > 0) & (reach == 999), step, reach)
    patches = np.random.default_rng(7).integers(*RING, size=(a.shape[0] // PATCH[1] + 1, a.shape[1] // PATCH[0] + 1))
    keep = reach <= np.kron(patches, np.ones((PATCH[1], PATCH[0]), int))[:a.shape[0], :a.shape[1]]
    rows, cols = (np.where((np.array(opening) > 0).any(axis=axis))[0] for axis in (1, 0))
    # The rubble under the opening stays whole
    below, across = np.arange(a.shape[0])[:, None] > rows[-1] + 6, np.arange(a.shape[1])[None, :]
    near = (across > cols[0] - RING[1]) & (across < cols[-1] + RING[1])
    keep = (keep | (below & near)) if rubble else keep & ~below
    out = np.dstack([a, np.where(keep & ~pink, 255, 0)]).astype('uint8')
    out[out[..., 3] == 0] = 0
    out = Image.fromarray(out)
    return out.crop(out.getbbox())


def fitted(img, size):
    small = img.convert('RGBa').resize((size[0] * DENSITY - 2, size[1] * DENSITY - 2), Image.BOX).convert('RGBA')
    return outlined(shrink(small, 1, 28), OUTLINE)


def main():
    sheet = Image.open(GFX / 'sources/hidden.png').convert('RGB')
    for i, name, side, size in THINGS:
        outlined(sized(sheet, i, side, size), OUTLINE).save(GFX / f'{name}.png', optimize=True)
    for cells, name, tall in PAIRS:
        pair(sheet, cells, tall).save(GFX / f'props/{name}.png', optimize=True)
    for i, name in SHRINE:
        shrine(sheet, i).save(GFX / f'props/{name}.png', optimize=True)
    front, bare = hole(sheet), hole(sheet, rubble=False)
    turned = {'n': front, 's': ImageOps.flip(bare), 'w': bare.rotate(90, expand=True), 'e': bare.rotate(-90, expand=True)}
    for side, img in turned.items():
        fitted(img, HOLE[side]).save(GFX / f'dungeon/hole-{side}.png', optimize=True)


if __name__ == '__main__':
    main()
