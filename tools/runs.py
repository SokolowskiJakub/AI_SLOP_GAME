"""Frames of the heroes' run from the sheets run-1.png to run-5.png (4x4 cells, two heroes each), drawn by Gemini over assets/gfx/guides/run-poses.png.

The run with a raised weapon has the body of the attack pose, cut at the waist, on the lower half of the drawn run. Used by cut_characters.py.
Unless noted otherwise, places on these sheets are counted from the upper left corner of the hood.
"""
from functools import lru_cache

from PIL import Image, ImageDraw

from sheet import GFX, quantized, shrink

COLS, ROWS, FRAMES = 4, 4, 8
# The ground in a cell and the middle of the figure, in pixels of the sheet.
GROUND, MIDDLE = 357, 60
# Finished pixels per pixel of the sheet. The runners have longer legs than the standing heroes, so this is between equal heads and equal heights.
SCALE = 0.138
# Room to the left of the hood and the size of a frame in finished pixels.
LEFT, WIDTH = 30, 84
BOX = (-260, -10, 420, 380)

# Violet clothes are close to the magenta background, so less of it is taken away.
LIMITS = {'hero-daggers': 100, 'hero-tome': 100, 'cultist': 110}
# The hood is looked for in this many upper rows; the quiver of the Archer begins a little lower.
HOOD_ROWS = {'hero-bow': 40}

SWORD = [(34, 190), (62, 190), (62, 203), (212, 256), (212, 270), (176, 270), (58, 234), (48, 247), (34, 247)]


def moved(points, dx):
    return [(x + dx, y) for x, y in points]


FRONT_DAGGER = [[(100, 128), (250, 128), (250, 262), (113, 262), (113, 228), (100, 228)]]
# Where the weapon or a hand jumps between frames, the upper body is taken from another one. Frame: (donor, height of the belt,
# polygons of the donor below the belt, polygons of the frame itself that go away).
SWAPS = {
    'hero-sword': {
        3: (4, 214, [[(56, 190), (82, 190), (82, 203), (232, 256), (232, 270), (190, 270), (76, 234), (68, 247), (56, 247)]], [[(84, 0), (130, 0), (130, 224), (84, 224)]]),
        6: (2, 216, [[(26, 190), (56, 190), (56, 204), (206, 256), (206, 270), (170, 270), (52, 234), (42, 247), (26, 247)]], [[(68, 0), (130, 0), (130, 230), (68, 230)]]),
        7: (0, 214, [SWORD], [[(84, 0), (130, 0), (130, 224), (84, 224)]]),
    },
    'hero-daggers': {3: (4, -10, FRONT_DAGGER, FRONT_DAGGER), 7: (0, -10, FRONT_DAGGER, FRONT_DAGGER)},
    'hero-chakram': {6: (2, 224, [], [])},
    # The free hand swings once in a run, against the leg on its side
    'hero-staff': {i: (donor, 222, [], []) for i, donor in {1: 3, 2: 1, 3: 2, 4: 6, 5: 6, 6: 5}.items()},
}

