"""Puts things that are already in the game next to each other, as a reference of style and size for new furnishings of every floor.

Usage: python tools/draw_floor_guide.py
Output: assets/gfx/guides/{crypts,nests,bell,life}.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import GFX

PINK = (255, 0, 255, 255)
SCALE, GAP = 6, 12
# Frames in the strip of a hero; the first one is standing still.
FRAMES = 28
# The hero is on every picture: everything else is measured against him.
GUIDES = {
    'crypts': ['statue', 'pillar', 'rock', 'rock-3', 'sarcophagus', 'candles'],
    'nests': ['statue', 'rock', 'stalk', 'eggs', 'cocoon', 'roots'],
    'bell': ['statue', 'rock', 'wreck', 'crystal', 'weeds', 'drowned'],
    'life': ['rat', 'jar', 'rock', 'mushrooms', 'weeds'],
}


def hero():
    strip = Image.open(GFX / 'characters/hero-sword.png').convert('RGBA')
    frame = strip.crop((0, 0, strip.width // FRAMES, strip.height))
    return frame.crop(frame.getbbox())


def main():
    for name, props in GUIDES.items():
        row = [hero(), *(Image.open(GFX / f'props/{p}.png').convert('RGBA') for p in props)]
        tall = max(img.height for img in row)
        out = Image.new('RGBA', (sum(img.width + GAP for img in row) + GAP, tall + 2 * GAP), PINK)
        x = GAP
        for img in row:
            out.alpha_composite(img, (x, GAP + tall - img.height))
            x += img.width + GAP
        out.resize((out.width * SCALE, out.height * SCALE), Image.NEAREST).convert('RGB').save(GFX / f'guides/{name}.png')


main()
