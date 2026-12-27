"""Cuts what the heroes wear and their transformed weapons, and splits the frames of the heroes so that things fit between the body and the hands.

Usage: python tools/cut_gear.py   (after cut_characters.py)
Input: assets/gfx/sources/wear-1.png, forge-1.png and assets/gfx/characters/hero-*.png
Output in assets/gfx/gear/:
  parts-<weapon>.png  three rows of frames laid over the hero: hands and eyes, the weapon, the body that shows when the weapon is gone
  worn.png            artifacts on the standing hero, one cell each, in the order of WORN
  look-<weapon>.png   the transformed weapon: a row per look, a column per stance; the hand (or the socket of the axe) is in the middle of a cell
  anchors.json        where the head, the body and the hands are in every frame
src/art/outfit.ts puts it all together. Needs Pillow and numpy (pip install pillow numpy).
"""
import json

import numpy as np
from PIL import Image, ImageFilter

from sheet import DENSITY, GFX, OUTLINE, outlined, quantized

OUT = GFX / 'gear'
FRAMES, STEPS = 28, 8
CELL_W, CELL_H = 672, 378
STANCES = ('stand', 'run', 'windup', 'attack')
# A frame of the strip in which each stance is described, and the frames that repeat it: only the legs move in them.
MODEL = {'stand': 0, 'run': 4, 'windup': 1, 'attack': 2}
REPEATS = {'stand': [0], 'run': range(4, 12), 'windup': [1, *range(12, 20)], 'attack': [2, *range(20, 28)]}

