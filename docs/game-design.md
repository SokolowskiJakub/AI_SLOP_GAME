# Game design and plan

## Foundations

| | |
|---|---|
| Genre | single-player roguelike / RPG |
| Setting | dark fantasy, a dungeon beneath a city |
| View and style | top-down pixel art |
| Combat | real time, aimed with the mouse |
| Hero | one of ten, each with a different weapon and play style |
| Dungeon | randomly connected rooms |
| Length of a winning run | 20 to 30 minutes in the end |
| After death | the run is lost, permanent upgrades stay (planned) |
| Difficulty | medium: the first win after several attempts |
| Platform | desktop browser, later perhaps itch.io |

## A run

Three floors, each with a boss at the end. The deeper, the longer: the number of fight rooms is drawn anew in every run.

| Floor | Fight rooms | State |
|---|---|---|
| I. The Crypts | 5 to 8 | old but whole |
| II. The Nests | 7 to 10 | rotten: moss, dried slime, vines and webs, half of the pillars broken or overgrown |
| III. Under the Bell | 8 to 13 | flooded: pools of water, algae, holes in the walls, most pillars broken |

The entrance and the boss room come on top of that. Moss and water are only a look, nobody slips or slows down on them.

Doors close for the time of a fight, and sometimes something drops after it (see "Loot after a fight"). Killing a boss opens the stairs; F takes you down. Going down does not heal.

**Dodge:** nothing hurts the hero during it. The next one is ready after more than a second, so do not waste it.

**Fog:** the hero sees only the nearest surroundings and the places lit by torches. Further away there are glowing eyes at most. Pillars, statues, shelves and rocks throw shadows, so something may hide behind them. The deeper the floor, the more dark and foggy rooms.

**Music:** every floor and every boss has its own track. Between fights it is quiet and muffled; when the doors close it opens up. The bell motif of the title screen returns in the Crypts and in the fight with the Bell Ringer. The Crypts are a slow procession, the Nests a limping seven-eight, and under the Bell there is a heartbeat and a choir.

### Enemies

Every attack is announced with an exclamation mark.

| Enemy | How it fights | How to beat it |
|---|---|---|
| Skeleton | walks up and slashes | step back when the red wedge fills up |
| Cultist | keeps its distance and throws orbs | any hit interrupts its spell |
| Ghoul | charges in a straight line | lure it into a wall: while stunned it takes half as much damage again |
| Bloated spitter (from floor 2) | keeps its distance and lobs bile that leaves puddles | get close; after death it swells, so step away before it bursts |
| Skitter (floor 2) | a small spider in packs of three: runs in zigzags and leaps | any hit stops the leap, one or two kill it |
| Host (floor 2) | walks slowly and slams with both arms | easy to walk around; two skitters hatch from its body, so be ready |
| Weaver (floor 2) | keeps its distance and throws webs that slow down whoever stands in them | a dodge tears the web; a swing destroys the ball in flight |
| Drowner (floor 3) | swims under the floor, out of reach, and grabs from below | step back when it comes up: it stays in the open for a while. Without a victim it has to come up for air |
| Bell acolyte (floor 3) | rings a hand bell; the ring of sound goes through walls | dodge through the ring; any hit stops the bell |
| Prism (floor 3) | aims with a red line and fires a beam | step aside once the line gets thick, because then it no longer follows |
| Hollow knight (floor 3) | walks behind a shield and slashes hard | the shield turns slowly: hit from behind, or break the guard with a heavy hit |

### Bosses

Below half health a boss goes into a rage, and at 70% and 35% it calls helpers. Each one has its own arena, gate and emblem.

| Floor | Boss | Attacks | Trick |
|---|---|---|---|
| I. The Crypts | The Bell Ringer | wide swing, fan of orbs, ring of sound | dodge through the ring |
| II. The Nests | The Ghoul Mother | wide swing, charge, falling bile | a rock stops the charge and stuns her, but it breaks |
| III. Under the Bell | The Sleeper | spiral of orbs, fan, eruptions under the hero | keep moving |

