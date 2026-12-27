"""Cuts characters and bosses out of Gemini sheets into strips of equal frames, with the feet at the bottom centre.
Glowing eyes of enemies go into a second strip, because the game draws them over the darkness.

Usage: python tools/cut_characters.py
Input: assets/gfx/sources/heroes-1.png, heroes-2.png, run-1.png to run-5.png, walk-1.png to walk-3.png, characters.png, enemies.png, bosses.png   Output: assets/gfx/characters/*.png, assets/gfx/bosses/*.png
Needs Pillow and numpy (pip install pillow numpy).
"""
import colorsys

from PIL import Image, ImageDraw, ImageFilter

from sheet import DENSITY, GFX, cut, outlined, shrink
from runs import armed_frames, run_frames
from walks import SHEETS, walk_frames

# One row of the sheet per character: name and height of the standing pose in world pixels.
HEROES = {
    'heroes-1': [('hero-sword', 21), ('hero-axe', 22), ('hero-daggers', 21), ('hero-spear', 22), ('hero-bow', 22)],
    'heroes-2': [('hero-crossbow', 21), ('hero-chakram', 22), ('hero-staff', 21), ('hero-tome', 22), ('hero-orbs', 22)],
}
# Poses of a hero on the sheet that are used: standing, wind-up, attack and roll. The two steps are not: in them weapons change hands.
# The strip of a hero has these four and then eight frames of the run in each of the first three (tools/runs.py).
STANCES = [0, 3, 4, 5]
# Enemies on two legs keep all six poses and get eight frames of a walk after them (tools/walks.py).
# The first row is the old Wanderer with empty hands, replaced by the sheets above.
CHARACTERS = [(None, 0), ('skeleton', 21), ('cultist', 21), ('ghoul', 18), ('spitter', 23), ('knight', 23)]
ENEMIES = [('skitter', 12), ('host', 22), ('weaver', 24), ('drowner', 22), ('toller', 21), ('prism', 20)]
BOSSES = [('ringer', 36), ('matron', 32), ('sleeper', 38)]
# Four-legged ones are aligned by the middle of the body, because their feet are spread unevenly.
QUADRUPEDS = {'ghoul', 'matron', 'skitter', 'weaver', 'prism'}
# The figures of this sheet do not lie on an even grid: edges of its columns and rows.
UNEVEN = {'enemies': ([285 + 354 * i for i in range(7)], [40, 250, 510, 763, 1009, 1265, 1512])}
# Loose parts that belong to the figure, as a share of the biggest one.
LOOSE = {'prism': 0.002, 'drowner': 0.02}
# Colours of a frame when 36 are too few: the bare arms of the Executioner turned grey.
COLORS = {'hero-axe': 72}


def regular(sheet, name):
    """The same figures laid out on an even grid."""
    if name not in UNEVEN:
        return sheet
    xs, ys = UNEVEN[name]
    w, h = max(b - a for a, b in zip(xs, xs[1:])), max(b - a for a, b in zip(ys, ys[1:]))
    out = Image.new('RGB', (w * (len(xs) - 1), h * (len(ys) - 1)), (255, 0, 255))
    for c, x in enumerate(xs[:-1]):
        for r, y in enumerate(ys[:-1]):
            out.paste(sheet.crop((x, y, xs[c + 1], ys[r + 1])), (c * w, r * h))
    return out


def repaired(sheet, name):
    """Slips on the sheets of heroes: a second sword in the hand of the Wanderer, the Executioner rolling in the clothes of the Wanderer, and brown boots of the Scholar in a fight."""
    if name == 'heroes-2':
        return blue_boots(sheet)
    if name != 'heroes-1':
        return sheet
    out = sheet.copy()
    ImageDraw.Draw(out).polygon([(284, 198), (308, 198), (380, 255), (380, 268), (278, 251), (276, 235), (283, 219)], fill=(255, 0, 255))
    w, h = sheet.width / 6, sheet.height / 5
    px = out.load()
    for y in range(round(h), round(h * 2)):
        for x in range(round(w * 5), sheet.width):
            r, g, b = px[x, y]
            hue, sat, val = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if val < 0.2 or min(r, b) - g > 60:
                continue
            if 0.55 < hue < 0.8 or (sat < 0.34 and 0.55 < hue < 0.97):  # hood
                hue, sat, val = 0.04, 0.45, val * 0.5
            elif hue > 0.8 or hue < 0.035:  # cape
                hue, sat, val = 0.06, 0.72, val * 0.95
            else:
                continue
            px[x, y] = tuple(round(c * 255) for c in colorsys.hsv_to_rgb(hue, sat, val))
    return out


