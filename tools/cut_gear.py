"""Cuts what the heroes wear and their transformed weapons, and splits the frames of the heroes so that things fit between the body and the hands.

Usage: python tools/cut_gear.py   (after cut_characters.py)
Input: assets/gfx/sources/wear-1.png to wear-6.png, forge-1.png to forge-6.png, own-2.png, own-3.png and assets/gfx/characters/hero-*.png
Output in assets/gfx/gear/:
  parts-<weapon>.png  rows of frames laid over the hero: hands and eyes, the weapon, the body that shows when the weapon is gone, then what goes on both feet: iron boots, woollen socks, spurs
  worn.png            artifacts on the standing hero, one cell each, in the order of WORN; the last one, the Medal, comes from draw_medal.py, so run it afterwards
  look-<weapon>.png   the transformed weapon: a row per look and four rows of ornaments, a column per stance (two for weapons with two ends); the hand (or the socket of the axe) is in the middle of a cell.
                      One more row for the ornament of the upgrade that only this weapon has, and one more column for the axe: the whole of it, in flight
  bare-axe.png        the frames of the hero whose axe has been thrown, and under them the hands that go over the clothes
  look-cannon.png     the same for the crossbow turned into a small cannon
  look-rings.png      the white and the black ring of the chakram, a column each: plain, the four transformations, the four ornaments
  ../items/chakram-*.png, star-orb-*.png  both weapons in flight
  anchors.json        where the head, the body and the hands are in every frame
src/art/outfit.ts puts it all together. Needs Pillow and numpy (pip install pillow numpy).
"""
import json
import math
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from draw_walk_guide import HERO, leg
from runs import SCALE as RUN_SCALE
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
# What disappears from the other heroes when their weapon changes its shape, and the hands that stay (they replace front).
SHAPED = {
    'daggers': dict(
        weapon=dict(
            stand=[[(40.5, 38.8), (43, 39), (50, 43.5), (50, 47), (45, 47), (40.5, 42.5)], [(58, 37.5), (61, 37), (70, 43), (70, 46), (61, 46), (57.9, 41)]],
            run=[[(41, 35), (44, 36), (51, 40.5), (51, 43), (46, 43), (41, 38.5)], [(60, 35), (63, 34.5), (73, 40), (73, 42.5), (65, 42.5), (60, 39.5)]],
            windup=[[(42.5, 34.5), (48, 28.5), (51, 28.5), (51, 32), (46, 37), (43, 37.5)], [(63.5, 33), (68, 24), (70, 22), (73, 22), (73, 30), (66, 37), (64, 36.5)]],
            attack=[[(45, 34.5), (51, 28.5), (54, 28.5), (54, 32), (48, 37), (45.5, 37)], [(69, 25), (83, 25), (83, 35.5), (69, 35.5)]]),
        bare=dict(stand=(0, 56), run=(0, 54), windup=(0, 58), attack=(0, 58)),
        front=dict(
            stand=[[(37.5, 37), (41, 37), (41, 42), (38, 43)], [(55.5, 36), (59, 36), (58, 39), (58, 42), (56, 42)]],
            run=[[(38, 33), (41, 33), (41, 38), (39, 39.5)], [(57.5, 33), (61, 33), (60, 36), (60, 39.5), (58, 40)]],
            windup=[[(40, 34), (43, 34), (43, 38), (40, 38)], [(60, 32), (64, 31), (64, 38), (60, 40)]],
            attack=[[(43, 34), (46, 34.5), (46, 38), (43, 38)], [(60, 26), (69, 26), (69, 34), (60, 34)]])),
    'spear': dict(
        weapon=dict(
            stand=[[(65.5, 23), (72, 17), (83, 17), (83, 24), (73, 31), (68, 28.5), (66, 27.5)]],
            run=[[(68, 22), (74, 17), (84, 17), (84, 23), (75, 29), (70, 26.5), (68, 26)]],
            windup=[[(69, 19), (85, 18), (85, 25), (74, 33), (68, 33), (68, 28), (69, 26.5)]],
            attack=[[(70, 22), (88, 22), (88, 28), (77, 33), (70, 32), (70, 26)]])),
    'staff': dict(
        weapon=dict(
            stand=[[(58, 7), (69, 7), (69, 20.5), (60.5, 20.5), (58, 17)]],
            run=[[(61, 4), (72, 4), (72, 18), (67, 18.5), (63.5, 18.5), (61, 16)]],
            windup=[[(66, 27), (68, 22), (70, 19), (81, 18), (81, 26), (76, 31), (66, 29.5)]],
            attack=[[(71.5, 26), (77, 22), (89, 22), (89, 29), (83, 33), (71.5, 31.5)]])),
    'bow': dict(
        weapon=dict(
            stand=[[(62, 17), (72, 17), (72, 30), (66, 36), (62, 35), (61.5, 33)], [(54.5, 38), (58.5, 39.5), (58.5, 42.5), (54.5, 43)]],
            run=[[(63.3, 30), (66, 16), (74, 16), (74, 29), (67, 36.5), (63.3, 37)], [(54, 38.5), (59.5, 38.5), (59.5, 41.5), (55, 43.5), (54, 42)]],
            windup=[[(55.5, 6), (60.5, 6), (68, 15.5), (68.5, 25), (63, 25), (63, 17.5), (55.5, 14.5)], [(63.5, 30.5), (68.5, 30), (68.5, 38), (61, 43.5), (58.6, 43.5), (57.5, 42), (62.5, 36.5)]],
            attack=[[(60.5, 7), (65.5, 7), (72.5, 17), (72.5, 26), (67.5, 26), (67, 18), (60.5, 14.5)], [(67.5, 31), (72.5, 31), (72.5, 38.5), (65.5, 48.5), (60.5, 48.5), (60.5, 42.5), (67, 37)]]),
        bare=dict(stand=(0, 55.5), run=(0, 55), windup=(0, 0), attack=(0, 0)),
        front=dict(
            stand=[[(35.5, 35.5), (40, 35.5), (40, 39.5), (35.5, 39.5)], [(57.5, 33.5), (61.9, 33.5), (61.9, 40), (57.5, 40)]],
            run=[[(35, 33.5), (39.5, 33.5), (39.5, 38), (35, 38)], [(59, 33), (63.3, 33), (63.3, 40), (59, 40)]])),
    'crossbow': dict(
        weapon=dict(attack=[[(58, 21.5), (66, 21.5), (65, 15), (69, 15), (77, 19), (86, 19), (86, 24), (80, 25.5), (79, 31), (71, 36), (67, 34), (67, 30), (64, 28), (60, 26.5)]]),
        bare=dict(stand=(0, 57), run=(0, 57), windup=(0, 59), attack=(0, 61)),
        front=dict(stand=[], run=[], windup=[], attack=[[(55, 26), (60, 27), (65, 29), (66, 32), (62, 35), (58, 34), (55, 30)]])),
    'chakram': dict(
        weapon=dict(
            stand=[[(60, 27.5), (66, 28), (72, 35), (72, 42), (66, 47.5), (60, 47), (56.8, 43), (57.5, 37), (60, 35.5), (61, 34), (60.5, 30)]],
            run=[[(58.5, 27.5), (65, 27.5), (70.5, 34), (70.5, 41), (64, 47), (58.5, 44.5), (54, 42), (54, 36), (58, 35.5), (60, 34.5), (59.5, 31)]],
            windup=[[(16, 8.5), (33, 8.5), (35, 16), (33, 17.5), (29.5, 16.5), (28, 19), (28, 22), (29, 28), (16, 28)]]),
        bare=dict(stand=(0, 57), run=(0, 57), windup=(0, 0), attack=(0, 0)),
        front=dict(
            stand=[[(34, 33.8), (38, 33.8), (38, 38), (34, 38)], [(57, 30), (61, 30), (61.2, 35), (57.5, 36)]],
            run=[[(30, 30), (35, 30), (35, 34), (30, 34)], [(56.5, 29.5), (60, 31), (60.3, 34.5), (57, 35)]],
            windup=[[(28, 16.5), (34, 17), (35, 22), (29, 25)], [(54, 28), (60, 28), (60, 34), (54, 34)]])),
    'tome': dict(
        weapon=dict(
            stand=[[(50.5, 26), (54.5, 24), (54.5, 22), (63, 24), (64, 20.5), (70.5, 20.5), (70.5, 26), (66, 31.5), (63.5, 31), (59, 30.5), (58, 33.5), (55, 33.5), (50.5, 31.5)]],
            run=[[(49.5, 28), (53, 25), (54.5, 22), (62, 23.5), (64, 19.5), (69.5, 19.5), (69.5, 25), (65, 31), (62.5, 30.5), (58, 30.5), (57, 32.5), (53, 32.5), (49.5, 31.5)]],
            windup=[[(51.5, 29), (55.5, 25.5), (63, 26), (65, 22.5), (71.5, 22.5), (71.5, 27), (67, 32), (64.5, 31.5), (60, 32), (59, 34.5), (52, 34.5)]],
            attack=[[(29.5, 23), (35.5, 23), (37, 27), (40, 28.7), (47.5, 28.5), (48, 35.5), (41, 36), (40.5, 33), (36, 31.5), (33, 31), (31, 30)]]),
        bare=dict(stand=(0, 57), run=(0, 57), windup=(0, 58), attack=(36, 50)),
        front=dict(
            stand=[[(54.5, 33.5), (58, 33.5), (59, 30.5), (63.5, 31), (63.5, 35), (60, 40), (55, 38)], [(35.5, 34.5), (40, 34.5), (40, 39), (35.5, 39)]],
            run=[[(53, 32.5), (57, 32.5), (58, 30.5), (63, 30.5), (62.5, 35), (60, 40.5), (56, 39.5)], [(37, 31), (42, 31), (42, 35), (37, 35)]],
            windup=[[(56, 34.5), (59, 34.5), (60, 32), (65, 31.5), (64, 36), (61, 41.5), (58, 38.5)], [(28, 23), (35, 23), (35, 30), (31, 31), (28, 29)]],
            attack=[[(35.5, 32), (40, 33), (40.5, 36.5), (36, 36.5), (34, 38.5), (31, 35.5), (31, 30.5), (33, 31)], [(56, 25), (62, 23), (67, 23), (69, 21), (74, 21), (74, 26), (66, 35), (62, 31), (56, 30)]])),
}
for name, parts in SHAPED.items():
    if name == 'crossbow':  # only its bow and the bolt in the attack leave the hands free
        parts['weapon'] = {**HEROES[name]['front'], **parts['weapon']}
    for part, stances in parts.items():
        HEROES[name][part] = {**HEROES[name].get(part, {}), **stances}
    HEROES[name].setdefault('bare', {stance: (0, 0) for stance in STANCES})

