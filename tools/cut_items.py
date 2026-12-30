"""Cuts icons out of a Gemini sheet (6x5 grid on pink): weapons, spells, artifacts, hearts and upgrades.
Also draws the armor: a helmet and a breastplate for the floor and plates laid over hearts on the bar.

Usage: python tools/cut_items.py
Input: assets/gfx/sources/items.png   Output: assets/gfx/items/*.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 6, 5
OUT = GFX / 'items'

# Same order as on the sheet; the number is the length of the longer side in world pixels. None: a drawing that the game does not need.
SHEET = [
    ('sword', 17), ('axe', 17), ('daggers', 12), ('spear', 23), ('bow', 17), ('staff', 19),
    ('fireball', 15), ('frost', 15), ('storm', 15), ('ward', 15), ('blink', 15), ('spirits', 15),
    ('fang', 15), ('ember', 15), ('spark', 15), ('thorns', 15), ('split', 15), ('guard', 14),
    ('eye', 15), ('bile', 15), ('urn', 15), ('vengeance', 15), ('feather', 15), ('breath', 15),
    ('heart', 10), ('heartHalf', 10), None, ('boot', 15), ('lantern', 15), ('clover', 15),
]
KEEP_VIOLET = {'eye', 'storm', 'blink'}
# Dark drawings would blend with the background: brightness factor, amount added to each channel and outline colour.
LIFT = {
    'blink': (2.2, (38, 14, 62), (199, 155, 240, 255)),
    'eye': (1.35, (18, 6, 26), OUTLINE),
    'thorns': (1.45, (16, 14, 22), OUTLINE),
    'feather': (1.5, (16, 18, 28), OUTLINE),
}
# Armor is drawn by hand: the left half of each picture, the right one is its mirror image a shade darker.
# 0 to 3: steel from dark to light, b and B: brass, r: rivet, o: outline, a dot: nothing.
STEEL = {'0': (52, 50, 58), '1': (88, 86, 94), '2': (140, 138, 144), '3': (212, 210, 206), 'b': (150, 100, 44), 'B': (226, 172, 84), 'r': (226, 172, 84), 'o': OUTLINE[:3]}
DARKER = {'3': '2', '2': '1', '1': '0', 'B': 'b'}
BREASTPLATE = """
.......ooo..
...ooooB2o..
..o3332oBo..
.o333322oBoo
o33322221BBB
o332r221o3BB
o322221oo233
o22221oo3223
oo111oo32223
.oooo.o32223
....oo322223
....o3222223
....o2222223
....o1222223
....oo111122
.....obbBBBB
....oo322223
....o3222223
...oo1111122
...o00000000
...o32222223
...o21111122
....oooooooo
"""
HELMET = """
.......o
.....ooB
...oo33B
..o3333B
.o33322B
.o33222B
o332222B
oBBBBBBB
o000000B
oooooo0B
o3322o0B
o32222oB
o32o2o2B
o322222B
o22o2o2B
oo22222B
.oo1112B
...ooooo
"""


def lifted(img, gain, add):
    a = img.getchannel('A')
    rgb = Image.merge('RGB', [ch.point(lambda v, d=d: min(255, int(v * gain + d))) for ch, d in zip(img.convert('RGB').split(), add)])
    rgb.putalpha(a)
    return rgb


def drawn(rows):
    """A picture from its left half; the right one is the same, only darker."""
    rows = rows.split()
    w, h = len(rows[0]), len(rows)
    img = Image.new('RGBA', (2 * w, h))
    for y, row in enumerate(rows):
        for x, mark in enumerate(row):
            if mark == '.':
                continue
            img.putpixel((x, y), (*STEEL[mark], 255))
            img.putpixel((2 * w - 1 - x, y), (*STEEL[DARKER.get(mark, mark)], 255))
    return img


def armor():
    """Armor for the floor: the helmet, the breastplate and both together."""
    both = Image.new('RGBA', (36, 27))
    both.alpha_composite(drawn(BREASTPLATE))
    both.alpha_composite(drawn(HELMET), (20, 9))
    return {'helmet': drawn(HELMET), 'armor': drawn(BREASTPLATE), 'fullArmor': both}


def main():
    sheet = Image.open(GFX / 'sources/items.png').convert('RGB')
    OUT.mkdir(parents=True, exist_ok=True)
    done = {}
    for i, drawing in enumerate(SHEET):
        if not drawing:
            continue
        name, size = drawing
        img = cut(sheet, i, COLS, ROWS, name in KEEP_VIOLET)
        small = shrink(img, size * DENSITY / max(img.size))
        gain, add, edge = LIFT.get(name, (1, (0, 0, 0), OUTLINE))
        if name in LIFT:
            small = lifted(small, gain, add)
        done[name] = outlined(small, edge)
    done.update(armor())
    for name, img in done.items():
        img.save(OUT / f'{name}.png')
        print(f'{name}: {img.width}x{img.height}')


if __name__ == '__main__':
    main()