EVERY, LONG_STEP, SHORT_STEP = range(FRAMES), (0, 1, 4, 5), (2, 3, 6, 7)
# The lower half for a raised weapon. hip, hem: the place where it meets the body. waist: for the wind-up and the attack pose the middle of the hips, the height
# of the waist and a polygon with everything below it, in pixels of the old sheet. drop: (frames, box) with what does not belong to the legs.
# fill: (frames, polygon) with what hangs in front of them; the hole gets the colour under it.
HANGING = [(EVERY, (-260, -10, 420, 150)), (EVERY, (-260, 0, 18, 232)), (EVERY, (96, 0, 420, 232)), (EVERY, (112, 0, 420, 262)), ((2, 6), (-260, 0, 6, 246)), ((2, 6), (-260, 0, -20, 380)), ((3, 7), (-260, 0, -12, 262))]
HALVES = {
    'hero-sword': dict(
        hip=44, hem=232, drop=HANGING,
        fill=[((i,), moved([(30, 180), (62, 180), (62, 198), (215, 249), (215, 276), (176, 276), (62, 239), (48, 251), (30, 251)], dx)) for i, dx in ((0, 0), (1, -6), (2, -10), (4, 18), (5, 2))],
        waist=[(112, 166, [(62, 160), (190, 160), (190, 216), (40, 216), (40, 186), (62, 178)]),
               (118, 166, [(62, 160), (190, 160), (190, 215), (40, 215), (40, 180), (62, 172)])]),
    'hero-daggers': dict(
        hip=44, hem=232, drop=HANGING, fill=[(EVERY, [(-12, 195), (14, 195), (22, 208), (90, 248), (90, 259), (50, 261), (-2, 243), (-12, 243)])],
        waist=[(112, 168, [(42, 162), (98, 162), (102, 190), (124, 190), (130, 162), (182, 162), (182, 214), (42, 214)]),
               (115, 168, [(40, 164), (100, 164), (104, 190), (124, 190), (130, 164), (182, 164), (182, 213), (40, 213)])]),
    'hero-spear': dict(
        hip=44, hem=232, drop=HANGING, fill=[(EVERY, [(-140, 254), (-12, 208), (-12, 240), (-140, 284)])],
        waist=[(125, 168, [(50, 164), (88, 164), (100, 180), (146, 180), (156, 160), (200, 160), (200, 223), (50, 223)]),
               (118, 168, [(42, 164), (82, 164), (94, 180), (140, 180), (150, 160), (194, 160), (194, 221), (42, 221)])]),
    'hero-bow': dict(
        hip=50, hem=236, drop=HANGING + [((1, 2, 5, 6), (98, 0, 420, 268)), (EVERY, (-260, 0, -66, 262))], fill=[],
        waist=[(98, 176, [(28, 172), (70, 172), (80, 180), (118, 180), (124, 172), (148, 172), (148, 200), (174, 200), (174, 228), (28, 228)]),
               (102, 176, [(24, 172), (76, 172), (84, 182), (118, 182), (124, 170), (172, 170), (172, 223), (24, 223)])]),
    'hero-crossbow': dict(
        hip=44, hem=232, drop=HANGING + [(LONG_STEP, (112, 0, 420, 276)), ((1, 2, 5, 6), (97, 0, 420, 280)), ((3, 7), (108, 0, 420, 286))], fill=[(EVERY, [(-40, 200), (108, 200), (108, 253), (36, 253), (36, 249), (-40, 249)])],
        waist=[(78, 170, [(0, 166), (62, 166), (66, 172), (90, 172), (94, 166), (136, 166), (136, 215), (0, 215)]),
               (84, 172, [(0, 168), (62, 168), (66, 172), (94, 172), (98, 166), (145, 166), (145, 215), (0, 215)])]),
    'hero-chakram': dict(
        hip=40, hem=232, drop=HANGING + [(LONG_STEP, (108, 0, 420, 284)), ((1, 2, 5, 6), (90, 0, 420, 312)), ((3, 7), (112, 0, 420, 304)), (EVERY, (150, 0, 420, 380))], fill=[],
        waist=[(150, 172, [(76, 170), (132, 170), (138, 192), (172, 192), (176, 170), (234, 170), (234, 223), (76, 223)]),
               (128, 174, [(48, 172), (102, 172), (106, 194), (146, 194), (150, 172), (204, 172), (204, 223), (48, 223)])]),
    'hero-staff': dict(
        hip=58, hem=203, drop=[(EVERY, (-260, 0, 420, 198)), (EVERY, (-260, 0, -8, 224)), (EVERY, (100, 0, 420, 228)), (EVERY, (157, 0, 420, 380))],
        fill=[((1, 5), [(-14, 178), (36, 178), (36, 222), (-14, 222)]), ((2, 6), [(18, 178), (68, 178), (68, 222), (18, 222)])],
        waist=[(110, 146, [(66, 152), (84, 147), (165, 147), (185, 170), (185, 212), (36, 212), (36, 172), (50, 161)]),
               (104, 143, [(60, 150), (80, 143), (165, 143), (175, 165), (175, 212), (26, 212), (26, 165), (45, 158)])]),
    'hero-tome': dict(
        hip=56, hem=204, drop=[(EVERY, (-260, 0, 420, 199)), (EVERY, (-260, 0, -8, 222)), (EVERY, (102, 0, 420, 242))],
        fill=[(EVERY, [(-24, 170), (30, 170), (30, 212), (-24, 212)])],
        waist=[(97, 146, [(50, 146), (148, 146), (150, 170), (172, 172), (172, 224), (18, 224), (18, 165)]),
               (96, 146, [(50, 146), (146, 146), (158, 170), (158, 222), (4, 222), (4, 166), (40, 162)])]),
    'hero-orbs': dict(
        hip=66, hem=205, drop=[(EVERY, (-260, 0, 420, 200)), (EVERY, (-260, 0, -4, 224)), (EVERY, (112, 0, 420, 235))],
        fill=[(EVERY, [(2, 170), (52, 170), (52, 208), (2, 208)])],
        waist=[(103, 146, [(40, 146), (160, 146), (178, 221), (28, 221)]),
               (80, 146, [(20, 146), (140, 146), (146, 216), (0, 216), (0, 180)])]),
}
# The lower body of the Executioner on the sheet is hidden by the axe and the arm; the legs of the Wanderer have the same clothes.
HALVES['hero-axe'] = dict(HALVES['hero-sword'], of=0, waist=[
    (165, 171, [(85, 165), (142, 165), (146, 190), (192, 190), (196, 165), (250, 165), (250, 224), (85, 224)]),
    (92, 174, [(12, 168), (66, 168), (70, 190), (116, 190), (120, 168), (170, 168), (170, 223), (12, 223)])])


