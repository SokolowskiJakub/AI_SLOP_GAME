"""Draws the illustration of the Foundry for the chronicle: the hall of the first floor, furnished with drawings from the game in the ink of the book.

Usage: python tools/draw_plate.py
Input: assets/gfx/menu/plate-1.webp and drawings from assets/gfx/{props,dungeon}   Output: assets/gfx/menu/plate-4.webp
Needs Pillow and numpy (pip install pillow numpy).
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from sheet import GFX

# The ink of the book from the darkest to the lightest, and the only other colour there: fire.
INK = [(38, 24, 17), (84, 58, 38), (140, 106, 70), (190, 156, 108), (232, 208, 160)]
FIRE = [(120, 52, 20), (196, 96, 30), (236, 158, 62), (252, 222, 142)]
# Drawing, middle and bottom edge in the picture, scale.
THINGS = [
    ('props/smelter', 235, 196, 2.2),
    ('props/crackedbell', 74, 236, 1.7), ('props/coalheap', 402, 238, 1.6),
    ('props/ingots', 338, 206, 1.0), ('props/chainhook', 170, 128, 1.2), ('props/chainhook', 300, 128, 1.2),
]

# The channel: where it begins, where it ends, and its middle.
TOP, BOTTOM, MIDDLE = 193, 273, 235


def ramp(colours, tone):
    """Colours for tones from 0 to 1."""
    at = np.linspace(0, 1, len(colours))
    return np.stack([np.interp(tone, at, [c[k] for c in colours]) for k in range(3)], -1)


def inked(img, scale):
    """A drawing in the ink of the book. Its glowing parts stay warm."""
    img = img.convert('RGBA')
    img = img.resize((round(img.width * scale), round(img.height * scale)), Image.NEAREST)
    px = np.asarray(img).astype(float)
    r, g, b, a = (px[..., k] for k in range(4))
    tone = (r * 0.35 + g * 0.5 + b * 0.15) / 255
    glow = (r > 185) & (r - b > 105)
    out = np.where(glow[..., None], ramp(FIRE, np.clip(tone * 1.15, 0, 1)), ramp(INK, np.clip(tone * 1.5 + 0.03, 0, 1)))
    return Image.fromarray(np.dstack([out, a]).astype('uint8'), 'RGBA')


def main():
    plate = Image.open(GFX / 'menu/plate-1.webp').convert('RGBA')
    edge = plate.getchannel('A')
    # Metal runs over the floor from the furnace towards the viewer
    river, texture, rng = np.zeros((plate.height, plate.width, 4)), np.asarray(Image.open(GFX / 'dungeon/metal.png').convert('RGB')).astype(float), np.random.default_rng(4)
    for y in range(TOP, BOTTOM):
        far = (y - TOP) / (BOTTOM - TOP)
        half, depth = 11 + far * 40, round(150 * far ** 0.6)
        # Towards the lower edge the drawing frays like the rest of the page
        for x in range(round(MIDDLE - half - 5), round(MIDDLE + half + 5)):
            if y > BOTTOM - 5 and rng.random() < (y - BOTTOM + 5) / 5:
                continue
            across = (x - MIDDLE) / half
            tone = texture[depth % texture.shape[0], round(abs(across + 1) * 30) % texture.shape[1]] @ (0.35, 0.5, 0.15) / 255
            river[y, x] = (*(ramp(FIRE, tone * 0.95) if abs(across) < 1 else INK[0]), 255)
    river = Image.fromarray(river.astype('uint8'), 'RGBA')
    shine = Image.new('RGBA', plate.size, (232, 150, 66, 0))
    shine.putalpha(river.getchannel('A').filter(ImageFilter.GaussianBlur(16)).point(lambda v: v * 0.5))
    plate.alpha_composite(shine)
    plate.alpha_composite(river)
    for name, x, bottom, scale in THINGS:
        img = Image.open(GFX / f'{name}.png')
        thing = inked(img, scale)
        plate.alpha_composite(thing, (round(x - thing.width / 2), round(bottom - thing.height)))
    # The torn frame of the page lies over everything
    page = Image.open(GFX / 'menu/plate-1.webp').convert('RGBA')
    mask = Image.new('L', plate.size, 255)
    ImageDraw.Draw(mask).rounded_rectangle([27, 26, 443, 276], 16, fill=0)
    plate.paste(page, (0, 0), mask)
    plate.putalpha(edge)
    plate.save(GFX / 'menu/plate-4.webp', quality=88, method=6)


if __name__ == '__main__':
    main()
