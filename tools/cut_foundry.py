"""Cuts the people of the Foundry out of their sheets: six enemies, the two servants of the Bellfounder, the Bellfounder himself and the things they leave behind.
Frames of an enemy: standing, two more poses, wind-up, attack, stunned; whoever walks upright has eight frames of a walk after them (see src/art/poses.ts).
What glows in the dark goes into a second strip, as in cut_foes.py.

Usage: python tools/cut_foundry.py
Input: assets/gfx/sources/foes-3.png, foes-4.png, foes-5.png, walk-5.png, walk-6.png, bellfounder.png
Output: assets/gfx/characters/<name>.png and <name>-eyes.png, assets/gfx/bosses/founder.png and founder-eyes.png, assets/gfx/effects/*.png
Needs Pillow and numpy (pip install pillow numpy).
"""
import numpy as np
from PIL import Image

import cut_foes
from cut_characters import solid_parts, strip
from cut_foes import WALK_CELL, cleared, glow, runs
from sheet import DENSITY, GFX, outlined, shrink

ORDER = (0, 1, 2, 3, 4, 5)
# The third pose of a row is an attack and the fourth something of its own: they change places with the steps.
OWN = (0, 3, 4, 1, 2, 5)


def bright(least_red, green, most_blue, color):
    return lambda r, g, b: (r > least_red) & (g > green[0]) & (g < green[1]) & (b < most_blue), color


# name: sheet, row, height of the standing pose in world pixels, what glows and its colour, order of the cells, loose parts to keep
FOES = {
    'bellowsman': ('foes-3', 0, 25, None, OWN, 0.02),
    'casting-cold': ('foes-3', 2, 25, bright(120, (0, 90), 90, (255, 74, 48)), OWN, 0.03),
    'casting': ('foes-3', 1, 25, None, OWN, 0.03),
    'fallingbell': ('foes-3', 3, 30, bright(225, (170, 256), 140, (255, 206, 84)), ORDER, 0.012),
    'grinder': ('foes-4', 0, 27, None, ORDER, 0.03),
    'smith': ('foes-4', 1, 23, None, (0, 2, 4, 1, 3, 5), 0.03),
    'meltpot': ('foes-4', 2, 19, bright(225, (100, 256), 130, (255, 170, 60)), ORDER, 0.002),
    'apprentice': ('foes-5', 0, 19, bright(225, (105, 256), 215, (255, 190, 90)), ORDER, 0.006),
    'apprentice-cold': ('foes-5', 1, 0, None, ORDER, 0.04),
    'armless': ('foes-5', 2, 27, None, ORDER, 0.03),
    'headless': ('foes-5', 3, 0, bright(225, (130, 256), 170, (255, 176, 74)), ORDER, 0.03),
}
# Whoever has no height above is drawn in the scale of somebody else from the same sheet.
SCALED = {'apprentice-cold': 'apprentice', 'headless': 'armless'}
# A light behind goggles, in the slit of a mask or in an empty eye, in pixels of the sheet, for each of the first five poses.
cut_foes.SPARKS.update({
    'bellowsman': ((255, 176, 96), [[(357, 102), (390, 102)], [(739, 99), (770, 91)], [(1187, 155), (1218, 157)], [(1611, 170), (1639, 181)], [(1872, 107), (1903, 96)], []]),
    'grinder': ((255, 140, 60), [[(424, 104), (441, 103)], [(790, 118), (808, 117)], [(1143, 118), (1161, 117)], [(1511, 128), (1528, 124)], [(1893, 144), (1910, 146)], []]),
    'apprentice-cold': ((255, 74, 48), [[(461, 547), (503, 546)], [(842, 541), (882, 541)], [(1197, 543), (1237, 543)], [(1564, 583), (1604, 583)], [(1900, 532), (1938, 532)], []]),
    'casting': ((255, 246, 190), [[(361, 484), (391, 484)], [(750, 501), (780, 501)], [(1188, 547), (1214, 551)], [(1569, 528), (1598, 528)], [(1890, 486), (1914, 476)], []]),
    'casting-cold': ((255, 74, 48), [[(361, 853), (391, 853)], [(747, 870), (777, 870)], [(1188, 916), (1214, 920)], [(1570, 897), (1601, 897)], [(1890, 854), (1915, 842)], []]),
    'smith': ((255, 164, 74), [[(457, 501), (479, 501)], [(812, 528), (835, 528)], [(1159, 531), (1183, 531)], [(1518, 517), (1542, 517)], [], []]),
    'armless': ((255, 140, 66), [[(462, 822), (483, 822)], [(818, 826), (840, 826)], [(1178, 826), (1199, 826)], [(1471, 829), (1492, 822)], [(1961, 918), (1980, 926)], []]),
})
# Polished bronze shines like the hole in the chest, so it is looked for only around these places.
cut_foes.AROUND['headless'] = [[(474, 1263)], [(807, 1265)], [(1161, 1265)], [(1538, 1264)], [(1897, 1275)], [(2222, 1359)]]
# His eyes in the walk are small, and there is nothing red below his head.
cut_foes.SPECK['casting-cold'] = 6
cut_foes.UPPER['casting-cold'] = 0.25
# Molten metal and flames keep the colours of the drawing.
MOLTEN = ('meltpot', 'apprentice')
# Where a figure stands, in pixels of the sheet, when its feet say something else: a cart, an anvil or a hose lies next to them.
MIDDLES = {
    'grinder': [380, 725, 1080, 1445, 1790, 2170],
    'smith': [459, 767, 1105, 1487, 1865, 2230],
    'bellowsman': [355, 768, 1122, 1552, 1955, 2330],
}
# Those who stand on two feet; everybody else is put by the middle of the whole body.
cut_foes.GROUNDED = ('casting', 'casting-cold', 'armless', 'headless', 'apprentice', 'apprentice-cold')
# Sheet of the walk, its first row and where the figure stands in a cell; frames drawn as something else than a step are replaced by others.
WALKS = {
    'bellowsman': ('walk-5', 0, 355, {}), 'smith': ('walk-5', 2, 342, {0: 4}),
    'casting': ('walk-6', 0, 336, {}), 'casting-cold': ('walk-6', 2, 336, {}),
}
# Loose things from the last row of foes-4.png and their longer side in world pixels.
THINGS = [('dead-crucible', 24), ('metal-drop', 15), ('grindstone', 13), ('grindstone-rubble', 18), ('smith-mark', 13), ('torn-bellows', 20)]

