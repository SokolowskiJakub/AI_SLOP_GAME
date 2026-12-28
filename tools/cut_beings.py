"""Cuts the beings of the hidden rooms out of a Gemini sheet (4 columns, 5 rows, on pink): the prisoner, the sleeping ghoul and two items. Its first two rows held a mimic seen at an angle; the one in the game comes from cut_chests.py.

Usage: python tools/cut_beings.py
Input: assets/gfx/sources/beings.png   Output: assets/gfx/props/{prisoner,asleep}.png, assets/gfx/items/{map,note}.png
Needs Pillow and numpy (pip install pillow numpy).
"""
import numpy as np
from PIL import Image

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 4, 5
# The prisoner: chained, free, four steps of a run, wind-up and lash. The height is that of the standing one.
PRISONER, PRISONER_TALL = range(8, 16), 24
# The ghoul: asleep, breathing in, waking up. As wide as the one in ghoul.png.
GHOUL, GHOUL_WIDE = (16, 17, 18), 28
ITEMS_CELL, ITEM = 19, 15


def frames(sheet, cells, scale_cell, side, size, anchor='cell'):
    """A strip of equal frames with the feet at the bottom."""
    first = cut(sheet, scale_cell, COLS, ROWS, limit=40)
    k = size * DENSITY / (first.width if side == 'w' else first.height)
    w, h = sheet.width / COLS, sheet.height / ROWS
    parts = []
    for i in cells:
        img = cut(sheet, i, COLS, ROWS, limit=40)
        c, r = i % COLS, i // COLS
        a = np.array(sheet.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h)))).astype(int)
        solid = np.minimum(a[..., 0], a[..., 2]) - a[..., 1] <= 40
        left = np.where(solid.any(axis=0))[0][0]
        small = outlined(shrink(img, k, 40), OUTLINE)
        parts.append((small, -small.width // 2 if anchor == 'box' else round((left - w / 2) * k)))
    half, high = max(max(-x, p.width + x) for p, x in parts) + 1, max(p.height for p, _ in parts)
    strip = Image.new('RGBA', (half * 2 * len(parts), high))
    for i, (p, x) in enumerate(parts):
        strip.alpha_composite(p, (i * half * 2 + half + x, high - p.height))
    return strip


def main():
    sheet = Image.open(GFX / 'sources/beings.png').convert('RGB')
    frames(sheet, PRISONER, 9, 'h', PRISONER_TALL).save(GFX / 'props/prisoner.png', optimize=True)
    frames(sheet, GHOUL, 16, 'w', GHOUL_WIDE).save(GFX / 'props/asleep.png', optimize=True)
    both = cut(sheet, ITEMS_CELL, COLS, ROWS, limit=40)
    # The two items lie side by side with a gap between them
    solid = np.array(both.getchannel('A')).any(axis=0)
    gap = min(np.where(~solid)[0], key=lambda x: abs(x - both.width / 2)) if (~solid).any() else both.width // 2
    for name, img in (('map', both.crop((0, 0, gap, both.height))), ('note', both.crop((gap, 0, both.width, both.height)))):
        img = img.crop(img.getbbox())
        outlined(shrink(img, ITEM * DENSITY / max(img.size), 32), OUTLINE).save(GFX / f'items/{name}.png', optimize=True)


if __name__ == '__main__':
    main()