After a boss you choose one of three cards: a **boon** (a much stronger version of a regular upgrade, such as two extra hearts or +40% damage), a strong **artifact**, or a **weapon transformation**, which changes how the weapon or the dodge works and has its price.

## Rooms

There are 42 ready-made rooms: 30 in six themes for every floor, and six more for each of the lower two. A lower floor has up to four rooms of its own, and its things also turn up in the other rooms. None repeats within a run, and the game mirrors them and draws small differences. Every door can always be reached without a bomb.

| Theme | What is inside |
|---|---|
| Hall | pillars and stone circles, barrels, jars |
| Storage | stacks of crates, shelves, powder kegs |
| Library | aisles of shelves, candles |
| Crypt | sarcophagi, statues, bones |
| Chapel | altars, statues, braziers, paths of spikes |
| Ruins | broken pillars, rubble, spikes |
| Nest (floor 2) | hives, giant glowing mushrooms, cocoons and eggs that break from one hit |
| Flood (floor 3) | pieces of broken bells, glowing crystals, reeds, chains |

| Light | How it changes the fight |
|---|---|
| Lit | all torches burn |
| Dark | torches are out and the hero sees less far |
| Foggy | every other torch burns, and thick fog hides even what is close |

- **Breakable:** barrels, crates, jars, cocoons and eggs break from one hit. Sometimes they hold souls, half a heart, half an armor, a bomb or a key.
- **Powder keg:** hisses after a hit, then explodes. It hurts everyone, the hero included, and sets off its neighbours.
- **Rocks:** only a powder keg or a bomb breaks them. Rocks with teal crystals always hold something.
- **Stashes:** in some rooms you can see loot sealed behind rocks. It cannot be reached without a blast.
- **Bomb (R):** goes off under your feet after a moment and hurts everyone, the hero included. A run starts with one.
- **Pits:** nobody falls in, they only block the way for the hero and for enemies. Shots, the chakram and orbs fly over them, and Shadow Step jumps across.
- **Spikes:** spring up a moment after being stepped on. Run across them or lure enemies onto them.
- **Wooden chest:** opens after the fight without a key. It holds souls, hearts, armor, bombs, a key or a spell charge.
- **Iron chest:** one per floor, needs a key. A quarter of them hide an artifact, the others two things from the usual loot, richer than after a fight. One key on the floor can always be found.
- **Armory:** one per floor, on the first floor always right next to the start. Nobody guards it, all torches burn and there is no fog. Items lie on pedestals and the hero takes one; the others vanish.
- **Grimoire:** the room with spells looks like a library: tall bookcases, desks, piles of books that fall apart when hit, a carpet and many candles. It is the only bright room with a fight. The spells appear on lecterns after it.
- **Special rooms:** the armory and the Grimoire are always dead ends with a single entrance, so they are never on the way to somewhere else. The iron chest takes a dead end too whenever one is left.

### Loot after a fight

Clearing a room drops one thing in about 60% of cases, and only about 1 drop in 17 comes with a second one. The clover upgrade raises the first chance. A room with a spell or the key counts as having dropped something already. With one and a half hearts or less, armor included, a full heart always drops.

| Loot | Effect |
|---|---|
| Half a heart, heart | heals; stays on the floor at full health |
| Half an armor, armor | covers hearts and takes damage first; does not heal and there can never be more of it than hearts |
| Key | for the iron chest |
| Bomb | for rocks, stashes and enemies |
| Souls | experience |
| Coins | silver 1, gold 5, a pile 10, a gold bar 20; the more valuable, the rarer. They wait for the shop and have no use yet |

Once in ten drops, a heart, an armor, a key or a bomb falls as a pair. Coins also come from chests, jars and crystals.

## Map

