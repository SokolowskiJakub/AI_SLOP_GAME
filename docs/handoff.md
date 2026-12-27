# Handoff

For whoever continues the work, human or AI. Read this first, then the plan in [game-design.md](game-design.md) and the how-to in [development.md](development.md). Update this file at the end of every working day.

## Where things stand (27 December 2026)

The newest release is **v0.2.1 "Terms and Conditions Apply"**, with the 17 weapon transformations after bosses. Before it came v0.1.0 "Baby's First Slop", v0.1.1 "Now With Paperwork" and v0.2.0 "Six Fingers, Two Legs". A full run works from the menu to the end screen: three floors with bosses, ten heroes, six spells, 32 artifacts, armories, chests, bombs, music, English and Polish.

Nothing in the game is a substitute any more: every hero, enemy, icon and sound has its own file. What is new since the last release goes under "Unreleased" in [CHANGELOG.md](../CHANGELOG.md).

Difficulty, measured with the sword bot after the armory was added: 2 of 7 runs won with dodge skill 0.7, and 2 of 5 with 0.9 (one more ran out of time). With the transformations: 2 of 15 won with dodge skill 0.7 (sword, bow and axe, five runs each); 8 died on the first floor, before any transformation, and nobody on the second. The samples are small and the bot aims perfectly, so treat it as a rough guide.

## What to do next

In this order, unless the owner says otherwise:

1. **Items visible on the hero**, as in The Binding of Isaac: every artifact shows on the figure, and every weapon changes its look with its transformations. The first two sheets are in the game: 16 artifacts on all ten heroes, and the sword and the axe in all combinations of Whirl, Giant's Edge and Shockwave, with Blood Steel, Glass and Echo on top. Six prompts are left in [prompts.md](prompts.md); how to add a sheet is in [development.md](development.md) under "Dressed heroes". Things to remember: the Ring of Echoes and the bowstrings follow a hand like the gauntlet does, the iron boots need the places of the feet in every frame, and the ornaments of `forge-6` need a place on every weapon. The owner once rejected a weapon laid over empty hands, so the hands have to stay on top.
2. After that the owner wants to come back to two offers: a page on **itch.io** and playing straight from a link on **GitHub Pages**.
3. **More rooms for floors 2 and 3**, up to 30 for each. They have 6 of their own each now.
4. Then the rest of the plan: the book of transformed weapons in the camp, hidden rooms, the shop, the witch and the cleric with their pools, items that cross pits, about 10 floors, the camp with saves and story. Heroes to unlock wait for saved progress; for now the owner wants all ten from the start.

New ideas that the owner marks as "later" go to the plan and are not built at once.

## How the owner likes to work

- The owner writes in Polish and gets replies in Polish. Everything in the repository is in English: code, file names, docs, commits. The game is in English by default, and every text also needs a Polish version.
- For open design questions, a short questionnaire with ready answers works best.
- Commit and push to `main` after every finished change. The owner agreed to that for this repository, without asking each time. A new release, making the repository public or changing its name needs a question first.
- Everything the project needs stays inside its folder.
- Jokes about AI and slop: small and rare. The story stays serious. The game openly says that AI made it.
- Furniture is always drawn straight from the front, never at an angle.
- Special rooms (armory, Grimoire, boss, and those to come) have a single entrance from one of the four sides. Nobody walks through them on the way to another room. The armory of the first floor is always next to the start.
- Peaceful rooms have no fog. Fight rooms are meant to be dark, apart from the Grimoire, which should be bright and full of books.
- Balance: medium difficulty. The owner found the early version too easy because the weapons were too fast, and later asked for fewer drops, rarer artifacts and no healing between floors.

**Tried and rejected:** an animated main menu background made from a GIF. The still picture with lights, embers and fog in code looked better.

## Drawings and sounds

The owner makes them with Gemini within minutes, so prepare the prompt before starting the code that needs it. One prompt should give one sheet with as many things as possible. What works:

