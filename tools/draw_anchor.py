"""Draws the anchor of the Anchorman, which begins with the links of its own chain, so that both have one thickness.

Usage: python tools/draw_anchor.py [sheet.png]   (after cut_foes.py, which cuts an older one; the sheet shows it on the chain, 12 times bigger)
Input: assets/gfx/effects/rust-chain.png   Output: assets/gfx/effects/anchor.png
Needs Pillow (pip install pillow).
"""
import math, sys
from PIL import Image
CHAIN = Image.open('assets/gfx/effects/rust-chain.png').convert('RGBA')
INK = (11, 9, 16, 255)
RAMP = [(50, 18, 18), (67, 26, 23), (90, 42, 33), (113, 60, 43), (130, 73, 51), (146, 87, 60), (173, 122, 90)]
W, H, MID, X0 = 50, 31, 15, 12   # X0: where the ring begins, on the last link


def seg(px, py, ax, ay, bx, by):
    t = max(0, min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
    return px - ax - t * (bx - ax), py - ay - t * (by - ay), t


def parts(x, y):
    """Every part near this pixel: how far from its axis, in radii, and which way."""
    out = []
    dx, dy, _ = seg(x, y, X0 + 9, MID, X0 + 31, MID); out.append((dx, dy, 2.1, 1))                       # shank
    dx, dy, t = seg(x, y, X0 + 13, MID - 8, X0 + 13, MID + 8); out.append((dx, dy, 1.9 if .1 < t < .9 else 2.5, 2))  # stock with knobs
    cx, cy, r = X0 + 20.5, MID, 11.2                                                                       # arms: an arc around the shank
    a = max(-1.25, min(1.25, math.atan2(y - cy, x - cx))); ax, ay = cx + r * math.cos(a), cy + r * math.sin(a)
    out.append((x - ax, y - ay, 2.7 - .8 * abs(a) / 1.25, 1))
    for s in (-1, 1):                                                                                      # flukes: broad where they meet the arm, sharp behind
        tx, ty = cx + r * math.cos(1.2), cy + s * r * math.sin(1.2)
        dx, dy, t = seg(x, y, tx + 3.2, ty - s * .6, tx - 5.2, ty + s * .4); out.append((dx, dy, 2.9 * (1 - t) + .6, 2))
    rx, ry = X0 + 5, MID; d = math.hypot(x - rx, y - ry) or 1e-6                                          # ring, as high as a link
    k = (d - 4.1) / d
    if d > 1: out.append(((x - rx) * k, (y - ry) * k, 1.55, 3))
    return out


img = Image.new('RGBA', (W, H)); solid = {}
for y in range(H):
    for x in range(W):
        best = None
        for dx, dy, r, z in parts(x, y):
            q = math.hypot(dx, dy) / r
            if q <= 1 and (best is None or z - q * .5 > best[0]): best = (z - q * .5, dx / r, dy / r, q)
        if not best: continue
        _, nx, ny, q = best
        light = .5 - .52 * ny - .22 * nx + .18 * (1 - q)
        # Rust in patches, always the same
        light += (((x * 7 + y * 13) ^ (x * 3 + y * 5)) % 7 - 3) * .025
        solid[x, y] = (*RAMP[max(0, min(6, round(light * 6)))], 255)
for (x, y), c in solid.items(): img.putpixel((x, y), c)
for y in range(H):
    for x in range(W):
        if (x, y) not in solid and any((x + i, y + j) in solid for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): img.putpixel((x, y), INK)
# The chain: the end of one link and the whole next one, which goes through the ring
link = CHAIN.copy()
for x in range(10, 15):
    for y in (0, 1, 2, 3, 8, 9, 10, 11): link.putpixel((x, y), INK if y in (3, 8) and x < 13 else (0, 0, 0, 0))
out = Image.new('RGBA', (W, H)); out.alpha_composite(link, (0, MID - 6)); full = out.copy(); full.alpha_composite(img)
# The far half of the ring lies over the link, the near one under it
for x in range(X0 - 3, X0 + 4):
    for y in range(MID - 2, MID + 2):
        p = CHAIN.getpixel((min(14, x), y - MID + 6)) if x < 15 else (0, 0, 0, 0)
        if x <= X0 + 2 and 4 <= y - MID + 6 <= 7 and p[3]: full.putpixel((x, y), CHAIN.getpixel((min(9, x), y - MID + 6)))
box = full.getbbox(); half = max(MID - box[1], box[3] - MID)
full = full.crop((0, MID - half, box[2], MID + half)); print(full.size); full.save('assets/gfx/effects/anchor.png')
if len(sys.argv) > 1:
    s = Image.new('RGBA', (110, 34), (40, 50, 70, 255))
    y = 17 - full.height // 2
    for i in range(3): s.alpha_composite(CHAIN, (4 + i * 15, 17 - 6))
    s.alpha_composite(full, (49, y)); s.resize((1320, 408), 0).save(sys.argv[1])
