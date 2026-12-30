"""Cuts the gates of the special rooms and the worn doorstep out of two Gemini sheets (5x4 grids on pink).

Usage: python tools/cut_gates.py
Input: assets/gfx/sources/arena.png, rows 1 and 2, and rooms-2.png, row 1
Output: assets/gfx/dungeon/{arch,gate}-{grimoire,armory,shop,arena,vat,penance}-{n,s,w,e}.png and step.png
The north wall shows the drawn arch with its door. The other walls are seen from above: they get the top of the arch in the same material
and the sign of the room, which always stands upright. Needs Pillow (pip install pillow).
"""
import math
import random

from PIL import Image, ImageDraw

from cut_dungeon import STEPS, TURNS, gate, opening, portcullis, row, side_arch
from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 5, 4
# The same scale for all arches, so that every passage is equally wide.
SCALE = 0.257
# For every gate: the cells of its arch and door, the part of the posts that is left out, because the wall is low, and its sign:
# the box around it as parts of the arch, its shape and its width in drawing pixels. low: how far down the sign has to hang on the
# north wall, because the bar at the top of the screen covers whatever sticks out above the wall. sheet, scale: when they are not the
# usual ones. panel: the part of the picture with the door itself, as shares of it.
GATES = {
    'grimoire': {'arch': 0, 'door': 5, 'posts': (0.64, 0.79), 'sign': ((0.32, 0, 0.68, 0.25), 'box', 25), 'low': 8},
    'armory': {'arch': 1, 'door': 6, 'posts': (0.62, 0.83), 'sign': ((0.355, 0.10, 0.645, 0.395), 'disc', 23)},
    'shop': {'arch': 2, 'door': 7, 'posts': (0.53, 0.66), 'sign': ((0.41, 0, 0.59, 0.225), 'disc', 19), 'low': 11},
    'arena': {'arch': 3, 'door': 8, 'posts': (0.60, 0.80), 'sign': ((0.39, 0, 0.61, 0.405), 'helmet', 19)},
    'vat': {'sheet': 'rooms-2', 'scale': 0.295, 'arch': 0, 'door': 2, 'posts': (0.56, 0.82), 'sign': ((0.345, 0, 0.665, 0.31), 'disc', 27), 'low': 9, 'panel': (0.215, 0.19, 0.785, 0.965)},
    'penance': {'sheet': 'rooms-2', 'scale': 0.327, 'arch': 1, 'door': 3, 'posts': (0.55, 0.875), 'sign': ((0.41, 0, 0.585, 0.285), 'box', 19), 'low': 9, 'panel': (0.27, 0.27, 0.73, 0.99)},
}
STEP, STEP_BOX, STEP_WIDE = 4, (0.2, 0.17, 0.8, 0.82), 29
BLACK = {'light': (112, 114, 128), 'mid': (66, 68, 82), 'dark': (36, 36, 48), 'stud': (160, 164, 178), 'rust': (112, 42, 36)}


def save(img, name):
    img.save(GFX / f'dungeon/{name}.png', optimize=True)
    print(name, img.size)


def without(img, top, bottom):
    a, b = round(img.height * top), round(img.height * bottom)
    out = Image.new('RGBA', (img.width, img.height - (b - a)))
    out.paste(img.crop((0, 0, img.width, a)), (0, 0))
    out.paste(img.crop((0, b, img.width, img.height)), (0, a))
    return out


def sign(arch, box, shape, wide):
    """The thing at the top of an arch, on its own."""
    w, h = arch.size
    part = arch.crop((round(box[0] * w), round(box[1] * h), round(box[2] * w), round(box[3] * h)))
    mask = Image.new('L', part.size)
    d, (pw, ph) = ImageDraw.Draw(mask), part.size
    if shape == 'box':
        d.rectangle((0, 0, pw, ph), fill=255)
    elif shape == 'disc':
        d.ellipse((0, 0, pw - 1, ph - 1), fill=255)
    else:  # a crest on a round helmet that narrows down to the teeth
        d.rectangle((pw * 0.42, 0, pw * 0.58, ph * 0.3), fill=255)
        d.polygon([(pw * 0.3, ph * 0.22), (pw * 0.7, ph * 0.22), (pw, ph * 0.5), (pw * 0.97, ph * 0.8), (pw * 0.78, ph), (pw * 0.22, ph), (pw * 0.03, ph * 0.8), (0, ph * 0.5)], fill=255)
    out = Image.new('RGBA', part.size)
    out.paste(part, (0, 0), Image.composite(part.getchannel('A'), Image.new('L', part.size), mask))
    out = out.crop(out.getbbox())
    return outlined(shrink(out, wide / out.width, 20))