- English, with a flat pure magenta background `#FF00FF`, no gradients, no shadows on the background, and nothing pink or magenta in the drawings
- a strict grid with its rows and columns listed one by one, equal cells, wide empty margins, nothing crossing into another cell, no text and no numbers
- the style: dark fantasy pixel art, chunky pixels, dark outline, muted colours, light from the top left
- for furniture: "seen straight from the front, like a flat elevation, no side visible, no perspective"

The sheet goes to `assets/gfx/sources/`, a script in `tools/` cuts it, and the results are committed together with the sheet. Look at the cut pictures before using them: Gemini often bends the grid (see `UNEVEN` in `cut_characters.py`) or turns furniture at an angle (`front()` in `cut_armory.py`). Asked for two steps of a figure in words alone, it changes the hand with the weapon and draws the same leg twice; painting over a pose guide works.

### Prompt: the run of the heroes

One prompt for five sheets, `sources/run-1.png` to `run-5.png`. Attach `assets/gfx/guides/run-poses.png` and one of `pair-1.png` to `pair-5.png` from the same folder; `tools/draw_walk_guide.py` makes them. The first eight cells are the left hero of the pair, the other eight the right one.

> Two pictures are attached. Picture 1 is a pose guide: mannequins in a strict grid of 4 columns and 4 rows. Picture 2 shows two heroes of a dark fantasy game: hero A on the left and hero B on the right.
> Repaint picture 1: put a hero in place of every mannequin, in the same cell, the same place, the same size and exactly the same pose. Rows 1 and 2 are hero A, rows 3 and 4 are hero B. The 8 cells of one hero are the frames of one smooth running animation, read from left to right, row by row.
> The legs matter most. Follow the guide exactly, from the hip down: the angle of the thigh, the bend of the knee, the height and the angle of the foot. The red leg is the one closer to the viewer, the blue leg is behind it and a little darker. Red and blue are only marks: paint the hero's own trousers and boots. Every one of the 8 cells has different legs.
> The whole body runs, not only the legs: it leans slightly forward, rises and sinks as in the guide, the shoulders turn a little against the legs, and the cape and the loose cloth swing behind with a delay. A long robe is pushed forward by the knee, swings back and shows the boots.
> What stays the same in all 8 cells: the hero from picture 2 with the same hood, dark face, glowing eyes, clothes, colours and stocky proportions with a big head, always turned to the right. The weapon stays in the same hands as in picture 2. It points in the same direction in all 8 cells, exactly as in picture 2: never raised in one cell and lowered in another.
> Pixel art in exactly the same style, pixel size and level of detail as picture 2, dark outline, hard pixel edges. Flat pure magenta background #FF00FF, no gradients, no shadows, no ground, no dust, no motion lines, no grid lines, no text, no numbers. Nothing pink or magenta in the drawings. 16:9, every figure whole and inside its own cell.

### Prompt: the walk of the enemies

One prompt for three sheets, `sources/walk-1.png` to `walk-3.png`. For each attach two pictures from `assets/gfx/guides/`: `walk-1-poses.png` and then `walk-1-foes.png`, and so on. Every enemy has a mannequin in its own proportions. Sheet 1 is the skeleton and the host, 2 the cultist and the spitter, 3 the knight and the toller.

