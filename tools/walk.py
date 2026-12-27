"""Builds the run of the heroes and the walk of enemies on two legs: the body with its weapon stays the same as in the standing pose, only the legs move.

The steps on the sheets are separate drawings: weapons jumped from hand to hand between them and both steps were made with the same leg. Used by cut_characters.py.
"""
import math

from PIL import Image, ImageDraw, ImageEnhance

from sheet import shrink

STEPS = 8
# Colours: trousers, boot, light on the boot; for enemies also the thickness of the legs, the height of the hips, the length and height of a step, in finished pixels. The cape flutters and the skirt of a robe sways: left, top, right, bottom in the standing pose.
LOOKS = {
    'hero-sword': dict(cloth='#3a2a38', boot='#5a3636', shine='#80524c', cape=(0, 120, 22, 206)),
    'hero-axe': dict(cloth='#41292b', boot='#5f3a32', shine='#875444', cape=None),
    'hero-daggers': dict(cloth='#3b2450', boot='#513062', shine='#74498a', cape=None),
    'hero-spear': dict(cloth='#37466e', boot='#52627f', shine='#8d9fb4', cape=(18, 150, 42, 224)),
    'hero-bow': dict(cloth='#4a2f26', boot='#6c402c', shine='#94603e', cape=(0, 130, 26, 214)),
    'hero-crossbow': dict(cloth='#3a2420', boot='#5a382c', shine='#80523a', cape=None),
    'hero-chakram': dict(cloth='#3a2c34', boot='#6a4036', shine='#935e44', cape=(0, 130, 24, 212)),
    'hero-staff': dict(cloth='#26343c', boot='#5e3a34', shine='#855442', skirt=(20, 160, 112, 208)),
    'hero-tome': dict(cloth='#4a3a34', boot='#2b5174', shine='#4d7aa2', skirt=(14, 160, 124, 219)),
    'hero-orbs': dict(cloth='#2a2350', boot='#583a40', shine='#7e544e', skirt=(16, 160, 114, 216)),
    'skeleton': dict(cloth='#c4b48f', boot='#c9ba96', shine='#efe6d2', thick=1.9, hips=13, reach=7.5, lift=5),
    'cultist': dict(cloth='#2a2038', boot='#33283c', shine='#4c3f58', reach=6, lift=4, skirt=(10, 150, 108, 203)),
    'spitter': dict(cloth='#7f7540', boot='#9a9150', shine='#c2ba6a', thick=5, hips=12, reach=6.5, lift=4),
    'knight': dict(cloth='#3c4258', boot='#525c78', shine='#8d98ae', thick=4.4, reach=6.5, lift=4),
    'host': dict(cloth='#55463c', boot='#85755f', shine='#b4a48c', thick=3.4, hips=12.5, reach=6, lift=3.6),
    'toller': dict(cloth='#26344a', boot='#6b432c', shine='#94603e', reach=6, lift=4),
}
# For the standing, wind-up and attack pose: the middle of the hips and a polygon around the legs, which the running ones replace, in pixels of the sheet.
LEGS = {
    'hero-sword': [(76, [(34, 188), (72, 188), (100, 203), (132, 203), (132, 222), (34, 222)]),
                   (112, [(62, 160), (190, 160), (190, 216), (40, 216), (40, 186), (62, 178)]),
                   (118, [(62, 160), (190, 160), (190, 215), (40, 215), (40, 180), (62, 172)])],
    'hero-axe': [(86, [(26, 197), (154, 197), (154, 236), (26, 236)]),
                 (165, [(85, 165), (142, 165), (146, 190), (192, 190), (196, 165), (250, 165), (250, 224), (85, 224)]),
                 (92, [(12, 168), (66, 168), (70, 190), (116, 190), (120, 168), (170, 168), (170, 223), (12, 223)])],
    'hero-daggers': [(70, [(22, 192), (124, 192), (124, 222), (22, 222)]),
                     (112, [(42, 162), (98, 162), (102, 190), (124, 190), (130, 162), (182, 162), (182, 214), (42, 214)]),
                     (115, [(40, 164), (100, 164), (104, 190), (124, 190), (130, 164), (182, 164), (182, 213), (40, 213)])],
    'hero-spear': [(108, [(56, 206), (166, 206), (166, 234), (56, 234)]),
                   (125, [(50, 186), (92, 186), (96, 198), (156, 198), (160, 178), (200, 178), (200, 223), (50, 223)]),
                   (118, [(42, 184), (92, 184), (96, 196), (150, 196), (154, 178), (194, 178), (194, 221), (42, 221)])],
    'hero-bow': [(86, [(34, 202), (146, 202), (146, 232), (34, 232)]),
                 (98, [(28, 186), (74, 186), (78, 200), (118, 200), (122, 186), (148, 186), (148, 200), (174, 200), (174, 228), (28, 228)]),
                 (102, [(24, 184), (76, 184), (80, 200), (122, 200), (126, 170), (172, 170), (172, 223), (24, 223)])],
    'hero-crossbow': [(62, [(14, 192), (92, 192), (100, 198), (112, 198), (112, 222), (14, 222)]),
                      (78, [(0, 166), (62, 166), (66, 172), (90, 172), (94, 166), (136, 166), (136, 215), (0, 215)]),
                      (84, [(0, 168), (62, 168), (66, 172), (94, 172), (98, 166), (145, 166), (145, 215), (0, 215)])],
    'hero-chakram': [(98, [(40, 204), (150, 204), (164, 212), (164, 236), (40, 236)]),
                     (150, [(76, 170), (132, 170), (138, 192), (172, 192), (176, 170), (234, 170), (234, 223), (76, 223)]),
                     (128, [(48, 172), (102, 172), (106, 194), (146, 194), (150, 172), (204, 172), (204, 223), (48, 223)])],
    'hero-staff': [(66, [(16, 206), (52, 206), (56, 212), (78, 208), (80, 202), (120, 202), (120, 220), (16, 220)]),
                   (105, [(36, 192), (66, 192), (72, 200), (132, 200), (138, 186), (182, 186), (182, 212), (36, 212)]),
                   (98, [(26, 192), (56, 192), (62, 200), (126, 200), (132, 186), (172, 186), (172, 211), (26, 211)])],
    'hero-tome': [(74, [(16, 208), (52, 208), (56, 219), (84, 219), (88, 207), (134, 207), (134, 234), (16, 234)]),
                  (92, [(18, 202), (58, 202), (62, 207), (124, 207), (128, 197), (172, 197), (172, 224), (18, 224)]),
                  (78, [(4, 199), (42, 199), (46, 208), (110, 208), (114, 197), (158, 197), (158, 222), (4, 222)])],
    'hero-orbs': [(66, [(12, 211), (48, 211), (52, 216), (80, 216), (84, 209), (122, 209), (122, 230), (12, 230)]),
                  (104, [(28, 202), (70, 202), (72, 206), (134, 206), (138, 197), (178, 197), (178, 221), (28, 221)]),
                  (72, [(0, 198), (36, 198), (40, 204), (100, 204), (104, 194), (146, 194), (146, 216), (0, 216)])],
    'skeleton': [(82, [(30, 176), (50, 172), (54, 152), (64, 152), (66, 186), (104, 186), (106, 152), (112, 146), (130, 165), (146, 165), (146, 226), (30, 226)])],
    'cultist': [(62, [(18, 203), (116, 203), (116, 219), (18, 219)])],
    'spitter': [(92, [(30, 182), (70, 182), (74, 202), (108, 202), (112, 176), (152, 176), (152, 224), (30, 224)])],
    'knight': [(92, [(42, 186), (62, 186), (80, 197), (100, 206), (112, 212), (162, 212), (162, 234), (42, 234)])],
    'host': [(58, [(6, 180), (26, 180), (28, 166), (50, 166), (54, 190), (66, 190), (68, 166), (94, 166), (106, 180), (106, 220), (6, 220)])],
    'toller': [(68, [(20, 192), (52, 192), (56, 198), (82, 198), (84, 190), (120, 190), (120, 205), (20, 205)])],
}
RIM = '#1b0f20'


