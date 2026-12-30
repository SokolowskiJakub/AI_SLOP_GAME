import type { EnemyKind } from './balance';
import type { BossId } from './bosses';
import type { Mood, PropKind, ThemeId } from './props';

/** Small animals in the background; see game/Critters.ts. */
export type CritterKind = 'rat' | 'moth' | 'bat' | 'beetle' | 'fish' | 'crab' | 'frog' | 'spider' | 'salamander';

/** Colours of a dungeon floor; the floor and wall textures are in assets/gfx/dungeon. */
export interface FloorLook {
  /** Edge of the walls. */
  rim: string;
  /** Colour of the ring in the boss arena: light, normal, dark. */
  accent: [string, string, string];
  /** Colour of the fog. */
  fog: string;
}

export interface FloorDef {
  boss: BossId;
  look: FloorLook;
  /** Fewest and most rooms with a fight; the entrance, the armory and the boss come on top of that. */
  rooms: [number, number];
  /** Chance of a Grimoire, the room with spells. Certain on the first floor, so everybody has a spell to play with. */
  grimoire: number;
  /** Enemies in the first rooms and further in; repeating a name raises its chance. */
  early: EnemyKind[];
  late: EnemyKind[];
  /** Light in the rooms; repeating a name raises its chance. The deeper, the darker. */
  moods: Mood[];
  /** Extra enemy budget in every room. */
  budget: number;
  /** Theme of the rooms found only here; its things also turn up in other rooms of the floor. */
  own?: ThemeId;
  /** How ruined the floor is: the chance that something from ruins stands in place of a pillar. */
  decay: number;
  ruins: PropKind[];
  /** Small things lying around in every room, on top of what the room plan has, and how many of them. */
  litter: PropKind[];
  scattered: [number, number];
  /** Bigger things that stand by the walls; repeating a name raises its chance. */
  along: PropKind[];
  /** Fewest and most animals of every kind in a room. */
  animals: Partial<Record<CritterKind, [number, number]>>;
  /** Helpers called by the boss: random ones from the list, as many as the budget of the first and of the second call allows. */
  helpers: { from: EnemyKind[]; budgets: readonly [number, number] };
  /** The shaft that leads down to this floor. The first one is entered from above the ground, so it has none. */
  shaft?: ShaftLook;
}

export interface ShaftLook {
  /** The light that comes out of the floor below. */
  light: string;
  /** Drawings that hang from the torn edge of its bricks, and those that stand at the bottom; at least three of the latter. */
  fringe: string[];
  standing: string[];
}

