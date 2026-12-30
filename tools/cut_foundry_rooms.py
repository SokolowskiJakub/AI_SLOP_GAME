"""Cuts the rooms of the Foundry: floor, wall, molten metal in its three states, vents and steam, the banner and the sign of the Bellfounder.

Usage: python tools/cut_foundry_rooms.py
Input: assets/gfx/sources/foundry-1.png   Output: assets/gfx/dungeon/*.png and assets/gfx/effects/steam.png
Needs Pillow and numpy (pip install pillow numpy).
"""
import numpy as np
from PIL import Image, ImageOps, ImageStat

from cut_characters import solid_parts, strip
from cut_foes import cleared
from sheet import DENSITY, GFX, outlined, shrink

COLS, ROWS = 4, 4
# Squares of the first sheet: side in world pixels, average brightness and number of colours. The wall has eight rows of bricks, 6 pixels each.
SQUARES = {
    0: ('floor-4', 48, 58, 24), 1: ('wall-4', 48, 66, 24), 2: ('metal', 48, None, 20), 3: ('metal-crust', 48, None, 20), 4: ('metal-set', 48, 44, 16), 5: ('channel', 48, 46, 16),
}
VENT, STEAM = 26, 54


def cells(name, cols=COLS, rows=ROWS):
    sheet = cleared(Image.open(GFX / f'sources/{name}.png'))
    w, h = sheet.width / cols, sheet.height / rows
    return [sheet.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h))) for r in range(rows) for c in range(cols)]


def square(img, side, brightness, colors):
    """A piece of a surface: without its edge, a little paler than on the sheet, and as dark as the floor needs."""
    x0, y0, x1, y1 = img.getbbox()
    small = img.crop((x0 + 3, y0 + 3, x1 - 3, y1 - 3)).convert('RGB').resize((side * DENSITY,) * 2, Image.BOX)
    if brightness:
        gray = ImageOps.grayscale(small)
        small = Image.blend(small, Image.merge('RGB', (gray,) * 3), 0.2)
        small = small.point(lambda v, k=brightness / ImageStat.Stat(gray).mean[0]: min(255, int(v * k)))
    return small.quantize(colors, dither=Image.NONE).convert('RGB')


def seamless(img, band=10):
    """Blends a band along two edges with the opposite ones, so that the pattern goes on without a seam when it flows."""
    a = np.asarray(img).astype(float)
    for axis in (0, 1):
        a = np.moveaxis(a, axis, 0)
        n = a.shape[0]
        for i in range(band):
            q = 0.5 + 0.5 * i / band
            near, far = a[i].copy(), a[n - 1 - i].copy()
            a[i], a[n - 1 - i] = near * q + far * (1 - q), far * q + near * (1 - q)
        a = np.moveaxis(a, 0, axis)
    return Image.fromarray(a.round().astype('uint8')).quantize(20, dither=Image.NONE).convert('RGB')


def row_of(images, name, folder):
    """Frames of the same size side by side, standing on the same ground."""
    frames = [(img, img.width / 2) for img in images]
    out = strip(frames, max(img.width for img in images) / 2)
    out.save(GFX / f'{folder}/{name}.png', optimize=True)
    print(name, out.size)


def main():
    sheet = cells('foundry-1')
    for i, (name, side, brightness, colors) in SQUARES.items():
        img = square(sheet[i], side, brightness, colors)
        if name in ('metal', 'metal-crust', 'metal-set'):
            img = seamless(img)
        if name == 'channel':  # only its bottom: the edges are painted by the game
            img = square(sheet[i].crop((sheet[i].getbbox()[0] + 40, 0, sheet[i].getbbox()[2] - 40, sheet[i].height)), side, brightness, colors)
        img.save(GFX / f'dungeon/{name}.png', optimize=True)
        print(name, img.size)
    for i, name, side, size in ((6, 'banner-founder', 'h', 19), (7, 'emblem-founder', 'w', 64)):
        img = solid_parts(sheet[i], 0.05)
        outlined(shrink(img, size * DENSITY / (img.width if side == 'w' else img.height), 32)).save(GFX / f'dungeon/{name}.png', optimize=True)
    vents = [solid_parts(img, 0.05) for img in sheet[8:12]]
    row_of([outlined(shrink(img, VENT * DENSITY / img.width, 28)) for img in vents], 'vent', 'dungeon')
    tall = max(img.getbbox()[3] - img.getbbox()[1] for img in sheet[12:16])
    ground = max(img.getbbox()[3] for img in sheet[12:16])
    steam = [img.crop((img.getbbox()[0], img.getbbox()[1], img.getbbox()[2], ground)) for img in sheet[12:16]]
    row_of([shrink(img, STEAM * DENSITY / tall, 12) for img in steam], 'steam', 'effects')


if __name__ == '__main__':
    main()
