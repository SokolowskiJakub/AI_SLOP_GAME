# Handoff

For whoever continues the work, human or AI. Read this first, then the plan in [game-design.md](game-design.md) and the how-to in [development.md](development.md). Update this file at the end of every working day.

## Where things stand (27 December 2026)

**v0.1.0 "Baby's First Slop"** was the first release, and **v0.1.1 "Now With Paperwork"** added the license and a small fix. A full run works from the menu to the end screen: three floors with bosses, ten heroes, six spells, 32 artifacts, armories, chests, bombs, music, English and Polish.

Done last, not released yet: the hero selection screen with the camp, new drawings of all ten heroes with the weapon in their hands, icons for damage and range. Everything new since v0.1.1 is under "Unreleased" in [CHANGELOG.md](../CHANGELOG.md).

Difficulty, measured with the sword bot after the armory was added: 2 of 7 runs won with dodge skill 0.7, and 2 of 5 with 0.9 (one more ran out of time). The sample is small and the bot aims perfectly, so treat it as a rough guide.

## What to do next

In this order, unless the owner says otherwise:

1. **Missing sounds**, listed below.
2. **Icons still drawn by a script** (`tools/draw_stand_ins.py`). The prompt is below.
3. **17 weapon transformations** as boss rewards; the table is in game-design.md.
4. **More rooms for floors 2 and 3**, up to 30 for each. They have 6 of their own each now.
5. Then the rest of the plan: hidden rooms, the shop, the witch and the cleric with their pools, items that cross pits, about 10 floors, the camp with saves and story. Heroes to unlock wait for saved progress; for now the owner wants all ten from the start.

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

### Prompt: icons (`icons.png`)

> Pixel art sheet of items for a dark fantasy game, 16:9, in exactly the same style and pixel size as the attached sheet. Flat pure magenta background #FF00FF, no gradients, no shadows and no glow on the background, hard pixel edges, nothing pink or magenta in the drawings, no text, no numbers. Dark outline, muted colours, light from the top left.
> A strict grid of 5 columns and 3 rows, equal cells, one drawing in the middle of each cell, wide empty margins, nothing crossing into another cell.
> Row 1: 1 a heavy crossbow seen from the side, pointing right, lying flat, 2 a single crossbow bolt with red feathers, pointing right, 3 a round steel chakram with six blades and a gold inner ring, 4 a closed violet rune book with gold corners, 5 one glowing violet star orb.
> Row 2: 1 three violet star orbs on a thin gold ring, 2 a wooden hourglass with golden sand, 3 a gold bar, 4 a silver coin, 5 a small pile of gold coins.
> Row 3: 1 two iron keys, 2 two round black bombs with fuses, 3 two red hearts, 4 two steel breastplates, 5 a violet magic circle with a star, lying flat on the ground, seen from slightly above.

Attach `assets/gfx/sources/items.png`.

### Missing sounds

These play a substitute (`fallback` in `src/core/sfx.ts`) until `assets/sfx/<name>.wav` exists. What works: ask Gemini for one HTML page that synthesises all sounds with the Web Audio API and lets the owner listen, try variants and download WAV files (44.1 kHz, 16 bit, mono). Ask for 3 to 5 layers in every sound, no plastic 8-bit beeps, no silence at the start, a peak of -3 dB. The first 31 sounds were made this way.

The length in seconds matters for sounds that repeat quickly.

| Group | Sounds |
|---|---|
| Weapons | `axe` 0.45 huge slow swing, `dagger` 0.15, `spear` 0.25 thrust, `staff` 0.3 bolt of light, `crossbow` 0.35 heavy shot, `reload` 0.2 click of a loaded weapon, `chakram` 0.45 spinning throw, `catch` 0.2, `rune` 0.35 rune laid on stone, `orbs` 0.35 orb sent away |
| Spells | `equip` 0.6 spell learned, `fireball` 0.5 cast, `frost` 0.9, `storm` 0.45 one lightning strike, repeats every 0.55 s, `ward` 0.7 shield of souls, `blink` 0.35 jump through shadow, `spirits` 0.8 call of the dead, `ready` 0.3 spell recharged |
| Dungeon | `explosion` 0.9 bomb or keg, `fuse` 1.2 burning fuse, `coin` 0.2, `crumble` 0.6 rock falls apart, `armor` 0.3 armor takes a hit, `armorUp` 0.4 armor put on |
| Enemies | `leap` 0.15 spider, `hatch` 0.4 egg bursts, `web` 0.25, `splash` 0.45 comes out of the water, `chime` 0.6 hand bell, `beam` 0.35 crystal ray |
| Bosses | `toll` 1.5 great bell, `roar` 1.2, `bossdown` 2 |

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
