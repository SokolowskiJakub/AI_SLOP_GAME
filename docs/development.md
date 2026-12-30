# Development

The game is written in TypeScript on the Phaser 4 engine. Vite puts it together into a single file, `dist/index.html`, which works without a server. Characters, rooms, items and the interface come from drawings in files, while the marks of the small map and many effects are drawn by code at startup. Images and sounds from `assets/` are embedded in the game file.

## Commands

Node.js 22 or newer is required. Tests in the browser use the installed Google Chrome and the built game, so run `npm run build` first.

| Command | What it does |
|---|---|
| `npm run dev` | the game with live reload |
| `npm run build` | checks types and builds the single file |
| `npm test` | dungeon, ready-made rooms, map, collisions, path finding, and whether the documents give the right numbers |
| `npm run test:controls` | real keyboard and mouse, language switch, sounds, the loading screen and the note for phones |
| `npm run test:steering` | playing without a mouse: the arrow keys, and a gamepad the page is made to believe in, through every menu and window; `node tests/browser/steering.mjs pad` runs one part, the others are `arrows` and `keys`, which gives the keys new places |
| `npm run test:relics` | every artifact and upgrade |
| `npm run test:trinkets` | artifacts that follow the hero, lie on the floor, work in the shop or remember something, from the Bottle to the Pawn Ticket |
| `npm run test:owners` | artifacts that do something more for one hero |
| `npm run test:outfit` | artifacts and transformed weapons as they look on every hero |
| `npm run test:gear` | every hero, every weapon and the spells that heroes start with |
| `npm run test:spells` | the spells that leave something in the room or play tricks: fire, bell, eye, chain, rat, swap, double |
| `npm run test:rooms` | barrels, bombs, rocks, spikes, chests, loot, armor |
| `npm run test:hidden` | hidden rooms: the cracked wall, the hole, and everything that can be done in each of them |
| `npm run test:foundry` | the fourth floor: channels, vents, sparks, falling bells, and the Bellfounder with his ladles, moulds and troughs |
| `npm run test:rites` | the melting vat and the room of penance: what goes in, what comes out, and what a saved run remembers of it |
| `npm run test:arena` | the arena: how often it comes, the bell, the five waves, the time to breathe and the prize behind bars |
| `npm run test:bargains` | the Witch and the Cleric: their gates, prices, gifts and curses |
| `npm run test:death` | the last moments, who gets the blame, the page of the chronicle, records and turning the pages |
| `npm run test:seed` | the same seed gives the same run in any order of things; typing, pasting and replaying a seed |
| `npm run test:save` | the saved run: leaving and coming back in every room of four floors, in fights, with cards on the table, through the menu, and with a broken save |
| `npm run test:foes` | what is special about every enemy, from the shield of the knight to the anchor of the Anchorman, plus poses and glowing eyes |
| `npm run test:life` | statues, rocks and small animals of every floor: they flee, come back and never get in the way |
| `npm run test:music` | length, loudness and loops of all tracks; with a folder as an argument it also saves them as WAV files |
| `npm run test:descent` | the way down of every hero to every floor, skipping it, and what the game does before and after |
| `npm run test:bosses` | bosses, boons, stairs, end of the run |
| `npm run test:transformations` | weapon transformations, alone and in pairs |
| `npm run test:ownforms` | the ten transformations that belong to one weapon each, alone, with the others, and in a saved run |
| `npm run test:balance` | compares the strength of spells, weapons, cards after a boss, or the transformation of every hero |
| `npm run test:bot` | a bot plays full runs and measures difficulty |

## Where things are

