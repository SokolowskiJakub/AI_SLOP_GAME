<p align="center">
  <img src="docs/images/cover.jpg" alt="Slop &amp; Sorcery" width="720">
</p>

# Slop & Sorcery

> Code, art and sound: AI. The human only had the idea.

A dark fantasy roguelike in pixel art that runs in the browser. The bell beneath the city rang again after a hundred years, the wells ran dry, and someone has to go down and see what woke up.

- three floors, each with its own boss
- ten heroes, each with a weapon that plays differently, and six spells
- 32 artifacts, level-ups and boss boons that combine
- an armory on every floor, plus barrels, powder kegs, bombs, stashes and chests in dozens of hand-made rooms
- English and Polish

| | |
|---|---|
| ![The Bell Ringer, boss of the first floor](docs/images/boss.jpg) | ![A fight in the Nests, among glowing mushrooms](docs/images/nests.jpg) |
| ![The armory with items on pedestals](docs/images/armory.jpg) | ![Under the Bell: a prism fires its beam](docs/images/depths.jpg) |

## Download and play

1. Open the [latest release](../../releases/latest).
2. Under **Assets**, download `slop-and-sorcery-….html`.
3. Double-click it. The game opens in your browser.

That one file is the whole game. There is nothing to install and it works offline. It needs a computer with a mouse and a keyboard, and a current Chrome, Edge or Firefox.

The game is in active development, so expect changes in every version. Runs are not saved: death, or closing the tab, means a new start.

## Controls

| Key | Action |
|---|---|
| WASD | move |
| Mouse, left button | aim and attack; hold to draw the bow |
| Space | dodge; nothing hurts you during it |
| Q / E | spells; they recharge as you clear rooms |
| F | take an item, open a chest, use the stairs |
| R | bomb |
| Tab | map (hold) |
| Esc or P | pause |
| O / M / V | full screen / sound on, off / volume |
| L | language, on the title screen |

## Building from source

You need [Node.js](https://nodejs.org/) 22 or newer.

```
npm install
npm run build
```

Then open `dist/index.html` in a browser. It is the same single file as in the releases.

More:
- [Game design and plan](docs/game-design.md)
- [Development: project structure, tests, how to change things](docs/development.md)
- [Handoff: where the work stands and what comes next](docs/handoff.md)

## Credits

The game was made mostly by AI: Claude wrote the code, the texts and the rooms, and Gemini made the drawings and sounds. A human came up with the idea, made the choices and played it. The Jersey 20 and Jacquard 24 fonts are under the SIL Open Font License. The engine is [Phaser](https://phaser.io/).
