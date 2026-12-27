"""Draws what Gemini needs to make a run or a walk: guides with mannequins in eight poses, and pictures of the characters in pairs.

Usage: python tools/draw_walk_guide.py
Input: assets/gfx/sources/heroes-1.png, heroes-2.png, characters.png, enemies.png
Output in assets/gfx/guides/: run-poses.png and pair-1.png to pair-5.png for heroes; walk-1-poses.png and walk-1-foes.png to walk-3-*.png for enemies on two legs
Needs Pillow and numpy (pip install pillow numpy).
"""
import math

from PIL import Image, ImageDraw

from cut_characters import CHARACTERS, ENEMIES, HEROES, LOOSE, regular, repaired, solid_parts
from sheet import GFX, cut

PINK = (255, 0, 255)
W, H, COLS, ROWS = 2688, 1512, 4, 4
OUT = GFX / 'guides'
# One leg through the whole cycle, in degrees: hip (forward is positive), knee (how much it is bent) and foot (toes down is positive).
# The other leg is four poses ahead. In a run both feet leave the ground in some poses (pose: height), in a walk one foot always stands.
RUN = [(34, 10, -18), (20, 34, 0), (-2, 16, 0), (-26, 10, 24), (-34, 42, 52), (-12, 92, 60), (28, 100, 30), (48, 58, -4)]
WALK = [(28, 4, -18), (19, 18, 0), (3, 8, 0), (-12, 4, 4), (-25, 20, 24), (-14, 54, 48), (14, 62, 18), (31, 30, -8)]
FLIGHT = {3: 9, 7: 9}
NEAR, FAR, NEAR_ARM, FAR_ARM, SKIN, CLOTH, RIM = '#d8402c', '#2f62c8', '#f0b428', '#2f9a50', '#e8e2d4', '#9a948a', '#1b1620'

HERO = dict(legs=RUN, flight=FLIGHT, thigh=56, shin=54, thick=32, body=88, width=80, head=120, lean=10)
# Enemies in the proportions of their standing pose. step: how long the steps are; arms: length, thickness, how far they hang forward and how far they swing, in degrees.
# The arms of those who carry something are not drawn: they stay as in the picture.
FOES = [
    [('skeleton', dict(thigh=50, shin=48, thick=20, body=84, width=62, head=106, lean=15, step=1.1, arms=(104, 16, 12, 30))),
     ('host', dict(thigh=42, shin=42, thick=24, body=104, width=84, head=98, lean=12, step=0.85, arms=(112, 22, 14, 20)))],
    [('cultist', dict(thigh=44, shin=44, thick=28, body=80, width=100, head=126, lean=5, step=0.9, arms=(84, 28, 4, 20))),
     ('spitter', dict(thigh=40, shin=40, thick=42, body=112, width=170, head=108, lean=4, step=0.75, arms=(118, 38, 4, 16)))],
    [('knight', dict(thigh=42, shin=42, thick=34, body=118, width=108, head=104, lean=5, step=0.9)),
     ('toller', dict(thigh=42, shin=42, thick=28, body=76, width=98, head=118, lean=5, step=0.85))],
]


def leg(look, pose):
    """Points of the hip, knee, ankle, heel and toe; the hip is at 0, 0."""
    a, bend, foot = look.get('legs', WALK)[pose % 8]
    a, bend, foot = (math.radians(v) for v in (a * look.get('step', 1), bend, foot))
    knee = (math.sin(a) * look['thigh'], math.cos(a) * look['thigh'])
    b = a - bend
    ankle = (knee[0] + math.sin(b) * look['shin'], knee[1] + math.cos(b) * look['shin'])
    at = lambda x, y: (ankle[0] + x * math.cos(foot) - y * math.sin(foot), ankle[1] + x * math.sin(foot) + y * math.cos(foot))
    return (0, 0), knee, ankle, at(-12, 16), at(36, 16)


def limb(d, points, width, color):
    for w, c in ((width + 8, RIM), (width, color)):
        d.line(points, fill=c, width=w, joint='curve')
        for x, y in points:
            d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=c)


def arm(d, shoulder, look, pose, near):
    """An arm swings against the leg on its side, once in a cycle, and is a little bent."""
    length, thick, hang, swing = look['arms']
    a = math.radians(hang - swing * math.cos(pose * math.pi / 4) * (1 if near else -1))
    b = a + math.radians(18)
    elbow = (shoulder[0] + math.sin(a) * length / 2, shoulder[1] + math.cos(a) * length / 2)
    hand = (elbow[0] + math.sin(b) * length / 2, elbow[1] + math.cos(b) * length / 2)
    limb(d, [shoulder, elbow, hand], thick, NEAR_ARM if near else FAR_ARM)


