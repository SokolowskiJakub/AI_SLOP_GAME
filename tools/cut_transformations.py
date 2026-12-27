"""Cuts the sheet of weapon transformations (6x3 grid on pink): 17 icons and the anvil, their common sign.

Usage: python tools/cut_transformations.py
Input: assets/gfx/sources/transformations.png   Output: assets/gfx/items/*.png
Needs Pillow (pip install pillow).
"""
from PIL import Image, ImageDraw

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 6, 3
# Same order as on the sheet and in src/data/transformations.ts.
SHEET = [
    'whirl', 'giantEdge', 'shockwave', 'bloodSteel', 'soulHunters', 'ricochet',
    'blastTips', 'fan', 'vampirism', 'afterimage', 'glassScythe', 'chainLightning',
    'cuttingDodge', 'voidStep', 'fireTrail', 'hungryMagic', 'rampage', 'forged',
]
# Length of the longer side in world pixels.
SIZE = 17
# Violet belongs to these drawings, so only the pure pink around them goes away.
VIOLET = {'voidStep', 'hungryMagic'}


def broken_ground(img):
    """The hammer stands on a straight strip of ground. Only the stones around the blow stay."""
    w, h = img.size
    top = round(h * 0.665)
    keep = Image.new('L', img.size, 0)
    draw = ImageDraw.Draw(keep)
    draw.rectangle((0, 0, w, top), fill=255)
    draw.polygon([(w * x, h * y) for x, y in ((0.13, 0.66), (0.07, 0.78), (0.2, 0.9), (0.42, 0.97), (0.66, 1), (0.88, 0.9), (0.97, 0.78), (0.9, 0.66))], fill=255)
    out = Image.new('RGBA', img.size)
    out.paste(img, (0, 0), keep)
    return out.crop(out.getbbox())


def main():
    sheet = Image.open(GFX / 'sources/transformations.png').convert('RGB')
    for i, name in enumerate(SHEET):
        img = cut(sheet, i, COLS, ROWS, keep_violet=name in VIOLET, limit=45)
        if name == 'shockwave':
            img = broken_ground(img)
        small = shrink(img, SIZE * DENSITY / max(img.size), 40)
        outlined(small, OUTLINE).save(GFX / f'items/{name}.png', optimize=True)


main()
