# Game design

## Foundations

| | |
|---|---|
| Genre | single-player roguelike / RPG |
| Setting | dark fantasy, a dungeon beneath a city |
| View and style | top-down pixel art |
| Combat | real time, aimed with the mouse, the arrow keys or a gamepad |
| Hero | one of ten, each with a different weapon and play style |
| Dungeon | randomly connected rooms |
| Length of a winning run | 20 to 30 minutes (planned) |
| After death | the run is lost and written down in the chronicle; permanent upgrades stay (planned) |
| Difficulty | medium: the first win after several attempts |
| Platform | desktop browser, later perhaps itch.io |

## A run

Four floors, each with a boss at the end. The deeper, the longer: the number of fight rooms is drawn anew in every run.

| Floor | Fight rooms | State |
|---|---|---|
| I. The Crypts | 5 to 8 | old but whole |
| II. The Nests | 7 to 10 | rotten: moss, dried slime, vines and webs, half of the pillars broken or overgrown |
| III. Under the Bell | 8 to 13 | flooded: pools of water, algae, holes in the walls, most pillars broken |
| IV. The Foundry | 9 to 14 | hot: soot, coal, furnace doors in the walls, channels with molten metal and vents with steam |

The entrance and the boss room come on top of that. Moss and water are only a look, nobody slips or slows down on them. Molten metal is not.

Doors close for the time of a fight, and sometimes something drops after it (see "Loot"). Enemies come in waves, and how many is a matter of chance (`waveChances` in `src/data/balance.ts`):

| Floor | 1 wave | 2 waves | 3 waves | 4 waves |
|---|---|---|---|---|
| I | 20% | 65% | 15% | never |
| II | 15% | 55% | 24% | 6% |
| III | 15% | 55% | 22% | 8% |
| IV | 10% | 40% | 34% | 16% |

A single wave is a smaller but denser fight: everybody comes at once, with three quarters of the usual budget. Three waves get 130% of it and four waves 160%. There is at most one fight of four waves on a floor, nothing announces it, and the hero has 35% more luck after it.

Killing a boss opens the stairs; F takes you down. Going down does not heal.

**The descent:** between two floors the hero is seen from the side for about three seconds, in a shaft whose upper half belongs to the old floor and the lower one to the new. The light from below has the colour of the new floor, and its name appears at the end. The clock of the run stands still, and any key or a click ends the scene. Every hero goes down in their own way:

| Hero | Way down |
|---|---|
| The Wanderer | runs down the stairs, the sword draws sparks from the wall, and jumps over the last steps |
| The Executioner | goes heavily, the steps crack under every foot, and in the end the stairs give way |
| The Shade | vanishes in smoke and stands on the next ledge |
| The Warden | drives the spear into the wall and slides down on it |
| The Hunter | shoots an arrow with a rope and slides along it |
| The Sapper | blows up the floor, and falls through the next one too |
| The Dancer | goes from ledge to ledge in somersaults |
| The Medium | is carried by the dead |
| The Scribe | walks down on pages that leave the book and lie down in the air |
| The Stargazer | stands on the orbs and rides down |

**Dodge:** nothing hurts the hero during it. The next one is ready after more than a second, so do not waste it.

**Fog:** the hero sees only the nearest surroundings and the places lit by torches. Further away there are glowing eyes at most. Pillars, statues, shelves and rocks throw shadows, so something may hide behind them. The deeper the floor, the more dark and foggy rooms.

**Music:** every floor and every boss has its own track. Between fights it is quiet and muffled; when the doors close it opens up. The bell motif of the title screen returns in the Crypts and in the fight with the Bell Ringer. The Crypts are a slow procession, the Nests a limping seven-eight, and under the Bell there is a heartbeat and a choir.

### Enemies

![Eight of the upper floors: the flying book, the librarian, the stone mourner, the lamplighter, the bone roller, the tomb moth, the jellyfish and the anchorman](images/experts.jpg)

![The nine of the Foundry: the bellows-man, the casting, the smith, the grinder, the crucible, the falling bell, the armless and the headless casting, and a slag apprentice](images/foundry-folk.jpg)

Every attack is announced with an exclamation mark. Health grows by 5% with every room between the enemy and the start of its floor, and by another 30% with every floor (`HP_PER_DEPTH` in `src/data/balance.ts`, `HP_PER_FLOOR` in `src/data/floors.ts`), so that it keeps up with a hero who gains about three levels on each. All of it is in tables on the page with [the numbers](numbers.md).

Some kinds never come in crowds: there is one lamplighter, grinder or smith in a fight at most, two mourners, librarians, bone rollers, anchormen or moths, and one pair of jellyfish. The books and the librarians live only in the Grimoire.

A heavy hit throws an enemy off balance for half a second and breaks its attack. After that it stands firm for a moment: hits still hurt and push it, but nothing stuns it again until it has had time to strike back. A ring of amber light shows a hit that it withstood. The same goes for a guard that was just broken. However fast the hero is, nobody can be kept stunned for ever.

