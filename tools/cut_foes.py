"""Cuts the eight enemies that joined later, their walk and the things they throw out of the sheets foes-1.png, foes-2.png and walk-4.png.
Frames of an enemy: standing, two steps or beats of the wings, wind-up, attack, stunned; the Lamplighter and the Anchorman have other poses in place of the steps and eight frames of a walk at the end.
What glows in the dark goes into a second strip, as in cut_characters.py.

Usage: python tools/cut_foes.py
Input: assets/gfx/sources/foes-1.png, foes-2.png, walk-4.png   Output: assets/gfx/characters/<name>.png, <name>-eyes.png and assets/gfx/effects/{boneball,bone-rubble,anchor,page,broken-lantern,silence}.png
The anchor in the game is a newer one, from draw_anchor.py, so run that afterwards.
Needs Pillow and numpy (pip install pillow numpy).
"""
import numpy as np
from PIL import Image

from cut_characters import solid_parts, strip
from sheet import DENSITY, GFX, outlined, shrink

PINK = 60
# Dark outlines keep a little of the pink behind them; more of it than this is taken away.
FRINGE = 6

# How to find what glows: a test of the pixels of the sheet, and the colour it gets in the game.
SIX = (0, 1, 2, 3, 4, 5)
# name: (sheet, row, height of the standing pose in world pixels, what glows, order of the cells)
FOES = {
    'flyingbook': ('foes-1', 0, 13, (lambda r, g, b: (r > 215) & (g > 140) & (b < 170), (255, 206, 70)), SIX),
    'librarian': ('foes-1', 1, 24, (lambda r, g, b: (g > 215) & (g - r > 35), (190, 255, 205)), SIX),
    'mourner': ('foes-1', 2, 25, None, SIX),
    'tombmoth': ('foes-1', 3, 16, (lambda r, g, b: (r > 215) & (g > 60) & (r - g > 60) & (b < 110), (255, 128, 52)), SIX),
    'jellyfish': ('foes-1', 4, 19, (lambda r, g, b: (r > 150) & (g > 212) & (b > 235), (214, 250, 255)), SIX),
    'anchorman': ('foes-2', 0, 25, (lambda r, g, b: (g - r > 14) & (g > 95), (150, 240, 180)), (0, 2, 3, 1, 4, 5)),
    'lamplighter': ('foes-2', 1, 27, (lambda r, g, b: (r > 235) & (g > 105) & (r - b > 110), (255, 190, 84)), (0, 2, 3, 1, 4, 5)),
    'boneroller': ('foes-2', 2, 15, (lambda r, g, b: (r > 145) & (g < 90) & (b < 90) & (r - g > 85), (255, 74, 58)), SIX),
}
# Only this much of the height of a pose is searched: seaweed is as green as the window of the helmet.
UPPER = {'anchorman': 0.42, 'librarian': 0.3}
# Of these only the biggest spot glows.
ONE = ('anchorman',)
# Specks of light smaller than this are left out.
SPECK = {'jellyfish': 260}
# Pages and golden corners are as yellow as the eyes of the book, so its eyes are looked for only around these places of the sheet.
AROUND = {'flyingbook': [[(415, 144), (511, 179)], [(856, 170)], [(1116, 141)], [(1517, 117)], [], []]}
REACH = 26
# Two sparks drawn by hand: in the black holes of the Mourner, who has nothing behind her hands, and in the throat of the book.
SPARKS = {
    'mourner': ((214, 232, 255), [[], [(828, 710)], [(1157, 704), (1180, 700)], [(1526, 704), (1547, 702)], [(1915, 752), (1939, 754)], []]),
    'flyingbook': ((255, 150, 60), [[], [], [], [], [(1846, 122), (1846, 152)], []]),
}
# Where a figure stands, in pixels of the sheet, when the middle of its feet says something else: a lantern or an anchor lies next to them.
MIDDLES = {
    'anchorman': [440, 826, 1129, 1532, 1820, 2189],
    'lamplighter': [424, 806, 1118, 1519, 1822, 2180],
}
# Those who stand on the ground; everybody else is put by the middle of the whole body.
GROUNDED = ('mourner', 'anchorman', 'lamplighter')
# Loose parts to keep, as a share of the biggest one.
LOOSE = {'mourner': 0.9, 'jellyfish': 0.9, 'lamplighter': 0.004, 'anchorman': 0.01}
# Rows of walk-4.png and where the figure stands in a cell.
WALKS = {'anchorman': (0, 325), 'lamplighter': (2, 330)}
WALK_CELL = (672, 378)
# The two sheets differ a little in colour: factors for a part of every cell, from one edge to the other.
TONES = {'anchorman': [((0, 400), (1.07, 1.08, 1.03)), ((400, 672), (1.04, 1.17, 1.09))], 'lamplighter': [((0, 400), (1.03, 1.05, 1.03))]}
# Loose things of the last row of foes-2.png: name and the longer side in world pixels.
THINGS = ['boneball', 'bone-rubble', 'anchor', 'page', 'broken-lantern', 'silence']
SIZES = {'boneball': 17, 'bone-rubble': 26, 'anchor': 20, 'page': 11, 'broken-lantern': 17, 'silence': 64}


