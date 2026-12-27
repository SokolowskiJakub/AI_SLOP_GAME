"""Draws the pictures for docs/weapon-combinations.md: every combination of transformations of a weapon, with its name.

Usage: python tools/draw_combinations.py
Input: assets/gfx/sources/forge-1.png to forge-6.png
Output: docs/images/combinations/<weapon>.jpg
Needs Pillow and numpy (pip install pillow numpy).
"""
from itertools import combinations

from PIL import Image, ImageDraw, ImageFont

from cut_gear import CELL_H, CELL_W, cell_of, keyed
from sheet import GFX

OUT = GFX.parent.parent / 'docs/images/combinations'
W, H, TEXT, COLS = 330, 186, 46, 4
MELEE, ARROWS, BOLTS = ['Whirl', "Giant's Edge", 'Shockwave'], ['Soul Hunters', 'Ricochet', 'Blast Tips', 'Fan'], ['Ricochet', 'Blast Tips', 'Fan']
ALL = ['Vampirism', 'Hungry Magic', 'Rampage', 'Chain Lightning']


def names(forms):
    """In the order of the sheets: one, two, three and all at once."""
    return ['As it is'] + [' + '.join(c) for n in range(1, len(forms) + 1) for c in combinations(forms, n)]


PAGES = {
    'sword': ('forge-1', 0, names(MELEE)), 'axe': ('forge-1', 8, names(MELEE)), 'daggers': ('forge-2', 0, names(MELEE)), 'spear': ('forge-2', 8, names(MELEE)),
    'bow': ('forge-3', 0, names(ARROWS)), 'crossbow': ('forge-4', 0, names(ARROWS)), 'staff': ('forge-5', 0, names(BOLTS)),
    'chakram': ('forge-5', 8, ALL), 'tome': ('forge-5', 12, ALL), 'orbs': ('forge-6', 12, ALL),
}


def lines(d, text, font):
    """A caption in one or two lines."""
    if d.textlength(text, font) <= W - 12:
        return text
    parts = text.split(' + ')
    best = min(range(1, len(parts)), key=lambda n: max(d.textlength(' + '.join(p), font) for p in (parts[:n] + [''], parts[n:])))
    return ' + '.join(parts[:best]) + ' +\n' + ' + '.join(parts[best:])


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    font = ImageFont.load_default(17)
    for weapon, (sheet, first, captions) in PAGES.items():
        source = Image.open(GFX / f'sources/{sheet}.png').convert('RGB')
        page = Image.new('RGB', (W * COLS, (H + TEXT) * (len(captions) // COLS)), '#2b2433')
        d = ImageDraw.Draw(page)
        for i, caption in enumerate(captions):
            x, y = i % COLS * W, i // COLS * (H + TEXT)
            img = keyed(cell_of(source, first + i)).convert('RGBa').resize((W, round(CELL_H * W / CELL_W)), Image.LANCZOS).convert('RGBA')
            d.rectangle([x + 3, y + 3, x + W - 4, y + H + TEXT - 4], fill='#4a4157')
            page.paste(img, (x, y), img)
            d.multiline_text((x + W / 2, y + H + TEXT / 2 - 5), lines(d, caption, font), fill='#f3e9d2', font=font, anchor='mm', align='center', spacing=2)
        page.save(OUT / f'{weapon}.jpg', quality=86, optimize=True)
