"""Cuts both chests and the mimic out of a sheet drawn over guides/chests.png (4 columns, 4 rows, on pink): everything straight from the front.

The iron chest opened with a bomb is built here out of the open one: the lid is torn off, the front has a hole and soot.

On the sheet the straps change their metal from cell to cell. The plain chest and the mimic have to look the same, so the
straps are dyed: steel on wood, gold on iron.

Usage: python tools/cut_chests.py
Input: assets/gfx/sources/chests.png   Output: assets/gfx/props/{chest,chest-ajar,chest-open,strongbox,strongbox-ajar,strongbox-open,strongbox-blown,oddchest-eye}.png, assets/gfx/characters/{mimic,mimic-eyes}.png
Needs Pillow (pip install pillow).
"""
import math
import random

from PIL import Image

from sheet import GFX, outlined, quantized

COLS, ROWS = 4, 4
# Pixels of the sheet in one finished pixel, and the line on which everything stands in a cell.
PIXEL, GROUND = 7, 350
# Cells of the sheet.
WOOD, WOOD_AJAR, WOOD_OPEN, SPY, IRON, IRON_AJAR, IRON_OPEN, WAKING, GAPING, STANDING, STEP_A, STEP_B, CROUCH, LEAP, DIZZY, DEAD = range(16)
EYE = (255, 212, 64, 255)
# Frames of the mimic in the order of src/art/poses.ts: stand, two steps, wind-up, attack, stagger; then waking up, with its jaws wide open and dead.
MIMIC = (STANDING, STEP_A, STEP_B, CROUCH, LEAP, DIZZY, WAKING, GAPING, DEAD)
# Straps of the box and of the lid, as boxes from the upper edge of the box and from the lower edge of the lid.
BOX = [(204, 0, 466, 21), (204, 102, 466, 128), (204, 21, 239, 102), (280, 21, 301, 102), (371, 21, 393, 102), (433, 21, 466, 102)]
LID = [(204, -24, 466, 0), (204, -96, 238, -24), (279, -96, 302, -24), (370, -96, 394, -24), (432, -96, 466, -24)]
# A lid that has been thrown back shows its frame and the edge of the box behind it.
BACK = [(204, 66, 466, 101), (204, 101, 231, 200), (441, 101, 466, 200), (204, 183, 466, 203), (204, 200, 242, 224), (430, 200, 466, 224)]
# The latch: closed, and its two halves when the lid is up.
HASP, CATCH = (316, 190, 360, 280), (314, 228, 360, 282)


