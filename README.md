<p align="center">
  <a href="https://sokolowskijakub.github.io/slop-and-sorcery/"><img src="docs/images/banner.jpg" alt="Slop &amp; Sorcery" width="100%"></a>
</p>

<p align="center">
  <b>A dark fantasy roguelike in pixel art that runs in your browser.</b><br>
  <i>Designed and directed by a human. Code, art and sound made with AI.</i>
</p>

<p align="center">
  <a href="https://sokolowskijakub.github.io/slop-and-sorcery/"><img src="docs/images/play.png" alt="Play in the browser" width="395"></a>
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/release-v0.7.2-7a1f2b?labelColor=1b1622" alt="Release v0.7.2"></a>
  <a href="../../actions/workflows/ci.yml"><img src="https://github.com/SokolowskiJakub/slop-and-sorcery/actions/workflows/ci.yml/badge.svg" alt="Tests"></a>
  <a href="https://phaser.io/"><img src="https://img.shields.io/badge/engine-Phaser%204-3f7f76?labelColor=1b1622" alt="Engine: Phaser 4"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/code-TypeScript-3b6ea5?labelColor=1b1622" alt="Code: TypeScript"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-noncommercial-5a4a78?labelColor=1b1622" alt="License: noncommercial"></a>
  <img src="https://img.shields.io/badge/languages-English%20%7C%20Polish-8a6a2f?labelColor=1b1622" alt="Languages: English and Polish">
</p>

<p align="center">
  <a href="#play"><b>Play</b></a> ·
  <a href="#controls"><b>Controls</b></a> ·
  <a href="#heroes"><b>Heroes</b></a> ·
  <a href="#bosses"><b>Bosses</b></a> ·
  <a href="#luck"><b>Luck</b></a> ·
  <a href="#roadmap"><b>Roadmap</b></a> ·
  <a href="docs/development.md"><b>Development</b></a>
</p>

<p align="center">
  <img src="docs/images/gameplay.webp" alt="Gameplay: a fight in the Grimoire, then all three bosses" width="800">
</p>

## About

<img src="docs/images/cover.jpg" alt="Cover art" width="340" align="right">

The bell beneath the city rang again after a hundred years. The wells ran dry. Someone has to go down and see what woke up.

Pick a hero, fight room by room through the dark, and build a run out of whatever you find. Every attack is announced, a well-timed dodge gets you out of most trouble, and death means starting over.

