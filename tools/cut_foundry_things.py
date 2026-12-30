"""Cuts the furnishings of the Foundry, the arena of the Bellfounder, the melting vat, the room of penance and more things for the shop
out of Gemini sheets (pink background).

Usage: python tools/cut_foundry_things.py
Input: assets/gfx/sources/{foundry-2,foundry-3,foundry-floor,rooms-2,shop-2}.png
Output: assets/gfx/props/*.png, assets/gfx/dungeon/*.png, assets/gfx/effects/*.png, assets/gfx/life/salamander.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLORS = 40

# For every sheet: columns, rows and things in reading order as (folder, name, width in world pixels); None is cut elsewhere.
THINGS = {
    'foundry-2': (5, 4, [
        ('props', 'statue-founder', 20), ('props', 'statue-bellmaid', 17), ('props', 'statue-bellhead', 19), ('props', 'ruin-hammer', 23), ('props', 'ruin-melted', 23),
        ('props', 'rock-slag', 24), ('props', 'rock-rust', 23), ('props', 'coalheap', 27), ('props', 'ingots', 29), ('props', 'ironpillar', 15),
        ('props', 'smelter', 34), ('props', 'claymould', 37), ('props', 'crackedbell', 25), ('props', 'toolrack', 34), ('props', 'gear', 25),
        ('props', 'chainhook', 9), ('props', 'coalbarrow', 31), ('props', 'waterbutt', 21), ('props', 'brokenmould', 24), ('props', 'workbench', 36),
    ]),
    'foundry-3': (4, 4, [
        ('effects', 'mould-left', 21), ('effects', 'mould-right', 21), ('effects', 'mould-shut', 24), ('effects', 'mould-broken', 45),
        ('effects', 'ladle', 38), ('effects', 'ladle-pour', 35), ('dungeon', 'spout', 20), ('dungeon', 'spout-pour', 20),
        None, None, None, ('effects', 'founder-armor', 42),
        ('effects', 'founder-hammer', 20), ('props', 'bellrack', 58), ('dungeon', 'furnacedoor', 21), ('props', 'bellheap', 38),
    ]),
    # What only lies on the floor. The grate is drawn at an angle and the floor is not, so it stays out.
    'foundry-floor': (5, 4, [
        ('props', 'floorhook', 29), ('props', 'tongs', 24), ('props', 'floorhammer', 25), ('props', 'gloves', 18), ('props', 'apron', 21),
        ('props', 'coals', 20), ('props', 'looseingots', 22), ('props', 'coldslag', 26), ('props', 'coldbronze', 24), ('props', 'swarf', 19),
        ('props', 'mouldhalf', 20), ('props', 'bellshards', 24), ('props', 'smallbell', 14), ('props', 'oldladle', 24), ('props', 'floorgear', 22),
        None, ('props', 'plank', 25), ('props', 'bellsketch', 19), ('props', 'spiltbucket', 20), ('props', 'bonehand', 19),
    ]),
    'rooms-2': (5, 4, [
        None, None, None, None, ('dungeon', 'penance-circle', 66),
        None, None, None, None, ('props', 'vattable', 34),
        None, None, None, None, None,
        ('dungeon', 'tallymarks', 18), ('props', 'thorncandles', 17), ('props', 'bloodbowl', 20), ('props', 'irons', 25), ('props', 'handbanner', 17),
    ]),
    'shop-2': (4, 5, [
        None, None, None, None,
        ('dungeon', 'shop-rug', 92), ('dungeon', 'pawprints', 66), ('dungeon', 'spilledcoins', 26), ('dungeon', 'trapdoor', 31),
        ('props', 'shopcrates', 33), ('props', 'grainsacks', 32), ('props', 'swordbarrel', 21), ('props', 'cheesetable', 28),
        ('dungeon', 'shoplantern', 11), ('dungeon', 'garland', 44), ('dungeon', 'bottleshelf', 42), ('props', 'coinscales', 25),
        ('props', 'coatrack', 19), ('props', 'drawerbed', 31), ('props', 'noticeboard', 31), ('props', 'coinjar', 13),
    ]),
}
# Strips of frames that share a scale and stand on the same spot: sheet, cells, folder, name, width of the first one in world pixels
# and the share of a cell that is left out at the top.
STRIPS = [
    ('rooms-2', range(5, 9), 'props', 'vat', 52, 0),
    ('rooms-2', range(10, 15), 'props', 'maiden', 26, 0),
    ('foundry-3', (8, 9, 10), 'props', 'trough', 64, 0.465),
    ('shop-2', range(4), 'life', 'salamander', 18, 0),
]
# How pink a pixel may be: a flame that shines on the floor blends with the background.
LIMIT = {'shoplantern': 24, 'furnacedoor': 26, 'vat': 26, 'penance-circle': 40, 'pawprints': 90}


def strip(sheet, cols, rows, cells, name, wide, top):
    """Frames of one size: the middle of a cell stays in the middle, and whatever stands lowest in it at the bottom."""
    w, h = sheet.width / cols, sheet.height / rows
    parts, k = [], None
    for i in cells:
        c, r = i % cols, i // cols
        cell = sheet.crop((round(c * w), round((r + top) * h), round((c + 1) * w), round((r + 1) * h)))
        whole = cut(cell, 0, 1, 1, limit=LIMIT.get(name, 40))
        k = k or wide * DENSITY / whole.width
        left = next(x for x in range(cell.width) if any(pinkness(cell.getpixel((x, y))) <= LIMIT.get(name, 40) for y in range(0, cell.height, 2)))
        parts.append((outlined(shrink(whole, k, COLORS), OUTLINE), round((left - w / 2) * k)))
    half = max(max(-x, img.width + x) for img, x in parts) + 1
    tall = max(img.height for img, _ in parts)
    out = Image.new('RGBA', (half * 2 * len(parts), tall))
    for i, (img, x) in enumerate(parts):
        out.alpha_composite(img, (i * half * 2 + half + x, tall - img.height))
    return out


def pinkness(p):
    return min(p[0], p[2]) - p[1]


def alone(img, least):
    """Without specks that do not touch the thing itself."""
    px, w, h, seen = img.load(), img.width, img.height, set()
    for start in [(x, y) for y in range(h) for x in range(w)]:
        if start in seen or not px[start][3]:
            continue
        part, todo = set(), [start]
        while todo:
            x, y = todo.pop()
            if (x, y) in part or not (0 <= x < w and 0 <= y < h) or not px[x, y][3]:
                continue
            part.add((x, y))
            todo += [(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)]
        seen |= part
        if len(part) < least:
            for p in part:
                px[p] = (0, 0, 0, 0)
    return img.crop(img.getbbox())


def muddy(img):
    """Prints that let the pink of the sheet through get the colour of dirt."""
    out = Image.new('RGBA', img.size)
    out.paste((38, 27, 25, 255), (0, 0), img.getchannel('A'))
    return out


def watery(img):
    """Spilled water had taken some of the pink of the sheet."""
    out = img.copy()
    # Only where it lies, because the hoops of the bucket are bluish as well
    for x in range(round(out.width * 0.36), out.width):
        for y in range(round(out.height * 0.55), out.height):
            r, g, b, a = out.getpixel((x, y))
            if a and b > g + 8 and b > r:
                out.putpixel((x, y), (round(min(r, g) * 0.75), round(g * 1.05), b, a))
    return out


def carved(img):
    """A lion head without its slab, in the colour of the wall it grows out of; what runs out of its mouth stays as it is."""
    out = Image.new('RGBA', img.size)
    for x in range(img.width):
        for y in range(img.height):
            r, g, b, a = img.getpixel((x, y))
            stream = r > 190 and g > 120 and y > 24
            d = (abs((x - 20.5) / 16) ** 2.3 + abs((y - 21) / 19) ** 2.3) ** (1 / 2.3)
            if not a or (d >= 1 and not stream):
                continue
            # The edge sinks into the shadow of the wall
            k = 1 if stream or d < 0.84 else (1 - d) / 0.16
            warm = (1, 1, 1) if stream else (1.16 * (0.5 + 0.5 * k), 1.02 * (0.5 + 0.5 * k), 0.92 * (0.5 + 0.5 * k))
            out.putpixel((x, y), (*(min(255, round(v * w)) for v, w in zip((r, g, b), warm)), 255 if k == 1 else round(90 + 165 * k)))
    return out


def bound(img, frames):
    """A stone trough with iron straps and rivets, and with brighter water in it."""
    out, wide = img.copy(), img.width // frames
    for x in range(out.width):
        for y in range(out.height):
            r, g, b, a = out.getpixel((x, y))
            if a and b > r + 22 and b > 70:
                out.putpixel((x, y), (round(r * 0.8), min(255, round(g * 1.22 + 6)), min(255, round(b * 1.3 + 10)), a))
    # Glints on still water had lost their colour
    blue = lambda x, y: out.getpixel((x, y))[2] > out.getpixel((x, y))[0] + 60
    for y in range(8, 18):
        row = [x for x in range(wide) if blue(x, y)]
        for x in range(min(row, default=0), max(row, default=-1)):
            if not blue(x, y):
                out.putpixel((x, y), (132, 200, 232, 255))
    dark, mid, light, rivet = (19, 12, 14, 255), (74, 60, 58, 255), (138, 117, 102, 255), (216, 195, 173, 255)
    lip, foot = 18, out.height - 2
    for f in range(frames):
        for at in (17, 63, 109):
            left = f * wide + at
            for y in range(lip, foot):
                for x in range(9):
                    edge = x in (0, 8) or y in (lip, foot - 1)
                    out.putpixel((left + x, y), dark if edge else light if x == 1 or y == lip + 1 else (45, 34, 36, 255) if x == 7 or y in (26, 27) else mid)
            for y in (21, 31, 39):
                for dx, dy, color in ((0, 0, rivet), (1, 0, rivet), (2, 0, light), (0, 1, light), (1, 1, light), (2, 1, dark), (0, 2, dark), (1, 2, dark), (2, 2, dark)):
                    out.putpixel((left + 3 + dx, y + dy), color)
    return out


def main():
    for name, (cols, rows, things) in THINGS.items():
        sheet = Image.open(GFX / f'sources/{name}.png').convert('RGB')
        for i, thing in enumerate(things):
            if not thing:
                continue
            folder, key, wide = thing
            img = cut(sheet, i, cols, rows, limit=LIMIT.get(key, 45))
            img = shrink(img, wide * DENSITY / img.width, COLORS)
            img = muddy(img) if key == 'pawprints' else outlined(alone(img, 30) if key == 'swordbarrel' else img, OUTLINE)
            if key.startswith('spout'):
                img = carved(img)
            if key == 'spiltbucket':
                img = watery(img)
            img.save(GFX / folder / f'{key}.png', optimize=True)
            print(key, img.size)
    for name, cells, folder, key, wide, top in STRIPS:
        cols, rows, _ = THINGS[name]
        sheet = Image.open(GFX / f'sources/{name}.png').convert('RGB')
        img = strip(sheet, cols, rows, cells, key, wide, top)
        if key == 'trough':
            img = bound(img, len(cells))
        img.save(GFX / folder / f'{key}.png', optimize=True)
        print(key, img.size, len(cells))

if __name__ == '__main__':
    main()