| Enemy | How it fights | How to beat it |
|---|---|---|
| Skeleton | walks up and slashes | step back when the red wedge fills up |
| Cultist | keeps its distance and throws orbs | any hit interrupts its spell |
| Ghoul | charges in a straight line | lure it into a wall: while stunned it takes half as much damage again |
| Flying book (Grimoire) | flies over the shelves and throws a fan of five pages | stand between the pages or close to it; any hit shuts it |
| Librarian (Grimoire) | draws a circle under the hero: it hurts when it closes, and for a few seconds no spell works inside | leave the circle, then deal with her first |
| Stone mourner (floor 1) | a statue that comes closer only while the hero looks somewhere else | face her: a look also stops her blow. A hit wakes her for a moment, so do not strike and turn away |
| Lamplighter (floor 1) | walks behind the others; whoever stands in his light takes only half of every hit. Now and then he plants the lantern and the light grows | any hit puts the light out for a moment. Alone he panics, then fights; his broken lantern sets the floor on fire |
| Bloated spitter (from floor 2) | keeps its distance and lobs bile that leaves puddles | get close; after death it swells, so step away before it bursts |
| Skitter (floor 2) | a small spider in packs of three: runs in zigzags and leaps | any hit stops the leap, one or two kill it |
| Host (floor 2) | walks slowly and slams with both arms | easy to walk around; two skitters hatch from its body, so be ready |
| Weaver (floor 2) | keeps its distance and throws webs that slow down whoever stands in them | a dodge tears the web; a swing destroys the ball in flight |
| Tomb moth (floor 2) | leaps on the hero's lantern, takes half of the light away and bites after a while | any dodge or jump throws it to the ground, stunned |
| Bone roller (floor 2) | rolls a ball of bones that bounces off walls and hurts everybody on its way | let it run over the others or its owner, or bat it away with a swing. A new ball takes a while |
| Drowner (floor 3) | swims under the floor, out of reach, and grabs from below | step back when it comes up: it stays in the open for a while. Without a victim it has to come up for air |
| Bell acolyte (floor 3) | rings a hand bell; the ring of sound goes through walls | dodge through the ring; any hit stops the bell |
| Prism (floor 3) | aims with a red line and fires a beam | step aside once the line gets thick, because then it no longer follows |
| Jellyfish (floor 3) | two of them drift to both sides of the hero and let a current run between them | leave the line before it lights up. A heavy hit to either of them breaks it, and a single one only stings up close |
| Anchorman (floor 3) | throws an anchor, pulls the hero in and smashes the floor | step aside, or tear away with a dodge. After a miss he has to pull the anchor out |
| Hollow knight (from floor 3) | walks behind a shield and slashes hard | the shield turns slowly: hit from behind, or break the guard with a heavy hit |
| Bellows-man (floor 4) | breathes in, then blows hot air that pushes the hero away and burns up close | step out of the stream. Out of breath he takes 40% more damage, and his air heats castings and pushes enemies too |
| Glowing casting (floor 4) | changes every few seconds: glowing it is quick and leaves fire, cold it is slow and hits twice as hard | strike while it glows, because cold metal takes only a third of the damage. Frost cools it, fire heats it |
| Falling bell (floor 4) | hangs out of sight, and only its shadow follows the hero until it drops and shuts them inside | walk out of the shadow, or break free with a blow or a dodge. The first blow to the fallen bell rings it and stuns everybody around, the bell too |
| Grinder (floor 4) | sends a cone of sparks and turns it after the hero | walk around him until the stone jams, and strike then. When he dies, his grindstone rolls on in the direction he was facing |
| Smith (floor 4) | stays behind the others and forges them: the next blow of whoever he has finished takes half a heart more | reach him first. A blow stops the hammer, and alone he loses his nerve |
| Crucible (floor 4) | runs around on short legs and spits three drops of metal | keep moving, and step back when it falls: it spills everything it has |
| Slag apprentice (floor 4) | small and quick, comes in twos and leaps | wait a moment: when the slag cools down it becomes slow and brittle |
| Failed castings (floor 4) | the armless one leaps with its head first, the headless one walks to where it last heard the hero and holds on | keep changing direction, and shake off the grip with a dodge |

### Bosses

Below half health a boss goes into a rage, and at 70% and 35% it calls helpers that fit it. Each one has its own arena, gate, emblem and attacks.

Every kind of attack has a warning of its own, the same for bosses and regular enemies: a slice of a circle before a swing, with the trace of a blade that reaches the other end when the blow falls; a strip with running arrows before a charge, as long as the way that is free; dashes before a volley, and the orbs or pages themselves, which gather in front of whoever is going to throw them; broken rings before a wave; and a mark that closes on the place where something is going to land. No attack comes without one, not even the second of two waves. A ring that runs outwards in red and orange always hurts, so nothing harmless looks like one, not even the end of a boss.

| Floor | Boss | Attacks | Helpers | Trick |
|---|---|---|---|---|
| I. The Crypts | The Bell Ringer | wide swing, fan of orbs, ring of sound (two rings, one after the other, in a rage) | skeletons | dodge through the ring |
| II. The Nests | The Ghoul Mother | wide swing, charge, falling bile | ghouls, which charge like she does | a rock stops the charge and stuns her, but it breaks |
| III. Under the Bell | The Sleeper | spiral of orbs, crystals bursting out of the floor under the hero, and the Gaze: the eye in the middle of the arena opens and its beam sweeps the room, two beams in a rage | random ones, but only humans, living or dead | hide from the beam behind a statue, outrun it close to the eye or dodge through it |
| IV. The Foundry | The Bellfounder | wide swing; a leap with the hammer that sends a wave through the floor in a cone, up to the wall, and throws drops of metal around: step aside or dodge through its front; ladles that pour two strips of metal across the hall; a mould that closes around the hero. In a rage the wave splits into three narrow ones, two leaps or two moulds follow each other, unless the hero still sits in the first one, and a third ladle comes down | slag apprentices and failed castings | his shell lets only 70% of the damage through. Stand by a trough of water when he leaps: he lands in it, kneels, and for a few seconds the cracked shell takes half as much damage again. The trough fills up after a while |

The mould closes after a second, so there is time to walk out. Whoever is inside breaks it with five strokes of any weapon, and has two and a half seconds for them.

After a boss that is not the last one you choose one of three cards: a **boon** (a much stronger version of a regular upgrade, such as two extra hearts or +40% damage), a strong **artifact**, or a **weapon transformation**, which changes how the weapon or the dodge works and has its price.

## Rooms

There are 120 ready-made rooms: 30 in six themes for every floor, and 30 more for each of the lower three. Three rooms out of four on a lower floor are its own, and its things also turn up in the others. None repeats within a run, and the game mirrors them and draws small differences. Every door can always be reached without a bomb.

| Theme | What is inside |
|---|---|
| Hall | pillars and stone circles, barrels, jars |
| Storage | stacks of crates, shelves, powder kegs |
| Library | aisles of shelves, candles |
| Crypt | sarcophagi, statues, bones |
| Chapel | altars, statues, braziers, paths of spikes |
| Ruins | broken pillars, rubble, spikes |
| Nest (floor 2) | hives, giant glowing mushrooms, cocoons and eggs that break from one hit |
| Grove (floor 2) | a forest of giant mushrooms, stumps, sleeping stone faces, spore pods |
| Burrow (floor 2) | tunnels between rocks, roots, wormholes in the floor, webs |
| Overgrown halls (floor 2) | what is left of the crypt: tombs, shelves, altars and statues under moss and mushrooms |
| Flood (floor 3) | pieces of broken bells, glowing crystals, reeds, chains |
| Cavern (floor 3) | crystals in rows and rings, cracks in the rock, a hole without a bottom |
| Sunken chapel (floor 3) | sunken angels, altars, pillars, stone hands reaching out of the water |
| Hold (floor 3) | the cargo and the ribs of a ship that nobody remembers, powder kegs, gangways over the deep |
| Foundry (floor 4) | channels with molten metal between iron rails, smelting furnaces, broken moulds, coal and bars on the floor |
| Smithy (floor 4) | workbenches, tool racks, water butts, great gears, hooks on the walls, tongs and hammers that nobody has picked up |
| Mould yard (floor 4) | clay moulds in rows, jars, bones that somebody has mixed with the clay |
| Belfry (floor 4) | cracked bells of all sizes, chains, candles |
| Boiler room (floor 4) | heaps of coal, gears, grates in the floor that blow steam |

Every floor also has things and animals of its own, so one look is enough to know where you are:

