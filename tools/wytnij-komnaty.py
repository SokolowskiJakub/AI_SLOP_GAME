"""Wycina obiekty z arkusza Gemini (siatka 5x4 na różowym tle) i zmniejsza je do pikseli gry.

Użycie: python tools/wytnij-komnaty.py
Wejście: assets/gfx/zrodla/komnaty.png   Wyjście: assets/gfx/props/*.png
Wymaga biblioteki Pillow (pip install pillow).
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
COLS, ROWS = 5, 4
# Ile pikseli rysunku przypada na jeden piksel świata gry (kafel ma 16 pikseli świata).
DENSITY = int(sys.argv[1]) if len(sys.argv) > 1 else 2
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / 'assets/gfx/props'
OUTLINE = (11, 9, 16, 255)

# Kolejność jak w arkuszu; liczba to wielkość w pikselach świata: ('w', szerokość) albo ('h', wysokość).
# '=nazwa' oznacza tę samą skalę co wskazany obiekt.
SHEET = [
    ('chest', ('w', 19)), ('chest-open', '=chest'), ('strongbox', ('w', 20)), ('strongbox-open', '=strongbox'), ('key', ('h', 13)),
    ('barrel', ('h', 20)), ('crate', ('w', 19)), ('urn', ('h', 17)), ('keg', '=barrel'), ('brazier', ('h', 25)),
    ('broken', ('h', 27)), ('statue', ('h', 33)), ('sarcophagus', ('w', 33)), ('shelf', ('h', 36)), ('altar', ('w', 32)),
    ('bones', ('w', 18)), ('candles', ('h', 15)), ('rubble', ('w', 20)), ('spikes', None), ('spikes-up', None),
]


def cut(sheet, index):
    """Obiekt z podanego pola: przezroczyste tło, bez różowej obwódki, przycięty do zawartości."""
    w, h = sheet.width / COLS, sheet.height / ROWS
    c, r = index % COLS, index // COLS
    cell = sheet.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h))).convert('RGBA')
    px = cell.load()
    for y in range(cell.height):
        for x in range(cell.width):
            cr, cg, cb, _ = px[x, y]
            if min(cr, cb) - cg > 60:
                px[x, y] = (0, 0, 0, 0)
    return cell.crop(cell.getbbox())


def shrink(img, scale):
    """Uśrednia piksele z uwzględnieniem przezroczystości, a potem ogranicza liczbę kolorów."""
    size = (max(1, round(img.width * scale)), max(1, round(img.height * scale)))
    small = img.convert('RGBa').resize(size, Image.BOX).convert('RGBA')
    alpha = small.getchannel('A').point(lambda a: 255 if a > 120 else 0)
    rgb = small.convert('RGB').point(lambda v: min(255, int(max(0, (v - 128) * 1.12 + 128))))
    rgb = rgb.quantize(28, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    rgb.putalpha(alpha)
    return rgb


def outlined(img):
    out = Image.new('RGBA', (img.width + 2, img.height + 2))
    a = img.getchannel('A').load()
    px = out.load()
    on = lambda x, y: 0 <= x < img.width and 0 <= y < img.height and a[x, y] > 0
    for y in range(out.height):
        for x in range(out.width):
            if not on(x - 1, y - 1) and any(on(x - 1 + dx, y - 1 + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = OUTLINE
    out.alpha_composite(img, (1, 1))
    return out


def trap(sheet):
    """Płyta z arkusza jest rombem, a kafel kwadratem, więc prostujemy ją i dorysowujemy kolce."""
    plate = cut(sheet, [n for n, _ in SHEET].index('spikes'))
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
    sheet = Image.open(ROOT / 'assets/gfx/zrodla/komnaty.png').convert('RGB')
    OUT.mkdir(parents=True, exist_ok=True)
    scales = {}
    for i, (name, size) in enumerate(SHEET):
        if size is None:
            continue
        img = cut(sheet, i)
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
