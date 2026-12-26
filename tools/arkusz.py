"""Wspólne funkcje do wycinania obiektów z arkuszy Gemini (siatka na różowym tle #FF00FF)."""
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
GFX = ROOT / 'assets/gfx'
# Ile pikseli rysunku przypada na jeden piksel świata gry (kafel ma 16 pikseli świata).
DENSITY = 2
OUTLINE = (11, 9, 16, 255)


def cut(sheet, index, cols, rows, keep_violet=False):
    """Obiekt z podanego pola: przezroczyste tło, bez różowej obwódki, przycięty do zawartości.

    keep_violet: usuwa tylko prawie czysty róż, żeby nie wyciąć fioletowych części rysunku.
    """
    w, h = sheet.width / cols, sheet.height / rows
    c, r = index % cols, index // cols
    cell = sheet.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h))).convert('RGBA')
    px = cell.load()
    for y in range(cell.height):
        for x in range(cell.width):
            cr, cg, cb, _ = px[x, y]
            if min(cr, cb) - cg > (120 if keep_violet else 60):
                px[x, y] = (0, 0, 0, 0)
    if keep_violet:  # zdejmuje obwódkę, w której róż tła miesza się z rysunkiem
        cell.putalpha(cell.getchannel('A').filter(ImageFilter.MinFilter(7)))
    return cell.crop(cell.getbbox())


def shrink(img, scale, colors=28):
    """Uśrednia piksele z uwzględnieniem przezroczystości, a potem ogranicza liczbę kolorów."""
    size = (max(1, round(img.width * scale)), max(1, round(img.height * scale)))
    small = img.convert('RGBa').resize(size, Image.BOX).convert('RGBA')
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
