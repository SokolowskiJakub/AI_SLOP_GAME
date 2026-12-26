"""Rysuje kamienie do wysadzenia i bombę. Tymczasowe: arkusz z Gemini może je zastąpić pod tymi samymi nazwami.

Użycie: python tools/rysuj-kamienie.py
Wyjście: assets/gfx/props/rock*.png, assets/gfx/props/ore.png, assets/gfx/items/bomb.png
Wymaga biblioteki Pillow (pip install pillow).
"""
import math
import random

from PIL import Image

from arkusz import GFX, outlined

STONE = [(38, 32, 47), (54, 46, 65), (73, 64, 86), (95, 84, 109), (122, 110, 137), (158, 146, 170)]
IRON = [(34, 34, 50), (54, 57, 78), (78, 84, 110), (108, 118, 146), (150, 162, 188), (226, 234, 242)]
CRYSTAL = [(23, 84, 82), (47, 143, 134), (95, 224, 196), (214, 255, 244)]
BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]


def tone(palette, v, x, y):
    """Jasność 0-1 na kolor palety, z lekkim ditheringiem między stopniami."""
    t = v * (len(palette) - 1) + ((BAYER[(y % 4) * 4 + x % 4] + 0.5) / 16 - 0.5) * 0.35
    return (*palette[max(0, min(len(palette) - 1, round(t)))], 255)


def facets(rng, w, h, count):
    """Głaz z płaskich ścianek: każda ma własne pochylenie, więc światło łamie się na krawędziach."""
    img = Image.new('RGBA', (w, h))
    seeds = []
    for _ in range(count):
        x, y = rng.uniform(0, w), rng.uniform(0, h)
        nx, ny = (x - w / 2) / (w / 2), (y - h / 2) / (h / 2)
        seeds.append((x, y, 0.5 - 0.26 * nx - 0.42 * ny + rng.uniform(-0.09, 0.09)))
    bumps = [rng.uniform(0.9, 1.02) for _ in range(9)]
    for y in range(h):
        for x in range(w):
            dx, dy = (x + 0.5 - w / 2) / (w / 2), (y + 0.5 - h / 2) / (h / 2)
            a = (math.atan2(dy, dx) / math.tau * len(bumps)) % len(bumps)
            i, f = int(a), a % 1
            edge = bumps[i] * (1 - f) + bumps[(i + 1) % len(bumps)] * f
            if (abs(dx) ** 2.7 + abs(dy) ** 2.7) ** (1 / 2.7) > edge:
                continue
            near = sorted((math.hypot(x - sx, (y - sy) * 1.15), v) for sx, sy, v in seeds)
            v = near[0][1]
            if near[1][0] - near[0][0] < 0.9:  # krawędź między ściankami: jasna u góry, ciemna u dołu
                v += 0.16 if dy < 0 else -0.16
            if dy > 0.72:
                v -= 0.14
            img.putpixel((x, y), tone(STONE, max(0, min(1, v)), x, y))
    return img


def crack(img, rng, x, y, steps):
    for _ in range(steps):
        if 0 <= x < img.width and 0 <= y < img.height and img.getpixel((x, y))[3]:
            img.putpixel((x, y), (*STONE[0], 255))
        x += rng.choice((-1, 0, 1))
        y += 1


def ore(img, rng):
    """Kryształy w kamieniu: ten głaz warto rozbić."""
    for cx, cy, size in ((9, 13, 5), (20, 9, 6), (17, 20, 5), (24, 18, 3)):
        lean = rng.uniform(-0.5, 0.5)
        for y in range(-size, size + 1):
            half = (size - abs(y)) * 0.62
            for x in range(-math.ceil(half), math.ceil(half) + 1):
                if abs(x) > half + 0.3:
                    continue
                px, py = cx + x + round(lean * -y), cy + y
                if 0 <= px < img.width and 0 <= py < img.height and img.getpixel((px, py))[3]:
                    edge = abs(x) > half - 0.7
                    img.putpixel((px, py), (*CRYSTAL[0 if edge and x > 0 else 3 if x < 0 and y < 0 and not edge else 2 if x <= 0 else 1], 255))
    return img


def bomb():
    size = 20
    img = Image.new('RGBA', (26, 27))
    for y in range(size):
        for x in range(size):
            dx, dy = (x + 0.5 - size / 2) / (size / 2), (y + 0.5 - size / 2) / (size / 2)
            d = math.hypot(dx, dy)
            if d > 1:
                continue
            light = 0.62 - 0.85 * math.hypot(dx + 0.38, dy + 0.42) + (0.16 if d > 0.86 and dx > 0 and dy > 0 else 0)
            img.putpixel((x, y + 7), tone(IRON, max(0, min(1, light + 0.12)), x, y))
    for x, y in ((5, 11), (6, 11), (5, 12), (6, 10)):
        img.putpixel((x, y), (*IRON[5], 255))
    for x in range(10, 17):
        for y in range(5, 9):
            img.putpixel((x, y), (*(IRON[4] if y == 5 else IRON[3] if x < 14 else IRON[2]), 255))
    for i, (x, y) in enumerate(((14, 4), (15, 3), (16, 3), (17, 2), (18, 2), (19, 3), (20, 3))):
        img.putpixel((x, y), (194, 160, 110, 255) if i % 2 else (138, 100, 62, 255))
    for x, y, c in ((21, 3, (255, 255, 255)), (22, 3, (255, 233, 163)), (21, 2, (255, 233, 163)), (22, 2, (232, 169, 60)), (21, 4, (232, 169, 60)), (23, 1, (232, 169, 60)), (23, 4, (208, 112, 47)), (22, 0, (208, 112, 47)), (24, 2, (208, 112, 47))):
        img.putpixel((x, y), (*c, 255))
    return img.crop(img.getbbox())


def main():
    for n, (name, w, h, count) in enumerate((('rock', 32, 31, 9), ('rock-2', 30, 27, 8), ('rock-3', 32, 34, 11), ('ore', 32, 31, 9))):
        rng = random.Random(40 + n)
        img = facets(rng, w, h, count)
        crack(img, rng, rng.randint(9, 20), rng.randint(6, 12), rng.randint(6, 11))
        if name == 'ore':
            img = ore(img, rng)
        outlined(img).save(GFX / f'props/{name}.png')
    outlined(bomb()).save(GFX / 'items/bomb.png')


if __name__ == '__main__':
    main()