def blue_boots(sheet):
    out = sheet.copy()
    w, h = sheet.width / 6, sheet.height / 5
    px = out.load()
    for column in (3, 4):
        box = (round(w * column), round(h * 3), round(w * (column + 1)), round(h * 4))
        rows = [y for y in range(box[1], box[3]) if any(max(px[x, y]) - min(px[x, y]) < 200 for x in range(box[0] + 8, box[2] - 8, 2))]
        for y in range(rows[-1] - 26, rows[-1] + 1):
            for x in range(box[0], box[2]):
                r, g, b = px[x, y]
                hue, sat, val = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
                if (hue < 0.075 or hue > 0.9) and sat > 0.35 and min(r, b) - g < 60:
                    px[x, y] = tuple(round(c * 255) for c in colorsys.hsv_to_rgb(0.575, 0.62, min(1, val * 1.05)))
    return out


def red(r, g, b):
    return r > 95 and r - max(g, b) > 70


def amber(r, g, b):
    return r > 215 and g > 110 and b < 110


# How to find the glowing eyes: pixel test, range of height (0 is the top) and of width to look in, and the colour to draw.
EYES = {
    'hero-sword': (amber, 0.15, 0.36, 0, (255, 226, 90)),
    'hero-axe': (amber, 0.12, 0.36, 0, (255, 150, 60)),
    'hero-daggers': (lambda r, g, b: r > 150 and b > 180 and b - g > 50, 0.15, 0.36, 0, (214, 150, 255)),
    'hero-spear': (lambda r, g, b: g > 170 and b > 210 and b - r > 60, 0.15, 0.36, 0, (150, 225, 255)),
    'hero-bow': (lambda r, g, b: r > 190 and g > 180 and b < 130, 0.15, 0.36, 0, (232, 246, 110)),
    'hero-crossbow': (amber, 0.15, 0.36, 0, (255, 190, 80)),
    'hero-chakram': (lambda r, g, b: r > 220 and g > 215 and b < 200, 0.12, 0.36, 0, (255, 246, 170)),
    'hero-staff': (lambda r, g, b: g > 200 and b > 160 and g - r > 60, 0.15, 0.36, 0, (95, 240, 210)),
    'hero-tome': (lambda r, g, b: g > 170 and b > 210 and b - r > 60, 0.15, 0.36, 0, (130, 215, 255)),
    'hero-orbs': (amber, 0.15, 0.36, 0.32, (255, 225, 120)),
    'skeleton': (red, 0.05, 0.3, 0, (255, 74, 58)),
    'cultist': (lambda r, g, b: g > 170 and b > 150 and r < 170, 0.1, 0.33, 0, (95, 240, 210)),
    'ghoul': (red, 0.08, 0.5, 0.55, (255, 74, 58)),
    'ringer': (red, 0.1, 0.28, 0.42, (255, 74, 58)),
    'matron': (red, 0.1, 0.6, 0.6, (255, 90, 50)),
    'skitter': (lambda r, g, b: r > 150 and max(g, b) < 90, 0.1, 0.8, 0.45, (255, 74, 58)),
    'host': (lambda r, g, b: r > 210 and g > 190 and b < 150, 0.05, 0.4, 0, (255, 226, 90)),
    'weaver': (lambda r, g, b: g > 190 and g - b > 60, 0.05, 0.4, 0.4, (176, 255, 110)),
    'drowner': (lambda r, g, b: g > 215 and b > 205 and b - r > 40, 0.02, 0.75, 0, (120, 245, 255)),
    'sleeper': (lambda r, g, b: r > 95 and b - g > 90, 0.165, 0.3, 0, (228, 170, 255)),
}
VISOR = (127, 196, 255)
# The spitter's eyes blend with its skin, so they are placed by hand: shares of the figure's width and height in every pose.
SPITTER_EYES = [[(0.54, 0.185), (0.701, 0.185)], [(0.565, 0.186), (0.723, 0.186)], [(0.569, 0.191), (0.713, 0.191)],
                [(0.412, 0.126), (0.529, 0.09)], [(0.577, 0.177), (0.667, 0.177)], []]