| Floor | Statues and ruins | By the walls and on the floor | Small life |
|---|---|---|---|
| I. The Crypts | an angel, a mourner, a dead king, a veiled lady; rocks with ivy, cobwebs and skulls | tombstones, funeral urns, a grave fence, burnt-down candles | rats, moths around the torches, sleeping bats |
| II. The Nests | statues wrapped in webs, split by roots, with mushrooms or eggs on them, and an idol nobody admits to; rocks with moss, roots, slime and mushrooms | a stone face half in the ground, spore pods, stumps, ferns | beetles, moths, a bat, flies over the eggs, fireflies |
| III. Under the Bell | a bell ringer, a knight with covered ears, statues grown through with crystals; rocks with barnacles, algae and chains | a sunken angel, a stone hand reaching out of the water, kelp, corals, shells, small bells | fish in the flooded parts, hermit crabs with a bell for a shell, rats, bubbles |
| IV. The Foundry | the Bellfounder in stone, a maid with a bell, a figure with a bell for a head; rocks with slag and rust | furnace doors, heaps and barrows of coal, ingots, tool racks, workbenches, gears | salamanders, rats, moths |

The animals are only a look. They cannot be hit, never hurt and never block the way. Whatever lives on the floor runs away from the hero and from every fight, so it cannot be taken for an enemy, and comes back when the room has been quiet for a while. Fish only dart aside, and crabs hide in their bells.

| Light | How it changes the fight |
|---|---|
| Lit | all torches burn |
| Dark | torches are out and the hero sees less far |
| Foggy | every other torch burns, and thick fog hides even what is close |

- **Breakable:** barrels, crates, jars, urns, cocoons and eggs break from one hit. One in ten holds something from the common pool (see "Loot"). Stumps break too, but there is never anything inside.
- **Powder keg:** hisses after a hit, then explodes. It hurts everyone, the hero included, and sets off its neighbours.
- **Rocks:** only a powder keg or a bomb breaks them. Rocks with teal crystals always hold something.
- **Stashes:** in some rooms you can see loot sealed behind rocks. It cannot be reached without a blast, and it is always worth more than the bomb it costs.
- **Bomb (R):** goes off under your feet after a moment and hurts everyone, the hero included. A run starts with one.
- **Pits:** nobody falls in, they only block the way for the hero and for enemies. Shots, the chakram and orbs fly over them, and Shadow Step jumps across.
- **Spikes:** spring up a moment after being stepped on. Run across them or lure enemies onto them.
- **Channels (floor 4):** the cracks in their bed glow for a second, first below the lion head, with waves of light that show the way, and then molten metal runs through them for almost three. It takes half a heart from the hero and throws them out, and burns enemies as well, except for those made of metal. The dark crust on top is safe, and so are Iron Boots.
- **Vents (floor 4):** the light under the grate grows, then steam pushes everybody away. It does not burn, but it does not look where it pushes.
- **Wooden chest:** opens after the fight without a key. It holds two things from the common pool. One fight room in seven has one.
- **Iron chest:** one per floor, needs a key. A quarter of them hide an artifact, the others four things from the common pool, one of them always from its better part: an armor or something rarer. The artifact jumps out onto the chest and waits there. After a fight a bomb opens it too, but only two things survive, and an artifact burns before the hero's eyes. Powder kegs only scratch it.
- **Armory:** one per floor, on the first floor always right next to the start. Nobody guards it, all torches burn and there is no fog. Items lie on pedestals and the hero takes one; the others vanish.
- **Grimoire:** the room with spells looks like a library: tall bookcases, desks, piles of books that fall apart when hit, a carpet and many candles. It is the only bright room with a fight. The spells appear on lecterns after it.
- **Shop:** one per floor, as peaceful as the armory. Two artifacts for 18 to 22 coins, or 10 to 12 for one of the small ones, and three of five small things lie on cushions: a bomb for 3, a heart for 4, an armor or a key for 5, a power crystal that charges all spells for 6. The keeper does not sell what would be of no use. He is several rats in one coat; a bomb set off in the shop scares them away together with the goods, and only four coins stay behind.
- **The Blood Arena:** a room that is not on every floor. The chance is 20% on the first one, grows by 20 points with every floor without an arena, and goes back to 20% once one has appeared, visited or not. The fight starts only when the hero strikes the bell in the middle; before that they can look around, see the prize behind bars, leave and come back. There are five waves with 2, 3, 4, 5 and 6 enemies of the floor, weaker ones first and the most dangerous at the end. Everybody counts as one, also those who usually come in packs. After each wave there are 3 seconds to breathe and a 25% chance of something from the common pool. The prize is one artifact from the pool of the armory. The bones, weapons and old blood lie differently in every arena, but the space between the door and the bell stays clear. All numbers are in `src/data/arena.ts`.
- **The melting vat:** always one, and only in the Foundry. The hero throws in one artifact and chooses one of two new ones out of the best that armories and bosses have. It works once. Things from the Witch and the Cleric do not melt.
- **The room of penance:** possible from the second floor on, with a chance of 15% that grows by 15 points with every floor without it. The Iron Maiden in the middle takes half a heart for each of the first two times, then a whole one, and armor does not protect from her. She gives coins, keys, bombs or nothing at all, never a heart. The longer it goes on, the likelier an artifact: 5% at first, 25% at most. Every time makes it 5 points likelier that she falls apart, and then she leaves one of the best artifacts. She does not take the last half of a heart, unless the hero has armor: then they go on without a single heart, for as long as the armor lasts. The first drop of blood in the room makes the Cleric 20 points likelier after the next boss. Whatever opens cracked walls also blows the Maiden up. Nothing is left of her then, but if she has not tasted any blood yet, the Witch becomes 20 points likelier; after the first drop a blast changes nothing.
- **Locked doors:** on the first floor every special room is open, so everybody learns what they are. Below it the armory, the shop and the Grimoire are locked and cost a key each. The arena, the vat, the room of penance and the boss gate never need one. Keys are a matter of luck and there are fewer of them than locks, so the hero has to choose.
- **Special rooms:** the armory, the shop, the Grimoire, the arena, the vat, the room of penance and the hidden room are always dead ends with a single entrance, so they are never on the way to somewhere else. All but the hidden room can be told by their gate, which is the same on both sides of the passage: books and carved wood for the Grimoire, a shield on riveted steel for the armory, a coin over an awning for the shop, a skull in a helmet for the arena, metal running over the arch for the vat, thorns and chains for penance. The iron chest takes a dead end too whenever one is left.

### Hidden rooms

Every floor has one, next to an ordinary fight room. The only sign of it is a cracked wall from which dust falls now and then. Every room next to the hidden one has such a wall, special ones too, and only the hall of the boss is too solid. One hole is enough to get in, and each of the other walls needs a blast of its own, from either side: whoever is inside sees the cracks as well and can blow their way into the next room, even a locked one, without a key. At least one of the cracks is in an ordinary fight room, at the top or on a side, where it is easy to see; at the bottom of a room it runs over the floor along the edge. A bomb or a powder keg close to the crack blows a hole in it, and so does everything else that explodes: Fireball, Shadow Step and Double, the Small Cannon, Blast Tips and an enemy blown up by the Corpse Urn. Spells need a fight for that too, so they never give the hidden room away. If that happens during a fight, rubble fills the hole until the fight is over. Nothing on the way to the boss ever depends on finding it.

