"""Cuts the furnishings of every floor and the small animals of the background out of Gemini sheets (pink background).

Usage: python tools/cut_floor_things.py
Input: assets/gfx/sources/{floor-crypts,floor-nests,floor-bell,life}.png   Output: assets/gfx/props/*.png, assets/gfx/life/*.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import DENSITY, GFX, OUTLINE, outlined, shrink

COLS, ROWS = 4, 4
# Width of the plinth under a statue in world pixels, without the outline; the same as under the first statue of the game.
PLINTH = 19

# For every sheet: the width of a plinth on it as a share of the sheet, then names in reading order.
# A number is the width of the whole drawing in world pixels; without it a thing keeps the scale of the statues.
SHEETS = {
    'floor-crypts': (0.0957, [
        'statue-angel', 'statue-kneeling', 'statue-king', 'statue-veiled',
        'ruin-angel', 'ruin-knight', 'ruin-king', 'ruin-ivy',
        ('rock-ivy', 19), ('rock-cobweb', 21), ('rock-skull', 18), ('tombstone', 16),
        ('gravecross', 14), ('urns', 25), ('stubs', 21), ('fence', 27),
    ]),
    'floor-nests': (0.0865, [
        'statue-webbed', 'statue-rooted', 'statue-mushrooms', 'statue-eggs',
        'ruin-mushroom', 'ruin-nest', ('stoneface', 32), 'statue-idol',
        ('rock-moss', 22), ('rock-roots', 22), ('rock-slime', 22), ('rock-mushrooms', 19),
        ('fern', 20), ('stump', 23), ('paleshrooms', 13), ('pod', 18),
    ]),
    'floor-bell': (0.0935, [
        'statue-ringer', 'statue-deaf', 'statue-crystals', ('sunkangel', 38),
        'ruin-crystals', 'ruin-sunk', 'ruin-feet', ('stonehand', 21),
        ('rock-barnacles', 25), ('rock-algae', 25), ('rock-shards', 25), ('rock-chained', 24),
        ('kelp', 19), ('shells', 23), ('corals', 21), ('handbell', 15),
    ]),
}
COLORS = 40

# Animals, one in a row of four frames: names and the width of the widest frame in world pixels.
ANIMALS = [('rat', 15), ('moth', 9), ('bat', 18), ('beetle', 8), ('fish', 13), ('crab', 11)]


def clean(img):
    """Transparent instead of pink. The edge between the two is a blend, so it goes by how pink a pixel is."""
    img = img.convert('RGBA')
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, _ = px[x, y]
            if min(r, b) - g > 60 and abs(r - b) < 70:
                px[x, y] = (0, 0, 0, 0)
    return img


def runs(filled, gap):
    """Ranges of filled lines; empty stretches shorter than the gap do not split them."""
    out = []
    for i, on in enumerate(filled):
        if not on:
            continue
        if out and i - out[-1][1] <= gap:
            out[-1][1] = i + 1
        else:
            out.append([i, i + 1])
    return out


def lines(img, axis):
    """For every column (axis 0) or row (axis 1): is there anything in it."""
    alpha = img.getchannel('A')
    small = alpha.resize((img.width, 1) if axis == 0 else (1, img.height), Image.BOX)
    return [v > 0 for v in small.tobytes()]


def widest(parts, count):
    """Joins ranges over the narrowest gaps until so many are left."""
    parts = [list(p) for p in parts]
    while len(parts) > count:
        i = min(range(len(parts) - 1), key=lambda k: parts[k + 1][0] - parts[k][1])
        parts[i:i + 2] = [[parts[i][0], parts[i + 1][1]]]
    return parts


def cells(sheet):
    """Things on the sheet in reading order. The columns are not always where a grid would have them, so they are found by the empty space between them."""
    out = {}
    for c, (x0, x1) in enumerate(widest(runs(lines(sheet, 0), 6), COLS)):
        column = sheet.crop((x0, 0, x1, sheet.height))
        rows = widest(runs(lines(column, 1), 3), ROWS)
        assert len(rows) == ROWS, (c, rows)
        for r, (y0, y1) in enumerate(rows):
            thing = column.crop((0, y0, column.width, y1))
            out[r * COLS + c] = thing.crop(thing.getbbox())
    return [out[i] for i in range(COLS * ROWS)]


def blinded(img):
    """No light in the eyes: only what is alive looks at the hero."""
    px = img.load()
    for y in range(img.height // 3):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a and r > 120 and r - b > 60:
                px[x, y] = (24, 20, 28, 255)
    return img


def faded(img):
    """The thin wings of the beetle have caught some of the pink around them."""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a and min(r, b) - g > 8 and r > 90:
                px[x, y] = (g + 22, g + 24, g + 6, a)
    return img


def furnishings():
    for source, (plinth, things) in SHEETS.items():
        sheet = clean(Image.open(GFX / f'sources/{source}.png'))
        for thing, img in zip(things, cells(sheet)):
            name, wide = thing if isinstance(thing, tuple) else (thing, None)
            scale = (wide * DENSITY - 2) / img.width if wide else PLINTH * DENSITY / (plinth * sheet.width)
            small = shrink(img, scale, COLORS)
            if name == 'statue-webbed':
                small = blinded(small)
            out = outlined(small, OUTLINE)
            out.save(GFX / f'props/{name}.png')
            print(f'{name}: {out.width}x{out.height}')


def animals():
    sheet = clean(Image.open(GFX / 'sources/life.png'))
    w, h = sheet.width // COLS, sheet.height / len(ANIMALS)
    for r, (name, wide) in enumerate(ANIMALS):
        frames = [sheet.crop((c * w, round(r * h), (c + 1) * w, round((r + 1) * h))) for c in range(COLS)]
        boxes = [f.getbbox() for f in frames]
        # Frames keep their place in the cell, so nothing jumps when they change
        left, top, right, bottom = (pick(b[i] for b in boxes) for i, pick in enumerate((min, min, max, max)))
        half = max(w / 2 - left, right - w / 2)
        scale = wide * DENSITY / max(b[2] - b[0] for b in boxes)
        done = [outlined(faded(shrink(f.crop((round(w / 2 - half), top, round(w / 2 + half), bottom)), scale, 20)), OUTLINE) for f in frames]
        strip = Image.new('RGBA', (done[0].width * COLS, done[0].height))
        for c, f in enumerate(done):
            strip.alpha_composite(f, (c * f.width, 0))
        (GFX / 'life').mkdir(exist_ok=True)
        strip.save(GFX / f'life/{name}.png')
        print(f'{name}: {COLS} frames {done[0].width}x{done[0].height}')


furnishings()
animals()
