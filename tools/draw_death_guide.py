"""Draws what Gemini needs to make the deaths of the heroes: guides with a mannequin in eight poses for each hero, two heroes on a page.

Usage: python tools/draw_death_guide.py
Output: assets/gfx/guides/death-1.png to death-5.png; the heroes themselves are on pair-1.png to pair-5.png (draw_walk_guide.py)
Needs Pillow (pip install pillow).
"""
import math

from PIL import Image, ImageDraw

from draw_walk_guide import CLOTH, COLS, FAR, FAR_ARM, H, NEAR, NEAR_ARM, OUT, PINK, RIM, ROWS, SKIN, W, limb

CELL_W, CELL_H, GROUND = W // COLS, H // ROWS, 34
THIGH, SHIN, BODY, HEAD, ARM = 40, 38, 74, 43, 34
STEEL, WOOD, FIRE, SMOKE, PAPER, GLOW, BOOK = '#c8d0da', '#8a5a34', '#ff9a2e', '#5b5468', '#efe3c2', '#7fe8ff', '#6d3f8f'

# hip: place in pixels from the middle of the cell and above the ground; lean: the body, 0 is upright and 90 lies face down to the right;
# nod: the head against the body; legs: hip and knee; arms: shoulder and elbow, in degrees, first the near one, forward is positive.
STAND = dict(hip=(0, 80), lean=4, legs=[(10, 8), (-8, 6)], arms=[(30, 30), (0, 20)])
HIT = dict(hip=(-8, 76), lean=-16, legs=[(30, 10), (-16, 16)], arms=[(70, 30), (-50, -20)])
KNEE = dict(hip=(0, 54), lean=14, legs=[(78, 84), (4, 96)], arms=[(60, 20), (40, 20)])
KNEES = dict(hip=(-6, 48), lean=16, nod=10, legs=[(12, 100), (0, 96)], arms=[(50, 40), (36, 40)])
SLUMP = dict(hip=(-14, 40), lean=38, nod=28, legs=[(24, 116), (14, 112)], arms=[(50, 10), (30, 10)])
TIP = dict(hip=(8, 62), lean=48, nod=4, legs=[(-20, 4), (-34, 10)], arms=[(110, 10), (90, 10)])
PRONE = dict(hip=(-34, 24), lean=91, nod=-4, legs=[(-84, 4), (-92, 0)], arms=[(96, 6), (108, -8)])
LOW = dict(PRONE, hip=(-34, 21), arms=[(92, 0), (104, -8)])
BACK = dict(hip=(-4, 50), lean=-46, nod=-8, legs=[(58, 30), (36, 40)], arms=[(110, 20), (-60, 10)])
SUPINE = dict(hip=(34, 24), lean=-91, nod=4, legs=[(86, 4), (80, 30)], arms=[(-84, 0), (-130, 10)])
LEAN = dict(hip=(-10, 77), lean=14, nod=6, legs=[(14, 8), (-12, 8)], arms=[(80, 50), (60, 50)])
BOWED = dict(hip=(-14, 75), lean=24, nod=34, legs=[(16, 12), (-10, 10)], arms=[(66, 40), (50, 40)])
SPIN = dict(hip=(0, 84), lean=0, legs=[(2, 2), (62, 118)], arms=[(100, 0), (-100, 0)])
BOW = dict(hip=(-20, 78), lean=74, nod=10, legs=[(12, 4), (-8, 6)], arms=[(100, 0), (-60, 0)])
LOOK = dict(STAND, lean=16, nod=26, arms=[(40, 20), (20, 20)])


def line(color, width, *points):
    return lambda d, at: limb(d, [at(*p) for p in points], width, color)


def disc(color, x, y, r):
    def draw(d, at):
        (cx, cy) = at(x, y)
        d.ellipse([cx - r - 4, cy - r - 4, cx + r + 4, cy + r + 4], fill=RIM)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color)
    return draw


def cloud(color, *puffs):
    return lambda d, at: [disc(color, *puff)(d, at) for puff in puffs]


def shape(color, *points):
    def draw(d, at):
        there = [at(*p) for p in points]
        d.line([*there, there[0]], fill=RIM, width=10, joint='curve')
        d.polygon(there, fill=color)
    return draw


