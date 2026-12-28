"""Cuts the armory sheet (6x5 grid on pink): artifacts, furniture of the armory and its banner.

Usage: python tools/cut_armory.py
Input: assets/gfx/sources/armory.png   Output: assets/gfx/items/*.png, assets/gfx/props/*.png, assets/gfx/dungeon/banner-armory.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import DENSITY, GFX, OUTLINE, cut, outlined, shrink

COLS, ROWS = 6, 5
# Same order as on the sheet: folder, name and size in world pixels ('w' for the width, 'h' for the height, 'm' for the longer side).
SHEET = [
    ('items', 'whetstone', 'm', 15), ('items', 'gauntlet', 'm', 15), ('items', 'hourglass', 'm', 16), ('items', 'mirror', 'm', 15),
    ('items', 'chainmail', 'm', 15), ('items', 'magnet', 'm', 15),
    ('items', 'belt', 'm', 16), ('items', 'keyring', 'm', 16), ('items', 'contract', 'm', 15), ('items', 'glass', 'm', 16),
    ('items', 'crown', 'm', 15), ('items', 'soulJar', 'm', 16),
    ('items', 'candle', 'm', 16), ('items', 'imp', 'm', 16), ('items', 'ironBoots', 'm', 15), ('items', 'dice', 'm', 15),
    ('items', 'hood', 'm', 15), ('items', 'icicle', 'm', 16),
    ('items', 'echo', 'm', 15), ('items', 'chalice', 'm', 16),
    None, None,  # crossed weapons and an open book; the map uses smaller glyphs drawn by hand
    None, ('props', 'swords', 'h', 27),  # the pedestal stands with its corner forward; cut_shop.py builds one seen from the front
    ('props', 'rack', 'w', 33), ('props', 'armorstand', 'h', 32), ('props', 'anvil', 'w', 23), None,  # the grindstone is drawn at an angle, unlike other furniture
    ('props', 'forge', 'w', 46), ('dungeon', 'banner-armory', 'h', 29),
]
# Dark drawings would blend with the background: brightness factor and amount added to each channel.
LIFT = {'hood': (1.7, (20, 18, 30)), 'candle': (1.25, (8, 10, 14)), 'magnet': (1.3, (8, 8, 14)), 'gauntlet': (1.25, (6, 8, 14)), 'ironBoots': (1.15, (4, 6, 12))}


def clean(img, name):
    """Glass on the sheet lets the pink background through, so what is left of it becomes pale glass."""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            pink = min(r, b) - g
            if a and pink > 12:
                px[x, y] = (g + pink // 4, g + pink // 3, min(255, g + pink // 2), a) if name in ('hourglass', 'soulJar') else (0, 0, 0, 0) if pink > 45 else px[x, y]
    return img


def lifted(img, gain, add):
    a = img.getchannel('A')
    rgb = Image.merge('RGB', [ch.point(lambda v, d=d: min(255, int(v * gain + d))) for ch, d in zip(img.convert('RGB').split(), add)])
    rgb.putalpha(a)
    return rgb


def main():
    sheet = Image.open(GFX / 'sources/armory.png').convert('RGB')
    for i, spec in enumerate(SHEET):
        if not spec:
            continue
        folder, name, side, size = spec
        img = clean(cut(sheet, i, COLS, ROWS, keep_violet=name in ('hourglass', 'soulJar')), name)
        img = img.crop(img.getbbox())
        now = {'w': img.width, 'h': img.height, 'm': max(img.size)}[side]
        small = shrink(img, size * DENSITY / now, 40)
        if name in LIFT:
            small = lifted(small, *LIFT[name])
        outlined(small, OUTLINE).save(GFX / folder / f'{name}.png', optimize=True)


main()