# In this pose of the run the far foot is behind the near leg.
HIDDEN = 2
# Glowing eyes, the same colours as in cut_characters.py; they stay visible through a hood.
EYES = {'sword': (255, 226, 90), 'axe': (255, 150, 60), 'daggers': (214, 150, 255), 'spear': (150, 225, 255), 'bow': (232, 246, 110),
        'crossbow': (255, 190, 80), 'chakram': (255, 246, 170), 'staff': (95, 240, 210), 'tome': (130, 215, 255), 'orbs': (255, 225, 120)}

# Weapons with looks: sheet, first cell and number of cells, how much the guide enlarged the weapon, and how the weapon lies in each stance:
# x and y of the hand or socket, angle in degrees clockwise and how it is turned ('over': upside down, 'mirror': left to right, 'back': the other end of a spear).
# grip: where the hand or socket is in a cell of the sheet. left: what lies further left stays on the old shaft. back: the same for the other end, for each look that has it.
# level: angles of the standing pose for looks so long that they would go into the ground.
# marks: where the ornaments of the four transformations for every weapon go (x, y, angle), and the row of forge-6.png they come from.
LOOKS = {
    'sword': dict(sheet='forge-1', first=0, count=8, height=21, source='heroes-1', row=0, guide=2.2, grip=(208, 189), left=0, level={2: 11, 3: 18, 4: 11, 5: 18, 6: 11, 7: 11},
                  hold=dict(stand=[(39.5, 38.5, 28, '')], run=[(42.5, 32.8, 17.5, '')], windup=[(45, 30.7, -28, '')], attack=[(65.5, 27.5, 0, '')]),
                  marks=(0, [(250, 189, 0), (330, 189, 0), (178, 189, 0), (285, 189, 0)]), own=('hooks', 243, 189, 0.62, 0)),
    'axe': dict(sheet='forge-1', first=8, count=8, height=22, source='heroes-1', row=1, guide=2.2, grip=(412, 189), left=312,
                hold=dict(stand=[(69.5, 28, -19, '')], run=[(70.5, 28, -20, '')], windup=[(26, 17, 222, 'over')], attack=[(77.5, 28, -14, '')]),
                marks=(1, [(330, 189, 0), (405, 250, 90), (455, 189, 0), (365, 189, 0)]), own=('ribbon', 326, 189, 0.6, 0), flight=(264, 200)),
    'daggers': dict(sheet='forge-2', first=0, count=8, height=21, source='heroes-1', row=2, guide=2.5, grip=(208, 189), left=0,
                    hold=dict(stand=[(39.5, 40, 30, ''), (57.5, 38.5, 28, '')], run=[(39.5, 36, 30, ''), (59.5, 35.5, 22, '')],
                              windup=[(42, 36.5, -39, ''), (62, 35.5, -56, '')], attack=[(45, 36.5, -38, ''), (67, 30.5, 0, '')]),
                    marks=(0, [(250, 189, 0), (320, 189, 0), (178, 189, 0), (285, 189, 0)])),
    'spear': dict(sheet='forge-2', first=8, count=8, height=22, source='heroes-1', row=3, guide=2.5, grip=(356, 189), left=335, back={1: 236, 4: 209, 5: 238, 7: 203},
                  hold=dict(stand=[(67, 26.2, -22, ''), (29, 40.5, -22, 'back')], run=[(69, 24.8, -22, ''), (29, 39.8, -22, 'back')],
                            windup=[(70, 24.2, -15, ''), (27, 36.8, -15, 'back')], attack=[(71, 27.4, -10, ''), (28, 36, -10, 'back')]),
                  marks=(1, [(330, 189, 0), (372, 189, 0), (300, 189, 0), (290, 189, 0)]), own=('ribbon', 340, 189, 0.7, 0)),
    'bow': dict(sheet='forge-3', first=0, count=16, height=22, source='heroes-1', row=4, guide=1.3, grip=(358, 189), left=0,
                hold=dict(stand=[(60, 36.5, 44, '')], run=[(61.5, 36, 45, '')], windup=[(66, 26.7, 0, '')], attack=[(69.5, 28, 0, '')]),
                marks=(1, [(330, 100, -60), (330, 275, 60), (352, 145, -80), (352, 235, 80)])),
    'crossbow': dict(sheet='forge-4', first=0, count=16, height=21, source='heroes-2', row=0, guide=2.6, grip=(175, 162), left=165, stock=(258, 193),
                     hold=dict(stand=[(52, 33.2, 27, '')], run=[(55, 32.3, 25.5, '')], windup=[(53.5, 27.3, 2, '')], attack=[(62, 23.6, -6, '')]),
                     marks=(1, [(395, 165, 0), (440, 165, 0), (300, 162, 0), (250, 175, 0)])),
    'chakram': dict(sheet='forge-5', first=8, count=4, height=22, source='heroes-2', row=1, guide=3, grip=(336, 189), left=0,
                    hold=dict(stand=[(62.5, 37.5, 0, '')], run=[(61, 37, 0, '')], windup=[(25.5, 17.5, 0, '')], attack=[]),
                    marks=(2, [(336, 75, 0), (336, 189, 0), (336, 300, 0), (250, 189, 0)])),
    'staff': dict(sheet='forge-5', first=0, count=8, height=21, source='heroes-2', row=2, guide=2.5, grip=(330, 189), left=243,
                  hold=dict(stand=[(62.7, 22, -85, '')], run=[(65.5, 19.5, -85, '')], windup=[(65.5, 27.7, -19, '')], attack=[(72, 28.7, -12, '')]),
                  marks=(1, [(318, 189, 0), (400, 189, 0), (290, 189, 0), (270, 189, 0)]), own=('lens', 462, 189, 0.85, -24)),
    'tome': dict(sheet='forge-5', first=12, count=4, height=22, source='heroes-2', row=3, guide=3, grip=(336, 189), left=0,
                 hold=dict(stand=[(60.3, 28.7, 0, '')], run=[(59.3, 27.8, 0, '')], windup=[(61.3, 30.5, 0, '')], attack=[(39.5, 30.5, 0, 'mirror')]),
                 marks=(2, [(330, 110, 0), (255, 215, 0), (430, 180, 0), (330, 250, 0)])),
}
LOOKS['cannon'] = {**LOOKS['crossbow'], 'sheet': 'own-3', 'marks': (1, [(400, 190, 0), (340, 190, 0), (255, 185, 0), (300, 190, 0)])}
# Ornaments of the upgrades that only one weapon has: the cell of own-2.png and the point of it that is fastened to the weapon.
OWN = {'hooks': (18, 113, 191), 'ribbon': (19, 372, 134), 'lens': (17, 226, 191)}
# The rings of the chakram on the same sheet: the first cell of each, the middle of a cell and how much bigger than in the game they are drawn. Where the other hand holds the black one, in every stance.
RINGS, RING_AT, RING_GUIDE = (0, 5), (224, 199), 3.15
OTHER_RING = dict(stand=(32.5, 40), run=(29, 36), windup=(61, 35), attack=(30, 35.5))
# Things from the same sheet on the body of the hero: cell, longer side, the middle in a cell of worn.png, angle and whether it is mirrored.
OWN_WORN = {'pistol': (10, 22, 27, 57, 118, False), 'quiver': (11, 31, 24, 43, 0, True), 'inks': (20, 25, 36, 53, 0, False)}
# The middles of the ornaments in the cells of the first three rows of forge-6.png, and how much their guides were enlarged.
MARKS = [[(256, 184), (276, 186), (250, 186), (233, 191)], [(347, 191), (350, 191), (360, 191), (306, 191)], [(339, 188), (336, 191), (336, 191), (337, 193)]]
MARK_GUIDE = (2.2, 2.5, 3)
LOOK_CELL = 72

