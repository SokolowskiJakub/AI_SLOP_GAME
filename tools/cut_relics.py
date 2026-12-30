"""Cuts 36 artifacts, eight spells with their effects and the helpers that come with them out of four Gemini sheets on pink.

Usage: python tools/cut_relics.py
Input: assets/gfx/sources/{artifacts-1,artifacts-2,spells,helpers}.png
Output: assets/gfx/items/*.png, assets/gfx/effects/*.png and assets/gfx/dungeon/{treasure-x,dug-hole}.png
How the same artifacts look on the hero: tools/cut_gear.py.
Needs Pillow (pip install pillow).
"""
from PIL import Image

from sheet import DENSITY, GFX, cut, outlined, quantized, shrink

FIRST = ['bottle', 'slingshot', 'loyalty', 'rabbitfoot', 'thirdHand', 'monocle', 'bracelet', 'spurs', 'potLid', 'piggy',
         'crucible', 'runeGlove', 'crystalBall', 'fireflies', 'pickaxe', 'banana', 'regenerate', 'ironBall', 'retort', 'chefhat']
SECOND = ['fingerless', 'signet', 'breakfast', 'socks', 'glasses', 'carrot', 'coffee', 'trousers', 'treasureMap', 'premium',
          'tameMimic', 'pawnTicket', 'captcha', 'trainingData', 'hamster', 'throwingHat']
CROSS, HOLE, FIREFLY = 16, 17, (18, 19)
SPELLS = ['firewall', 'bell', 'stoneEye', 'soulChain', 'undo', 'hallucination', 'swap', 'double']
# Longer side of an item in world pixels.
ITEM = 15
# Where the rows of the last two sheets begin and end: the drawings do not keep to an even grid.
ROWS = {'spells': (0, 400, 768, 1180, 1512), 'helpers': (0, 407, 758, 1080, 1327, 1512)}
# Strips of the sheet with spells (6 columns): cells, width in world pixels, and the box of the cell that all frames share, in pixels of the sheet.
EFFECTS = {
    'flame-wall': ((8, 9, 10, 11), 26, None),
    'great-bell': ((12,), 34, None),
    'stone-eye': ((13, 14, 15, 16), 21, (98, 56, 352, 376)),
    'eye-bolt': ((17,), 24, None),
    'soul-chain': ((18,), 30, None),
    'shackle': ((19,), 24, None),
    'undo-clock': ((20,), 40, None),
    'swap-ring': ((21,), 32, None),
    'double-burst': ((22,), 76, None),
    'smoke-ring': ((23,), 40, None),
}
# These are cold light, but the pink behind them has made their edges violet.
COLD = {'eye-bolt', 'soul-chain', 'shackle', 'swap-ring', 'double-burst'}
# The same for the sheet with helpers (4 columns). Balls stand in the middle of their frames, so that they roll without a jump.
HELPERS = {
    'tame-mimic': ((0, 1, 2, 3), 20, 'union'),
    'spell-rat': ((4, 5, 6, 7), 25, 'union'),
    'captcha-board': ((12, 13, 14, 15), 14, 'union'),
    'crit-star': ((16, 17), 18, 'middle'),
    'blood-drops': ((18,), 7, None),
    'eye-mist': ((19,), 36, None),
}
# Pixels from one link of a chain to the next.
LINK = 15
BALLS, BALL_AT, BALL_HALF, BALL_WIDE = (8, 9, 10, 11), ((336, 187), (328, 164), (336, 140), (339, 164)), 172, 18


def sheet(name):
    return Image.open(GFX / f'sources/{name}.png').convert('RGB')


def save(img, path):
    img.save(GFX / f'{path}.png', optimize=True)
    print(path, img.size)


def whole(img, index, cols, rows, limit=26):
    """The cell without the pink, in its full size."""
    w, c, r = img.width / cols, index % cols, index // cols
    cell = img.crop((round(c * w), rows[r], round(c * w) + int(w), rows[r + 1])).convert('RGBA')
    px = cell.load()
    for y in range(cell.height):
        for x in range(cell.width):
            cr, cg, cb, _ = px[x, y]
            if min(cr, cb) - cg > limit:
                px[x, y] = (0, 0, 0, 0)
    return cell


def strip(frames, wide, colors=40, line=True):
    """Frames of one size in a row, in the size of the game."""
    k = wide * DENSITY / frames[0].width
    size = (round(frames[0].width * k), round(frames[0].height * k))
    row = Image.new('RGBA', (size[0] * len(frames), size[1]))
    for i, f in enumerate(frames):
        row.paste(f.convert('RGBa').resize(size, Image.BOX).convert('RGBA'), (i * size[0], 0))
    row = quantized(row, colors)
    if not line:
        return row
    parts = [outlined(row.crop((i * size[0], 0, (i + 1) * size[0], size[1]))) for i in range(len(frames))]
    out = Image.new('RGBA', (parts[0].width * len(parts), parts[0].height))
    for i, p in enumerate(parts):
        out.paste(p, (i * p.width, 0))
    return out


