"""Wycina obiekty z arkusza Gemini (siatka 5x4 na różowym tle) i zmniejsza je do pikseli gry.

Użycie: python tools/wytnij-komnaty.py
Wejście: assets/gfx/zrodla/komnaty.png   Wyjście: assets/gfx/props/*.png
Wymaga biblioteki Pillow (pip install pillow).
"""
from PIL import Image, ImageDraw

from arkusz import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 5, 4
OUT = GFX / 'props'

# Kolejność jak w arkuszu; liczba to wielkość w pikselach świata: ('w', szerokość), ('h', wysokość) albo ('wh', szerokość, wysokość).
# '=nazwa' oznacza tę samą skalę co wskazany obiekt.
SHEET = [
    ('chest', ('w', 19)), ('chest-open', '=chest'), ('strongbox', ('w', 20)), ('strongbox-open', '=strongbox'), ('key', ('h', 13)),
    ('barrel', ('h', 20)), ('crate', ('w', 19)), ('jar', ('h', 17)), ('keg', '=barrel'), ('brazier', ('h', 25)),
    ('broken', ('h', 27)), ('statue', ('h', 33)), ('sarcophagus', ('w', 33)), ('shelf', ('wh', 31, 36)), ('altar', ('w', 32)),
    ('bones', ('w', 18)), ('candles', ('h', 15)), ('rubble', ('w', 20)), ('spikes', None), ('spikes-up', None),
]


def trap(sheet):
    """Płyta z arkusza jest rombem, a kafel kwadratem, więc prostujemy ją i dorysowujemy kolce."""
    plate = cut(sheet, [n for n, _ in SHEET].index('spikes'), COLS, ROWS)
    w, h, side = plate.width, plate.height, 16 * DENSITY
    top = h * 0.93  # dolne kilka procent to grubość płyty
    square = plate.transform((side * 4, side * 4), Image.QUAD, (6, top / 2, w / 2, top - 6, w - 6, top / 2, w / 2, 6), Image.BICUBIC)
    base = shrink(square, 0.25)
    rgb = base.convert('RGB').point(lambda v: int(v * 0.95))
    rgb.putalpha(255)
    d = ImageDraw.Draw(rgb)
    d.rectangle((0, 0, side - 1, side - 1), outline=OUTLINE)
    rise = 8 * DENSITY
    up = Image.new('RGBA', (side, side + rise))
    up.paste(rgb, (0, rise))
    d = ImageDraw.Draw(up)
    for row in range(3):
        for col in range(3):
            x, y = round(side * (0.2 + 0.3 * col)), rise + round(side * (0.24 + 0.3 * row))
            d.polygon([(x - 3, y + 1), (x, y - rise), (x + 3, y + 1)], fill=OUTLINE)
            d.polygon([(x - 2, y), (x, y - rise + 3), (x + 2, y)], fill=(135, 153, 166, 255))
            d.line([(x - 1, y), (x, y - rise + 2)], fill=(219, 230, 232, 255))
    return rgb, up


def main():
    sheet = Image.open(GFX / 'zrodla/komnaty.png').convert('RGB')
    OUT.mkdir(parents=True, exist_ok=True)
    scales = {}
    for i, (name, size) in enumerate(SHEET):
        if size is None:
            continue
        img = cut(sheet, i, COLS, ROWS)
        if size[0] == 'wh':  # regał poszerzony tak, żeby wypełniał oba zajmowane kafle
            img = img.resize((round(img.height * size[1] / size[2]), img.height))
            size = ('w', size[1])
        if isinstance(size, str):
            scale = scales[size[1:]]
        else:
            scale = size[1] * DENSITY / (img.width if size[0] == 'w' else img.height)
        scales[name] = scale
        small = shrink(img, scale)
        if name == 'keg':  # czerwieńsza od zwykłej beczki, żeby dało się ją rozpoznać w mroku
            r, g, b, a = small.split()
            small = Image.merge('RGBA', (r.point(lambda v: min(255, int(v * 1.25 + 12))), g.point(lambda v: int(v * 0.62)), b.point(lambda v: int(v * 0.6)), a))
        out = outlined(small)
        out.save(OUT / f'{name}.png')
        print(f'{name}: {out.width}x{out.height}')
    for name, img in zip(('spikes', 'spikes-up'), trap(sheet)):
        img.save(OUT / f'{name}.png')


if __name__ == '__main__':
    main()
