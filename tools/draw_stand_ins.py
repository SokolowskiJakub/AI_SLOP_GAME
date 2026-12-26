"""Stand-ins until their sheets are ready: other heroes as recoloured copies of the wanderer, new weapons, upgrade icons, double pickups and coins.

Usage: python tools/draw_stand_ins.py
Input: assets/gfx/characters/hero-sword.png   Output: assets/gfx/characters/hero-*.png, assets/gfx/items/*.png
Needs Pillow (pip install pillow).
"""
import colorsys
import math

from PIL import Image, ImageDraw

from sheet import GFX, outlined, shrink

# Shapes are drawn this many times larger and then scaled down.
BIG = 8

# Hood and cloak: hue (0-1), saturation multiplier or fixed saturation, brightness multiplier; then the colour of the eyes.
HEROES = {
    'axe': ((0.05, 0.25, 0.55), (0.07, 0.75, 1.05), (255, 120, 60)),
    'daggers': ((0.66, 0.25, 0.6), (0.78, 0.55, 0.8), (210, 150, 255)),
    'spear': ((0.58, 0.3, 1.0), (0.6, 0.65, 1.05), (160, 220, 255)),
    'bow': ((0.28, 0.4, 0.8), (0.33, 0.5, 0.75), (215, 255, 120)),
    'crossbow': ((0.08, 0.5, 0.8), (0.12, 0.75, 1.25), (255, 200, 90)),
    'chakram': ((0.1, 0.35, 1.25), (0.48, 0.7, 1.0), (255, 240, 170)),
    'staff': ((0.45, 0.12, 1.2), (0.46, 0.7, 0.85), (95, 240, 210)),
    'tome': ((0.62, 0.45, 0.75), (0.1, 0.18, 1.5), (120, 200, 255)),
    'orbs': ((0.7, 0.45, 0.7), (0.68, 0.6, 1.1), (255, 225, 140)),
}


def recolour(img, hood, cloak, eyes):
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if r > 200 and g > 180 and b < 130:
                px[x, y] = (*eyes, a)
                continue
            if v < 0.2:
                continue
            if (h > 0.93 or h < 0.03) and s > 0.45:
                part = cloak
            elif s < 0.32 and 0.6 < h < 0.95 and v > 0.25:
                part = hood
            else:
                continue
            hue, sat, light = part
            px[x, y] = (*(round(c * 255) for c in colorsys.hsv_to_rgb(hue, sat, min(1, v * light))), a)
    return out


def shape(w, h, draw, outline=True, colors=28):
    """w, h: size in drawing pixels; draw gets a pen whose coordinates are also in drawing pixels."""
    img = Image.new('RGBA', (w * BIG, h * BIG))
    draw(Pen(ImageDraw.Draw(img)))
    small = shrink(img, 1 / BIG, colors)
    return outlined(small) if outline else small


class Pen:
    def __init__(self, d):
        self.d = d

    def poly(self, points, fill):
        self.d.polygon([(x * BIG, y * BIG) for x, y in points], fill=fill)

    def line(self, points, fill, width):
        self.d.line([(x * BIG, y * BIG) for x, y in points], fill=fill, width=round(width * BIG), joint='curve')

    def disc(self, x, y, r, fill, ry=None):
        ry = ry or r
        self.d.ellipse([(x - r) * BIG, (y - ry) * BIG, (x + r) * BIG, (y + ry) * BIG], fill=fill)

    def ring(self, x, y, r, fill, width, ry=None):
        ry = ry or r
        self.d.ellipse([(x - r) * BIG, (y - ry) * BIG, (x + r) * BIG, (y + ry) * BIG], outline=fill, width=round(width * BIG))

    def box(self, x0, y0, x1, y1, fill):
        self.d.rectangle([x0 * BIG, y0 * BIG, x1 * BIG, y1 * BIG], fill=fill)


def crossbow(p):
    p.line([(26, 1), (30, 7), (30, 15), (26, 21)], '#4a2f26', 3.4)
    p.line([(26, 1), (29, 7), (29, 15), (26, 21)], '#8a5a3a', 1.6)
    p.line([(26, 1.5), (15, 11), (26, 20.5)], '#c2b6ab', 0.9)
    p.poly([(0, 9), (9, 8.5), (32, 9), (32, 13), (9, 13.5), (4, 17), (0, 17)], '#5a3826')
    p.poly([(1, 10), (9, 9.3), (32, 9.6), (32, 11), (9, 11), (1, 13)], '#96603c')
    p.box(13, 8, 16, 14, '#8799a6')
    p.box(13, 8, 16, 9.5, '#dbe6e8')
    p.box(31, 8, 34, 14, '#6a7a88')
    p.poly([(12, 13.5), (15, 13.5), (13, 18), (11, 18)], '#4b5a6b')


