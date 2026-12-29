"""Cuts the dungeon out of a Gemini sheet (6x5 grid on pink): floors, walls, gates, arches, banners, rocks and a few items.

Usage: python tools/cut_dungeon.py
Input: assets/gfx/sources/dungeon.png   Output: assets/gfx/dungeon/*.png, and a few files in props/ and items/
Needs Pillow (pip install pillow).
"""
import math
import random

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps, ImageStat

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 6, 5
SHEET = [
    'floor-1', 'floor-2', 'floor-3', 'wall-1', 'wall-2', 'wall-3',
    'rock', 'rock-2', 'rock-3', 'ore', 'bomb', 'stairs',
    'portcullis', 'boss-gate', 'arch', 'arch-boss', 'torch', 'torch-out',
    'banner-ringer', 'banner-matron', 'banner-sleeper', 'emblem-ringer', 'emblem-matron', 'emblem-sleeper',
    'pillar', 'coin', 'cape', 'arrow', 'orb', 'puddle',
]
KEEP_VIOLET = {'orb', 'banner-sleeper', 'emblem-sleeper'}
# Folder and size in world pixels: ('w', width) or ('h', height).
SIMPLE = {
    'rock': ('props', ('w', 18)), 'rock-2': ('props', ('w', 18)), 'rock-3': ('props', ('w', 18)), 'ore': ('props', ('w', 18)),
    'pillar': ('props', ('h', 31)), 'bomb': ('items', ('h', 14)), 'coin': ('items', ('h', 9)), 'cape': ('items', ('h', 14)),
    'arrow': ('items', ('w', 17)), 'orb': ('dungeon', ('h', 10)), 'stairs': ('dungeon', ('w', 42)),
    'banner-ringer': ('dungeon', ('h', 19)), 'banner-matron': ('dungeon', ('h', 19)), 'banner-sleeper': ('dungeon', ('h', 19)),
    'emblem-ringer': ('dungeon', ('w', 64)), 'emblem-matron': ('dungeon', ('w', 64)), 'emblem-sleeper': ('dungeon', ('w', 64)),
}
# Average brightness of the floor and wall of every floor; characters have to stand out against them.
BRIGHTNESS = {'floor-1': 70, 'floor-2': 66, 'floor-3': 62, 'wall-1': 84, 'wall-2': 80, 'wall-3': 76}
SLABS, BRICK_ROWS, BRICK_H = 3, 6, 6


def save(img, folder, name):
    out = GFX / folder
    out.mkdir(parents=True, exist_ok=True)
    img.save(out / f'{name}.png')
    print(f'{folder}/{name}: {img.width}x{img.height}')


def texture(img, name):
    """A floor swatch becomes 3x3 slabs of one tile each, a wall swatch six rows of bricks."""
    inside = img.crop((3, 3, img.width - 3, img.height - 3)).convert('RGB')
    side = (SLABS * 16 if name.startswith('floor') else BRICK_ROWS * BRICK_H) * DENSITY
    small = inside.resize((side, side), Image.BOX)
    gray = ImageOps.grayscale(small)
    small = Image.blend(small, Image.merge('RGB', (gray,) * 3), 0.2)
    k = BRIGHTNESS[name] / ImageStat.Stat(gray).mean[0]
    return small.point(lambda v: min(255, int(v * k))).quantize(24, dither=Image.NONE).convert('RGB')


