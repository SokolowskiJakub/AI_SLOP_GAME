"""Cuts the sheet of the remaining icons (5x3 grid on pink): new weapons, the hourglass, coins and double pickups.

Usage: python tools/cut_icons.py
Input: assets/gfx/sources/icons.png   Output: assets/gfx/items/*.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 5, 3
# Same order as on the sheet: name and the length of the longer side in world pixels.
SHEET = [
    ('crossbow', 18), ('bolt', 13), ('chakram', 13), ('tome', 14), ('star-orb', 7),
    ('orbs', 15), ('haste', 15), ('goldBar', 13), ('silver', 9), ('coinPile', 18),
    ('twoKeys', 15), ('twoBombs', 18), ('twoHearts', 16), None,  # armor on the floor is a steel heart, so two of them are made below
    ('floor-rune', 22),
]
GOLD = [(74, 44, 22), (138, 90, 34), (208, 154, 60), (255, 233, 163)]


def gilded(img):
    """The keys of the game are golden, those on the sheet are made of iron."""
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a:
                light = min(2.999, (r + g + b) / 3 / 52)
                lo, hi, t = GOLD[int(light)], GOLD[int(light) + 1], light % 1
                px[x, y] = (*(round(p + (q - p) * t) for p, q in zip(lo, hi)), a)
    return out


def twins(img, dx, dy, back=0.8):
    """Two of the same icon: a darker one behind and to the side."""
    out = Image.new('RGBA', (img.width + dx, img.height + dy))
    out.alpha_composite(Image.merge('RGBA', [c.point(lambda v: int(v * back)) for c in img.split()[:3]] + [img.getchannel('A')]), (dx, 0))
    out.alpha_composite(img, (0, dy))
    return out


def main():
    sheet = Image.open(GFX / 'sources/icons.png').convert('RGB')
    for i, spec in enumerate(SHEET):
        if not spec:
            continue
        name, size = spec
        img = cut(sheet, i, COLS, ROWS)
        small = shrink(img, size * DENSITY / max(img.size), 40)
        if name == 'twoKeys':
            small = gilded(small)
        # The rune lies flat on the floor
        out = small if name == 'floor-rune' else outlined(small, OUTLINE)
        out.save(GFX / f'items/{name}.png', optimize=True)
        print(name, out.size)
    twins(Image.open(GFX / 'items/armor.png').convert('RGBA'), 11, 6).save(GFX / 'items/twoArmors.png', optimize=True)


main()