# Order of the cells of the sheets with things to wear.
WORN = ['crown', 'hood', 'candle', 'eye', 'feather', 'fang', 'vengeance', 'guard', 'icicle', 'chainmail', 'contract', 'soulJar', 'mirror', 'urn', 'thorns', 'gauntlet',
        'belt', 'keyring', 'bile', 'hourglass', 'dice', 'chalice', 'whetstone', 'magnet', 'ember', 'spark', 'split', 'echo', 'ironBoots', 'cuttingDodge', 'voidStep', 'fireTrail']
# The four sheets with 5 columns: things of the Witch and of the Cleric, then the finds of tools/cut_relics.py. The last four cells are empty.
WIDE = ['frog', 'doll', 'drinkme', 'needle', 'ink', 'hour', 'venom', 'sixth', 'moon', 'stone', 'abyss', 'broom', 'giantbone', 'kiss', 'straw', 'nail', 'signature', 'apple', 'witchfire', 'borrowed',
        'holywater', 'rosary', 'halo', 'wings', 'gravelight', 'bread', 'whitecandle', 'indulgence', 'serenity', 'stillness', 'altarbell', 'alms', 'penance', 'exorcism', 'firstword', 'prayer', 'veil',
        'secondchance', 'pilgrim', 'cloak',
        'bottle', 'slingshot', 'loyalty', 'rabbitfoot', 'thirdHand', 'monocle', 'bracelet', 'spurs', 'potLid', 'piggy', 'crucible', 'runeGlove', 'crystalBall', 'fireflies', 'pickaxe', 'banana',
        'regenerate', 'ironBall', 'retort', 'chefhat', 'fingerless', 'signet', 'breakfast', 'socks', 'glasses', 'carrot', 'coffee', 'trousers', 'treasureMap', 'premium', 'tameMimic', 'pawnTicket',
        'captcha', 'trainingData', 'hamster', 'throwingHat']