- **Three floors**, each with its own look, music, enemies and boss
- **Ten heroes**, each with a weapon that plays differently
- **Nineteen kinds of enemies**, each with one trick of its own and [a way to spoil it](docs/game-design.md#enemies)
- **Fourteen spells** that recharge as you clear rooms
- **110 artifacts** that combine and never come twice in a run, and the newest five show on your hero
- **27 weapon transformations** after bosses: a ghost that repeats your attacks, arrows that bounce, a trail of fire, and one for every hero that no other weapon can go through, from a thrown axe to a constellation. They add up: see [all the combinations](docs/weapon-combinations.md)
- **An armory on every floor**, where you may take only one thing
- **A shop**, run by one perfectly normal man in a long coat
- **The Blood Arena** with a bell, five waves and a prize in a cage. Ring it only if you mean it
- **The Witch and the Cleric**, who may open a gate after a boss. She sells power for hearts and curses, he gives away one thing for free
- **A hidden room on every floor**, behind a cracked wall: eighteen kinds, from a treasury to a mirror whose reflection wants to fight
- **A chronicle** that writes down how every run ended, and who ended it
- **Seeds**: play the same dungeon once more, or send it to a friend
- **Darkness that matters**: fog, torches, and eyes that look back
- **Barrels, bombs, powder kegs, spikes and stashes** in 90 hand-made rooms

<br clear="right">

## Play

**[Play in the browser](https://sokolowskijakub.github.io/slop-and-sorcery/)**. The link always holds the newest release.

To play offline, download `slop-and-sorcery-….html` from the [latest release](../../releases/latest) (under **Assets**) and double-click it. That one file is the whole game, with nothing to install.

You need a computer with a keyboard and a mouse, or a gamepad, and a current Chrome, Edge or Firefox.

> [!NOTE]
> The game is in active development. A run waits for you when you leave or close the tab, one at a time and only in the same browser. Death is final, but the chronicle remembers how your last twenty runs ended.

## Screenshots

| | |
|:---:|:---:|
| ![The Bell Ringer](docs/images/ringer.jpg) | ![The Ghoul Mother](docs/images/matron.jpg) |
| **The Bell Ringer.** Dead for a hundred years and still ringing | **The Ghoul Mother.** A rock will stop her charge, but only once |
| ![The Sleeper](docs/images/sleeper.jpg) | ![The armory](docs/images/armory.jpg) |
| **The Sleeper.** The bell was ringing for him | **The armory.** Somebody left in a hurry |
| ![The Nests](docs/images/nests.jpg) | ![The Grimoire](docs/images/grimoire.jpg) |
| **The Nests.** Glowing mushrooms, spiders and worse | **The Grimoire.** Quiet, please. The readers would rather fight |
| ![The Crypts](docs/images/crypts.jpg) | ![Choice of the hero](docs/images/heroes.jpg) |
| **The Crypts.** Something out there can see you better | **The camp.** Ten heroes, one weapon each, for the whole run |
| ![The sunken chapel](docs/images/chapel.jpg) | ![The crystal cavern](docs/images/cavern.jpg) |
| **The sunken chapel.** Somebody down there is still asking for help | **The crystal cavern.** Pretty, sharp, and one of them is looking at you |
| ![The shop](docs/images/shop.jpg) | ![The broken mirror](docs/images/mirror.jpg) |
| **The shop.** One perfectly normal man in a long coat | **A hidden room.** The reflection has other plans |
| ![The Blood Arena](docs/images/arena.jpg) | ![The forgotten forge](docs/images/forgotten.jpg) |
| **The Blood Arena.** Five waves, one bell, no refunds | **The forgotten forge.** Still hot, with metal for exactly one strike |
| ![The Witch](docs/images/witch.jpg) | ![The Cleric](docs/images/cleric.jpg) |
| **The Witch.** Everything has a price, and none of it is gold | **The Cleric.** One gift, no questions, a few remarks |
| ![The last moments](docs/images/death.jpg) | ![The chronicle](docs/images/chronicle.jpg) |
| **The last moments.** The Warden dies standing | **The chronicle.** Every run ends with a page of its own |

## Controls

| Keyboard and mouse | Gamepad | Action |
|---|---|---|
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | left stick | move |
| Mouse, left button | right stick, right trigger | aim and attack; hold to draw the bow |
| <kbd>Space</kbd> | left trigger or B | dodge; nothing hurts you during it |
| <kbd>Q</kbd> <kbd>E</kbd> | LB, RB | spells; they recharge as you clear rooms |
| <kbd>C</kbd> or right button | Y | third spell, for those who find another hand to hold it |
| <kbd>F</kbd> | A | take or buy an item, open a chest or a locked door, use the stairs |
| <kbd>R</kbd> | X | bomb; held for four seconds: a new run with the same hero |
| <kbd>Tab</kbd> | View | map (hold) |
| <kbd>Esc</kbd> or <kbd>P</kbd> | Menu | pause |
| <kbd>O</kbd> <kbd>M</kbd> <kbd>V</kbd> | | full screen, sound on and off, volume |

Every key can be changed under **Controls**, in the main menu and in the pause. Prefer both hands on the keyboard? Choose the arrow keys there: they aim and attack at once, in eight directions. A gamepad needs no choosing, it works as soon as you touch it. The buttons above are those of an Xbox gamepad; the game shows the names of yours.

The language can be changed in the main menu.

## Heroes

| | Hero | Weapon | How it plays |
|:---:|---|---|---|
| <img src="docs/images/heroes/sword.png" alt="" width="60"> | The Wanderer | Sword | three quick cuts, and the third one stuns |
| <img src="docs/images/heroes/axe.png" alt="" width="60"> | The Executioner | Axe | slow, very wide swings that stun everyone they hit |
| <img src="docs/images/heroes/daggers.png" alt="" width="60"> | The Shade | Daggers | short and fast, deadly while an enemy winds up |
| <img src="docs/images/heroes/spear.png" alt="" width="60"> | The Warden | Spear | long thrusts that pierce everyone in line |
| <img src="docs/images/heroes/bow.png" alt="" width="60"> | The Hunter | Bow | light, quick arrows; let go right at the flash and the next draw is twice as fast |
| <img src="docs/images/heroes/crossbow.png" alt="" width="60"> | The Sapper | Crossbow | one huge bolt that pierces everyone and breaks shields, then a long reload |
| <img src="docs/images/heroes/chakram.png" alt="" width="60"> | The Dancer | Chakram | flies out and comes back, cutting both ways |
| <img src="docs/images/heroes/staff.png" alt="" width="60"> | The Medium | Staff | bolts that turn towards the target, and stronger spells |
| <img src="docs/images/heroes/tome.png" alt="" width="60"> | The Scribe | Rune Book | runes on the floor that explode under enemies |
| <img src="docs/images/heroes/orbs.png" alt="" width="60"> | The Stargazer | Star Orbs | three orbs circle around you and stop shots |

The newest five things you pick up show on your hero, and every weapon looks like its transformations:

![The ten heroes with artifacts and transformed weapons](docs/images/outfits.png)

What the Witch sells and the Cleric gives away is worn with pride as well, or at least worn:

![The ten heroes with a straw hat, a halo, a broom, a nail through the hood and other gifts](docs/images/gifts.png)

## Bosses

| | Boss | What is known about them |
|:---:|---|---|
| <img src="docs/images/bosses/ringer.png" alt="" width="116"> | **The Bell Ringer**<br>The Crypts | When the bell was silenced, they buried him with it, and nobody told him he could stop. He has been dead for a hundred years. Tonight he picked up the chain again. |
| <img src="docs/images/bosses/matron.png" alt="" width="116"> | **The Ghoul Mother**<br>The Nests | For generations the city buried its dead right above her nest, and she raised her young on them. What they left lies along the walls. She charges at anything that still breathes, and has never learned to look out for rocks. |
| <img src="docs/images/bosses/sleeper.png" alt="" width="116"> | **The Sleeper**<br>Under the Bell | The last king of the city lies below the wells, still wearing his crown. The bell rang for him, he woke up thirsty, and the wells ran dry. He does not have to look for you. The floor does that. |

Each of them has an arena, music and attacks of their own: see [how they fight](docs/game-design.md#bosses).

## Luck

The four-leaf clover among your statistics decides what a fight leaves behind. At first luck makes things drop more often. From 140% on it only makes them better, so nobody ever gets loot after every fight. This is what a fight leaves, depending on your luck:

| Luck | Nothing | An ordinary thing | A valuable thing |
|---|---|---|---|
| 50% | 80% | 16% | 4% |
| **100%, the start** | **60%** | **33%** | **7%** |
| 120% | 55% | 33% | 12% |
| 140% | 50% | 31% | 19% |
| 190% | 50% | 19% | 31% |
| 225%, the most there is | 50% | 10% | 40% |

Valuable things are an armor, an armor with a helmet, two hearts, two keys, two bombs, a pile of coins and a gold bar. The ordinary ones are single hearts, helmets, keys, bombs and coins.

| What changes it | Luck |
|---|---|
| **Stroke of Luck**, a card at a new level, twice at most | +20% each |
| **Plunderer**, a card after a boss | +35%, with 2 keys and 2 bombs |
| **Lodestone**, an artifact from iron chests | +15%, and useful things fly to you |
| **Rabbit's Foot**, an artifact | +20%, and luck above 100% turns into critical hits too |
| **The Wanderer** | starts with 115% |
| A fight of four waves | +35%, only for what that fight leaves |
| **Bad Luck**, a curse of the Witch | -50% until the end of the run |

All of it adds up. Bad Luck takes 50 points from whatever you have: with nothing else, loot drops after 20% of the fights instead of 40%, and a hero with 140% is left with 90%, which means 36% and no help with quality. Below 100% things only get rarer, never worse than usual.

Luck works only after fights. Chests, barrels, crystals, bosses, the arena and the shop do not care how lucky you are. The rest of the numbers is in [game design](docs/game-design.md#loot).

## Roadmap

1. **More to find.** New spells and artifacts, things that mean more in the right hands, and a fuller shop.
2. **Something for every hero.** Upgrades made for a single weapon, which change how it fights and not only how hard it hits.
3. **The descent.** A short scene between the floors, different for every hero, that can be skipped at any moment.
4. **A deeper dungeon.** About ten floors, with alternative paths between them.
5. **The camp.** Saved progress, permanent upgrades, more of the story, and a book that collects every weapon you have transformed.

The rules and all the numbers are in [game design](docs/game-design.md), and what changed in each version is in the [changelog](CHANGELOG.md).

## Building from source

You need [Node.js](https://nodejs.org/) 22 or newer.

```sh
npm install
npm run dev      # the game with live reload
npm run build    # the finished single file in dist/index.html
npm test         # fast tests of the dungeon logic
```

| Document | What is in it |
|---|---|
| [Weapon combinations](docs/weapon-combinations.md) | every combination of transformations: what it gives, what it costs and how it looks |
| [Game design](docs/game-design.md) | rules, enemies, items and balance |
| [Development](docs/development.md) | project structure, tests, how to add things |
| [Contributing](CONTRIBUTING.md) | how to report a bug or suggest an idea |

## Credits

Idea, game design, art direction and testing: the author, [SokolowskiJakub](https://github.com/SokolowskiJakub). Code, texts, music and rooms were written with [Claude](https://claude.com/), and drawings and sounds were made with [Gemini](https://gemini.google.com/).

Built with [Phaser](https://phaser.io/) and [Vite](https://vite.dev/).

## License

Slop & Sorcery, with its code, drawings, sounds and texts, is free for noncommercial use under the [PolyForm Noncommercial License 1.0.0](LICENSE).

- **You may** download it, play it, change it and share it for free.
- **You may not** sell it or earn money from it in any other way. Only the author may do that.

If you have a commercial use in mind, open an [issue](../../issues/new/choose) and ask.

The game includes work of others under their own licenses: Phaser (MIT), and the fonts Jersey 20 and Jacquard 24 (SIL Open Font License). Their full texts are inside the game file.