They are the only rooms that nobody has kept in order: slabs are missing or sunken, the walls have holes, sand trickles from the vault through a thin mist, and old furniture, bones and cobwebs lie by the walls. None of it blocks the way or hurts, and small animals of the floor live there as well.

There are eighteen, and none repeats within a run:

| Room | What waits there |
|---|---|
| Treasury | coins, a key, a bomb and a chest |
| Remains of a predecessor | an artifact and a note with their last words |
| Altar | an artifact for a heart of health; it refuses the last heart |
| Shrine | heals and charges spells to the full, once |
| Plundered room | empty chests, somebody was faster |
| Chests | one to five of them |
| Store of jars | coins in some, a skitter in one |
| Crystal grotto | five great crystals, each holds something |
| Sapper's store | bombs, surrounded by powder kegs |
| Map room | the Map on a table, or the Bloody Note when the hero already has one |
| Three chests | one of them is a mimic; it opens an eye when it feels safe, and holds twice as much |
| Lair | an artifact among sleeping ghouls. Taking it, or touching any of them, wakes them all |
| Bone gambler | double or nothing for 5, 10 and 20 coins; the hero wins 55% of the throws |
| Mirror | the hero's shadow with the same kind of weapon; it dodges, and leaves an artifact |
| Forgotten forge | one strike: a weapon transformation or a plain weapon upgrade |
| Lonely book | a spell |
| Prisoner | freed with a key, fights with a chain at the hero's side until the end of the floor. Enemies ignore him |
| Generator | three wishes a day. It makes coins, supplies, now and then an artifact, and sometimes a skeleton, always very sure of itself |

### The Witch and the Cleric

After a boss that is neither the first nor the last one, a gate may grow out of the wall of the arena, once the hero has chosen the power of the boss. Behind it is one of two rooms, never both. Both are peaceful, laid out facing the player like the shop, and lead nowhere else.

- **Whether anybody comes:** a chance of 50%, or 75% when the boss took no health. It is shown among the statistics on the screen
- **Who comes:** the Witch or the Cleric, 50% each. Blood given at an altar adds 25 points to the Witch, a shrine or a freed prisoner 25 to the Cleric. Penance adds 20 to the Cleric, and blowing up the Iron Maiden before any blood 20 to the Witch. It all adds up, but neither of them ever has less than 10%
- **Either one or the other:** the first thing the hero takes decides for the rest of the run. From then on every gate belongs to the same guest, and only the chance of a gate is left to luck. Walking in and looking around binds nobody, and a warning stands under the first thing
- **Both at once:** with Both Sides of the Medal one roll decides about two gates, with the usual chance, and neither the deeds of the hero nor an old friendship matter. The hero walks into one, and the other one closes for good. Bars show it in the hall and a lock on the map. Nobody offers the Medal once no gate can grow any more, and the hall of every boss that may have guests has at least two free sides
- **The Witch** has three of her twenty things on stands and sells as many as the hero can bear. Some cost one or two hearts for ever, some a curse that luck has picked. The price hangs on the stand. She never takes the last heart
- **The Cleric** gives away one of three things out of his twenty and asks for nothing. Then his candle goes out

They talk, and so does the keeper of the shop: a greeting at the door, another one when the hero comes back or can hardly stand, a remark every 7 to 13 seconds, and a word about the thing that changed hands. Some of it is useful, some of it is rude. No line returns before all the others have been said.

| Curse | What it does until the end of the run |
|---|---|
| Moth in the Eyes | sight 25% shorter, thicker fog |
| Legs of Lead | the dodge takes 50% longer to come back |
| Hole in the Purse | every hit taken loses 3 coins |
| Cold Blood | hearts heal 50% less |
| Restless Dead | one in 8 slain enemies gets up again, with half of its health |
| The Last Word | dying enemies spit an orb at the hero |
| Rust | hits take twice as much armor |
| Short Context Window | the map remembers only this room and the ones next to it |
| Bad Reputation | everything in the shop costs 50% more |
| Scattered Thoughts | every hit taken costs one of the spells a charge |
| Thick Skins | enemies have 15% more health |
| Bad Luck | luck down by 50% |
| Uninvited Guest | one more enemy in every fight |
| Last One Standing | the last enemy in a room is 40% faster |

### Loot

There are 13 to 14 things on a floor, and nothing is certain. First a roll decides whether anything drops at all: 40% after a fight, 10% from a broken barrel, crate or jar. About 1 drop in 17 after a fight comes with a second one. Then everything is drawn from one common pool, in which the more valuable is the rarer:

| Loot | Chance of each | Effect |
|---|---|---|
| Half a heart | 19.4% | hearts heal and stay on the floor at full health |
| Heart, helmet, silver coin | 12.9% | a helmet is half a piece of armor, which covers hearts and takes damage first, and there can never be more of it than hearts, of which nobody has more than ten; a silver coin is worth 1 |
| Key, bomb, gold coin | 8.1% | a key opens the iron chest or a locked door, a bomb breaks rocks and hurts enemies, a gold coin is worth 5 |
| Armor | 4.8% | a whole piece |
| Two hearts, pile of coins | 3.2% | a pile is worth 10 |
| Two keys, two bombs | 2.0% | |
| Armor with a helmet, gold bar | 1.2% | a piece and a half; a bar is worth 20 |

A wooden chest draws twice, an iron chest and a mimic four times, a crystal once. A stash behind rocks, and one of the four draws of an iron chest, use only the better part of the pool: what is worth more than a key or a bomb. A room with a spell counts as having dropped something already. A boss leaves two draws. Souls come only from enemies.

**Luck** starts at 100% and works after fights. Stroke of Luck adds 20% (twice at most), Plunderer 35%, the Lodestone 15%, the Rabbit's Foot 20%, and the Wanderer is born with 15% more, so 225% is the most there is. A fight of four waves adds 35% for its own loot, and the curse Bad Luck takes 50% away until the end of the run. All of it adds up. Luck makes loot a little likelier, up to 50%, and then only better, so a lucky hero does not wade through trinkets, and twice as much luck makes loot worth about twice as much. Below 100% things get rarer, but not worse. Chests, barrels, crystals, bosses, the arena and the shop do not depend on luck.

This is what a fight leaves. A valuable thing is one from the better part of the pool, from an armor up:

| Luck | Nothing | An ordinary thing | A valuable thing |
|---|---|---|---|
| 50% | 80% | 16% | 4% |
| 100% | 60% | 33% | 7% |
| 120% | 55% | 33% | 12% |
| 140% | 50% | 31% | 19% |
| 190% | 50% | 19% | 31% |
| 225% | 50% | 10% | 40% |

