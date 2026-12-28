"""Draws the sketch over which the chests and the mimic are painted: everything straight from the front, in a grid of 4 columns and 4 rows.

Usage: python tools/draw_chest_guide.py
Output: assets/gfx/guides/chests.png
Needs Pillow (pip install pillow).
"""
from PIL import Image, ImageDraw

from sheet import GFX, OUTLINE

COLS, ROWS, CELL, PIXEL = 4, 4, (96, 54), 7
PINK = (255, 0, 255, 255)
# A chest is as wide as its picture in the game; everything stands on the same line.
WIDE, BOX, LID, GROUND = 36, 18, 13, 50
LEFT, MIDDLE, RIGHT = (CELL[0] - WIDE) // 2, CELL[0] // 2, (CELL[0] + WIDE) // 2
WOOD = dict(plank='#94602f', seam='#6e4420', band='#77777f', light='#a6a6ae', hole='#23150f')
IRON = dict(plank='#5a6272', seam='#434a58', band='#b98a35', light='#e3bd62', hole='#14161f')
TOOTH, TONGUE, EYE, PAW, CLAW, FLAME, COIN = '#eee0b4', '#b23a48', '#ffd23a', '#3f6b62', '#d9c9a0', '#ffc45a', '#f0b93a'


class Cell:
    def __init__(self):
        self.img = Image.new('RGBA', CELL)
        self.d = ImageDraw.Draw(self.img)

    def rect(self, x, y, w, h, color):
        if w > 0 and h > 0:
            self.d.rectangle((x, y, x + w - 1, y + h - 1), fill=color)

    def bands(self, top, h, look):
        """Iron straps at the corners and at both sides of the lock, the same on the lid and on the box."""
        for x, w in ((LEFT, 4), (LEFT + 10, 3), (RIGHT - 13, 3), (RIGHT - 4, 4)):
            self.rect(x, top, w, h, look['band'])
            self.rect(x, top, 1, h, look['light'])

    def box(self, bottom, look, lock=True):
        top = bottom - BOX
        self.rect(LEFT, top, WIDE, BOX, look['plank'])
        for y in (top + 7, top + 11):
            self.rect(LEFT, y, WIDE, 1, look['seam'])
        self.bands(top, BOX, look)
        for y in (top, bottom - 3):
            self.rect(LEFT, y, WIDE, 3, look['band'])
            self.rect(LEFT, y, WIDE, 1, look['light'])
        if lock:
            self.lock(top + 1, look)

    def lock(self, top, look):
        """Only the iron chest has a keyhole; the wooden one needs no key, so it has a plain latch."""
        if look is WOOD:
            self.rect(MIDDLE - 3, top, 6, 7, OUTLINE)
            self.rect(MIDDLE - 2, top, 4, 6, look['light'])
            self.rect(MIDDLE - 1, top + 3, 2, 1, OUTLINE)
            return
        self.rect(MIDDLE - 4, top, 8, 9, OUTLINE)
        self.rect(MIDDLE - 3, top, 6, 8, look['light'])
        self.rect(MIDDLE - 1, top + 2, 2, 4, OUTLINE)

    def lid(self, bottom, look):
        """The outside of a closed lid: a barrel seen from the front, so it is only rounded at the upper corners."""
        top = bottom - LID
        self.rect(LEFT, top, WIDE, LID, look['plank'])
        for y in (top + 3, top + 7):
            self.rect(LEFT, y, WIDE, 1, look['seam'])
        self.bands(top, LID, look)
        self.rect(LEFT, bottom - 3, WIDE, 3, look['band'])
        self.rect(LEFT, bottom - 3, WIDE, 1, look['light'])
        self.rect(MIDDLE - 3, bottom - 4, 6, 4, look['light'])
        for row, gap in enumerate((4, 2, 1, 1)):
            for x in (LEFT, RIGHT - gap):
                self.rect(x, top + row, gap, 1, (0, 0, 0, 0))

    def leaning_lid(self, bottom, look):
        """The inside of a lid that has been thrown back."""
        top = bottom - 16
        self.rect(LEFT, top, WIDE, 16, look['band'])
        self.rect(LEFT, top, WIDE, 1, look['light'])
        self.rect(LEFT + 3, top + 3, WIDE - 6, 13, look['hole'])
        for y in (top + 7, top + 11):
            self.rect(LEFT + 4, y, WIDE - 8, 1, look['seam'])
        for row, gap in enumerate((3, 1)):
            for x in (LEFT, RIGHT - gap):
                self.rect(x, top + row, gap, 1, (0, 0, 0, 0))

    def teeth(self, top, bottom):
        """Fangs of the lid and of the box around a dark mouth."""
        self.rect(LEFT + 1, top, WIDE - 2, bottom - top, '#1a0a10')
        for row in range(min(3, (bottom - top + 1) // 2)):
            for x in range(LEFT + 2, RIGHT - 4, 6):
                self.rect(x + row // 2, top + row, 3 - row, 1, TOOTH)
                self.rect(x + 3 + row // 2, bottom - 1 - row, 3 - row, 1, TOOTH)

    def eyes(self, y, size=2):
        for x in (MIDDLE - 7, MIDDLE + 7 - size):
            self.rect(x - 1, y - 1, size + 2, size + 2, '#c9451f')
            self.rect(x, y, size, size, EYE)

    def tongue(self, *points):
        self.d.line(points, fill=OUTLINE, width=6, joint='curve')
        self.d.line(points, fill=TONGUE, width=4, joint='curve')

    def paw(self, x, y, up=0, side=1):
        """A short thick leg with claws; it comes out from under the box."""
        self.d.line([(x, y - 6 - up), (x + side * 2, y - 2 - up)], fill=PAW, width=6)
        self.rect(x + side * 2 - 4, y - 3 - up, 8, 3, PAW)
        for i in range(3):
            self.rect(x + side * 2 - 3 + i * 3, y - 1 - up, 1, 1, CLAW)

    def tilted(self, angle, pivot):
        self.img = self.img.rotate(angle, Image.NEAREST, center=pivot)
        self.d = ImageDraw.Draw(self.img)


def chest(look, gap=0, opened=False, glow=None):
    c = Cell()
    top = GROUND - BOX
    if opened:
        c.leaning_lid(top - 4, look)
        c.rect(LEFT, top - 4, WIDE, 4, look['band'])
        c.rect(LEFT + 2, top - 4, WIDE - 4, 4, look['hole'])
    elif gap:
        c.rect(LEFT + 2, top - gap, WIDE - 4, gap, glow)
        c.lid(top - gap, look)
    c.box(GROUND, look)
    if not opened and not gap:
        c.lid(top, look)
        c.lock(top - 2, look)
    return c


def disguised():
    c = chest(WOOD)
    c.rect(MIDDLE + 5, GROUND - BOX - 2, 11, 3, '#1a0a10')
    c.rect(MIDDLE + 9, GROUND - BOX - 2, 3, 3, EYE)
    return c


def mimic(lift=5, gap=9, paws=((-12, 0), (12, 0)), tilt=0, tongue=(), eyes=True):
    c = Cell()
    for x, up in paws:
        c.paw(MIDDLE + x, GROUND, up, 1 if x > 0 else -1)
    bottom = GROUND - lift
    c.teeth(bottom - BOX - gap, bottom - BOX)
    if eyes and gap > 5:
        c.eyes(bottom - BOX - gap // 2 - 1)
    c.box(bottom, WOOD, lock=False)
    c.lid(bottom - BOX - gap, WOOD)
    if tongue:
        c.tongue(*[(MIDDLE + x, bottom - BOX + y) for x, y in tongue])
    if tilt:
        c.tilted(tilt, (MIDDLE, GROUND))
    return c


def waking():
    c = mimic(lift=0, gap=6, paws=(), eyes=False)
    c.eyes(GROUND - BOX - 4)
    c.tongue((MIDDLE + 1, GROUND - BOX - 1), (MIDDLE + 2, GROUND - BOX + 3))
    return c


def stunned():
    c = Cell()
    for x in (-15, 15):
        c.paw(MIDDLE + x, GROUND, 0, 1 if x > 0 else -1)
    c.teeth(GROUND - 2 - BOX - 6, GROUND - 2 - BOX)
    lid = Cell()
    lid.lid(GROUND - 2 - BOX - 4, WOOD)
    lid.tilted(-9, (LEFT, GROUND - BOX - 8))
    c.img.alpha_composite(lid.img)
    c.d = ImageDraw.Draw(c.img)
    c.box(GROUND - 2, WOOD, lock=False)
    c.tongue((MIDDLE + 4, GROUND - BOX - 2), (MIDDLE + 5, GROUND - 6), (MIDDLE + 14, GROUND - 2), (MIDDLE + 24, GROUND - 2))
    return c


def remains():
    c = Cell()
    c.box(GROUND, WOOD, lock=False)
    for i in range(9):  # the upper edge is broken off
        x = LEFT + i * 4
        c.d.polygon([(x, GROUND - BOX), (x + 4, GROUND - BOX), (x + 2 + i % 2, GROUND - 9 + i * 5 % 4)], fill=(0, 0, 0, 0))
    for x in (-8, 6):
        c.d.polygon([(MIDDLE + x, GROUND - 9), (MIDDLE + x + 4, GROUND - 9), (MIDDLE + x + 2, GROUND - 14)], fill=TOOTH)
    for x, w in ((-30, 9), (22, 10)):
        c.rect(MIDDLE + x, GROUND - 3, w, 2, WOOD['plank'])
    for x in (-24, 20, 27):
        c.rect(MIDDLE + x, GROUND - 6, 3, 2, COIN)
    return c


def main():
    cells = [
        chest(WOOD), chest(WOOD, gap=4, glow=FLAME), chest(WOOD, opened=True), disguised(),
        chest(IRON), chest(IRON, gap=4, glow=FLAME), chest(IRON, opened=True), waking(),
        mimic(gap=11, tongue=((4, -2), (6, 6), (14, 10))), mimic(gap=7, tongue=((4, -1), (5, 5))),
        mimic(gap=7, paws=((-12, 4), (12, 0)), tilt=-5, tongue=((4, -1), (6, 5))), mimic(gap=7, paws=((-12, 0), (12, 4)), tilt=5, tongue=((4, -1), (3, 5))),
        mimic(lift=2, gap=3, paws=((-17, 0), (17, 0))), mimic(lift=6, gap=10, paws=((-20, 3), (20, 3)), tongue=((4, -3), (15, -1), (26, -6))), stunned(), remains(),
    ]
    sheet = Image.new('RGBA', (CELL[0] * COLS, CELL[1] * ROWS), PINK)
    for i, c in enumerate(cells):
        sheet.alpha_composite(c.img, (i % COLS * CELL[0], i // COLS * CELL[1]))
    sheet.resize((sheet.width * PIXEL, sheet.height * PIXEL), Image.NEAREST).convert('RGB').save(GFX / 'guides/chests.png', optimize=True)


if __name__ == '__main__':
    main()
