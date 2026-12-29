"""Cuts the ten upgrades that belong to one weapon each: their icons, effects, rings, stars and the ray of the staff.

Usage: python tools/cut_own.py
Input: assets/gfx/sources/{own-1,own-2,own-ray}.png   Output: assets/gfx/items/*.png and assets/gfx/effects/*.png
How the changed weapons look in the hands of the hero: tools/cut_gear.py.
Needs Pillow and numpy (pip install pillow numpy).
"""
import numpy as np
from PIL import Image

from sheet import DENSITY, GFX, cut, outlined, quantized, shrink

COLS, ROWS = 6, 4
# Where the rows of the first sheet begin and end: the drawings do not keep to an even grid.
LINES = (0, 465, 897, 1190, 1512)
# Same order as on the first sheet and in src/data/transformations.ts.
ICONS = ['riposte', 'thrownAxe', 'pistol', 'vault', 'quiver', 'cannon', 'yinYang', 'ray', 'inks', 'constellation']
# Longer side of an icon in world pixels, like in cut_transformations.py.
ICON = 17
# Glass that let the pink behind it shine through.
GLASS = {'inks'}
# Warm light and dust whose edges took a little of the pink.
WARM = {'riposte', 'yinYang', 'constellation', 'pistol-flash', 'kick-burst', 'vault-landing', 'warded'}
# Effects of the first sheet: cell, longer side in world pixels, outline. Light has none.
EFFECTS = {
    'pistol-ball': (10, 9, True), 'pistol-flash': (11, 22, False), 'poison-mark': (12, 12, True), 'kick-leg': (13, 17, True), 'kick-burst': (14, 20, False),
    'floor-crack': (15, 22, False), 'vault-landing': (16, 60, False), 'called-arrow': (17, 18, False), 'stuck-arrow': (18, 15, False), 'cannon-ball': (19, 11, True),
    'warded': (20, 28, False), 'ray-end': (21, 20, False), 'frost-patch': (22, 60, False), 'whirl-pool': (23, 60, False),
}
# Things of the second sheet that lie on the floor or fly: cell and longer side.
RUNES = {'rune-fire': (21, 23), 'rune-ice': (22, 23), 'rune-pull': (23, 23)}
LOOKS = ['', '-vampirism', '-hungry-magic', '-rampage', '-chain-lightning']
RINGS, RING = {'chakram-white': 0, 'chakram-black': 5}, 14
STARS, STAR = 12, 8.5
# The rows of the sheet with the ray show the same piece of it, half a turn apart. The first one: its height, how much of the width repeats, and the thickness of the light in world pixels.
RAY_ROW, RAY_LIGHT, RAY_WIDE, RAY_FRAMES = (56, 330), 156, 10, 8


def cleared(img, limit=26):
    """Without the pink; what only has a tint of it turns grey-blue."""
    px = np.array(img.convert('RGBA')).astype(int)
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    tint = np.minimum(r, b) - g
    glass = (tint > limit) & (tint <= 130)
    px[glass, :3] = np.stack([g * 0.8 + 18, g * 0.9 + 26, g + 44], axis=2)[glass]
    px[tint > 130] = 0
    return Image.fromarray(np.clip(px, 0, 255).astype(np.uint8))


def warm(img):
    px = np.array(img)
    px[..., 2] = np.where(px[..., 0] > px[..., 1], np.minimum(px[..., 2], px[..., 1]), px[..., 2])
    return Image.fromarray(px)


def drawn(sheet, i, glass=False):
    """A drawing from the first sheet."""
    w, r = sheet.width / COLS, i // COLS
    cell = sheet.crop((round(i % COLS * w), LINES[r], round((i % COLS + 1) * w), LINES[r + 1]))
    img = cleared(cell) if glass else cut(cell, 0, 1, 1, limit=26)
    return img.crop(img.getbbox())


def save(img, path):
    img.save(GFX / f'{path}.png', optimize=True)
    print(path, img.size)


def square(img, side):
    """The ring or star alone in the middle of a square: wings stick out on both sides, so the size comes from the height."""
    box = img.getbbox()
    k = (side * DENSITY - 2) / (box[3] - box[1])
    part = img.crop(box)
    small = quantized(part.convert('RGBa').resize((round(part.width * k), round(part.height * k)), Image.BOX).convert('RGBA'), 28)
    return outlined(small)


def ray(sheet):
    """One piece of the ray in several frames, each a bit further along, so that the light seems to flow. Pieces fit together at their ends."""
    period, k = sheet.width // 2, RAY_WIDE * DENSITY / RAY_LIGHT
    row = cleared(sheet.crop((0, RAY_ROW[0], sheet.width, RAY_ROW[1])), 60)
    w = round(period * k)
    out = Image.new('RGBA', (w * RAY_FRAMES, round(row.height * k)))
    for n in range(RAY_FRAMES):
        x = period - 1 - round(n * period / RAY_FRAMES)
        piece = row.crop((x, 0, x + period, row.height))
        out.paste(piece.convert('RGBa').resize((w, out.height), Image.BOX).convert('RGBA'), (n * w, 0))
    out = quantized(out, 14)
    box = out.getbbox()
    return out.crop((0, box[1], out.width, box[3]))


def main():
    first, second = (Image.open(GFX / f'sources/{n}.png').convert('RGB') for n in ('own-1', 'own-2'))
    for i, name in enumerate(ICONS):
        img = drawn(first, i, name in GLASS)
        img = shrink(warm(img) if name in WARM else img, ICON * DENSITY / max(img.size), 40)
        save(outlined(img), f'items/{name}')
    for name, (i, size, line) in EFFECTS.items():
        img = drawn(first, i)
        small = shrink(warm(img) if name in WARM else img, size * DENSITY / max(img.size), 28)
        save(outlined(small) if line else small, f'effects/{name}')
    for name, (i, size) in RUNES.items():
        img = cut(second, i, COLS, ROWS, limit=26)
        save(shrink(img, size * DENSITY / max(img.size), 20), f'items/{name}')
    for name, start in RINGS.items():
        for k, look in enumerate(LOOKS):
            save(square(cut(second, start + k, COLS, ROWS, limit=60 if 'vampirism' in look else 26), RING), f'items/{name}{look}')
    for k, look in enumerate(LOOKS):
        save(square(cut(second, STARS + k, COLS, ROWS, limit=60 if 'vampirism' in look else 26), STAR), f'items/little-star{look}')
    save(ray(Image.open(GFX / 'sources/own-ray.png').convert('RGB')), 'effects/staff-ray')


if __name__ == '__main__':
    main()