def cells_of(sheet):
    w, h, cells = sheet.width // COLS, sheet.height // ROWS, []
    for i in range(COLS * ROWS):
        cell = sheet.crop((i % COLS * w, i // COLS * h, (i % COLS + 1) * w, (i // COLS + 1) * h)).convert('RGBA')
        px = cell.load()
        for y in range(h):
            for x in range(w):
                r, g, b, _ = px[x, y]
                if min(r, b) - g > 45:
                    px[x, y] = (0, 0, 0, 0)
        cells.append(cell)
    return cells


def light(p):
    return p[0] * 3 + p[1] * 6 + p[2]


def places(cell, boxes, skip=lambda *p: False):
    px = cell.load()
    return sorted({(x, y) for x0, y0, x1, y1 in boxes for x in range(x0, x1) for y in range(y0, y1) if px[x, y][3] and not skip(x, y, *px[x, y][:3])}, key=lambda at: light(px[at]))


def dyed(cell, boxes, sample, skip=lambda *p: False):
    """Gives the boxes the colours of the sample: the darkest pixel gets the darkest colour, the brightest one the brightest."""
    px, spots = cell.load(), places(cell, boxes, skip)
    for i, at in enumerate(spots):
        px[at] = sample[i * len(sample) // len(spots)]


def straps(top, bottom):
    """All straps of a chest whose box begins at the height top and whose lid ends at the height bottom."""
    return [(x0, top + y0, x1, top + y1) for x0, y0, x1, y1 in BOX] + ([(x0, bottom + y0, x1, bottom + y1) for x0, y0, x1, y1 in LID] if bottom else [])


def planks(cell, boxes, area):
    metal = {(x, y) for x0, y0, x1, y1 in boxes for x in range(x0, x1) for y in range(y0, y1)}
    return lambda x, y, r, g, b: (x, y) in metal or not (area[0] <= x < area[2] and area[1] <= y < area[3])


def eyes_in(cell, area):
    """The yellow eyes as finished pixels of the given part of a cell: two by two, sharp in every frame."""
    px, left, dots = cell.load(), set(), []
    left = {(x, y) for x in range(cell.width) for y in range(cell.height) if px[x, y][3] and px[x, y][0] > 225 and px[x, y][1] > 170 and px[x, y][2] < 110}
    while left:
        queue, spot = [left.pop()], []
        while queue:
            x, y = queue.pop()
            spot.append((x, y))
            near = {(x + dx, y + dy) for dx in range(-2, 3) for dy in range(-2, 3)} & left
            left -= near
            queue += near
        if len(spot) > 16:
            x, y = (round((sum(p[k] for p in spot) / len(spot) - area[k]) / PIXEL - 0.5) for k in (0, 1))
            dots += [(x + dx, y + dy) for dx in (0, 1) for dy in (0, 1)]
    return dots


def small(cell, box):
    """A part of a cell in finished pixels."""
    part = cell.crop(box).convert('RGBa')
    return part.resize((part.width // PIXEL, part.height // PIXEL), Image.BOX).convert('RGBA')


# Where the lid of the open iron chest ends in the finished drawing, and the middle and half size of the hole blown in its front.
LID_ENDS, HOLE = 17, ((20, 11), (9, 7))


def blown(chest):
    """What a bomb leaves of the iron chest: the lid lies behind it, the front is torn open and black with soot."""
    rng = random.Random(4)
    lid, box = chest.crop((0, 0, chest.width, LID_ENDS)), chest.crop((0, LID_ENDS, chest.width, chest.height))
    (cx, cy), (w, h) = HOLE
    px, edge = box.load(), [rng.uniform(*((0.55, 0.8) if i % 2 else (1.05, 1.4))) for i in range(18)]
    for y in range(box.height - 1):
        for x in range(1, box.width - 1):
            if not px[x, y][3]:
                continue
            a = (math.atan2((y - cy) / h, (x - cx) / w) / math.tau + 0.5) * len(edge)
            rim = edge[int(a) % len(edge)] * (1 - a % 1) + edge[(int(a) + 1) % len(edge)] * (a % 1)
            d = math.hypot((x - cx) / w, (y - cy) / h) / rim
            if d < 0.86:
                px[x, y] = (15, 12, 20, 255)
            elif d < 1:
                px[x, y] = (58, 40, 38, 255) if y < cy else (150, 104, 62, 255)
            else:
                soot = min(1, 0.3 + 0.5 * (d - 1)) * rng.choice((1, 1, 0.8))
                px[x, y] = tuple(round(v * soot) for v in px[x, y][:3]) + (255,)
    lid = Image.eval(lid.convert('RGB'), lambda v: round(v * 0.55)).convert('RGBA')
    lid.putalpha(chest.crop((0, 0, chest.width, LID_ENDS)).getchannel('A'))
    lid = lid.rotate(17, Image.NEAREST, expand=True)
    out = Image.new('RGBA', (chest.width, box.height + 13))
    out.alpha_composite(lid.crop((lid.width - chest.width, 0, lid.width, lid.height)), (0, 0))
    out.alpha_composite(box, (0, 13))
    for x, y, tone in ((18, 27, 0xc86a34), (22, 26, 0xe8a93c), (20, 29, 0x8a3a22)):  # embers inside
        out.putpixel((x, y), (tone >> 16, tone >> 8 & 255, tone & 255, 255))
    return out


def main():
    cells = cells_of(Image.open(GFX / 'sources/chests.png').convert('RGB'))
    colours = lambda cell, boxes, skip=lambda *p: False: [cells[cell].getpixel(at) for at in places(cells[cell], boxes, skip)]
    inside = (239, 60, 433, 330)
    # The crouching mimic is the pattern for everything made of wood, the closed iron chest for the gold
    pattern = straps(210, 188)
    steel, wood = colours(CROUCH, pattern), colours(CROUCH, [(239, 95, 433, 146), (239, 231, 433, 312)], planks(cells[CROUCH], pattern, inside))
    gold = colours(IRON, straps(223, 223)[:-1])

    tongue = lambda x, y, r, g, b: r - g > 62 and b > g - 12
    gap = lambda x, y, r, g, b: x > 356 and 206 < y < 227
    for cell, lid, skip in ((WOOD, 223, lambda *p: False), (SPY, 223, gap), (WOOD_AJAR, 196, lambda *p: False), (WAKING, 182, tongue), (WOOD_OPEN, None, lambda *p: False)):
        metal = straps(223, lid) + (BACK if lid is None else [])
        metal += [HASP] if cell in (WOOD, SPY) else [CATCH, (314, 160, 360, 200)] if cell == WOOD_AJAR else [CATCH] if cell == WOOD_OPEN else []
        front = [(239, 244, 433, 325)] + ([(239, lid - 96, 433, lid - 24)] if lid else [])
        rest = planks(cells[cell], metal, inside)
        dyed(cells[cell], front, wood, lambda x, y, r, g, b: rest(x, y, r, g, b) or tongue(x, y, r, g, b))
        dyed(cells[cell], metal, steel, skip)
    dyed(cells[IRON], [(433, 244, 466, 325)], gold)
    dyed(cells[IRON_AJAR], [(204, 244, 239, 325)], gold)
    dyed(cells[IRON_AJAR], [(433, 244, 466, 325)], gold)
    dyed(cells[IRON_OPEN], straps(223, None) + BACK + [(312, 230, 360, 285)], gold)

    spying, awake = eyes_in(cells[SPY], (203, 0)), {c: eyes_in(cells[c], (336 - 31 * PIXEL, 0)) for c in MIMIC if c not in (CROUCH, DIZZY, DEAD)}
    # One palette for each material, so nothing changes its colour when a chest opens
    for names in ({'chest': WOOD, 'chest-ajar': WOOD_AJAR, 'chest-open': WOOD_OPEN, 'oddchest-eye': SPY}, {'strongbox': IRON, 'strongbox-ajar': IRON_AJAR, 'strongbox-open': IRON_OPEN}):
        area = (203, 0, 469, GROUND)
        parts = [small(cells[c], area) for c in names.values()]
        strip = Image.new('RGBA', (parts[0].width * len(parts), parts[0].height))
        for i, part in enumerate(parts):
            strip.paste(part, (i * part.width, 0))
        strip = quantized(strip, 250)
        for i, name in enumerate(names):
            part = strip.crop((i * parts[0].width, 0, (i + 1) * parts[0].width, strip.height))
            for at in spying if name == 'oddchest-eye' else ():
                part.putpixel(at, EYE)
            box = part.getbbox()
            # The same sides for all of them: a chest must not move when it opens
            out = outlined(part.crop((0, box[1], part.width, box[3])))
            out.save(GFX / f'props/{name}.png', optimize=True)
            print(name, out.size)
            if name == 'strongbox-open':
                blown(out).save(GFX / 'props/strongbox-blown.png', optimize=True)

    area = (336 - 31 * PIXEL, 0, 336 + 31 * PIXEL, GROUND + 14)
    frames = [small(cells[c], area) for c in MIMIC]
    top = min(f.getbbox()[1] for f in frames)
    w, h = frames[0].width, frames[0].height - top
    strip = Image.new('RGBA', (w * len(frames), h))
    for i, frame in enumerate(frames):
        strip.paste(frame.crop((0, top, w, frame.height)), (i * w, 0))
    strip = quantized(strip, 250)
    out, eyes = Image.new('RGBA', ((w + 2) * len(frames), h + 2)), Image.new('RGBA', ((w + 2) * len(frames), h + 2))
    for i, cell in enumerate(MIMIC):
        frame = outlined(strip.crop((i * w, 0, (i + 1) * w, h)))
        out.paste(frame, (i * (w + 2), 0))
        # The eyes alone are drawn over the darkness
        for x, y in awake.get(cell, ()):
            for sheet in (out, eyes):
                sheet.putpixel((i * (w + 2) + 1 + x, 1 + y - top), EYE)
    out.save(GFX / 'characters/mimic.png', optimize=True)
    eyes.save(GFX / 'characters/mimic-eyes.png', optimize=True)
    print('mimic', w + 2, h + 2)


if __name__ == '__main__':
    main()