WIDE_W = 540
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


def feet_of(pose):
    """The legs of the pose guide in the size of the game: for the near and the far one the hip, the knee, the ankle, the heel and the toe,
    from the middle of the head and above the ground. All heroes run like the guide."""
    legs = [leg(HERO, pose), leg(HERO, pose + 4)]
    low = max(y for points in legs for _, y in points) + 8 + HERO['flight'].get(pose, 0)
    head = math.sin(math.radians(HERO['lean'])) * HERO['body'] + 10
    return [[((x + side - head) * RUN_SCALE, (low - y) * RUN_SCALE) for x, y in points] for points, side in zip(legs, (-5, 5))]


def legs_at(on, legs, sinks):
    """How far the drawn legs are from those of the guide: the best match of everything near the ground."""
    h, w = on.shape
    big = Image.new('L', (w * 4, h * 4))
    d = ImageDraw.Draw(big)
    for points in legs:
        at = [((w / 2 + x) * 4, (h - y) * 4) for x, y in points]
        d.line(at[1:3], fill=255, width=20, joint='curve')
        d.line(at[3:], fill=255, width=20)
    drawn = np.array(big.resize((w, h), Image.BOX)) > 100
    low = np.zeros_like(on)
    low[h - 9:] = True
    score = lambda dx, dy: ((moved(drawn, dx, dy) & on & low).sum() / ((moved(drawn, dx, dy) | on) & low).sum(), -abs(dx) - abs(dy))
    return max(((dx, dy) for dx in range(-12, 16) for dy in ((-1, 0, 1) if sinks else (-1, 0))), key=lambda v: score(*v))


def boot_pictures(cell, ankles=(0.5, 0.38), sink=0, tall=None, gap=None):
    """Both drawn boots without the figure, with the ankle in the middle: the one seen from the front and the one from the side.
    tall: how much of them is kept, counted from the ground; gap: where the first one ends when they touch."""
    px = np.array(cell)
    if gap:
        px[:, gap] = 0
    columns = np.nonzero(px[..., 3].sum(axis=0))[0]
    gap = int(np.argmax(np.diff(columns)))
    out = []
    for x0, x1, ankle in ((columns[0], columns[gap] + 1, ankles[0]), (columns[gap + 1], columns[-1] + 1, ankles[1])):
        ys = np.nonzero(px[:, x0:x1, 3].sum(axis=1))[0]
        ys = ys[ys > ys[-1] - (tall or CELL_H)]
        big = Image.new('RGBA', (240, 240))
        big.paste(cell.crop((x0, ys[0], x1, ys[-1] + 1)), (round(120 - (x1 - x0) * ankle), 120 + 22 + sink - (ys[-1] + 1 - ys[0])))
        out.append(big)
    return out


def on_feet():
    """The pictures of everything that goes on both feet, in the order of the rows."""
    return [boot_pictures(keyed(cell_of(Image.open(GFX / 'sources/wear-2.png').convert('RGB'), 12), True)),
            boot_pictures(wide_cell(wide_sheet(6), 3), (0.5, 0.4), tall=52),
            boot_pictures(wide_cell(wide_sheet(5), 7), (0.72, 0.62), -3, gap=342)]


def boot(img, angle, scale):
    """A boot turned around the ankle, in the size of the game."""
    size = 2 * round(120 * scale)
    small = quantized(img.convert('RGBa').rotate(-angle, Image.BICUBIC).resize((size - 2, size - 2), Image.BOX, box=(1 / scale, 1 / scale, 240 - 1 / scale, 240 - 1 / scale)).convert('RGBA'), 12)
    return outlined(small)