# The same for the eyes in the bronze mask of the bell acolyte.
TOLLER_EYES = [[(0.685, 0.251), (0.855, 0.256)],
               [(0.665, 0.25), (0.838, 0.258)],
               [(0.663, 0.251), (0.844, 0.259)],
               [(0.455, 0.33), (0.626, 0.315)],
               [(0.521, 0.267), (0.62, 0.3)],
               [(0.396, 0.193), (0.522, 0.16)]]
BY_HAND = {'spitter': (SPITTER_EYES, (255, 226, 90)), 'toller': (TOLLER_EYES, (255, 140, 50))}


def solid_parts(img, share, crop=True):
    """Drops loose bits such as sparks and motion lines, which the game draws on its own; share is relative to the biggest part."""
    w, h = img.size
    a = img.getchannel('A').load()
    seen = [[False] * w for _ in range(h)]
    parts = []
    for y in range(h):
        for x in range(w):
            if seen[y][x] or not a[x, y]:
                continue
            seen[y][x] = True
            part, todo = [], [(x, y)]
            while todo:
                px, py = todo.pop()
                part.append((px, py))
                for nx in (px - 1, px, px + 1):
                    for ny in (py - 1, py, py + 1):
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and a[nx, ny]:
                            seen[ny][nx] = True
                            todo.append((nx, ny))
            parts.append(part)
    limit = max(map(len, parts)) * share
    out = Image.new('RGBA', img.size)
    src, dst = img.load(), out.load()
    for part in parts:
        if len(part) >= limit:
            for x, y in part:
                dst[x, y] = src[x, y]
    return out.crop(out.getbbox()) if crop else out


def middle(img, name):
    """Where the figure stands: the centre of the feet, or of the whole body for four-legged ones."""
    a = img.getchannel('A')
    if name in QUADRUPEDS:
        column = a.point(lambda v: 255 if v else 0).resize((img.width, 1), Image.BOX).load()
        weights = [column[x, 0] for x in range(img.width)]
        return sum(x * v for x, v in enumerate(weights)) / sum(weights)
    feet = a.crop((0, round(img.height * 0.93), img.width, img.height)).resize((img.width, 1), Image.BOX).load()
    # Something as narrow as the end of a staff is not a foot
    runs, start = [], None
    for x in range(img.width + 1):
        on = x < img.width and feet[x, 0] > 0
        if on and start is None:
            start = x
        elif not on and start is not None:
            runs.append((start, x))
            start = None
    if name.startswith('hero-'):
        runs = [r for r in runs if r[1] - r[0] > img.height * 0.09]
    return (runs[0][0] + runs[-1][1]) / 2


def dot(out, x, y, color):
    for dx in (0, 1):
        for dy in (0, 1):
            out.putpixel((min(out.width - 1, round(x - 0.5) + dx), round(y - 0.5) + dy), (*color, 255))


def eyes(img, small, name, pose):
    """Two glowing eyes in the size of the finished frame; empty when they cannot be seen."""
    out = Image.new('RGBA', small.size)
    sx, sy = small.width / img.width, small.height / img.height
    if name in BY_HAND:
        places, color = BY_HAND[name]
        for x, y in places[pose]:
            dot(out, x * small.width, y * small.height, color)
        return out
    if name == 'knight':  # lights in the dark slit of the visor
        dark = img.convert('L').point(lambda v: 255 if v < 26 else 0)
        head = Image.new('L', img.size)
        box = (0, 0, img.width, round(img.height * 0.3))
        head.paste(Image.composite(dark, Image.new('L', img.size), img.getchannel('A')).crop(box), box)
        slit = head.filter(ImageFilter.MinFilter(7)).getbbox()
        x, y = round((slit[0] + slit[2]) / 2 * sx), round((slit[1] + 4) * sy)
        for dx in (-2, 2):
            out.putpixel((x + dx, y), (*VISOR, 255))
        return out
    if name == 'prism':  # its whole eye glows
        px, glow = small.load(), out.load()
        for y in range(small.height):
            for x in range(small.width):
                r, g, b, a = px[x, y]
                if a and g > 185 and b > 225 and abs(y - small.height / 2) < small.height * 0.2:
                    glow[x, y] = (r, g, b, 255)
        # Bright facets around the eye are not part of it
        return solid_parts(out, 1, False) if out.getbbox() else out
    test, top, bottom, left, color = EYES[name]
    src = img.load()
    found = [(x, y) for y in range(round(img.height * top), round(img.height * bottom)) for x in range(round(img.width * left), img.width)
             if src[x, y][3] and test(*src[x, y][:3])]
    if len(found) < 6:
        return out
    # Only the highest marks count: lower ones are the mouth
    first = found[5][1]
    found = sorted(p for p in found if p[1] <= first + img.height * 0.08)
    if name == 'hero-staff':  # the crystal of the staff has the same colour
        found = [p for p in found if p[0] < found[0][0] + img.height * 0.2]
    gaps = [(found[i + 1][0] - found[i][0], i + 1) for i in range(len(found) - 1)]
    gap, at = max(gaps)
    for eye in ([found[:at], found[at:]] if gap * sx > 1 else [found]):
        dot(out, sum(p[0] for p in eye) / len(eye) * sx, sum(p[1] for p in eye) / len(eye) * sy, color)
    return out


