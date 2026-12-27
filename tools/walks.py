"""Frames of the walk of enemies on two legs from the sheets walk-1.png to walk-3.png (4x4 cells, two enemies each), drawn by Gemini over the guides walk-*-poses.png.

Used by cut_characters.py. Needs Pillow and numpy. Places on these sheets are counted from the upper left corner of the head, as in runs.py.
"""
import numpy as np
from PIL import Image, ImageDraw

from runs import BOX, FRAMES, cut_cells, framed, placed, reduced
from sheet import GFX, quantized

# Sheet and half of it, the middles of the eyes; dark: the drawn eyes lie in shadow and are painted over, so that only the glowing dots stay.
SHEETS = {
    'skeleton': dict(at=('walk-1', 0), eyes=[(51, 58), (84, 58)], dark=9),
    'host': dict(at=('walk-1', 1), eyes=[(46, 56), (80, 56)], dark=9),
    'cultist': dict(at=('walk-2', 0), eyes=[(71, 77), (106, 77)], dark=11),
    'spitter': dict(at=('walk-2', 1), eyes=[(53, 57), (94, 57)]),
    'knight': dict(at=('walk-3', 0), eyes=[(54, 68), (83, 68)]),
    'toller': dict(at=('walk-3', 1), eyes=[(64, 74), (100, 74)]),
}
# Room to the left of the head and the size of a frame in finished pixels.
LEFT, WIDTH = 24, 76

LATER = (4, 5, 6, 7)
# Mistakes of the sheets, repaired with parts of other frames. Frame: (its lower half, its upper body, the height where they meet,
# polygons of the upper body below that line, polygons of the lower half that go away).
FAR_ARM = [(62, 100), (170, 100), (170, 216), (62, 216)]
PARTS = {
    # A standing pose instead of a step
    'skeleton': {0: (4, 7, 172, [[(-16, 100), (14, 100), (14, 226), (-22, 226)], FAR_ARM], [[(57, 150), (120, 150), (120, 206), (57, 206)]])},
    'host': {0: (0, 7, 186, [[(-8, 180), (28, 180), (28, 226), (-8, 226)], FAR_ARM], [[(-140, 0), (-34, 0), (-34, 242), (-140, 242)], [(62, 100), (190, 100), (190, 216), (62, 216)]])},
    'toller': {3: (7, 7, 0, [], [])},
    # The visor has another colour in the second row
    'knight': {0: (4, 1, 110, [], []), **{i: (i, 1, 110, [], []) for i in LATER}},
}
# Frames in which the wrong leg is in front: the one closer to the viewer should be lighter. Polygons: legs to darken and legs to lighten.
LEGS = {
    'skeleton': {0: ([[(-90, 206), (22, 206), (22, 310), (-90, 310)]], [[(34, 206), (130, 206), (130, 310), (34, 310)]])},
    'host': {i: ([[(-90, 214), (edge, 214), (edge, 310), (-90, 310)]], [[(edge, 226), (120, 226), (120, 310), (edge, 310)]]) for i, edge in ((0, 14), (1, 6))},
    'spitter': {4: ([[(44, 236), (130, 236), (130, 330), (44, 330)]], [[(-60, 250), (42, 250), (42, 330), (-60, 330)]])},
    'knight': {0: ([[(-60, 263), (0, 265), (45, 283), (45, 330), (-60, 330)]], [[(46, 285), (92, 300), (130, 301), (130, 330), (46, 330)]])},
}
SHADE = 0.68


def polygons(points, size):
    mask = Image.new('L', size)
    for p in points:
        ImageDraw.Draw(mask).polygon(placed(p), fill=255)
    return mask


