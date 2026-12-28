"""Cuts the Witch, the Cleric, their rooms, their items and the curses out of five Gemini sheets on pink.

Usage: python tools/cut_bargain.py
Input: assets/gfx/sources/{bargain-people,bargain-rooms,witch-items,cleric-items,curses}.png
Output: assets/gfx/props/*.png, assets/gfx/dungeon/{arch-witch,arch-cleric}-*.png and window.png, assets/gfx/life/frog.png, assets/gfx/items/*.png
Needs Pillow (pip install pillow).
"""
import math
import random

from PIL import Image, ImageDraw

from cut_dungeon import TURNS, shortened, side_arch
from sheet import DENSITY, GFX, OUTLINE, cut, outlined, quantized, shrink

# Height of each person on the sheet, from the ground to the top of the highest frame, and in the game in world pixels.
WITCH, CLERIC = (range(0, 8), (377, 22), 37), (range(8, 16), (365, 29), 34)
# Things from the sheet of furnishings by their cells: name and width in world pixels.
ROOMS = {
    1: ('elixirs', 34), 2: ('alembic', 50), 3: ('rootstand', 23), 4: ('ratcage', 19), 5: ('frogjar', 17), 6: ('cat', 19), 7: ('herbs', 38), 8: ('skullcandle', 10), 9: ('spiltpot', 21),
    11: ('holyaltar', 43), 13: ('marblestand', 16), 14: ('kneeler', 19), 15: ('votives', 26), 16: ('font', 19),
}
THORNS, MARBLE, WINDOW, FROG = 0, 10, 12, (17, 18, 19)
FROG_WIDE = 10
WITCH_ITEMS = ['frog', 'doll', 'drinkme', 'needle', 'ink', 'hour', 'venom', 'sixth', 'moon', 'stone', 'abyss', 'broom', 'giantbone', 'kiss', 'straw', 'nail', 'signature', 'apple', 'witchfire', 'borrowed']
CLERIC_ITEMS = ['holywater', 'rosary', 'halo', 'wings', 'gravelight', 'bread', 'whitecandle', 'indulgence', 'serenity', 'stillness', 'altarbell', 'alms', 'penance', 'exorcism', 'firstword', 'prayer', 'veil', 'secondchance', 'pilgrim', 'cloak']
CURSES = ['moth', 'lead', 'purse', 'cold', 'restless', 'lastword', 'rust', 'context', 'fame', 'scatter', 'thick', 'badluck', 'guest', 'laststand']
# Longer side of an item and of a seal, and the hearts on the prices, in world pixels.
ITEM, SEAL, HEART = 15, 15, 12
# Violet would be taken for the background.
KEEP_VIOLET = {'abyss'}
# Light painted over the pink has taken some of it: here it becomes warm again.
WARM = {'halo', 'whitecandle', 'drinkme', 'pilgrim'}


def sheet(name):
    return Image.open(GFX / f'sources/{name}.png').convert('RGB')


def save(img, path):
    img.save(GFX / f'{path}.png', optimize=True)
    print(path, img.size)


def bare(cell):
    """The cell without the pink and without the glow that a light throws on it."""
    cell, px = cell.convert('RGBA'), None
    px = cell.load()
    for y in range(cell.height):
        for x in range(cell.width):
            r, g, b, _ = px[x, y]
            if min(r, b) - g > 26:
                px[x, y] = (0, 0, 0, 0)
    return cell


def warm(img):
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a and r > 150 and b > g * 0.82:
                px[x, y] = (r, max(g, round(r * 0.8)), round(max(g, r * 0.8) * 0.68), a)
    return img