> Two pictures are attached. Picture 1 is a pose guide: mannequins in a strict grid of 4 columns and 4 rows. Picture 2 shows two monsters of a dark fantasy game: monster A on the left and monster B on the right.
> Repaint picture 1: put a monster in place of every mannequin, in the same cell, the same place, the same size and exactly the same pose. Rows 1 and 2 are monster A, rows 3 and 4 are monster B. The 8 cells of one monster are the frames of one smooth walking animation, read from left to right, row by row.
> It is a slow, heavy walk, not a run: one foot always stands on the ground. The legs matter most. Follow the guide exactly, from the hip down: the angle of the thigh, the bend of the knee, the height and the angle of the foot. The red leg is the one closer to the viewer, the blue leg is behind it and a little darker. Every one of the 8 cells has different legs.
> If the mannequins have arms, follow them too: the yellow arm is the one closer to the viewer, the green arm is behind the body. The empty hands swing slowly against the legs. If the mannequins have no arms, the monster carries something: keep both arms, the sword, the shield and the bell exactly as in picture 2, in the same hands and pointing in the same direction in all 8 cells, never raised in one cell and lowered in another. The shield always covers the same part of the body.
> All these colours are only marks: paint the monster's own skin, bones, armour and clothes. The body sways a little with every step, and loose cloth swings behind with a delay. A long robe is pushed forward by the knee, swings back and shows the feet.
> What stays the same in all 8 cells: the monster from picture 2 with the same head, face, glowing eyes, clothes, colours and proportions, always turned to the right.
> Pixel art in exactly the same style, pixel size and level of detail as picture 2, dark outline, hard pixel edges. Flat pure magenta background #FF00FF, no gradients, no shadows, no ground, no dust, no motion lines, no grid lines, no text, no numbers. Nothing pink or magenta in the drawings; a violet robe keeps the dark violet of picture 2. 16:9, every figure whole and inside its own cell.

### Ready sheets

Everything has been cut. On `grimoire.png` the flying book (3.3) is not used yet.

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
npm run test:transformations
npm run test:controls
npm run test:music
```

The browser tests use the built file, so build first. After that they are independent, and up to four can run at once. After a change to the balance also run the bot, a few different seeds at a time. Look at a screenshot of everything new: the tests do not notice that something is ugly or too dark to read.

## Making a release

1. Set the version in `package.json` and `package-lock.json` (`npm version 0.2.2 --no-git-tag-version`).
2. Write `docs/releases/v0.2.2.md`. Its first line becomes the title, and every release has a funny name about AI slop. Move "Unreleased" in [CHANGELOG.md](../CHANGELOG.md) under the new version, and change the version badge at the top of the README.
3. Commit, push, then `git tag v0.2.2` and `git push origin v0.2.2`.
4. Record `docs/images/gameplay.webp` again if the look of the game changed.
5. The workflow `.github/workflows/release.yml` tests and builds the game and attaches the finished file to the release.

## Open points

- **Load on the computer:** the owner works on the same computer and noticed that the measurements took the whole processor. The browser tests now run with a lower priority, and `balance.mjs` opens 6 browsers at a time instead of 14 (`AT_ONCE`). Do not raise it, and run at most four test files at once.
- **A fight that never ends** used to happen when an enemy stood exactly on the hero by a wall: a skitter did not leap from there, and shots started behind it. Two enemies could also block each other at a gap one tile wide. All of it is fixed; `balance.mjs` reports every fight longer than 3 minutes.
- **Aiming:** the drawings of heroes look only left or right. The hero leans up or down, a drawn bow shows three dots in the direction of the shot. If the owner misses a weapon that turns with the mouse, the older way (a separate picture over empty hands) is in the history before 27 December.
- **A bot run once hung** (sword, dungeon seed 304). 74 later runs did not repeat it, and the cause is unknown. The bot now reports where it stands (`stuck`), so if a run is marked as hung, start there.
- **Closing Chrome from the tests hangs**, even with an empty page, so `finish` in `tests/browser/open.mjs` waits 3 seconds and quits. It is not a fault of the game.
- **The tests in the cloud** (`.github/workflows/ci.yml`) run the unit tests and the build after every push. The browser tests run only on the computer of whoever makes the change.
- **License:** the owner wants people to download and play for free, and to be the only one who may earn from the game. Everything is under PolyForm Noncommercial 1.0.0. One earlier commit had the MIT License for a short time. New packages and assets have to allow commercial use, and their licenses go to `NOTICES` in `vite.config.ts` if they end up in the game file.
- **Stores:** itch.io takes the game file as it is. Steam needs a desktop wrapper such as Electron, and a description of what AI made.
