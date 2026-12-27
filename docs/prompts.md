# Prompts for the looks of items and weapons

Eight prompts for eight sheets, for Gemini. Each one paints over a guide from `assets/gfx/guides/`, made by `tools/draw_gear_guide.py`. Attach the pictures named above the prompt, in that order, and save the result in `assets/gfx/sources/` under the name given there. The older prompts (runs and walks) are in [handoff.md](handoff.md).

| Sheet | State |
|---|---|
| 1. `wear-1`, 2. `wear-2` | in the game, cut by `tools/cut_gear.py`; only the Iron Boots of `wear-2` are not shown yet |
| 3. to 8. `forge-1` to `forge-6` | in the game, cut by `tools/cut_gear.py` |

What the first two sheets taught: painting over the guide works, the grid stays even and every combination comes out readable. Black and dark brown things vanish on the dark clothes, so the prompts ask for light edges. A thing for one side was drawn on both sides, and an eye for the forehead landed on the face, so places have to be named very exactly. The green comes back muted, not pure; the script looks for "clearly more green than red and blue".

## Why eight sheets are enough for every combination

| What | Count |
|---|---|
| transformations of a weapon, counted for each of the ten weapons | 116 |
| pairs of transformations, as many as a run of three floors can give | 634 |
| of these, pairs in which both change the weapon itself | 346 |

Drawing every pair would take 634 pictures, and with ten floors there would be thousands of combinations. So a look is put together from layers, and every combination exists without its own drawing:

1. **Shape**, drawn with all its combinations: Whirl, Giant's Edge and Shockwave for each melee weapon; Soul Hunters, Ricochet, Blast Tips and Fan for the bow and the crossbow; the last three for the staff.
2. **Material**, coloured by the game: Blood Steel turns the metal dark red, Glass Scythe and the artifact Glass Blade turn the weapon to glass.
3. **Ornament**, a small drawing fixed to any shape: Vampirism, Hungry Magic, Rampage and Chain Lightning. The chakram, the tome and the orbs have no shapes of their own, so they get a full drawing for each of the four, and the ornament serves for the second one.
4. **Ghost**, made by the game: Echo draws a pale copy of the weapon behind it.
5. **On the body**: Cutting Dodge, Void Step and Fire Trail change the hero, not the weapon.

Artifacts are drawn once and fit all ten heroes, because every hero has the same hood and nearly the same body. Three of the 32 need no drawing: the Helpful Imp already flies next to the hero, the Glass Blade is a material, and the Last Breath is a mist made in code.

## 1. Things worn, first sheet

Attach: `assets/gfx/guides/wear.png`, then `assets/gfx/guides/pair-1.png`. Save as `assets/gfx/sources/wear-1.png`.

```text
Two pictures are attached. Picture 1 is a strict grid of 4 columns and 4 rows, and in every cell stands the same green mannequin. Picture 2 shows two heroes of a dark fantasy game, only as a reference for the style and the pixel size.
Repaint picture 1: put one thing from the list on every mannequin, one thing per cell, from left to right, row by row. Paint only that thing. The mannequin stays pure green, in the same cell, the same place, the same size and the same pose, without clothes, colours or a face.
Every thing is made to fit this figure, turned to the right like the figure, and it is painted whole on top of the green, also things worn on the back: no part of a thing is hidden behind the mannequin. Nothing in the things is bright green.
1. A cracked golden crown with one broken point, sitting on top of the hood.
2. A black leather executioner's hood that covers the whole hood, with rough stitches along the middle; the opening for the face stays green.
3. A thick, half melted grave candle with a pale yellow flame, standing on top of the hood, wax running down.
4. A big bloodshot yellow eye with a slit pupil, open on the forehead of the hood.
5. A long black raven feather, stuck in the hood and pointing back and up.
6. A necklace of five large yellowed fangs on a leather cord, around the neck.
7. A dark red glowing stone in an iron setting, a brooch in the middle of the chest.
8. A small old human skull, sitting on the shoulder on the left side of the picture.
9. Sharp pale blue ice crystals, growing out of the shoulder on the right side of the picture.
10. An old rusty chainmail shirt with short sleeves, covering the body from the neck to below the belt.
11. A very long parchment contract with tiny scribbles and a red wax seal, hanging from the belt at the back and trailing to the ground on the left.
12. A glass jar with a small blue white ghost inside, strapped to the upper back, sticking out on the left.
13. A round mirror shield with a silver rim, hung on the back, sticking out on the left.
14. A cracked clay burial urn with a dark lid, strapped low on the back, sticking out on the left.
15. A cloak of dark brown twisted thorny vines, from the shoulders down the back, sticking out on the left.
16. A huge riveted steel gauntlet, much bigger than the hand, on the fist on the right side of the picture.
Pixel art in exactly the same style and pixel size as the attached pictures: dark fantasy, chunky pixels, dark outline, hard pixel edges, muted colours, light from the top left. Big, simple shapes that are easy to read, because the drawing will be very small in the game. Flat pure magenta background #FF00FF, no gradients, no shadows on the background, no glow around things, no grid lines, no text, no numbers. Nothing pink or magenta in the drawings. 16:9, everything whole and inside its own cell.
```

