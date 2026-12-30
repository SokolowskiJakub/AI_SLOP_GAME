"""Cuts the sheet of the remaining icons (5x3 grid on pink): new weapons, the hourglass, coins and double pickups.

The key and the coin come from the sheet of the bar at the top of the screen, so that what lies on the floor is what the bar counts.

Usage: python tools/cut_icons.py
Input: assets/gfx/sources/{icons,bar-1}.png   Output: assets/gfx/items/*.png, assets/gfx/props/key.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 5, 3
# Same order as on the sheet: name and the length of the longer side in world pixels.
SHEET = [
    ('crossbow', 18), ('bolt', 13), ('chakram', 13), ('tome', 14), ('star-orb', 7),
    ('orbs', 15), ('haste', 15), ('goldBar', 13), ('silver', 9), ('coinPile', 18),
    None, ('twoBombs', 18), ('twoHearts', 16), None,  # keys come from the bar, armor is drawn in cut_items.py
    ('floor-rune', 22),
]
# Cells of the bar (6x4 grid)
BAR_COIN, BAR_KEY = 12, 13


def from_bar():
    """The key, a pair of them crossed, and the coin."""
    sheet = Image.open(GFX / 'sources/bar-1.png').convert('RGB')
    key, coin = cut(sheet, BAR_KEY, 6, 4), cut(sheet, BAR_COIN, 6, 4)
    sized = lambda img, high: outlined(shrink(img, high * DENSITY / img.height, 24), OUTLINE)
    one = sized(key, 12)
    pair = Image.new('RGBA', (one.width + 4, one.height))
    pair.alpha_composite(one.transpose(Image.FLIP_LEFT_RIGHT))
    pair.alpha_composite(one, (4, 0))
    return {'props/key': sized(key, 13), 'items/twoKeys': pair, 'items/coin': sized(coin, 9)}


def main():
    sheet = Image.open(GFX / 'sources/icons.png').convert('RGB')
    for i, spec in enumerate(SHEET):
        if not spec:
            continue
        name, size = spec
        img = cut(sheet, i, COLS, ROWS)
        small = shrink(img, size * DENSITY / max(img.size), 40)
        # The rune lies flat on the floor
        out = small if name == 'floor-rune' else outlined(small, OUTLINE)
        out.save(GFX / f'items/{name}.png', optimize=True)
        print(name, out.size)
    for name, img in from_bar().items():
        img.save(GFX / f'{name}.png', optimize=True)
        print(name, img.size)


main()
