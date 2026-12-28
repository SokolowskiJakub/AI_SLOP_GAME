"""Cuts the parts of the chronicle, the last screen of a run, out of a Gemini sheet: two open books, four illustrations and four small things.

Usage: python tools/cut_chronicle.py
Input: assets/gfx/sources/chronicle.png   Output: assets/gfx/menu/{book-dead,book-won,plate-1,plate-2,plate-3,plate-dawn,seal,seal-gold,quill,skull}.webp
Needs Pillow (pip install pillow).
"""
from PIL import Image, ImageDraw, ImageFilter

from sheet import GFX

# Widths in pixels of the screen, which is 1920 wide.
BOOK, PLATE = 1620, 470
SMALL = {'seal': 132, 'seal-gold': 104, 'quill': 74, 'skull': 40}
# The quill writes, so it leaves its ink bottle behind: this share of the drawing is the feather.
FEATHER = 0.61
# Holes in the paper of the old book where numbers are written, covered with clean paper from another place: middle, radii and the way to that place.
HOLES = [((888, 416), (46, 44), (-120, -60)), ((805, 397), (24, 20), (-90, -40))]
# The tail of the ribbon hangs below the cover and would cover the keys under the book, so the lowest rows of the sheet go away.
TAIL = 34


def cut(sheet, box, limit=45):
    """The thing in the box without the pink background and its fringe."""
    part = sheet.crop([round(v) for v in box]).convert('RGBA')
    px = part.load()
    for y in range(part.height):
        for x in range(part.width):
            r, g, b, _ = px[x, y]
            if min(r, b) - g > limit:
                px[x, y] = (0, 0, 0, 0)
    part.putalpha(part.getchannel('A').filter(ImageFilter.MinFilter(3)))
    return part.crop(part.getbbox())


def sized(img, width):
    """Whole pixels are enlarged first, so their edges stay sharp in a size that is not a multiple."""
    size = (width, round(img.height * width / img.width))
    big = img.resize((img.width * 3, img.height * 3), Image.NEAREST).convert('RGBa')
    return big.resize(size, Image.LANCZOS).convert('RGBA')


def mended(book):
    for (x, y), (rx, ry), (dx, dy) in HOLES:
        box = (x - rx - 16, y - ry - 16, x + rx + 16, y + ry + 16)
        mask = Image.new('L', (box[2] - box[0], box[3] - box[1]))
        ImageDraw.Draw(mask).ellipse((12, 12, mask.width - 12, mask.height - 12), fill=255)
        book.paste(book.crop((box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy)), box[:2], mask.filter(ImageFilter.GaussianBlur(6)))
    return book


def main():
    sheet = Image.open(GFX / 'sources/chronicle.png').convert('RGB')
    w, h = sheet.width, sheet.height
    save = lambda img, name: img.save(GFX / f'menu/{name}.webp', quality=88, method=6)
    for i, name in enumerate(('book-dead', 'book-won')):
        book = cut(sheet, (i * w / 2, 0, (i + 1) * w / 2, h / 2))
        if name == 'book-dead':
            book = mended(book)
        save(sized(book.crop((0, 0, book.width, book.height - TAIL)), BOOK), name)
    for i, name in enumerate(('plate-1', 'plate-2', 'plate-3', 'plate-dawn')):
        save(sized(cut(sheet, (i * w / 4, h / 2, (i + 1) * w / 4, h * 0.79)), PLATE), name)
    for i, (name, width) in enumerate(SMALL.items()):
        thing = cut(sheet, (i * w / 4, h * 0.79, (i + 1) * w / 4, h))
        if name == 'quill':
            thing = thing.crop((0, 0, thing.width, round(thing.height * FEATHER)))
            thing = thing.crop(thing.getbbox())
        save(sized(thing, width), name)


if __name__ == '__main__':
    main()