def leg(size, hip, ground, phase, unit, look, far):
    """One leg on a sheet-sized picture. unit: length of one finished pixel; phase: 0 is the heel touching the ground in front, the foot leaves it at 0.5."""
    img = Image.new('RGBA', size)
    d = ImageDraw.Draw(img)
    reach, lift, thick, hips = look.get('reach', 8) * unit, look.get('lift', 6) * unit, look.get('thick', 3.6), look.get('hips', 11.5)
    if phase < 0.5:
        q = phase * 2
        x, up, turn = reach * (1 - 2 * q), 0, (-0.3 if q < 0.12 else 0.45 if q > 0.85 else 0)
        if q > 0.85:
            up = 1.1 * unit
    else:
        q = phase * 2 - 1
        x, up, turn = -reach * math.cos(math.pi * q), lift * math.sin(math.pi * (q * 0.9 + 0.1)) ** 0.8, 0.75 * (1 - q) ** 1.2 - 0.3 * q
    ankle = (hip[0] + x - 0.6 * unit, ground - 3.4 * unit - up)
    # The knee bends forward
    dx, dy = ankle[0] - hip[0], ankle[1] - hip[1]
    far_enough = math.hypot(dx, dy)
    bone = (hips + 0.5) / 2 * unit
    bend = math.sqrt(max(0, bone * bone - far_enough * far_enough / 4))
    knee = (hip[0] + dx / 2 + bend * dy / (far_enough or 1), hip[1] + dy / 2 - bend * dx / (far_enough or 1))
    for width, color in (((thick + 1.8) * unit, RIM), (thick * unit, look['cloth'])):
        d.line([hip, knee, ankle], fill=color, width=round(width), joint='curve')
        for x0, y0 in (hip, knee, ankle):
            d.ellipse([x0 - width / 2, y0 - width / 2, x0 + width / 2, y0 + width / 2], fill=color)
    at = lambda px, py: (ankle[0] + (px * math.cos(turn) - py * math.sin(turn)) * unit, ankle[1] + (px * math.sin(turn) + py * math.cos(turn)) * unit)
    d.polygon([at(*p) for p in ((-3, -1.6), (2.4, -1.6), (2.8, 0.2), (5.6, 0.9), (6.2, 3.4), (-3, 3.4))], fill=RIM)
    d.polygon([at(*p) for p in ((-2.2, -1), (1.7, -1), (2, 0.9), (4.9, 1.6), (5.2, 2.6), (-2.2, 2.6))], fill=look['boot'])
    d.polygon([at(*p) for p in ((-0.4, -1), (1.7, -1), (2, 0.9), (4.6, 1.5), (4.7, 1.9), (-0.4, 1.5))], fill=look['shine'])
    return ImageEnhance.Brightness(img).enhance(0.66) if far else img


