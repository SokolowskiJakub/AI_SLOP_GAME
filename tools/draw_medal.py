"""Draws Both Sides of the Medal: the thing itself and the small one on the chest of the hero.

Usage: python tools/draw_medal.py [sheet.png]   (after cut_gear.py, which leaves the last cell empty; the sheet shows both, 8 times bigger)
Output: assets/gfx/items/medal.png and the last cell of assets/gfx/gear/worn.png
Needs Pillow (pip install pillow).
"""
import math, sys
from PIL import Image
INK = (11, 9, 16)
IRON = [(24, 18, 32), (44, 34, 54), (70, 56, 82), (104, 86, 116), (150, 132, 160)]
GOLD = [(74, 38, 18), (126, 74, 28), (182, 120, 40), (226, 172, 66), (252, 222, 134)]
VIOLET = [(28, 14, 44), (48, 22, 70), (72, 34, 102), (100, 50, 136), (138, 80, 172)]
IVORY = [(150, 128, 104), (190, 168, 138), (220, 202, 172), (240, 228, 204), (252, 246, 232)]
RED, REDL, SUN, SUNL = (176, 34, 52), (236, 84, 84), (214, 150, 44), (250, 208, 96)


def tone(ramp, q): return ramp[max(0, min(4, int(q * 5)))]


def disc(size, cx, cy, r, rim, sign):
    """The medal without its loop; sign: whether the crescent and the sun fit on it."""
    px = {}
    for y in range(size):
        for x in range(size):
            dx, dy = x + .5 - cx, y + .5 - cy; d = math.hypot(dx, dy)
            if d > r + 1: continue
            if d > r: px[x, y] = INK; continue
            # The line between the halves bends like in the sign of yin and yang
            edge = math.sin(dy / r * math.pi) * r * .22
            left = dx < edge; light = .5 - .5 * (dx + dy) / (1.45 * r)
            if d > r - rim:
                # A round rim: lit on the outside at the top left, on the inside at the bottom right
                k = (d - (r - rim)) / rim; q = .2 + .62 * light + .22 * (1 - abs(2 * k - 1))
                px[x, y] = tone(IRON if left else GOLD, q)
            elif d > r - rim - .8: px[x, y] = VIOLET[0] if left else IVORY[0]
            elif abs(dx - edge) < .55: px[x, y] = tone(GOLD, .35 + .5 * light)
            else: px[x, y] = tone(VIOLET if left else IVORY, .28 + .55 * light)
            if sign:
                a, b = dx + r * .43, dy + r * .02                      # the crescent of the Witch
                if left and math.hypot(a, b) < 4.3 and math.hypot(a - 2.2, b + .9) > 3.5: px[x, y] = REDL if a + b < -1.5 else RED
                a, b = dx - r * .44, dy + r * .02; s = math.hypot(a, b)     # the sun of the Cleric, with rays
                if not left and s < 2.5: px[x, y] = SUNL if a + b < .4 else SUN
                elif not left and 3.1 < s < 5 and (abs(a) < .8 or abs(b) < .8): px[x, y] = SUN
    return px


def put(img, px, ox=0, oy=0):
    for (x, y), c in px.items(): img.putpixel((x + ox, y + oy), (*c, 255))


# The thing itself, with a loop, a few thorns on her side and two small beams on his
icon = Image.new('RGBA', (32, 34)); medal = disc(34, 16, 19.5, 12.6, 3, True); extra = {}
for (x, y), c in {(15, 2): GOLD[3], (16, 2): GOLD[2], (14, 3): GOLD[4], (17, 3): GOLD[1], (14, 4): GOLD[3], (17, 4): GOLD[1], (15, 5): GOLD[2], (16, 5): GOLD[1]}.items(): extra[x, y] = c
for deg, far in ((215, 2.6), (180, 2.8), (145, 2.6), (247, 2.2), (113, 2.2)):
    for t in range(int(far * 3)): extra[int(16 + math.cos(math.radians(deg)) * (12.4 + t / 3)), int(19.5 + math.sin(math.radians(deg)) * (12.4 + t / 3))] = IRON[3 if t > 3 else 2]
for deg in (-35, 0, 35):
    for t in range(6): extra[int(16 + math.cos(math.radians(deg)) * (12.4 + t / 3)), int(19.5 + math.sin(math.radians(deg)) * (12.4 + t / 3))] = GOLD[3]
full = {**medal, **{k: v for k, v in extra.items() if medal.get(k, INK) == INK}}
rim = {(x + i, y + j) for (x, y), c in full.items() if c != INK for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))} - set(full)
for x, y in rim: full[x, y] = INK
full[15, 4] = full[16, 4] = full[15, 3] = full[16, 3] = INK
put(icon, {k: v for k, v in full.items() if 0 <= k[0] < 32 and 0 <= k[1] < 34}); icon = icon.crop(icon.getbbox()); icon.save('assets/gfx/items/medal.png')

# On the hero it hangs lower than the red moon, on a thin chain
worn = Image.open('assets/gfx/gear/worn.png').convert('RGBA'); cell = Image.new('RGBA', (72, 72))
for i, (x, y) in enumerate([(27, 42), (28, 43), (29, 44), (30, 45), (31, 46), (32, 47), (33, 48), (34, 49), (43, 44), (42, 45), (41, 46), (40, 47), (39, 48), (38, 49)]):
    for j in (0, 1): cell.putpixel((x, y + j), (*(INK if j else (GOLD[3] if i % 2 else GOLD[1])), 255))
put(cell, disc(16, 8, 8, 6.2, 1.7, False), 28, 48)
for x, y in ((33, 55), (33, 56), (32, 57)): cell.putpixel((x, y + 0), (*REDL, 255))
for x, y in ((38, 55), (39, 56), (38, 57)): cell.putpixel((x, y + 0), (*SUN, 255))
worn.paste(cell, (111 % 8 * 72, 111 // 8 * 72)); worn.save('assets/gfx/gear/worn.png'); print(icon.size)
if len(sys.argv) > 1:
    s = Image.new('RGBA', (150, 72), (40, 50, 70, 255)); s.alpha_composite(icon, (8, 8))
    for i, n in enumerate(('halo', 'stone', 'signet')): s.alpha_composite(Image.open(f'assets/gfx/items/{n}.png').convert('RGBA'), (44 + i * 0, 8 + 0) if i == 2 else (44, 40) if i == 1 else (8, 42))
    s.alpha_composite(cell, (78, 0)); s.resize((1200, 576), 0).save(sys.argv[1])
