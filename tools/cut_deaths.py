"""Cuts the deaths of the heroes out of the sheets death-1.png to death-5.png (4x4 cells, two heroes each), drawn over the guides of draw_death_guide.py.

Usage: python tools/cut_deaths.py
Input: assets/gfx/sources/death-N.png   Output: assets/gfx/characters/death-<weapon>.png, eight frames in a row
Needs Pillow and numpy (pip install pillow numpy).
"""
from itertools import combinations
from statistics import median

from PIL import Image

from cut_characters import EYES
from sheet import GFX, OUTLINE, outlined, quantized

COLS, ROWS, FRAMES = 4, 4, 8
HEROES = ['sword', 'axe', 'daggers', 'spear', 'bow', 'crossbow', 'chakram', 'staff', 'tome', 'orbs']
# Finished pixels per pixel of the sheet: the hood is as wide as in hero-<weapon>.png.
SCALE = 0.197
# Violet clothes and smoke are close to the magenta background, so less of it is taken away.
LIMITS = {'daggers': 100, 'tome': 100, 'orbs': 90}
# How much violet the drawing itself has; everything above it comes from the background.
SPILL = {'sword': 20, 'bow': 0, 'crossbow': 10, 'chakram': 15, 'staff': 5, 'tome': 35, 'orbs': 30}
# In how many of the first frames the eyes still glow. There they are drawn anew as sharp dots, like those of the living hero.
AWAKE = {'sword': 5, 'axe': 4, 'daggers': 4, 'spear': 5, 'bow': 7, 'crossbow': 3, 'chakram': 4, 'staff': 5, 'tome': 4, 'orbs': 5}
# Eyes painted in other colours than on the older sheets: anything bright in the dark of the hood will do.
PALE = ('chakram', 'staff', 'tome')
FACE = (8, 5, 16, 255)


def cells_of(sheet, side, limit, spill=None, ghost=None):
    """The eight cells of a hero without the background, and the height of the ground in each row.

    ghost: the cell with a see-through ghost, whose violet is the background shining through.
    """
    w, h = sheet.width / COLS, sheet.height / ROWS
    cells = []
    for i in range(side * FRAMES, (side + 1) * FRAMES):
        c, r = i % COLS, i // COLS
        cell = sheet.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h))).convert('RGBA')
        px = cell.load()
        for y in range(cell.height):
            for x in range(cell.width):
                cr, cg, cb, _ = px[x, y]
                if i % FRAMES == ghost and y < cell.height / 2 and cb - cr > 12 and cg > 50:
                    px[x, y] = (60 + cg // 2, 120 + cg // 2, 150 + cg // 2, 255)
                elif min(cr, cb) - cg > limit:
                    px[x, y] = (0, 0, 0, 0)
                elif spill is not None and min(cr, cb) - cg > spill:  # a trace of the background
                    over = min(cr, cb) - cg - spill
                    px[x, y] = (cr - over, cg, cb - over, 255)
        cells.append(cell)
    ground = [median(c.getbbox()[3] for c in cells[row * COLS:(row + 1) * COLS]) for row in range(FRAMES // COLS)]
    return cells, ground


def eyes_in(cell, test):
    """The boxes of both eyes: two small bright spots at a similar height with the dark of the hood around them."""
    px, spots = cell.load(), []
    left = {(x, y) for y in range(cell.height) for x in range(cell.width) if px[x, y][3] and test(*px[x, y][:3])}
    while left:
        queue, spot = [left.pop()], []
        while queue:
            x, y = queue.pop()
            spot.append((x, y))
            near = {(x + dx, y + dy) for dx in range(-2, 3) for dy in range(-2, 3)} & left
            left -= near
            queue += near
        x0, y0, x1, y1 = min(x for x, _ in spot), min(y for _, y in spot), max(x for x, _ in spot) + 1, max(y for _, y in spot) + 1
        around = [px[x, y] for x in range(max(0, x0 - 9), min(cell.width, x1 + 9)) for y in range(max(0, y0 - 9), min(cell.height, y1 + 9)) if not (x0 - 3 <= x < x1 + 3 and y0 - 3 <= y < y1 + 3)]
        if len(spot) >= 8 and sum(p[3] > 0 and sum(p[:3]) < 110 for p in around) > len(around) * 0.5:
            spots.append((x0, y0, x1, y1))
    pairs = [(a, b) for a, b in combinations(sorted(spots), 2) if 15 <= b[0] - a[0] <= 45 and abs(a[1] - b[1]) <= 24]
    return min(pairs, key=lambda p: abs(p[0][1] - p[1][1]), default=())


def main():
    for i, weapon in enumerate(HEROES):
        source = GFX / f'sources/death-{i // 2 + 1}.png'
        if not source.exists():
            continue
        cells, ground = cells_of(Image.open(source).convert('RGB'), i % 2, LIMITS.get(weapon, 60), SPILL.get(weapon), 6 if weapon == 'staff' else None)
        # The middle of a cell is the place where the hero stands, so nothing jumps between frames
        boxes = [c.getbbox() for c in cells]
        half = max(max(c.width / 2 - b[0], b[2] - c.width / 2) for c, b in zip(cells, boxes))
        tall = max(ground[n // COLS] - b[1] for n, b in enumerate(boxes))
        w, h = int(half * SCALE) + 1, int(tall * SCALE) + 1
        strip = Image.new('RGBa', (2 * w * FRAMES, h))
        dots, (test, *_, color) = [], EYES[f'hero-{weapon}']
        if weapon in PALE:
            test = lambda r, g, b: max(r, g, b) > 170
        for n, cell in enumerate(cells):
            eyes = eyes_in(cell, test) if n < AWAKE.get(weapon, 0) else ()
            wide_open = max((y1 - y0 for _, y0, _, y1 in eyes), default=0) > 6
            for x0, y0, x1, y1 in eyes:
                cell.paste(FACE, (x0 - 3, y0 - 3, x1 + 3, y1 + 3))
                x, y = w + ((x0 + x1) / 2 - cell.width / 2) * SCALE, h - (ground[n // COLS] - (y0 + y1) / 2) * SCALE
                dots += [((2 * w + 2) * n + 1 + round(x - 1) + dx, 1 + round(y - 1) + dy) for dx in (0, 1) for dy in ((0, 1) if wide_open else (1,))]
            big = Image.new('RGBA', (round(2 * w / SCALE) + 80, round(h / SCALE) + 80))
            big.paste(cell, (round(big.width / 2 - cell.width / 2), round(40 + h / SCALE - ground[n // COLS])))
            x = big.width / 2 - w / SCALE
            strip.paste(big.convert('RGBa').resize((2 * w, h), Image.BOX, box=(x, 40, x + 2 * w / SCALE, 40 + h / SCALE)), (2 * w * n, 0))
        # One palette for all frames, so nothing shimmers
        small = quantized(strip.convert('RGBA'), 64)
        out = Image.new('RGBA', ((2 * w + 2) * FRAMES, h + 2))
        for n in range(FRAMES):
            out.paste(outlined(small.crop((2 * w * n, 0, 2 * w * (n + 1), h)), OUTLINE), ((2 * w + 2) * n, 0))
        for at in dots:
            out.putpixel(at, (*color, 255))
        out.save(GFX / f'characters/death-{weapon}.png', optimize=True)
        print(weapon, out.width // FRAMES, out.height)


if __name__ == '__main__':
    main()
