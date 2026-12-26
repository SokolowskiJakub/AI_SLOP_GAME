"""Cuts objects out of a Gemini sheet (5x4 grid on pink) and shrinks them to game pixels.

The sheet shows large things at an angle. The game shows them straight from the front, so their faces are
straightened and put together again: a strip of the top and the front below it.

Usage: python tools/cut_props.py
Input: assets/gfx/sources/props.png   Output: assets/gfx/props/*.png
Needs Pillow (pip install pillow).
"""
from PIL import Image, ImageDraw, ImageOps

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 5, 4
OUT = GFX / 'props'

FRONT = 'front'
# Same order as on the sheet; the size is in world pixels: ('w', width) or ('h', height).
# '=name' means the same scale as that object, None has its own function and FRONT is described below.
SHEET = [
    ('chest', FRONT), ('chest-open', FRONT), ('strongbox', FRONT), ('strongbox-open', FRONT), ('key', ('h', 13)),
    ('barrel', ('h', 20)), ('crate', FRONT), ('jar', ('h', 17)), ('keg', '=barrel'), ('brazier', ('h', 25)),
    ('broken', ('h', 27)), ('statue', None), ('sarcophagus', FRONT), ('shelf', FRONT), ('altar', FRONT),
    ('bones', ('w', 18)), ('candles', ('h', 15)), ('rubble', ('w', 20)), ('spikes', None), ('spikes-up', None),
]


# Things seen from the front: width and faces from top to bottom. A face has its corners on the sheet (upper left, upper
# right, lower right, lower left, on a sheet 1500 wide) and its height in drawing pixels.
FRONTS = {
    'crate': (34, [(((449, 355), (544, 389), (457, 431), (358, 403)), 8), (((353, 408), (455, 439), (455, 555), (353, 517)), 30)]),
    'shelf': (62, [(((1010, 623), (1134, 659), (1090, 680), (966, 646)), 8), (((963, 652), (1092, 687), (1092, 872), (965, 834)), 62)]),
    'chest': (36, [(((82, 68), (205, 97), (188, 164), (47, 127)), 14), (((46, 130), (187, 168), (187, 252), (46, 213)), 17)]),
    'strongbox': (38, [(((680, 64), (808, 92), (790, 166), (642, 130)), 15), (((641, 133), (789, 172), (789, 254), (641, 216)), 18)]),
    'chest-open': (36, [(((376, 42), (523, 80), (541, 152), (398, 121)), 14), (((400, 124), (540, 158), (492, 204), (342, 162)), 7), (((339, 163), (491, 209), (491, 268), (339, 230)), 15)]),
    'strongbox-open': (38, [(((972, 40), (1122, 80), (1143, 150), (1000, 120)), 15), (((1000, 124), (1143, 158), (1092, 204), (938, 162)), 7), (((933, 163), (1093, 211), (1093, 273), (933, 235)), 16)]),
    'altar': (64, [(((1322, 722), (1384, 742), (1372, 765), (1300, 740)), 12), (((1236, 731), (1396, 787), (1396, 860), (1236, 804)), 26)]),
    'sarcophagus': (64, [(((622, 730), (797, 648), (870, 694), (714, 767)), 24), (((714, 771), (873, 694), (873, 766), (714, 858)), 22)]),
    # A plinth for the statue, made of the base of the altar
    'plinth': (38, [(((1322, 722), (1384, 742), (1372, 765), (1300, 740)), 8), (((1234, 786), (1394, 841), (1394, 863), (1234, 809)), 9)]),
}
# Candles for the altar: a box on the same sheet, then the middle, the bottom edge and the height on the altar.
CANDLES = [((368, 1010, 437, 1134), 9, 9, 14), ((425, 955, 477, 1112), 19, 7, 19), ((470, 1010, 530, 1134), 55, 10, 13)]
# Lids are rounded: how many pixels are missing at both ends of the first rows.
ROUND = {'chest': (3, 1, 1), 'strongbox': (3, 1, 1), 'chest-open': (2, 1), 'strongbox-open': (2, 1)}
FINE = 6


def without_pink(img):
    img = img.convert('RGBA')
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, _ = px[x, y]
            if min(r, b) - g > 45:
                px[x, y] = (0, 0, 0, 0)
    return img