A small map sits in the top right corner, and holding Tab shows a big one with a legend. It shows visited rooms and the ones behind their doors: the entrance, the boss, and rooms with an artifact or a spell. Visited rooms also show closed chests and things left on the floor.

## Heroes and weapons

Before a run the player picks one of ten heroes, who rest around a campfire at the gate. Each owns a single weapon for the whole run, so every run feels different. Upgrades follow the weapon: melee, ranged and magic heroes each get their own set.

| Hero | Weapon | How it works | Good against | Bad against | From the start |
|---|---|---|---|---|---|
| Wanderer | Sword | three quick cuts, the third one stuns | a bit of everything | excels at nothing | better loot chance and a key |
| Executioner | Axe | a slow, very wide swing; every hit stuns | groups, knights | fast enemies: a missed swing leaves you open | one more heart, slower run |
| Shade | Daggers | fast and short; double damage while an enemy winds up or is stunned; the third cut slips past a shield | single enemies, bosses | groups | faster run and dodges, one heart fewer |
| Warden | Spear | a long thrust that pierces everyone in line | lines of enemies | enemies at your sides | two pieces of armor |
| Hunter | Bow | the longer the draw, the stronger the arrow; a full draw pierces | anything far away | enemies up close: drawing slows you down | sees further |
| Sapper | Crossbow | one great piercing bolt at once, then a long reload; breaks shields | bosses, big enemies | groups from several sides, every miss | three bombs |
| Dancer | Chakram | flies out and comes back, cutting both ways; no next throw until it returns | groups, enemies between you and the blade | a single distant enemy, tight rooms | much more frequent dodges, one heart fewer |
| Medium | Staff | bolts turn towards the target, every fourth one stuns; spells are 40% stronger | moving targets | distant enemies, long fights without spells | Call of the Dead, one heart fewer |
| Scribe | Rune Book | runes under the cursor explode when stepped on, four at once | charging ghouls, narrow passages | enemies that shoot from afar | Winter Breath, one heart fewer |
| Stargazer | Star Orbs | three orbs circle around the hero, hurt by touch and stop shots; a click sends one away | being surrounded, cultists | distant enemies | Soul Shield |

Slashes, thrusts, the chakram and circling orbs destroy enemy projectiles.

**Balance:** with the same bot in the same dungeons, melee weapons clear the first floor in about 135 s, ranged and magic ones need 150 to 200 s but lose fewer hearts. Heroes with safer weapons have fewer hearts to make up for it. Check with `npm run test:balance weapons`.

## Spells

Every floor has one room that offers one of two spells. Two fit at once, under Q and E: the first floor fills one slot, the second floor the other, and from the third floor on the hero may replace one of them or keep both. Heroes who start with a spell get to that choice a floor earlier.

Spells do not recharge with time. A cast uses all charges, and every cleared room gives one back to both spells. A stronger spell needs more rooms. A new spell comes fully charged, and it cannot be cast outside a fight, so charges are never wasted. A free cast (Focus, Wellspring) never happens twice in a row with the same spell, and the chances do not simply add up: all upgrades together give 52%.

| Spell | Rooms | Effect |
|---|---|---|
| Shadow Step | 1 | a jump to the cursor; the shadow left behind explodes |
| Call of the Dead | 1 | spirits seek enemies on their own, even through walls |
| Fireball | 2 | a great blast that sets everyone around on fire |
| Soul Shield | 2 | stops every hit for a few seconds and throws enemies back |
| Winter Breath | 3 | frost holds all enemies, the next wave included; the frozen take double damage |
| Storm Wrath | 3 | for a few seconds the storm strikes enemies across the room on its own |

## Level-ups

Killed enemies release souls, which give experience. After a level-up, once the room is clear, the player picks one of three upgrades: more hearts, a stronger, faster or further reaching weapon, faster running, a shorter dodge cooldown, longer sight, better loot chance, stronger spells or a chance to cast for free. The game only offers what the hero can use.

## Artifacts