def pages(*spots):
    """Loose sheets of paper: place and turn."""
    def draw(d, at):
        for x, y, turn in spots:
            a = math.radians(turn)
            corners = [(x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a)) for u, v in ((-17, -12), (17, -12), (17, 12), (-17, 12))]
            shape(PAPER, *corners)(d, at)
    return draw


def axe(x0, y0, x1, y1, side=1):
    a = math.atan2(y1 - y0, x1 - x0)
    head = lambda u, v: (x1 - 16 * math.cos(a) + u * math.cos(a) - v * side * math.sin(a), y1 - 16 * math.sin(a) + u * math.sin(a) + v * side * math.cos(a))
    return lambda d, at: (line(WOOD, 10, (x0, y0), (x1, y1))(d, at), shape(STEEL, head(-8, 4), head(-26, 44), head(26, 44), head(8, 4))(d, at))


def staff(x0, y0, x1, y1):
    return lambda d, at: (line(WOOD, 9, (x0, y0), (x1, y1))(d, at), disc(GLOW, x1, y1, 12)(d, at))


def spear(x0, y0, x1, y1):
    a = math.atan2(y1 - y0, x1 - x0)
    tip = lambda u, v: (x1 + u * math.cos(a) - v * math.sin(a), y1 + u * math.sin(a) + v * math.cos(a))
    return lambda d, at: (line(WOOD, 9, (x0, y0), (x1, y1))(d, at), shape(STEEL, tip(-4, 11), tip(34, 0), tip(-4, -11))(d, at))


blade = lambda *points: line(STEEL, 10, *points)
bow = lambda x, y, lying=False: line(WOOD, 9, *([(x - 50, y), (x - 20, y + 18), (x + 20, y + 18), (x + 50, y)] if lying else [(x, y + 60), (x + 22, y + 24), (x + 22, y - 24), (x, y - 60)]))
ring = lambda x, y, r=24: lambda d, at: (disc(STEEL, x, y, r)(d, at), disc(PINK, x, y, r - 13)(d, at))
flat_ring = lambda x: lambda d, at: line(STEEL, 12, (x - 26, 6), (x + 26, 6))(d, at)
bomb = lambda x, y: lambda d, at: (disc('#3a3644', x, y, 17)(d, at), disc(FIRE, x + 10, y + 24, 7)(d, at))
ORB = 14
cloak = lambda *top: shape(CLOTH, (-70, 0), (-52, 16), *top, (56, 14), (74, 0))
boots = lambda d, at: (line(NEAR, 24, (-4, 34), (-4, 10), (18, 10))(d, at), line(FAR, 24, (-46, 34), (-46, 10), (-24, 10))(d, at))
book = lambda y=9: line(BOOK, 24, (-30, y), (30, y))