| Folder | Contents |
|---|---|
| `src/data/` | all the numbers: balance, floors, bosses, weapons, spells, upgrades, artifacts, loot, room furnishings. The game can be changed here without programming |
| `src/i18n/` | texts: `en.ts` (the source), `pl.ts`, and the language choice in `index.ts` |
| `src/world/` | dungeon generator, ready-made rooms (`rooms.ts`), collisions and path finding (`grid.ts`), map state. No graphics, so it is easy to test |
| `src/game/` | hero (`Player.ts`), weapons outside the hand (`arms.ts`) and those that leave it after a transformation (`ownArms.ts`), shots and their explosions (`Shots.ts`), spells, enemies (`Enemy.ts`, those with ways of their own in `foes/`) and bosses (`Boss.ts`) on a shared base (`Foe.ts`), hazards on the floor, furnishings, animals in the background (`Critters.ts`), light, particles, and the ways of the heroes down to the next floor (`descents.ts`) |
| `src/scenes/` | screens: title, choice of the hero, game, the descent between two floors and the interface bar |
| `src/ui/` | frames, icons, what stands on the bar (`Hearts.ts`, `BossBar.ts`), the map (`MapView.ts`, the small one drawn in `mapArt.ts`, the sheet it rolls out on in `MapWindow.ts`) and windows: pause, cards, the page of the chronicle at the end of a run |
| `src/art/` | loading of pictures, room painting, banks of molten metal (`banks.ts`), iron on the floor of the Foundry (`ironwork.ts`), the quiet look of things that block nothing (`lying.ts`), the shaft between two floors (`shaft.ts`), effects and map marks |
| `src/core/` | seeded random numbers (`rng.ts`) and the seeds of runs (`seed.ts`), sounds (`sfx.ts`), volume settings (`volume.ts`), keys (`keys.ts`) and what they do (`bindings.ts`), the choice of controls (`controls.ts`) and gamepads (`pad.ts`), music (`music.ts`) and the synthesizer that plays the scores (`synth.ts`) |
| `assets/sfx/` | WAV sounds; the file name is the sound name in the code |
| `assets/music/` | optional recordings that replace the built-in tracks |
| `assets/gfx/` | `sources/` holds the original sheets, `guides/` the pose guides they were drawn over, the other folders hold drawings cut out of them; the file name is the texture key. `gear/` holds the parts of dressed heroes, which are not textures on their own; keys of the animals in `life/` start with `life-` |
| `tools/` | Python scripts that cut drawings out of the sheets (they need Pillow, and some of them also numpy) |
| `docs/gallery.md` | pictures of every place in the game |
| `docs/images/` | pictures for the README and the gallery, with portraits of the heroes and bosses in their own folders; `cover.jpg` and `icon.png` come from `tools/cut_menu.py`, `social-preview.jpg` is for the GitHub settings |
| `docs/releases/` | description of every release, published by `.github/workflows/release.yml` when its tag is pushed |
| `tests/unit/` | fast tests of the dungeon logic |
| `tests/browser/` | tests of the built game in Chrome and the bot |

## How it works

1. `src/main.ts` loads fonts and images and starts Phaser.
2. `TitleScene` creates all textures and waits for a click.
3. `GameScene` generates the dungeon and runs the game. `HudScene` runs on top of it and only reads its state.
4. Every frame `GameScene.simulate` moves the hero, enemies and projectiles, and `drawWorld` refreshes the light.

The picture is 1920x1080: the top 120 pixels are the interface, and below them is a 480x240 room at 4x scale. The position of a character is the point at its feet.

## How to change something

**Difficulty:** change the numbers in `src/data/balance.ts`, build the game and run the bot. Then write [the numbers](numbers.md) anew with `npm test -- -u` and correct the short tables in the README; `npm test` fails until both agree with the game.

**Anything the game has to remember for longer than one room** belongs in the saved run (`src/core/save.ts`), or it is lost when the player closes the tab. Rooms are plain data and are saved whole, so what happens to a room should be written into `Room`. Counters of the hero go into `Player.save`, those of the Witch and the Cleric into `Pacts.save`, those of the run into `GameScene.write` and `GameScene.resume`. New fields need a default for older saves; when that is not possible, raise `FORMAT`, and the menu will say that the old run cannot be read. Never draw loot, goods or cards with `Math.random`: only `GameScene.luck` gives the same result after coming back. `npm run test:save` compares the whole page before and after in every room.

**Texts:** edit `src/i18n/en.ts` and the other languages. TypeScript reports any text missing from a translation. A description of a thing says first when it works, then what it does and how much, and the limit comes at the end. A drawback follows after "but", a joke is a short sentence of its own at the very end, and the same bonus is called the same everywhere.

**Names of keys:** never write a key into a text. What the player can move to another key goes by the name of its action in braces, `'{use}: take'`, and the keys of menus and windows, which stay where they are, by their own names, `'{Enter}: choose'`. Show the text through `keyed` from `src/ui/keyText.ts`, which turns it into `F`, into whatever key the player chose or into the button of the gamepad. A label that stays on the screen goes through `follow`, so that it changes when the player takes up something else. A unit test looks for keys written straight.

**Gamepad:** `src/core/pad.ts` reads it once in every frame and presses keys for it, so menus and windows only have to work with the keyboard. What a button presses depends on the place (`game`, `menu`, `pause`, `cards`, `end`), told by the scene on the screen with `setPlace`. A new window needs nothing if it listens to the arrows, Enter and Escape; a new key needs a button in `KEYS`.

**New language:** copy `en.ts`, translate it and add it to `LANGUAGES` in `src/i18n/index.ts`. The fonts cover Latin letters only.

**Drawing from a file:** put a PNG into one of the `assets/gfx/` folders. It replaces the code drawing of the same name. Files have double density: 2 drawing pixels per world pixel, so a tile is 32x32. Whole sheets are cut again with the scripts in `tools/`; sizes are in the `SHEET` tables there. Things drawn at an angle on the sheet are straightened to face the player (`FRONTS` in `cut_props.py`). Arches and bars of the doors come from `cut_dungeon.py`, with five frames of bars from raised to closed.