def front(sheet, name):
    k = sheet.width / 1500
    width, faces = FRONTS[name]
    out, y = Image.new('RGBA', (width * FINE, sum(h for _, h in faces) * FINE)), 0
    for (ul, ur, lr, ll), h in faces:
        quad = [v * k for corner in (ul, ll, lr, ur) for v in corner]
        out.paste(without_pink(sheet.transform((width * FINE, h * FINE), Image.QUAD, quad, Image.BICUBIC)), (0, y))
        y += h * FINE
    small = shrink(out, 1 / FINE, 32)
    if name == 'shelf':  # its right side is hidden on the sheet, so it is a mirror image of the left one
        small.paste(ImageOps.mirror(small.crop((0, 8, 6, small.height))), (width - 6, 8))
    px = small.load()
    for row, gap in enumerate(ROUND.get(name, ())):
        for x in (*range(gap), *range(width - gap, width)):
            px[x, row] = (0, 0, 0, 0)
    small = outlined(small)
    if name != 'altar':
        return small
    rise = 12
    out = Image.new('RGBA', (small.width, small.height + rise))
    out.paste(small, (0, rise))
    for box, x, bottom, height in CANDLES:
        candle = without_pink(sheet.crop([round(v * k) for v in box]))
        candle = outlined(shrink(candle.crop(candle.getbbox()), height / candle.getbbox()[3]))
        out.alpha_composite(candle, (x - candle.width // 2, rise + bottom - candle.height))
    return out


def statue(sheet):
    """The figure is drawn from the front but its plinth is not, so the figure gets a new one."""
    w, h = sheet.width / COLS, sheet.height / ROWS
    cell = without_pink(sheet.crop((round(w), round(2 * h), round(2 * w), round(3 * h))))
    # The old plinth starts at the sides, lower down only the robe is left
    side, robe, left, right = (round(cell.width * v) for v in (0.77, 0.836, 0.36, 0.655))
    px = cell.load()
    for y in range(side, cell.height):
        for x in range(cell.width):
            if y > robe or not left < x < right:
                px[x, y] = (0, 0, 0, 0)
    cell = cell.crop(cell.getbbox())
    figure, plinth = outlined(shrink(cell, 56 / cell.height)), front(sheet, 'plinth')
    out = Image.new('RGBA', (plinth.width, figure.height + plinth.height - 7))
    out.paste(plinth, (0, out.height - plinth.height))
    out.alpha_composite(figure, ((plinth.width - figure.width) // 2, 0))
    return out


def trap(sheet):
    """The plate on the sheet is a diamond while a tile is a square, so it is straightened and spikes are drawn on it."""
    plate = cut(sheet, [n for n, _ in SHEET].index('spikes'), COLS, ROWS)
    w, h, side = plate.width, plate.height, 16 * DENSITY
    top = h * 0.93  # the lowest few percent is the thickness of the plate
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
    sheet = Image.open(GFX / 'sources/props.png').convert('RGB')
    OUT.mkdir(parents=True, exist_ok=True)
    scales = {}
    for i, (name, size) in enumerate(SHEET):
        if size is None:
            continue
        if size == FRONT:
            out = front(sheet, name)
            out.save(OUT / f'{name}.png')
            print(f'{name}: {out.width}x{out.height}')
            continue
        img = cut(sheet, i, COLS, ROWS)
        if isinstance(size, str):
            scale = scales[size[1:]]
        else:
            scale = size[1] * DENSITY / (img.width if size[0] == 'w' else img.height)
        scales[name] = scale
        small = shrink(img, scale)
        if name == 'keg':  # redder than a regular barrel, so it can be told apart in the dark
            r, g, b, a = small.split()
            small = Image.merge('RGBA', (r.point(lambda v: min(255, int(v * 1.25 + 12))), g.point(lambda v: int(v * 0.62)), b.point(lambda v: int(v * 0.6)), a))
        out = outlined(small)
        out.save(OUT / f'{name}.png')
        print(f'{name}: {out.width}x{out.height}')
    statue(sheet).save(OUT / 'statue.png')
    for name, img in zip(('spikes', 'spikes-up'), trap(sheet)):
        img.save(OUT / f'{name}.png')


if __name__ == '__main__':
    main()