def swayed(img, box, shift):
    """Rows of the box slide sideways, the lower the more; shift: finished pixels at the very bottom."""
    x0, y0, x1, y1 = box
    out = img.copy()
    for y in range(max(0, y0), min(img.height, y1)):
        dx = round(shift * ((y - y0) / (y1 - y0)) ** 1.5)
        if not dx:
            continue
        row = img.crop((x0, y, x1, y + 1))
        # An outer edge moves away with the cloth; next to the body the uncovered place keeps its colour
        if dx > 0 and (x0 == 0 or not img.getpixel((x0 - 1, y))[3]):
            out.paste((0, 0, 0, 0), (x0, y, x0 + dx, y + 1))
        if dx < 0 and (x1 >= img.width or not img.getpixel((x1, y))[3]):
            out.paste((0, 0, 0, 0), (x1 + dx, y, x1, y + 1))
        out.alpha_composite(row, (max(0, x0 + dx), y), (max(0, -x0 - dx), 0))
    return out


def run_cycle(img, name, stance, scale):
    """Frames of the run without outlines, each as (picture, x and y of the body in it). stance: 0 is standing, 1 wind-up, 2 attack."""
    look, unit, pad = LOOKS[name], 1 / scale, 12
    middle, area = LEGS[name][stance]
    body = img.copy()
    ImageDraw.Draw(body).polygon(area, fill=(0, 0, 0, 0))
    body = shrink(body, scale, 36)
    size = (img.width + round(2 * pad * unit), img.height)
    out = []
    for i in range(STEPS):
        phase = i / STEPS
        # The body is lowest right after a foot lands and highest between the steps
        bob = (1, 1, 2, 2)[i % 4]
        cloth = body
        if stance == 0 and look.get('skirt'):
            cloth = swayed(cloth, [round(v * scale) for v in look['skirt']], 1.6 * math.sin(phase * 2 * math.pi + 0.6))
        if stance == 0 and look.get('cape'):
            cloth = swayed(cloth, [round(v * scale) for v in look['cape']], -1.2 - 1.2 * math.sin(phase * 4 * math.pi))
        legs = Image.new('RGBA', size)
        for far in (True, False):
            hip = (middle + (pad + (0.8 if far else -0.8)) * unit, img.height - (look.get('hips', 11.5) + bob) * unit)
            legs.alpha_composite(leg(size, hip, img.height, (phase + (0.5 if far else 0)) % 1, unit, look, far))
        frame = shrink(legs, scale, 14)
        full = Image.new('RGBA', (max(frame.width, body.width + pad * 2), body.height + 2))
        full.alpha_composite(frame, (0, full.height - frame.height))
        full.alpha_composite(cloth, (pad, full.height - body.height - bob))
        box = full.getbbox()
        out.append((full.crop((box[0], box[1], box[2], full.height)), pad - box[0], full.height - body.height - bob - box[1]))
    return out
