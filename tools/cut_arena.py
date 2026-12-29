"""Cuts the arena out of a Gemini sheet (5x4 grid on pink): the bell, the cage with the prize, and what stands around.

Usage: python tools/cut_arena.py
Input: assets/gfx/sources/arena.png   Output: assets/gfx/props/*.png, assets/gfx/dungeon/emblem-arena.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import DENSITY, GFX, cut, outlined, shrink

COLS, ROWS = 5, 4
# Things by their cells: folder, name and width in world pixels.
THINGS = {
    9: ('props', 'splitshield', 26), 15: ('props', 'warbanner', 24), 16: ('props', 'stakes', 46), 17: ('props', 'helmpole', 12),
    18: ('dungeon', 'emblem-arena', 84), 19: ('props', 'armsheap', 42),
}
# The bell hanging still and swung to both sides, and the cage before and after the fight: cells and the width of the first one.
BELL, BELL_WIDE = (10, 11, 12), 42
CAGE, CAGE_WIDE = (13, 14), 36
# Where the bars end, as a part of the height of the whole cage.
BARS_END = 0.78


def small(img, k, colors=32):
    return outlined(shrink(img, k, colors))


def dried(img):
    """Blood that has mixed with the pink of the background becomes brown again."""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a and min(r, b) - g > 12:
                px[x, y] = (round(r * 0.62), g, round(g * 0.8), a)
    return img


def swept(img):
    """Without the sand it lies on: the room has sand of its own. The rust of a small dent stays, because it is darker."""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, _, b, a = px[x, y]
            if a and r - b > 42:
                px[x, y] = (0, 0, 0, 0)
    return img.crop(img.getbbox())


def bars(cage):
    """Only the bars of the cage with a thin shade on one side, to be drawn over the prize. The stone under them is left out."""
    src, out = cage.load(), Image.new('RGBA', cage.size)
    px = out.load()
    iron = lambda x, y: x >= 0 and src[x, y][3] and sum(src[x, y][:3]) > 165
    for y in range(round(cage.height * BARS_END)):
        for x in range(cage.width):
            if iron(x, y) or iron(x - 1, y):
                px[x, y] = src[x, y]
    return out


def save(img, path):
    img.save(GFX / f'{path}.png', optimize=True)
    print(path, img.size)


def main():
    sheet = Image.open(GFX / 'sources/arena.png').convert('RGB')
    for i, (folder, name, wide) in THINGS.items():
        img = dried(cut(sheet, i, COLS, ROWS, limit=40))
        img = swept(img) if name == 'splitshield' else img
        save(small(img, wide * DENSITY / img.width), f'{folder}/{name}')

    # The frame stands still, so the pictures are the same size and only the bell moves
    bells = [cut(sheet, i, COLS, ROWS, limit=40) for i in BELL]
    k = BELL_WIDE * DENSITY / bells[0].width
    size = bells[0].size
    bells = [small(b.resize(size, Image.NEAREST) if abs(b.width - size[0]) < 9 else b, k, 40) for b in bells]
    strip = Image.new('RGBA', (bells[0].width * len(bells), bells[0].height))
    for i, b in enumerate(bells):
        strip.paste(b, (i * bells[0].width, 0))
    save(strip, 'props/warbell')

    shut, bare = (cut(sheet, i, COLS, ROWS, limit=40) for i in CAGE)
    k = CAGE_WIDE * DENSITY / shut.width
    cage = small(shut, k)
    save(cage, 'props/prizecage')
    save(bars(cage), 'props/prizecage-bars')
    save(small(bare, k), 'props/prizecage-open')


if __name__ == '__main__':
    main()