# The Bellfounder: height of the bell with its mask in the first pose, in world pixels, and in pixels of the sheet.
FOUNDER, STANDS = 46, 316
FOUNDER_ROWS = 2
# Where he stands in each of his sixteen poses, in pixels of the sheet, and the two poses with sparks that the game draws on its own.
STAND_AT = [339, 1010, 1683, 2350, 357, 1040, 1630, 2338, 355, 985, 1684, 2342, 324, 1010, 1660, 2360]
SPARKING = (11, 12)
FOUNDER_GLOW = bright(238, (90, 256), 150, (255, 176, 74))


def figures(sheet, rows, cols):
    """The figures of a sheet, row by row: columns closest to each other are joined until as many are left as there should be."""
    solid = np.array(sheet.getchannel('A')) > 0
    out = []
    found = [r for r in runs(solid.sum(axis=1) > 2, 4) if r[1] - r[0] > 40]
    assert len(found) == rows, found
    for y0, y1 in found:
        parts = runs(solid[y0:y1].sum(axis=0) > 1, 4)
        while len(parts) > cols:
            i = min(range(len(parts) - 1), key=lambda k: parts[k + 1][0] - parts[k][1])
            parts[i:i + 2] = [(parts[i][0], parts[i + 1][1])]
        assert len(parts) == cols, parts
        out.append([(x0, y0, x1, y1) for x0, x1 in parts])
    return out


def finished(img, scale, shine, name, pose, corner=(0, 0), behind=0):
    """One frame with its outline, and what glows in it. behind: nothing glows to the left of this place."""
    small = shrink(img, scale, 40)
    light = glow(img, small, shine, name, pose, corner)
    light.paste((0, 0, 0, 0), (0, 0, behind, light.height))
    if name in MOLTEN:
        light = Image.composite(small, Image.new('RGBA', small.size), light.getchannel('A'))
    look = Image.new('RGBA', (small.width + 2, small.height + 2))
    look.paste(light, (1, 1))
    done = outlined(small)
    done.alpha_composite(look)
    return done, look