def together(cells, how):
    """All cells cut to the same box: the one that holds every drawing, or one with the middle of each drawing in its middle."""
    boxes = [c.getbbox() for c in cells]
    if how == 'middle':
        half = max(max(b[2] - b[0], b[3] - b[1]) for b in boxes) // 2 + 1
        out = []
        for c, b in zip(cells, boxes):
            part, square = c.crop(b), Image.new('RGBA', (half * 2, half * 2))
            square.paste(part, (half - part.width // 2, half - part.height // 2))
            out.append(square)
        return out
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    return [c.crop(box) for c in cells]


def cold(img):
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            px[x, y] = (min(r, g), g, b, a)
    return img


def round_base(row, frames, deep=9):
    """Fire drawn on a straight line gets a round, ragged foot, so that flames can stand one behind another."""
    px, wide = row.load(), row.width // frames
    for x in range(row.width):
        side = abs((x % wide + 0.5) / wide * 2 - 1)
        for y in range(round(row.height - deep * (1 - (1 - side ** 2) ** 0.5) - x * 7 % 3), row.height):
            px[x, y] = (0, 0, 0, 0)
    return row


def lens(img):
    """A few pink pixels that the cracked glass has kept."""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a and min(r, b) - g > 8:
                px[x, y] = (g, g, max(g, b), a)
    return img


def items():
    for name, keys in (('artifacts-1', FIRST), ('artifacts-2', SECOND)):
        img = sheet(name)
        for i, key in enumerate(keys):
            part = cut(img, i, 5, 4, limit=26)
            icon = shrink(part, ITEM * DENSITY / max(part.size), 32)
            save(outlined(lens(icon) if key == 'glasses' else icon), f'items/{key}')
    img = sheet('artifacts-2')
    for cell, name, wide in ((CROSS, 'treasure-x', 18), (HOLE, 'dug-hole', 24)):
        part = cut(img, cell, 5, 4, limit=26)
        save(shrink(part, wide * DENSITY / part.width, 24), f'dungeon/{name}')
    flies = [whole(img, i, 5, [round(img.height * k / 4) for k in range(5)]) for i in FIREFLY]
    save(strip(together(flies, 'union'), 9, 24, False), 'effects/firefly')
    img = sheet('spells')
    for i, key in enumerate(SPELLS):
        part = cut(img, i, 6, 4, limit=26)
        save(outlined(shrink(part, ITEM * DENSITY / max(part.size), 32)), f'items/{key}')


def critical():
    """The sign of critical hits: the star that flashes over whoever takes one."""
    part = whole(sheet('helpers'), HELPERS['crit-star'][0][0], 4, ROWS['helpers'])
    part = part.crop(part.getbbox())
    save(outlined(shrink(part, ITEM * DENSITY / max(part.size), 24)), 'items/critical')


def rust_chain():
    """One link of the chain of souls in the colours of the anchor; the pieces join into a chain of any length."""
    chain, ramp = Image.open(GFX / 'effects/soul-chain.png').convert('RGBA'), ((39, 12, 14), (70, 28, 24), (107, 55, 40), (144, 84, 57), (178, 128, 96))
    px = chain.load()
    for y in range(chain.height):
        for x in range(chain.width):
            r, g, b, a = px[x, y]
            q = max(0, min(0.999, (r + g + b - 330) / 435)) * (len(ramp) - 1)
            lo, hi = ramp[int(q)], ramp[int(q) + 1]
            px[x, y] = (*(round(c + (d - c) * (q % 1)) for c, d in zip(lo, hi)), 255 if a > 110 else 0)
    line = outlined(chain)
    save(line.crop((LINK, 0, LINK * 2, line.height)), 'effects/rust-chain')


def effects():
    for name, wanted, cols in (('spells', EFFECTS, 6), ('helpers', HELPERS, 4)):
        img = sheet(name)
        for key, (cells, wide, how) in wanted.items():
            frames = [whole(img, i, cols, ROWS[name]) for i in cells]
            frames = [f.crop(how) for f in frames] if isinstance(how, tuple) else together(frames, how)
            row = strip(frames, wide, line=key in ('great-bell', 'stone-eye', 'tame-mimic', 'spell-rat', 'captcha-board'))
            if key == 'flame-wall':
                row = round_base(row, len(cells))
            save(cold(row) if key in COLD else row, f'effects/{key}')
    img = sheet('helpers')
    balls = [whole(img, i, 4, ROWS['helpers']).crop((x - BALL_HALF, y - BALL_HALF, x + BALL_HALF, y + BALL_HALF)) for i, (x, y) in zip(BALLS, BALL_AT)]
    save(strip(balls, BALL_WIDE), 'effects/iron-ball')


if __name__ == '__main__':
    items()
    critical()
    effects()
    rust_chain()