There are 32, and each appears at most once per run. They come from three places, and each place has its own pool (`POOLS` in `src/data/artifacts.ts`):

- **A, armory:** one out of two, on every floor
- **C, iron chest:** a quarter of the chests hide one, the more modest kind
- **B, boss:** one card with a strong artifact among the boons

| Artifact | From | Effect |
|---|---|---|
| Ghoul Fang | C | every 10 kills heal half a heart |
| Lamp Ash | A | the strongest hits of every weapon and attack spells set enemies on fire |
| Bell Spark | A, B | every 5th hit strikes nearby enemies with lightning |
| Thorn Cloak | C | dodging through enemies hurts them |
| Triple String | A | two extra, weaker shots, runes or orbs; never offered to melee heroes |
| Guardian Skull | A, B | the first hit in a room does no harm |
| Cultist Eye | C | enemy eyes are visible from afar, and enemies hidden in the fog take more damage |
| Bile Vial | C | every hit poisons |
| Corpse Urn | A, C | an enemy that dies poisoned or burning explodes |
| Vengeance Stone | A | more damage for a while after taking a hit |
| Raven Feather | A | the first attack after a dodge deals double damage |
| Last Breath | C | faster attacks with one heart or less |
| Whetstone | A, C | 20% more weapon damage |
| Titan Gauntlet | A | hits throw enemies much further, every 4th one stuns |
| Cracked Hourglass | A, B | after a dodge enemies and their shots slow down for 1.2 s |
| Mirror Shield | A, B | every 5 s throws one shot back at the enemies |
| Old Chainmail | A | a piece of armor now and half a piece after every second fight |
| Lodestone | C | useful things fly to the hero, and loot after a fight is more likely |
| Sapper's Belt | A, C | 3 bombs; bombs hurt enemies 50% more and never the hero |
| Warden's Keyring | A | iron chests need no key and hide artifacts twice as often |
| Terms of Service | A | 45% more weapon damage, one heart fewer |
| Glass Blade | A, B | 80% more weapon damage, but every hit taken costs half a heart more |
| Broken Crown | B | every kill adds 3% damage, up to 60%; one hit taken resets it |
| Spare Soul | B | brings the hero back once, with half of the hearts |
| Grave Candle | A | burns enemies standing close |
| Helpful Imp | A, B | a companion that shoots at enemies and sometimes misses on purpose |
| Iron Boots | C | spikes, webs and puddles do nothing |
| Bone Dice | C | one more thing to choose from in armories, Grimoires and after bosses |
| Executioner's Hood | A, B | enemies below 15% health die at once, bosses excluded |
| Frozen Shard | A | every 8th hit freezes, and the frozen take double damage |
| Ring of Echoes | A | every fight charges spells twice |
| Blood Chalice | A, C | one more heart; hearts found at full health turn into armor |

Combinations are the strongest, for example Bile Vial with Corpse Urn, or Thorn Cloak with Raven Feather.

## Plan