def person(img, frames, on_sheet, tall):
    """Frames of one size in a row; everybody stays in the same place of the cell."""
    ground, top = on_sheet
    w, h = img.width // 4, img.height // 4
    cells = [bare(img.crop((i % 4 * w, i // 4 * h, i % 4 * w + w, i // 4 * h + h))).crop((0, top, w, ground)) for i in frames]
    boxes = [c.getbbox() for c in cells]
    half = max(max(w // 2 - b[0], b[2] - w // 2) for b in boxes) + 2
    k = tall * DENSITY / (ground - top)
    size = (round(half * 2 * k), tall * DENSITY)
    strip = Image.new('RGBA', (size[0] * len(cells), size[1]))
    for i, c in enumerate(cells):
        strip.paste(c.crop((w // 2 - half, 0, w // 2 + half, c.height)).convert('RGBa').resize(size, Image.BOX).convert('RGBA'), (i * size[0], 0))
    return quantized(strip, 72), size[0]


def grounded(frame, rng):
    """The sheet cuts the cauldron off below its belly: here it gets a round bottom, three legs and a fire under it."""
    out = Image.new('RGBA', (frame.width, frame.height + 8))
    out.alpha_composite(frame)
    px, y0 = out.load(), frame.height - 1
    row = [x for x in range(frame.width) if px[x, y0][3]]
    left, right = row[0], row[-1]
    for k, inset in enumerate((1, 2, 4, 8, 14), 1):
        for x in range(left + inset, right - inset + 1):
            px[x, y0 + k] = tuple(round(v * (1 - k * 0.11)) for v in px[x, y0][:3]) + (255,)
    for leg in (left + 5, right - 7):
        for k in range(2, 9):
            for dx in range(3):
                px[leg + dx, y0 + k] = ((64, 62, 76, 255), (44, 42, 54, 255), (26, 24, 34, 255))[dx]
    middle = (left + right) // 2
    for x in range(left + 9, right - 8):
        flame = max(1, round(4 - abs(x - middle) / 5 + rng.uniform(-1.2, 1.2)))
        for k in range(flame):
            px[x, y0 + 8 - k] = ((255, 226, 130, 255), (232, 154, 60, 255), (190, 84, 44, 255), (122, 40, 36, 255))[min(3, k)] if px[x, y0 + 8 - k][3] == 0 else px[x, y0 + 8 - k]
    return out


def framed(strip, wide, change=lambda f, rng: f):
    frames = [outlined(change(strip.crop((x, 0, x + wide, strip.height)), random.Random(x))) for x in range(0, strip.width, wide)]
    out = Image.new('RGBA', (frames[0].width * len(frames), frames[0].height))
    for i, f in enumerate(frames):
        out.paste(f, (i * f.width, 0))
    return out


def small(img, wide, colors=36):
    return outlined(shrink(img, wide * DENSITY / img.width, colors))


def marble(q, turn, dx):
    """White stone with a golden line."""
    if q < 0.1 or 0.46 < q < 0.5 or 0.62 < q < 0.66:
        return 108, 104, 118
    if 0.5 <= q <= 0.62:
        return (240, 204, 122) if dx < 0 else (198, 152, 72)
    veins = math.sin(turn * 17 + q * 9) > 0.93
    base = (246, 243, 238) if q > 0.84 else (222, 217, 215) if q > 0.3 else (184, 179, 184)
    return tuple(round(v * (0.86 if veins else 1) * (0.94 if dx > 0 else 1)) for v in base)


def thorns(rng):
    """The side of a passage overgrown with thorns: twisted branches with spikes and a few roses along the curve of the arch."""
    img = side_arch(lambda q, turn, dx: (34, 28, 38) if q > 0.45 else (22, 18, 28))
    out = Image.new('RGBA', (img.width, img.height + 5))
    out.alpha_composite(img, (0, 5))
    d, cx, base = ImageDraw.Draw(out), (out.width - 1) / 2, out.height - 1
    at = lambda a, r: (cx + math.copysign(abs(math.cos(a)) ** 0.67, math.cos(a)) * (img.width / 2 - 1) * r, base - abs(math.sin(a)) ** 0.67 * (img.height - 2) * r)
    for n, (tone, shine) in enumerate((((40, 33, 44), (72, 62, 76)), ((52, 42, 54), (92, 78, 92)), ((44, 36, 47), (80, 68, 82)))):
        shift = rng.uniform(0, 6)
        for i in range(150):
            a = math.pi * i / 149
            x, y = at(a, 0.86 + 0.09 * math.sin(a * (9 + n * 2) + shift))
            d.ellipse((x - 1.5, y - 1.5, x + 1.5, y + 1.5), fill=tone)
            d.point((x - 0.5, y - 1.5), fill=shine)
    for i in range(23):
        a = math.pi * (i + 0.5 + rng.uniform(-0.3, 0.3)) / 23
        outward = i % 3 != 0
        x, y = at(a, 0.97 if outward else 0.78)
        r = 5 if outward else -4
        d.line((x, y, x + math.cos(a) * r, y - math.sin(a) * r), fill=(96, 82, 94), width=1)
    for a in (0.42, 1.18, 2.05, 2.74):
        x, y = at(a, 0.9)
        d.ellipse((x - 2.5, y - 2.5, x + 2.5, y + 2.5), fill=(150, 26, 40))
        d.point([(x, y - 1), (x - 1, y)], fill=(214, 62, 66))
        d.point([(x + 1, y + 1), (x, y + 2)], fill=(92, 14, 30))
    return outlined(out).crop((1, 0, out.width + 1, out.height + 1))


def arches(rooms):
    """A gate for every wall: the one in the north is drawn, the others are seen from above."""
    for name, cell, wide, cutaway, side in (
        ('witch', THORNS, 56, (0.56, 0.86), thorns(random.Random(7))),
        ('cleric', MARBLE, 50, (0.55, 0.86), side_arch(marble)),
    ):
        front = small(shortened(cut(rooms, cell, 5, 4, limit=26), *cutaway), wide, 40)
        save(front.crop((0, 0, front.width, front.height - 2)), f'dungeon/arch-{name}-n')
        px = side.load()
        # The passage itself is empty: only a dark line stays along the stones
        middle, todo, seen = side.width // 2, [], set()
        todo.append((middle, side.height - 3))
        while todo:
            x, y = todo.pop()
            if (x, y) in seen or not (0 <= x < side.width and 0 <= y < side.height) or px[x, y] != OUTLINE:
                continue
            seen.add((x, y))
            todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
        for x, y in seen:
            if all((x + dx, y + dy) in seen or y + dy >= side.height for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = (0, 0, 0, 0)
        for d, turn in TURNS.items():
            save(turn(side), f'dungeon/arch-{name}-{d}')


def frogs(rooms):
    """The frog of the Witch: it sits, puffs up and leaps; and the same frog with a crown, once a prince."""
    k = FROG_WIDE * DENSITY / cut(rooms, FROG[0], 5, 4, limit=26).width
    frames = [shrink(cut(rooms, i, 5, 4, limit=26), k, 14) for i in FROG]
    w, h = max(f.width for f in frames), max(f.height for f in frames) + 7
    for path, crown in (('life/frog', False), ('props/prince', True)):
        row = []
        for f in (*frames, frames[2]):
            cell = Image.new('RGBA', (w, h))
            at = ((w - f.width) // 2, h - f.height)
            cell.alpha_composite(f, at)
            if crown:
                px, x = cell.load(), at[0] + round(f.width * 0.74)
                top = next(y for y in range(h) if px[x, y][3])
                for dx, dy, tone in ((-2, -1, 1), (-1, -1, 0), (0, -1, 0), (1, -1, 0), (2, -1, 1), (-2, -2, 0), (0, -2, 0), (2, -2, 1), (-2, -3, 0), (0, -3, 0), (2, -3, 0)):
                    px[min(w - 1, x + dx), max(0, top + dy)] = ((255, 222, 110, 255), (206, 146, 50, 255))[tone]
            row.append(outlined(cell))
        out = Image.new('RGBA', (row[0].width * 4, row[0].height))
        for i, f in enumerate(row):
            out.paste(f, (i * f.width, 0))
        save(out, path)


def twogates():
    """The sign of both rooms among the statistics: one arch, half of thorns and half of white stone. Drawn here, because the real gates are too dark when small."""
    w, h, mid, top = 28, 30, 13.5, 14
    out = Image.new('RGBA', (w, h))
    px, rng = out.load(), random.Random(4)
    for y in range(h):
        for x in range(w):
            left, d = x < 14, math.hypot(x - mid, min(0, y - top)) if y < top else abs(x - mid)
            if d <= 6.4:
                glow = 0.45 + 0.55 * min(1, y / h)
                px[x, y] = tuple(round(c * glow) for c in ((96, 196, 84) if left else (246, 206, 118))) + (255,)
            elif d <= 12.4:
                lit = (12.4 - d) / 6
                if left:
                    px[x, y] = rng.choice([(74, 52, 92), (98, 72, 120), (132, 104, 156)] if lit > 0.3 else [(98, 72, 120), (150, 122, 172)]) + (255,)
                else:
                    px[x, y] = ((236, 230, 212) if lit > 0.35 else (196, 186, 164)) + (255,)
    # Berries on the thorns, a keystone where both halves meet
    for x, y in ((2, 17), (4, 8), (3, 25), (9, 3)):
        px[x, y] = px[x + 1, y] = (214, 52, 66, 255)
    for y in range(1, 8):
        for x in range(12, 16):
            px[x, y] = (232, 196, 106, 255) if y < 6 else (176, 132, 62, 255)
    save(outlined(out), 'items/twogates')


def items():
    for name, keys in (('witch-items', WITCH_ITEMS), ('cleric-items', CLERIC_ITEMS)):
        img = sheet(name)
        for i, key in enumerate(keys):
            part = cut(img, i, 5, 4, key in KEEP_VIOLET, 26)
            icon = shrink(part, ITEM * DENSITY / max(part.size), 32)
            save(outlined(warm(icon) if key in WARM else icon), f'items/{key}')
    img = sheet('curses')
    for i, key in enumerate(CURSES):
        part = cut(img, i, 4, 4, limit=60)
        save(outlined(shrink(part, SEAL * DENSITY / part.width, 24)), f'items/curse-{key}')
    for i, key in ((14, 'heartBound'), (15, 'heartTorn')):
        part = cut(img, i, 4, 4, limit=60)
        save(outlined(shrink(part, HEART * DENSITY / part.width, 24)), f'items/{key}')


def main():
    people, rooms = sheet('bargain-people'), sheet('bargain-rooms')
    strip, wide = person(people, *WITCH)
    save(framed(strip, wide, grounded), 'props/witch')
    strip, wide = person(people, *CLERIC)
    save(framed(strip, wide), 'props/cleric')
    for cell, (name, width) in ROOMS.items():
        save(small(cut(rooms, cell, 5, 4, limit=26), width, 72), f'props/{name}')
    save(small(cut(rooms, WINDOW, 5, 4, limit=26), 17), 'dungeon/window')
    arches(rooms)
    frogs(rooms)
    items()
    twogates()


if __name__ == '__main__':
    main()