**A gate of its own:** `doorLook` in `src/world/dungeon.ts` says whose gate a door is, and `Room.signs` keeps which doors lead to special rooms. The pictures are `arch-<name>-<n, s, w, e>.png` and `gate-<name>-<n, s, w, e>.png` in `assets/gfx/dungeon/`; `tools/cut_gates.py` cuts the arch of the north wall from the sheet and paints the other three, seen from above, in the same material. A new one needs an entry in `GATES` there, a name in `SignId`, and the colour of its light in `THRESHOLD` (`src/art/roomPainter.ts`). The floor of the passages is laid together with the floor of the room, before moss and water (`layPassage`), and walls and their shadows are kept out of it (`sparePassages`), so no edge shows in a doorway.

**Animated character:** a strip in `assets/gfx/characters/`; the order of frames is in `src/art/poses.ts`. Enemies have six: standing, two steps, wind-up, attack and a special pose (stagger or stun), and those on two legs eight more with a walk. Heroes have standing, wind-up, attack and roll, then eight frames of a run under each of the first three. Bosses have four: standing, wind-up, attack, stunned. Files ending in `-eyes` hold the glowing eyes drawn over the darkness. Heroes hold their weapon in the drawing; since it looks only left or right, `Player.draw` leans the hero towards targets above and below. `tools/cut_characters.py` makes all of them from the sheets, and `repaired` in it corrects mistakes of a sheet.

**Running heroes:** the eight frames of a run are whole drawings, made by Gemini over a pose guide (`sources/run-1.png` to `run-5.png`, two heroes on a sheet) and cut by `tools/runs.py`. The hood starts at the same place of a finished pixel in every frame and all eight share one palette, so nothing shimmers. Where a weapon or a hand jumps between frames, `SWAPS` takes the upper body from another frame. The run with a raised weapon is put together: the body of the attack pose, cut at the waist, on the lower half of the drawn run. `HALVES` says for every hero where to cut and what hangs in front of the legs. The pace follows the ground (`STRIDE` in `Player.ts`), and a hero who backs away from the target steps backwards.

**Dressed heroes:** in a run the hero is one texture, `hero-dressed`, painted by `src/art/outfit.ts` whenever an artifact, a transformation or the Guardian Skull changes. `src/art/wardrobe.ts` decides what shows: the five newest things and one on the head. A frame is put together from layers: the mirror and everything in `ON_BACK` behind the body, the body, the artifacts in `ORDER`, the ghost of Echo, the weapon (a changed bow goes behind the body), its ornaments, the hands with the eyes, the gauntlets and what is wound around the back hand. The layers are made by `tools/cut_gear.py`. `HEROES` in it says for every hero and stance which part of the drawing is held and which hands hold it; the script finds the same part in the other frames of the run on its own. `LOOKS` says how a transformed weapon lies in each stance: the drawing is turned in full size and only then shrunk, so it stays sharp. Things worn are drawn on the standing Star Mage and follow the eyes and the top of the hood of every other hero. Iron Boots, socks and spurs are laid over the feet, whose places come from the same pose guide as the run (`booted`). Blood Steel and Glass are colours put on the metal (`forged`). What is not in the hands at the moment, like a thrown axe, is left out (`InHand`); the Executioner with empty hands is a strip of its own, `bare-axe.png`. After a change in `cut_characters.py` run `cut_gear.py` again.

**Things and looks from a new sheet** (every combination is shown in [weapon-combinations.md](weapon-combinations.md)): add the names to `WORN` in `cut_gear.py` and in `outfit.ts` in the same order, and a place in `ORDER`, or in `ON_BACK` if it is worn on the back. A thing that sits on the head also belongs to `HATS` in `wardrobe.ts`. Sheets with five things in a row over a green mannequin (`wear-3.png` to `wear-6.png`) are listed in `WIDE`; `wide_cell` takes the mannequin away and `mended` corrects what is left. A thing worn on the head also goes to `ON_HEAD`, so that it follows the hood and not the body. For a weapon add `weapon` and `bare` to its entry in `HEROES`, an entry in `LOOKS` and one in `SHAPES` in `outfit.ts`. `npm run test:outfit` checks that everything can be seen, that all combinations differ and that nothing is cut off by the edge of a frame.

**Walking enemies:** enemies on two legs have eight drawn frames of a walk, made the same way (`sources/walk-1.png` to `walk-4.png`). The first six are cut by `tools/walks.py`, the Lamplighter and the Anchorman together with their poses by `tools/cut_foes.py`. It repairs the mistakes of the sheets: `PARTS` puts a frame together from two others, and `LEGS` swaps light and shade when the wrong leg is in front. The size comes from the head of the standing pose, and the colours are moved to those of that pose, because the sheets differ a little. A new enemy needs an entry in `SHEETS` with the places of its eyes, one in `FOES` in `tools/draw_walk_guide.py` for the guide, and a place in `WALKERS` in `poses.ts`. The pace is `rate` in `Enemy.ts`: four units are one cycle.

**Animated effect:** a strip in `assets/gfx/effects/` made by `tools/cut_effects.py`; the number of its frames goes to `FRAMES` in `src/art/images.ts`, and `Fx.play` shows it once.

