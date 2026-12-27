"""Cuts the sheet of the Grimoire (5x3 grid on pink): furniture of the library, its banner and its carpet.

Usage: python tools/cut_grimoire.py
Input: assets/gfx/sources/grimoire.png   Output: assets/gfx/props/*.png, assets/gfx/dungeon/banner-grimoire.png, assets/gfx/dungeon/carpet.png, assets/gfx/items/insight.png
Needs Pillow (pip install pillow).
"""
from PIL import Image, ImageEnhance

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 5, 3
# Same order as on the sheet: folder, name and size in world pixels ('w' for the width, 'h' for the height).
SHEET = [
    ('props', 'bookcase', 'h', 40), ('props', 'curios', 'h', 40), ('props', 'ladder', 'h', 41), ('props', 'scrolls', 'h', 40), ('props', 'lectern', 'h', 26),
    ('props', 'desk', 'w', 46), ('props', 'candelabra', 'h', 38), ('props', 'globe', 'h', 28), ('props', 'books', 'h', 26), ('props', 'bookpile', 'w', 25),
    ('props', 'openbook', 'w', 18), ('props', 'pages', 'w', 20), ('items', 'insight', 'w', 15),
    ('dungeon', 'banner-grimoire', 'h', 30), ('dungeon', 'carpet', 'w', 200),
]


def main():
    sheet = Image.open(GFX / 'sources/grimoire.png').convert('RGB')
    for i, spec in enumerate(SHEET):
        folder, name, side, size = spec
        img = cut(sheet, i, COLS, ROWS)
        small = shrink(img, size * DENSITY / (img.width if side == 'w' else img.height), 48)
        # Dark books on dark wood need more light and colour to be readable in the game, and the carpet less of it, so fights stand out
        a = small.getchannel('A')
        small = ImageEnhance.Color(small.convert('RGB')).enhance(1.35 if folder == 'props' else 1)
        small = ImageEnhance.Brightness(small).enhance(1.2 if folder == 'props' else 0.8 if name == 'carpet' else 1.25 if name == 'insight' else 1)
        small.putalpha(a)
        out = outlined(small, OUTLINE)
        out.save(GFX / folder / f'{name}.png', optimize=True)
        print(name, out.size)


main()
