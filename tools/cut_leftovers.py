"""Cuts what time and earlier fights have left behind out of two Gemini sheets (6x4 grids on pink).

abandoned.png: old furniture, webs and a spider for the hidden rooms, and the great anvil of the forgotten forge.
battlefield.png: the dead, their weapons and the marks on the floor of the arena.

Usage: python tools/cut_leftovers.py
Output: assets/gfx/props/*.png, assets/gfx/dungeon/{webs,bloodstain,crater,clawmarks}.png, assets/gfx/life/spider.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 6, 4
# The rows of the first sheet are not equal: where each of them ends, as a part of the height.
OLD_ROWS = (0, 0.288, 0.573, 0.818, 1)
# Cells, then the name and the width (w) or height (h) in world pixels.
ABANDONED = {
    2: ('sunkshelf', 'w', 38), 3: ('bareshelf', 'w', 33), 4: ('fallenshelf', 'w', 46), 5: ('wardrobe', 'w', 38), 6: ('brokenchair', 'w', 25), 7: ('brokentable', 'w', 40),
    8: ('oldclock', 'w', 19), 9: ('sacks', 'w', 34), 10: ('coveredchair', 'w', 29), 11: ('potsherds', 'w', 30), 13: ('webbed', 'w', 19),
    20: ('sandheap', 'w', 36), 21: ('fallenbeams', 'w', 34), 22: ('oldcarpet', 'w', 56), 23: ('puddle', 'w', 34),
}
BATTLEFIELD = {
    0: ('deadknight', 'w', 36), 1: ('deadgladiator', 'w', 33), 2: ('deadshield', 'w', 38), 3: ('deadwarrior', 'w', 38), 4: ('crawler', 'w', 32), 5: ('helmheap', 'w', 36),
    6: ('stuckblade', 'h', 31), 7: ('stuckspear', 'h', 33), 8: ('stuckaxe', 'h', 28), 9: ('stuckarrows', 'h', 23), 10: ('stuckhelm', 'h', 28), 11: ('stuckshield', 'h', 27),
    12: ('leanspears', 'h', 39), 13: ('leanshield', 'h', 29), 14: ('brokenrack', 'w', 36), 15: ('leanhammer', 'h', 30), 16: ('choppost', 'h', 32), 17: ('dummy', 'h', 34),
    18: ('brokenblade', 'w', 27), 19: ('brokenspear', 'w', 30), 20: ('brokenaxe', 'w', 25),
}
# Those who lie flat do not need the sand under them, the room has its own.
SWEPT = ('deadknight', 'deadgladiator', 'deadwarrior', 'brokenrack', 'leanspears', 'leanshield')
# Drawn a little from the side: how much to push the right end down, so it faces the player.
TILTED = {'fallenshelf': 0.1}
# The great anvil before and after the strike, the web curtain, and the spider: on its thread, pulled in, curled up and seen from above.
ANVIL, ANVIL_WIDE, WEBS, WEBS_WIDE, WEBS_LONG, SPIDER, SPIDER_WIDE = (0, 1), 46, 12, 50, 0.66, (14, 15, 16, 17), 13
# Marks on the floor: a stain, and two pictures of four slabs that become a shade to be laid on any floor.
STAIN, STAIN_WIDE, CRATER, CLAWS = 21, 40, 22, 23


def old_cell(sheet, index, limit=40):
    """A thing from the first sheet."""
    c, r = index % COLS, index // COLS
    box = [round(v) for v in (c * sheet.width / COLS, OLD_ROWS[r] * sheet.height, (c + 1) * sheet.width / COLS, OLD_ROWS[r + 1] * sheet.height)]
    return cut(sheet.crop(box), 0, 1, 1, limit=limit)


def war_cell(sheet, index, limit=40):
    return cut(sheet, index, COLS, ROWS, limit=limit)


def levelled(img, slope):
    out = img.transform((img.width, round(img.height + img.width * slope)), Image.AFFINE, (1, 0, 0, -slope, 1, 0), Image.NEAREST)
    return out.crop(out.getbbox())


def misty(img):
    """A web can be seen through: only its brightest threads are solid."""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            v = (r + g + b) / 3
            px[x, y] = (round(v), round(v), round(min(255, v * 1.05)), max(0, min(225, round((v - 74) * 2)))) if a else (0, 0, 0, 0)
    return img


def each(img, change):
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            if px[x, y][3]:
                px[x, y] = change(*px[x, y][:3])
    return img


def dried(img):
    """What has mixed with the pink of the background becomes brown again."""
    return each(img, lambda r, g, b: (round(r * 0.7), g, round(g * 0.85), 255) if min(r, b) - g > 10 else (r, g, b, 255))


def sandy(r, g, b, *_):
    return r > 118 and 34 < r - b < 118 and 12 < r - g < 58


def swept(img):
    """Removes sand that can be reached from the outside; whatever has a dark outline stays."""
    px, todo = img.load(), [(x, y) for x in range(img.width) for y in range(img.height) if not img.getpixel((x, y))[3]]
    while todo:
        x, y = todo.pop()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < img.width and 0 <= ny < img.height and px[nx, ny][3] and sandy(*px[nx, ny]):
                px[nx, ny] = (0, 0, 0, 0)
                todo.append((nx, ny))
    return specks(img)


def specks(img, least=60):
    """Drops crumbs that are left when the sand around them is gone."""
    px, seen = img.load(), set()
    for sy in range(img.height):
        for sx in range(img.width):
            if (sx, sy) in seen or not px[sx, sy][3]:
                continue
            todo, part = [(sx, sy)], []
            seen.add((sx, sy))
            while todo:
                x, y = todo.pop()
                part.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < img.width and 0 <= ny < img.height and (nx, ny) not in seen and px[nx, ny][3]:
                        seen.add((nx, ny))
                        todo.append((nx, ny))
            if len(part) < least:
                for at in part:
                    px[at] = (0, 0, 0, 0)
    return img.crop(img.getbbox())


def grounded(img):
    """An outline for everything but sand, which has to melt into the floor."""
    out = outlined(img)
    px = out.load()
    bare = [(x, y) for x in range(out.width) for y in range(out.height) if px[x, y] == OUTLINE]
    near = lambda x, y: [px[n] for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)) if 0 <= n[0] < out.width and 0 <= n[1] < out.height and px[n][3] and px[n] != OUTLINE]
    for x, y in [(x, y) for x, y in bare if near(x, y) and all(sandy(*p) for p in near(x, y))]:
        px[x, y] = (0, 0, 0, 0)
    return out


def shade(img, size):
    """The marks of a picture of slabs without its stone: darker places darken any floor, lighter ones light it up, sand stays sand."""
    small = img.convert('RGB').resize((size, size), Image.BOX)
    values = sorted(sum(small.getpixel((x, y))) / 3 for x in range(size) for y in range(size))
    stone, out = values[int(len(values) * 0.62)], Image.new('RGBA', (size, size))
    for y in range(size):
        for x in range(size):
            r, g, b = small.getpixel((x, y))
            off = (r + g + b) / 3 - stone
            if r - b > 26:
                out.putpixel((x, y), (r, g, b, 190))
            elif off < -9:
                out.putpixel((x, y), (8, 6, 11, min(235, round(-off * 4.2))))
            elif off > 9:
                out.putpixel((x, y), (214, 206, 222, min(90, round(off * 2.2))))
    return out


def save(img, path):
    img.save(GFX / f'{path}.png', optimize=True)
    print(path, img.size)


def main():
    old, war = (Image.open(GFX / f'sources/{name}.png').convert('RGB') for name in ('abandoned', 'battlefield'))
    for sheet, cell, things in ((old, old_cell, ABANDONED), (war, war_cell, BATTLEFIELD)):
        for i, (name, side, size) in things.items():
            img = dried(cell(sheet, i))
            img = levelled(img, TILTED[name]) if name in TILTED else img
            img = swept(img) if name in SWEPT else img
            small = shrink(img, size * DENSITY / (img.width if side == 'w' else img.height), 36)
            save(grounded(small), f'props/{name}')

    hot, cold = (dried(old_cell(old, i)) for i in ANVIL)
    for img, name in ((hot, 'greatanvil'), (cold, 'greatanvil-open')):
        save(outlined(shrink(img, ANVIL_WIDE * DENSITY / hot.width, 40)), f'props/{name}')

    webs = old_cell(old, WEBS, 26)
    webs = webs.resize((webs.width, round(webs.height * WEBS_LONG)), Image.NEAREST)  # the wall in the game is low
    save(misty(shrink(webs, WEBS_WIDE * DENSITY / webs.width, 16)), 'dungeon/webs')

    spiders = [old_cell(old, i) for i in SPIDER]
    k = SPIDER_WIDE * DENSITY / spiders[0].width
    spiders = [outlined(shrink(img, k, 14)) for img in spiders]
    side = max(max(img.size) for img in spiders)
    strip = Image.new('RGBA', (side * len(spiders), side))
    for i, img in enumerate(spiders):
        strip.paste(img, (i * side + (side - img.width) // 2, (side - img.height) // 2))
    save(strip, 'life/spider')

    stain = dried(war_cell(war, STAIN, 60))
    save(shrink(stain, STAIN_WIDE * DENSITY / stain.width, 8), 'dungeon/bloodstain')
    for i, name in ((CRATER, 'crater'), (CLAWS, 'clawmarks')):
        save(shade(war_cell(war, i, 60), 2 * 16 * DENSITY), f'dungeon/{name}')


if __name__ == '__main__':
    main()
