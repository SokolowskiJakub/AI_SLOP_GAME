"""Draws what Gemini needs to make things worn by the heroes and transformed weapons: grids of 4x4 cells to paint over, and one of 5x4.

Usage: python tools/draw_gear_guide.py
Input: assets/gfx/sources/heroes-1.png, heroes-2.png and assets/gfx/items/star-orb.png
Output in assets/gfx/guides/: wear.png and wear-wide.png (16 and 20 green mannequins) and forge-1.png to forge-6.png (weapons, pointing right)
Needs Pillow and numpy (pip install pillow numpy).

Everything green on a guide is a mannequin: the finished drawing covers it, and the cutting script removes what is left of it.
"""
import numpy as np
from PIL import Image, ImageDraw

from sheet import GFX, OUTLINE

PINK = (255, 0, 255)
W, H, COLS, ROWS = 2688, 1512, 4, 4
CELL_W, CELL_H = W // COLS, H // ROWS
OUT = GFX / 'guides'
WOOD, WOOD_LIGHT = (104, 58, 40, 255), (150, 90, 56, 255)


def sheet(n):
    return Image.open(GFX / f'sources/heroes-{n}.png').convert('RGBA')


def piece(img, box, polygon=None, angle=0, drop=None):
    """A part of a sheet without its background. polygon: what stays, counted from the corner of the box; angle: turns it level; drop: what else goes away."""
    part = img.crop(box)
    px = np.array(part)
    r, g, b = (px[..., i].astype(int) for i in range(3))
    px[np.minimum(r, b) - g > 70] = 0
    if drop is not None:
        px[drop(r, g, b)] = 0
    part = Image.fromarray(px)
    if polygon:
        mask = Image.new('L', part.size, 0)
        ImageDraw.Draw(mask).polygon(polygon, fill=255)
        part.putalpha(Image.fromarray(np.minimum(np.array(part.getchannel('A')), np.array(mask))))
    if angle:
        big = part.resize((part.width * 4, part.height * 4), Image.NEAREST).rotate(angle, Image.NEAREST, expand=True)
        part = big.resize((big.width // 4, big.height // 4), Image.NEAREST)
    return part.crop(part.getbbox())


def rod(canvas, x0, x1, y, thick, unit):
    """A wooden shaft in the pixel size of the drawing around it."""
    d = ImageDraw.Draw(canvas)
    top = y - thick / 2
    d.rectangle([x0, top - unit, x1, top + thick + unit - 1], fill=OUTLINE)
    d.rectangle([x0 + unit, top, x1, top + thick - 1], fill=WOOD)
    d.rectangle([x0 + unit, top, x1, top + thick / 2 - 1], fill=WOOD_LIGHT)


def weapon(name):
    """The weapon alone on a transparent cell. The hand holds it left of the middle, so there is room for a blade on the other end; a bow is held in the middle."""
    one, two, cell = sheet(1), sheet(2), Image.new('RGBA', (CELL_W, CELL_H))
    mid = CELL_H // 2

    def put(img, scale, x, y, origin=(0, 0.5)):
        big = img.resize((round(img.width * scale), round(img.height * scale)), Image.NEAREST)
        cell.alpha_composite(big, (round(x - big.width * origin[0]), round(y - big.height * origin[1])))

    if name == 'sword':
        rod(cell, 170, 246, mid, 20, 9)
        put(piece(one, (2120, 146, 2232, 194)), 2.2, 234, mid)
    elif name == 'dagger':
        rod(cell, 170, 246, mid, 20, 9)
        put(piece(one, (2094, 733, 2168, 774)), 2.5, 234, mid)
    elif name == 'axe':
        rod(cell, 40, 400, mid, 24, 9)
        put(piece(one, (1889, 412, 2196, 527), [(228, 10), (300, 10), (300, 104), (208, 104), (222, 52), (214, 40)], -12), 2.2, 300, mid - 78, (0, 0))
    elif name == 'spear':
        rod(cell, 130, 330, mid, 18, 9)
        put(piece(one, (1863, 997, 2207, 1101), [(244, 12), (335, 12), (335, 50), (244, 56)], -12), 2.5, 316, mid)
    elif name == 'staff':
        rod(cell, 40, 330, mid, 18, 9)
        put(piece(two, (1873, 704, 2202, 819), [(232, 10), (325, 10), (325, 58), (232, 58)], -12), 2.5, 306, mid)
    elif name == 'bow':
        light = lambda r, g, b: (np.minimum(np.minimum(r, g), b) > 120) | ((r > 190) & (g > 110))
        limbs = piece(one, (1983, 1205, 2139, 1430), [(84, 10), (142, 10), (142, 100), (141, 142), (142, 224), (84, 224), (84, 142), (141, 142), (141, 100), (84, 100)], drop=light)
        # Small enough to leave room for more limbs and for things tied to the tips
        put(limbs, 1.3, 300, mid)
        d = ImageDraw.Draw(cell)
        d.rectangle([345, mid - 33, 372, mid + 33], fill=OUTLINE)
        d.rectangle([351, mid - 33, 366, mid + 33], fill=(70, 44, 40, 255))
        d.rectangle([351, mid - 33, 357, mid + 33], fill=(104, 70, 60, 255))
    elif name == 'crossbow':
        rod(cell, 60, 300, mid + 24, 40, 10)
        put(piece(two, (2050, 94, 2213, 198), [(35, 38), (62, 18), (62, 6), (78, 5), (120, 22), (130, 24), (156, 27), (156, 36), (130, 47), (123, 50), (120, 66), (86, 100), (72, 100), (70, 84), (60, 72), (70, 70), (70, 54), (35, 54)], -6), 2.6, 170, mid)
    elif name == 'chakram':
        # The hand covers the lower right side, so the other half is turned around
        ring = np.array(two.crop((1403, 355, 1507, 459)))
        ring[np.minimum(ring[..., 0], ring[..., 2]).astype(int) - ring[..., 1] > 70] = 0
        y, x = np.mgrid[0:104, 0:104]
        ring[x + y > 105] = 0
        half = Image.fromarray(ring)
        full = half.rotate(180, center=(52.5, 53))
        full.alpha_composite(half)
        put(full, 3, CELL_W // 2, mid, (0.5, 0.5))
    elif name == 'tome':
        # The hand covers the lower edge, so the cover is painted under it
        edge = [(11, 62), (30, 20), (68, 36), (92, 12), (105, 19), (84, 58), (48, 76)]
        book = Image.new('RGBA', (115, 84))
        ImageDraw.Draw(book).polygon(edge, fill=(84, 42, 84, 255))
        cover = np.array(two.crop((235, 986, 350, 1070)))
        cr, cg, cb = (cover[..., i].astype(int) for i in range(3))
        cover[(np.minimum(cr, cb) - cg > 120) | ((cr > 95) & (cr - cb > 30) & (cg < 165)) | (cr + cg + cb < 90)] = 0
        inside = Image.new('L', book.size, 0)
        ImageDraw.Draw(inside).polygon(edge, fill=255)
        cover[np.array(inside) == 0] = 0
        book.alpha_composite(Image.fromarray(cover))
        ImageDraw.Draw(book).line([*edge, edge[0]], fill=OUTLINE, width=4, joint='curve')
        put(book, 3, CELL_W // 2, mid, (0.5, 0.5))
    elif name == 'orb':
        orb = Image.open(GFX / 'items/star-orb.png').convert('RGBA')
        put(orb, 11, CELL_W // 2, mid, (0.5, 0.5))
    return cell


def green(img):
    """A mannequin: the same drawing in pure green, light and shade included."""
    px = np.array(img)
    light = px[..., :3].mean(axis=2)
    px[..., 0] = px[..., 2] = 0
    px[..., 1] = np.clip(95 + light * 1.1, 0, 255)
    return Image.fromarray(px)


def mannequin(width=CELL_W):
    """The standing hero with empty hands. Every hero has the same hood and nearly the same body."""
    hero = piece(sheet(2), (141, 1205, 318, 1456))
    big = hero.resize((round(hero.width * 1.2), round(hero.height * 1.2)), Image.NEAREST)
    cell = Image.new('RGBA', (width, CELL_H))
    cell.alpha_composite(big, ((width - big.width) // 2, CELL_H - 30 - big.height))
    return green(cell)


def save(name, cells, cols=COLS):
    page = Image.new('RGBA', (cells[0].width * cols, H), (*PINK, 255))
    for i, cell in enumerate(cells):
        page.alpha_composite(cell, (i % cols * cell.width, i // cols * CELL_H))
    page.convert('RGB').save(OUT / f'{name}.png', optimize=True)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    save('wear', [mannequin()] * 16)
    save('wear-wide', [mannequin(540)] * 20, 5)
    save('forge-1', [weapon('sword')] * 8 + [weapon('axe')] * 8)
    save('forge-2', [weapon('dagger')] * 8 + [weapon('spear')] * 8)
    save('forge-3', [weapon('bow')] * 16)
    save('forge-4', [weapon('crossbow')] * 16)
    save('forge-5', [weapon('staff')] * 8 + [weapon('chakram')] * 4 + [weapon('tome')] * 4)
    save('forge-6', [green(weapon('sword'))] * 4 + [green(weapon('spear'))] * 4 + [green(weapon('chakram'))] * 4 + [weapon('orb')] * 4)