def cleaned(name, r, g, b):
    """Leftovers of the background inside the drawing: a pink string, a red spot on a boot, bright edges of the book."""
    if name == 'host' and r - g > 62 and r - b > 30:
        return round(g * 1.25), g, round(g * 0.85)
    spill = {'hero-tome': 45, 'hero-chakram': 15, 'hero-crossbow': 10, 'host': 0, 'knight': 14}.get(name)
    over = min(r, b) - g - spill if spill else 0
    return (r - over, g, b - over) if over > 0 else (r, g, b)


def cells_of(index, name):
    """The cells of the hero with this number."""
    return cut_cells(f'run-{index // 2 + 1}', index % 2, name)


@lru_cache(8)
def cut_cells(source, side, name):
    """The eight cells of a character without the background, and the upper left corner of the hood or head in each. It looks the same in every frame."""
    sheet = Image.open(GFX / f'sources/{source}.png').convert('RGB')
    w, h, limit = sheet.width / COLS, sheet.height / ROWS, LIMITS.get(name, 60)
    cells, corners = [], []
    for i in range(side * FRAMES, side * FRAMES + FRAMES):
        c, r = i % COLS, i // COLS
        cell = sheet.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h))).convert('RGBA')
        px = cell.load()
        for y in range(cell.height):
            for x in range(cell.width):
                r, g, b, _ = px[x, y]
                px[x, y] = (0, 0, 0, 0) if min(r, b) - g > limit else (*cleaned(name, r, g, b), 255)
        alpha = cell.getchannel('A')
        top = alpha.getbbox()[1]
        left = alpha.crop((0, top, cell.width, top + HOOD_ROWS.get(name, 60))).getbbox()[0]
        # The string of the lowered bow is so thin that only bits of it would be left, a different one in each frame
        for y in range(top + 70, top + 180) if name == 'hero-bow' else ():
            for x in range(left + 124, min(cell.width, left + 215)):
                if min(px[x, y][:3]) > 80 or px[x, y][2] > px[x, y][0] + 30:
                    px[x, y] = (0, 0, 0, 0)
        cells.append(cell)
        corners.append((left, top))
    return cells, corners


def framed(img, corner):
    """The part of a cell that lies in BOX around the hood."""
    out = Image.new('RGBA', (BOX[2] - BOX[0], BOX[3] - BOX[1]))
    out.paste(img, (-corner[0] - BOX[0], -corner[1] - BOX[1]))
    return out


def placed(points):
    return [(x - BOX[0], y - BOX[1]) for x, y in points]


def swapped(index, name, i):
    """A frame of the run, with the upper body of another one when something in it is out of place."""
    cells, corners = cells_of(index, name)
    own = framed(cells[i], corners[i])
    if i not in SWAPS.get(name, {}):
        return own
    donor, belt, keep, drop = SWAPS[name][i]
    mask = Image.new('L', own.size)
    ImageDraw.Draw(mask).rectangle([0, 0, own.width, belt - BOX[1]], fill=255)
    gone = mask.copy()
    for points in drop:
        ImageDraw.Draw(gone).polygon(placed(points), fill=255)
    for points in keep:
        ImageDraw.Draw(mask).polygon(placed(points), fill=255)
    empty = Image.new('RGBA', own.size)
    out = Image.composite(empty, own, gone)
    out.alpha_composite(Image.composite(framed(cells[donor], corners[donor]), empty, mask))
    return out


def reduced(img, x, y, size, scale=SCALE):
    """The picture in finished pixels. x, y: the place in it that becomes the upper left corner."""
    w, h = size[0] / scale, size[1] / scale
    big = Image.new('RGBA', (round(w) + 80, round(h) + 80))
    big.paste(img, (40 - round(x), 40 - round(y)))
    return big.convert('RGBa').resize(size, Image.BOX, box=(40, 40, 40 + w, 40 + h))


