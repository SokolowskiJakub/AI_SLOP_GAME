"""Puts the logo of the main menu on the cover, in place of the title drawn there.

Used by cut_menu.py. Needs Pillow and numpy.
"""
from PIL import Image, ImageFilter
import numpy as np

# On the sheet: the drawn title, the ends of its upper line, which is shorter and has slime of the vault on both sides, and the crown in front of it.
TITLE, UPPER, CROWN = (490, 70, 1765, 602), (650, 1600, 230), (1006, 556, 1232, 720)
# The finished picture: twice the size recommended by itch.io (630x500), and the logo on it.
SIZE, WIDTH, TOP = (1260, 1000), 690, 4
GRID = 4


def grown(mask, by):
    return np.array(Image.fromarray((mask * 255).astype('uint8')).filter(ImageFilter.MaxFilter(2 * by + 1))) > 127


def crown(img):
    """The gold of the crown with its dark edge."""
    a = np.array(img.crop(CROWN)).astype(int)
    gold = (a[..., 0] - a[..., 2] > 45) & (a[..., 0] > 70) & (a[..., 1] < a[..., 0] - 12)
    # Above the crown the feet of the letters are red and cream, so only the middle spike counts there
    top = 596 - CROWN[1]
    gold[:top, :100] = gold[:top, 126:] = False
    gold[:top] &= a[:top, :, 1] - a[:top, :, 2] > 25
    front = grown(gold, GRID)
    front[:top] &= a[:top, :, 2] < 110
    return Image.fromarray((front * 255).astype('uint8'))


def without_title(img):
    """The dark vault goes on behind the title: every hole gets the colour of what is around it."""
    a = np.array(img.crop(TITLE).resize(((TITLE[2] - TITLE[0]) // GRID, (TITLE[3] - TITLE[1]) // GRID), Image.BOX)).astype(float)
    hole = grown((a.max(2) > 78) | (a[..., 0] - a[..., 2] > 14), 3)
    left, right, bottom = ((v - TITLE[i]) // GRID for v, i in zip(UPPER, (0, 0, 1)))
    hole[:bottom, :left] = hole[:bottom, right:] = False
    known, fill = ~hole, np.where(hole[..., None], 0, a)
    weight = known.astype(float)
    # Every step the known colours spread by one pixel
    while (weight == 0).any():
        w, f = np.pad(weight, 1), np.pad(fill * weight[..., None], ((1, 1), (1, 1), (0, 0)))
        near = sum(np.roll(w, s, d) for s in (-1, 1) for d in (0, 1))[1:-1, 1:-1]
        color = sum(np.roll(f, s, d) for s in (-1, 1) for d in (0, 1))[1:-1, 1:-1]
        new = (weight == 0) & (near > 0)
        fill[new] = color[new] / near[new][:, None]
        weight[new] = 1
    size = (TITLE[2] - TITLE[0], TITLE[3] - TITLE[1])
    out = img.copy()
    mask = Image.fromarray((hole * 255).astype('uint8')).resize(size, Image.NEAREST)
    out.paste(Image.fromarray(fill.astype('uint8')).resize(size, Image.NEAREST), TITLE[:2], mask)
    return out


def cover(sheet, logo):
    front = crown(sheet)
    k = SIZE[0] / sheet.width
    img = without_title(sheet)
    img.paste(sheet.crop(CROWN), CROWN[:2], front)
    small = img.resize((SIZE[0], round(sheet.height * k)), Image.LANCZOS)
    # A soft shadow, so the letters do not melt into the vault
    logo = logo.convert('RGBa').resize((WIDTH, round(logo.height * WIDTH / logo.width)), Image.LANCZOS).convert('RGBA')
    cut = (small.height - SIZE[1]) // 2
    at = ((SIZE[0] - WIDTH) // 2, cut + TOP)
    shadow = Image.new('L', small.size)
    shadow.paste(logo.getchannel('A').point(lambda v: v * 0.8), (at[0], at[1] + 6))
    small.paste((6, 4, 10), (0, 0), shadow.filter(ImageFilter.GaussianBlur(9)))
    small.paste(logo, at, logo)
    box = tuple(round(v * k) for v in CROWN)
    over = sheet.crop(CROWN).resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS)
    small.paste(over, box[:2], front.resize(over.size, Image.LANCZOS))
    return small.crop((0, cut, SIZE[0], cut + SIZE[1]))
