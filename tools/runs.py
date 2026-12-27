"""Frames of the heroes' run from the sheets run-1.png to run-5.png (4x4 cells, two heroes each), drawn by Gemini over assets/gfx/guides/run-poses.png.

The run with a raised weapon has the body of the attack pose, cut at the waist, on the legs of the drawn run.
Used by cut_characters.py. A hero whose sheet is missing gets the run made by walk.py.
"""
from PIL import Image, ImageDraw

from sheet import GFX, quantized, shrink
from walk import LEGS

COLS, ROWS, FRAMES = 4, 4, 8
# The ground in a cell and the middle of the figure counted from the left edge of the hood, in pixels of the sheet.
GROUND, MIDDLE = 357, 60
# Finished pixels per pixel of the sheet. The runners have longer legs than the standing heroes, so this is between equal heads and equal heights.
SCALE = 0.138
# Room to the left of the hood and the size of a frame in finished pixels.
LEFT, WIDTH = 30, 84

# Where the weapon jumps between frames, the upper body is taken from another frame: frame: (donor, height of the belt, polygons of the donor below the belt,
# polygons of the frame itself that go away). Everything is counted from the upper left corner of the hood.
SWAPS = {
    'hero-sword': {
        3: (4, 214, [[(56, 190), (82, 190), (82, 203), (232, 256), (232, 270), (190, 270), (76, 234), (68, 247), (56, 247)]], [[(84, 0), (130, 0), (130, 224), (84, 224)]]),
        6: (2, 216, [[(26, 190), (56, 190), (56, 204), (206, 256), (206, 270), (170, 270), (52, 234), (42, 247), (26, 247)]], [[(68, 0), (130, 0), (130, 230), (68, 230)]]),
        7: (0, 214, [[(34, 190), (62, 190), (62, 203), (212, 256), (212, 270), (176, 270), (58, 234), (48, 247), (34, 247)]], [[(84, 0), (130, 0), (130, 224), (84, 224)]]),
    },
}
# The legs for a raised weapon come from the first sheet: x of the hip, the height of the hem which the body hides, and how far
# the sword that hangs over the legs is moved in each frame (None: it is held up).
HIP, HEM = 44, 232
BLADE = [(30, 180), (62, 180), (62, 198), (215, 249), (215, 276), (176, 276), (62, 239), (48, 251), (30, 251)]
BLADE_AT = [0, -6, -10, None, 18, 2, None, None]


def sheet_of(index):
    """The sheet of the hero with this number, if it is ready."""
    path = GFX / f'sources/run-{index // 2 + 1}.png'
    return path if path.exists() else None


def cell_of(sheet, index, limit):
    w, h = sheet.width / COLS, sheet.height / ROWS
    c, r = index % COLS, index // COLS
    cell = sheet.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h))).convert('RGBA')
    px = cell.load()
    for y in range(cell.height):
        for x in range(cell.width):
            r, g, b, _ = px[x, y]
            if min(r, b) - g > limit:
                px[x, y] = (0, 0, 0, 0)
    return cell


def hood(img):
    """The upper left corner of the hood, which looks the same in every frame."""
    a = img.getchannel('A')
    top = a.getbbox()[1]
    return a.crop((0, top, img.width, top + 60)).getbbox()[0], top


def framed(img, corner, box):
    """A part of the picture around the hood; box is counted from its corner."""
    x, y = corner
    out = Image.new('RGBA', (box[2] - box[0], box[3] - box[1]))
    out.paste(img, (-x - box[0], -y - box[1]))
    return out


BOX = (-260, -10, 420, 380)


def swapped(cells, corners, name, i):
    """The frame with the upper body of another one, when the weapon is somewhere else in it."""
    own = framed(cells[i], corners[i], BOX)
    if i not in SWAPS.get(name, {}):
        return own
    donor, belt, keep, drop = SWAPS[name][i]
    other = framed(cells[donor], corners[donor], BOX)
    move = lambda points: [(x - BOX[0], y - BOX[1]) for x, y in points]
    mask = Image.new('L', own.size)
    d = ImageDraw.Draw(mask)
    d.rectangle([0, 0, own.width, belt - BOX[1]], fill=255)
    gone = mask.copy()
    for points in drop:
        ImageDraw.Draw(gone).polygon(move(points), fill=255)
    for points in keep:
        d.polygon(move(points), fill=255)
    out = Image.composite(Image.new('RGBA', own.size), own, gone)
    upper = Image.composite(other, Image.new('RGBA', own.size), mask)
    out.alpha_composite(upper)
    return out