def eyes_of(index, name, test):
    """The middles of both eyes, at one height, and the boxes around them in BOX."""
    img = swapped(index, name, 0)
    px = img.load()
    found = sorted((x, y) for y in range(-BOX[1] + 45, -BOX[1] + 110) for x in range(-BOX[0] + 30, -BOX[0] + 135) if px[x, y][3] and test(*px[x, y][:3]))
    at = max(range(1, len(found)), key=lambda k: found[k][0] - found[k - 1][0])
    spots = [(min(x for x, _ in part) - 7, min(y for _, y in part) - 7, max(x for x, _ in part) + 8, max(y for _, y in part) + 8) for part in (found[:at], found[at:])]
    height = sum(y0 + y1 for _, y0, _, y1 in spots) / 4 + BOX[1]
    return [((x0 + x1) / 2 + BOX[0], height) for x0, _, x1, _ in spots], spots


def run_frames(index, name, eye):
    """Eight frames without outlines, x of the middle in them and a layer with the eyes. index: the number of the hero; eye: how to find the eyes and their colour."""
    corners, (dots, spots) = cells_of(index, name)[1], eyes_of(index, name, eye[0])
    height = round((GROUND - min(y for _, y in corners)) * SCALE) + 2
    strip, looks = Image.new('RGBa', (WIDTH * FRAMES, height)), []
    for i in range(FRAMES):
        img = swapped(index, name, i)
        # The drawn eyes make room for dots, which are sharp and the same in every frame
        for spot in spots:
            img.paste((8, 5, 16, 255), spot)
        # The hood starts at the same place of a finished pixel in every frame, so it does not shimmer
        top = height - round((GROUND - corners[i][1]) * SCALE)
        strip.paste(reduced(img, -BOX[0] - LEFT / SCALE, -BOX[1] - top / SCALE, (WIDTH, height)), (i * WIDTH, 0))
        look = Image.new('RGBA', (WIDTH, height))
        for dx, dy in dots:
            ex, ey = round(LEFT + dx * SCALE - 0.5), round(top + dy * SCALE - 0.5)
            for k in range(4):
                look.putpixel((ex + k % 2, ey + k // 2), (*eye[1], 255))
        looks.append(look)
    # One palette for all frames, also against shimmering
    strip = quantized(strip.convert('RGBA'), 56)
    return [(strip.crop((i * WIDTH, 0, (i + 1) * WIDTH, height)), LEFT + MIDDLE * SCALE, looks[i]) for i in range(FRAMES)]


def lower_half(img, half, i):
    """The frame without its body, cape and weapon."""
    out, hole = img.copy(), Image.new('L', img.size)
    for frames, (x0, y0, x1, y1) in half['drop']:
        if i in frames:
            out.paste((0, 0, 0, 0), (x0 - BOX[0], max(0, y0 - BOX[1]), min(x1 - BOX[0], img.width), min(y1 - BOX[1], img.height)))
    for frames, points in half['fill']:
        if i in frames:
            ImageDraw.Draw(hole).polygon(placed(points), fill=255)
    px, gone = out.load(), hole.load()
    box = hole.getbbox() or (0, 0, 0, 0)
    for x in range(box[0], box[2]):
        below = (0, 0, 0, 0)
        for y in range(img.height - 1, -1, -1):
            if gone[x, y]:
                # Nothing that was dropped comes back
                px[x, y] = below if px[x, y][3] else (0, 0, 0, 0)
            else:
                below = px[x, y]
    return out


def armed_frames(index, img, name, stance, scale, colors):
    """Eight frames of the run with a raised weapon, without outlines, each as (picture, x and y of the pose in it). stance: 1 wind-up, 2 attack."""
    half = HALVES[name]
    middle, waist, below = half['waist'][stance - 1]
    body = img.copy()
    ImageDraw.Draw(body).polygon(below, fill=(0, 0, 0, 0))
    body = shrink(body, scale, colors)
    cells, corners = cells_of(half.get('of', index), 'hero-sword' if 'of' in half else name)
    width, height = body.width + 60, body.height + 12
    legs, tops = Image.new('RGBa', (width * FRAMES, height)), []
    for i, (cell, corner) in enumerate(zip(cells, corners)):
        part = lower_half(framed(cell, corner), half, i)
        legs.paste(reduced(part, -BOX[0] + half['hip'] - (30 + middle * scale) / SCALE, -BOX[1] + GROUND - corner[1] - height / SCALE, (width, height)), (i * width, 0))
        # The waist of the body meets the top of the legs, which go up and down with the steps
        tops.append(max(0, round(height - (GROUND - corner[1] - half['hem']) * SCALE - waist * scale)))
    legs, out = quantized(legs.convert('RGBA'), 32), []
    for i, top in enumerate(tops):
        frame = legs.crop((i * width, 0, (i + 1) * width, height))
        frame.alpha_composite(body, (30, top))
        box = frame.getbbox()
        out.append((frame.crop((box[0], box[1], box[2], height)), 30 - box[0], top - box[1]))
    return out