def mannequin(d, cx, ground, pose, look):
    # The feet decide how high the hips are
    legs = [leg(look, pose), leg(look, pose + 4)]
    low = max(y for points in legs for _, y in points)
    hip = (cx, ground - low - 8 - look.get('flight', {}).get(pose, 0))
    lean, width, r = math.radians(look['lean']), look['width'], look['head'] / 2
    neck = (hip[0] + math.sin(lean) * look['body'], hip[1] - math.cos(lean) * look['body'])
    head = (neck[0] + 10, neck[1] - (46 if look is HERO else r * 0.72))
    shoulders = [(neck[0] + k * width * 0.42, neck[1] + 22) for k in (-1, 1)]
    if 'arms' in look:
        arm(d, shoulders[1], look, pose, False)
    for k, color in ((1, FAR), (0, NEAR)):
        points = [(x + hip[0] + (5 if k else -5), y + hip[1]) for x, y in legs[k]]
        limb(d, points[:3], look['thick'], color)
        limb(d, points[3:], 22, color)
        if k:  # the body covers the far leg and the near leg covers the body
            limb(d, [hip, neck], 80, CLOTH) if look is HERO else torso(d, hip, neck, width)
    d.ellipse([head[0] - r - 4, head[1] - r - 4, head[0] + r + 4, head[1] + r + 4], fill=RIM)
    d.ellipse([head[0] - r, head[1] - r, head[0] + r, head[1] + r], fill=SKIN)
    # The face looks to the right
    for x in (18, 42):
        d.ellipse([head[0] + x - 6, head[1] - 10, head[0] + x + 6, head[1] + 6], fill=RIM)
    if 'arms' in look:
        arm(d, shoulders[0], look, pose, True)


def torso(d, hip, neck, width):
    """A body of any width with round corners."""
    r = 18
    side = width / 2 - r
    corners = [(neck[0] - side * 0.8, neck[1] + r), (neck[0] + side * 0.8, neck[1] + r), (hip[0] + side, hip[1]), (hip[0] - side, hip[1])]
    for grow, color in ((4, RIM), (0, CLOTH)):
        d.polygon(corners, fill=color)
        limb_width = round((r + grow) * 2)
        d.line([*corners, corners[0]], fill=color, width=limb_width)
        for x, y in corners:
            d.ellipse([x - r - grow, y - r - grow, x + r + grow, y + r + grow], fill=color)


def guide(looks, name):
    """Sixteen cells: eight poses of the first mannequin and eight of the second."""
    page = Image.new('RGB', (W, H), PINK)
    d = ImageDraw.Draw(page)
    for i in range(COLS * ROWS):
        mannequin(d, (i % COLS + 0.5) * W / COLS - 10, (i // COLS + 1) * H / ROWS - 26, i % 8, looks[i // 8])
    page.save(OUT / name, optimize=True)


def pair(figures, name):
    page = Image.new('RGB', (1376, 768), PINK)
    for k, img in enumerate(figures):
        big = img.resize((img.width * 5 // 2, img.height * 5 // 2), Image.LANCZOS)
        big.putalpha(big.getchannel('A').point(lambda v: 255 if v > 127 else 0))
        page.paste(big, (344 + 688 * k - big.width // 2, 700 - big.height), big)
    page.save(OUT / name, optimize=True)


def main():
    OUT.mkdir(exist_ok=True)
    guide([HERO, HERO], 'run-poses.png')
    heroes = []
    for source, rows in HEROES.items():
        sheet = repaired(Image.open(GFX / f'sources/{source}.png').convert('RGB'), source)
        for r, (name, _) in enumerate(rows):
            heroes.append(solid_parts(cut(sheet, r * 6, 6, len(rows), False, 100 if name == 'hero-daggers' else 60), 1))
    for n in range(0, len(heroes), 2):
        pair(heroes[n:n + 2], f'pair-{n // 2 + 1}.png')

    foes, wanted = {}, [name for page in FOES for name, _ in page]
    for source, rows in (('characters', CHARACTERS), ('enemies', ENEMIES)):
        sheet = regular(Image.open(GFX / f'sources/{source}.png').convert('RGB'), source)
        for r, (name, _) in enumerate(rows):
            if name in wanted:
                foes[name] = solid_parts(cut(sheet, r * 6, 6, len(rows), name == 'cultist'), LOOSE.get(name, 1))
    for n, page in enumerate(FOES, 1):
        guide([look for _, look in page], f'walk-{n}-poses.png')
        pair([foes[name] for name, _ in page], f'walk-{n}-foes.png')
        print(n, [name for name, _ in page])


if __name__ == '__main__':
    main()