Under the hood (`LUCK` in `src/data/loot.ts`) 60% of all luck above 100% is the chance to draw from the better part alone. Whoever misses it draws from the whole pool, where 18% of things are valuable anyway.

## Map

![The map of the Foundry on a sheet of old paper](images/map.jpg)

A small map sits in the top right corner, and holding Tab rolls out a big one with a legend of the signs that are on it. Every special room has a colour and a frame of its own: an awning over the shop, a chain around the arena, thorns around the room of penance, shelves of books in the Grimoire. A room that has not been visited yet stays dark.

The map shows visited rooms and the ones behind their doors: the entrance, the boss, the armory, the shop, the arena, the vat, the room of penance and the Grimoire, with a padlock on those that are still locked. The hidden room appears once its wall is open, the Map adds outlines and the Bloody Note one special room. Visited rooms also show closed chests and things left on the floor.

## Death and the chronicle

When the last heart is gone, the world slows down, the picture comes closer and the torches go out one after another, the furthest first. In the end only the eyes of the killer are left. It takes less than four seconds, and Enter or Escape skips it.

Meanwhile the hero falls, each in their own way, and the artifacts they wore scatter on the floor:

| Hero | Last moments |
|---|---|
| Wanderer | drives the sword into the ground, kneels and rests his forehead on the hilt |
| Executioner | drops the axe and falls on it like a felled tree |
| Shade | turns to smoke; an empty cloak and two daggers stay |
| Warden | leans on the spear and dies standing |
| Hunter | shoots one last arrow up, and it comes back down next to him |
| Sapper | drops a bomb, bends down to look, and only the smoking boots are left |
| Dancer | one more pirouette, a bow, and the chakram rolls on without him |
| Medium | the staff breaks and the ghost leaves the body |
| Scribe | falls apart into pages around a closed book |
| Stargazer | the orbs go out one by one, and the robe turns to stardust |

Then a book opens. The left page shows the hero and the killer, and an old chronicler sums the run up in a few sentences; somebody else has added a remark on the margin in red. A quill writes the page before the eyes of the player, and a wax seal closes it. The right page holds:

- the weapon with its transformations, the spells and the artifacts
- time, rooms, kills and coins. A broken record is golden
- the three that took the most hearts, traps and the hero's own bombs included
- the way down with its four bosses, and a skull where it ended

A won run gets a golden page. The browser keeps the last 20 runs, and A and D turn the pages. The records are the deepest place reached, the most kills and the shortest won run.

**The saved run:** there is one, kept in the browser. It is written down at the door of every room and, as long as nobody fights, once a second and when the player leaves or closes the tab. In a quiet room it goes on exactly where it stopped, with the hero back at the door they came in by; a fight, a boss or the waves of the arena begin again from that door, without the wounds and without the loot. Coming back never changes what a chest, a shop or a set of cards holds. Death and victory erase the saved run at once, before the last moments of the hero, and so does the start of a new one, which the main menu asks about first. A run that was given up this way gets no page in the chronicle.

**Seeds:** every run has a seed of six signs, such as `K7Q-2XF`, shown in the pause and on its page of the chronicle. The same seed builds the same floors and rooms with the same enemies, chests, goods and cards, in whatever order the player goes through them. What the hero already owns is never offered again, so different choices lead to slightly different finds, and the course of a fight is always left to chance. A seed can be typed in next to the campfire (S), and S on a page of the chronicle plays that run once more. Holding R for four seconds leaves a run at any moment and begins a new one with the same hero and a random seed; a run left that way is not written down. Runs with a chosen seed break no records. A new version of the game may build a different dungeon from an old seed.

## Controls

| | Move | Aim | Attack |
|---|---|---|---|
| Mouse (default) | WASD or arrows | cursor | left button |
| Arrow keys | WASD | arrows, eight directions | the same arrows |
| Gamepad | left stick or cross | right stick | right trigger |

The player chooses between the mouse and the arrows, and every key of either set can be changed (`src/core/bindings.ts`); two actions that want the same key change places. A gamepad is never chosen: whatever was touched last leads, and all names of keys on the screen follow it.

Without a mouse nobody can point exactly, so the hero helps (`src/game/aiming.ts`):

- The aim bends towards the closest enemy near the pointed direction: up to 23 degrees with the arrows, which is enough to reach every enemy with one of the eight directions, and only 9 with the stick, which points anywhere by itself.
- Only an enemy the player can tell is there counts: standing in the light, with eyes glowing in the dark or freshly hit, and with no wall in between. The aim must not find those who hide.
- When nothing is pointed, the hero aims where they walk, at whoever is roughly in front. So a spell or an attack with a gamepad works without the right stick.
- Weapons that need a place and not only a direction, the Rune Book and the Star Orbs, get the place of that enemy, or a spot 90 pixels ahead.
- A diagonal stays for a moment after one of its two keys goes up, because nobody lets go of two keys at once, and a bow is loosed exactly then.

## Heroes and weapons

Before a run the player picks one of ten heroes, who rest around a campfire at the gate. Each owns a single weapon for the whole run, so every run feels different. Upgrades follow the weapon: melee, ranged and magic heroes each get their own set.

| Hero | Weapon | How it works | Good against | Bad against | From the start |
|---|---|---|---|---|---|
| Wanderer | Sword | three quick cuts, the third one stuns | a bit of everything | excels at nothing | 15% more luck and a key |
| Executioner | Axe | a slow, very wide swing; every hit stuns | groups, knights | fast enemies: a missed swing leaves you open | one more heart, slower run, no critical hits |
| Shade | Daggers | fast and short; double damage while an enemy winds up or is stunned; the third cut slips past a shield | single enemies, bosses | groups | faster run and dodges, 15% critical hits, one heart fewer |
| Warden | Spear | a long thrust that pierces everyone in line | lines of enemies | enemies at your sides | two pieces of armor |
| Hunter | Bow | the longer the draw, the stronger the arrow; a full draw pierces, and letting go right at the flash makes the next draw twice as fast | anything far away, for as long as the rhythm lasts | shields; enemies up close: drawing slows you down | sees further, 10% critical hits |
| Sapper | Crossbow | one huge bolt at once, then a long reload; pierces everyone, breaks shields and throws enemies far back | big enemies, enemies in a line | groups from several sides, every miss | three bombs |
| Dancer | Chakram | flies out and comes back, cutting both ways; no next throw until it returns | groups, enemies between you and the blade | a single distant enemy, tight rooms | much more frequent dodges, one heart fewer |
| Medium | Staff | bolts turn towards the target, every fourth one stuns; spells are 40% stronger | moving targets | distant enemies, long fights without spells | Call of the Dead, one heart fewer |
| Scribe | Rune Book | runes laid where the hero aims explode when stepped on, four at once | charging ghouls, narrow passages | enemies that shoot from afar | Winter Breath, one heart fewer |
| Stargazer | Star Orbs | three orbs circle around the hero, hurt by touch and stop shots; an attack sends one away | being surrounded, cultists | distant enemies | Soul Shield |