**Chronicle:** the illustration of every floor is `plate-<floor>.webp` in `assets/gfx/menu/`. The first three come from a sheet (`tools/cut_chronicle.py`); the fourth is put together out of drawings from the game by `tools/draw_plate.py`.

**Main menu:** `tools/cut_menu.py` makes the background, both logos, the buttons, the cursor and the icon in `assets/gfx/menu/`, and the store cover in `docs/images/`. The texture keys start with `menu-`; the lights and eyes that move over the picture are listed at the top of `TitleScene.ts`.

**Hero selection screen:** places in the camp are in `CAMP` in `HeroScene.ts`, and the attacks shown there in `src/ui/AttackShow.ts`. The bars are counted from the weapons in `src/data/traits.ts`, so they follow the balance; only the difficulty (`skill` in `heroes.ts`) is set by hand. The background, the fire and the banners come from `camp.png` and `camp-parts.png`, cut by `tools/cut_menu.py`; the board and everything on it comes from `hero-board-1.png` and `hero-board-2.png`, cut by `tools/cut_hero_board.py`. Every part of the board has a fixed place (`BOARD` in `HeroScene.ts`), so two heroes are easy to compare; a longer text has to be looked at in both languages.

**Interface:** pictures in `assets/gfx/ui/` have the size of the screen (1 pixel is 1 pixel of 1920x1080) and texture keys that start with `ui-`. `tools/cut_interface.py` cuts them out of the sheets `map-1` to `map-4`, `bar-1`, `bar-2` and `cards`, and the souls out of `souls`; one part can be cut alone, for example `python tools/cut_interface.py bar`. Windows of any size are put together from `ui-window` and small frames from `ui-slot-*` in `src/ui/frames.ts`, so a new window needs no drawing. The grooves that fill up (experience, dodge, the health of a boss) are filled by the code; where a groove lies in its picture stands next to the constants in `frames.ts`, `HudScene.ts` and `BossBar.ts`.

**Short messages:** `events.emit('hint', text)` rolls out a slip of parchment at the bottom of the screen (`src/ui/Parchment.ts`), for as long as it takes to read it. Use it only for answers to what the player has just done. Whatever explains or greets goes through `GameScene.teach`, which says it once in a run.

**Map mark:** draw it in `MAP_GLYPHS` in `src/art/sprites.ts` for the small map, add a picture `ui-sign-<name>` for the large one, and the condition in `src/world/map.ts`. A new kind of special room also needs a `MapLook` there, a colour in `COLOURS` in `src/ui/mapArt.ts` and a picture `ui-room-<name>`.

**Sound:** replace the file in `assets/sfx/`, keep the name and build the game. Volumes and groups for the volume settings are in `src/core/sfx.ts`. Sounds with a `fallback` field wait for their own file and use a substitute until then.

All files have the same peak but not the same loudness: a low thump at full volume can be quieter than a small bell at a third of it. `volume` is set by loudness as the ear hears it (A-weighted): weapons at about -26 to -28 dB, enemies -24 to -32, big moments -22 to -24. A sound that repeats has to be shorter than its pause.

**Music:** the tracks are written as text in `src/data/scores.ts`, and the game turns them into sound on its own. To use a recording instead, put `<track>.mp3` (or `.ogg`, `.wav`) into `assets/music/` and build the game; the tracks are `menu`, `floor1` to `floor4`, `ringer`, `matron`, `sleeper` and `founder`. The end of a recording fades into its beginning, and its loudness is evened out.

**New room:** add a plan to `src/world/rooms.ts`. Every character is one tile (`~` is a pit, `=` a channel for metal, `%` a vent), and the legend is at the top of the file. `npm test` checks that all doors are connected, that nothing is cut off and that the plan differs from the others. Plans in `FLOOR_2`, `FLOOR_3` and `FLOOR_4` are found only on that floor and make up three quarters of its rooms (`OWN_ROOMS` in `dungeon.ts`). A stash (`X`) belongs only in plans written out in full: a mirrored one would give four.

**Floors:** `src/data/floors.ts` holds the range of fight rooms, the theme found only there (`own`), the chance that ruins stand in place of a pillar (`decay`, `ruins`), small things scattered around (`litter`, `scattered`), bigger ones that stand by the walls (`along`), the animals (`animals`), and the colours of walls and fog. Moss, water and damaged walls are painted by `src/art/decay.ts`, which also makes the weathered versions of common furnishings; dust, spores, flies, fireflies, rings on the water and bubbles are in `src/game/Ambience.ts`.

**New furnishing:** an entry in `PropKind` and `PROPS` (`props.ts`), a drawing and a character in `SYMBOLS` (`dungeon.ts`). A theme can also give its own meaning to `MM` (a landmark two tiles wide), `Y` (a growth) and `I` (an idol) in room plans. What happens when it is hit or stepped on is in `src/game/Props.ts`.

