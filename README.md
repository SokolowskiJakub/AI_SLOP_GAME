# Hollow Toll

A dark fantasy roguelike in pixel art that runs in the browser. The bell beneath the city rang again after a hundred years, the wells ran dry, and someone has to go down and see what woke up.

- three floors, each with its own boss
- real-time combat with six weapons and six spells
- artifacts, level-ups and boss boons that combine
- barrels, powder kegs, bombs, stashes and chests in 30 hand-made rooms
- English and Polish

The game is in active development, so expect changes in every version.

## Controls

| Key | Action |
|---|---|
| WASD | move |
| Mouse, left button | aim and attack; hold to draw the bow |
| Space | dodge; nothing hurts you during it |
| Q / E | spells; they recharge as you clear rooms |
| F | take an item, open a chest, use the stairs |
| R | bomb |
| 1 / 2 or wheel | switch weapons |
| Tab | map (hold) |
| Esc or P | pause |
| O / M | full screen / sound |
| L | language, on the title screen |

## Building from source

You need [Node.js](https://nodejs.org/) 22 or newer.

```
npm install
npm run build
```

Then open `dist/index.html` in a browser. It is a single file and needs no server or internet connection.

More:
- [Game design and plan](docs/game-design.md)
- [Development: project structure, tests, how to change things](docs/development.md)

## Credits

Sounds and most of the drawings were made with the help of Gemini, and the code with the help of Claude. The Jersey 20 and Jacquard 24 fonts are under the SIL Open Font License. The engine is [Phaser](https://phaser.io/).