def booted(frame, i, pictures):
    """Boots, socks or spurs on both feet of a frame."""
    h, w = frame.shape[:2]
    on, out, scale = frame[..., 3] > 0, Image.new('RGBA', (w, h)), 0.1608

    def put(img, x, y):
        layer = Image.new('RGBA', (w + 80, h + 80))
        layer.paste(img, (round(x - img.width / 2) + 40, round(y - img.height / 2) + 40))
        out.alpha_composite(layer.crop((40, 40, 40 + w, 40 + h)))

    if i < STEPS // 2:
        # Both feet stand on the ground; what is narrower is the end of a staff or a cape
        line, parts = on[h - 3], []
        x = 0
        while x < w:
            if line[x]:
                x0 = x
                while x < w and line[x]:
                    x += 1
                if x - x0 >= 6:
                    parts.append((x0, x))
            x += 1
        parts = sorted(sorted(parts, key=lambda p: p[0] - p[1])[:2])
        for img, (x0, x1) in zip(pictures, parts):
            put(boot(img, 0, scale), (x0 + x1) / 2 + (0 if img is pictures[0] else -1.5), h - 22 * scale)
        return np.array(out)
    pose = (i - 4) % STEPS
    legs = feet_of(pose)
    if pose == HIDDEN:
        legs = legs[:1]
    dx, dy = legs_at(on, legs, pose % 4 in (0, 3))
    at = lambda p: (w / 2 + p[0] + dx, h - p[1] + dy)
    for k in reversed(range(len(legs))):
        hip, knee, ankle, heel, toe = map(at, legs[k])
        put(boot(pictures[1], math.degrees(math.atan2(toe[1] - heel[1], toe[0] - heel[0])), scale), *ankle)
        if k:  # the near leg covers the far boot
            mask = Image.new('L', (w, h))
            ImageDraw.Draw(mask).line([at(p) for p in legs[0][:3]], fill=255, width=7, joint='curve')
            out.paste((0, 0, 0, 0), (0, 0), mask)
    return np.array(out)


# The handle of the axe goes away with it. Polygons in the frames of MODEL: the end behind the back hand, the part between the hands and the one behind the front hand.
HANDLE = dict(
    stand=[[(28, 37.5), (36, 37.5), (36, 45), (28, 45)], [(41.5, 34.8), (57, 29.6), (57, 33.6), (41.5, 38.8)], [(62.5, 24), (69, 24), (69, 33), (63.5, 33)]],
    run=[[(27, 37.5), (35, 37.5), (35, 43), (27, 43)], [(41.5, 34.8), (58, 29.6), (58, 33.4), (41.5, 38.8)], [(64, 24), (70, 24), (70, 33), (65, 33)]],
    windup=[[(26, 17), (31, 17), (34, 21), (31, 24), (26, 24)], [(38.5, 22.5), (43, 23), (56, 34), (54, 38.5), (39, 27.5)], [(58, 36), (64, 38), (64, 45), (58, 43)]],
    attack=[[(28, 35), (36.5, 35), (36.5, 42), (28, 42)], [(42, 32.6), (59, 29.8), (59, 33.4), (42, 37)], [(66, 25), (76, 25), (76, 34), (67, 34)]])
# How far the body reaches under the handle
BEHIND = dict(stand=(36, 62), run=(35, 63), windup=(33, 60), attack=(36, 64))


def bare(name='axe'):
    """The hero with empty hands: the thrown axe may lie on the other side of the room."""
    hero = HEROES[name]
    strip = np.array(Image.open(GFX / f'characters/hero-{name}.png').convert('RGBA'))
    h, w = strip.shape[0], strip.shape[1] // FRAMES
    frame = lambda i: strip[:, i * w:(i + 1) * w]
    out = np.zeros((h * 2, w * FRAMES, 4), np.uint8)
    cover = lambda polygons: np.any([inside(points, w, h) for points in polygons], axis=0)
    for stance in STANCES:
        model, weapon, stick, front = frame(MODEL[stance]), cover(hero['weapon'][stance]), cover(HANDLE[stance]), cover(hero['front'][stance])
        held = (weapon | front) & (model[..., 3] > 0)
        for i in REPEATS[stance]:
            px = frame(i).copy()
            dx, dy = tracked(model, px, held) if i != MODEL[stance] else (0, 0)
            on = px[..., 3] > 0
            gone = moved(weapon | stick, dx, dy) & on
            gone |= loose(on & ~gone)
            hands = moved(front, dx, dy) & on & ~gone | eyes_of(px, EYES[name])
            body = filled(px, gone, [e + dx for e in BEHIND[stance]])
            out[h:, i * w:(i + 1) * w][hands] = px[hands]
            px[gone] = body[gone]
            out[:h, i * w:(i + 1) * w] = px
    roll = MODEL['attack'] + 1
    out[:h, roll * w:(roll + 1) * w] = frame(roll)
    Image.fromarray(out).save(OUT / f'bare-{name}.png', optimize=True)


def split(name):
    """The rows of layers, and the places of the head, the body and the hands in every frame."""
    hero = HEROES[name]
    strip = np.array(Image.open(GFX / f'characters/hero-{name}.png').convert('RGBA'))
    h, w = strip.shape[0], strip.shape[1] // FRAMES
    frame = lambda i: strip[:, i * w:(i + 1) * w]
    feet = on_feet()
    rows = np.zeros((h * (3 + len(feet)), w * FRAMES, 4), np.uint8)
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
                body = filled(px, gone, reach)
                # What only touched the weapon would hang in the air without it
                body[loose((body[..., 3] > 0) | (on & ~gone), 24)] = 0
                rows[h * 2:h * 3, at[0]:at[1]] = body
            for k, pictures in enumerate(feet):
                rows[h * (3 + k):h * (4 + k), at[0]:at[1]] = booted(px, i, pictures)
            place = dict(head=[round(float(xs.mean()) + 0.5 - w / 2, 1), int(h - top)], hands=[[x + dx - w / 2, h - y - dy] for x, y in hero['hands'][stance]])
            if name in LOOKS:
                first = sum(len(LOOKS[name]['hold'][s]) for s in STANCES[:STANCES.index(stance)])
                place['hold'] = [[x + dx - w / 2, h - y - dy, first + k] for k, (x, y, _, _) in enumerate(LOOKS[name]['hold'][stance])]
            if name == 'chakram':
                place['other'] = [OTHER_RING[stance][0] + dx - w / 2, h - OTHER_RING[stance][1] - dy]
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


