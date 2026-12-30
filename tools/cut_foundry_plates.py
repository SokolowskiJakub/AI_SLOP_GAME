"""Cuts the iron that is set into the floor of the Foundry: plates, a drain, cart tracks with a turntable, and the rails along the channels.

Usage: python tools/cut_foundry_plates.py
Input: assets/gfx/sources/foundry-plates.png   Output: assets/gfx/dungeon/{iron-*,track*,turntable,rail,rail-joint}.png
Needs Pillow (pip install pillow). src/art/ironwork.ts puts the pieces together.
"""
from PIL import Image, ImageOps, ImageStat

from sheet import GFX, quantized

# Places on the sheet: left, top, right, bottom. Sizes are in pixels of the picture; a tile has 32 of them, and a rail is 12 wide.
# People fight on top of all this, so every piece is darkened to an average brightness.
PIECES = {
    'iron-plate': ((135, 51, 538, 453), (64, 64), 60),
    'iron-plate-worn': ((807, 51, 1210, 453), (64, 64), 60),
    'iron-plate-bell': ((1397, 86, 1964, 417), (96, 64), 64),
    'iron-drain': ((2151, 51, 2554, 453), (32, 32), 54),
    # Four sleepers, and the gap before the next one, so that the pieces follow each other
    'track': ((174, 556, 498, 944), (32, 40), 60),
    'track-bent': ((846, 556, 1172, 944), (32, 40), 60),
    'track-end': ((1506, 572, 1854, 944), (34, 38), 60),
    'turntable': ((2151, 555, 2554, 957), (48, 48), 62),
    'rail-joint': ((1541, 1135, 1684, 1278), (12, 12), 74),
}
# The rail on the sheet has two edges with rivets, and the one in the game only one, at the metal. Four rivets for every tile.
# Its left half, turned over, is the plain one; the right half has been stained by heat. left, right, turned over
RAIL, RAIL_TOP, RAIL_TALL, RAIL_LIGHT = [(224, 352, True), (896, 1024, True), (320, 448, False), (991, 1119, False)], 1068, 343, 74


def surface(img, size, light, pale=0.2):
    """A piece in its final size, a little paler than on the sheet and as dark as the floor needs."""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, _ = px[x, y]
            if min(r, b) - g > 45:
                px[x, y] = (0, 0, 0, 0)
    small = quantized(img.convert('RGBa').resize(size, Image.BOX).convert('RGBA'), 32)
    alpha, gray = small.getchannel('A'), ImageOps.grayscale(small.convert('RGB'))
    k = light / ImageStat.Stat(gray, alpha.point(lambda a: 255 if a else 0)).mean[0]
    out = Image.blend(small.convert('RGB'), Image.merge('RGB', (gray,) * 3), pale).point(lambda v: min(255, int(v * k)))
    out.putalpha(alpha)
    return out


def main():
    sheet = Image.open(GFX / 'sources/foundry-plates.png').convert('RGBA')
    for name, (box, size, light) in PIECES.items():
        surface(sheet.crop(box), size, light).save(GFX / f'dungeon/{name}.png', optimize=True)
        print(name, size)
    rails = Image.new('RGBA', (12 * len(RAIL), 32))
    for i, (left, right, turned) in enumerate(RAIL):
        img = sheet.crop((left, RAIL_TOP, right, RAIL_TOP + RAIL_TALL))
        # The colours of hot iron are only a hint, and the edge on the floor is dark like the one at the metal
        rail = surface(ImageOps.mirror(img) if turned else img, (12, 32), RAIL_LIGHT, 0.2 if turned else 0.5)
        rail.paste((19, 12, 14, 255), (0, 0, 1, 32))
        rail.paste((122, 106, 95, 255), (1, 0, 2, 32))
        rails.paste(rail, (i * 12, 0))
    rails.save(GFX / 'dungeon/rail.png', optimize=True)
    print('rail', rails.size)


if __name__ == '__main__':
    main()
