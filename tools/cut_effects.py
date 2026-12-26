"""Cuts animated effects out of a Gemini sheet (6x4 grid on pink) into strips of equal frames: bile, webs and crystals.

Usage: python tools/cut_effects.py
Input: assets/gfx/sources/effects.png   Output: assets/gfx/effects/*.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 6, 4
OUT = GFX / 'effects'
# Strip: cells of the sheet, width of the widest frame in world pixels, and what stays in place: the middle or the bottom edge.
STRIPS = {
    'bile-spray': ((0, 1), 24, 'left'),
    'bile-glob': ((2, 3, 4, 5), 19, 'middle'),
    'bile-splash': ((6, 7, 8, 9), 48, 'bottom'),
    'bile-puddle': ((10, 11), 42, 'bottom'),
    'web-ball': ((12, 13, 14), 15, 'middle'),
    'web-net': ((15, 16, 17), 40, 'middle'),
    'crystal-star': ((18, 19, 20), 26, 'middle'),
    'crystal-burst': ((21, 22, 23), 34, 'middle'),
}
VIOLET = ('crystal-star', 'crystal-burst')


def clean(img, name):
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            pink = min(r, b) - g
            if name.startswith('bile'):
                if pink > 10:  # a bubble the background shines through, or a leftover of the background
                    px[x, y] = (204, 210, 110, 255) if name == 'bile-puddle' and g > 90 else (0, 0, 0, 0)
                elif name == 'bile-spray' and x < img.width * 0.2 and r + g + b < 260:  # the game has its own mouth
                    px[x, y] = (0, 0, 0, 0)
            elif name.startswith('web') and pink > 0:
                px[x, y] = (0, 0, 0, 0) if pink > 45 else (g, g, g, 255)
    return img.crop(img.getbbox())


def filled(img):
    """Closes the holes left inside a bubble that the background shone through."""
    px, todo, outside = img.load(), [(x, y) for x in range(img.width) for y in (0, img.height - 1)], set()
    while todo:
        x, y = todo.pop()
        if (x, y) in outside or not (0 <= x < img.width and 0 <= y < img.height) or px[x, y][3]:
            continue
        outside.add((x, y))
        todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    for y in range(img.height):
        for x in range(img.width):
            if not px[x, y][3] and (x, y) not in outside:
                px[x, y] = (204, 210, 110, 255)
    return img


def main():
    sheet = Image.open(GFX / 'sources/effects.png').convert('RGB')
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (cells, width, hold) in STRIPS.items():
        imgs = [clean(cut(sheet, i, COLS, ROWS), name) for i in cells]
        if name == 'web-ball':  # the sheet has a growing ball, in flight it only spins
            size = max(i.height for i in imgs)
            imgs = [i.resize((round(i.width * size / i.height), size)) for i in imgs]
        scale = width * DENSITY / max(i.width for i in imgs)
        frames = [outlined(shrink(i, scale), OUTLINE) if name in ('bile-glob', 'web-ball') else shrink(i, scale) for i in imgs]
        if name == 'bile-puddle':
            frames = [filled(f) for f in frames]
        w, h = max(f.width for f in frames) + 2, max(f.height for f in frames) + 2
        out = Image.new('RGBA', (w * len(frames), h))
        for n, f in enumerate(frames):
            x = 0 if hold == 'left' else w - f.width if name == 'bile-glob' else (w - f.width) // 2
            out.paste(f, (n * w + x, h - f.height if hold == 'bottom' else (h - f.height) // 2))
        out.save(OUT / f'{name}.png')
        print(f'{name}: {len(frames)} x {w}x{h}')


if __name__ == '__main__':
    main()