def bolt(p):
    p.box(3, 2, 16, 4, '#8a5a3a')
    p.box(3, 2, 16, 2.8, '#c08a58')
    p.poly([(0, 0), (6, 1.5), (6, 4.5), (0, 6)], '#a02c34')
    p.poly([(15, 0), (22, 3), (15, 6)], '#c8d4dc')
    p.poly([(15, 0), (22, 3), (15, 3)], '#ffffff')


def chakram(p):
    for i in range(6):
        a = i * math.pi / 3
        at = lambda r, da: (11 + math.cos(a + da) * r, 11 + math.sin(a + da) * r)
        p.poly([at(6, -0.35), at(11, 0.28), at(6, 0.5)], '#dbe6e8')
        p.poly([at(6, 0.1), at(11, 0.28), at(6, 0.5)], '#6a7a88')
    p.ring(11, 11, 7.6, '#8799a6', 3.4)
    p.ring(11, 11, 7.6, '#dbe6e8', 1.2)
    p.ring(11, 11, 4.9, '#e8a93c', 1.1)


def tome(p):
    p.poly([(2, 2), (18, 0), (20, 20), (4, 23)], '#2a1840')
    p.poly([(4, 21), (20, 18.5), (20, 21), (5, 23.5)], '#efe6d2')
    p.poly([(2, 1.5), (18, 0), (19.5, 18.5), (4, 21)], '#5b3486')
    p.poly([(2, 1.5), (5, 1.2), (7, 20.6), (4, 21)], '#3c2160')
    for x, y in [(7, 2.2), (16.6, 1.4), (8.6, 18.6), (17.7, 17.2)]:
        p.disc(x, y, 1.5, '#e8a93c')
    p.ring(12.4, 10, 4.6, '#c79bf0', 1.2)
    p.poly([(12.4, 6.4), (14, 10), (12.4, 13.6), (10.8, 10)], '#ffffff')


def star(p, x, y, r):
    p.disc(x, y, r, '#43295f')
    p.disc(x, y, r * 0.84, '#7a49ad')
    p.disc(x - r * 0.12, y - r * 0.14, r * 0.58, '#c79bf0')
    p.disc(x - r * 0.24, y - r * 0.28, r * 0.28, '#ffffff')


def orbs(p):
    p.ring(14, 14, 10.5, '#e8a93c', 1.1)
    for i in range(3):
        a = -math.pi / 2 + i * math.pi * 2 / 3
        star(p, 14 + math.cos(a) * 9.5, 14 + math.sin(a) * 9.5, 4.9)


def floor_rune(p):
    p.disc(22, 15, 21, (122, 73, 173, 255), 14)
    p.disc(22, 15, 18.6, (45, 26, 70, 255), 12.2)
    p.ring(22, 15, 15, '#c79bf0', 1.3, 9.6)
    points = [(22 + math.cos(-math.pi / 2 + i * 4 * math.pi / 5) * 14, 15 + math.sin(-math.pi / 2 + i * 4 * math.pi / 5) * 9) for i in range(6)]
    p.line(points, '#c79bf0', 1.3)
    p.disc(22, 15, 2.6, '#ffffff', 1.9)


def might(p):
    def burst(outer, inner, fill):
        p.poly([(15 + math.cos(i * math.pi / 8 - math.pi / 2) * (outer if i % 4 == 0 else outer * 0.72 if i % 2 == 0 else inner),
                 15 + math.sin(i * math.pi / 8 - math.pi / 2) * (outer if i % 4 == 0 else outer * 0.72 if i % 2 == 0 else inner)) for i in range(16)], fill)
    burst(15, 6, '#a02c34')
    burst(11.5, 4.6, '#e8752f')
    burst(8, 3.4, '#ffd36a')
    p.disc(15, 15, 2.6, '#ffffff')


