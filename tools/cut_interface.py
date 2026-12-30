"""Cuts the map, the bar at the top of the screen, the souls and the cards out of the sheets map-1 to map-4, bar-1, bar-2, souls and cards.

Usage: python tools/cut_interface.py [map] [note] [bar] [souls] [cards]    (all of them without arguments; note needs the sheet that map makes)
Output: assets/gfx/ui/ (1 pixel is 1 screen pixel; texture keys start with "ui-") and assets/gfx/effects/soul*.png (double density like the rest of the world)
Needs Pillow and numpy (pip install pillow numpy).
"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from sheet import GFX, quantized

OUT = GFX / 'ui'
INK = (58, 33, 16)


def source(name):
    return Image.open(GFX / f'sources/{name}.png').convert('RGB')


def pinkness(a):
    return np.minimum(a[..., 0], a[..., 2]).astype(int) - a[..., 1]


def grow(mask, by):
    return np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(2 * by + 1))) > 0


def cleared(img, fringe=5, limit=70):
    """Pink becomes transparent, and next to it also whatever pink has mixed with. Violet inside a drawing stays."""
    a = np.asarray(img)
    pink = (a[..., 0] > 205) & (a[..., 2] > 205) & (a[..., 1] < 70)
    gone = pink.copy()
    for _ in range(fringe):
        gone |= grow(gone, 1) & (pinkness(a) > limit)
    return Image.fromarray(np.dstack([a, np.where(gone, 0, 255).astype(np.uint8)]))


def cell(sheet, index, cols, rows):
    w, h = sheet.width / cols, sheet.height / rows
    c, r = index % cols, index // cols
    return sheet.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h)))


def tight(img):
    return img.crop(img.getbbox())


def sized(img, w, h=None, colors=64):
    """Shrinks to the given width (and height) in screen pixels."""
    h = h or round(img.height * w / img.width)
    return quantized(img.convert('RGBa').resize((round(w), round(h)), Image.BOX).convert('RGBA'), colors)


def save(img, name):
    OUT.mkdir(exist_ok=True)
    img.save(OUT / f'{name}.webp', lossless=True, quality=100, method=6)


def recoloured(img, ramp, where=None, span=(0, 255)):
    """Shades of a drawing in other colours, from the darkest to the brightest. where: only pixels chosen by this function of the RGB array. span: brightness of the first and the last colour."""
    a = np.asarray(img.convert('RGBA')).astype(float)
    light = (a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11 - span[0]) / (span[1] - span[0])
    stops = np.linspace(0, 1, len(ramp))
    new = np.dstack([np.interp(light, stops, [c[i] for c in ramp]) for i in range(3)])
    pick = np.ones(light.shape, bool) if where is None else where(a)
    a[..., :3] = np.where(pick[..., None], new, a[..., :3])
    return Image.fromarray(a.round().astype(np.uint8))


def ink(img, red=False):
    """A drawing made in ink on pink: only the ink is left, the thinner the lighter it was."""
    a = np.asarray(img).astype(float)
    light = a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11
    paper = 105.4  # pure pink
    # Pink light shines through; where green is brighter than it, the drawing itself is light
    alpha = np.clip((paper - light) / 72, 0, 1)
    pink = (a[..., 0] > 215) & (a[..., 2] > 200) & (a[..., 1] < 50)
    body = np.clip((230 - a[..., 2]) / 230, 0, 1) * 0.34
    alpha = np.where(pink, 0, np.maximum(alpha, body))
    colour = np.zeros(a.shape) + INK
    if red:
        north = (a[..., 0] > 130) & (a[..., 2] < 75) & (a[..., 1] < 75)
        colour[north], alpha[north] = (158, 36, 28), 0.95
    return Image.fromarray(np.dstack([colour, alpha * 255]).round().astype(np.uint8))


def shrunk_ink(img, w):
    img = tight(img)
    return img.convert('RGBa').resize((round(w), round(img.height * w / img.width)), Image.BOX).convert('RGBA')


# ---------------------------------------------------------------- the map

SHEET = (1350, 860)
# The frame of the small map (MAP in HudScene.ts). Five rows of seven rooms have to fit in it with some space around them.
MINI = (300, 176)
# Heights of the slips for short messages: one line, two and three.
NOTES = (70, 102, 134)
# The folds of the map: columns of its sheet, and how far to each side the paper is touched by them.
FOLDS, CREASE = (347, 675, 1003), 5
ROLLER = 0.31
ROOMS = ['start', 'final', 'armory', 'shop', 'grimoire', 'arena', 'vat', 'penance', 'witch', 'cleric', 'secret', 'plain']
SIGNS = ['start', 'final', 'stairs', 'armory', 'shop', 'spell', 'arena', 'vat', 'penance', 'witch', 'cleric', 'secret', 'lock', 'treasure', 'unknown', 'artifact', 'chest', 'strongbox', 'heart', 'armor', 'key', 'bomb', 'coin', 'here']


def wider_legend(img, by=230):
    """The frame of the legend is too narrow for all signs of a floor: its sides move apart. Works in source pixels."""
    a = np.asarray(img).astype(float)
    y0, y1, left, right, side = 1172, 1425, 838, 1850, 96  # the frame with what is under it, and how wide its corners are
    part = a[y0:y1]
    paper = np.asarray(Image.fromarray(part.astype(np.uint8)).filter(ImageFilter.MedianFilter(41))).astype(float)
    ink_on = np.clip(part / np.maximum(paper, 1), 0, 1)
    ink_on = np.where((ink_on.mean(2) < 0.88)[..., None], ink_on, 1)
    new = part.copy()
    # The paper next to the old sides is the mirror image of what is further inside, together with the line at the top
    for x in range(left - by, left + side):
        new[:, x] = part[:, 2 * (left + side) - x]
    for x in range(right - side, right + by):
        new[:, x] = part[:, 2 * (right - side) - 1 - x]
    for old, to in ((left, left - by), (right - side, right + by - side)):
        new[:70, to:to + side] = np.asarray(Image.fromarray(new[:70, to:to + side].astype(np.uint8)).filter(ImageFilter.MedianFilter(41)))
        lines = ink_on[:, old:old + side].copy()
        # Of the sides only the vertical lines, without the border that joined them
        inner = slice(26, None) if old == left else slice(0, side - 26)
        lines[72:, inner] = 1
        new[:, to:to + side] *= lines
    # Along its edges the new paper takes over the shade of the old one, so no seam shows
    def soft(x):
        img = Image.fromarray(np.clip(x, 0, 255).astype(np.uint8))
        small = img.resize((img.width // 4, img.height // 4), Image.BOX).filter(ImageFilter.MedianFilter(11)).filter(ImageFilter.GaussianBlur(4))
        return np.asarray(small.resize(img.size, Image.BICUBIC)).astype(float)

    down, across = np.arange(y1 - y0)[:, None], np.arange(a.shape[1])[None, :]
    near = np.clip(1 - down / 90, 0, 1)
    shade = soft(part) / np.maximum(soft(new), 1)
    for start, end, sign in ((left - by, left + side, 1), (right - side, right + by, -1)):
        edge = np.clip(1 - np.abs(across - (start if sign > 0 else end)) / 110, 0, 1)
        weight = np.where((across >= start) & (across < end), np.maximum(near * np.clip(np.minimum(across - start + 40, end - across + 40) / 40, 0, 1), edge), 0)[..., None]
        new *= 1 + (np.clip(shade, 0.75, 1.3) - 1) * weight
    out = a.copy()
    out[y0:y1] = new
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def cut_map():
    img = source('map-1')
    sheet = tight(cleared(wider_legend(img)))
    sheet = sheet.crop((5, 0, sheet.width - 5, sheet.height))
    small = sheet.convert('RGBa').resize(SHEET, Image.LANCZOS).convert('RGBA')
    alpha = small.getchannel('A').point(lambda v: 255 if v > 120 else 0)
    small.putalpha(alpha)
    OUT.mkdir(exist_ok=True)
    small.save(OUT / 'map-sheet.webp', quality=88, method=6)

    # Rooms lie in their cells exactly where the draft had them: a frame of 497x329 with 42 more around it for ornaments
    rooms = cleared(source('map-2'))
    for i, look in enumerate(ROOMS):
        c = cell(rooms, i, 4, 3)
        w, h = 497 + 98, 329 + 98
        x, y = (c.width - w) // 2, (c.height - h) // 2
        save(sized(c.crop((x, y, x + w, y + h)), 170, 122, 72), f'room-{look}')

    signs = cleared(source('map-3'))
    for i, mark in enumerate(SIGNS):
        # The same key as on the bar
        c = tight(cell(cleared(source('bar-1')), 13, 6, 4) if mark == 'key' else cell(signs, i, 6, 4))
        scale = 46 / max(c.width, c.height)
        save(sized(c, c.width * scale, c.height * scale, 48), f'sign-{mark}')

    raw = source('map-4')
    parts = cleared(raw)
    # The roller: both ends, and between them the same piece of wound paper again and again
    top, low = (tight(cell(parts, i, 4, 3)) for i in (0, 1))
    top, low = (p.resize((round(p.width * ROLLER), round(p.height * ROLLER)), Image.LANCZOS) for p in (top, low))
    ring = round(230 * ROLLER)  # from the tip of the knob to the paper
    tall, wide = SHEET[1] + 2 * ring, max(top.width, low.width) + 26
    roller = Image.new('RGBA', (wide, tall))
    piece = low.crop((0, 0, low.width, round(104 * ROLLER)))
    body = Image.new('RGBA', roller.size)
    for y in range(top.height - 8, tall - low.height + 8, piece.height):
        body.alpha_composite(piece, (round((top.width - low.width) / 2), y))
    body = body.crop((0, 0, wide, tall - low.height + 4))
    # Its shadow on the paper, to the right
    shade = np.zeros((tall, wide, 4), np.uint8)
    for x in range(top.width - 16, wide):
        shade[ring + 6:tall - ring - 6, x] = (26, 12, 4, max(0, round(130 * (1 - (x - top.width + 16) / (wide - top.width + 16)))))
    roller.alpha_composite(Image.fromarray(shade))
    roller.alpha_composite(body)
    roller.alpha_composite(top)
    roller.alpha_composite(low, (0, tall - low.height))
    save(roller, 'map-roller')

    save(shrunk_ink(ink(cell(raw, 2, 4, 3), True), 150), 'map-rose')
    save(shrunk_ink(ink(cell(raw, 11, 4, 3)), 158), 'map-rat')
    outline = tight(ink(cell(raw, 6, 4, 3)))
    save(outline.convert('RGBa').resize((142, 94), Image.BOX).convert('RGBA'), 'room-outline')
    seal = tight(cell(parts, 10, 4, 3))
    save(sized(seal, 86), 'map-seal')
    save(sized(tight(cell(parts, 9, 4, 3)), 300), 'ribbon')

    lying, standing = tight(cell(parts, 4, 4, 3)), tight(cell(parts, 5, 4, 3))
    save(sized(lying, lying.width * 30 / lying.height, 30).crop((0, 0, 40, 30)), 'hall-lying')
    save(sized(standing, 30, standing.height * 30 / standing.width).crop((0, 0, 30, 36)), 'hall-standing')

    # Golden claws in the corners, 8 pixels outside the frame of the room
    claws = tight(cell(parts, 7, 4, 3))
    here, arm = Image.new('RGBA', (142 + 20, 94 + 20)), 108
    for right in (0, 1):
        for bottom in (0, 1):
            x, y = right * (claws.width - arm), bottom * (claws.height - arm)
            claw = sized(claws.crop((x, y, x + arm, y + arm)), 36)
            here.alpha_composite(claw, (right * (here.width - 36), bottom * (here.height - 36)))
    save(here, 'room-here')
    save(nine(tight(cell(parts, 8, 4, 3)), MINI, 84, 34), 'map-frame')


def unfolded(paper):
    """The sheet of the map without its folds: each of them is covered with the paper from both of its sides, grain and all, one going over into the other."""
    a = np.asarray(paper).astype(float)
    a[..., :3] *= a[..., 3:] / 255
    for fold in FOLDS:
        first, last = fold - CREASE, fold + CREASE
        across = np.arange(first, last + 1)
        part = (across - first + 1) / (len(across) + 1)
        part = (part * part * (3 - 2 * part))[None, :, None]
        a[:, across] = a[:, 2 * first - 1 - across] * (1 - part) + a[:, 2 * last + 1 - across] * part
    a[..., :3] /= np.maximum(a[..., 3:], 1) / 255
    return Image.fromarray(np.clip(a, 0, 255).round().astype(np.uint8))


def cut_note():
    """The slips of parchment for short messages, for one, two and three lines, made of the clean parts of the map: its paper, its torn edges and its rollers."""
    paper = unfolded(Image.open(OUT / 'map-sheet.webp').convert('RGBA'))
    parts = cleared(source('map-4'))
    left, wide, torn = 150, 1040, 20
    for lines, tall in enumerate(NOTES, 1):
        slip = np.asarray(paper.crop((left, 176, left + wide, 176 + tall))).astype(float)
        whole = slip.copy()
        for edge, rows in ((np.asarray(paper.crop((left, 0, left + wide, torn))).astype(float), range(torn)), (np.asarray(paper.crop((left, paper.height - torn, left + wide, paper.height))).astype(float)[::-1], range(tall - 1, tall - torn - 1, -1))):
            for i, y in enumerate(rows):
                # Down to nothing without a step, or a line would run along the slip
                part = 1 - (i / torn) ** 2 * (3 - 2 * i / torn)
                whole[y, :, :3] = slip[y, :, :3] * (1 - part) + edge[i, :, :3] * part
                whole[y, :, 3] = edge[i, :, 3]
        Image.fromarray(whole.round().astype(np.uint8)).save(OUT / f'note-{lines}.webp', quality=86, method=6)

        k = ROLLER * 0.52
        top, low = (tight(cell(parts, i, 4, 3)) for i in (0, 1))
        top, low = (p.convert('RGBa').resize((round(p.width * k), round(p.height * k)), Image.BOX).convert('RGBA') for p in (top, low))
        ring = round(230 * k)
        roller, piece = Image.new('RGBA', (top.width, tall + 2 * ring)), low.crop((0, 0, low.width, round(104 * k)))
        for y in range(top.height - 6, roller.height - low.height + 6, piece.height):
            roller.alpha_composite(piece.crop((0, 0, piece.width, min(piece.height, roller.height - low.height + 6 - y))), (round((top.width - low.width) / 2), y))
        roller.alpha_composite(top)
        roller.alpha_composite(low, (0, roller.height - low.height))
        save(roller, f'note-roller-{lines}')


def nine(img, size, corner, small):
    """A frame of another size: corners stay in proportion, everything between them is stretched. corner: in the source, small: on the screen."""
    (w, h), out = size, Image.new('RGBA', size)
    sx, sy = [0, corner, img.width - corner, img.width], [0, corner, img.height - corner, img.height]
    dx, dy = [0, small, w - small, w], [0, small, h - small, h]
    for i in range(3):
        for j in range(3):
            part = img.crop((sx[i], sy[j], sx[i + 1], sy[j + 1])).convert('RGBa').resize((dx[i + 1] - dx[i], dy[j + 1] - dy[j]), Image.BOX).convert('RGBA')
            out.paste(part, (dx[i], dy[j]))
    return quantized(out, 64)


# ---------------------------------------------------------------- the bar

TEAL = [(6, 20, 26), (24, 74, 78), (70, 160, 156), (190, 245, 235), (255, 255, 255)]
violet = lambda a: (np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 12)


def three(left, middle, right, width, scale):
    """A long bar out of its two ends and a middle piece, which is repeated as often as it is needed."""
    small = lambda p: p.convert('RGBa').resize((round(p.width * scale), round(p.height * scale)), Image.BOX).convert('RGBA')
    left, middle, right = small(left), small(middle), small(right)
    out = Image.new('RGBA', (width, left.height))
    space, count = width - left.width - right.width, 1
    while (count + 1) * middle.width <= space * 1.12:
        count += 1
    wide = space / count
    for i in range(count):
        x0, x1 = round(left.width + i * wide), round(left.width + (i + 1) * wide)
        out.paste(middle.resize((x1 - x0, middle.height), Image.BOX), (x0, 0))
    out.paste(left, (0, 0))
    out.paste(right, (width - right.width, 0))
    return out


def cut_bar():
    icons = cleared(source('bar-1'))
    get = lambda i: cell(icons, i, 6, 4)
    # Hearts keep their place in the cell, so the one with the armor does not jump
    for i, name in enumerate(['2-0', '2-1', '2-2', '1-0', '1-1', '1-2', '0-0', '0-1', '0-2']):
        c = get(i)
        save(sized(c.crop((56, 40, 392, 344)), 52), f'heart-{name}')
    save(sized(get(9).crop((40, 24, 408, 360)), 57), 'heart-burst')
    save(sized(get(10).crop((40, 24, 408, 360)), 57), 'armor-burst')
    spark = tight(cleared(cell(source('bar-1'), 11, 6, 4), 26, 45))
    save(sized(spark, 26), 'heal')
    for i, name, high in [(12, 'coin', 28), (13, 'key', 30), (14, 'bomb', 30), (15, 'boot', 46), (16, 'boot-off', 43), (17, 'shield', 50), (20, 'skull', 56), (21, 'skull-off', 56), (22, 'skull-broken', 56)]:
        c = tight(get(i))
        save(sized(c, c.width * high / c.height, high), name)
    full, empty = tight(get(18)), tight(get(19))
    for img, name in [(full, 'crystal'), (empty, 'crystal-off'), (recoloured(full, [(30, 16, 6), (138, 84, 24), (240, 176, 60), (255, 236, 170), (255, 255, 240)], violet), 'crystal-gold')]:
        save(sized(img, img.width * 30 / img.height, 30), name)
    glass = recoloured(tight(get(23)), TEAL, lambda a: violet(a) & (a[..., 2] > 90))
    save(sized(glass, glass.width * 46 / glass.height, 46), 'hourglass')

    parts = cleared(source('bar-2'))
    # The frames in the first row are higher than a quarter of the sheet
    rows = [0, 440, 756, 1134, 1512]
    get = lambda i: parts.crop((i % 4 * 672, rows[i // 4], (i % 4 + 1) * 672, rows[i // 4 + 1]))
    for i, name in enumerate(['weapon', 'spell', 'form', 'artifact']):
        c = tight(get(i))
        # All four are 372 wide; the blades stick out of the first one
        if name != 'artifact':
            save(sized(c, c.width * 98 / 372), f'frame-{name}')
        save(sized(c, c.width * 170 / 372), f'box-{name}')
    boss = [get(4), get(5), get(6)]
    ends = [boss[0].crop((0, 0, 642, 316)), boss[1].crop((26, 0, 644, 316)), boss[2].crop((28, 0, 672, 316))]
    save(three(*ends, 1060, 0.33), 'boss-bar')
    mark = tight(get(7))
    save(sized(mark, 34, mark.height * 34 / mark.width), 'boss-mark')
    xp = [get(8), get(9), get(10)]
    flask = recoloured(xp[0], TEAL, lambda a: violet(a) & (a[..., 2] > 60) & (np.arange(a.shape[1])[None, :] < 205))
    save(three(flask.crop((0, 0, 642, 378)), xp[1].crop((26, 0, 644, 378)), xp[2].crop((28, 0, 672, 378)), 1622, 0.26), 'xp-bar')
    clamp = tight(get(11))
    save(sized(clamp, 15, 34), 'clamp')
    wing = get(12)
    save(three(wing.crop((40, 40, 300, 300)), wing.crop((300, 40, 440, 300)), wing.crop((440, 40, 590, 300)), 262, 0.3), 'dodge-bar')
    wall = tight(get(13))
    wall = wall.crop((4, 4, wall.width - 4, wall.height - 4))
    save(sized(wall, 120, 120), 'wall')
    save(sized(tight(get(14)), 64), 'gargoyle')
    chain = tight(get(15))
    save(sized(chain, 16), 'chain')


# ---------------------------------------------------------------- souls

def cut_souls():
    img = cleared(source('souls'), 4)
    # One drawn pixel of the sheet is 7 pixels wide; in the world two of them make one
    for row, name, box, size in [
        (0, 'soul', (30, 110, 350, 280), (18, 10)),
        (1, 'soul-big', (14, 74, 420, 318), (30, 18)),
        (2, 'soul-birth', (120, 60, 330, 340), (15, 20)),
        (3, 'soul-taken', (64, 20, 384, 340), (26, 26)),
    ]:
        strip = Image.new('RGBA', (size[0] * 6, size[1]))
        for i in range(6):
            c = cell(img, row * 6 + i, 6, 4).crop(box)
            strip.paste(quantized(c.convert('RGBa').resize(size, Image.BOX).convert('RGBA'), 12), (i * size[0], 0))
        strip.save(GFX / f'effects/{name}.png', optimize=True)


# ---------------------------------------------------------------- cards and windows

SLOTS = {
    'stone': [(6, 5, 9), (52, 44, 62), (102, 90, 114), (150, 138, 160), (200, 190, 206)],
    'gold': [(8, 5, 6), (104, 62, 20), (214, 150, 48), (255, 214, 120), (255, 246, 210)],
}
# The outer edges of the frame itself in every cell, without what sticks out of it
CARDS = {'stone': (0, (82, 95, 618, 708)), 'gold': (1, (68, 95, 612, 709)), 'blood': (2, (66, 99, 598, 702)), 'violet': (3, (57, 99, 588, 705)), 'copper': (4, (82, 74, 618, 684)), 'back': (5, (74, 75, 606, 682))}
CARD, SPARE = (440, 500), (40, 56)


def cut_cards():
    parts = cleared(source('cards'))
    for name, (i, (x0, y0, x1, y1)) in CARDS.items():
        c = cell(parts, i, 4, 2)
        fx, fy = (x1 - x0) / CARD[0], (y1 - y0) / CARD[1]
        # Room for horns, candles and thorns outside the frame
        big = Image.new('RGBA', (c.width + 200, c.height + 200))
        big.paste(c, (100, 100))
        box = (round(100 + x0 - SPARE[0] * fx), round(100 + y0 - SPARE[1] * fy), round(100 + x1 + SPARE[0] * fx), round(100 + y1 + SPARE[1] * fy))
        save(sized(big.crop(box), CARD[0] + 2 * SPARE[0], CARD[1] + 2 * SPARE[1], 72), f'card-{name}')
    # The game puts its own colour into the windows
    window = tight(cell(parts, 6, 4, 2))
    ImageDraw.floodfill(window, (window.width // 2, window.height // 2), (0, 0, 0, 0), thresh=36)
    save(sized(window, 168, 168), 'window')
    thin = window.convert('RGBa').resize((104, 104), Image.BOX).convert('RGBA')
    for name, ramp in SLOTS.items():
        save(quantized(recoloured(thin, ramp, span=(12, 125)), 32), f'slot-{name}')
    stones = cell(parts, 7, 4, 2)
    for x, name in ((0, 'stone-on'), (stones.width // 2, 'stone-off')):
        save(sized(tight(stones.crop((x, 0, x + stones.width // 2, stones.height))), 30), name)


WORK = {'map': cut_map, 'note': cut_note, 'bar': cut_bar, 'souls': cut_souls, 'cards': cut_cards}
if __name__ == '__main__':
    for name in sys.argv[1:] or WORK:
        WORK[name]()