def frame(cells, corners, name, i):
    """A frame of the walk in BOX around the head, without its mistakes."""
    lower, upper, belt, keep, drop = PARTS.get(name, {}).get(i, (i, i, 0, [], []))
    out = framed(cells[lower], corners[lower])
    size, empty = out.size, Image.new('RGBA', out.size)
    if belt:
        above = [(BOX[0], BOX[1]), (BOX[2], BOX[1]), (BOX[2], belt), (BOX[0], belt)]
        out = Image.composite(empty, out, polygons([above, *drop], size))
        out.alpha_composite(Image.composite(framed(cells[upper], corners[upper]), empty, polygons([above, *keep], size)))
    for points, factor in zip(LEGS.get(name, {}).get(i, ()), (SHADE, 1 / SHADE)):
        # The dark outline stays as it is
        lit = out.point([min(255, round(v * factor)) if v > 45 else v for v in range(256)] * 3 + list(range(256)))
        out = Image.composite(lit, out, polygons(points, size))
    return out


def paints(img):
    """Pixels of clothes, skin and armour: no outlines, no glow."""
    a = np.asarray(img.convert('RGBA')).astype(float)
    light = a[..., :3].max(axis=2)
    glow = (a[..., 0] > 170) & (a[..., 1] > 140) & (a[..., 2] < 140)
    return a, (a[..., 3] > 0) & (light > 50) & ~glow


def matched(img, model):
    """The colours moved to those of the standing pose, because the sheets differ a little from each other and between their rows."""
    a, on = paints(img)
    b, there = paints(model)
    factor = np.clip(b[there][:, :3].mean(axis=0) / a[on][:, :3].mean(axis=0), 0.7, 1.45)
    a[on, :3] = np.clip(a[on, :3] * factor, 0, 255)
    return Image.fromarray(a.round().astype('uint8'), 'RGBA')


def head(img, rows):
    """The left edge and the width of the head in the upper rows."""
    box = img.crop((0, 0, img.width, rows)).getbbox()
    return box[0], box[2] - box[0]


def walk_frames(name, model, middle, scale, color, colors=48):
    """Eight frames without outlines, each as (picture, x of the middle, layer with the eyes). model: the standing pose of the old sheet, middle: where it stands, scale: its finished size."""
    look = SHEETS[name]
    cells, corners = cut_cells(look['at'][0], look['at'][1], name)
    left, wide = head(model, 42)
    new = framed(cells[1], corners[1]).crop((-BOX[0], -BOX[1], -BOX[0] + 400, -BOX[1] + 60)).getbbox()
    # The head is as big as in the standing pose, and in the same place over the feet
    ratio = scale * wide / (new[2] - new[0])
    x = LEFT + (middle - left) * scale
    ground = max(c.getbbox()[3] for c in cells)
    height = round((ground - min(y for _, y in corners)) * ratio) + 2
    strip, looks = Image.new('RGBa', (WIDTH * FRAMES, height)), []
    for i in range(FRAMES):
        img = matched(frame(cells, corners, name, i), model)
        if 'dark' in look:
            for ex, ey in look['eyes']:
                r = look['dark']
                img.paste((14, 9, 20, 255), (ex - r - BOX[0], ey - r - BOX[1], ex + r - BOX[0], ey + r - BOX[1]))
        # The head goes up and down with the lower half of the frame
        base = PARTS.get(name, {}).get(i, (i,))[0]
        top = height - round((ground - corners[base][1]) * ratio)
        strip.paste(reduced(img, -BOX[0] - LEFT / ratio, -BOX[1] - top / ratio, (WIDTH, height), ratio), (i * WIDTH, 0))
        layer = Image.new('RGBA', (WIDTH, height))
        for ex, ey in look['eyes']:
            px, py = round(LEFT + ex * ratio - 0.5), round(top + ey * ratio - 0.5)
            for k in range(1 if name == 'knight' else 4):
                layer.putpixel((px + k % 2, py + k // 2), (*color, 255))
        looks.append(layer)
    strip = quantized(strip.convert('RGBA'), colors)
    print(f'  {name}: one pixel of the sheet is {ratio:.3f}, height {height}')
    return [(strip.crop((i * WIDTH, 0, (i + 1) * WIDTH, height)), x, looks[i]) for i in range(FRAMES)]
