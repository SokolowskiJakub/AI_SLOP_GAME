# Handoff

For whoever continues the work, human or AI. Read this first, then the plan in [game-design.md](game-design.md) and the how-to in [development.md](development.md). Update this file at the end of every working day.

## Where things stand (27 December 2026)

**v0.1.0 "Baby's First Slop"** was the first release, and **v0.1.1 "Now With Paperwork"** added the license and a small fix. A full run works from the menu to the end screen: three floors with bosses, ten heroes, six spells, 32 artifacts, armories, chests, bombs, music, English and Polish.

Done last, not released yet: the hero selection screen with the camp, new drawings of all ten heroes with the weapon in their hands, icons for damage and range, and the last 33 sounds, so no sound is a substitute any more. Everything new since v0.1.1 is under "Unreleased" in [CHANGELOG.md](../CHANGELOG.md).

Difficulty, measured with the sword bot after the armory was added: 2 of 7 runs won with dodge skill 0.7, and 2 of 5 with 0.9 (one more ran out of time). The sample is small and the bot aims perfectly, so treat it as a rough guide.

## What to do next

In this order, unless the owner says otherwise:

1. **Icons still drawn by a script** (`tools/draw_stand_ins.py`). The prompt is below.
2. **17 weapon transformations** as boss rewards; the table is in game-design.md, the prompt for their icons below.
3. **More rooms for floors 2 and 3**, up to 30 for each. They have 6 of their own each now.
4. Then the rest of the plan: hidden rooms, the shop, the witch and the cleric with their pools, items that cross pits, about 10 floors, the camp with saves and story. Heroes to unlock wait for saved progress; for now the owner wants all ten from the start.

New ideas that the owner marks as "later" go to the plan and are not built at once.

## How the owner likes to work

- The owner writes in Polish and gets replies in Polish. Everything in the repository is in English: code, file names, docs, commits. The game is in English by default, and every text also needs a Polish version.
- For open design questions, a short questionnaire with ready answers works best.
- Commit and push to `main` after every finished change. The owner agreed to that for this repository, without asking each time. A new release, making the repository public or changing its name needs a question first.
- Everything the project needs stays inside its folder.
- Jokes about AI and slop: small and rare. The story stays serious. The game openly says that AI made it.
- Furniture is always drawn straight from the front, never at an angle.
- Peaceful rooms have no fog. Fight rooms are meant to be dark.
- Balance: medium difficulty. The owner found the early version too easy because the weapons were too fast, and later asked for fewer drops, rarer artifacts and no healing between floors.

**Tried and rejected:** an animated main menu background made from a GIF. The still picture with lights, embers and fog in code looked better.

## Drawings and sounds

The owner makes them with Gemini within minutes, so prepare the prompt before starting the code that needs it. One prompt should give one sheet with as many things as possible. What works:

- English, with a flat pure magenta background `#FF00FF`, no gradients, no shadows on the background, and nothing pink or magenta in the drawings
- a strict grid with its rows and columns listed one by one, equal cells, wide empty margins, nothing crossing into another cell, no text and no numbers
- the style: dark fantasy pixel art, chunky pixels, dark outline, muted colours, light from the top left
- for furniture: "seen straight from the front, like a flat elevation, no side visible, no perspective"

The sheet goes to `assets/gfx/sources/`, a script in `tools/` cuts it, and the results are committed together with the sheet. Look at the cut pictures before using them: Gemini often bends the grid (see `UNEVEN` in `cut_characters.py`) or turns furniture at an angle (`front()` in `cut_armory.py`).

### Prompts: icons

Attach `assets/gfx/sources/items.png` to both.

`icons.png`, replaces what `tools/draw_stand_ins.py` draws:

> Pixel art sheet of icons for a dark fantasy game, 16:9, in exactly the same style, pixel size and level of detail as the attached sheet. Flat pure magenta background #FF00FF, no gradients, no shadows and no glow on the background, hard pixel edges, no text, no numbers, no frames around the icons. Nothing pink or magenta in the drawings; violet has to be dark and bluish. Dark outline, muted colours, light from the top left.
> A strict grid of 5 columns and 3 rows, equal cells, one drawing in the middle of each cell, wide empty margins, nothing crossing into another cell.
> Row 1: 1 a heavy crossbow seen from above, lying flat, pointing right, 2 a single thick crossbow bolt with red feathers, horizontal, pointing right, 3 a round grey steel chakram with curved blades around the ring, seen from the front, 4 a closed dark violet rune book with gold corners and one glowing rune on the cover, 5 one round glowing violet star orb.
> Row 2: 1 three small violet star orbs evenly placed on a thin gold ring, 2 a wooden hourglass with golden sand, 3 one gold bar, 4 one silver coin with a skull, seen from the front, 5 a small pile of gold coins.
> Row 3: 1 two iron keys next to each other, 2 two round black bombs with burning fuses, 3 two whole red hearts, one partly behind the other, 4 two steel breastplates, one partly behind the other, 5 a flat dark violet magic circle with a star, lying on the ground, seen from above at an angle.