**Looks of a furnishing:** `LOOKS` in `props.ts` lists the drawings of a statue, a broken pillar or a rock on every floor. The seed of the room and the tile choose one, so a room looks the same when the hero returns. A rock with crystals promises loot, so no other rock may have them, and a statue has to stay whole, because it is cover from the Gaze. The things and animals of the first three floors come from four sheets cut by `tools/cut_floor_things.py`, drawn over `guides/crypts.png`, `nests.png`, `bell.png` and `life.png` (made by `tools/draw_floor_guide.py`).

**The Foundry:** channels and vents belong to a room as lists of tiles (`channels`, `vents`), found in the plan by `src/world/channels.ts`, which also knows how far from the wall every tile is, and so when the metal reaches it. `src/game/Foundry.ts` runs them, with `src/game/Heat.ts` for the glow before the metal comes, and pours the ladles of the Bellfounder in the same way. The wave after his leap is in `src/game/Quake.ts`: it measures how far the floor goes along every line of its cone, cuts the slabs out of the picture of the room and lifts them when the front comes by. The numbers are in `CHANNEL` and `VENT` (`balance.ts`). Everything drawn for this floor is cut by `tools/cut_foundry.py` (enemies and the boss), `cut_foundry_rooms.py` (floor, walls, metal, steam), `cut_foundry_things.py` (furnishings, what lies on the floor, both new rooms, the shop) and `cut_foundry_plates.py` (plates, tracks and rails, which `src/art/ironwork.ts` puts together on the floor).

**A room where something is given up:** its furniture is in `src/world/rites.ts`, the numbers in `src/data/rites.ts`, and what happens there in `src/game/Rites.ts`, one class on the base `Rite` for each. Such rooms are asked for in `GameScene.startFloor` as `extras` of the dungeon.

**Things by the walls:** `lineWalls` in `dungeon.ts` places them so that no floor is ever cut off: everything around them has to be free, and doors stay clear. Those listed in `HIGH` stand only by the north wall, where they cannot hide anybody. A torch behind such a thing would seem to burn on its head, so `torchSpots` in `src/world/lining.ts` hangs it beside; a new drawing that reaches up to the torches has to be listed there, in `HIGH` or in `REACHING`.

**New animal:** a strip of four frames in `assets/gfx/life/`, a name in `CritterKind` and `animals` in `floors.ts`, and a class in `src/game/Critters.ts` with two methods: `arrive` finds it a place, `live` moves it. An animal is only a picture: it is not in the grid, has no health, and has to run away from a fight or look like nothing dangerous. Animals of the rooms of the Witch and the Cleric are in `GUESTS` there, and the spiders of hidden rooms in `SPIDERS`. A check goes to `tests/browser/life.mjs`.

**Loot:** chances, weights and coin values are in `src/data/loot.ts`. Drawings of pairs and coins come from `tools/cut_icons.py`.

**New enemy:**
1. a name in `EnemyKind` and numbers in `ENEMIES` (`balance.ts`)
2. a strip of poses, best made by adding a row to the sheet and to `tools/cut_characters.py`
3. entries in `LOOK` and `NERVE` (`Enemy.ts`) and behaviour: a class of its own in `src/game/foes/`, listed in `foes/index.ts`. It overrides `act`, and usually `warn` (the signs of attacks are in `src/game/signs.ts`, drawn in whole pixels with `src/art/pixels.ts`), `pose` or `draw`; `duel`, `shoot` and `lash` cover walking up, keeping a distance and a slash. `Flyer` is for those who fly over furniture. Whatever a class adds to the scene has to disappear in `destroy` and hide in `vanish`, because the Kiss of the Witch borrows bodies
4. a place in the enemy pools of a floor (`floors.ts`), a line in `culprits.ts` and in the chronicle of both languages, a check in `tests/browser/foes.mjs` and its attack in `botPlayer.mjs`

**New boss:** numbers in `bosses.ts`, behaviour in `Boss.ts`, a floor in `floors.ts`, a check in `tests/browser/bosses.mjs`. No attack is shared between bosses. An attack that lives longer than a moment gets its own class like `Gaze.ts`, kept by `Hazards.ts`. Helpers are drawn from `helpers.from` in `floors.ts` within a budget; the look of the arena is in `ARENAS` and `REMAINS` in `dungeon.ts`.

**New artifact:**
1. in `artifacts.ts`: an identifier in `ARTIFACT_IDS`, numbers in `ART`, and at least one place it comes from in `POOLS`. Changes made once, at the moment of taking, go to `ON_TAKE`, and what has to be taken back when the hero pawns the thing to `ON_SALE`; heroes who cannot use it are left out in `canUse`
2. a name and description in `src/i18n/`, using the numbers from `ART`; a second one in `ownArtifacts` when it does something more for one hero
3. a drawing `assets/gfx/items/<id>.png`; the sheets are cut by `tools/cut_armory.py` and, for the things of the Witch and the Cleric, `tools/cut_bargain.py`, and for the newest ones, with their helpers and spells, `tools/cut_relics.py`; `tools/draw_medal.py` shows how to draw one without a sheet. How it looks on the hero is described under "Dressed heroes"
4. the effect, unless `ON_TAKE` is all of it: hits in `Player.strike`, kills in `GameScene.onEnemyKilled`, the end of a fight in `Player.roomCleared`, anything that lasts in `Player.updateCharms`. What follows the hero, lies on the floor or has to remember something belongs in `src/game/Trinkets.ts`
5. a check in `tests/browser/relics.mjs` or `trinkets.mjs` and a row in the table in [game-design.md](game-design.md)