# Places in a frame, in its pixels. front: what is held and the hands that hold it, always over the clothes; hands: the middles of both fists.
# weapon and bare are needed for weapons with looks: what disappears, and how far the body reaches under it.
HEROES = {
    'sword': dict(
        weapon=dict(
            stand=[[(40, 37), (43, 38), (57, 45), (57, 47), (54, 47), (47, 44.5), (41, 41.5), (40, 39)]],
            run=[[(46, 33), (51, 33), (54, 34), (69, 34), (69, 44), (60, 44), (58, 41), (53, 41), (50, 38), (46, 36)],
                 [(45, 31), (47, 31), (47, 34), (46, 37), (45, 40), (44, 40), (44, 36)]],
            windup=[[(46, 26.5), (49, 26.5), (52, 24.6), (58, 20.5), (60, 18), (68, 18), (68, 22), (64, 24.5), (60, 25.5), (52, 30), (48, 31), (46, 31)]],
            attack=[[(68, 22), (90, 22), (90, 34), (68, 34)]]),
        bare=dict(stand=(0, 56), run=(0, 53), windup=(0, 58), attack=(0, 0)),
        front=dict(
            stand=[[(36, 36), (40, 36), (41, 38), (41, 42), (38, 43), (36, 41)]],
            run=[[(38, 29), (44, 29), (45, 31), (44, 36), (39, 35)]],
            windup=[[(40, 28), (46, 28), (46, 32), (45, 34), (40, 34)]],
            attack=[[(60, 24), (68, 24), (68, 31), (60, 31)]]),
        hands=dict(stand=[(39, 40), (55.5, 37)], run=[(41.5, 32.5)], windup=[(44, 30.5), (62.5, 28)], attack=[(56.5, 28.5), (65.5, 27.5)])),
    'axe': dict(
        weapon=dict(
            stand=[[(63, 20), (80, 20), (80, 42), (62, 42), (62, 36), (64, 35), (65, 33), (66, 31), (66, 28), (63, 27)]],
            run=[[(64, 20), (82, 20), (82, 42), (62.5, 42), (62.5, 37), (66, 34.5), (67, 30), (66, 27), (64, 26)]],
            windup=[[(14, 9), (34, 9), (34, 17), (32, 19), (29.5, 19), (28, 21), (28, 27), (30, 28), (30, 31), (14, 31)]],
            attack=[[(71, 20), (87, 20), (87, 41), (68, 41), (68, 37), (72.5, 33), (73, 30), (72.5, 27), (71, 26)]]),
        bare=dict(stand=(0, 0), run=(0, 0), windup=(0, 0), attack=(0, 0)),
        front=dict(
            stand=[[(29, 38), (36, 38), (36, 44), (29, 44)], [(35, 30), (40, 30), (41, 40), (35, 38)], [(41, 36), (56, 30.5), (57, 27), (64, 27), (66, 28), (66, 31), (63, 37), (57, 37), (56, 33), (42, 38.5)]],
            run=[[(28, 38), (35, 38), (35, 42), (28, 42)], [(34, 30), (40, 30), (41, 39), (35, 39)], [(41, 36), (56, 30.5), (58, 27), (65, 27), (67, 28), (67, 31), (63, 37), (58, 37), (56, 33), (42, 39)]],
            windup=[[(28, 18), (36, 21), (40, 21), (42, 27), (37, 35), (30, 35), (31, 24)], [(38, 20), (44, 27), (54, 35), (58, 34), (59, 38), (62, 40), (63, 43), (59, 43), (54, 38), (40, 27)]],
            attack=[[(29, 36), (37, 36), (37, 41), (29, 41)], [(35, 29), (40, 30), (42, 38), (36, 38)], [(42, 34), (57, 31), (60, 28), (66, 28), (72, 27), (73, 30), (66, 35), (62, 38), (58, 36), (57, 33), (43, 37)]]),
        hands=dict(stand=[(38, 37), (60, 32)], run=[(37.5, 37), (60.5, 32)], windup=[(36, 25), (56, 36)], attack=[(39, 36), (63, 32)])),
    'daggers': dict(
        front=dict(
            stand=[[(38, 37), (41, 37), (43, 41), (49, 43), (50, 46), (46, 46), (40, 43), (38, 43)], [(56, 36), (60, 36), (70, 43), (70, 46), (62, 46), (56, 44)]],
            run=[[(39, 33), (42, 34), (50, 40), (50, 43), (46, 42), (39, 39)], [(58, 33), (63, 33), (72, 40), (72, 42), (66, 42), (58, 40)]],
            windup=[[(40, 34), (49, 29), (51, 30), (47, 36), (42, 38), (40, 37)], [(62, 31), (70, 23), (73, 23), (73, 29), (64, 38), (61, 38)]],
            attack=[[(43, 35), (51, 29), (54, 30), (50, 35), (45, 38), (43, 37)], [(60, 26), (83, 27), (83, 35), (60, 35)]]),
        hands=dict(stand=[(39.5, 40), (57.5, 39)], run=[(39.5, 36), (60, 36)], windup=[(41.5, 36), (62.5, 35.5)], attack=[(44.5, 36), (66.5, 30.5)])),
    'spear': dict(
        front=dict(
            stand=[[(24, 40), (36, 34), (42, 34), (57, 28.5), (57, 26), (62, 26), (66, 24), (76, 19), (82, 19), (82, 22), (72, 29), (62, 31), (62, 35), (57, 35), (57, 31.5), (42, 37.5), (36, 39), (25, 45)]],
            run=[[(23, 40), (36, 33), (42, 33), (58, 27.5), (59, 25), (62, 25), (68, 23), (78, 18), (83, 18), (83, 21), (74, 28), (64, 30), (63, 33), (57, 33), (56, 31), (43, 36), (36, 38), (25, 43)]],
            windup=[[(21, 37), (28, 34.5), (33, 31.5), (39, 32), (57, 27), (59, 26), (62, 25), (68, 23.5), (70, 21), (84, 19), (84, 22), (73, 27), (72, 32), (69, 31), (68, 28), (63, 29), (63, 34), (58, 35), (56, 30), (40, 35), (33, 37), (24, 41)]],
            attack=[[(22, 36), (25, 34), (34, 32), (40, 32), (58, 29), (60, 27), (64, 27), (72, 24), (87, 23), (87, 26), (76, 31), (64, 31), (63, 35), (58, 36), (57, 31.5), (41, 35.5), (36, 37), (23, 39)]]),
        hands=dict(stand=[(39, 36), (59.5, 29.5)], run=[(39, 35), (60.5, 28.5)], windup=[(35.5, 33.5), (60, 28.5)], attack=[(37, 33.5), (61.5, 30)])),
    'bow': dict(
        front=dict(
            stand=[[(35.5, 35.5), (40, 35.5), (40, 39.5), (35.5, 39.5)], [(57, 18), (72, 18), (72, 42), (54, 42), (54, 39), (58, 35)]],
            run=[[(35, 33.5), (39.5, 33.5), (39.5, 38), (35, 38)], [(59, 17), (73, 17), (73, 40), (55, 43), (55, 40), (59, 38), (58.5, 33)]],
            windup=[[(40, 23.8), (49, 23.8), (49, 25), (76, 23), (76, 28), (69, 28), (68, 37), (60, 43), (60, 46), (56, 46), (57, 40), (62, 37), (64, 32), (50, 31), (49, 29), (44, 29), (40, 29)], [(56, 7), (60, 7), (68, 17), (69, 25), (62, 25), (62, 17), (56, 14)]],
            attack=[[(40, 24), (49, 24), (49, 29), (40, 30)], [(56, 26.5), (62, 26), (66, 24), (66, 17), (61, 14), (61, 8), (65, 8), (72, 18), (73, 26), (73, 31), (72, 38), (64, 48), (61, 48), (61, 43), (67, 38), (66, 32), (56, 32)]]),
        hands=dict(stand=[(38, 37.5), (59.5, 37)], run=[(37, 35.5), (61, 36.5)], windup=[(43, 26.5), (66, 28)], attack=[(45.5, 26.5), (69, 28.5)])),
    'crossbow': dict(
        front=dict(
            stand=[[(50, 31.5), (55, 31.5), (60, 32.5), (64, 35), (62, 30), (67, 30), (70, 35), (70, 40), (73, 40), (73, 44), (70, 47), (66, 46), (54, 47), (52.5, 46), (53, 38), (50, 35)]],
            run=[[(52, 30), (62, 30), (63, 34), (66, 33), (68, 35), (67, 28), (71, 28), (74, 33), (74, 37), (77, 38), (77, 41), (74, 45), (70, 44), (67, 45), (55, 45), (54, 42), (56, 40), (54, 35)]],
            windup=[[(51, 26), (54, 25.5), (64, 26), (63, 21), (67, 21), (72, 25), (77, 27), (77, 31), (74, 34), (69, 34), (61, 39), (58, 38), (54, 32), (51, 29)]],
            attack=[[(58, 22), (66, 22), (65, 16), (69, 16), (77, 20), (85, 20), (85, 23), (79, 25), (78, 31), (71, 35), (68, 34), (68, 31), (65, 32), (62, 35), (58, 34), (55, 30), (55, 26)]]),
        hands=dict(stand=[(37, 39.5), (53, 36)], run=[(36, 37), (55, 36)], windup=[(36.5, 37.5), (57, 31)], attack=[(36.5, 37), (60, 31)])),
    'chakram': dict(
        front=dict(
            stand=[[(34, 33.8), (38, 33.8), (38, 38), (34, 38)], [(57, 28), (72, 28), (72, 47), (57, 47)]],
            run=[[(30, 30), (35, 30), (35, 34), (30, 34)], [(54.5, 28), (71, 28), (71, 46), (56, 46), (54, 40)]],
            windup=[[(16, 9), (35, 9), (35, 22), (28, 28), (16, 28)], [(54, 28), (60, 28), (60, 34), (54, 34)]],
            attack=[[(31, 29), (37, 29), (37, 34), (31, 34)], [(58, 22), (76, 20), (76, 29), (56, 29)]]),
        hands=dict(stand=[(36, 36), (59, 33)], run=[(32, 32), (58.5, 32.5)], windup=[(31, 19.5), (57.5, 31)], attack=[(33.5, 31.5), (69.5, 24.5)])),
    'staff': dict(
        front=dict(
            stand=[[(35, 36.5), (41.5, 36.5), (41.5, 41), (35, 41)], [(58, 8), (69, 8), (69, 20), (66, 28), (66, 35), (64, 50), (58, 50), (58, 35), (58.5, 29), (60, 20)]],
            run=[[(31, 29.5), (37.5, 29.5), (37.5, 35.5), (32, 35.5)], [(61, 5), (72, 5), (72, 18), (69, 35), (66, 48), (61, 48), (61, 31), (60.5, 27), (63, 20)]],
            windup=[[(24, 40), (36, 36), (36, 34), (41, 33), (44, 35), (58, 29), (59, 26), (64, 26.5), (70, 21), (74, 19), (81, 19), (81, 25), (76, 30), (64, 30), (63, 33), (59, 33), (58, 32), (43, 38), (41, 39), (36, 39), (28, 44)]],
            attack=[[(26, 38), (39, 36), (39, 33), (44, 33), (46, 34.2), (60, 31), (66, 29), (67, 26.5), (71, 28), (78, 23), (89, 23), (89, 28), (83, 32), (71, 32), (69, 33), (65, 33), (60, 33.5), (45, 37), (44, 38), (39, 38.5), (28, 41)]]),
        hands=dict(stand=[(38.5, 38.5), (61.5, 31.5)], run=[(34, 32.5), (63.5, 29.5)], windup=[(39, 36), (61, 30)], attack=[(42, 35.5), (68, 30)])),
    'tome': dict(
        front=dict(
            stand=[[(51, 26), (55, 24), (55, 22.5), (63, 24), (64, 21), (70, 21), (70, 26), (66, 31), (63, 34), (62, 37), (58, 40), (55, 38), (55, 33), (51, 31)], [(35.5, 34.5), (40, 34.5), (40, 39), (35.5, 39)]],
            run=[[(50, 28), (53, 25), (55, 22.5), (62, 24), (64, 20), (69, 20), (69, 25), (65, 32), (62, 35), (60, 40), (56, 39), (54, 33), (50, 31.5)], [(37, 31), (42, 31), (42, 35), (37, 35)]],
            windup=[[(52, 29), (56, 25.5), (63, 26), (65, 23), (71, 23), (71, 27), (67, 32), (64, 35), (61, 41), (58, 38), (57, 35), (52, 34)], [(28, 23), (35, 23), (35, 30), (31, 31), (28, 29)]],
            attack=[[(30, 23.5), (35, 23.5), (37, 27), (40, 29), (47, 28.5), (48, 34), (41, 36), (36, 36.5), (34, 38), (31, 35), (30, 28)], [(56, 25), (62, 23), (67, 23), (69, 21), (74, 21), (74, 26), (66, 35), (62, 31), (56, 30)]]),
        hands=dict(stand=[(37.5, 37), (61, 32)], run=[(39.5, 33), (60.5, 32)], windup=[(31.5, 26.5), (62, 34)], attack=[(37.5, 33.5), (70, 24)])),
    'orbs': dict(
        front=dict(
            stand=[[(40, 29), (45, 29), (45, 34), (39.5, 34)], [(57.5, 27), (64, 27), (64, 34), (57.5, 34)]],
            run=[[(39.8, 27), (46, 27), (46, 32), (39.8, 32)], [(59.5, 25), (66, 25), (66, 33), (59.5, 33)]],
            windup=[[(26, 14), (35, 14), (35, 23), (28, 23)], [(37, 20.5), (43.5, 20.5), (43.5, 28.5), (40, 28.5), (37, 25)]],
            attack=[[(55.5, 21), (63, 21), (63, 29), (55.5, 30)], [(64, 20), (72, 20), (72, 29), (64, 29)]]),
        hands=dict(stand=[(42.5, 31.5), (60.5, 31)], run=[(42.5, 29.5), (62.5, 28.5)], windup=[(31, 19), (40.5, 24.5)], attack=[(59, 26), (68, 25)])),
}
# Glowing eyes, the same colours as in cut_characters.py; they stay visible through a hood.
EYES = {'sword': (255, 226, 90), 'axe': (255, 150, 60), 'daggers': (214, 150, 255), 'spear': (150, 225, 255), 'bow': (232, 246, 110),
        'crossbow': (255, 190, 80), 'chakram': (255, 246, 170), 'staff': (95, 240, 210), 'tome': (130, 215, 255), 'orbs': (255, 225, 120)}