def haste(p):
    p.poly([(4, 4), (18, 4), (18, 8), (12.4, 14), (18, 20), (18, 25), (4, 25), (4, 20), (9.6, 14), (4, 8)], '#3f6f86')
    p.poly([(5.5, 5), (16.5, 5), (16.5, 7.6), (11.4, 13), (11.4, 15), (16.5, 20.4), (16.5, 24), (5.5, 24), (5.5, 20.4), (10.6, 15), (10.6, 13), (5.5, 7.6)], '#a9d6e6')
    p.poly([(6.4, 7), (15.6, 7), (11, 12.4)], '#e8a93c')
    p.box(10.6, 12, 11.4, 20, '#e8a93c')
    p.poly([(5.8, 24), (11, 18.4), (16.2, 24)], '#e8a93c')
    for y in (1, 25):
        p.box(1.5, y, 20.5, y + 3.4, '#6b3f28')
        p.box(1.5, y, 20.5, y + 1.2, '#a86c44')


def reach(p):
    p.ring(15, 15, 7.4, '#1f6f6b', 2.4)
    p.ring(15, 15, 7, '#5fe0c4', 1.1)
    p.disc(15, 15, 2.4, '#efe6d2')
    for i in range(4):
        a = i * math.pi / 2
        at = lambda r, s: (15 + math.cos(a) * r - math.sin(a) * s, 15 + math.sin(a) * r + math.cos(a) * s)
        p.poly([at(15, 0), at(9.6, -4.6), at(9.6, 4.6)], '#5fe0c4')
        p.poly([at(15, 0), at(9.6, 0), at(9.6, 4.6)], '#2f8f86')


def gold_bar(p):
    p.poly([(5, 2), (20, 2), (25, 13), (0, 13)], '#8a5a22')
    p.poly([(6, 2), (19, 2), (21, 7), (4, 7)], '#ffe9a3')
    p.poly([(4, 7), (21, 7), (24, 12.4), (1.2, 12.4)], '#e8a93c')
    p.poly([(7, 8.6), (18, 8.6), (19, 10.6), (6, 10.6)], '#b97a2a')


def twins(name, dx, dy, back=0.8):
    """Two of the same icon: a darker one behind and to the side."""
    img = Image.open(next(GFX.glob(f'*/{name}.png'))).convert('RGBA')
    out = Image.new('RGBA', (img.width + abs(dx), img.height + abs(dy)))
    behind = Image.merge('RGBA', [c.point(lambda v: int(v * back)) for c in img.split()[:3]] + [img.getchannel('A')])
    out.alpha_composite(behind, (max(0, dx), max(0, dy)))
    out.alpha_composite(img, (max(0, -dx), max(0, -dy)))
    return out


def silver(coin):
    out = coin.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            light = (r * 0.4 + g * 0.45 + b * 0.15) * 1.12
            px[x, y] = (min(255, int(light * 0.9)), min(255, int(light * 0.97)), min(255, int(light * 1.08)), a)
    return out


def pile(coin):
    small = coin.resize((16, 12), Image.LANCZOS)
    small.putalpha(small.getchannel('A').point(lambda a: 255 if a > 120 else 0))
    out = Image.new('RGBA', (40, 27))
    for x, y in [(0, 13), (12, 15), (24, 13), (6, 9), (18, 9), (5, 5), (17, 4), (11, 0)]:
        out.alpha_composite(small, (x, y))
    return out


ITEMS = {
    'crossbow': (34, 22, crossbow), 'bolt': (22, 6, bolt), 'chakram': (22, 22, chakram), 'tome': (22, 24, tome), 'orbs': (28, 28, orbs),
    'star-orb': (11, 11, lambda p: star(p, 5.5, 5.5, 5.5)), 'goldBar': (25, 14, gold_bar), 'might': (30, 30, might), 'haste': (22, 29, haste), 'reach': (30, 30, reach),
}

if __name__ == '__main__':
    base = Image.open(GFX / 'characters/hero-sword.png').convert('RGBA')
    for name, colours in HEROES.items():
        recolour(base, *colours).save(GFX / f'characters/hero-{name}.png')
    for name, (w, h, draw) in ITEMS.items():
        shape(w, h, draw).save(GFX / f'items/{name}.png')
    shape(44, 30, floor_rune, outline=False).save(GFX / 'items/floor-rune.png')
    for name, source, dx, dy in [('twoKeys', 'key', 10, -5), ('twoBombs', 'bomb', 12, -6), ('twoHearts', 'heart', 11, -6), ('twoArmors', 'armor', 11, -6)]:
        twins(source, dx, dy).save(GFX / f'items/{name}.png')
    coin = Image.open(GFX / 'items/coin.png').convert('RGBA')
    silver(coin).save(GFX / 'items/silver.png')
    pile(coin).save(GFX / 'items/coinPile.png')
    print('heroes:', len(HEROES), 'items:', len(ITEMS) + 7)
