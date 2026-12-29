"""Makes the pictures of the main menu and of the hero selection screen, the icon of the game and the cover for the store page.

Usage: python tools/cut_menu.py
Input, all in assets/gfx/sources/: title.png and camp.png (backgrounds, 16:9), menu.png and camp-parts.png (parts on pink), cover.png (5:4)
Output: assets/gfx/menu/*, three icons in assets/gfx/items/, docs/images/cover.jpg and docs/images/icon.png
Needs Pillow and numpy (pip install pillow numpy).
"""
from PIL import Image, ImageFilter

from sheet import GFX, ROOT, outlined, shrink
from slime import slimed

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
# The sheet of the camp: a board on the left, then a grid of 4 columns and 3 rows.
BOARD, BOARD_SIZE = (0.02, 0.03, 0.315, 0.97), (600, 996)
GRID = (0.335, 0.03, 0.98, 0.97)
FLAMES = 4
# Height of the curve at the bottom of the fire.
ROUND = 32
CAMP_PARTS = {'banner-melee': (8, 150), 'banner-ranged': (9, 150), 'banner-magic': (10, 150), 'marker': (11, 34)}
ICONS = {'might': 4, 'reach': 6, 'skull': 7}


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


def widen(img, size, edge):
    """Scales a frame to the given height and stretches only its middle to the width; edge is the width of a corner."""
    w, h = size
    img = fit(img, round(img.width * h / img.height)).resize((round(img.width * h / img.height), h))
    out = Image.new('RGBA', size)
    out.paste(img.crop((edge, 0, img.width - edge, h)).resize((w - 2 * edge, h), Image.LANCZOS), (edge, 0))
    out.paste(img.crop((0, 0, edge, h)), (0, 0))
    out.paste(img.crop((img.width - edge, 0, img.width, h)), (w - edge, 0))
    return out


def flames(cells):
    """Frames of the fire next to each other, with the middle of the base in the middle of the frame."""
    frames = []
    for img in cells:
        img = fit(img, round(img.width * SIZE[0] / 2688))
        base = img.crop((0, img.height - 6, img.width, img.height)).getbbox()
        middle, side = (base[0] + base[2]) / 2, (base[2] - base[0]) / 2
        # The flat bottom becomes round, in steps as large as the pixels of the picture
        px = img.load()
        for x in range(img.width):
            for y in range(img.height - ROUND, img.height):
                if ((x // 4 * 4 + 2 - middle) / side) ** 2 > (img.height - y // 4 * 4) / ROUND:
                    px[x, y] = (0, 0, 0, 0)
        frames.append((img, round(middle)))
    half = max(max(x, img.width - x) for img, x in frames)
    h = max(img.height for img, _ in frames)
    out = Image.new('RGBA', (half * 2 * len(frames), h))
    for i, (img, x) in enumerate(frames):
        out.paste(img, (half * (2 * i + 1) - x, h - img.height))
    return out


def camp():
    Image.open(SOURCES / 'camp.png').convert('RGB').resize(SIZE, Image.LANCZOS).save(OUT / 'camp.webp', quality=88, method=6)
    sheet = Image.open(SOURCES / 'camp-parts.png').convert('RGB')
    widen(piece(sheet, BOARD), BOARD_SIZE, 90).save(OUT / 'board.webp', quality=90, method=6)
    x0, y0, x1, y1 = GRID
    cell = lambda i: (x0 + (x1 - x0) * (i % 4) / 4, y0 + (y1 - y0) * (i // 4) / 3, x0 + (x1 - x0) * (i % 4 + 1) / 4, y0 + (y1 - y0) * (i // 4 + 1) / 3)
    flames([piece(sheet, cell(i)) for i in range(FLAMES)]).save(OUT / 'fire.webp', quality=92, method=6)
    for name, (i, width) in CAMP_PARTS.items():
        # The violet cloth is close to the pink background
        fit(piece(sheet, cell(i), 110 if name == 'banner-magic' else 26), width).save(OUT / f'{name}.webp', quality=92, method=6)
    for name, i in ICONS.items():
        img = piece(sheet, cell(i))
        outlined(shrink(img, 30 / max(img.size), 32)).save(GFX / f'items/{name}.png')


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
    camp()
    icon = piece(sheet, ICON)
    side = max(icon.size)
    square = Image.new('RGBA', (side, side))
    square.alpha_composite(icon, ((side - icon.width) // 2, (side - icon.height) // 2))
    fit(square, 64).save(OUT / 'icon.png', optimize=True)
    fit(square, 256).save(DOCS / 'icon.png', optimize=True)
    # Twice the size recommended by itch.io (630x500).
    slimed(Image.open(SOURCES / 'cover.png').convert('RGB')).resize((1260, 1007), Image.LANCZOS).crop((0, 3, 1260, 1003)).save(DOCS / 'cover.jpg', quality=90)
    for f in sorted([*OUT.iterdir(), DOCS / 'cover.jpg', DOCS / 'icon.png']):
        print(f.relative_to(ROOT), Image.open(f).size, f'{f.stat().st_size / 1024:.0f} kB')


main()