# --- Materials of the arches seen from above; see side_arch in cut_dungeon.py for q, turn and dx

def carved(q, turn, dx):
    """Dark wood with a carved wave between two raised edges, and backs of books near the feet of the arch."""
    lit = 1.1 if dx < 0 else 0.9
    if turn < 0.42 or turn > math.pi - 0.42:
        i = int(turn * 12)
        base = ((122, 44, 40), (62, 84, 60), (54, 70, 104), (150, 108, 58), (92, 48, 74))[i % 5]
        return OUTLINE[:3] if turn * 12 % 1 < 0.14 else (226, 208, 166) if 0.42 < q < 0.62 else tuple(round(v * lit) for v in base)
    if q > 0.8 or q < 0.18:
        return tuple(round(v * lit) for v in (154, 92, 52))
    if 0.7 < q or q < 0.28:
        return 52, 26, 22
    return (186, 122, 68) if abs(q - 0.5 - 0.14 * math.sin(turn * 17)) < 0.06 else (98, 52, 34)


def plated(q, turn, dx):
    """Riveted iron plates."""
    at = turn / math.pi * 9
    lit = 1.12 if dx < 0 else 0.9
    if at % 1 < 0.08:
        return 38, 40, 50
    if q > 0.86:
        return tuple(round(v * lit) for v in (150, 158, 168))
    if q < 0.14:
        return 58, 62, 74
    if min(abs(at % 1 - 0.24), abs(at % 1 - 0.84)) < 0.055 and (0.24 < q < 0.38 or 0.64 < q < 0.78):
        return 190, 198, 206
    rust = math.sin(turn * 23) * math.sin(q * 9 + turn * 5) > 0.86
    return (122, 82, 62) if rust else tuple(round(v * lit) for v in (98, 106, 116))


def nailed(q, turn, dx):
    """Crooked planks, with the striped awning on their inner side."""
    lit = 1.1 if dx < 0 else 0.9
    if q < 0.42:
        stripe = int(turn * 9) % 2
        return OUTLINE[:3] if q > 0.36 else (206, 164, 84) if stripe else (142, 66, 48)
    at = turn / math.pi * 12 + 0.35 * math.sin(turn * 7)
    if at % 1 < 0.1:
        return 40, 24, 22
    if at % 1 > 0.82 or q > 0.88:
        return tuple(round(v * lit) for v in (156, 104, 62))
    return (66, 40, 30) if abs(q - 0.66) < 0.05 and int(at * 3) % 3 == 1 else tuple(round(v * lit) for v in (118, 74, 46))


def bloody(q, turn, dx):
    """Heavy dark blocks with dried blood."""
    at = turn / math.pi * 9
    lit = 1.1 if dx < 0 else 0.92
    if at % 1 < 0.1 or q < 0.1:
        return 32, 28, 38
    if math.sin(turn * 11 + 1) > 0.55 and math.sin(turn * 41) > -0.2 and q < 0.75:
        return 104, 36, 32
    return tuple(round(v * lit) for v in ((124, 116, 132) if q > 0.82 or at % 1 > 0.86 else (84, 78, 94)))


def coppered(q, turn, dx):
    """Riveted copper plates that have gone green in places, with a pipe along the outside."""
    at, lit = turn / math.pi * 8, 1.12 if dx < 0 else 0.92
    if q > 0.8:
        return (224, 150, 96) if q > 0.92 else (60, 30, 26) if q < 0.84 else tuple(round(v * lit) for v in (168, 96, 58))
    if at % 1 < 0.09 or q < 0.1:
        return 62, 32, 28
    if min(abs(at % 1 - 0.24), abs(at % 1 - 0.85)) < 0.055 and (0.2 < q < 0.32 or 0.6 < q < 0.72):
        return 236, 178, 122
    if math.sin(turn * 19 + 2) * math.sin(q * 8 + turn * 7) > 0.7:
        return 82, 132, 106
    return tuple(round(v * lit) for v in (158, 92, 58))