**New weapon transformation:**
1. in `transformations.ts`: an identifier in `FORM_IDS`, numbers in `FORM`, and an entry in `FORMS` with the weapons it suits. Changes made once go to `apply`: `form.damage` and `form.pace` multiply, so two transformations add up on their own
2. a name, the advantage and the drawback in `src/i18n/`, using the numbers from `FORM`
3. a drawing `assets/gfx/items/<id>.png`; the present ones come from two sheets, cut by `tools/cut_transformations.py` and `tools/cut_own.py`
4. the effect, wherever `Player.turned('<id>')` changes something: swings and shots in `Player.ts`, flight and bounces in `GameScene.ts`. The ghosts of Echo are in `Afterimages.ts`. One that belongs to a single weapon also goes to `OWN_FORMS`, which makes it rarer (`FORM.ownChance`); if something leaves the hand, it is an `Arm` in `ownArms.ts` that `Player.equip` hands out
5. a check in `tests/browser/transformations.mjs` or `ownforms.mjs` (and the list in `arena.mjs`), a balance measurement, and a row in the table in [game-design.md](game-design.md)

**Special room:** the armory is the example. It is a `RoomKind` with its own plan (`ARMORY` in `dungeon.ts`), placed in a dead end, already cleared, and `stockArmory` puts items on the pedestals. Its light is the mood `calm` in `MOODS` (`props.ts`), where `fog` is the thickness of the fog and `gloom` the darkness between the torches.

**The arena:** the chance, the size of the waves and the time to breathe are in `src/data/arena.ts`, furniture and the choice of enemies in `src/world/arena.ts`, the bell and the cage in `src/game/Arena.ts`. `GameScene.startFloor` decides whether a floor has one. The room is already cleared when the hero comes in, and `room.uses` remembers that the bell has been struck. A thing on the floor with `caged` can be seen but not taken. `tools/cut_arena.py` cuts the bell, the cage and the rest, `tools/cut_leftovers.py` the dead and their weapons, which `BY_WALLS` and `LOST` in `src/world/arena.ts` hand out. In tests `arena.court()` walks the hero straight into one.

**Hidden rooms:** the list and all the numbers are in `src/data/secrets.ts`, the furniture in `src/world/secrets.ts`, and what F does in `src/game/Secret.ts`. To add one:

1. an identifier in `SECRET_IDS`, furniture in `LAYOUTS`, and, if there is something to use, its main thing in `HEART_OF`
2. for that thing: what the prompt says in `Secret.offer` and what happens in `Secret.use`; what depends on the hero is laid out by `GameScene.openSecret`
3. what has been left there over the years in `LEFT_IN`: bigger things for the walls and small ones for the floor
4. a line in `secret.hints` in both languages, and a check in `tests/browser/hidden.mjs`, where `arena.hidden(id)` walks the hero straight into the room

`crackWalls` in `src/world/dungeon.ts` marks the walls around the hidden room in `Room.cracks`, on both sides of each, and `breakThrough` turns one of them into a way through. So nothing heavy may stand right behind a wall that can crack: ask `northWay` or look at `cracks` before placing it, as `src/world/secrets.ts` and `clearCage` do. The cracks are painted by `src/art/crack.ts` out of the bricks of the floor.

The broken floor, there and in the arena, is painted by `src/art/ruin.ts` (`WEAR` says how bad it is), things by the walls and on the floor are placed by `src/world/lining.ts`, holes in the walls and cobwebs by `src/art/decay.ts`, and sand from the vault falls in `src/game/Ambience.ts`. Craters and claw marks are only shades, two tiles wide, so they fit the floor of any depth. `tools/cut_hidden.py` cuts the holes in the walls and the furniture, `tools/cut_leftovers.py` the ruined furniture, the great anvil (hot, and cold after its one strike), the curtain of cobwebs, the spider and the marks on the floor, `tools/cut_beings.py` the sleepers and the prisoner. Both chests and the mimic share a sheet, drawn over `guides/chests.png` (made by `tools/draw_chest_guide.py`) and cut by `tools/cut_chests.py`: a chest has a closed, an ajar and an open picture, and the disguised mimic uses the closed wooden one.