DEATHS = {
    'sword': [
        (HIT, [blade((40, 60), (120, 30))]),
        (KNEE, [blade((62, 92), (70, 2))]),
        (KNEES, [blade((54, 88), (58, 0))]),
        (KNEES, [blade((54, 88), (58, 0))]),
        (dict(KNEES, lean=26, nod=16), [blade((54, 88), (58, 0))]),
        (SLUMP, [blade((52, 84), (56, 0))]),
        (dict(SLUMP, lean=44, nod=34), [blade((52, 84), (56, 0))]),
        (dict(SLUMP, hip=(-14, 38), lean=48, nod=38), [blade((52, 84), (56, 0))]),
    ],
    'axe': [
        (HIT, [axe(20, 70, 110, 96)]),
        (dict(STAND, lean=-6, arms=[(50, 10), (-20, 10)]), [axe(60, 70, 130, 30)]),
        (dict(STAND, lean=0, arms=[(20, 10), (-10, 10)]), [axe(40, 8, 140, 8)]),
        (dict(STAND, lean=16, nod=8, arms=[(10, 6), (0, 6)]), [axe(40, 8, 140, 8)]),
        (TIP, [axe(40, 8, 140, 8)]),
        (dict(TIP, hip=(-10, 44), lean=70, arms=[(60, 0), (40, 0)]), [axe(40, 8, 140, 8)]),
        (PRONE, [axe(20, 8, 140, 8)]),
        (LOW, [axe(20, 8, 140, 8)]),
    ],
    'daggers': [
        (HIT, [blade((62, 104), (100, 120)), blade((-70, 90), (-104, 74))]),
        (dict(STAND, lean=0, arms=[(20, 10), (-20, -10)]), [blade((30, 60), (56, 40)), blade((-34, 60), (-56, 40)), cloud(SMOKE, (-30, 14, 22), (24, 12, 18))]),
        (dict(STAND, lean=2, arms=[(20, 10), (-20, -10)]), [blade((52, 8), (90, 8)), cloud(SMOKE, (-40, 20, 28), (0, 28, 30), (38, 20, 24))]),
        (None, [cloud(SMOKE, (-40, 30, 34), (20, 34, 36), (-10, 80, 30)), disc(CLOTH, 4, 150, HEAD), blade((60, 8), (98, 8)), blade((-62, 8), (-98, 8))]),
        (None, [cloak((-20, 70), (24, 74)), cloud(SMOKE, (-40, 120, 26), (30, 150, 22), (0, 190, 16)), blade((60, 8), (98, 8)), blade((-62, 8), (-98, 8))]),
        (None, [cloak((-16, 44), (20, 46)), cloud(SMOKE, (-20, 150, 18), (24, 200, 13)), blade((60, 8), (98, 8)), blade((-62, 8), (-98, 8))]),
        (None, [cloak((-12, 30), (16, 30)), cloud(SMOKE, (10, 180, 11)), blade((60, 8), (98, 8)), blade((-62, 8), (-98, 8))]),
        (None, [cloak((-10, 24), (14, 24)), blade((60, 8), (98, 8)), blade((-62, 8), (-98, 8))]),
    ],
    'spear': [
        (HIT, [spear(-10, 60, 130, 110)]),
        (dict(STAND, lean=-4), [spear(54, 4, 50, 170)]),
        (LEAN, [spear(56, 4, 48, 170)]),
        (dict(LEAN, lean=20, nod=12), [spear(56, 4, 48, 170)]),
        (BOWED, [spear(56, 4, 48, 170)]),
        (dict(BOWED, nod=42), [spear(56, 4, 48, 170)]),
        (dict(BOWED, nod=46, arms=[(66, 40), (0, 6)]), [spear(56, 4, 48, 170)]),
        (dict(BOWED, nod=48, arms=[(66, 40), (-4, 4)]), [spear(56, 4, 48, 170)]),
    ],
    'bow': [
        (HIT, [bow(70, 100)]),
        (dict(HIT, lean=-26, arms=[(140, 0), (110, 40)]), [bow(56, 170), line(STEEL, 6, (30, 130), (70, 240))]),
        (BACK, [bow(50, 140), line(STEEL, 6, (90, 210), (110, 300))]),
        (dict(BACK, hip=(16, 34), lean=-70), [bow(60, 60, True)]),
        (SUPINE, [bow(130, 8, True)]),
        (SUPINE, [bow(130, 8, True), line(STEEL, 6, (-150, 330), (-150, 240))]),
        (SUPINE, [bow(130, 8, True), line(STEEL, 6, (-150, 84), (-150, 0))]),
        (dict(SUPINE, hip=(34, 21)), [bow(130, 8, True), line(STEEL, 6, (-154, 84), (-150, 0))]),
    ],
    'crossbow': [
        (HIT, [bomb(60, 60)]),
        (LOOK, [bomb(66, 18)]),
        (dict(LOOK, nod=34), [bomb(66, 18)]),
        (dict(LOOK, lean=-6, nod=10, arms=[(120, 60), (100, 60)]), [bomb(66, 18), disc(FIRE, 76, 48, 14)]),
        (None, [cloud(FIRE, (0, 90, 70), (-70, 60, 50), (70, 60, 54), (10, 160, 44)), cloud('#fff2b0', (4, 80, 40))]),
        (None, [cloud(SMOKE, (-50, 60, 50), (50, 70, 54), (0, 140, 50), (-10, 40, 40)), cloud(FIRE, (30, 30, 16), (-40, 24, 13))]),
        (None, [boots, cloud(SMOKE, (-30, 90, 28), (10, 130, 30), (-10, 190, 20))]),
        (None, [boots, cloud(SMOKE, (-34, 66, 11), (4, 76, 12), (-20, 110, 9))]),
    ],
    'chakram': [
        (HIT, [ring(90, 100)]),
        (SPIN, [ring(120, 160)]),
        (dict(SPIN, arms=[(-100, 0), (100, 0)], legs=[(0, 2), (-60, -20)]), [ring(150, 24)]),
        (BOW, [ring(150, 24)]),
        (dict(BOW, hip=(-14, 60), lean=84, legs=[(30, 70), (-10, 60)]), [ring(166, 24)]),
        (PRONE, [ring(190, 24)]),
        (LOW, [lambda d, at: line(STEEL, 14, (186, 8), (214, 42))(d, at)]),
        (LOW, [flat_ring(200)]),
    ],
    'staff': [
        (HIT, [staff(40, 40, 100, 160)]),
        (dict(KNEE, arms=[(90, 40), (50, 40)]), [line(WOOD, 9, (60, 4), (66, 70)), line(WOOD, 9, (78, 84), (110, 150)), disc(GLOW, 112, 160, 16), cloud('#d8f8ff', (74, 78, 9))]),
        (KNEES, [line(WOOD, 9, (50, 6), (110, 6)), line(WOOD, 9, (126, 6), (176, 6)), cloud(GLOW, (0, 160, 26))]),
        (dict(SLUMP, lean=24, nod=30), [line(WOOD, 9, (50, 6), (110, 6)), line(WOOD, 9, (126, 6), (176, 6)), cloud(GLOW, (-6, 190, 30), (-6, 150, 20))]),
        (SLUMP, [line(WOOD, 9, (50, 6), (110, 6)), line(WOOD, 9, (126, 6), (176, 6)), cloud(GLOW, (-10, 226, 32), (-10, 180, 24), (-8, 140, 12))]),
        (dict(PRONE, hip=(-30, 24)), [line(WOOD, 9, (90, 6), (140, 6)), line(WOOD, 9, (150, 6), (190, 6)), cloud(GLOW, (-10, 250, 28), (-12, 208, 18))]),
        (LOW, [line(WOOD, 9, (90, 6), (140, 6)), line(WOOD, 9, (150, 6), (190, 6)), cloud(GLOW, (-14, 290, 16), (-10, 262, 9))]),
        (LOW, [line(WOOD, 9, (90, 6), (140, 6)), line(WOOD, 9, (150, 6), (190, 6))]),
    ],
    'tome': [
        (HIT, [shape(BOOK, (50, 90), (100, 104), (104, 74), (54, 62))]),
        (dict(STAND, lean=0, arms=[(20, 10), (-10, 10)]), [book(), pages((-50, 90, 20), (44, 130, -30))]),
        (dict(STAND, lean=0, arms=[(20, 10), (-10, 10)]), [book(), pages((-40, 60, 15), (0, 70, -20), (36, 50, 40), (-60, 130, 60), (60, 120, -15), (20, 30, 5))]),
        (None, [disc(CLOTH, 0, 160, HEAD), book(), pages((-20, 110, 20), (24, 100, -30), (0, 70, 10), (-44, 80, 50), (50, 70, -60), (-30, 40, 0), (30, 36, 25), (70, 130, 30), (-76, 120, -20))]),
        (None, [book(), pages((-40, 170, 20), (10, 190, -30), (50, 150, 10), (-70, 110, 50), (80, 90, -60), (-20, 120, 0), (24, 96, 25), (-54, 50, -10), (60, 40, 30))]),
        (None, [book(), pages((-60, 100, 30), (0, 110, -20), (64, 80, 10), (-90, 40, 50), (100, 30, -20), (-10, 60, 5), (40, 44, 30))]),
        (None, [book(), pages((-20, 60, 12), (60, 40, -20), (-100, 8, 0), (106, 8, 0), (-70, 10, 8), (80, 10, -6), (0, 34, 4))]),
        (None, [book(), pages((0, 34, 3), (-104, 8, 0), (110, 8, 0), (-74, 10, 8), (78, 10, -6))]),
    ],
    'orbs': [
        (HIT, [cloud(GLOW, (100, 120, ORB), (-90, 150, ORB), (40, 220, ORB))]),
        (KNEE, [cloud(GLOW, (100, 110, ORB), (30, 200, ORB)), disc(SMOKE, -90, 14, ORB)]),
        (KNEES, [cloud(GLOW, (30, 170, ORB)), disc(SMOKE, -96, 14, ORB), disc(SMOKE, 104, 14, ORB)]),
        (dict(KNEES, lean=0, nod=-20, arms=[(110, 30), (90, 30)]), [cloud(GLOW, (50, 120, ORB)), disc(SMOKE, -96, 14, ORB), disc(SMOKE, 104, 14, ORB)]),
        (dict(SLUMP, arms=[(40, 10), (20, 10)]), [disc(SMOKE, 52, 14, ORB), disc(SMOKE, -96, 14, ORB), disc(SMOKE, 104, 14, ORB)]),
        (None, [cloak((-26, 80), (0, 96), (24, 70)), cloud(GLOW, (-40, 90, 6), (34, 110, 6), (0, 130, 5), (60, 70, 5), (-64, 50, 5)), disc(SMOKE, -96, 14, ORB), disc(SMOKE, 104, 14, ORB)]),
        (None, [cloak((-16, 36), (18, 34)), cloud(GLOW, (-50, 60, 5), (20, 90, 6), (50, 50, 5), (-10, 130, 4)), disc(SMOKE, -96, 14, ORB), disc(SMOKE, 104, 14, ORB)]),
        (None, [shape('#4a3f7a', (-70, 0), (-20, 16), (22, 16), (74, 0)), cloud(GLOW, (-20, 24, 4), (24, 34, 4)), disc(SMOKE, -96, 14, ORB), disc(SMOKE, 104, 14, ORB)]),
    ],
}
PAGES = [('sword', 'axe'), ('daggers', 'spear'), ('bow', 'crossbow'), ('chakram', 'staff'), ('tome', 'orbs')]