Slashes, thrusts, the chakram and circling orbs destroy enemy projectiles.

**Balance:** with the same bot in the same dungeons, melee weapons clear the first floor in 120 to 135 s, ranged and magic ones need 140 to 180 s but lose fewer hearts. The Star Orbs are the exception: they hurt whoever comes close, so with a bot that never steps back they lose the most of all. Heroes with safer weapons have fewer hearts to make up for it. The bow depends on the player most: whoever keeps the rhythm is as fast as with a sword, and without it a floor takes about 30% longer. Check with `npm run test:balance weapons`.

## Spells

Every floor has one room that offers one of two spells. Two fit at once, under Q and E: the first floor fills one slot, the second floor the other, and from the third floor on the hero may replace one of them or keep both. With the Third Hand a third one fits, under C or the right mouse button. Heroes who start with a spell get to that choice a floor earlier.

Spells do not recharge with time. A cast uses all charges, and every cleared room gives one back to each of them. A stronger spell needs more rooms. A new spell comes fully charged, and it cannot be cast outside a fight, so charges are never wasted. A free cast (Focus, Wellspring) never happens twice in a row with the same spell, and the chances do not simply add up: all upgrades together give 52%.

| Spell | Rooms | Effect |
|---|---|---|
| Shadow Step | 1 | a long jump through the shadows, the one left behind explodes. With the mouse it ends at the cursor, without it the hero jumps where they walk |
| Call of the Dead | 1 | spirits seek enemies on their own, even through walls |
| Fireball | 2 | a great blast that sets everyone around on fire |
| Soul Shield | 2 | stops every hit for a few seconds and throws enemies back |
| Swap | 1 | the hero and the enemy they look at change places; the enemy is hurt and stunned |
| Wall of Fire | 2 | a wall of flames across the way burns whoever crosses it and stops the shots of enemies |
| Great Bell | 2 | everybody in the room is stunned for 3 seconds, bosses for half of that, and all enemy shots are gone |
| Stone Eye | 2 | a pillar next to the hero shoots at the nearest enemy in sight for 10 seconds |
| Double | 2 | enemies go for a copy of the hero for 5 seconds, then the copy explodes |
| Soul Chain | 2 | binds the three nearest enemies: each feels half of what the others take. Links that hold nobody make every hit 20% stronger, so it also works on a lone boss |
| Hallucination | 2 | the most dangerous enemy lives as a harmless rat for 8 seconds and takes double damage. A boss only gets dizzy |
| Winter Breath | 3 | frost holds all enemies, the next wave included, and bosses half as long; the frozen take double damage |
| Storm Wrath | 3 | for a few seconds the storm strikes enemies across the room on its own |
| Ctrl+Z | 3 | takes the hero back to the place and the health of 4 seconds ago, and never to a worse one |

## Level-ups

Killed enemies release souls, which give experience. The second level takes 20 souls and every next one 12 more than the one before (`xpToNext` in `src/data/upgrades.ts`). After a level-up, once the room is clear, the player picks one of three upgrades: more hearts, a stronger, faster or further reaching weapon, faster running, a shorter dodge cooldown, longer sight, more luck, more critical hits, stronger spells, a chance to cast for free or more experience from everything (10%, then another 15% and 20%). The game only offers what the hero can use.

For the heroes of magic, spells and the weapon are one craft: whatever strengthens spells also goes into the weapon (`powerWeapon` and `archmageWeapon` in `src/data/upgrades.ts`). Might gives them 25% stronger spells and a 5% stronger weapon, Archmage 70% and 28%. Might used to give 10%, and three steps of it on top of Strong Will made magic the strongest school by far. The spell bonus of the staff itself does not count. Measured on the second floor with a bot, in seconds of fighting saved: Archmage 85, 80 and 61 with the staff, the Rune Book and the Star Orbs, Wrath of the Fallen 80, 68 and 59.

**Critical hits** deal 150% of the damage, and there is no way to make them harder, only more frequent. Everything that goes through a blow or a spell of the hero can be critical; fire, poison and helpers cannot. The chance is a statistic of its own: 5% for most heroes, 10% for the Hunter, 15% for the Shade and none for the Executioner, whose every blow is big enough. Weak Spots adds 10% and has three steps. A chance of 10% means 5% more damage on average, less than any upgrade of damage, but it works on everything at once, spells included, and some artifacts live on it.

## Artifacts

There are 111, and each appears at most once per run: whatever has been offered once never comes back, taken or not, seen or not. The same goes for spells, transformations and boons. The armory, the shop, the Grimoire and the hidden room get their things when the floor is made, everything else when it is opened (`src/world/deck.ts`). Upgrades of a level-up have several steps, so they do return.

The hero shows the five newest things they carry, and only the newest one on the head. The Guardian Skull and the Glass Blade always show, because they tell the player something. Names and descriptions appear when the hero comes close to a thing.

Seventy one of them lie in the dungeon. They come from four places, and each place has its own pool (`POOLS` in `src/data/artifacts.ts`):

- **A, armory:** one out of two, on every floor
- **C, iron chest:** a quarter of the chests hide one, the more modest kind
- **B, boss:** one card with a strong artifact among the boons
- **S, shop:** everything from the armory and the iron chests is for sale, and these five are found nowhere else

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
| Corpse Urn | A, C | an enemy that dies poisoned, burning or bleeding explodes, which also opens cracked walls |
| Vengeance Stone | A | more damage for a while after taking a hit |
| Raven Feather | A | the first attack after a dodge deals double damage |
| Last Breath | C | faster attacks with one heart or less |
| Whetstone | A, C | 20% more weapon damage |
| Titan Gauntlet | A | hits throw enemies much further, every 4th one stuns; a bolt of the crossbow drags everyone along instead, and a wall on the way hurts and stuns |
| Cracked Hourglass | A, B | after a dodge enemies and their shots slow down for 1.2 s |
| Mirror Shield | A, B | every 5 s throws one shot back at the enemies |
| Old Chainmail | A | a piece of armor now and half a piece after every second fight |
| Lodestone | C | useful things fly to the hero, and luck is 15% higher |
| Sapper's Belt | A, C | 3 bombs; bombs hurt enemies 50% more and never the hero, and open iron chests without losing anything |
| Warden's Keyring | A | iron chests and locked doors need no key, and the chests hide artifacts twice as often |
| Terms of Service | A | 45% more weapon damage, one heart fewer |
| Glass Blade | A, B | 100% more weapon damage, but every hit taken chips off 20 points of it for good, also a hit from the hero's own bomb; with the fifth the blade is gone |
| Broken Crown | B | every kill adds 3% damage, up to 60%; one hit taken resets it |
| Spare Soul | B | brings the hero back once, with half of the hearts |
| Grave Candle | A | burns enemies standing close |
| Helpful Imp | A, B | a companion that shoots at enemies and sometimes misses on purpose |
| Iron Boots | C | spikes, webs, puddles and molten metal do nothing |
| Bone Dice | C | one more thing to choose from in armories, Grimoires and after bosses |
| Executioner's Hood | A, B | enemies below 15% health die at once, whatever has hurt them; bosses excluded |
| Frozen Shard | A | every 8th hit freezes, and the frozen take double damage |
| Ring of Echoes | A | every fight charges spells twice |
| Blood Chalice | A, C | one more heart; at full health a whole heart turns into half an armor and two hearts into a whole one, half hearts cannot be picked up |
| Map | C | the map shows the outlines of every floor, but not what the rooms are; the hidden one stays hidden |
| Bloody Note | C | on every floor the map shows one special room that has not been seen yet, sometimes the hidden one |
| Third Hand | A | holds a third spell. It comes empty |