**The Witch and the Cleric:** who comes, prices and all the numbers are in `src/data/bargains.ts`, curses in `src/data/curses.ts`, the furniture in `src/world/bargains.ts`, the people in `src/game/Bargainer.ts`. Whatever has to remember something during a fight is in `src/game/Pacts.ts`, helpers and the straw man in `src/game/Allies.ts`. What the hero does on the way goes through `GameScene.remember`, and `GUEST.deeds` says how much it counts. `Room.guests` keeps the gates of an arena, and with the Medal there are two: `shutOther` closes one when the hero walks into the other. Enemies go after `pacts.prey`, which is not always the hero. `tools/cut_bargain.py` cuts the people, the furniture, the gates, the things and the seals. Tests: `tests/browser/bargains.mjs`.

**What they say:** lines of the Witch, the Cleric and the shopkeeper are in `src/i18n/sayings/`, one file per language, and `src/game/Chatter.ts` decides when they are said. A new line only has to be added to both files.

**The shop:** furniture and goods are in `src/world/shop.ts`, prices in `src/data/shop.ts`, the keeper in `src/game/Shop.ts`. Anything on the floor with a `price` has to be bought with F. `tools/cut_shop.py` cuts the keeper, the furniture and the padlocks, and builds the pedestal of the armory.

**Death and the chronicle:** everything that hurts the hero says who did it: `Player.hurt` takes a `Culprit` from `src/data/culprits.ts`, and `GameScene.toll` counts the lost half hearts. A new enemy or trap needs its identifier there and a line in `chronicle.culprits` in both languages: its name, the end of the chronicler's sentence and the remark on the margin. A thing without a figure also needs a picture in `THINGS` in `src/ui/ChroniclePage.ts`. The times of the last moments are in `DYING` in `src/game/LastMoments.ts`, and `CUES` there says what is heard and seen with a frame of a death. `GameScene.report` sums a run up, `src/core/chronicle.ts` keeps the last 20 and the records in the browser, and `ChroniclePage.ts` draws a page. The deaths are strips of eight frames, `characters/death-<weapon>.png`, painted over the guides of `tools/draw_death_guide.py` and cut by `tools/cut_deaths.py`; the middle of a cell is where the hero stands, and `AWAKE` says how long the eyes glow. The book, the illustrations and the seals come from `tools/cut_chronicle.py`. A new hero needs a strip and an entry in `CUES`, a new floor an illustration `menu/plate-<floor>.webp`.

**The way down:** `GameScene.takeStairs` starts `DescentScene`, which pauses the room, puts the bar to sleep and calls `done` at the end; only then `GameScene.arrive` makes the new floor. `src/art/shaft.ts` paints the shaft out of the walls, slabs and arch of both floors, and `shaft` in `FLOORS` says what light comes from below, what hangs from the torn edge of the bricks and what stands at the bottom, so a new floor needs only that, its walls and the banner of its boss. The ways of the heroes are in `src/game/descents.ts`: `pose` tells where the hero is at a given second, `update` moves the rest and `cues` lists what happens once, such as sounds, dust and shakes. Everything is counted from the time of the scene, never from tweens, so the tests can step through it. The frames are those of the dressed hero, so artifacts and transformations show without any extra work. A new hero needs an entry in `DESCENTS`, down on the ground after about 2.3 seconds.

**Seeds and luck:** whatever chance decides about a run has to come from its seed, so use `GameScene.luck(name)` instead of `Math.random`: loot, offers, cards, places where enemies appear. Every name is a stream of its own in every room, which keeps finds independent of the order in which things are done; give a chest or a barrel a name with its place. Shuffle the whole list first and only then leave out what does not fit the hero, otherwise one more artifact changes everything after it. `Math.random` stays for what only looks different and for the decisions of enemies in a fight. To look at a reported bug, choose its seed next to the campfire, in the version from the report.

**Locked doors:** `Room.locked` belongs to the room behind the door. `GameScene.lockedDoor` tells whether a side of the current room is closed that way; the bot in `tests/browser/botPlayer.mjs` spends its keys on them too.

**The Grimoire:** a fight room with its own plans (`GRIMOIRE_PLANS` in `rooms.ts`), the theme `grimoire` and the mood `bright`, where `glow` makes flames shine stronger. `placeStands` sets up the lecterns when the hero walks in, and `GameScene.offer` puts the spells on them after the fight. It is never flooded or overgrown. The furniture comes from `tools/cut_grimoire.py`; the banner and the carpet are painted in `roomPainter.ts`.

**New upgrade:** an entry in `UPGRADES` (`upgrades.ts`) and a name and description in `src/i18n/`.

**New weapon and its hero** (every hero owns one weapon and shares its key):
1. an identifier in `WeaponId`, numbers in `weapons.ts` and a place in `SCHOOLS`; a melee weapon is only data, because swings and thrusts already work. Weapons that act outside the hand (chakram, runes, orbs) are in `src/game/arms.ts`
2. health, difficulty and extras of the hero in `heroes.ts`, a place in `CAMP` in `HeroScene.ts` and the attack in `AttackShow.ts`
3. texts in `weapons`, `heroNames` in every language
4. a way down in `src/game/descents.ts`
5. drawings `items/<weapon>.png` and `characters/hero-<weapon>.png`, a row of six poses with the weapon in the hands, and a sheet with the run, drawn over `guides/run-poses.png`, with an entry in `HALVES` in `tools/runs.py`
6. checks in `tests/browser/gear.mjs`, how the bot plays it in `botPlayer.mjs`, and a balance measurement

