# The numbers

How much health everybody has, how it grows on the way down, and what experience is worth. This page is made from the data of the game: a test compares the two, and `npm test -- -u` writes it anew.

## Bosses

| Floor | Boss | Health | Calls helpers at | Goes into a rage below | Souls |
|---|---|---:|---:|---:|---:|
| I | The Bell Ringer | 580 | 406 and 203 | 290 | 14 |
| II | The Ghoul Mother | 1060 | 742 and 371 | 530 | 18 |
| III | The Sleeper | 1450 | 1015 and 507 | 725 | 24 |
| IV | The Bellfounder | 2300 | 1610 and 805 | 1150 | the run is won |

The health of a boss is always the same. The shell of the Bellfounder lets only 70% of the damage through, and 150% while it is cracked.

## How the health of enemies grows

Every room between an enemy and the entrance of the floor adds **5%** of its basic health, and every floor adds another **30%**. A room next to the entrance is the first one, and none is further than the sixth.

| Floor | Room 1 | Room 2 | Room 3 | Room 4 | Room 5 | Room 6 |
|---|---:|---:|---:|---:|---:|---:|
| I. The Crypts | 100% | 105% | 110% | 115% | 120% | 125% |
| II. The Nests | 130% | 135% | 140% | 145% | 150% | 155% |
| III. Under the Bell | 160% | 165% | 170% | 175% | 180% | 185% |
| IV. The Foundry | 190% | 195% | 200% | 205% | 210% | 215% |

## Health and souls of every enemy

From the first room to the sixth, on every floor where the enemy lives. Souls are experience, and their number does not depend on the floor.

| Enemy | Souls | Basic health | Floor I | Floor II | Floor III | Floor IV |
|---|---:|---:|---:|---:|---:|---:|
| Cultist | 2 | 20 | 20 to 25 | 26 to 31 | 32 to 37 |  |
| Flying Book | 2 | 26 | 26 to 33 | 34 to 40 | 42 to 48 | 49 to 56 |
| Skeleton | 2 | 34 | 34 to 43 | 44 to 53 |  |  |
| Lamplighter | 3 | 38 | 38 to 48 |  |  |  |
| Ghoul | 3 | 46 | 46 to 58 | 60 to 71 | 74 to 85 | 87 to 99 |
| Librarian | 4 | 56 | 56 to 70 | 73 to 87 | 90 to 104 | 106 to 120 |
| Stone Mourner | 3 | 60 | 60 to 75 |  |  |  |
| Skitter | 1 | 13 |  | 17 to 20 |  |  |
| Tomb Moth | 2 | 16 |  | 21 to 25 |  |  |
| Weaver | 3 | 42 |  | 55 to 65 |  |  |
| Bloated Spitter | 3 | 52 |  | 68 to 81 | 83 to 96 |  |
| Host | 3 | 54 |  | 70 to 84 |  |  |
| Bone Roller | 4 | 58 |  | 75 to 90 |  |  |
| Jellyfish | 2 | 32 |  |  | 51 to 59 |  |
| Bell Acolyte | 3 | 34 |  |  | 54 to 63 |  |
| Prism | 3 | 36 |  |  | 58 to 67 |  |
| Drowner | 4 | 48 |  |  | 77 to 89 |  |
| Hollow Knight | 4 | 58 |  |  | 93 to 107 | 110 to 125 |
| Anchorman | 5 | 78 |  |  | 125 to 144 |  |
| Slag Apprentice | 1 | 16 |  |  |  | 30 to 34 |
| Armless Casting | 2 | 30 |  |  |  | 57 to 65 |
| Headless Casting | 2 | 40 |  |  |  | 76 to 86 |
| Falling Bell | 3 | 48 |  |  |  | 91 to 103 |
| Smith | 3 | 56 |  |  |  | 106 to 120 |
| Crucible | 3 | 60 |  |  |  | 114 to 129 |
| Bellows-man | 4 | 62 |  |  |  | 118 to 133 |
| Glowing Casting | 4 | 72 |  |  |  | 137 to 155 |
| Grinder | 4 | 74 |  |  |  | 141 to 159 |

A chest may turn out to be a mimic: 105 basic health and 9 souls. The Blood Arena and the helpers of bosses follow the same rules.

## Experience and levels

The second level takes 20 souls, and every next one 12 more than the one before. A floor usually gives about three levels, and every level is a choice of one upgrade out of three.

| Level | Souls for this level | Souls in all |
|---:|---:|---:|
| 2 | 20 | 20 |
| 3 | 32 | 52 |
| 4 | 44 | 96 |
| 5 | 56 | 152 |
| 6 | 68 | 220 |
| 7 | 80 | 300 |
| 8 | 92 | 392 |
| 9 | 104 | 496 |
| 10 | 116 | 612 |
| 11 | 128 | 740 |
| 12 | 140 | 880 |
| 13 | 152 | 1032 |
| 14 | 164 | 1196 |
| 15 | 176 | 1372 |
| 16 | 188 | 1560 |

The upgrade Deep Learning makes every soul worth more: by 10%, then 25% and in the end by 45%.
