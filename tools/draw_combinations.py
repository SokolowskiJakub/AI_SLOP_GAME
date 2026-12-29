"""Draws the pictures for docs/weapon-combinations.md: every combination of transformations of a weapon, with its name.

Usage: python tools/draw_combinations.py
Input: assets/gfx/sources/forge-1.png to forge-6.png, own-1.png to own-3.png
Output: docs/images/combinations/<weapon>.jpg
Needs Pillow and numpy (pip install pillow numpy).
"""
from itertools import combinations

from PIL import Image, ImageDraw, ImageFont

from cut_gear import CELL_H, CELL_W, cell_of, keyed
from cut_own import COLS as OWN_COLS, GLASS, ICONS, LOOKS, RINGS, ROWS, STARS, WARM, drawn, warm
from sheet import GFX, cut

OUT = GFX.parent.parent / 'docs/images/combinations'
W, H, TEXT, COLS = 330, 186, 46, 4
MELEE, ARROWS, BOLTS = ['Whirl', "Giant's Edge", 'Shockwave'], ['Soul Hunters', 'Ricochet', 'Blast Tips', 'Fan'], ['Ricochet', 'Blast Tips', 'Fan']
OWN = ['Riposte', 'Thrown Axe', 'Pistol', 'Pole Vault', 'Quiver', 'Small Cannon', 'Yin and Yang', 'Ray', 'Three Inks', 'Constellation']
ALL = ['Vampirism', 'Hungry Magic', 'Rampage', 'Chain Lightning']


def names(forms):
    """In the order of the sheets: one, two, three and all at once."""
    return ['As it is'] + [' + '.join(c) for n in range(1, len(forms) + 1) for c in combinations(forms, n)]


PAGES = {
    'sword': ('forge-1', 0, names(MELEE)), 'axe': ('forge-1', 8, names(MELEE)), 'daggers': ('forge-2', 0, names(MELEE)), 'spear': ('forge-2', 8, names(MELEE)),
    'bow': ('forge-3', 0, names(ARROWS)), 'crossbow': ('forge-4', 0, names(ARROWS)), 'staff': ('forge-5', 0, names(BOLTS)),
    'cannon': ('own-3', 0, names(ARROWS)),
    'chakram': ('forge-5', 8, ALL), 'tome': ('forge-5', 12, ALL), 'orbs': ('forge-6', 12, ALL),
}


def lines(d, text, font):
    """A caption in one or two lines."""
    if d.textlength(text, font) <= W - 12:
        return text
    parts = text.split(' + ')
    best = min(range(1, len(parts)), key=lambda n: max(d.textlength(' + '.join(p), font) for p in (parts[:n] + [''], parts[n:])))
    return ' + '.join(parts[:best]) + ' +\n' + ' + '.join(parts[best:])


def page(name, pictures, cols=COLS):
    """A sheet of drawings with captions: pairs of a picture without background and its name."""
    font, sheet = ImageFont.load_default(17), Image.new('RGB', (W * cols, (H + TEXT) * -(-len(pictures) // cols)), '#2b2433')
    d = ImageDraw.Draw(sheet)
    for i, (drawing, caption) in enumerate(pictures):
        x, y = i % cols * W, i // cols * (H + TEXT)
        scale = min(W / drawing.width, H / drawing.height)
        img = drawing.convert('RGBa').resize((round(drawing.width * scale), round(drawing.height * scale)), Image.LANCZOS).convert('RGBA')
        d.rectangle([x + 3, y + 3, x + W - 4, y + H + TEXT - 4], fill='#4a4157')
        sheet.paste(img, (x + (W - img.width) // 2, y + (H - img.height) // 2), img)
        d.multiline_text((x + W / 2, y + H + TEXT / 2 - 5), lines(d, caption, font), fill='#f3e9d2', font=font, anchor='mm', align='center', spacing=2)
    sheet.save(OUT / f'{name}.jpg', quality=86, optimize=True)


def framed(img, room=1.25):
    """The drawing with some room around it, in a cell like those of the other sheets."""
    h = round(max(img.height, img.width * CELL_H / CELL_W) * room)
    cell = Image.new('RGBA', (round(h * CELL_W / CELL_H), h))
    cell.paste(img, ((cell.width - img.width) // 2, (h - img.height) // 2))
    return cell


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    sheet_of = lambda name: Image.open(GFX / f'sources/{name}.png').convert('RGB')
    for weapon, (sheet, first, captions) in PAGES.items():
        source = sheet_of(sheet)
        page(weapon, [(keyed(cell_of(source, first + i)), caption) for i, caption in enumerate(captions)])
    first, second = sheet_of('own-1'), sheet_of('own-2')
    icon = lambda i: (warm if ICONS[i] in WARM else lambda img: img)(drawn(first, i, ICONS[i] in GLASS))
    page('own', [(framed(icon(i)), caption) for i, caption in enumerate(OWN)], 5)
    # Two rings and a star, each as it is and with the four transformations for every weapon
    page('own-flying', [(framed(cut(second, start + i, OWN_COLS, ROWS, limit=60 if 'vampirism' in LOOKS[i] else 26)), caption)
                        for start in (*RINGS.values(), STARS) for i, caption in enumerate(['As it is'] + ALL)], 5)