The second shelf holds things that follow the hero, lie on the floor or remember what has happened. Those are in `src/game/Trinkets.ts`:

| Artifact | From | Effect |
|---|---|---|
| Heart Bottle | A, C | keeps one heart found at full health, and the hero drinks it at the last one |
| Slingshot | A | bombs fly where the hero aims, over rocks and pits, and explode half a second after they land |
| Loyalty Card | S | every shop has a third artifact, and the first purchase on a floor costs half |
| Rabbit's Foot | A, C | 20% more luck, and every 10% of luck above 100% adds 1% of critical hits |
| Monocle | A | 10% more critical hits, and each of them makes the dodge ready at once |
| Spiked Bracelet | A, C | critical hits make enemies bleed for 4 s: 6 damage a second, 12 while they walk |
| Spurs | A | after 1.5 s of running without a break the next hit deals 60% more damage and throws enemies far away |
| Pot Lid | C | takes a blow from behind once every 6 s |
| Piggy Bank | S | one coin for every 3 on every new floor, 12 at most |
| Crucible | C | hearts and armor there is no room for turn into coins, 3 at most from one thing |
| Rune Glove | A, C | after a spell the weapon deals 50% more damage for 4 s; offered only to a hero who has a spell |
| Crystal Ball | S | shows where the next wave will step out, and everybody comes out dazed for 1.5 s |
| Jar of Fireflies | A | one slain enemy in three, on average, leaves a firefly that stops one shot; three at most |
| Pickaxe | C | the attacks of the hero break rocks |
| Banana Peel | C | a dodge in a fight leaves a peel, once every 4 s; whoever steps on it is stunned for 1.5 s, bosses for a moment |
| Regenerate Button | C | once on every floor it turns an artifact or a spell into another one |
| Ball and Chain | C | the ball deals 12 damage to everybody it rolls over, and the hero runs 8% slower |
| Alembic | A, C | 20% more damage for every effect on an enemy: fire, poison, blood, ice, stun |
| Chef's Hat | A | hearts heal 50% more, rounded up to half a heart |
| Half a Treasure Map | C | one room on every floor has an X. What lies there is always worth more than a key, and one time in five it is an artifact |
| Premium Subscription | S | every fight costs a coin, and the hero deals 30% more damage in it |
| Tame Mimic | C | runs after the hero and bites for 9, and for 3 more on every next floor; whoever it finishes off leaves a coin |
| Pawn Ticket | S | the keeper of the shop buys artifacts back for 8 coins each, one of the four newest at a time |
| CAPTCHA | A | every third enemy of the first wave has to prove that they are human, which takes 3 s |
| Training Data | A, C | every hit taken adds 10% damage against that kind of enemy, 50% at most |
| Hamster in a Wheel | C | every 14 s of running in a fight charge the spells a little; offered only to a hero who has a spell |
| Throwing Hat | A | every 5 s it leaves the head, deals 22 damage to the nearest enemy and comes back |
| Both Sides of the Medal | A, W, Cl | after a boss the gates of the Witch and of the Cleric open together or not at all; walking through one closes the other |

The last eight are small ones. They never lie in the armory, where the choice is between two, and the shop sells them for 10 to 12 coins:

| Artifact | From | Effect |
|---|---|---|
| Fingerless Gloves | C | 15% faster attacks |
| Somebody's Signet | C | 10% more damage and 5% more critical hits |
| Second Breakfast | C | two more hearts |
| Woollen Socks | C | 10% faster running, and the dodge comes back 10% sooner |
| Reading Glasses | C | 20% stronger spells; for the heroes of magic also a 5% stronger weapon |
| Carrot | C | 20% longer sight and 10% longer reach |
| Cold Coffee | C | 30% faster running outside of fights |
| Brown Trousers | C | 25% faster running for 3 s after a hit |

The Witch and the Cleric have twenty things each that cannot be found anywhere else (pools `witch` and `cleric`, prices and numbers in `src/data/bargains.ts`). Their stands hold three at a time. Both of them may also have Both Sides of the Medal, for which the Witch wants a heart.

| From the Witch | Price | Effect |
|---|---|---|
| Frog Prince | a heart | hops behind the hero and swallows the weakest enemy nearby every 8 s, bosses excluded |
| Voodoo Doll | a heart | 30% of the damage dealt goes to all other enemies of the same kind |
| Drink Me | a curse | the hero is 25% smaller and harder to hit |
| Necromancer's Needle | a heart | every 6th slain enemy gets up and fights for the hero until the end of the fight |
| Blood Ink | a curse | a spell without charges can still be cast, for half a heart |
| Witching Hour | a heart | double damage for the first 6 s of every fight |
| Venomous Blood | a curse | whoever hits the hero loses half of the health they have left, a boss 60 |
| Sixth Finger | a heart | every spell can hold a second use |
| Blood Moon | a curse | 12% more damage for every missing heart |
| Philosopher's Stone | a curse | 1% more damage for every coin carried, 40% at most |
| Bottled Abyss | a heart | every 12th hit opens a whirl that pulls enemies in |
| Broom | a curse | the hero flies over pits, and nobody on foot can follow |
| Giant's Bone | a heart | bosses take 40% more damage |
| Kiss of the Witch | a heart | every 12th hit charms an enemy, who fights for the hero for 6 s |
| Straw Man | a curse | when the hero is hit, a straw man takes their place, and enemies attack it for 4 s or until it falls apart after 3 blows |
| Coffin Nail | a heart | 12% of hits deal triple damage |
| Second Signature | two hearts | two cards instead of one at every new level |
| Poisoned Apple | a curse | three more hearts and full health; after every third fight it takes one of them back, but never more than there was room for |
| Witchfire | a heart | every 5th hit sets on fire, and fire and poison never go out |
| Borrowed Time | two hearts | a hit hurts only after 4 s, and not at all if an enemy dies before that |

