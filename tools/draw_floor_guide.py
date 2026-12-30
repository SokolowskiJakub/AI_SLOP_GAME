"""Puts things that are already in the game next to each other, as a reference of style and size for new furnishings, people and items.

Usage: python tools/draw_floor_guide.py
Output: assets/gfx/guides/{crypts,nests,bell,foundry,founder,rooms,life,bargain,items}.png
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import GFX

PINK = (255, 0, 255, 255)
SCALE, GAP = 6, 12
# Frames in the strips; only the first one is shown. The first frame of a hero is standing still.
FRAMES = {'hero-sword': 28, 'keeper': 6, 'ringer': 4, 'sleeper': 4, 'warbell': 3}
# Names without a folder are furnishings. Everything is measured against the hero.
HERO = 'characters/hero-sword'
GUIDES = {
    'crypts': ['statue', 'pillar', 'rock', 'rock-3', 'sarcophagus', 'candles'],
    'nests': ['statue', 'rock', 'stalk', 'eggs', 'cocoon', 'roots'],
    'bell': ['statue', 'rock', 'wreck', 'crystal', 'weeds', 'drowned'],
    'foundry': ['statue', 'pillar', 'rock', 'rock-3', 'forge', 'anvil', 'ore'],
    'founder': ['bosses/ringer', 'bosses/sleeper', 'forge', 'warbell', 'wreck'],
    'rooms': ['dungeon/arch-n', 'wardrobe', 'warbell', 'counter', 'candelabra', 'cat'],
    'life': ['rat', 'jar', 'rock', 'mushrooms', 'weeds'],
    'bargain': ['keeper', 'dungeon/arch-n', 'pedestal', 'lectern', 'candelabra', 'desk'],
}
ITEMS = [f'items/{name}' for name in ('candle', 'soulJar', 'hood', 'chalice', 'crown', 'icicle', 'imp', 'dice')]


def first(path):
    img, frames = Image.open(GFX / f'{path if "/" in path else "props/" + path}.png').convert('RGBA'), FRAMES.get(path.split('/')[-1])
    if not frames:
        return img
    frame = img.crop((0, 0, img.width // frames, img.height))
    return frame.crop(frame.getbbox())


def main():
    for name, things in [*((name, [HERO, *props]) for name, props in GUIDES.items()), ('items', ITEMS)]:
        row = [first(path) for path in things]
        tall = max(img.height for img in row)
        out = Image.new('RGBA', (sum(img.width + GAP for img in row) + GAP, tall + 2 * GAP), PINK)
        x = GAP
        for img in row:
            out.alpha_composite(img, (x, GAP + tall - img.height))
            x += img.width + GAP
        out.resize((out.width * SCALE, out.height * SCALE), Image.NEAREST).convert('RGB').save(GFX / f'guides/{name}.png')


main()