- [x] **Stage 1, prototype:** movement, dodge, 2 weapons, 3 kinds of enemies, connected rooms
- [ ] **Stage 2, a full run**
  - [x] level-ups with a choice of 1 out of 3 upgrades, and 12 artifacts
  - [x] 10 heroes with one weapon each (4 melee, 3 ranged, 3 magic), separate upgrades for each kind of weapon
  - [x] 6 spells recharged by clearing rooms
  - [x] 30 ready-made rooms, 6 themes, 3 kinds of light, chests, keys, powder kegs and spikes
  - [x] loot after a fight: half hearts and armor laid over hearts
  - [x] bombs, breakable rocks and stashes
  - [x] interface: top bar, pause window with stats and upgrades, enemy health bars, a map with room kinds and things left behind
  - [x] 3 floors with bosses, their arenas and gates, boons after a boss
  - [x] English and Polish
  - [x] double pickups (two keys, bombs, hearts or armors at once, rare), with their own drawings
  - [x] coins: silver worth 1, gold worth 5, a pile worth 10, a gold bar worth 20; the more valuable, the rarer
  - [x] shadows under items on the floor, and items lying at different angles
  - [x] hero, enemies, bosses and floors with new drawings; poses for walking, attacks, stuns and the roll
  - [x] new enemies for the lower floors: bloated spitter and hollow knight
  - [x] pits in rooms: nobody falls in, they only block the way, and shots fly over them
  - [ ] items that let the hero cross pits
  - [x] own drawings for all ten heroes, and icons for damage and range
  - [x] own drawings for the icons of the newest weapons, the hourglass, coins and double pickups
  - [x] a walk for heroes and enemies on two legs: only the legs move, and weapons and shields stay in the same hand
  - [x] **a drawn run** of all ten heroes, in which the whole body moves
  - [x] **a drawn walk** of enemies on two legs, with arms that swing
  - [x] **the Grimoire as a library** with its own four layouts, furniture and bright light
  - [x] **darkness:** a smaller field of view, so that sight upgrades matter more; better looking fog; a darker game overall
  - [x] heroes really hold their weapon in every pose, instead of a drawing laid over the hand
  - [x] furnishings turned left or right: large ones face the middle of the room, small ones lie either way
  - [x] **furnishings seen straight from the front**, above all shelves, crates and chests, instead of at an angle
  - [x] better looking doors: arches on all four walls and bars that slide down and up; the boss door is black and gold, with red bars and a padlock
  - [x] rooms with an artifact or a spell have a single entrance and are never on the way to other rooms
  - [x] **music:** its own track for every floor and every boss fight
  - [x] **volume settings** (V on the title screen or in the pause): separate levels for everything, music, hero, enemies, spells and the dungeon
  - [x] **stats on the screen during a run:** each with its own icon, so the effect of an item or upgrade is visible at once; a change for the better shows in green, for the worse in red
  - [x] **17 weapon transformations** after bosses, each with an advantage and a drawback (table below)
  - [ ] **items visible on the hero**, as in The Binding of Isaac: every artifact shows on the figure (iron boots on the feet, the crown on the hood, bombs at the belt). 28 are done; the Iron Boots and Last Breath are left
  - [x] **weapons that look like their transformations**, in every combination: a double-headed axe with Whirl, a bow with three pairs of limbs with Fan. How the looks combine is in [prompts.md](prompts.md). All ten weapons are done; every combination with a picture is in [weapon-combinations.md](weapon-combinations.md)
  - [x] more rooms per floor, a random number that grows with depth
  - [x] floors 2 and 3 look ruined, each in its own way, with their own furnishings and 6 rooms each
  - [x] weaker circling orbs: less damage and a longer way back after being sent, because they could be spammed
  - [x] more enemies for floors 2 and 3, three melee and three ranged
  - [x] bile of the spitter with animations of firing, flight, splash and bubbling
  - [x] **spell rooms:** renamed to Grimoire. Guaranteed on floor 1, a 60% chance on each lower floor
  - [x] **iron chest:** an artifact only in a quarter of them, usually two other things (hearts, armor, bombs, coins, souls, spell charges)
  - [x] **armory:** a new kind of room, one per floor, without a fight, with a choice of one of two items
  - [x] **20 new artifacts,** most of them for the armory
  - [x] **item pools:** separate lists for the boss reward, the armory and the iron chest; the Grimoire has the spells. An item may belong to more than one pool. The strongest ones come after a boss and in the armory
  - [ ] pools for the witch and the cleric, together with their rooms
  - [ ] 30 rooms each for floors 2 and 3, more artifacts
  - [ ] **hidden rooms:** a bomb opens the way in
  - [ ] **shop:** hearts, armor, keys and items for coins
  - [ ] **witch:** a chance for her room after a boss, on floor 2 at the earliest. Strong items for lost hearts or nasty curses. You may take all of them
  - [ ] **cleric:** the same chance instead of the witch. Shows a few free items, and you may take only one