## 2. Things worn, second sheet

Attach: `assets/gfx/guides/wear.png`, then `assets/gfx/guides/pair-1.png`. Save as `assets/gfx/sources/wear-2.png`.

```text
Two pictures are attached. Picture 1 is a strict grid of 4 columns and 4 rows, and in every cell stands the same green mannequin. Picture 2 shows two heroes of a dark fantasy game, only as a reference for the style and the pixel size.
Repaint picture 1: put one thing from the list on every mannequin, one thing per cell, from left to right, row by row. Paint only that thing. The mannequin stays pure green, in the same cell, the same place, the same size and the same pose, without clothes, colours or a face.
Every thing is made to fit this figure, turned to the right like the figure, and it is painted whole on top of the green, also things worn on the back: no part of a thing is hidden behind the mannequin. Nothing in the things is bright green. "Left" and "right" always mean the left and right side of the picture. A thing is painted once, only in the place named in the list, never a second time on the other side. The dark opening of the hood stays free.
The heroes wear dark clothes, so every thing, also a black one, has light edges and clear highlights and stands out from the figure. Things that hang from the belt are exaggerated: each is about as big as the dark opening of the hood.
1. A wide brown leather belt around the waist with three round black bombs with short fuses, side by side at the front.
2. A big iron ring with three long old keys, hanging from the belt at the left edge of the body.
3. A round glass flask with sickly yellow bile and a cork, hanging from the middle of the belt.
4. An hourglass with pale sand in a wooden frame, its glass cracked, hanging from the belt at the right edge of the body.
5. Two large white dice carved of bone, hanging from the belt on a long cord, low, next to the right knee.
6. A golden chalice full of dark red blood, hooked to the belt a little left of the middle.
7. A light brown leather strap across the chest, from the left shoulder to the right hip, with a big pale grey whetstone in a buckle in the middle of the chest.
8. A dark lodestone with iron nails and two golden coins stuck to it, hanging from the belt on a long cord, low, next to the left knee.
9. A small iron lamp with glowing orange ash inside and a thin wisp of grey smoke, hanging in the air left of the head from a short crooked stick that is tied to the back.
10. A small golden bell with two yellow sparks, hanging from the tip of the hood at the back, on the left.
11. Three silver bowstrings wound around the forearm on the left, with loose ends.
12. Three thin golden rings, one behind another, floating around the fist on the left.
13. A pair of heavy riveted iron boots, one on each foot, bigger than the feet, with a gap between them.
14. A short torn cape of dark violet grey cloth with a row of shiny curved steel blades sewn along its lower edge, from the shoulders down the back, sticking out on the left.
15. Dark violet smoke with tiny white stars that swallows the feet and the hem of the robe.
16. Orange and yellow flames bursting from both heels and streaming back to the left.
Violet is always dark violet, never pink. Pixel art in exactly the same style and pixel size as the attached pictures: dark fantasy, chunky pixels, dark outline, hard pixel edges, muted colours, light from the top left. Big, simple shapes that are easy to read, because the drawing will be very small in the game. Flat pure magenta background #FF00FF, no gradients, no shadows on the background, no glow around things, no grid lines, no text, no numbers. Nothing pink or magenta in the drawings. 16:9, everything whole and inside its own cell.
```

