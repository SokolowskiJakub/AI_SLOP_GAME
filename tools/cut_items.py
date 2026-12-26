"""Cuts icons out of a Gemini sheet (6x5 grid on pink): weapons, spells, artifacts, hearts and upgrades.
Also turns the heart into armor: a steel heart for the floor and a trim laid over hearts on the bar.

Usage: python tools/cut_items.py
Input: assets/gfx/sources/items.png   Output: assets/gfx/items/*.png
Needs Pillow (pip install pillow).
"""
from PIL import Image, ImageFilter

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 6, 5
OUT = GFX / 'items'

# Same order as on the sheet; the number is the length of the longer side in world pixels.
SHEET = [
    ('sword', 17), ('axe', 17), ('daggers', 12), ('spear', 23), ('bow', 17), ('staff', 19),
    ('fireball', 15), ('frost', 15), ('storm', 15), ('ward', 15), ('blink', 15), ('spirits', 15),
    ('fang', 15), ('ember', 15), ('spark', 15), ('thorns', 15), ('split', 15), ('guard', 14),
    ('eye', 15), ('bile', 15), ('urn', 15), ('vengeance', 15), ('feather', 15), ('breath', 15),
    ('heart', 10), ('heartHalf', 10), ('heartEmpty', 10), ('boot', 15), ('lantern', 15), ('clover', 15),
]
KEEP_VIOLET = {'eye', 'storm', 'blink'}
# Dark drawings would blend with the background: brightness factor, amount added to each channel and outline colour.
LIFT = {
    'blink': (2.2, (38, 14, 62), (199, 155, 240, 255)),
    'eye': (1.35, (18, 6, 26), OUTLINE),
    'thorns': (1.45, (16, 14, 22), OUTLINE),
    'feather': (1.5, (16, 18, 28), OUTLINE),
    'heartEmpty': (0.8, (0, 0, 0), OUTLINE),
}
STEEL = [(43, 52, 64), (75, 90, 107), (135, 153, 166), (219, 230, 232)]


def lifted(img, gain, add):
    a = img.getchannel('A')
    rgb = Image.merge('RGB', [ch.point(lambda v, d=d: min(255, int(v * gain + d))) for ch, d in zip(img.convert('RGB').split(), add)])
    rgb.putalpha(a)
    return rgb


def armor(heart, empty):
    """A steel heart, its half and trims (full and left) shaped like the heart from the sheet."""
    w, h = heart.size
    inside = heart.getchannel('A')
    core = inside.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MinFilter(3))
    hx, a, c = heart.load(), inside.load(), core.load()
    steel, rim = Image.new('RGBA', (w, h)), Image.new('RGBA', (w, h))
    for y in range(h):
        for x in range(w):
            if a[x, y] == 0:
                continue
            r, g, b, _ = hx[x, y]
            if (r, g, b) == OUTLINE[:3]:
                steel.putpixel((x, y), OUTLINE)
                rim.putpixel((x, y), OUTLINE)
                continue
            shine = r + g * 1.4
            color = STEEL[3 if shine > 390 else 2 if shine > 215 else 1 if shine > 140 else 0]
            steel.putpixel((x, y), (*color, 255))
            if c[x, y] == 0:  # edge of the heart: light at the top, dark at the bottom
                tone = 3 if y < h * 0.3 else 2 if y < h * 0.62 else 1
                rim.putpixel((x, y), (*STEEL[tone], 255))
    left = (0, 0, w // 2, h)
    half = empty.copy()
    half.paste(steel.crop(left), left)
    rim_half = Image.new('RGBA', (w, h))
    rim_half.paste(rim.crop(left), left)
    return {'armor': steel, 'armorHalf': half, 'armorRim': rim, 'armorRimHalf': rim_half}


def main():
    sheet = Image.open(GFX / 'sources/items.png').convert('RGB')
    OUT.mkdir(parents=True, exist_ok=True)
    done = {}
    for i, (name, size) in enumerate(SHEET):
        img = cut(sheet, i, COLS, ROWS, name in KEEP_VIOLET)
        small = shrink(img, size * DENSITY / max(img.size))
        gain, add, edge = LIFT.get(name, (1, (0, 0, 0), OUTLINE))
        if name in LIFT:
            small = lifted(small, gain, add)
        done[name] = outlined(small, edge)
    done.update(armor(done['heart'], done['heartEmpty'].resize(done['heart'].size, Image.NEAREST)))
    for name, img in done.items():
        img.save(OUT / f'{name}.png')
        print(f'{name}: {img.width}x{img.height}')


if __name__ == '__main__':
    main()
