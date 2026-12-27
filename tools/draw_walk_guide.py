"""Draws what Gemini needs to make a run: a guide with a mannequin in eight poses, and pictures of the heroes in pairs.

Usage: python tools/draw_walk_guide.py
Input: assets/gfx/sources/heroes-1.png, heroes-2.png   Output: assets/gfx/guides/run-poses.png, assets/gfx/guides/pair-*.png
Needs Pillow (pip install pillow).
"""
import math

from PIL import Image, ImageDraw

from cut_characters import HEROES, repaired, solid_parts
from sheet import GFX, cut

PINK = (255, 0, 255)
W, H, COLS, ROWS = 2688, 1512, 4, 4
OUT = GFX / 'guides'
# One leg through the whole cycle, in degrees: hip (forward is positive), knee (how much it is bent) and foot (toes down is positive).
# The other leg is four poses ahead.
LEG = [(34, 10, -18), (20, 34, 0), (-2, 16, 0), (-26, 10, 24), (-34, 42, 52), (-12, 92, 60), (28, 100, 30), (48, 58, -4)]
# In these poses both feet are in the air
FLIGHT = {3: 9, 7: 9}
THIGH, SHIN, BODY = 56, 54, 88
NEAR, FAR, SKIN, CLOTH, RIM = '#d8402c', '#2f62c8', '#e8e2d4', '#9a948a', '#1b1620'


def leg(hip, pose):
    """Points of the hip, knee, ankle, heel and toe."""
    a, bend, foot = (math.radians(v) for v in LEG[pose % 8])
    knee = (hip[0] + math.sin(a) * THIGH, hip[1] + math.cos(a) * THIGH)
    b = a - bend
    ankle = (knee[0] + math.sin(b) * SHIN, knee[1] + math.cos(b) * SHIN)
    at = lambda x, y: (ankle[0] + x * math.cos(foot) - y * math.sin(foot), ankle[1] + x * math.sin(foot) + y * math.cos(foot))
    return hip, knee, ankle, at(-12, 16), at(36, 16)


def limb(d, points, width, color):
    for w, c in ((width + 8, RIM), (width, color)):
        d.line(points, fill=c, width=w, joint='curve')
        for x, y in points:
            d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=c)


def mannequin(d, cx, ground, pose):
    # The feet decide how high the hips are
    legs = [leg((0, 0), pose), leg((0, 0), pose + 4)]
    low = max(y for points in legs for _, y in points)
    hip = (cx, ground - low - 8 - FLIGHT.get(pose, 0))
    lean = math.radians(10)
    neck = (hip[0] + math.sin(lean) * BODY, hip[1] - math.cos(lean) * BODY)
    head = (neck[0] + 10, neck[1] - 46)
    for k, color in ((1, FAR), (0, NEAR)):
        points = [(x + hip[0] + (5 if k else -5), y + hip[1]) for x, y in legs[k]]
        limb(d, points[:3], 32, color)
        limb(d, points[3:], 22, color)
        if k:  # the body covers the far leg and the near leg covers the body
            limb(d, [hip, neck], 80, CLOTH)
    r = 60
    d.ellipse([head[0] - r - 4, head[1] - r - 4, head[0] + r + 4, head[1] + r + 4], fill=RIM)
    d.ellipse([head[0] - r, head[1] - r, head[0] + r, head[1] + r], fill=SKIN)
    # The face looks to the right
    for x in (18, 42):
        d.ellipse([head[0] + x - 6, head[1] - 10, head[0] + x + 6, head[1] + 6], fill=RIM)


def main():
    OUT.mkdir(exist_ok=True)
    guide = Image.new('RGB', (W, H), PINK)
    d = ImageDraw.Draw(guide)
    for i in range(COLS * ROWS):
        mannequin(d, (i % COLS + 0.5) * W / COLS - 10, (i // COLS + 1) * H / ROWS - 26, i % 8)
    guide.save(OUT / 'run-poses.png', optimize=True)

    figures = []
    for source, rows in HEROES.items():
        sheet = repaired(Image.open(GFX / f'sources/{source}.png').convert('RGB'), source)
        for r, (name, _) in enumerate(rows):
            figures.append((name, solid_parts(cut(sheet, r * 6, 6, len(rows), False, 100 if name == 'hero-daggers' else 60), 1)))
    for n in range(0, len(figures), 2):
        page = Image.new('RGB', (1376, 768), PINK)
        for k, (_, img) in enumerate(figures[n:n + 2]):
            big = img.resize((img.width * 5 // 2, img.height * 5 // 2), Image.LANCZOS)
            big.putalpha(big.getchannel('A').point(lambda v: 255 if v > 127 else 0))
            page.paste(big, (344 + 688 * k - big.width // 2, 700 - big.height), big)
        page.save(OUT / f'pair-{n // 2 + 1}.png', optimize=True)
        print(n // 2 + 1, [name for name, _ in figures[n:n + 2]])


main()