export const FLOORS: FloorDef[] = [
  {
    boss: 'ringer', grimoire: 1, rooms: [5, 8], decay: 0, ruins: ['broken'], litter: ['stubs', 'stubs', 'bones'], scattered: [1, 3], along: ['statue', 'statue', 'broken', 'broken', 'tombstone', 'tombstone', 'tombstone', 'urns', 'urns', 'fence'], animals: { rat: [1, 3], moth: [1, 3], bat: [0, 2] }, budget: 0, moods: ['lit', 'lit', 'dark', 'misty'],
    early: ['skeleton', 'skeleton', 'cultist', 'mourner'], late: ['skeleton', 'skeleton', 'cultist', 'cultist', 'ghoul', 'ghoul', 'mourner', 'mourner', 'lamplighter', 'lamplighter'], helpers: { from: ['skeleton'], budgets: [4, 4] },
    look: { rim: '#4b4158', accent: ['#e8a93c', '#a8702c', '#5f3c1e'], fog: '#28324a' },
  },
  {
    boss: 'matron', grimoire: 0.6, rooms: [7, 10], own: 'nest', decay: 0.5, ruins: ['broken', 'roots'], litter: ['web', 'web', 'mushrooms', 'bones', 'fern', 'fern', 'fern'], scattered: [6, 10], along: ['statue', 'statue', 'broken', 'stoneface', 'stoneface', 'stump', 'stump', 'pod', 'pod', 'pod'], animals: { beetle: [2, 4], moth: [1, 3], bat: [0, 1] }, budget: 4, moods: ['lit', 'dark', 'dark', 'misty', 'misty'],
    early: ['skeleton', 'cultist', 'ghoul', 'skitter', 'weaver', 'tombmoth'], late: ['skeleton', 'cultist', 'ghoul', 'spitter', 'skitter', 'host', 'host', 'weaver', 'weaver', 'tombmoth', 'tombmoth', 'boneroller', 'boneroller'], helpers: { from: ['ghoul'], budgets: [3, 6] },
    look: { rim: '#474a38', accent: ['#a6c062', '#5f8449', '#35513a'], fog: '#2c3d28' },
    shaft: { light: '#a6d062', fringe: ['vines', 'vines', 'webs'], standing: ['mushrooms', 'eggs', 'pod', 'fern', 'stump', 'cocoon'] },
  },
  {
    boss: 'sleeper', grimoire: 0.6, rooms: [8, 13], own: 'flood', decay: 0.7, ruins: ['broken'], litter: ['weeds', 'weeds', 'kelp', 'kelp', 'debris', 'debris', 'chains', 'shards', 'drowned', 'shells', 'corals', 'handbell'], scattered: [6, 10], along: ['statue', 'statue', 'broken', 'broken', 'sunkangel', 'sunkangel', 'stonehand', 'stonehand', 'rubble'], animals: { fish: [2, 5], crab: [1, 2], rat: [0, 2] }, budget: 8, moods: ['lit', 'dark', 'dark', 'dark', 'misty'],
    early: ['cultist', 'ghoul', 'knight', 'drowner', 'toller', 'jellyfish'], late: ['cultist', 'ghoul', 'spitter', 'knight', 'knight', 'drowner', 'drowner', 'toller', 'toller', 'prism', 'prism', 'jellyfish', 'jellyfish', 'anchorman', 'anchorman'], helpers: { from: ['skeleton', 'cultist', 'knight', 'drowner', 'toller'], budgets: [5, 7] },
    look: { rim: '#3e435a', accent: ['#c79bf0', '#7a49ad', '#43295f'], fog: '#17384c' },
    shaft: { light: '#5ab4e8', fringe: ['algae'], standing: ['corals', 'kelp', 'weeds', 'shells', 'stonehand'] },
  },
  {
    boss: 'founder', grimoire: 0.6, rooms: [9, 14], own: 'foundry', decay: 0.45, ruins: ['broken'], litter: ['brokenmould', 'floorhook', 'chains', 'coals', 'coals', 'coldslag', 'coldslag', 'coldbronze', 'looseingots', 'looseingots', 'tongs', 'oldladle', 'floorhammer', 'mouldhalf', 'swarf', 'swarf', 'gloves', 'apron', 'bellshards', 'smallbell', 'floorgear', 'plank', 'bellsketch', 'spiltbucket', 'bonehand', 'bones'], scattered: [9, 14], along: ['statue', 'statue', 'broken', 'coalheap', 'coalheap', 'coalbarrow', 'coalbarrow', 'ingots', 'ingots', 'toolrack', 'toolrack', 'workbench', 'smelter', 'gear', 'gear', 'crackedbell', 'chainhook', 'chainhook'], animals: { salamander: [1, 3], rat: [0, 2], moth: [0, 2] }, budget: 12, moods: ['lit', 'lit', 'dark', 'dark', 'misty'],
    early: ['knight', 'ghoul', 'grinder', 'casting', 'bellowsman', 'apprentice', 'armless'], late: ['knight', 'ghoul', 'grinder', 'grinder', 'casting', 'casting', 'bellowsman', 'bellowsman', 'fallingbell', 'fallingbell', 'smith', 'smith', 'meltpot', 'meltpot', 'apprentice', 'armless', 'headless'], helpers: { from: ['apprentice', 'armless', 'headless'], budgets: [5, 8] },
    look: { rim: '#5a4a3c', accent: ['#ffb45a', '#b5652a', '#5f3218'], fog: '#3a2c22' },
    shaft: { light: '#ff9a3a', fringe: ['chainhook', 'chainhook'], standing: ['coals', 'ingots', 'coalheap', 'gear', 'crackedbell'] },
  },
];

/** Whoever looks after the Grimoire. They live in no other room. */
export const READERS: EnemyKind[] = ['flyingbook', 'flyingbook', 'flyingbook', 'librarian'];

/** How much more health regular enemies have on every next floor. */
export const HP_PER_FLOOR = 0.3;