def thorny(q, turn, dx):
    """Dark stones wrapped in two wires with thorns."""
    at, lit = turn / math.pi * 8, 1.1 if dx < 0 else 0.92
    wave = 0.3 * math.sin(turn * 9)
    if min(abs(q - 0.5 - wave), abs(q - 0.5 + wave)) < 0.075:
        return 132, 134, 148
    if min(abs(q - 0.5 - wave), abs(q - 0.5 + wave)) < 0.13 or at % 1 < 0.1 or q < 0.09:
        return 24, 21, 28
    return tuple(round(v * lit) for v in ((96, 88, 92) if q > 0.86 else (68, 62, 66)))


def spiked(img, out=7):
    """Iron spikes on the outside of an arch seen from above."""
    big = Image.new('RGBA', (img.width, img.height + out))
    big.paste(img, (0, out))
    d = ImageDraw.Draw(big)
    for x, lean in ((22, -2), (35, -1), (61, 1), (74, 2)):
        y = next(y for y in range(big.height) if big.getpixel((x, y))[3])
        d.polygon([(x - 4, y + 2), (x + 4, y + 2), (x + lean + 1, y - 7), (x + lean - 1, y - 7)], fill=OUTLINE)
        d.polygon([(x - 2, y + 2), (x + 2, y + 2), (x + lean, y - 5)], fill=(140, 146, 158))
        d.line([(x - 2, y + 2), (x + lean, y - 5)], fill=(206, 212, 222))
    return big


# --- Doors

def leaves(arch, door):
    """Frames of a double door that swings open inside an arch: both leaves become narrower towards their hinges."""
    inner = opening(arch, False)
    x0, x1 = min(x for x, _ in inner), max(x for x, _ in inner) + 1
    y0, y1 = min(y for _, y in inner), max(y for _, y in inner) + 1
    w, h, frames = x1 - x0, y1 - y0, []
    door = door.resize((w, h), Image.NEAREST) if door.size != (w, h) else door
    half = w // 2
    for i in range(STEPS):
        shut = i / (STEPS - 1)
        wide = max(3, round(half * math.sin(shut * math.pi / 2)))
        frame = Image.new('RGBA', arch.size)
        for side in (0, 1):
            leaf = door.crop((0, 0, half, h) if not side else (w - half, 0, w, h)).resize((wide, h), Image.NEAREST)
            # A leaf that stands open turns away from the light
            shade = Image.new('RGBA', leaf.size, (6, 4, 10, round(120 * (1 - shut))))
            leaf = Image.composite(Image.alpha_composite(leaf, shade), leaf, leaf.getchannel('A'))
            ImageDraw.Draw(leaf).line([(wide - 1, 0), (wide - 1, h)] if not side else [(0, 0), (0, h)], fill=OUTLINE)
            frame.paste(leaf, (x0 if not side else x1 - wide, y0))
        shape = Image.new('L', arch.size)
        for p in inner:
            shape.putpixel(p, 255)
        frame.putalpha(Image.composite(frame.getchannel('A'), Image.new('L', arch.size), shape))
        dark = Image.new('RGBA', arch.size, (6, 4, 10, 0))
        for x, y in inner:
            if frame.getpixel((x, y))[3]:
                dark.putpixel((x, y), (6, 4, 10, max(0, 110 - (y - y0) * 9)))
        frame.alpha_composite(dark)
        frames.append(frame)
    return frames


