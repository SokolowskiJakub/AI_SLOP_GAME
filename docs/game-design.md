# Game design and plan

## Foundations

| | |
|---|---|
| Genre | single-player roguelike / RPG |
| Setting | dark fantasy, a dungeon beneath a city |
| View and style | top-down pixel art |
| Combat | real time, aimed with the mouse |
| Hero | one; the play style comes from the weapons you find |
| Dungeon | randomly connected rooms |
| Length of a winning run | 20 to 30 minutes in the end |
| After death | the run is lost, permanent upgrades stay (planned) |
| Difficulty | medium: the first win after several attempts |
| Platform | desktop browser, later perhaps itch.io |

## A run

Three floors, each with seven fight rooms and a boss. Doors close for the time of a fight, and sometimes something drops after it (see "Loot after a fight"). Killing a boss opens the stairs; F takes you down and heals two hearts.

**Dodge:** nothing hurts the hero during it. The next one is ready after more than a second, so do not waste it.

**Fog:** the hero sees only the nearest surroundings and the places lit by torches. Further away there are glowing eyes at most.

### Enemies

Every attack is announced with an exclamation mark.

| Enemy | How it fights | How to beat it |
|---|---|---|
| Skeleton | walks up and slashes | step back when the red wedge fills up |
| Cultist | keeps its distance and throws orbs | any hit interrupts its spell |
| Ghoul | charges in a straight line | lure it into a wall: while stunned it takes half as much damage again |
| Bloated spitter (from floor 2) | keeps its distance and lobs bile that leaves puddles | get close; after death it swells, so step away before it bursts |
| Hollow knight (floor 3) | walks behind a shield and slashes hard | the shield turns slowly: hit from behind, or break the guard with a heavy hit |

### Bosses

Below half health a boss goes into a rage, and at 70% and 35% it calls helpers. Each one has its own arena, gate and emblem.

| Floor | Boss | Attacks | Trick |
|---|---|---|---|
| I. The Crypts | The Bell Ringer | wide swing, fan of orbs, ring of sound | dodge through the ring |
| II. The Nests | The Ghoul Mother | wide swing, charge, falling bile | a rock stops the charge and stuns her, but it breaks |
| III. Under the Bell | The Sleeper | spiral of orbs, fan, eruptions under the hero | keep moving |

After a boss you choose one of three **boons**: much stronger versions of regular upgrades, such as two extra hearts or +30% damage with every weapon.

## Rooms

There are 30 ready-made rooms, five per theme. None repeats within a run, and the game mirrors them and draws small differences. Every door can always be reached without a bomb.

| Theme | What is inside |
|---|---|
| Hall | pillars and stone circles, barrels, jars |
| Storage | stacks of crates, shelves, powder kegs |
| Library | aisles of shelves, candles |
| Crypt | sarcophagi, statues, bones |
| Chapel | altars, statues, braziers, paths of spikes |
| Ruins | broken pillars, rubble, spikes |

| Light | How it changes the fight |
|---|---|
| Lit | all torches burn |
| Dark | torches are out and the hero sees less far |
| Foggy | every other torch burns, and thick fog hides even what is close |

- **Breakable:** barrels, crates and jars break from one hit. Sometimes they hold souls, half a heart, half an armor, a bomb or a key.
- **Powder keg:** hisses after a hit, then explodes. It hurts everyone, the hero included, and sets off its neighbours.
- **Rocks:** only a powder keg or a bomb breaks them. Rocks with teal crystals always hold something.
- **Stashes:** in some rooms you can see loot sealed behind rocks. It cannot be reached without a blast.
- **Bomb (R):** goes off under your feet after a moment and hurts everyone, the hero included. A run starts with one.
- **Spikes:** spring up a moment after being stepped on. Run across them or lure enemies onto them.
- **Wooden chest:** opens after the fight without a key. It holds souls, hearts, armor, bombs, a key or a spell charge.
- **Iron chest:** one per floor, needs a key and offers a choice of artifact. One key on the floor can always be found.

### Loot after a fight

Clearing a room drops one thing in about 60% of cases. The clover upgrade raises that chance. With one and a half hearts or less, armor included, a full heart always drops.

| Loot | Effect |
|---|---|
| Half a heart, heart | heals; stays on the floor at full health |
| Half an armor, armor | covers hearts and takes damage first; does not heal and there can never be more of it than hearts |
| Key | for the iron chest |
| Bomb | for rocks, stashes and enemies |
| Souls | experience |

## Map

A small map sits in the top right corner, and holding Tab shows a big one with a legend. It shows visited rooms and the ones behind their doors: the entrance, the boss, and rooms with an artifact, a spell or a weapon. Visited rooms also show closed chests and things left on the floor.

## Weapons

The hero starts with a sword and picks a second weapon out of three random ones in the first room. Two can be carried: a third one replaces the one in hand, which stays on the floor. Another weapon is sometimes a room reward.

| Weapon | Play style |
|---|---|
| Sword | a combo of three hits, the third one stuns |
| Axe | a slow, very wide swing; every hit stuns |
| Daggers | fast and short; double damage while an enemy winds up, is stunned or frozen |
| Spear | a long thrust that pierces everyone in line |
| Bow | the longer the draw, the stronger the arrow; a full draw pierces enemies |
| Staff | bolts turn towards the target, and spells cast with the staff in hand are stronger |

Slashes and thrusts destroy enemy projectiles.

## Spells

Some rooms offer one of two spells. Two fit at once, under Q and E.

Spells do not recharge with time. A cast uses all charges, and every cleared room gives one back to both spells. A stronger spell needs more rooms. A new spell comes fully charged, and it cannot be cast outside a fight, so charges are never wasted.

