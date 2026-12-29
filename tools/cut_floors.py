"""Cuts the things of floors 2 and 3 out of a Gemini sheet (5x4 grid on pink): nests, crystals, puddles and damage of the walls.

Usage: python tools/cut_floors.py
Input: assets/gfx/sources/floors.png   Output: assets/gfx/props/*.png and assets/gfx/dungeon/*.png
Needs Pillow (pip install pillow).
"""
import colorsys

from PIL import Image

from sheet import DENSITY, GFX, cut, outlined, shrink

COLS, ROWS = 5, 4
# Same order as on the sheet: name, folder and size in world pixels, ('w', width) or ('h', height).
# Water is painted by the game (src/art/decay.ts), so its puddle is only a reference for colours.
SHEET = [
    ('hive', 'props', ('w', 38)), ('stalk', 'props', ('h', 34)), ('cocoon', 'props', ('h', 26)), ('eggs', 'props', ('w', 21)), ('web', 'props', ('w', 26)),
    ('roots', 'props', ('w', 28)), ('mushrooms', 'props', ('w', 17)), ('slime', 'dungeon', ('w', 44)), ('vines', 'dungeon', ('w', 34)), ('cobweb', 'dungeon', ('w', 26)),
    ('wreck', 'props', ('w', 40)), ('crystal', 'props', ('h', 28)), ('weeds', 'props', ('h', 20)), ('debris', 'props', ('w', 18)), ('chains', 'props', ('w', 20)),
    ('shards', 'props', ('w', 17)), ('water', None, None), ('breach', 'dungeon', ('w', 23)), ('algae', 'dungeon', ('w', 30)), ('drowned', 'props', ('w', 28)),
]
# Pink from the background shines through their shadows, so any trace of it goes away. Not for violet things.
VIOLET = {'crystal', 'shards'}
GREY = {'web', 'cobweb'}
# Red bricks take the colour of the walls of floor 3: hue, saturation multiplier, brightness multiplier.
BRICKS = {'debris': (0.66, 0.45, 0.95), 'breach': (0.6, 0.62, 0.86)}
# Thin or flat things look better without an outline.
PLAIN = {'web', 'cobweb', 'slime', 'algae', 'vines'}


def per_pixel(img, change):
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            if px[x, y][3]:
                px[x, y] = change(*px[x, y][:3])
    return img


def clean(name, img):
    if name in GREY:
        def change(r, g, b):
            # The lines are half transparent: their green channel says how much of the web is there
            return (0, 0, 0, 0) if min(r, b) - g > 45 else (g, g, min(255, round(g * 1.04)), 255)
    elif name in VIOLET:
        def change(r, g, b):
            return (0, 0, 0, 0) if min(r, b) - g > 42 else (r, g, b, 255)
    else:
        def change(r, g, b):
            # Thin brown twigs caught some of the pink too
            return (0, 0, 0, 0) if min(r, b) - g > 14 else (min(r, round(g * 1.3)) if name == 'vines' else r, g, b, 255)
    return per_pixel(img, change)


def streaks(img):
    """Only the algae; the wall behind them is painted by the game."""
    return per_pixel(img, lambda r, g, b: (r, g, b, 255) if g > r * 1.02 else (0, 0, 0, 0))


def repainted(img, hue, saturation, light):
    def change(r, g, b):
        _, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        return (*(round(c * 255) for c in colorsys.hsv_to_rgb(hue, s * saturation, min(1, v * light))), 255)
    return per_pixel(img, change)


def in_bricks_of(floor, img):
    """The hole again, but in a wall of another floor: every colour shifted by the difference between the bricks."""
    def mean(number):
        wall = Image.open(GFX / f'dungeon/wall-{number}.png').convert('RGB')
        bright = [p for x in range(wall.width) for y in range(wall.height) if sum(p := wall.getpixel((x, y))) > 90]
        return [sum(p[i] for p in bright) / len(bright) for i in range(3)]
    shift = [new / old for new, old in zip(mean(floor), mean(3))]
    return per_pixel(img.copy(), lambda *p: (*(min(255, round(v * k)) for v, k in zip(p, shift)), 255))


def main():
    sheet = Image.open(GFX / 'sources/floors.png').convert('RGB')
    for i, (name, folder, fit) in enumerate(SHEET):
        if not folder:
            continue
        side, size = fit
        img = clean(name, cut(sheet, i, COLS, ROWS))
        if name == 'algae':
            img = streaks(img)
        if name == 'breach':  # the wall in the game is low, so the hole loses its top and bottom rows
            img = img.crop((0, round(img.height * 0.1), img.width, round(img.height * 0.93)))
        if name in BRICKS:
            img = repainted(img, *BRICKS[name])
        img = img.crop(img.getbbox())
        small = shrink(img, size * DENSITY / (img.width if side == 'w' else img.height))
        out = small if name in PLAIN else outlined(small)
        out.save(GFX / folder / f'{name}.png')
        print(f'{folder}/{name}: {out.width}x{out.height}')
        if name == 'breach':
            for floor in (1, 2):
                in_bricks_of(floor, out).save(GFX / folder / f'breach-{floor}.png')


if __name__ == '__main__':
    main()