def swing(start, lengths, first, bend, sign):
    """Ends of a limb that hangs down at 0 degrees; the lower half bends by the given angle."""
    a, b = math.radians(first), math.radians(first + sign * bend)
    middle = (start[0] + math.sin(a) * lengths[0], start[1] - math.cos(a) * lengths[0])
    return [start, middle, (middle[0] + math.sin(b) * lengths[1], middle[1] - math.cos(b) * lengths[1])]


def figure(d, at, pose):
    hip, lean = pose['hip'], math.radians(pose['lean'])
    neck = (hip[0] + math.sin(lean) * BODY, hip[1] + math.cos(lean) * BODY)
    tilt = lean + math.radians(pose.get('nod', 0))
    head = (neck[0] + math.sin(tilt) * 30 + 4 * math.cos(tilt), max(HEAD, neck[1] + math.cos(tilt) * 30))
    turned = -1 if pose['lean'] < -40 else 1
    def draw_leg(k, color):
        joints = [(x, max(12, y)) for x, y in swing(hip, (THIGH, SHIN), *pose['legs'][k], -1)]
        limb(d, [at(*p) for p in joints], 24, color)
    def draw_arm(k, color):
        limb(d, [at(*p) for p in swing((neck[0] - math.sin(lean) * 14, neck[1] - math.cos(lean) * 14), (ARM, ARM), *pose['arms'][k], 1)], 17, color)
    draw_arm(1, FAR_ARM)
    draw_leg(1, FAR)
    limb(d, [at(*hip), at(neck[0] - math.sin(lean) * 14, neck[1] - math.cos(lean) * 14)], 52, CLOTH)
    draw_leg(0, NEAR)
    disc(SKIN, *head, HEAD)(d, at)
    for step in (8, 26):  # the eyes look where the face does
        x, y = head[0] + math.cos(tilt) * step * turned, head[1] - math.sin(tilt) * step * turned
        cx, cy = at(x, y)
        d.ellipse([cx - 5, cy - 7, cx + 5, cy + 7], fill=RIM)
    draw_arm(0, NEAR_ARM)


def main():
    for number, heroes in enumerate(PAGES, 1):
        page = Image.new('RGB', (W, H), PINK)
        for i, (pose, things) in enumerate([cell for hero in heroes for cell in DEATHS[hero]]):
            cell = Image.new('RGB', (CELL_W, CELL_H), PINK)
            d = ImageDraw.Draw(cell)
            at = lambda x, y: (CELL_W / 2 + x, CELL_H - GROUND - y)
            if pose:
                figure(d, at, pose)
            for thing in things:
                thing(d, at)
            page.paste(cell, (i % COLS * CELL_W, i // COLS * CELL_H))
        page.save(OUT / f'death-{number}.png', optimize=True)


if __name__ == '__main__':
    main()