- [ ] **Stage 3, camp:** permanent upgrades, saved progress, story, room for characters and dialogue
  - [ ] **The Book of Transformed Weapons,** lying in the camp: a page for every combination of transformations of each weapon, with a picture, what it gains (green) and loses (red) and a few lines of lore. A combination appears only after it has been made in a run and stays known in later runs; until then its page is blank, or shows a black silhouette of the weapon with a question mark. Needs saved progress
- [ ] **More floors:** about 10 in the end, plus alternative floors like in The Binding of Isaac
- [x] **A better hero selection screen:** the party around a campfire at the gate, the chosen hero steps forward and attacks, bars compare the heroes
- [ ] heroes to unlock, once progress is saved (the camp of stage 3)
- [ ] **Stage 4, release:** balance
  - [x] an own sound for every weapon, spell, enemy and boss
  - [x] main menu, logo, icon and cover
  - [x] first release: v0.1.0 "Baby's First Slop"

### Weapon transformations (reward after a boss)

One of the three cards after a boss is a transformation; the others are an artifact and a boon. Each one has an advantage and a drawback, and can be refused by picking another card. A transformation stays until the end of the run. A second one does not replace it: both work, with both drawbacks. Only those that suit the weapon are offered, never the same one twice.

| Transformation | For | Advantage | Drawback |
|---|---|---|---|
| Whirl | melee | the last hit of a combo cuts all around, 50% harder | attacks 10% slower |
| Giant's Edge | melee | swings and thrusts 50% longer and wider, 20% harder | attacks 10% slower |
| Shockwave | melee | the last hit of a combo sends a wave across the room, for 60% of its damage | the hit itself deals 30% less |
| Blood Steel | melee | 80% more damage | every hit taken costs another half heart |
| Soul Hunters | bow, crossbow | shots turn towards enemies on their own | shooting 10% slower |
| Ricochet | bow, crossbow, staff | shots bounce twice off walls and enemies | 30% less damage |
| Blast Tips | bow, crossbow, staff | every shot explodes and hurts everyone around as hard as the target | a close blast hurts the hero too, and shots do not pierce |
| Fan | bow, crossbow, staff | 5 shots at once, 40% of the damage each | short range only |
| Vampirism | any | every 20 hits heal half a heart | no hearts are left after fights |
| Echo | any but the orbs | a ghost repeats every attack for half the damage | attacks 10% slower |
| Glass Scythe | any | double damage | 3 hearts at most |
| Chain Lightning | any | hits jump to 2 enemies nearby for 40% of the damage | the weapon does not push enemies back |
| Cutting Dodge | any | a dodge cuts everyone on the way as hard as the strongest hit | dodge cooldown 40% longer |
| Void Step | any | the dodge is an instant jump, also over obstacles, with a 30% shorter cooldown | 35% shorter than a dodge |
| Fire Trail | any | a dodge leaves a burning path | after half a second the fire hurts the hero too |
| Hungry Magic | any, with a spell | every 16 hits give spells a charge | the weapon deals 10% less |
| Rampage | any | every kill speeds attacks up by 15% until the end of the room, up to 8 kills | every room starts 20% slower |

The numbers of hits for Vampirism and Hungry Magic are those of the sword. Weapons that hit more often need more of them, slow ones fewer (`LEECH` and `FEAST` in `transformations.ts`); the card shows the number for the weapon in hand. For the axe every hit is the last one of its combo. Iron Boots protect from the fire of Fire Trail.

The first numbers of the plan made half of the transformations a loss. They were tuned with `npm run test:balance -- cards`, with the boon Wrath of the Fallen as the yardstick. The bot has perfect aim, hardly uses reach and never gathers a crowd, so Soul Hunters, Whirl, Shockwave and the three dodges are worth more to a human than it shows.

Ideas to consider: a flying book as a guardian of the Grimoire (its drawing waits on `grimoire.png`), items that recharge spells without clearing a room.
