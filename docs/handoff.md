# Handoff

For whoever continues the work, human or AI. Read this first, then the plan in [game-design.md](game-design.md) and the how-to in [development.md](development.md). Update this file at the end of every working day.

## Where things stand (26 December 2026)

**v0.1.0 "Baby's First Slop"** was the first release, and **v0.1.1 "Now With Paperwork"** added the license and a small fix. A full run works from the menu to the end screen: three floors with bosses, ten heroes, six spells, 32 artifacts, armories, chests, bombs, music, English and Polish.

Done last: six enemies for floors 2 and 3, the main menu with logo and icon, rarer artifacts in iron chests, the Grimoire, weaker orbs, the armory with 20 artifacts and three item pools.

Difficulty, measured with the sword bot after the armory was added: 2 of 7 runs won with dodge skill 0.7, and 2 of 5 with 0.9 (one more ran out of time). The sample is small and the bot aims perfectly, so treat it as a rough guide.

## What to do next

In this order, unless the owner says otherwise:

1. **A better hero selection screen** in the style of the main menu (`src/scenes/HeroScene.ts`). It is a row of ten small tiles over a dimmed picture now. Ask the owner about the layout first, then give them a prompt for the pictures.
2. **Real drawings of the other nine heroes**, holding their weapons in all six poses. They are recoloured copies of the Wanderer now. The prompt is below. It goes well together with point 1.
3. **Missing sounds**, listed below.
4. **17 weapon transformations** as boss rewards; the table is in game-design.md.
5. **More rooms for floors 2 and 3**, up to 30 for each. They have 6 of their own each now.
6. Then the rest of the plan: hidden rooms, the shop, the witch and the cleric with their pools, items that cross pits, about 10 floors, the camp with saves and story.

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

### Prompt: heroes, sheet 1 of 2

> Pixel art sprite sheet for a dark fantasy top-down game, in the style of the attached Wanderer. Flat pure magenta background #FF00FF, no shadows on it, no text. A strict grid of 6 columns and 5 rows, equal cells, wide empty margins, each figure whole inside its cell, feet on the same line in a row, all facing right in three-quarter view, the same height. Hooded figures about 42 pixels tall, chunky pixels, dark outline, muted colours, no pink or magenta.
> Columns, the same for every row: 1 standing, 2 step with the left leg, 3 step with the right leg, 4 wind-up of an attack, 5 attack, 6 curled up in a dodge roll. The figure holds its weapon in the hands in columns 1 to 5.
> Row 1: Executioner, black hood, broad shoulders, dark red apron, a huge two-handed axe. Row 2: Shade, slim, violet-grey cloak, a dagger in each hand. Row 3: Warden, blue-grey cloak over plate armor, a long spear. Row 4: Hunter, moss green cloak, quiver, a longbow. Row 5: Sapper, brown leather coat with pouches and bombs at the belt, a heavy crossbow.

### Prompt: heroes, sheet 2 of 2

The same text with 4 rows instead of 5 and this list:

> Row 1: Dancer, light sand-coloured hood, turquoise sash, a round bladed chakram in one hand. Row 2: Medium, pale hood, dark teal robe, a wooden staff with a glowing teal crystal. Row 3: Scribe, parchment-coloured robe, dark blue hood, an open rune book in one hand. Row 4: Stargazer, dark indigo robe with small gold stars, both hands raised, no weapon.

Attach `assets/gfx/sources/characters.png` to both. Two things to remember in the code: the weapon is now a separate picture laid over the hand, so it has to be hidden in the poses that hold one, and `draw_stand_ins.py` must stop overwriting the finished heroes.

### Missing sounds

These play a substitute (`fallback` in `src/core/sfx.ts`) until `assets/sfx/<name>.wav` exists:

- weapons: `axe`, `dagger`, `spear`, `staff`, `crossbow`, `reload`, `chakram`, `catch`, `rune`, `orbs`, `equip`
- spells: `fireball`, `explosion`, `frost`, `storm`, `ward`, `blink`, `spirits`, `ready`
- dungeon: `coin`, `crumble`, `fuse`, `armor`, `armorUp`
- enemies and bosses: `leap`, `hatch`, `web`, `splash`, `chime`, `beam`, `toll`, `roar`, `bossdown`

Ask for short, dry, retro sounds without music or speech, one file per sound, 0.2 to 1 second (`toll`, `roar` and `bossdown` up to 2).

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
4. The workflow `.github/workflows/release.yml` tests and builds the game and attaches the finished file to the release.

## Open points

- **A bot run once hung** (sword, dungeon seed 304). 74 later runs did not repeat it, and the cause is unknown. The bot now reports where it stands (`stuck`), so if a run is marked as hung, start there.
- **Closing Chrome from the tests hangs**, even with an empty page, so `finish` in `tests/browser/open.mjs` waits 3 seconds and quits. It is not a fault of the game.
- **The tests in the cloud** (`.github/workflows/ci.yml`) run the unit tests and the build after every push. The browser tests run only on the computer of whoever makes the change.
- **License:** the owner wants people to download and play for free, and to be the only one who may earn from the game. Everything is under PolyForm Noncommercial 1.0.0. One earlier commit had the MIT License for a short time. New packages and assets have to allow commercial use, and their licenses go to `NOTICES` in `vite.config.ts` if they end up in the game file.
- **Stores:** itch.io takes the game file as it is. Steam needs a desktop wrapper such as Electron, and a description of what AI made.