**New spell:**
1. numbers in `spells.ts`, including `rooms`, the number of rooms it recharges for; a name, a description and a drawing
2. the effect in `castSpell` (`src/game/spells.ts`)
3. a check in `gear.mjs` and a comparison in `balance.mjs`

## Bot

```
npm run build
npm run test:bot -- 0.4 1 20 sword
```

The values are: dodge skill (0 to 1), the first dungeon seed, seconds of work and a weapon (a name from `weapons.ts`). The bot aims perfectly, so a human will have a harder time than it does.

## Balance of spells and weapons

```
npm run test:balance -- spells 100
npm run test:balance -- weapons 60
npm run test:balance -- cards 12 whirl,shockwave,wrath axe
npm run test:balance -- own 24 axe,staff
```

The same bot goes through the same dungeons with each spell or weapon separately. The result is the half hearts and seconds of fighting saved on one floor compared with a plain sword. Spells should give a similar gain; if one stands out, change its numbers or `rooms` in `spells.ts`. With weapons remember that the bot aims perfectly and knows no tricks: for example, it does not wait with daggers for an exposed enemy. With the bow it keeps the rhythm for two arrows out of three.

To compare two versions of the game, keep a copy of the older `dist/index.html` and point any browser test at it: `GAME=<file> npm run test:balance -- weapons 60 bow`.

## Before a push

Build first, because the browser tests use the built file. After that they are independent, and up to four can run at once:

```
npm run build
npm test
npm run test:foes
npm run test:life
npm run test:rooms
npm run test:hidden
npm run test:foundry
npm run test:rites
npm run test:arena
npm run test:bargains
npm run test:death
npm run test:descent
npm run test:gear
npm run test:spells
npm run test:bosses
npm run test:relics
npm run test:trinkets
npm run test:owners
npm run test:outfit
npm run test:transformations
npm run test:ownforms
npm run test:controls
npm run test:steering
npm run test:seed
npm run test:save
npm run test:music
```

After a change to the balance also run the bot, a few different seeds at a time. Look at a screenshot of everything new: the tests do not notice that something is too dark to read. The workflow `.github/workflows/ci.yml` runs the unit tests and the build after every push; the browser tests run locally.

## Making a release

1. Set the version in `package.json` and `package-lock.json` (`npm version 0.2.2 --no-git-tag-version`).
2. Write `docs/releases/v0.2.2.md`; its first line becomes the title. Move "Unreleased" in [CHANGELOG.md](../CHANGELOG.md) under the new version, and change the version badge at the top of the README.
3. Commit, push, then `git tag v0.2.2` and `git push origin v0.2.2`.
4. Record `docs/images/gameplay.webp` again if the look of the game changed.
5. The workflow `.github/workflows/release.yml` tests and builds the game and attaches the finished file to the release.
6. When it is done, `.github/workflows/pages.yml` puts the same file on <https://sokolowskijakub.github.io/slop-and-sorcery/>, where the game is played from a link. The link always holds the newest release, not the state of `main`. A failed deployment is tried once more. The workflow can also be started by hand on the Actions page, and a change to its own file starts it too.

## Good to know

- GitHub Pages need one setting in the repository: Settings, Pages, Source: GitHub Actions. The game file is about 27 MB (17 MB on the way), so `index.html` has a loading screen, and the plugin `gameLast` in `vite.config.ts` moves the game to the end of the page to let that screen show at once. `TitleScene` removes it.
- `balance.mjs` opens 4 browsers at a time (`AT_ONCE`) and the tests run with a lower priority, so that the computer stays usable. It reports every fight longer than 3 minutes, and the bot reports where it stands when it is stuck.
- Closing Chrome from the tests can hang, even with an empty page, so `finish` in `tests/browser/open.mjs` waits 3 seconds and quits.
- The keys of the game itself and the buttons of the mouse are read in `src/core/keys.ts`, not by Phaser: it forgets held keys whenever a scene pauses, and quick taps during the stop of time after a hit. Menus still use Phaser.
- A browser shows a gamepad only after one of its buttons was pressed, and does not let it turn the sound on: that needs a key or a click. The main menu says so to those who start with a gamepad.
- The keys are explained only in the first room, by drawings on its floor (`src/art/floorHints.ts`). They are made from the pictures of the hero, the weapon and the spell, so new ones need nothing extra. Messages during a run do not name keys; only the prompt next to an item, a chest or the stairs does.
- Drawings of heroes look only left or right. The hero leans up or down, and a drawn bow shows three dots in the direction of the shot.
- New packages and assets have to allow commercial use. Their licenses go to `NOTICES` in `vite.config.ts` if they end up in the game file.