# Weapons with looks: sheet, first cell, how the weapon lies in each stance (x and y of the hand or socket, angle in degrees clockwise, turned upside down)
# and where the hand or socket is in a cell of the sheet. left: what lies further left stays on the old shaft.
# level: angles of the standing pose for looks so long that they would go into the ground.
LOOKS = {
    'sword': dict(sheet='forge-1', first=0, height=21, source='heroes-1', row=0, grip=(208, 189), left=0, level={2: 11, 3: 18, 4: 11, 5: 18, 6: 11, 7: 11},
                  hold=dict(stand=(39.5, 38.5, 28, False), run=(42.5, 32.8, 17.5, False), windup=(45, 30.7, -28, False), attack=(65.5, 27.5, 0, False))),
    'axe': dict(sheet='forge-1', first=8, height=22, source='heroes-1', row=1, grip=(412, 189), left=312,
                hold=dict(stand=(69.5, 28, -19, False), run=(70.5, 28, -20, False), windup=(26, 17, 222, True), attack=(77.5, 28, -14, False))),
}
LOOK_CELL = 72

# Order of the cells of the sheets with things to wear.
WORN = ['crown', 'hood', 'candle', 'eye', 'feather', 'fang', 'vengeance', 'guard', 'icicle', 'chainmail', 'contract', 'soulJar', 'mirror', 'urn', 'thorns', 'gauntlet']
WORN_W, WORN_H, WORN_COLS = 72, 72, 8
# The mannequin is the Star Mage enlarged by this much (tools/draw_gear_guide.py); its feet stand this high above the edge of a cell.
MANNEQUIN, FEET = 1.2, 30