def opening(img, passage=True):
    """Everything dark in the middle of an arch: the shape the bars are cut to. passage: the arch becomes see-through there."""
    w, h = img.size
    px = img.load()
    todo, seen = [(w // 2, h - 6)], set()
    while todo:
        x, y = todo.pop()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h) or not px[x, y][3] or sum(px[x, y][:3]) > 75:
            continue
        seen.add((x, y))
        todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    # The dark line along the stones stays
    inner = {(x, y) for x, y in seen if all((x + dx, y + dy) in seen or y + dy >= h for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
    if passage:
        for x, y in inner:
            px[x, y] = (0, 0, 0, 0)
    return inner


IRON = {'light': (150, 158, 176), 'mid': (98, 104, 122), 'dark': (56, 58, 74), 'stud': (206, 212, 224), 'rust': (126, 78, 54)}
BLOOD = {'light': (222, 92, 82), 'mid': (164, 46, 50), 'dark': (92, 24, 36), 'stud': (255, 214, 120), 'rust': (122, 32, 42)}
LOCK = ['...ooooo...', '..oyyyyyo..', '.oyo...oyo.', '.oyo...oyo.', 'ooooooooooo', 'oyyyyyyyyyo', 'oyggggggggo', 'oyggoooggGo', 'oyggoooggGo', 'oygggoggGGo', 'oygggogGGGo', 'oGGGGGGGGGo', 'ooooooooooo']
GOLD = {'o': OUTLINE, 'y': (255, 226, 130, 255), 'g': (222, 164, 56, 255), 'G': (160, 104, 40, 255)}
STEPS = 5


def portcullis(w, h, colors, spike, step=11):
    """Iron bars with spikes at the bottom, as large as the opening they close."""
    img = Image.new('RGBA', (w, h))
    d = ImageDraw.Draw(img)
    n = max(2, round(w / step))
    xs = [round((i + 0.5) * w / n) for i in range(n)]
    tip = h - spike
    for x in xs:
        d.polygon([(x - 4, tip), (x + 3, tip), (x, h - 1), (x - 1, h - 1)], fill=OUTLINE)
        d.rectangle((x - 3, 0, x + 2, tip), fill=OUTLINE)
        d.rectangle((x - 2, 0, x - 2, tip), fill=colors['light'])
        d.rectangle((x - 1, 0, x, tip), fill=colors['mid'])
        d.rectangle((x + 1, 0, x + 1, tip), fill=colors['dark'])
        d.line([(x - 2, tip), (x - 1, h - 3)], fill=colors['stud'])
        d.line([(x, tip), (x, h - 4)], fill=colors['mid'])
    for y in range(tip - 3, -8, -13 if spike > 6 else -10):
        d.rectangle((0, y - 3, w, y + 3), fill=OUTLINE)
        d.rectangle((0, y - 2, w, y - 2), fill=colors['light'])
        d.rectangle((0, y - 1, w, y + 1), fill=colors['mid'])
        d.rectangle((0, y + 2, w, y + 2), fill=colors['dark'])
        for i, x in enumerate(xs):
            d.rectangle((x - 1, y - 1, x, y), fill=colors['stud'])
            d.point((x + 1, y + 1), fill=OUTLINE)
            if (i * 5 + y) % 3 == 0:  # rust runs down from some of the studs
                d.line([(x + 3, y + 1), (x + 3, y + 2)], fill=colors['rust'])
                d.line([(x - 1, y + 5), (x - 1, y + 8)], fill=colors['rust'])
    return img


def lock():
    img = Image.new('RGBA', (11, len(LOCK)))
    for y, row in enumerate(LOCK):
        for x, ch in enumerate(row):
            if ch != '.':
                img.putpixel((x, y), GOLD[ch])
    return img


def gate(arch, colors, spike):
    """Frames of bars sliding down inside an arch, from raised (only the spikes show) to closed."""
    inner = opening(arch, False)
    x0, x1 = min(x for x, _ in inner), max(x for x, _ in inner) + 1
    y0, y1 = min(y for _, y in inner), max(y for _, y in inner) + 1
    bars = portcullis(x1 - x0, y1 - y0, colors, spike)
    frames = []
    for i in range(STEPS):
        up = round((y1 - y0 - spike - 1) * (1 - i / (STEPS - 1)))
        frame, shape = Image.new('RGBA', arch.size), Image.new('L', arch.size)
        frame.paste(bars, (x0, y0 - up))
        for p in inner:
            shape.putpixel(p, 255)
        frame.putalpha(Image.composite(frame.getchannel('A'), Image.new('L', arch.size), shape))
        # A shadow of the arch on the bars
        dark = Image.new('RGBA', arch.size, (6, 4, 10, 0))
        for x, y in inner:
            if frame.getpixel((x, y))[3]:
                dark.putpixel((x, y), (6, 4, 10, max(0, 110 - (y - y0) * 9)))
        frame.alpha_composite(dark)
        frames.append(frame)
    return frames


def side_arch(paint):
    """The other walls are seen from above, so they get only the curved top of an arch, as thick as the wall and rather square.

    paint(q, turn, dx): colour of a pixel of the band; q goes from 0 at the inner edge to 1 at the outer one, turn is the angle.
    """
    img = Image.new('RGBA', (SIDE_W + 2, SIDE_H))
    cx, rx, ry = (img.width - 1) / 2, SIDE_W / 2, SIDE_H - 1
    size = lambda dx, dy, a, b: (abs(dx / a) ** 3 + (dy / b) ** 3) ** (1 / 3)
    for y in range(img.height):
        for x in range(img.width):
            dx, dy = x - cx, img.height - 1 - y
            far, near = size(dx, dy, rx, ry), size(dx, dy, rx - 15, ry - 12)
            if near < 1:
                img.putpixel((x, y), OUTLINE)
            elif far <= 1:
                q = (near - 1) / (near - 1 + (1 - far) * 1.5 + 1e-6)
                img.putpixel((x, y), OUTLINE if far > 0.97 else (*paint(q, math.atan2(dy * 1.4, dx), dx), 255))
    return img


def stone_paint():
    """Wedge stones in the colours of the arch from the sheet, lit from the upper left."""
    rng, count = random.Random(5), 11
    tones = [rng.uniform(0.9, 1.08) for _ in range(count)]

    def paint(q, turn, dx):
        at = turn / math.pi * count
        i, part = min(count - 1, int(at)), at % 1
        if part < 0.09 or q < 0.1:
            return 44, 36, 52
        base = (150, 137, 152) if q > 0.84 or part > 0.86 else (92, 80, 98) if q < 0.3 or part < 0.2 else (122, 109, 126)
        k = tones[i] * (1.12 if i == count // 2 else 1) * (0.86 if rng.random() < 0.05 else 1) * (0.93 if dx > 0 else 1)
        return tuple(min(255, round(v * k)) for v in base)
    return paint


def boss_paint(q, turn, dx):
    """Black stone with golden runes between two golden bands."""
    if 0.18 < q < 0.26 or 0.7 < q < 0.78:
        return OUTLINE[:3]
    if q >= 0.78:
        return (255, 222, 128) if dx < 0 else (214, 158, 60)
    if q <= 0.18:
        return (214, 158, 60) if dx < 0 else (140, 90, 36)
    if 0.36 < q < 0.6 and math.sin(turn * 21) > 0.35 and math.sin(turn * 47) > -0.3:
        return 214, 158, 60
    return (52, 48, 64) if q > 0.5 else (30, 26, 40)


def skull(source, width):
    """The bone part of the boss arch with its eye sockets."""
    part = source.crop((round(source.width * 0.3), 0, round(source.width * 0.7), round(source.height * 0.32)))
    bone = Image.new('L', part.size)
    px, out = part.load(), bone.load()
    for y in range(part.height):
        for x in range(part.width):
            r, g, b, a = px[x, y]
            if a and r > 95 and (r - b) / max(1, r) < 0.5:
                out[x, y] = 255
    bone = bone.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.MinFilter(25))
    part.putalpha(ImageChops.multiply(bone, part.getchannel('A')))
    part = part.crop(part.getbbox())
    return outlined(shrink(part, width / part.width))


# How a picture of the north side is turned for the other walls; mirrored so that light always falls from above.
TURNS = {
    's': lambda img: img.transpose(Image.FLIP_TOP_BOTTOM),
    'w': lambda img: img.transpose(Image.ROTATE_90).transpose(Image.FLIP_TOP_BOTTOM),
    'e': lambda img: img.transpose(Image.ROTATE_270),
}
SIDE_W, SIDE_H = 94, 36


def row(frames):
    out = Image.new('RGBA', (sum(f.width for f in frames), frames[0].height))
    for i, f in enumerate(frames):
        out.paste(f, (i * f.width, 0))
    return out


def with_lock(frames, dx=0, dy=0):
    """A padlock on closed bars, always upright."""
    out, img = [], lock()
    for i, f in enumerate(frames):
        f = f.copy()
        if i == len(frames) - 1:
            f.alpha_composite(img, ((f.width - img.width) // 2 + dx, (f.height - img.height) // 2 + dy))
        out.append(f)
    return out


def doors(img):
    """Arches for the four walls and bars that slide inside them; the boss door has its own."""
    stone, black = ({}, {})
    for name, w, out in (('arch', 48, stone), ('arch-boss', 54, black)):
        short = shortened(img[name], 0.52, 0.86)
        framed = outlined(shrink(short, w * DENSITY / short.width))
        out['n'] = framed.crop((0, 0, framed.width, framed.height - 2))
    side = {'': side_arch(stone_paint()), '-boss': side_arch(boss_paint)}
    head = skull(img['arch-boss'], 27)
    for kind, north, colors in (('', stone['n'], IRON), ('-boss', black['n'], BLOOD)):
        bars = gate(north, colors, 8)
        save(row(with_lock(bars, 0, 8) if kind else bars), 'dungeon', f'gate{kind}-n')
        opening(north)
        # The line drawn between the feet of the arch would cut the floor of the passage off from the room
        for y in range(north.height - 3, north.height):
            for x in range(north.width // 4, north.width * 3 // 4):
                north.putpixel((x, y), (0, 0, 0, 0))
        save(north, 'dungeon', f'arch{kind}-n')
        bars = gate(side[kind], colors, 5)
        opening(side[kind])
        for d, turn in TURNS.items():
            frame = turn(side[kind])
            shift = {'s': (0, -6), 'w': (6, 0), 'e': (-6, 0)}[d]
            sliding = [turn(f) for f in bars]
            if kind:
                at = {'s': ((frame.width - head.width) // 2, frame.height - head.height), 'w': (0, (frame.height - head.height) // 2), 'e': (frame.width - head.width, (frame.height - head.height) // 2)}[d]
                frame.alpha_composite(head, at)
                for f in sliding:  # the bars go behind the skull
                    f.paste((0, 0, 0, 0), at, head)
                sliding = with_lock(sliding, *shift)
            save(row(sliding), 'dungeon', f'gate{kind}-{d}')
            save(frame, 'dungeon', f'arch{kind}-{d}')


def shortened(img, top, bottom):
    """An arch without the middle of its columns, because the wall is low."""
    a, b = round(img.height * top), round(img.height * bottom)
    out = Image.new('RGBA', (img.width, img.height - (b - a)))
    out.paste(img.crop((0, 0, img.width, a)), (0, 0))
    out.paste(img.crop((0, b, img.width, img.height)), (0, a))
    return out


def torch(img, height):
    """Three frames of a flame: as drawn, mirrored and stretched."""
    small = shrink(img, height * DENSITY / img.height)
    line = round(small.height * 0.43)
    fire, rest = small.crop((0, 0, small.width, line)), small.crop((0, line, small.width, small.height))
    low = fire.resize((fire.width, line - 3), Image.NEAREST)
    frames = []
    for flame, y in ((fire, 0), (ImageOps.mirror(fire), 0), (low, 3)):
        frame = Image.new('RGBA', small.size)
        frame.paste(rest, (0, line))
        frame.paste(flame, (0, y), flame)
        frames.append(outlined(frame))
    out = Image.new('RGBA', (frames[0].width * 3, frames[0].height))
    for i, f in enumerate(frames):
        out.paste(f, (i * f.width, 0))
    return out, small.height


def main():
    sheet = Image.open(GFX / 'sources/dungeon.png').convert('RGB')
    img = {name: cut(sheet, i, COLS, ROWS, name in KEEP_VIOLET) for i, name in enumerate(SHEET)}
    for name in BRIGHTNESS:
        save(texture(img[name], name), 'dungeon', name)
    for name, (folder, (side, size)) in SIMPLE.items():
        scale = size * DENSITY / (img[name].width if side == 'w' else img[name].height)
        save(outlined(shrink(img[name], scale)), folder, name)
    doors(img)
    lit, _ = torch(img['torch'], 21)
    save(lit, 'dungeon', 'torch')
    save(outlined(shrink(img['torch-out'], 21 * DENSITY / img['torch'].height)), 'dungeon', 'torch-out')


if __name__ == '__main__':
    main()