def run_frames(index, name, limit, eye):
    """Eight frames without outlines and x of the middle in them, and a layer with the eyes for each. eye: the pixel test and the colour from EYES."""
    sheet = Image.open(sheet_of(index)).convert('RGB')
    first = index % 2 * FRAMES
    cells = [cell_of(sheet, first + i, limit) for i in range(FRAMES)]
    corners = [hood(c) for c in cells]
    height = round((GROUND - min(y for _, y in corners)) * SCALE) + 2
    strip, looks = Image.new('RGBa', (WIDTH * FRAMES, height)), []
    test, color = eye
    dots = None
    for i in range(FRAMES):
        img = swapped(cells, corners, name, i)
        # The hood starts at the same place of a finished pixel in every frame, so it does not shimmer
        top = height - round((GROUND - corners[i][1]) * SCALE)
        x, y = -BOX[0] - LEFT / SCALE, -BOX[1] - top / SCALE
        big = Image.new('RGBA', (round(WIDTH / SCALE) + 80, round(height / SCALE) + 80))
        big.paste(img, (40 - round(x), 40 - round(y)))
        strip.paste(big.convert('RGBa').resize((WIDTH, height), Image.BOX, box=(40, 40, 40 + WIDTH / SCALE, 40 + height / SCALE)), (i * WIDTH, 0))
        if dots is None:
            px = img.load()
            found = sorted((x, y) for y in range(-BOX[1] + 45, -BOX[1] + 110) for x in range(-BOX[0] + 30, -BOX[0] + 135) if px[x, y][3] and test(*px[x, y][:3]))
            at = max(range(1, len(found)), key=lambda k: found[k][0] - found[k - 1][0])
            dots = [(sum(p[0] for p in part) / len(part) + BOX[0], sum(p[1] for p in part) / len(part) + BOX[1]) for part in (found[:at], found[at:])]
        look = Image.new('RGBA', (WIDTH, height))
        for dx, dy in dots:
            ex, ey = round(LEFT + dx * SCALE - 0.5), round(top + dy * SCALE - 0.5)
            for k in range(4):
                look.putpixel((ex + k % 2, ey + k // 2), (*color, 255))
        looks.append(look)
    strip = quantized(strip.convert('RGBA'), 56)
    return [(strip.crop((i * WIDTH, 0, (i + 1) * WIDTH, height)), LEFT + MIDDLE * SCALE, looks[i]) for i in range(FRAMES)]


def legs_only(img, i):
    """The frame without its body, cape and sword. The hole left by the sword is filled with the colour under it."""
    out = img.copy()
    px = out.load()
    hole = Image.new('L', img.size)
    if BLADE_AT[i] is not None:
        ImageDraw.Draw(hole).polygon([(x + BLADE_AT[i] - BOX[0], y - BOX[1]) for x, y in BLADE], fill=255)
    # In the middle of a step the cape hangs behind the legs
    cape = i % 4 == 2
    gone = hole.load()
    for x in range(img.width):
        below = (0, 0, 0, 0)
        for y in range(img.height - 1, -1, -1):
            sx, sy = x + BOX[0], y + BOX[1]
            r, g, b, a = px[x, y]
            if sy < HEM - 26 or (sy < HEM and not 18 <= sx <= 96) or (cape and sx < (6 if sy < 246 else -20)):
                px[x, y] = (0, 0, 0, 0)
            elif gone[x, y]:
                px[x, y] = below if sx < 112 else (0, 0, 0, 0)
            elif sy < 252 and a and r > 70 and r - g > 45 and b > g - 6:  # cape
                px[x, y] = (0, 0, 0, 0)
            else:
                below = px[x, y]
    return out


def armed_frames(img, name, stance, scale, colors):
    """Eight frames of the run with a raised weapon, without outlines, each as (picture, x and y of the pose in it). stance: 1 wind-up, 2 attack."""
    middle, area = LEGS[name][stance]
    body = img.copy()
    ImageDraw.Draw(body).polygon(area, fill=(0, 0, 0, 0))
    body = shrink(body, scale, colors)
    sheet = Image.open(sheet_of(0)).convert('RGB')
    cells = [cell_of(sheet, i, 60) for i in range(FRAMES)]
    corners = [hood(c) for c in cells]
    hem = min(y for _, y in area) + 6
    width, height = body.width + 60, body.height + 12
    out = []
    for i, (cell, corner) in enumerate(zip(cells, corners)):
        legs = legs_only(framed(cell, corner, BOX), i)
        x, y = -BOX[0] + HIP - (30 + middle * scale) / SCALE, -BOX[1] + GROUND - corner[1] - height / SCALE
        big = Image.new('RGBA', (round(width / SCALE) + 80, round(height / SCALE) + 80))
        big.paste(legs, (40 - round(x), 40 - round(y)))
        frame = quantized(big.convert('RGBa').resize((width, height), Image.BOX, box=(40, 40, 40 + width / SCALE, 40 + height / SCALE)).convert('RGBA'), 20)
        # The hem of the body meets the top of the legs, which go up and down with the steps
        top = round(height - (GROUND - corner[1] - HEM) * SCALE - hem * scale)
        frame.alpha_composite(body, (30, max(0, top)))
        box = frame.getbbox()
        out.append((frame.crop((box[0], box[1], box[2], height)), 30 - box[0], top - box[1]))
    return out
