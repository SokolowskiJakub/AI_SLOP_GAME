"""Cuts the dungeon out of a Gemini sheet (6x5 grid on pink): floors, walls, gates, arches, banners, rocks and a few items.

Usage: python tools/cut_dungeon.py
Input: assets/gfx/sources/dungeon.png   Output: assets/gfx/dungeon/*.png, and a few files in props/ and items/
Needs Pillow (pip install pillow).
"""
from PIL import Image, ImageOps, ImageStat

from sheet import DENSITY, GFX, cut, outlined, shrink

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
    'arrow': ('items', ('w', 17)), 'orb': ('dungeon', ('h', 10)), 'puddle': ('dungeon', ('w', 44)), 'stairs': ('dungeon', ('w', 42)),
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


def bars(img, box, w, h, turned=False):
    """Bars for one side of a room: a part of the gate at the given size, turned for the side walls."""
    part = img.crop([round(v * s) for v, s in zip(box, (img.width, img.height) * 2)])
    if turned:
        part = part.transpose(Image.ROTATE_90)
    # Pink showing through the gaps is the dark of the passage
    px = part.load()
    for y in range(part.height):
        for x in range(part.width):
            r, g, b, a = px[x, y]
            if a and min(r, b) - g > 20:
                px[x, y] = (0, 0, 0, 0)
    small = part.convert('RGBa').resize((w * DENSITY, h * DENSITY), Image.BOX).convert('RGBA')
    small.putalpha(small.getchannel('A').point(lambda a: 255 if a > 110 else 0))
    return small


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
    for name, w in (('arch', 48), ('arch-boss', 54)):
        short = shortened(img[name], 0.52, 0.86)
        save(outlined(shrink(short, w * DENSITY / short.width)), 'dungeon', name)
    for name, key, inner in (('portcullis', '', (0.14, 0.13, 0.86, 0.97)), ('boss-gate', 'boss-', (0.13, 0.05, 0.87, 0.97))):
        x0, y0, x1, y1 = inner
        save(bars(img[name], inner, 28, 26), 'dungeon', f'gate-{key}n')
        save(bars(img[name], (x0, 0.5, x1, y1), 32, 14), 'dungeon', f'gate-{key}s')
        for side in 'ew':
            save(bars(img[name], (x0, 0.3, x1, 0.62), 11, 32, True), 'dungeon', f'gate-{key}{side}')
    lit, _ = torch(img['torch'], 21)
    save(lit, 'dungeon', 'torch')
    save(outlined(shrink(img['torch-out'], 21 * DENSITY / img['torch'].height)), 'dungeon', 'torch-out')


if __name__ == '__main__':
    main()