def fade_sides(img, width):
    """Light that ends at the edge of the cell fades out instead of being cut."""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            edge = min(x, img.width - 1 - x) / width
            r, g, b, a = px[x, y]
            if edge < 1:
                px[x, y] = (r, g, b, round(a * edge))
    return img


def strip(frames, half):
    """Frames (image, x of the middle) side by side; the middle always at the bottom centre of the frame."""
    w, h = int(half + 1) * 2, max(img.height for img, _ in frames)
    out = Image.new('RGBA', (w * len(frames), h))
    for i, (img, x) in enumerate(frames):
        out.paste(img, (round(i * w + w / 2 - x), h - img.height))
    return out


def run(source, rows, cols, folder, share):
    sheet = repaired(regular(Image.open(GFX / f'sources/{source}.png').convert('RGB'), source), source)
    out = GFX / folder
    out.mkdir(parents=True, exist_ok=True)
    for r, (name, height) in enumerate(rows):
        if not name:
            continue
        # The eyes of the Shade are violet
        cells = [solid_parts(cut(sheet, r * cols + c, cols, len(rows), name in ('cultist', 'sleeper', 'prism'), 100 if name == 'hero-daggers' else 60), LOOSE.get(name, share)) for c in range(cols)]
        scale = height * DENSITY / cells[0].height
        frames, glow = [], []
        for c, img in enumerate(cells):
            small = shrink(img, scale, COLORS.get(name, 36))
            x = middle(img, name) * scale + 1
            done = outlined(small)
            if name == 'sleeper' and c == 2:
                done = fade_sides(done, 16)
            look = Image.new('RGBA', done.size)
            if not (folder == 'bosses' and c == 3):  # a stunned boss has its eyes closed
                look.paste(eyes(img, small, name, c), (1, 1))
            done.alpha_composite(look)
            glow.append((look, x))
            frames.append((done, x))
        if name.startswith('hero-'):
            look, x = [g[0] for g in glow], [f[1] for f in frames]
            frames = [frames[c] for c in STANCES]
            number = r + (len(rows) if source == 'heroes-2' else 0)
            for img, mid, shine in run_frames(number, name, (EYES[name][0], EYES[name][4])):
                done = outlined(img)
                done.alpha_composite(shine, (1, 1))
                frames.append((done, mid + 1))
            for stance, c in list(enumerate(STANCES[:3]))[1:]:
                for img, left, top in armed_frames(number, cells[c], name, stance, scale, COLORS.get(name, 36)):
                    done = outlined(img)
                    done.alpha_composite(look[c].crop((1, 1, look[c].width, look[c].height)), (left + 1, top + 1))
                    frames.append((done, x[c] + left))
        elif name in SHEETS:
            color = VISOR if name == 'knight' else BY_HAND[name][1] if name in BY_HAND else EYES[name][4]
            for img, mid, shine in walk_frames(name, cells[0], middle(cells[0], name), scale, color):
                done = outlined(img)
                look = Image.new('RGBA', done.size)
                look.paste(shine, (1, 1))
                done.alpha_composite(look)
                frames.append((done, mid + 1))
                glow.append((look, mid + 1))
        half = max(max(x, img.width - x) for img, x in frames)
        strip(frames, half).save(out / f'{name}.png')
        if not name.startswith('hero-'):
            strip(glow, half).save(out / f'{name}-eyes.png')
        print(name, strip(frames, half).size, [round(x) for _, x in frames])


if __name__ == '__main__':
    for source, rows in HEROES.items():
        run(source, rows, 6, 'characters', 1)
    run('characters', CHARACTERS, 6, 'characters', 1)
    run('enemies', ENEMIES, 6, 'characters', 1)
    run('bosses', BOSSES, 4, 'bosses', 0.03)
