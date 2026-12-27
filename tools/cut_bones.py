"""Cuts the leftovers of the Ghoul Mother's meals out of a Gemini sheet (4x3 grid on pink).

Usage: python tools/cut_bones.py
Input: assets/gfx/sources/bones.png   Output: assets/gfx/props/*.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 4, 3
# Same order as on the sheet: name and width in world pixels.
SHEET = [
    ('boneheap', 36), ('beastheap', 38), ('ribcage', 44), ('fallen', 32),
    ('spine', 38), ('gnawed', 25), ('skulls', 24), ('giantskull', 38),
    ('bonenest', 40), ('sporeskull', 20), ('ribs', 19), ('oldboot', 13),
]


def main():
    sheet = Image.open(GFX / 'sources/bones.png').convert('RGB')
    for i, (name, width) in enumerate(SHEET):
        img = cut(sheet, i, COLS, ROWS, limit=40)
        out = outlined(shrink(img, width * DENSITY / img.width, 32), OUTLINE)
        out.save(GFX / f'props/{name}.png', optimize=True)
        print(f'{name}: {out.width}x{out.height}')


if __name__ == '__main__':
    main()
