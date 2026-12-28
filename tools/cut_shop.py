"""Cuts the shop out of a Gemini sheet (4x4 grid on pink): the keeper, furniture and padlocks. Also builds the pedestal of the armory.

Usage: python tools/cut_shop.py
Input: assets/gfx/sources/shop.png   Output: assets/gfx/props/*.png, assets/gfx/items/charge.png, assets/gfx/dungeon/{sign-shop,lock*}.png
Needs Pillow (pip install pillow).
"""
from PIL import Image, ImageOps

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 4, 4
# The keeper: cells of the frames idle, peeking rat, welcome, coin, no money, panic and the empty coat, and the height of the first one in world pixels.
KEEPER, KEEPER_TALL = range(7), 35
# Same order as on the sheet from the eighth cell: folder, name and size in world pixels ('w' for the width, 'h' for the height).
THINGS = [
    ('props', 'rat', 'w', 19), ('props', 'counter', 'w', 65), ('props', 'cushion', 'w', 27), ('props', 'junk', 'w', 31),
    ('dungeon', 'sign-shop', 'h', 28), ('props', 'cheese', 'w', 23), ('props', 'lanterns', 'h', 37),
    ('dungeon', 'lock', 'w', 33), ('dungeon', 'lock-broken', 'w', 33),
]
# Side doors are narrow, so only the padlock hangs there: the part of the picture without the chains.
LOCK = (0.3, 0.7)

# The plinth of the pedestal in drawing pixels, from the top: width, height and colours of its rows (light edge, stone, dark edge).
STONE = {'light': '#b9b3a6', 'stone': '#8f897d', 'deep': '#6f695f', 'dark': '#4b4650'}
PLINTH = [(48, 7), (42, 2), (40, 17), (44, 2), (50, 7)]
# How much of the cushion's stool is left out, as a share of its height, and how deep it sinks into the plinth.
STOOL, SINK = 0.36, 5
CUSHION_WIDE = 50


def small(sheet, i, side, size, colors=32):
    img = cut(sheet, i, COLS, ROWS, limit=40)
    return outlined(shrink(img, size * DENSITY / (img.width if side == 'w' else img.height), colors), OUTLINE)


def keeper(sheet):
    """Frames of one size: the middle of the cell stays in the middle, the feet at the bottom."""
    w, h = sheet.width / COLS, sheet.height / ROWS
    cells, k = [], None
    for i in KEEPER:
        img = cut(sheet, i, COLS, ROWS, limit=40)
        k = k or KEEPER_TALL * DENSITY / img.height
        c, r = i % COLS, i // COLS
        # Where the drawing begins in its cell
        cell = sheet.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h)))
        px = cell.load()
        left = next(x for x in range(cell.width) if any(min(px[x, y][0], px[x, y][2]) - px[x, y][1] <= 40 for y in range(cell.height)))
        cells.append((outlined(shrink(img, k, 40), OUTLINE), round((left - w / 2) * k)))
    half = max(max(-x, img.width + x) for img, x in cells) + 1
    tall = max(img.height for img, _ in cells)
    strip = Image.new('RGBA', (half * 2 * len(cells), tall))
    for i, (img, x) in enumerate(cells):
        strip.alpha_composite(img, (i * half * 2 + half + x, tall - img.height))
    alive = half * 2 * (len(cells) - 1)
    return strip.crop((0, 0, alive, tall)), cells[-1][0]


def pedestal(sheet):
    """A stone plinth seen straight from the front, with the cushion of the shop on top."""
    stool = cut(sheet, 9, COLS, ROWS, limit=40)
    soft = shrink(stool.crop((0, 0, stool.width, round(stool.height * (1 - STOOL)))), CUSHION_WIDE / stool.width, 28)
    wide = max(w for w, _ in PLINTH)
    stone = Image.new('RGBA', (wide, sum(h for _, h in PLINTH)))
    px, y0 = stone.load(), 0
    rgb = {k: tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)) + (255,) for k, v in STONE.items()}
    for n, (w, h) in enumerate(PLINTH):
        x0 = (wide - w) // 2
        for y in range(h):
            for x in range(w):
                tone = 'light' if y == 0 and h > 2 else 'dark' if h == 2 or y == h - 1 else 'stone'
                if tone == 'stone' and (x < 2 or x >= w - 2):
                    tone = 'light' if x < 2 else 'deep'
                # Grain of the stone
                elif tone == 'stone' and (x * 7 + y * 13 + x * y) % 23 < 3:
                    tone = 'deep'
                if n == 2 and 5 <= x < w - 5 and 3 <= y < h - 3:  # the sunken panel
                    edge = x == 5 or y == 3
                    tone = 'dark' if edge else 'light' if x == w - 6 or y == h - 4 else 'deep'
                px[x0 + x, y0 + y] = rgb[tone]
        y0 += h
    # Seams between the blocks of the base and a few chips
    for x, y in ((17, stone.height - 5), (17, stone.height - 4), (17, stone.height - 3), (17, stone.height - 2), (34, stone.height - 4), (34, stone.height - 3), (34, stone.height - 2), (33, 2), (34, 3), (34, 4)):
        px[x, y] = rgb['dark']
    out = Image.new('RGBA', (max(wide, soft.width), soft.height - SINK + stone.height))
    out.alpha_composite(stone, ((out.width - wide) // 2, soft.height - SINK))
    out.alpha_composite(soft, ((out.width - soft.width) // 2, 0))
    return outlined(out, OUTLINE)


def charge():
    """The power crystal for sale: the biggest shard of the crystals under the Bell, pointed at both ends."""
    shard = Image.open(GFX / 'props/crystal.png').convert('RGBA').crop((20, 1, 38, 20))
    tip = ImageOps.flip(shard.crop((0, 0, shard.width, 11)))
    out = Image.new('RGBA', (shard.width, shard.height + tip.height))
    out.paste(shard, (0, 0))
    out.paste(tip, (0, shard.height))
    return outlined(out.crop(out.getbbox()), OUTLINE)


def main():
    sheet = Image.open(GFX / 'sources/shop.png').convert('RGB')
    alive, coat = keeper(sheet)
    alive.save(GFX / 'props/keeper.png', optimize=True)
    coat.save(GFX / 'props/keeper-open.png', optimize=True)
    pedestal(sheet).save(GFX / 'props/pedestal.png', optimize=True)
    charge().save(GFX / 'items/charge.png', optimize=True)
    for i, (folder, name, side, size) in enumerate(THINGS):
        img = small(sheet, len(KEEPER) + i, side, size)
        img.save(GFX / folder / f'{name}.png', optimize=True)
        if name.startswith('lock'):
            a, b = LOCK
            img.crop((round(img.width * a), 0, round(img.width * b), img.height)).save(GFX / folder / f'{name}-side.png', optimize=True)


if __name__ == '__main__':
    main()