def cleared(img):
    """Transparent background and no pink fringe."""
    a = np.array(img.convert('RGBA')).astype(int)
    pink = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    for c in (0, 2):
        a[..., c] -= np.maximum(0, pink - FRINGE)
    a[pink > PINK] = 0
    return Image.fromarray(a.astype('uint8'), 'RGBA')


def runs(line, gap):
    """Parts of a line that hold anything, joined when the gap between them is smaller than this."""
    out, start = [], None
    for i, on in enumerate([*line, False]):
        if on and start is None:
            start = i
        elif not on and start is not None:
            if out and start - out[-1][1] < gap:
                out[-1] = (out[-1][0], i)
            else:
                out.append((start, i))
            start = None
    return out


def boxes(sheet):
    """The figures of a sheet, row by row. They do not lie on an even grid, so the empty space between them decides."""
    solid = np.array(sheet.getchannel('A')) > 0
    rows = [r for r in runs(solid.sum(axis=1) > 2, 6) if r[1] - r[0] > 40]
    return [[(x0, y0, x1, y1) for x0, x1 in runs(solid[y0:y1].sum(axis=0) > 1, 14)] for y0, y1 in rows]


def parts(on):
    """Spots of pixels that touch each other."""
    left, out = {(y, x) for y, x in zip(*np.where(on))}, []
    while left:
        todo, spot = [left.pop()], []
        while todo:
            y, x = todo.pop()
            spot.append((y, x))
            for q in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if q in left:
                    left.remove(q)
                    todo.append(q)
        out.append(spot)
    return out


def glow(img, small, shine, name='', pose=0, corner=(0, 0)):
    """What glows in a pose, in the size of the finished frame; corner: where the pose lies on the sheet."""
    out = np.zeros((small.height, small.width, 4), 'uint8')
    if shine:
        test, color = shine
        a = np.array(img).astype(int)
        on = test(a[..., 0], a[..., 1], a[..., 2]) & (a[..., 3] > 0)
        on[round(img.height * UPPER.get(name, 1)):] = False
        if name in AROUND:
            y, x = np.ogrid[:img.height, :img.width]
            on &= np.any([np.hypot(x + corner[0] - cx, y + corner[1] - cy) < REACH for cx, cy in AROUND[name][pose]] or [np.zeros(on.shape, bool)], axis=0)
        k = small.width / img.width
        spots = sorted(parts(on), key=len, reverse=True)[:1 if name in ONE else None]
        for spot in spots:
            if len(spot) <= SPECK.get(name, 24):
                continue
            ys, xs = np.array(spot).T
            # Eyes smaller than a pixel of the game still have to be seen
            if len(spot) * k * k < 4:
                x, y = round(xs.mean() * k - 0.5), round(ys.mean() * k - 0.5)
                out[max(0, y):y + 2, max(0, x):x + (1 if len(spot) * k * k < 1.5 else 2)] = (*color, 255)
            else:
                one = np.zeros(on.shape, 'uint8')
                one[ys, xs] = 255
                out[np.array(Image.fromarray(one).resize(small.size, Image.BOX)) > 95] = (*color, 255)
    color, places = SPARKS.get(name, (None, [[]] * 6))
    for x, y in places[pose] if pose < 6 else []:
        k = small.width / img.width
        out[round((y - corner[1]) * k), round((x - corner[0]) * k)] = (*color, 255)
    return Image.fromarray(out, 'RGBA')