## 3. Sword and axe

Attach: `assets/gfx/guides/forge-1.png`. Save as `assets/gfx/sources/forge-1.png`.

```text
One picture is attached: a strict grid of 4 columns and 4 rows with eight swords and eight axes, all lying level and pointing to the right.
Repaint it as a blacksmith's catalogue: in every cell the same weapon gets the changes from the list, in the same place, at the same angle and with the same pixel size. The grip or the shaft stays where it is, because a hand will hold it there. The weapons hang alone: no hands, no people, no sparks or lines of movement.
Rows 1 and 2 are the sword, rows 3 and 4 are the axe. The 8 cells of a weapon, from left to right, row by row:
1. unchanged
2. change A
3. change B
4. change C
5. A and B together
6. A and C together
7. B and C together
8. A, B and C together
The changes of the sword: A, a second, shorter blade grows out of the other end of the grip and points to the left; B, the blade is one and a half times as long and as wide, thick and heavy, with notches and iron bands; C, the blade has a wavy edge like a flamberge and a line of pale blue glowing runes along the middle.
The changes of the axe: A, the axe is double-headed, with two equal blades, one below and one above the shaft; B, the head is one and a half times as long and as wide, thick and heavy, with notches and iron bands; C, the cutting edge is wavy, and pale blue glowing runes are carved into the head.
Where changes are combined, every one of them is clearly visible in the same drawing. A weapon without change C has no runes and no wavy edge, and one without change B keeps its size.
Pixel art in exactly the same style and pixel size as the attached pictures: dark fantasy, chunky pixels, dark outline, hard pixel edges, muted colours, light from the top left. Big, simple shapes that are easy to read, because the drawing will be very small in the game. Flat pure magenta background #FF00FF, no gradients, no shadows on the background, no glow around things, no grid lines, no text, no numbers. Nothing pink or magenta in the drawings. 16:9, everything whole and inside its own cell.
```

## 4. Dagger and spear

Attach: `assets/gfx/guides/forge-2.png`. Save as `assets/gfx/sources/forge-2.png`.

```text
One picture is attached: a strict grid of 4 columns and 4 rows with eight daggers and eight spears, all lying level and pointing to the right.
Repaint it as a blacksmith's catalogue: in every cell the same weapon gets the changes from the list, in the same place, at the same angle and with the same pixel size. The grip or the shaft stays where it is, because a hand will hold it there. The weapons hang alone: no hands, no people, no sparks or lines of movement.
Rows 1 and 2 are the dagger, rows 3 and 4 are the spear. The 8 cells of a weapon, from left to right, row by row:
1. unchanged
2. change A
3. change B
4. change C
5. A and B together
6. A and C together
7. B and C together
8. A, B and C together
The changes of the dagger: A, a second blade, just like the first, grows out of the other end of the grip and points to the left; B, the blade is one and a half times as long and as wide, thick and heavy, with notches and iron bands; C, the blade is wavy like a kris and has a line of pale blue glowing runes along the middle.
The changes of the spear: A, a second, smaller spearhead sits on the other end of the shaft and points to the left; B, the spearhead is one and a half times as long and as wide, thick and heavy, with notches and iron bands; C, the spearhead has a wavy edge and pale blue glowing runes along the middle.
Where changes are combined, every one of them is clearly visible in the same drawing. A weapon without change C has no runes and no wavy edge, and one without change B keeps its size.
Pixel art in exactly the same style and pixel size as the attached pictures: dark fantasy, chunky pixels, dark outline, hard pixel edges, muted colours, light from the top left. Big, simple shapes that are easy to read, because the drawing will be very small in the game. Flat pure magenta background #FF00FF, no gradients, no shadows on the background, no glow around things, no grid lines, no text, no numbers. Nothing pink or magenta in the drawings. 16:9, everything whole and inside its own cell.
```

## 5. Bow

