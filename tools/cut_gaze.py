"""Cuts the magic of the Sleeper out of two Gemini sheets on green: the eye in the floor, the beam and its end, cracks and eruptions.

Usage: python tools/cut_gaze.py [folder with the sheets]
Input: assets/gfx/sources/gaze.png (4x4 grid) and gaze-beam.png (4 strips)   Output: assets/gfx/effects/{gaze,rift}-*.png
Needs Pillow and numpy (pip install pillow numpy).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from sheet import DENSITY, GFX, shrink

OUT = GFX / 'effects'
SIDE = 4
# Strip: cells of the sheet, size in world pixels, what is measured, and what stays in place: the middle or the bottom edge.
STRIPS = {
    'gaze-eye': ((0, 1, 2), 43, 'width', 'middle'),
    'gaze-iris': ((3,), 15, 'width', 'middle'),
    'gaze-hit': ((4, 5, 6, 7), 27, 'width', 'middle'),
    'rift-crack': ((8, 9, 10, 11), 40, 'width', 'middle'),
    'rift-burst': ((12, 13, 14, 15), 42, 'height', 'bottom'),
}
# Where the ground begins under the eruption, as a share of the cell.
GROUND = 0.75
# Thickness of the beam with its flames, and the shortest and longest piece that may be repeated, in world pixels.
BEAM, PIECE = 15, (48, 80)


def ungreen(img):
    """Removes the green background and the green tint it leaves on the edges."""
    a = np.array(img.convert('RGBA')).astype(int)
    strongest = np.maximum(a[..., 0], a[..., 2])
    a[..., 3] = np.where(a[..., 1] - strongest > 50, 0, 255)
    a[..., 1] = np.minimum(a[..., 1], strongest)
    a[a[..., 3] == 0] = 0
    return Image.fromarray(a.astype('uint8'))


def magic_only(img, top=0.0):
    """Below the given height only violet and white stay: the sheet has a wall behind the flashes and a floor under the crystals."""
    a = np.array(img).astype(int)
    stone = a[..., 0] - a[..., 1] < 9
    stone[a[..., :3].min(axis=2) > 200] = False
    stone[:round(top * img.height)] = False
    a[stone] = 0
    return Image.fromarray(a.astype('uint8'))


def violet_smoke(img):
    """The smoke was half transparent, so the green showed through and left it grey."""
    a = np.array(img).astype(int)
    grey = (a[..., 3] > 0) & (a[..., 0] - a[..., 1] < 6) & (a[..., 1] > 95)
    a[grey, 0] = a[grey, 0] * 106 // 100
    a[grey, 1] = a[grey, 1] * 76 // 100
    a[grey, 2] = a[grey, 2] * 118 // 100
    return Image.fromarray(a.clip(0, 255).astype('uint8'))


def strips(sheet):
    w, h = sheet.width / SIDE, sheet.height / SIDE
    for name, (cells, size, measure, hold) in STRIPS.items():
        imgs = [ungreen(sheet.crop((round(i % SIDE * w), round(i // SIDE * h), round((i % SIDE + 1) * w), round((i // SIDE + 1) * h)))) for i in cells]
        if name == 'gaze-hit' or name == 'rift-burst':
            imgs = [magic_only(i, GROUND if name == 'rift-burst' else 0) for i in imgs]
        if name == 'rift-burst':
            imgs = [violet_smoke(i) for i in imgs]
        imgs = [i.crop(i.getbbox()) for i in imgs]
        scale = size * DENSITY / max(getattr(i, measure) for i in imgs)
        frames = [shrink(i, scale) for i in imgs]
        fw, fh = max(f.width for f in frames) + 2, max(f.height for f in frames) + 2
        out = Image.new('RGBA', (fw * len(frames), fh))
        for n, f in enumerate(frames):
            out.paste(f, (n * fw + (fw - f.width) // 2, fh - f.height if hold == 'bottom' else (fh - f.height) // 2))
        yield name, out


def beam(sheet):
    """Four pieces of the same length whose ends fit together, so the beam can be as long as needed."""
    rows = []
    for i in range(SIDE):
        row = ungreen(sheet.crop((0, round(i * sheet.height / SIDE), sheet.width, round((i + 1) * sheet.height / SIDE))))
        rows.append(row.crop((0, row.getbbox()[1], row.width, row.getbbox()[3])))
    scale = BEAM * DENSITY / max(r.height for r in rows)
    rows = [shrink(r, scale) for r in rows]
    h = max(r.height for r in rows)
    px = []
    for r in rows:  # the white core stays on one line
        a = np.array(r).astype(int)
        light = (a[..., :3].sum(axis=2) * (a[..., 3] > 0)).sum(axis=1).astype(float) ** 4
        core = round(float((light * np.arange(r.height)).sum() / light.sum()))
        room = np.zeros((2 * h, r.width, 4), int)
        room[h - core:h - core + r.height] = a
        px.append(room)
    seam = lambda a, x, n: np.abs(a[:, x:x + 4] - a[:, x + n:x + n + 4]).sum()
    best = None
    for n in range(PIECE[0] * DENSITY, min(PIECE[1] * DENSITY, px[0].shape[1] - 8)):
        starts = [min(range(2, a.shape[1] - n - 4), key=lambda x: seam(a, x, n)) for a in px]
        cost = sum(seam(a, x, n) for a, x in zip(px, starts))
        if best is None or cost < best[0]:
            best = cost, n, starts
    _, n, starts = best
    used = np.where(sum(a[..., 3].sum(axis=1) for a in px) > 0)[0]
    half = max(h - used[0], used[-1] - h + 1)
    out = np.concatenate([a[h - half:h + half, x:x + n] for a, x in zip(px, starts)], axis=1)
    return Image.fromarray(out.astype('uint8'))


def main():
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else GFX / 'sources'
    done = dict(strips(Image.open(source / 'gaze.png').convert('RGB')))
    done['gaze-beam'] = beam(Image.open(source / 'gaze-beam.png').convert('RGB'))
    for name, img in done.items():
        img.save(OUT / f'{name}.png', optimize=True)
        print(f'{name}: {img.width}x{img.height}')


if __name__ == '__main__':
    main()