def finished(img, scale, shine, *where):
    """One frame with its outline, and what glows in it."""
    small = shrink(img, scale, 40)
    look = Image.new('RGBA', (small.width + 2, small.height + 2))
    look.paste(glow(img, small, shine, *where), (1, 1))
    done = outlined(small)
    done.alpha_composite(look)
    return done, look


def middle_of(img, name):
    a = np.array(img.getchannel('A')) > 0
    if name in GROUNDED:
        feet = np.where(a[round(img.height * 0.93):].any(axis=0))[0]
        return (feet[0] + feet[-1]) / 2
    columns = a.sum(axis=0)
    return (columns * np.arange(img.width)).sum() / columns.sum()


def toned(img, tones):
    a = np.array(img).astype(float)
    for (x0, x1), factors in tones:
        a[:, x0:x1, :3] = np.clip(a[:, x0:x1, :3] * factors, 0, 255)
    return Image.fromarray(a.round().astype('uint8'), 'RGBA')


def walk(name, height_in_sheet, scale, shine):
    """Eight frames that already stand in the same place of every cell, only a little bigger or smaller than the figures of the other sheet."""
    sheet = cleared(Image.open(GFX / 'sources/walk-4.png'))
    row, stands = WALKS[name]
    w, h = WALK_CELL
    cells = [sheet.crop(((i % 4) * w, (row + i // 4) * h, (i % 4 + 1) * w, (row + i // 4 + 1) * h)) for i in range(8)]
    cells = [toned(solid_parts(c, 0.02, False), TONES[name]) for c in cells]
    first = cells[0].getbbox()
    ratio = scale * height_in_sheet / (first[3] - first[1])
    ground = max(c.getbbox()[3] for c in cells)
    out = []
    for c in cells:
        x0, y0, x1, _ = c.getbbox()
        # Everybody shares the ground, so the head goes up and down with the steps
        done, look = finished(c.crop((x0, y0, x1, ground)), ratio, shine, name, 6)
        out.append((done, look, (stands - x0) * ratio + 1))
    return out


def main():
    sheets = {n: cleared(Image.open(GFX / f'sources/{n}.png')) for n in ('foes-1', 'foes-2')}
    found = {n: boxes(s) for n, s in sheets.items()}
    for name, (source, row, height, shine, order) in FOES.items():
        cells = found[source][row]
        assert len(cells) == 6, (name, cells)
        poses = [sheets[source].crop(box) for box in cells]
        # The air above and below a pose stays outside of it
        poses = [solid_parts(p, LOOSE.get(name, 0.02), False) for p in poses]
        edges = [p.getbbox() for p in poses]
        poses = [p.crop(b) for p, b in zip(poses, edges)]
        scale = height * DENSITY / poses[0].height
        done = []
        for i in order:
            corner = (cells[i][0] + edges[i][0], cells[i][1] + edges[i][1])
            # The stunned have their eyes closed
            img, look = finished(poses[i], scale, None if i == 5 else shine, name, i, corner)
            x = (MIDDLES[name][i] - cells[i][0] - edges[i][0]) if name in MIDDLES else middle_of(poses[i], name)
            done.append((img, look, x * scale + 1))
        if name in WALKS:
            done += walk(name, poses[0].height, scale, shine)
        half = max(max(x, img.width - x) for img, _, x in done)
        frames = strip([(img, x) for img, _, x in done], half)
        frames.save(GFX / f'characters/{name}.png', optimize=True)
        strip([(look, x) for _, look, x in done], half).save(GFX / f'characters/{name}-eyes.png', optimize=True)
        print(name, frames.size, len(done))
    for name, box in zip(THINGS, found['foes-2'][3]):
        img = sheets['foes-2'].crop(box)
        img = img.crop(img.getbbox())
        outlined(shrink(img, SIZES[name] * DENSITY / max(img.size), 32)).save(GFX / f'effects/{name}.png', optimize=True)


if __name__ == '__main__':
    main()
