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
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/release-v0.9.2-7a1f2b?labelColor=1b1622" alt="Release v0.9.2"></a>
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
  <a href="docs/gallery.md"><b>Gallery</b></a> ·
  <a href="#roadmap"><b>Roadmap</b></a> ·
  <a href="docs/development.md"><b>Development</b></a>
</p>

<p align="center">
  <img src="docs/images/gameplay.webp" alt="Gameplay: a ray in the Grimoire, stars in the Blood Arena, a chakram in the Foundry, then three of the bosses, the last one lured into cold water" width="800">
</p>

<p align="center">
  <b>10</b> heroes · <b>4</b> bosses · <b>28</b> kinds of enemies · <b>14</b> spells · <b>110</b> artifacts · <b>27</b> weapon transformations · <b>120</b> rooms
</p>

## About

<img src="docs/images/cover.jpg" alt="Cover art" width="340" align="right">

The bell beneath the city rang again after a hundred years. The wells ran dry. Someone has to go down and see what woke up.

Pick a hero, fight room by room through the dark, and build a run out of whatever you find. Every attack is announced, a well-timed dodge gets you out of most trouble, and death means starting over.

- **Ten heroes**, each with a weapon that plays differently
- **27 weapon transformations** after bosses: a ghost that repeats your attacks, arrows that bounce, a trail of fire, and one for every hero that no other weapon can go through. They add up: see [all the combinations](docs/weapon-combinations.md)
- **110 artifacts** that combine and never come twice in a run, and the newest five show on your hero
- **Fourteen spells** that recharge as you clear rooms, from a wall of fire to Ctrl+Z
- **Four floors**, each with its own look, enemies and boss, built from 120 hand-made rooms
- **Twenty-eight kinds of enemies**, each with one trick of its own and [a way to spoil it](docs/game-design.md#enemies)
- **Darkness that matters**: fog, torches, and eyes that look back

Between the fights there is always somewhere to go:

- **The armory**, where you may take only one thing, and **a shop** run by one perfectly normal man in a long coat
- **The Blood Arena** with a bell, five waves and a prize in a cage. Ring it only if you mean it
- **The Witch and the Cleric**, who may open a gate after a boss. She sells power for hearts and curses, he gives away one thing for free
- **The Iron Maiden**, who gives something for blood, and **the melting vat**, which turns one artifact into another
- **A hidden room on every floor**, behind a cracked wall: eighteen kinds, from a treasury to a mirror whose reflection wants to fight

And when it ends, **the chronicle** writes down how it went and who is to blame. Every dungeon has a **seed**: play it once more, or send it to a friend.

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
| ![The Sleeper and the Medium cross their rays](docs/images/sleeper.jpg) | ![A ring of sound around the Bell Ringer, and a chakram on its way back](docs/images/ringer.jpg) |
| **The Sleeper.** The bell was ringing for him | **The Bell Ringer.** Dead for a hundred years and still ringing |
| ![The Ghoul Mother is about to charge](docs/images/matron.jpg) | ![A fight in the Blood Arena](docs/images/fight-arena.jpg) |
| **The Ghoul Mother.** A rock will stop her charge, but only once | **The Blood Arena.** Five waves, one bell, no refunds |
| ![A fight in the Grimoire](docs/images/fight-grimoire.jpg) | ![Five rays in the crystal cavern](docs/images/fight-cavern.jpg) |
| **The Grimoire.** Quiet, please. The readers would rather fight | **The crystal cavern.** Pretty, sharp, and suddenly very bright |
| ![The shop](docs/images/shop.jpg) | ![The Witch](docs/images/witch.jpg) |
| **The shop.** One perfectly normal man in a long coat | **The Witch.** Everything has a price, and none of it is gold |
| ![The Bellfounder pours metal across his hall](docs/images/founder.jpg) | ![Channels with molten metal in the Foundry](docs/images/foundry.jpg) |
| **The Bellfounder.** Half man, half bell, still red-hot | **The Foundry.** The floor is lava, and it comes back |

There is more in the [gallery](docs/gallery.md): all the floors, the hidden rooms, the Cleric and the last moments of a hero.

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

| | Hero | How it plays | A transformation of its own |
|:---:|---|---|---|
| <img src="docs/images/heroes/sword.png" alt="" width="60"> | **The Wanderer**<br>Sword | three quick cuts, and the third one stuns | **Riposte**: a cut sends shots back at whoever fired them |
| <img src="docs/images/heroes/axe.png" alt="" width="60"> | **The Executioner**<br>Axe | slow, very wide swings that stun everyone they hit | **Thrown Axe**: hold, let go, and then go and fetch it |
| <img src="docs/images/heroes/daggers.png" alt="" width="60"> | **The Shade**<br>Daggers | short and fast, deadly while an enemy winds up | **Pistol**: every third cut ends with a poisoned ball |
| <img src="docs/images/heroes/spear.png" alt="" width="60"> | **The Warden**<br>Spear | long thrusts that pierce everyone in line | **Pole Vault**: the dodge is a leap, over pits too, and lands with a blow |
| <img src="docs/images/heroes/bow.png" alt="" width="60"> | **The Hunter**<br>Bow | light, quick arrows; let go right at the flash and the next draw is twice as fast | **Quiver**: a dodge calls every arrow back, through whoever stands in the way |
| <img src="docs/images/heroes/crossbow.png" alt="" width="60"> | **The Sapper**<br>Crossbow | one huge bolt that pierces everyone and breaks shields, then a long reload | **Small Cannon**: fires bombs; keep your distance |
| <img src="docs/images/heroes/chakram.png" alt="" width="60"> | **The Dancer**<br>Chakram | flies out and comes back, cutting both ways | **Yin and Yang**: a second disc, stronger if you catch it in a dodge |
| <img src="docs/images/heroes/staff.png" alt="" width="60"> | **The Medium**<br>Staff | bolts that turn towards the target, and stronger spells | **Ray**: a beam that burns for as long as you hold the attack |
| <img src="docs/images/heroes/tome.png" alt="" width="60"> | **The Scribe**<br>Rune Book | runes on the floor that explode under enemies | **Three Inks**: fire, ice and pull take turns |
| <img src="docs/images/heroes/orbs.png" alt="" width="60"> | **The Stargazer**<br>Star Orbs | three orbs circle around you and stop shots | **Constellation**: the stars stay where you send them, and the light between them burns |

The newest five things you pick up show on your hero, and every weapon looks like its transformations:

![The ten heroes with artifacts and transformed weapons](docs/images/outfits.png)

What the Witch sells and the Cleric gives away is worn with pride as well, or at least worn:

![The ten heroes with a straw hat, a halo, a broom, a nail through the hood and other gifts](docs/images/gifts.png)

## Bosses

| | Boss | Health | What is known about them |
|:---:|---|---:|---|
| <img src="docs/images/bosses/ringer.png" alt="" width="116"> | **The Bell Ringer**<br>The Crypts | 580 | When the bell was silenced, they buried him with it, and nobody told him he could stop. He has been dead for a hundred years. Tonight he picked up the chain again. |
| <img src="docs/images/bosses/matron.png" alt="" width="116"> | **The Ghoul Mother**<br>The Nests | 1060 | For generations the city buried its dead right above her nest, and she raised her young on them. What they left lies along the walls. She charges at anything that still breathes, and has never learned to look out for rocks. |
| <img src="docs/images/bosses/sleeper.png" alt="" width="116"> | **The Sleeper**<br>Under the Bell | 1450 | The last king of the city lies below the wells, still wearing his crown. The bell rang for him, he woke up thirsty, and the wells ran dry. He does not have to look for you. The floor does that. |
| <img src="docs/images/bosses/founder.png" alt="" width="116"> | **The Bellfounder**<br>The Foundry | 2300 | He cast the bell that woke the city, and he was never happy with the sound. So he stepped into the mould himself. What climbed out is half man and half bell, still red-hot, and still looking for a better alloy. You will do. |

Each of them has an arena, music and attacks of their own: see [how they fight](docs/game-design.md#bosses).

## Enemies and experience

Everybody else gets tougher on the way down. Every room further from the entrance adds 5% of their basic health, and every floor another 30%:

| Floor | Room 1 | Room 2 | Room 3 | Room 4 | Room 5 | Room 6 |
|---|---:|---:|---:|---:|---:|---:|
| I. The Crypts | 100% | 105% | 110% | 115% | 120% | 125% |
| II. The Nests | 130% | 135% | 140% | 145% | 150% | 155% |
| III. Under the Bell | 160% | 165% | 170% | 175% | 180% | 185% |
| IV. The Foundry | 190% | 195% | 200% | 205% | 210% | 215% |

Whoever falls leaves **souls**: from 1 for a skitter to 5 for an anchorman, and 14 to 24 for a boss. The second level takes 20 souls, and every next one 12 more than the one before, which makes about three levels on a floor. Each of them is a choice of one upgrade out of three.

The health and the souls of every single enemy are on the page with [the numbers](docs/numbers.md).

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

1. **The descent.** A short scene between the floors, different for every hero, that can be skipped at any moment.
2. **The fifth floor.** The next place on the way down, again with enemies, rooms and a boss of its own.
3. **A deeper dungeon.** About ten floors with alternative paths between them, and a hard mode for those who have seen them all.
4. **More heroes.** A few new ways to fight next to the ten at the campfire.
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
| [Gallery](docs/gallery.md) | pictures of every floor, room and boss |
| [The numbers](docs/numbers.md) | health of all the bosses and enemies, how it grows, and what experience is worth |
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