| From the Cleric | Effect |
|---|---|
| Holy Water | enemies start every fight with 15% less health |
| Rosary | a fight without a scratch heals half a heart |
| Halo | 30% more damage at full health |
| Small Wings | two dodges in a row |
| Grave Light | every slain enemy leaves a light, and enemies near it are 20% slower |
| Pilgrim's Bread | full health now and at the start of every next floor |
| Candle of the Last One | no fog in any room, and 25% longer sight |
| Indulgence | transformations of the weapon have no drawbacks any more; offered only to a hero who has one |
| Serenity | shots of enemies fly 25% slower |
| Moment of Silence | after standing still for 1.5 s the next hit does no harm |
| Altar Bell | rings every 15 s of a fight and stuns everybody |
| Alms | everything in the shop costs half |
| Book of Penance | half of the health lost in a fight comes back after it |
| Exorcism | bosses call for help, and nobody comes |
| The First Word | the first hit on every enemy deals double damage |
| Quiet Prayer | the first spell in every fight heals half a heart |
| Veil | nobody sees the hero for the first 3 s of a fight |
| Second Chance | cards can be drawn anew, once per choice |
| Pilgrim's Staff | every fight won adds 2% damage |
| Cloak of Care | after a hit nothing hurts for 1.5 s longer |

Every hero gets something more out of one artifact, and its description says so (`ownArtifacts` in `src/i18n/`):

| Hero | Artifact | On top of what it does for others |
|---|---|---|
| Wanderer | Raven Feather | the attack after a dodge is at once the last cut of the series |
| Executioner | Executioner's Hood | finishes off enemies below 25% health, and after that the axe is ready much sooner |
| Shade | Thorn Cloak | whoever has been dodged through is open for 1.5 s, and the daggers deal double damage to them |
| Warden | Iron Boots | standing still, the hero cannot be pushed or pulled, and the spear reaches 20% further |
| Hunter | Triple String | let go right at the flash, all three arrows have full strength |
| Sapper | Titan Gauntlet | a bolt drags everyone along, and a wall on the way hurts and stuns |
| Dancer | Cracked Hourglass | while time is slow, the chakram flies twice as fast |
| Medium | Ring of Echoes | a ghost repeats the first spell of every fight at half the strength. What cannot be done twice lasts longer, and Ctrl+Z is left for the next spell |
| Scribe | Map | shows what the special rooms are; the hidden one stays hidden |
| Stargazer | Helpful Imp | circles with the orbs and stops shots like one of them |

Combinations are the strongest, for example Bile Vial with Corpse Urn, or Thorn Cloak with Raven Feather.

## Weapon transformations

One of the three cards after a boss is a transformation; the others are an artifact and a boon. Each one has an advantage and a drawback, and can be refused by picking another card. A transformation stays until the end of the run. A second one does not replace it: both work, with both drawbacks. The forgotten forge, one of the hidden rooms, can add a third. Only those that suit the weapon are offered, never the same one twice. About one offer in seven is the transformation that belongs to this weapon alone; whoever leaves it will not see it again in this run.

| Transformation | For | Advantage | Drawback |
|---|---|---|---|
| Whirl | melee | the last hit of a combo cuts all around, 50% harder | attacks 10% slower |
| Giant's Edge | melee | swings and thrusts 50% longer and wider, 20% harder | attacks 10% slower |
| Shockwave | melee | the last hit of a combo sends a wave across the room, for 60% of its damage | the hit itself deals 30% less |
| Blood Steel | melee | 80% more damage | every hit taken hurts twice as much |
| Soul Hunters | bow, crossbow | shots turn towards enemies on their own | shooting 10% slower |
| Ricochet | bow, crossbow, staff | shots bounce twice off walls and enemies | 30% less damage |
| Blast Tips | bow, crossbow, staff | every shot explodes, hurts everyone around as hard as the target and opens cracked walls | a close blast hurts the hero too, and shots do not pierce |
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

The ten that belong to one weapon each:

| Transformation | For | Advantage | Drawback |
|---|---|---|---|
| Riposte | sword | a shot that is cut flies back at whoever fired it for 30 damage; a cut wards off blows from the front for the first 0.22 s | none |
| Thrown Axe | axe | held for 0.3 s and let go, the axe flies up to 190 px, deals double damage and stays there; taken back, it swings at once | until then only a kick: 8 damage, but it throws far |
| Pistol | daggers | after every third cut a ball for 8 damage that poisons | none |
| Pole Vault | spear | the dodge is a leap, also over pits, that ends with a blow at everyone around for 19 damage | dodge cooldown 40% longer |
| Quiver | bow | a dodge calls all arrows back, and on the way they deal half of their damage | only 5 arrows |
| Small Cannon | crossbow | fires bombs, 45 damage to everyone around, and reloads 25% faster | the blast hurts the hero too; it opens cracked walls, but not iron chests |
| Yin and Yang | chakram | a second disc; one caught during a dodge hits 50% harder in its next flight | each deals 70% of the damage |
| Ray | staff | a ray instead of bolts: 20 damage per second to everyone on its way | turns slowly, slows the hero down, does not stun |
| Three Inks | tome | runes take turns: fire burns, ice freezes for 0.7 s, pull drags everyone to the middle | a boss is only slowed by the ice and cannot be dragged |
| Constellation | orbs | five stars that hang where they were sent for 6 s; the light between them burns everyone inside for 10 damage per second on top of the fire | each deals 30% less |

Bombs from the Small Cannon are bombs: the Sapper's Belt makes them stronger and harmless to the hero. An arrow of the Quiver comes back on its own after a fight, and so does everything else that has left the hand when the hero enters another room.

The numbers of hits for Vampirism and Hungry Magic are those of the sword. Weapons that hit more often need more of them, slow ones fewer (`LEECH` and `FEAST` in `transformations.ts`), and two discs or five stars need 60% more; the card shows the number for the weapon in hand. For the axe every hit is the last one of its combo. Iron Boots protect from the fire of Fire Trail.

The numbers were tuned with `npm run test:balance -- cards`, with the boon Wrath of the Fallen as the yardstick. The bot has perfect aim, hardly uses reach and never gathers a crowd, so Soul Hunters, Whirl, Shockwave and the three dodges are worth more to a human than it shows.

Every combination with a picture is in [weapon-combinations.md](weapon-combinations.md).

## What comes next

1. **The fifth floor.** The next place on the way down, again with enemies, rooms and a boss of its own.
2. **A deeper dungeon.** About ten floors with alternative paths between them, and a hard mode for those who have seen them all.
3. **More heroes.** A few new ways to fight next to the ten at the campfire.
4. **The camp.** Saved progress, permanent upgrades, more of the story, and a book that collects every weapon you have transformed.