def walk(name, standing, scale, shine, eyes):
    """Eight frames that already stand in the same place of every cell, in the size of the standing pose. eyes: two lights, counted from the place where the figure stands and from the top of its head."""
    source, row, stands, swaps = WALKS[name]
    sheet, (w, h) = cleared(Image.open(GFX / f'sources/{source}.png')), WALK_CELL
    cells = [sheet.crop(((i % 4) * w, (row + i // 4) * h, (i % 4 + 1) * w, (row + i // 4 + 1) * h)) for i in range(8)]
    cells = [solid_parts(cells[swaps.get(i, i)], 0.02, False) for i in range(8)]
    top = [c.getbbox()[1] for c in cells]
    ground = [max(c.getbbox()[3] for c in cells[k:k + 4]) for k in (0, 4)]
    ratio = scale * standing / max(ground[i // 4] - t for i, t in enumerate(top))
    out = []
    for i, c in enumerate(cells):
        x0, y0, x1, _ = c.getbbox()
        done, look = finished(c.crop((x0, y0, x1, ground[i // 4])), ratio, shine, name, 6, behind=round((stands - x0) * ratio))
        if eyes:
            color, places = eyes
            for ex, ey in places:
                at = round((stands - x0) * ratio + ex * scale) + 1, round(ey * scale) + 1
                done.putpixel(at, (*color, 255))
                look.putpixel(at, (*color, 255))
        out.append((done, look, (stands - x0) * ratio + 1))
    return out


def recoloured(step, model, color):
    """A frame with the lights of another one, in the given colour."""
    (done, _, x), (cold, eyes, cx) = step, model
    look = Image.new('RGBA', done.size)
    look.paste(Image.new('RGBA', eyes.size, (*color, 255)), (round(x - cx), done.height - cold.height), eyes)
    done.alpha_composite(look)
    return done, look, x


def save(done, folder, name, rows=1):
    """Two strips: the drawing and what glows in it."""
    half = max(max(x, img.width - x) for img, _, x in done)
    for suffix, frames in (('', [(img, x) for img, _, x in done]), ('-eyes', [(look, x) for _, look, x in done])):
        out = strip(frames, half)
        if rows > 1:
            w, whole = out.width // rows, Image.new('RGBA', (out.width // rows, out.height * rows))
            for r in range(rows):
                whole.paste(out.crop((r * w, 0, (r + 1) * w, out.height)), (0, r * out.height))
            out = whole
        out.save(GFX / f'{folder}/{name}{suffix}.png', optimize=True)
    print(name, out.size, len(done))


def poses_of(sheet, boxes, share):
    """Every figure without sparks and motion lines, and the place of its corner on the sheet."""
    out = []
    for box in boxes:
        whole = solid_parts(sheet.crop(box), share, False)
        edge = whole.getbbox()
        out.append((whole.crop(edge), (box[0] + edge[0], box[1] + edge[1])))
    return out


def main():
    sheets = {n: cleared(Image.open(GFX / f'sources/{n}.png')) for n in ('foes-3', 'foes-4', 'foes-5')}
    found = {n: figures(s, 4, 6) for n, s in sheets.items()}
    scales = {}
    for name, (source, row, height, shine, order, share) in FOES.items():
        poses = poses_of(sheets[source], found[source][row], share)
        scale = scales[name] = scales[SCALED[name]] if name in SCALED else height * DENSITY / poses[0][0].height
        done = []
        for i in order:
            img, corner = poses[i]
            # The stunned have their eyes closed
            small, look = finished(img, scale, None if (i == 5 and name != 'headless') or name == 'casting-cold' else shine, name, i, corner)
            x = MIDDLES[name][i] - corner[0] if name in MIDDLES else cut_foes.middle_of(img, name)
            done.append((small, look, x * scale + 1))
        if name in WALKS:
            if not (GFX / f'sources/{WALKS[name][0]}.png').exists():
                print(name, 'waits for', WALKS[name][0])
                continue
            color, places = cut_foes.SPARKS.get(name, (None, [[]]))
            (_, (left, top)), middle = poses[0], MIDDLES.get(name, [0])[0]
            # The casting turns its head while it walks. Its eyes are found when it is cold, and are in the same places when it is hot.
            steps = walk(name, poses[0][0].height, scale, shine, color and name not in ('casting', 'casting-cold') and (color, [(x - middle, y - top) for x, y in places[0]]))
            if name == 'casting':
                steps = [recoloured(step, model, color) for step, model in zip(steps, last)]
            last = steps
            done += steps
        save(done, 'characters', name)
    for (name, size), box in zip(THINGS, found['foes-4'][3]):
        img = sheets['foes-4'].crop(box)
        img = img.crop(img.getbbox())
        outlined(shrink(img, size * DENSITY / max(img.size), 32)).save(GFX / f'effects/{name}.png', optimize=True)

    sheet = cleared(Image.open(GFX / 'sources/bellfounder.png'))
    scale, done = FOUNDER * DENSITY / STANDS, []
    for i, (img, corner) in enumerate(p for r, row in enumerate(figures(sheet, 4, 4)) for j, box in enumerate(row) for p in poses_of(sheet, [box], 0.03 if r * 4 + j in SPARKING else 0.004)):
        small, look = finished(img, scale, FOUNDER_GLOW, 'founder', i, corner)
        done.append((small, look, (STAND_AT[i] - corner[0]) * scale + 1))
    save(done, 'bosses', 'founder', FOUNDER_ROWS)


if __name__ == '__main__':
    main()