def wide_sheet(n):
    return Image.open(GFX / f'sources/wear-{n}.png').convert('RGB').resize((WIDE_W * 5, CELL_H * 4), Image.BICUBIC)


def wide_cell(sheet, i, belted=False):
    """A cell of a sheet with 5 columns without the pink, the green and, on the first two of them, the brown belt of the mannequin, as wide as a cell of the other sheets."""
    def crop(n):
        x, y = n % 5 * WIDE_W, n // 5 * CELL_H
        return np.array(sheet.crop((x, y, x + WIDE_W, y + CELL_H)).convert('RGBA'))

    def solid(px):
        r, g, b = (px[..., i].astype(int) for i in range(3))
        return (np.minimum(r, b) - g <= 60) & (g - np.maximum(r, b) <= 7)
    px = crop(i)
    # The hat (cell 14) leaves the whole belt free, so it shows where the belt is on every mannequin
    belt = np.zeros(px.shape[:2], bool)
    if belted:
        belt[236:300, 230:302] = solid(crop(14))[236:300, 230:302]
    belt = np.array(Image.fromarray(belt).convert('L').filter(ImageFilter.MaxFilter(5))) > 0
    r, g, b = (px[..., k].astype(int) for k in range(3))
    olive = (r < 142) & (g * 100 > r * 66) & (b < g + 6)
    keep = solid(px) & ~(belt & olive)
    # Thin edges that blend into the pink or the green, and specks
    alpha = Image.fromarray(np.where(keep, 255, 0).astype(np.uint8)).filter(ImageFilter.MinFilter(3))
    speck = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(9))
    px[..., 3] = np.minimum(np.array(alpha), np.array(speck))
    px[px[..., 3] == 0] = 0
    out = np.zeros((CELL_H, CELL_W, 4), np.uint8)
    out[:, (CELL_W - WIDE_W) // 2:(CELL_W + WIDE_W) // 2] = px
    return Image.fromarray(out)


def own_cell(i):
    """A cell of own-2.png, which has six columns, in the middle of one as wide as those of the other sheets."""
    sheet, w = Image.open(GFX / 'sources/own-2.png').convert('RGB'), CELL_W * 4 // 6
    out = Image.new('RGB', (CELL_W, CELL_H), (255, 0, 255))
    out.paste(sheet.crop((i % 6 * w, i // 6 * CELL_H, (i % 6 + 1) * w, (i // 6 + 1) * CELL_H)), ((CELL_W - w) // 2, 0))
    return out


def own_ornament(what, x, y, factor, angle):
    """An ornament of the upgrade that only this weapon has, where it belongs."""
    i, ax, ay = OWN[what]
    ax += (CELL_W - CELL_W * 4 // 6) // 2
    px = np.array(keyed(own_cell(i)))
    if what == 'hooks':  # between them there is a spike that would cover the blade
        px[ay - 30:ay + 30, ax + 40:] = 0
    if what == 'lens':  # only the frame; the crystal shines through it
        px[(px[..., 2].astype(int) > px[..., 0].astype(int) - 12) & (px[..., 1] > 100)] = 0
        px[(px[..., 0].astype(int) + px[..., 2] - 2 * px[..., 1].astype(int) > 60) & (px[..., 2] > 110)] = 0
    big = Image.new('RGBA', (900, 900))
    big.paste(Image.fromarray(px), (450 - ax, 450 - ay))
    size = round(900 * factor)
    big = big.convert('RGBa').rotate(-angle, Image.BICUBIC).resize((size, size), Image.BICUBIC).convert('RGBA')
    out = Image.new('RGBA', (CELL_W, CELL_H))
    out.paste(big, (x - size // 2, y - size // 2))
    return out


def rings():
    """The white and the black ring: a column each, then a row per look and the ornaments of the chakram over them."""
    look = LOOKS['chakram']
    scale, marks = sheet_scale(look), Image.open(GFX / 'sources/forge-6.png').convert('RGB')
    grip = (RING_AT[0] + (CELL_W - CELL_W * 4 // 6) // 2, RING_AT[1])
    out = Image.new('RGBA', (LOOK_CELL * 2, LOOK_CELL * 9))
    for column, first in enumerate(RINGS):
        for row in range(9):
            cell, at, guide = (keyed(own_cell(first + row)), grip, RING_GUIDE) if row < 5 else (ornament(marks, look['marks'][0], row - 5, look), look['grip'], look['guide'])
            out.paste(turned(cell, at, 0, '', scale / guide), (column * LOOK_CELL, row * LOOK_CELL))
    out.save(OUT / 'look-rings.png', optimize=True)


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


def turned(cell, grip, angle, way, scale):
    """The weapon as it lies in the hand, in the size of the game."""
    side, (gx, gy) = round(LOOK_CELL / scale), grip
    if way == 'over':
        cell, gy = cell.transpose(Image.FLIP_TOP_BOTTOM), CELL_H - gy
    if way == 'mirror':
        cell, gx = cell.transpose(Image.FLIP_LEFT_RIGHT), CELL_W - gx
    big = Image.new('RGBA', (side, side))
    big.paste(cell, (side // 2 - gx, side // 2 - gy))
    big = big.convert('RGBa').rotate(-angle, Image.BICUBIC)
    small = quantized(big.resize((LOOK_CELL, LOOK_CELL), Image.BOX).convert('RGBA'), 24)
    return outlined(small.crop((1, 1, LOOK_CELL - 1, LOOK_CELL - 1)))


def ornament(sheet, row, k, look):
    """An ornament of a transformation where it belongs on this weapon."""
    cell = keyed(cell_of(sheet, row * 4 + k), True)
    x, y, angle = look['marks'][1][k]
    cx, cy = MARKS[row][k]
    big = Image.new('RGBA', (400, 400))
    big.paste(cell, (200 - cx, 200 - cy))
    size = round(400 * look['guide'] / MARK_GUIDE[row])
    big = big.convert('RGBa').rotate(-angle, Image.BICUBIC).resize((size, size), Image.BICUBIC).convert('RGBA')
    out = Image.new('RGBA', (CELL_W, CELL_H))
    out.paste(big, (x - size // 2, y - size // 2))
    return out


def looks(name):
    """All looks of a weapon in the four stances, already turned: turning small pictures in the game would blur them. The last four rows are the ornaments."""
    look = LOOKS[name]
    sheet, marks = (Image.open(GFX / f'sources/{n}.png').convert('RGB') for n in (look['sheet'], 'forge-6'))
    scale, count = sheet_scale(look) / look['guide'], look['count']
    holds = [(stance, hold) for stance in STANCES for hold in look['hold'][stance]] + ([('flight', (0, 0, 0, ''))] if 'flight' in look else [])
    rows = count + 4 + ('own' in look)
    out = Image.new('RGBA', (LOOK_CELL * len(holds), LOOK_CELL * rows))
    for row in range(rows):
        if row < count:
            cell = keyed(cell_of(sheet, look['first'] + row))
        elif row < count + 4:
            cell = ornament(marks, look['marks'][0], row - count, look)
        else:
            cell = own_ornament(*look['own'])
        for column, (stance, (_, _, angle, way)) in enumerate(holds):
            img, grip = cell.copy(), look['grip']
            if stance == 'flight':
                grip = look['flight']
            elif way == 'back':
                if row not in look['back']:
                    continue
                grip = look['back'][row], grip[1]
                img.paste((0, 0, 0, 0), (grip[0] + 21, 0, CELL_W, CELL_H))
            elif row < count:
                img.paste((0, 0, 0, 0), (0, 0, look['left'], CELL_H))
                if 'stock' in look:
                    img.paste((0, 0, 0, 0), (0, look['stock'][1], look['stock'][0], CELL_H))
            if stance == 'stand':
                angle = look.get('level', {}).get(row, angle)
            out.paste(turned(img, grip, angle, way, scale), (column * LOOK_CELL, row * LOOK_CELL))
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


# Chains, cords and shafts that the hands and the belt of the mannequin have cut through: points, thickness and colour.
JOINED = {
    'giantbone': [((248, 262), (312, 236), 27, (226, 206, 164)), ((252, 270), (316, 245), 8, (176, 148, 110))],
    'pilgrim': [((270, 283), (350, 203), 12, (124, 60, 40))],
    'abyss': [((280, 287), (330, 254), 9, (104, 62, 40)), ((330, 254), (376, 192), 9, (104, 62, 40))],
    'alms': [((292, 177), (303, 243), 8, (120, 70, 44)), ((370, 187), (393, 236), 8, (120, 70, 44))],
    'penance': [((374, 190), (346, 236), 9, (88, 94, 108)), ((346, 236), (302, 268), 9, (88, 94, 108))],
    'exorcism': [((260, 222), (234, 300), 8, (150, 158, 176)), ((260, 222), (287, 300), 8, (150, 158, 176))],
    'slingshot': [((307, 190), (333, 262), 14, (106, 62, 36))],
    'pickaxe': [((258, 170), (366, 252), 21, (112, 60, 36))],
}


# Pairs of gloves and how much of their size on the sheet they keep.
GLOVES = {'gauntlet': (0.64, 0.64), 'runeGlove': (0.62, 0.95), 'fingerless': (1.05, 1.05)}


def mended(name, img, scale):
    """Slips on the sheet and things that are too dark or too big in the size of the game."""
    px = np.array(img)
    r, g, b = (px[..., i].astype(int) for i in range(3))
    if name == 'carrot':  # the same, only the leaves
        leaves = b > r + 10
        px[leaves] = np.stack([r * 3 // 4, np.minimum(255, b * 11 // 10), g // 2, px[..., 3].astype(int)], axis=2)[leaves].astype(np.uint8)
    if name in ('venom', 'witchfire'):  # painted blue, because green would have been cut out with the mannequin
        px[..., 1], px[..., 2] = np.maximum(g, b), np.minimum(g, b) * 3 // 4
    if name == 'whitecandle':  # the glow around the flame
        px[:140][~((r > 200) & (g > 140) & (b < g))[:140]] = 0
    if name == 'exorcism':  # smoke mixed with the pink behind it
        px[(b > g + 14) & (r > g + 14), :3] = (176, 180, 190)
    if name == 'veil':  # two pins that nobody asked for
        pins = (px[..., 3] > 0) & (px[..., :3].max(axis=2) < 190)
        pins[:94] = pins[114:] = False
        px[pins] = (214, 216, 224, 255)
        px[94:114, :288] = px[94:114, 368:] = 0
    if name == 'borrowed':  # the glass was as clear as the pink behind it
        x0, y0, x1, y1 = around(px)
        glass = px[y0 + 30:y1 - 26, x0 + 34:x1 - 34]
        glass[glass[..., 3] == 0] = (124, 116, 146, 255)
    if name == 'crystalBall':  # greenish light in the glass went away with the mannequin
        y, x = np.mgrid[0:CELL_H, 0:CELL_W]
        px[(px[..., 3] == 0) & ((x - 401) ** 2 + (y - 300) ** 2 < 29 ** 2)] = (158, 214, 210, 255)
    if name in JOINED:
        under = Image.new('RGBA', img.size)
        for a, z, thick, color in JOINED[name]:
            ImageDraw.Draw(under).line([a, z], fill=(*color, 255), width=thick)
        under.alpha_composite(Image.fromarray(px))
        px = np.array(under)
    if name == 'secondchance':  # on the forehead, not over the eye
        x0, y0, x1, y1 = around(px)
        return placed(Image.fromarray(px), (x0, y0, x1, y1), 1, (x0 + x1) / 2 - 13, (y0 + y1) / 2 - 13)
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
    if name == 'hourglass':  # drawn over the keyring
        x0, y0, x1, y1 = around(px)
        px[y0:y0 + 14, (x0 + x1) // 2 + 34:] = 0
        return placed(Image.fromarray(px), (x0, y0, x1, y1), 1, (x0 + x1) / 2 + 62, (y0 + y1) / 2)
    if name == 'eye':  # drawn over the face instead of the forehead
        x0, y0, x1, y1 = around(px)
        return placed(img, (x0, y0, x1, y1), 0.78, (x0 + x1) / 2 - 8, (y0 + y1) / 2 - 41)
    if name in GLOVES:  # each fist in the middle of its half of the cell
        half = WORN_W / 4 / scale
        middle = CELL_H - FEET - 2 * half
        left, right = around(px, (0, 0, 350, CELL_H)), around(px, (354, 0, CELL_W, CELL_H))
        out = placed(img, left, GLOVES[name][0], CELL_W / 2 - half, middle)
        out.alpha_composite(placed(img, right, GLOVES[name][1], CELL_W / 2 + half, middle))
        return out
    return img


def flying():
    """The chakram and the orbs outside the hand, in the size of assets/gfx/items/chakram.png and star-orb.png."""
    for name, source, first, size in (('chakram', 'forge-5', 8, 28), ('star-orb', 'forge-6', 12, 20)):
        sheet = Image.open(GFX / f'sources/{source}.png').convert('RGB')
        for k, form in enumerate(('vampirism', 'hungry-magic', 'rampage', 'chain-lightning')):
            cell = keyed(cell_of(sheet, first + k))
            x0, y0, x1, y1 = around(np.array(cell))
            half = max(x1 - x0, y1 - y0) / 2
            cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
            small = cell.convert('RGBa').resize((size - 2, size - 2), Image.BOX, box=(max(0, cx - half), max(0, cy - half), min(CELL_W, cx + half), min(CELL_H, cy + half))).convert('RGBA')
            outlined(quantized(small, 24)).save(GFX / f'items/{name}-{form}.png', optimize=True)


def ridden(cell, scale):
    """The broom under a hero who flies: the one from the back, turned flat in full size."""
    ys, xs = np.nonzero(np.array(cell)[..., 3])
    angle = np.degrees(np.arctan2(*np.linalg.eigh(np.cov(xs, ys))[1][::-1, 1]))
    flat = cell.convert('RGBa').rotate((angle + 90) % 180 - 90, Image.BICUBIC, expand=True).convert('RGBA')
    flat = flat.crop(flat.getbbox())
    small = flat.convert('RGBa').resize((round(flat.width * scale), round(flat.height * scale)), Image.BOX).convert('RGBA')
    outlined(quantized(small, 24)).save(GFX / 'items/broom-flat.png', optimize=True)


def belongings(name):
    """What an upgrade of the weapon hangs on the hero, in a cell of worn.png."""
    i, side, x, y, angle, mirror = OWN_WORN[name]
    px = np.array(own_cell(i).convert('RGBA')).astype(int)
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    tint = np.minimum(r, b) - g
    px[tint > 60 if name != 'inks' else tint > 130] = 0
    if name == 'inks':  # glass that let the pink through
        glass = (tint > 26) & (tint <= 130)
        px[glass, :3] = np.stack([g * 0.8 + 18, g * 0.9 + 26, g + 44], axis=2)[glass]
    img = Image.fromarray(np.clip(px, 0, 255).astype(np.uint8))
    img = img.crop(img.getbbox())
    if mirror:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    k = side / max(img.size)
    big = img.convert('RGBa').rotate(-angle, Image.BICUBIC, expand=True)
    small = outlined(quantized(big.resize((round(big.width * k), round(big.height * k)), Image.BOX).convert('RGBA'), 20))
    out = Image.new('RGBA', (WORN_W, WORN_H))
    out.paste(small, (round(x - small.width / 2), round(y - small.height / 2)))
    return out


def worn():
    sheets = [Image.open(GFX / f'sources/wear-{n}.png').convert('RGB') for n in (1, 2)]
    wide = [wide_sheet(n) for n in (3, 4, 5, 6)]
    names = WORN + WIDE + list(OWN_WORN)
    star = np.array(Image.open(GFX / 'sources/heroes-2.png').convert('RGB').crop((0, 1210, 448, 1512))).astype(int)
    on = np.nonzero((np.minimum(star[..., 0], star[..., 2]) - star[..., 1] <= 60).any(axis=1))[0]
    scale = 22 * DENSITY / (on[-1] - on[0] + 1) / MANNEQUIN
    out = Image.new('RGBA', (WORN_W * WORN_COLS, WORN_H * -(-len(names) // WORN_COLS)))
    for i, name in enumerate(names):
        n = i - len(WORN)
        if name in OWN_WORN:
            out.paste(belongings(name), (i % WORN_COLS * WORN_W, i // WORN_COLS * WORN_H))
            continue
        cell = mended(name, keyed(cell_of(sheets[i // 16], i % 16), True) if n < 0 else wide_cell(wide[n // 20], n % 20, n < 40), scale)
        if name == 'broom':
            ridden(cell, scale)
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
    with Pool(4) as pool:
        drawn = pool.map_async(looks, LOOKS, 1)
        anchors = dict(zip(HEROES, pool.map(split, HEROES, 1)))
        drawn.get()
    rings()
    bare()
    (OUT / 'anchors.json').write_text(json.dumps(anchors, separators=(',', ':')) + '\n', encoding='utf-8')
    worn()
    flying()
