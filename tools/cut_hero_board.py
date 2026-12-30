"""Cuts the board of the hero selection screen out of the sheets hero-board-1 (parts) and hero-board-2 (the empty board).

Usage: python tools/cut_hero_board.py
Output: assets/gfx/ui/hero-*.webp (1 pixel is 1 screen pixel; texture keys start with "ui-hero-")
Needs Pillow and numpy (pip install pillow numpy).
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from cut_interface import OUT, cell, cleared, save, sized, source, tight

# The frame of the board on the screen, how far the skull reaches above it, and its place in the sheet.
WIDE, HIGH, ABOVE = 640, 938, 72
LEFT, TOP, RIGHT, BOTTOM = 82, 241, 1430, 2468
K = WIDE / (RIGHT - LEFT)
# The skull and the bell are drawn smaller than the frame, so more room is left for the texts.
SMALL = K * 0.8
MIDDLE = 756
# The hood over the frame and the lantern over the leather have no background of their own colour, so their outline is given here.
SKULL = [
    (560, 40), (560, 250), (569, 250), (580, 259), (594, 272), (606, 290), (610, 310), (620, 310), (622, 300), (636, 300), (643, 315), (650, 330), (651, 350), (658, 358), (666, 358), (673, 342), (678, 336), (690, 330),
    (695, 341), (700, 347), (712, 347), (726, 353), (708, 368), (695, 378), (695, 391), (703, 391), (703, 418), (711, 418), (711, 466), (704, 466), (704, 483), (717, 483), (717, 490), (730, 490), (730, 497), (738, 497), (738, 504),
    (774, 504), (774, 497), (782, 497), (782, 490), (794, 490), (794, 483), (808, 483), (808, 466), (801, 466), (801, 418), (808, 418), (808, 391), (818, 391), (818, 378), (810, 378), (801, 365), (786, 353), (795, 345), (805, 336),
    (830, 334), (836, 350), (843, 362), (850, 362), (856, 350), (856, 338), (864, 322), (868, 312), (880, 302), (888, 313), (897, 313), (897, 300), (908, 280), (922, 268), (935, 258), (950, 250), (950, 40),
]
SCHOOLS = ['melee', 'ranged', 'magic']
TRAITS = ['damage', 'pace', 'reach', 'skill']


def scaled(img, w, h):
    return img.convert('RGBa').resize((round(w), round(h)), Image.BOX).convert('RGBA')


def crisp(img):
    """Hard edges, and all colours as they are."""
    img.putalpha(img.getchannel('A').point(lambda v: 255 if v > 120 else 0))
    return img


def lit(img, by, where=None):
    """The same picture brighter or darker. where: only pixels chosen by this function of the RGB array."""
    a = np.asarray(img.convert('RGBA')).astype(float)
    pick = np.ones(a.shape[:2], bool) if where is None else where(a)
    a[..., :3] = np.where(pick[..., None], np.clip(a[..., :3] * by, 0, 255), a[..., :3])
    return Image.fromarray(a.round().astype(np.uint8))


def pulled(img, stops, height):
    """Changes the width part by part: stops are pairs of a place in the picture and the same place on the screen. The more room a part gets, the more it is stretched."""
    out = Image.new('RGBA', (stops[-1][1], height))
    for (x0, to0), (x1, to1) in zip(stops, stops[1:]):
        out.paste(scaled(img.crop((x0, 0, x1, img.height)), to1 - to0, height), (to0, 0))
    return out


def board():
    img = cleared(source('hero-board-2'))
    outline = Image.new('L', img.size)
    ImageDraw.Draw(outline).polygon(SKULL, fill=255)
    a = np.asarray(img).copy()
    skull = a.copy()
    skull[..., 3] = np.minimum(skull[..., 3], np.asarray(outline))
    skull = tight(Image.fromarray(skull))
    bell = tight(img.crop((640, 2468, 880, 2660)))

    # The frame without the skull: the beam goes on, and the leather is the lower edge upside down
    a[:TOP, 540:980] = 0
    # The beam to the left and to the right of the brackets is clean
    beam = slice(TOP - 6, 337)
    a[beam, 559:758] = a[beam, 1018:1217]
    a[beam, 758:957] = a[beam, 292:491]
    old, new = a[337:900, 430:1090].astype(float), a[2711 - 900 + 1:2711 - 337 + 1, 430:1090][::-1].astype(float)
    soft = Image.new('L', (660, 563))
    ImageDraw.Draw(soft).rectangle((60, -200, 600, 440), fill=255)
    soft = np.asarray(soft.filter(ImageFilter.GaussianBlur(28))).astype(float)[..., None] / 255
    a[337:900, 430:1090] = (old * (1 - soft) + new * soft).round().astype(np.uint8)
    frame = Image.fromarray(a).crop((LEFT, TOP, RIGHT, BOTTOM))

    # Corners stay in proportion, the long sides give way
    out, edge = Image.new('RGBA', (WIDE, ABOVE + HIGH)), 200
    small = round(edge * K)
    middle = frame.crop((0, edge, frame.width, frame.height - edge))
    out.paste(scaled(frame.crop((0, 0, frame.width, edge)), WIDE, small), (0, ABOVE))
    out.paste(scaled(middle, WIDE, HIGH - 2 * small), (0, ABOVE + small))
    out.paste(scaled(frame.crop((0, frame.height - edge, frame.width, frame.height)), WIDE, small), (0, ABOVE + HIGH - small))
    skull = scaled(skull, skull.width * SMALL, skull.height * SMALL)
    out.alpha_composite(skull, (round(WIDE / 2 - skull.width / 2), 0))
    crisp(out).save(OUT / 'hero-board.webp', quality=92, method=6)
    save(sized(bell, bell.width * SMALL), 'hero-bell')


def parts():
    img = cleared(source('hero-board-1'))
    get = lambda i: tight(cell(img, i, 5, 3))
    for i, school in enumerate(SCHOOLS):
        c = get(i)
        # Only the flat middle of the cloth gets longer
        w, side = c.width, 128
        save(crisp(lit(pulled(c, [(0, 0), (side, 64), (w - side, 416), (w, 480)], 110), 0.84)), f'hero-ribbon-{school}')
    c = get(3)
    # The velvet is dark, so red hearts can be seen on it
    c = lit(c, 0.5, lambda a: a[..., 0] > a[..., 1] + 40)
    save(crisp(pulled(c, [(0, 0), (150, 62), (217, 176), (237, 184), (304, 298), (c.width, 360)], 86)), 'hero-tray')
    save(sized(get(4), 168), 'hero-niche')
    for i, trait in enumerate([*TRAITS, 'off']):
        save(sized(get(5 + i), 34), f'hero-gem-{trait}')
    for i, name in enumerate(['strong', 'weak', 'perk']):
        c = get(10 + i)
        k = 46 / max(c.size)
        save(lit(sized(c, c.width * k, c.height * k), 1.3 if name == 'strong' else 1), f'hero-{name}')
    # The skull in the middle, and on both sides the same piece of the bar again and again
    c = get(13)
    k, wide = 0.36, 568
    half = c.width // 2
    small = lambda p: scaled(p, p.width * k, p.height * k)
    head, arms = small(c.crop((half - 46, 0, half + 46, c.height))), [small(c.crop((0, 0, half - 46, c.height))), small(c.crop((half + 46, 0, c.width, c.height)))]
    bar = Image.new('RGBA', (wide, head.height))
    for x in range(wide // 2, -arms[0].width, -arms[0].width):
        bar.paste(arms[0], (x - arms[0].width, 0))
    for x in range(wide // 2, wide, arms[1].width):
        bar.paste(arms[1], (x, 0))
    bar.paste(head, (wide // 2 - head.width // 2, 0))
    save(crisp(bar), 'hero-thorns')
    save(sized(get(14), 58), 'hero-ring')


if __name__ == '__main__':
    board()
    parts()