| Spell | Rooms | Effect |
|---|---|---|
| Shadow Step | 1 | a jump to the cursor; the shadow left behind explodes |
| Call of the Dead | 1 | spirits seek enemies on their own, even through walls |
| Fireball | 2 | a great blast that sets everyone around on fire |
| Soul Shield | 2 | stops every hit for a few seconds and throws enemies back |
| Winter Breath | 3 | frost holds all enemies, the next wave included; the frozen take double damage |
| Storm Wrath | 3 | for a few seconds the storm strikes enemies across the room on its own |

## Level-ups

Killed enemies release souls, which give experience. After a level-up, once the room is clear, the player picks one of three upgrades: more hearts, a stronger or faster weapon, faster running, a shorter dodge cooldown, longer sight, better loot chance, stronger spells or a chance to cast for free. The game only offers what the hero can use.

## Artifacts

A treasure room offers one of two artifacts after the fight. Another choice like that waits in the iron chest.

| Artifact | Effect |
|---|---|
| Ghoul Fang | every 10 kills heal half a heart |
| Lamp Ash | heavy hits, full draws and spells set enemies on fire |
| Bell Spark | every 5th hit strikes nearby enemies with lightning |
| Thorn Cloak | dodging through enemies hurts them |
| Triple String | bow and staff fire two extra, weaker shots |
| Guardian Skull | the first hit in a room does no harm |
| Cultist Eye | enemy eyes are visible from afar, and enemies hidden in the fog take more damage |
| Bile Vial | every hit poisons |
| Corpse Urn | an enemy that dies poisoned or burning explodes |
| Vengeance Stone | more damage for a while after taking a hit |
| Raven Feather | the first attack after a dodge deals double damage |
| Last Breath | faster attacks with one heart or less |

Combinations are the strongest, for example Bile Vial with Corpse Urn, or Thorn Cloak with Raven Feather.

## Plan

- [x] **Stage 1, prototype:** movement, dodge, 2 weapons, 3 kinds of enemies, connected rooms
- [ ] **Stage 2, a full run**
  - [x] level-ups with a choice of 1 out of 3 upgrades, and 12 artifacts
  - [x] 6 weapons and 6 spells recharged by clearing rooms
  - [x] 30 ready-made rooms, 6 themes, 3 kinds of light, chests, keys, powder kegs and spikes
  - [x] loot after a fight: half hearts and armor laid over hearts
  - [x] bombs, breakable rocks and stashes
  - [x] interface: top bar, pause window with stats and upgrades, enemy health bars, a map with room kinds and things left behind
  - [x] 3 floors with bosses, their arenas and gates, boons after a boss
  - [x] English and Polish
  - [ ] double pickups (two keys, bombs, hearts or armors at once, rare), with their own drawings
  - [ ] coins: silver worth 1, gold worth 5, a pile worth 10, a gold bar worth 20; the more valuable, the rarer
  - [ ] shadows under items on the floor, and items lying at different angles
  - [x] hero, enemies, bosses and floors with new drawings; poses for walking, attacks, stuns and the roll
  - [x] new enemies for the lower floors: bloated spitter and hollow knight
  - [ ] pits in rooms: nobody falls in, they only block the way; shots fly over them, and some items will let the hero cross
  - [ ] **heroes:** six characters with one weapon each instead of carrying two weapons; upgrades only for that kind of weapon, with neutral icons (proposal)
  - [ ] 17 weapon transformations after bosses (table below)
  - [ ] 30 rooms each for floors 2 and 3, more artifacts
  - [ ] **hidden rooms:** a bomb opens the way in
  - [ ] **shop:** hearts, armor, keys and items for coins
  - [ ] **witch:** a chance for her room after a boss, on floor 2 at the earliest. Strong items for lost hearts or nasty curses. You may take all of them
  - [ ] **cleric:** the same chance instead of the witch. Shows a few free items, and you may take only one
- [ ] **Stage 3, camp:** permanent upgrades, saved progress, story, room for characters and dialogue
- [ ] **Stage 4, release:** main menu, icon, final name, balance, remaining sounds

### Weapon transformations (reward after a boss)

Offered at random, each with an advantage and a drawback. The numbers are a starting point, to be checked with `npm run test:balance`.

| Transformation | For | Advantage | Drawback |
|---|---|---|---|
| Whirl | melee | the last hit of a combo cuts all around, 360 degrees | combo 25% slower |
| Giant's Edge | melee | swing and reach 40% bigger | hits 20% slower |
| Shockwave | melee | a heavy hit sends a wave across the room | the hit itself deals 30% less |
| Blood Steel | melee | 60% more damage | every hit taken costs another half heart |
| Soul Hunters | bow, staff | shots turn towards enemies on their own | shooting 35% slower |
| Ricochet | bow, staff | shots bounce 3 times off walls and enemies | 25% less damage |
| Blast Tips | bow, staff | every shot explodes and hurts everyone around | a close blast hurts the hero too |
| Fan | bow, staff | 5 shots at once | short range only |
| Vampirism | any | every 15 hits heal half a heart | no hearts drop after fights |
| Echo | any | a ghost repeats every attack for half the damage | attacks 20% slower |
| Glass Scythe | any | double damage | 3 hearts at most |
| Chain Lightning | any | hits jump to neighbouring enemies | the weapon does not push enemies back |
| Cutting Dodge | any | a dodge deals full weapon damage on the way | dodge cooldown 40% longer |
| Void Step | any | the dodge becomes an instant teleport | shorter, 1/2 to 3/4 of a normal dodge |
| Fire Trail | any | a dodge leaves a burning path | the fire hurts the hero too |
| Hungry Magic | any | every 20 hits give spells a charge | the weapon deals 15% less |
| Rampage | any | every kill speeds attacks up by 10% until the end of the room | every room starts 20% slower |

Ideas to consider: items that recharge spells without clearing a room.