Attach: `assets/gfx/guides/forge-3.png`. Save as `assets/gfx/sources/forge-3.png`.

```text
One picture is attached: a strict grid of 4 columns and 4 rows with sixteen bows without a string, all standing upright and bent to the right.
Repaint it as a blacksmith's catalogue: in every cell the same weapon gets the changes from the list, in the same place, at the same angle and with the same pixel size. The dark grip in the middle stays where it is, because a hand will hold it there. The bows have no string and no arrow. There is always a wide empty margin around a bow: nothing touches the edge of its cell. The weapons hang alone: no hands, no people, no sparks or lines of movement.
Four changes, each in its own place on the weapon, so that they can be combined:
A, a small wolf skull with pale glowing eyes is mounted on the front of the grip, looking to the right;
B, the limbs are not made of wood but of bent zigzag spring steel, shiny and grey;
C, a small red powder flask with a short burning fuse is tied to each of the two tips of the bow;
D, the bow has three pairs of limbs instead of one, spread like a fan from the same grip: the outer pair is as big as before, the two inner pairs are shorter and lie inside it.
The 16 cells, from left to right, row by row:
1. unchanged
2. A
3. B
4. C
5. D
6. A and B
7. A and C
8. A and D
9. B and C
10. B and D
11. C and D
12. A, B and C
13. A, B and D
14. A, C and D
15. B, C and D
16. A, B, C and D
Every change named for a cell is clearly visible there, and a change that is not named is not there. The same change looks the same in every cell.
Pixel art in exactly the same style and pixel size as the attached pictures: dark fantasy, chunky pixels, dark outline, hard pixel edges, muted colours, light from the top left. Big, simple shapes that are easy to read, because the drawing will be very small in the game. Flat pure magenta background #FF00FF, no gradients, no shadows on the background, no glow around things, no grid lines, no text, no numbers. Nothing pink or magenta in the drawings. 16:9, everything whole and inside its own cell.
```

## 6. Crossbow

Attach: `assets/gfx/guides/forge-4.png`. Save as `assets/gfx/sources/forge-4.png`.

```text
One picture is attached: a strict grid of 4 columns and 4 rows with sixteen crossbows, all aimed to the right.
Repaint it as a blacksmith's catalogue: in every cell the same weapon gets the changes from the list, in the same place, at the same angle and with the same pixel size. The wooden stock on the left stays where it is, because hands will hold it there. The weapons hang alone: no hands, no people, no sparks or lines of movement.
Four changes, each in its own place on the weapon, so that they can be combined:
A, a small wolf skull with pale glowing eyes is mounted on top of the front end, looking to the right;
B, the two curved limbs are not made of wood but of bent zigzag spring steel, shiny and grey;
C, the steel point at the front is a red powder charge with a short burning fuse;
D, the crossbow has three pairs of limbs instead of one, one behind another along the front half and each a little shorter than the one before it, and three points at the front.
The 16 cells, from left to right, row by row:
1. unchanged
2. A
3. B
4. C
5. D
6. A and B
7. A and C
8. A and D
9. B and C
10. B and D
11. C and D
12. A, B and C
13. A, B and D
14. A, C and D
15. B, C and D
16. A, B, C and D
Every change named for a cell is clearly visible there, and a change that is not named is not there. The same change looks the same in every cell.
Pixel art in exactly the same style and pixel size as the attached pictures: dark fantasy, chunky pixels, dark outline, hard pixel edges, muted colours, light from the top left. Big, simple shapes that are easy to read, because the drawing will be very small in the game. Flat pure magenta background #FF00FF, no gradients, no shadows on the background, no glow around things, no grid lines, no text, no numbers. Nothing pink or magenta in the drawings. 16:9, everything whole and inside its own cell.
```

## 7. Staff, chakram and tome

Attach: `assets/gfx/guides/forge-5.png`. Save as `assets/gfx/sources/forge-5.png`.