`transformations.png`, for the 17 weapon transformations of game-design.md, in the order of that table:

> Pixel art sheet of icons for a dark fantasy game, 16:9, in exactly the same style, pixel size and level of detail as the attached sheet. Flat pure magenta background #FF00FF, no gradients, no shadows and no glow on the background, hard pixel edges, no text, no numbers, no frames around the icons. Nothing pink or magenta in the drawings; violet has to be dark and bluish. Dark outline, muted colours, light from the top left.
> A strict grid of 6 columns and 3 rows, equal cells, one drawing in the middle of each cell, wide empty margins, nothing crossing into another cell. Every icon must be readable when it is very small: one simple, bold shape.
> Row 1: 1 a sword inside a full circle made of its own swing, 2 a huge broad blade much too big for its small handle, 3 a hammer blow on the ground with a wave of cracked stone running to the right, 4 a dark red blade dripping with blood, 5 an arrow with a small teal ghost skull as its head, on a curved path, 6 an arrow bouncing off a stone wall, with a sharp zigzag path.
> Row 2: 1 an arrowhead exploding in orange fire, 2 five arrows spread like a fan, 3 a pair of vampire fangs biting a red heart, 4 a sword with a pale teal ghost copy of it behind, 5 a scythe with a blade of clear cracked glass, 6 a yellow lightning bolt jumping between three links of a chain.
> Row 3: 1 a grey cloak spinning with small blades at its edge, 2 a dark violet round portal with a boot stepping out of it, 3 a line of footprints burning with orange fire, 4 a hungry open mouth with sharp teeth swallowing a blue spell flame, 5 an angry red skull with three speed lines, 6 a black anvil with a glowing hot blade on it.

The last picture is a common sign of a transformation, for example for the boss reward.

### Sounds

Every sound in `src/core/sfx.ts` has its own file. For new ones ask Gemini for one HTML page that synthesises all of them with the Web Audio API and lets the owner listen, try variants and download WAV files (44.1 kHz, 16 bit, mono). List the name, the length and a description of each; at most about 20 in one prompt. Ask for 3 to 5 layers in every sound, no plastic 8-bit beeps, no silence at the start, a peak of -3 dB. A sound that repeats has to be shorter than its pause: the lightning of Storm Wrath strikes every 0.55 s and lasts 0.45 s.

All files have the same peak but not the same loudness: a low thump at full volume can be quieter than a small bell at a third of it. Set `volume` in `sfx.ts` by loudness as the ear hears it (A-weighted). Weapons are at about -26 to -28 dB, enemies -24 to -32, big moments -22 to -24.

## Before every push

```
npm run build
npm test
npm run test:foes
npm run test:rooms
npm run test:gear
npm run test:bosses
npm run test:relics
npm run test:controls
npm run test:music
```

The browser tests use the built file, so build first. After that they are independent, and up to four can run at once. After a change to the balance also run the bot, a few different seeds at a time. Look at a screenshot of everything new: the tests do not notice that something is ugly or too dark to read.

## Making a release

1. Set the version in `package.json` and `package-lock.json` (`npm version 0.2.0 --no-git-tag-version`).
2. Write `docs/releases/v0.2.0.md`. Its first line becomes the title, and every release has a funny name about AI slop. Move "Unreleased" in [CHANGELOG.md](../CHANGELOG.md) under the new version, and change the version badge at the top of the README.
3. Commit, push, then `git tag v0.2.0` and `git push origin v0.2.0`.
4. Record `docs/images/gameplay.webp` again if the look of the game changed. The present one still shows the heroes from before the new drawings.
5. The workflow `.github/workflows/release.yml` tests and builds the game and attaches the finished file to the release.

## Open points

- **Aiming:** the drawings of heroes look only left or right. The hero leans up or down, a drawn bow shows three dots in the direction of the shot. If the owner misses a weapon that turns with the mouse, the older way (a separate picture over empty hands) is in the history before 27 December.
- **A bot run once hung** (sword, dungeon seed 304). 74 later runs did not repeat it, and the cause is unknown. The bot now reports where it stands (`stuck`), so if a run is marked as hung, start there.
- **Closing Chrome from the tests hangs**, even with an empty page, so `finish` in `tests/browser/open.mjs` waits 3 seconds and quits. It is not a fault of the game.
- **The tests in the cloud** (`.github/workflows/ci.yml`) run the unit tests and the build after every push. The browser tests run only on the computer of whoever makes the change.
- **License:** the owner wants people to download and play for free, and to be the only one who may earn from the game. Everything is under PolyForm Noncommercial 1.0.0. One earlier commit had the MIT License for a short time. New packages and assets have to allow commercial use, and their licenses go to `NOTICES` in `vite.config.ts` if they end up in the game file.
- **Stores:** itch.io takes the game file as it is. Steam needs a desktop wrapper such as Electron, and a description of what AI made.
