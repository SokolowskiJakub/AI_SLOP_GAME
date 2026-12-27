"""Shared functions for cutting objects out of Gemini sheets (a grid on a pink #FF00FF background)."""
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
GFX = ROOT / 'assets/gfx'
# Drawing pixels per world pixel (a tile is 16 world pixels).
DENSITY = 2
OUTLINE = (11, 9, 16, 255)


def cut(sheet, index, cols, rows, keep_violet=False, limit=60):
    """The object from the given cell: transparent background, no pink fringe, cropped to its content.

    keep_violet: removes only almost pure pink, so violet parts of the drawing are not cut out.
    limit: how pink a pixel must be to be removed.
    """
    w, h = sheet.width / cols, sheet.height / rows
    c, r = index % cols, index // cols
    cell = sheet.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h))).convert('RGBA')
    px = cell.load()
    for y in range(cell.height):
        for x in range(cell.width):
            cr, cg, cb, _ = px[x, y]
            if min(cr, cb) - cg > (120 if keep_violet else limit):
                px[x, y] = (0, 0, 0, 0)
    if keep_violet:  # removes the fringe where the pink background blends with the drawing
        cell.putalpha(cell.getchannel('A').filter(ImageFilter.MinFilter(7)))
    return cell.crop(cell.getbbox())


def shrink(img, scale, colors=28):
    """Averages pixels with transparency taken into account, then limits the number of colours."""
    size = (max(1, round(img.width * scale)), max(1, round(img.height * scale)))
    return quantized(img.convert('RGBa').resize(size, Image.BOX).convert('RGBA'), colors)


def quantized(small, colors):
    """Sharp edges, a little more contrast and a limited number of colours."""
    alpha = small.getchannel('A').point(lambda a: 255 if a > 120 else 0)
    rgb = small.convert('RGB').point(lambda v: min(255, int(max(0, (v - 128) * 1.12 + 128))))
    rgb = rgb.quantize(colors, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    rgb.putalpha(alpha)
    return rgb


def outlined(img, color=OUTLINE):
    out = Image.new('RGBA', (img.width + 2, img.height + 2))
    a = img.getchannel('A').load()
    px = out.load()
    on = lambda x, y: 0 <= x < img.width and 0 <= y < img.height and a[x, y] > 0
    for y in range(out.height):
        for x in range(out.width):
            if not on(x - 1, y - 1) and any(on(x - 1 + dx, y - 1 + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = color
    out.alpha_composite(img, (1, 1))
    return out