def boards(w, h, tones, bands, seed):
    """A door seen from above for the other walls: planks or plates with two bands across."""
    rng, img = random.Random(seed), Image.new('RGBA', (w, h), OUTLINE)
    d, n = ImageDraw.Draw(img), max(4, w // 9)
    for i in range(n):
        a, b = round(i * w / n), round((i + 1) * w / n) - 2
        base = tuple(round(v * rng.uniform(0.88, 1.1)) for v in tones)
        d.rectangle((a, 0, b, h), fill=base)
        d.line([(a, 0), (a, h)], fill=tuple(min(255, round(v * 1.3)) for v in base))
        for _ in range(3):
            y = rng.randrange(h)
            d.line([(rng.randint(a + 1, max(a + 1, b - 1)), y), (rng.randint(a + 1, max(a + 1, b - 1)), min(h, y + 4))], fill=tuple(round(v * 0.72) for v in base))
    for y in (round(h * 0.42), round(h * 0.8)):
        d.rectangle((0, y - 3, w, y + 2), fill=OUTLINE)
        d.rectangle((0, y - 2, w, y + 1), fill=bands)
        d.line([(0, y - 2), (w, y - 2)], fill=tuple(min(255, round(v * 1.35)) for v in bands))
        for x in range(4, w, 9):
            d.point([(x, y - 1), (x + 1, y - 1)], fill=(222, 226, 232))
    return img


def main():
    sheets = {name: Image.open(GFX / f'sources/{name}.png').convert('RGB') for name in ('arena', 'rooms-2')}
    looks = {
        'grimoire': (carved, ((104, 58, 38), (150, 96, 52))), 'armory': (plated, ((96, 104, 114), (142, 150, 160))),
        'shop': (nailed, ((126, 80, 50), (96, 58, 38))), 'arena': (bloody, None),
        'vat': (coppered, ((150, 88, 56), (104, 108, 118))), 'penance': (thorny, ((74, 66, 66), (62, 62, 72))),
    }
    for number, (name, g) in enumerate(GATES.items()):
        sheet, scale = sheets[g.get('sheet', 'arena')], g.get('scale', SCALE)
        drawn = cut(sheet, g['arch'], COLS, ROWS, limit=40)
        north = outlined(shrink(without(drawn, *g['posts']), scale, 36))
        north = north.crop((0, 0, north.width, north.height - 1))
        # The passage in the drawing is already empty; opening() expects a dark one
        filled = Image.new('RGBA', north.size)
        filled.paste(north, (0, 0))
        fill(filled)
        paint, tones = looks[name]
        if name == 'arena':
            bars = gate(filled, BLACK, 8)
        else:
            door = cut(sheet, g['door'], COLS, ROWS, limit=40)
            if name == 'shop':  # the awning cuts off the round top of this one
                door = door.crop((round(door.width * 0.1), round(door.height * 0.3), round(door.width * 0.9), door.height))
            if 'panel' in g:
                a, b, c, d = g['panel']
                door = door.crop((round(door.width * a), round(door.height * b), round(door.width * c), round(door.height * d)))
            bars = leaves(filled, shrink(door, scale, 28))
        mark = sign(drawn, *g['sign'])
        if 'low' in g:
            at = ((north.width - mark.width) // 2, g['low'])
            north.alpha_composite(mark, at)
            for f in bars:
                f.paste((0, 0, 0, 0), at, mark)
        save(row(bars), f'gate-{name}-n')
        save(north, f'arch-{name}-n')

        side = side_arch(paint)
        if name == 'arena':
            bars = gate(side, BLACK, 5)
        else:
            inner = opening(side, False)
            w, h = (max(p[i] for p in inner) - min(p[i] for p in inner) + 1 for i in (0, 1))
            bars = leaves(side, boards(w, h, *tones, number))
        opening(side)
        pad = 0
        if name == 'arena':
            side = spiked(side)
            pad = side.height - bars[0].height
            bars = [shifted(f, pad) for f in bars]
        for d, turn in TURNS.items():
            frame, sliding = turn(side), [turn(f) for f in bars]
            at = {
                's': ((frame.width - mark.width) // 2, min(frame.height - pad - mark.height + 1, frame.height - mark.height)),
                'w': (max(0, pad - 1), (frame.height - mark.height) // 2), 'e': (frame.width - pad - mark.width + (1 if pad else 0), (frame.height - mark.height) // 2),
            }[d]
            frame.alpha_composite(mark, at)
            for f in sliding:  # the door goes behind the sign
                f.paste((0, 0, 0, 0), at, mark)
            save(row(sliding), f'gate-{name}-{d}')
            save(frame, f'arch-{name}-{d}')

    # Only the flat stones between the two blocks of the doorstep, seen from above
    slab = cut(sheets['arena'], STEP, COLS, ROWS, limit=40)
    w, h = slab.size
    slab = slab.crop((round(STEP_BOX[0] * w), round(STEP_BOX[1] * h), round(STEP_BOX[2] * w), round(STEP_BOX[3] * h)))
    save(shrink(slab, STEP_WIDE * DENSITY / slab.width, 14), 'step')


def shifted(img, down):
    out = Image.new('RGBA', (img.width, img.height + down))
    out.paste(img, (0, down))
    return out


def fill(img):
    """Paints the empty passage of an arch in the colour of the outline, from the middle of its lower edge up."""
    px, w, h = img.load(), img.width, img.height
    # The gap between the feet is open at the bottom, so the search stays inside the picture
    todo, seen = [(w // 2, h - 1)], set()
    while todo:
        x, y = todo.pop()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h) or px[x, y][3]:
            continue
        seen.add((x, y))
        todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    for p in seen:
        px[p] = OUTLINE


if __name__ == '__main__':
    main()