```text
One picture is attached: a strict grid of 4 columns and 4 rows. Rows 1 and 2 show eight staffs that lie level and point to the right, row 3 shows four chakrams, and row 4 shows four open spell books.
Repaint it as a catalogue of enchanted weapons: in every cell the same weapon gets the changes from the list, in the same place, at the same angle and with the same pixel size. The shaft of the staff stays where it is, because a hand will hold it there. The weapons hang alone: no hands, no people, no lines of movement.
Three changes of the staff, each in its own place, so that they can be combined:
A, a spiral spring of shiny grey steel is wound around the wooden fork and the end of the shaft;
B, the crystal is not teal but a cracked, smouldering ember, orange and black like a bomb about to burst;
C, instead of one crystal there are five smaller ones, spread like a fan.
Rows 1 and 2, the staff, from left to right, row by row:
1. unchanged
2. A
3. B
4. C
5. A and B
6. A and C
7. B and C
8. A, B and C
Row 3, the chakram:
9. vampire: the teeth are long white fangs with dark red blood on the tips, the ring is dark red, and two small bat wings sit on it
10. hungry magic: the hole of the ring is a round dark violet mouth full of white teeth, with a cyan light deep in the throat
11. rampage: the ring is red-hot iron, glowing orange, with longer and rougher spikes
12. lightning: a heavy iron chain is wound around the ring, with short yellow white sparks between the teeth
Row 4, the open book, always at the same angle:
13. vampire: a dark red cover with two small bat wings, pages stained with blood
14. hungry magic: the book is a mouth: white teeth along the edges of the pages and a cyan tongue as a bookmark
15. rampage: a cover of black iron with spikes, red-hot edges, the pages burn at the corners
16. lightning: a heavy iron chain is wound around the cover, with short yellow white sparks
Violet is always dark violet, never pink. Pixel art in exactly the same style and pixel size as the attached pictures: dark fantasy, chunky pixels, dark outline, hard pixel edges, muted colours, light from the top left. Big, simple shapes that are easy to read, because the drawing will be very small in the game. Flat pure magenta background #FF00FF, no gradients, no shadows on the background, no glow around things, no grid lines, no text, no numbers. Nothing pink or magenta in the drawings. 16:9, everything whole and inside its own cell.
```

## 8. Ornaments and orbs

Attach: `assets/gfx/guides/forge-6.png`. Save as `assets/gfx/sources/forge-6.png`.

```text
One picture is attached: a strict grid of 4 columns and 4 rows. The weapons in rows 1, 2 and 3 are green mannequins: a sword, a spear and a ring. Row 4 shows four violet star orbs.
Rows 1 to 3: paint one small ornament on every green weapon. Paint only the ornament. The weapon stays pure green, in the same place, the same size and the same shape. The ornament is painted whole on top of the green, about as big as the guard of the sword or a little bigger.
Row 1, on the guard of the sword; row 2, wound around the shaft of the spear just behind the spearhead; row 3, filling the round hole of the ring, and seen straight from the front.
Every column has its own ornament, the same in all three rows, only fitted to the place:
column 1, vampire: a dark red gem between two small spread bat wings, with two white fangs below
column 2, hungry magic: a small dark violet mouth with white teeth, wide open, with a cyan light inside
column 3, rampage: a collar of red-hot iron spikes, glowing orange
column 4, lightning: a heavy iron chain with short yellow white sparks
Row 4, repaint the whole orb, in the same place and the same size:
column 1, vampire: the orb is dark red like a drop of blood, with a white star inside and two small bat wings at the sides
column 2, hungry magic: the orb has a wide mouth with white teeth and a cyan light inside
column 3, rampage: the orb is a burning ember with rough red-hot spikes around it
column 4, lightning: a heavy iron chain is wound around the orb, with short yellow white sparks
Nothing in the ornaments is bright green. Violet is always dark violet, never pink. Pixel art in exactly the same style and pixel size as the attached pictures: dark fantasy, chunky pixels, dark outline, hard pixel edges, muted colours, light from the top left. Big, simple shapes that are easy to read, because the drawing will be very small in the game. Flat pure magenta background #FF00FF, no gradients, no shadows on the background, no glow around things, no grid lines, no text, no numbers. Nothing pink or magenta in the drawings. 16:9, everything whole and inside its own cell.
```