def inside(points, w, h):
    """Pixels whose middle lies in the polygon."""
    y, x = np.mgrid[0:h, 0:w] + 0.5
    out = np.zeros((h, w), bool)
    for (x0, y0), (x1, y1) in zip(points, points[1:] + points[:1]):
        if y0 == y1:
            continue
        crosses = (y0 > y) != (y1 > y)
        out ^= crosses & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
    return out


def moved(mask, dx, dy):
    out = np.zeros_like(mask)
    h, w = mask.shape[:2]
    out[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = mask[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
    return out


def tracked(model, frame, mask, reach=6):
    """How far the pixels under the mask moved between two frames."""
    best = None
    a = model.astype(int)
    for dy in range(-reach, reach + 1):
        for dx in range(-reach, reach + 1):
            there = moved(mask, dx, dy)
            if there.sum() < mask.sum():
                continue
            cost = np.abs(a[mask] - frame[there].astype(int)).sum() + (abs(dx) + abs(dy)) * 0.01
            if best is None or cost < best[0]:
                best = cost, dx, dy
    return best[1], best[2]


def loose(mask, limit=14):
    """Small bits that do not touch the rest, like the outline around the tip of a weapon that is gone."""
    left, out = mask.copy(), np.zeros_like(mask)
    while left.any():
        part = np.zeros_like(mask)
        part[tuple(np.argwhere(left)[0])] = True
        while True:
            more = part.copy()
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                more |= moved(part, dx, dy)
            more &= mask
            if (more == part).all():
                break
            part = more
        left &= ~part
        if part.sum() < limit:
            out |= part
    return out


def eyes_of(frame, color):
    """The pixels of both eyes."""
    px = frame.astype(int)
    found = (np.abs(px[..., :3] - color).sum(axis=2) == 0) & (px[..., 3] > 0)
    found[30:] = False
    return found


def filled(frame, gone, reach):
    """The body without its weapon: every hole takes the colour of the nearest pixel of the body, and new edges get an outline."""
    h, w = gone.shape
    out = np.zeros_like(frame)
    solid = (frame[..., 3] > 0) & ~gone
    dark = frame[..., :3].astype(int).sum(axis=2) < 40
    ys, xs = np.nonzero(solid & ~dark)
    body = np.zeros_like(gone)
    for y, x in zip(*np.nonzero(gone)):
        if reach[0] <= x < reach[1]:
            near = np.argmin((ys - y) ** 2 + (xs - x) ** 2 * 1.5)
            out[y, x] = frame[ys[near], xs[near]]
            body[y, x] = True
    whole = body | solid
    edge = np.zeros_like(whole)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        edge |= ~moved(whole, dx, dy)
    out[body & edge] = OUTLINE
    return out


def split(name):
    """Three rows of layers, and the places of the head, the body and the hands in every frame."""
    hero = HEROES[name]
    strip = np.array(Image.open(GFX / f'characters/hero-{name}.png').convert('RGBA'))
    h, w = strip.shape[0], strip.shape[1] // FRAMES
    frame = lambda i: strip[:, i * w:(i + 1) * w]
    rows = np.zeros((h * 3, w * FRAMES, 4), np.uint8)
    places = [None] * FRAMES
    for stance in STANCES:
        model = frame(MODEL[stance])
        weapon = np.zeros((h, w), bool)
        for points in hero.get('weapon', {}).get(stance, []):
            weapon |= inside(points, w, h)
        front = np.zeros((h, w), bool)
        for points in hero['front'][stance]:
            front |= inside(points, w, h)
        front &= ~weapon
        held = (weapon | front) & (model[..., 3] > 0)
        for i in REPEATS[stance]:
            px = frame(i)
            dx, dy = tracked(model, px, held) if i != MODEL[stance] else (0, 0)
            on = px[..., 3] > 0
            gone, hands = moved(weapon, dx, dy) & on, moved(front, dx, dy) & on
            if gone.any():
                gone |= loose(on & ~gone)
            look = eyes_of(px, EYES[name])
            ys, xs = np.nonzero(look)
            top = np.nonzero(on[:, xs.min() - 3:xs.max() + 2].any(axis=1))[0][0]
            at = [i * w, (i + 1) * w]
            rows[0:h, at[0]:at[1]][hands | look] = px[hands | look]
            rows[h:h * 2, at[0]:at[1]][gone] = px[gone]
            if gone.any() and hero['bare'][stance][1]:
                reach = [e + dx for e in hero['bare'][stance]]
                rows[h * 2:, at[0]:at[1]] = filled(px, gone, reach)
            place = dict(head=[round(float(xs.mean()) + 0.5 - w / 2, 1), int(h - top)], hands=[[x + dx - w / 2, h - y - dy] for x, y in hero['hands'][stance]])
            if name in LOOKS:
                x, y = LOOKS[name]['hold'][stance][:2]
                place['hold'] = [x + dx - w / 2, h - y - dy]
            place['stance'] = STANCES.index(stance)
            places[i] = place
    Image.fromarray(rows).save(OUT / f'parts-{name}.png', optimize=True)
    return places


def keyed(cell, mannequin=False):
    """The drawing without the pink around it and, on request, without the green figure under it."""
    px = np.array(cell.convert('RGBA'))
    r, g, b = (px[..., i].astype(int) for i in range(3))
    away = np.minimum(r, b) - g > 60
    if mannequin:
        away |= (g - np.maximum(r, b) > 22)
    keep = Image.fromarray(np.where(away, 0, 255).astype(np.uint8))
    if mannequin:  # thin green edges that blend into the drawing
        keep = keep.filter(ImageFilter.MinFilter(3))
    px[..., 3] = np.array(keep)
    px[px[..., 3] == 0] = 0
    return Image.fromarray(px)


def cell_of(sheet, i):
    x, y = i % 4 * CELL_W, i // 4 * CELL_H
    return sheet.crop((x, y, x + CELL_W, y + CELL_H))


def sheet_scale(look):
    """Finished pixels per pixel of the sheet with the hero, as in cut_characters.py."""
    sheet = Image.open(GFX / f"sources/{look['source']}.png").convert('RGB')
    w, h = sheet.width / 6, sheet.height / 5
    px = np.array(sheet.crop((0, round(h * look['row']), round(w), round(h * (look['row'] + 1))))).astype(int)
    on = np.nonzero((np.minimum(px[..., 0], px[..., 2]) - px[..., 1] <= 60).any(axis=1))[0]
    return look['height'] * DENSITY / (on[-1] - on[0] + 1)


def looks(name):
    """All eight looks of a weapon in the four stances, already turned: turning small pictures in the game would blur them."""
    look = LOOKS[name]
    sheet, scale = Image.open(GFX / f"sources/{look['sheet']}.png").convert('RGB'), sheet_scale(look) / 2.2
    out = Image.new('RGBA', (LOOK_CELL * len(STANCES), LOOK_CELL * 8))
    side = round(LOOK_CELL / scale)
    for row in range(8):
        cell = keyed(cell_of(sheet, look['first'] + row))
        cell.paste((0, 0, 0, 0), (0, 0, look['left'], CELL_H))
        for column, stance in enumerate(STANCES):
            angle, over = look['hold'][stance][2:]
            if stance == 'stand':
                angle = look.get('level', {}).get(row, angle)
            big = Image.new('RGBA', (side, side))
            img, (gx, gy) = cell, look['grip']
            if over:
                img, gy = cell.transpose(Image.FLIP_TOP_BOTTOM), CELL_H - gy
            big.paste(img, (side // 2 - gx, side // 2 - gy))
            big = big.convert('RGBa').rotate(-angle, Image.BICUBIC)
            small = quantized(big.resize((LOOK_CELL, LOOK_CELL), Image.BOX).convert('RGBA'), 24)
            done = outlined(small.crop((1, 1, LOOK_CELL - 1, LOOK_CELL - 1)))
            out.paste(done, (column * LOOK_CELL, row * LOOK_CELL))
    out.save(OUT / f'look-{name}.png', optimize=True)
    print(name, 'looks', round(scale, 4))


def around(px, box=None):
    """The middle and the size of what is drawn, in the whole cell or in a box."""
    x0, y0, x1, y1 = box or (0, 0, px.shape[1], px.shape[0])
    ys, xs = np.nonzero(px[y0:y1, x0:x1, 3])
    return xs.min() + x0, ys.min() + y0, xs.max() + x0 + 1, ys.max() + y0 + 1


def placed(img, box, factor, x, y):
    """A part of the cell alone, in another size and with its middle in another place."""
    part = img.crop(box)
    part = part.convert('RGBa').resize((round(part.width * factor), round(part.height * factor)), Image.BICUBIC).convert('RGBA')
    out = Image.new('RGBA', img.size)
    out.paste(part, (round(x - part.width / 2), round(y - part.height / 2)))
    return out


def mended(name, img, scale):
    """Slips on the sheet and things that are too dark or too big in the size of the game."""
    px = np.array(img)
    if name in ('hood', 'chainmail'):  # holes left by the mouth and the hand of the mannequin
        x0, y0, x1, y1 = around(px)
        for y in range(y0 + 30, y1 - 45):
            line = np.nonzero(px[y, :, 3])[0]
            for x in range(line[0], line[-1]):
                if not px[y, x, 3]:
                    there = px[y, x + 62] if name == 'chainmail' and px[y, x + 62, 3] else (46, 44, 52, 255)
                    px[y, x] = there
    if name == 'chainmail':
        light = px[..., :3].mean(axis=2, keepdims=True)
        px[..., :3] = np.clip(light * np.array([1.3, 1.38, 1.52]) - 14, 0, 255)
    if name == 'vengeance':
        red = px[..., 0].astype(int) - px[..., 1] > 70
        px[red, :3] = np.clip(px[red, :3] * 1.45 + 12, 0, 255)
    img = Image.fromarray(px)
    if name == 'eye':  # drawn over the face instead of the forehead
        x0, y0, x1, y1 = around(px)
        return placed(img, (x0, y0, x1, y1), 0.78, (x0 + x1) / 2 - 8, (y0 + y1) / 2 - 41)
    if name == 'gauntlet':  # two loose gauntlets, each fist in the middle of its half of the cell
        half = WORN_W / 4 / scale
        middle = CELL_H - FEET - 2 * half
        left, right = around(px, (0, 0, 350, CELL_H)), around(px, (354, 0, CELL_W, CELL_H))
        out = placed(img, left, 0.64, CELL_W / 2 - half, middle)
        out.alpha_composite(placed(img, right, 0.64, CELL_W / 2 + half, middle))
        return out
    return img


def worn():
    sheet = Image.open(GFX / 'sources/wear-1.png').convert('RGB')
    star = np.array(Image.open(GFX / 'sources/heroes-2.png').convert('RGB').crop((0, 1210, 448, 1512))).astype(int)
    on = np.nonzero((np.minimum(star[..., 0], star[..., 2]) - star[..., 1] <= 60).any(axis=1))[0]
    scale = 22 * DENSITY / (on[-1] - on[0] + 1) / MANNEQUIN
    out = Image.new('RGBA', (WORN_W * WORN_COLS, WORN_H * -(-len(WORN) // WORN_COLS)))
    for i, name in enumerate(WORN):
        cell = mended(name, keyed(cell_of(sheet, i), True), scale)
        # The feet of the mannequin go to the bottom centre of the cell
        w, h = WORN_W / scale, WORN_H / scale
        box = (CELL_W / 2 - w / 2, CELL_H - FEET + 1 / scale - h, CELL_W / 2 + w / 2, CELL_H - FEET + 1 / scale)
        pad = 200
        big = Image.new('RGBA', (CELL_W + pad * 2, CELL_H + pad * 2))
        big.paste(cell, (pad, pad))
        small = big.convert('RGBa').resize((WORN_W, WORN_H), Image.BOX, box=tuple(v + pad for v in box)).convert('RGBA')
        small = quantized(small, 24)
        done = outlined(small.crop((1, 1, WORN_W - 1, WORN_H - 1)))
        out.paste(done, (i % WORN_COLS * WORN_W, i // WORN_COLS * WORN_H))
    out.save(OUT / 'worn.png', optimize=True)
    print('worn', round(scale, 4))


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    anchors = {name: split(name) for name in HEROES}
    (OUT / 'anchors.json').write_text(json.dumps(anchors, separators=(',', ':')) + '\n', encoding='utf-8')
    for name in LOOKS:
        looks(name)
    worn()
