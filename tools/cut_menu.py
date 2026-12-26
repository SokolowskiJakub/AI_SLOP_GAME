"""Makes the pictures of the main menu, the icon of the game and the cover for the store page.

Usage: python tools/cut_menu.py
Input: title.png (background, 16:9), menu.png (logos, buttons and icons on pink), cover.png (5:4), all in assets/gfx/sources/
Output: assets/gfx/menu/*, docs/images/cover.jpg and docs/images/icon.png
Needs Pillow (pip install pillow).
"""
from PIL import Image, ImageFilter

from sheet import GFX, ROOT

SOURCES, OUT, DOCS = GFX / 'sources', GFX / 'menu', ROOT / 'docs/images'
SIZE = (1920, 1080)
# Boxes in fractions of the sheet: left, top, right, bottom.
LOGOS = {'en': ((0.09, 0.03, 0.4575, 0.30), (0.4575, 0.03, 0.92, 0.30)), 'pl': ((0.155, 0.31, 0.495, 0.565), (0.495, 0.31, 0.85, 0.565))}
PARTS = {
    'button': ((0.04, 0.58, 0.32, 0.74), 440),
    'button-on': ((0.34, 0.58, 0.66, 0.74), 526),
    'divider': ((0.67, 0.61, 0.97, 0.71), 640),
    'pointer': ((0.21, 0.77, 0.32, 0.96), 40),
}
ICON = (0.045, 0.76, 0.165, 0.97)
LOGO = (860, 460)


def piece(sheet, box, fringe=26):
    """A part of the sheet without the pink background and without the pink edge around the drawing."""
    w, h = sheet.size
    img = sheet.crop(tuple(round(v * s) for v, s in zip(box, (w, h, w, h)))).convert('RGBA')
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, _ = px[x, y]
            if min(r, b) - g > fringe:
                px[x, y] = (0, 0, 0, 0)
    img.putalpha(img.getchannel('A').filter(ImageFilter.MinFilter(3)))
    return img.crop(img.getbbox())


def fit(img, width):
    return img.convert('RGBa').resize((width, round(img.height * width / img.width)), Image.LANCZOS).convert('RGBA')


def logo(sheet, upper, lower):
    """Both words one above the other; the slime of the upper line drips on the lower one."""
    a, b = piece(sheet, upper), piece(sheet, lower)
    w = max(a.width, b.width)
    step = round(b.height * 0.93)
    out = Image.new('RGBA', (w, step + b.height))
    out.alpha_composite(b, ((w - b.width) // 2, step))
    out.alpha_composite(a, ((w - a.width) // 2, 0))
    out = out.crop(out.getbbox())
    return fit(out, round(out.width * min(LOGO[0] / out.width, LOGO[1] / out.height)))


def main():
    OUT.mkdir(exist_ok=True)
    DOCS.mkdir(exist_ok=True)
    Image.open(SOURCES / 'title.png').convert('RGB').resize(SIZE, Image.LANCZOS).save(OUT / 'title.webp', quality=88, method=6)
    sheet = Image.open(SOURCES / 'menu.png').convert('RGB')
    for name, lines in LOGOS.items():
        logo(sheet, *lines).save(OUT / f'logo-{name}.webp', quality=92, method=6)
    for name, (box, width) in PARTS.items():
        # The glow of the lit button mixes with the pink background, so its edge has to be cut deeper.
        fit(piece(sheet, box, 8 if name == 'button-on' else 26), width).save(OUT / f'{name}.webp', quality=92, method=6)
    # Not every browser takes a WebP cursor.
    Image.open(OUT / 'pointer.webp').save(OUT / 'pointer.png', optimize=True)
    (OUT / 'pointer.webp').unlink()
    icon = piece(sheet, ICON)
    side = max(icon.size)
    square = Image.new('RGBA', (side, side))
    square.alpha_composite(icon, ((side - icon.width) // 2, (side - icon.height) // 2))
    fit(square, 64).save(OUT / 'icon.png', optimize=True)
    fit(square, 256).save(DOCS / 'icon.png', optimize=True)
    # Twice the size recommended by itch.io (630x500).
    Image.open(SOURCES / 'cover.png').convert('RGB').resize((1260, 1007), Image.LANCZOS).crop((0, 3, 1260, 1003)).save(DOCS / 'cover.jpg', quality=90)
    for f in sorted([*OUT.iterdir(), *DOCS.iterdir()]):
        print(f.relative_to(ROOT), Image.open(f).size, f'{f.stat().st_size / 1024:.0f} kB')


main()
