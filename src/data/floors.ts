import type { EnemyKind } from './balance';
import type { BossId } from './bosses';

/** Floor and wall colours of a dungeon floor. */
export interface FloorLook {
  slabs: string[];
  light: string;
  dark: string;
  speck: string;
  crack: string;
  /** Moss, bile or blood in the cracks. */
  growth: [string, string];
  growthChance: number;
  mortar: string;
  bricks: string[];
  brickLight: string;
  rim: string;
  /** Colour of the emblem and banners in the boss arena: light, normal, dark. */
  accent: [string, string, string];
}

export interface FloorDef {
  boss: BossId;
  look: FloorLook;
  /** Number of artifact and spell rooms; an iron chest comes on top of that. */
  artifacts: number;
  spells: number;
  /** Enemies in the first rooms and further in; repeating a name raises its chance. */
  early: EnemyKind[];
  late: EnemyKind[];
  /** Extra enemy budget in every room. */
  budget: number;
  /** Helpers called by the boss. */
  helpers: EnemyKind[];
}

export const FLOORS: FloorDef[] = [
  {
    boss: 'ringer', artifacts: 1, spells: 2, budget: 0,
    early: ['skeleton', 'skeleton', 'cultist'], late: ['skeleton', 'skeleton', 'cultist', 'ghoul'], helpers: ['skeleton', 'skeleton'],
    look: {
      slabs: ['#4b4356', '#4f465a', '#463e51', '#524a5d'], light: '#574d63', dark: '#3a3145', speck: '#433b4e', crack: '#2a2333',
      growth: ['#3f5a3a', '#4d6b40'], growthChance: 0.06,
      mortar: '#2a2234', bricks: ['#5a5068', '#544a61', '#61566f', '#4e455b'], brickLight: '#70657e', rim: '#4b4158',
      accent: ['#e8a93c', '#a8702c', '#5f3c1e'],
    },
  },
  {
    boss: 'matron', artifacts: 1, spells: 1, budget: 4,
    early: ['skeleton', 'cultist', 'ghoul'], late: ['skeleton', 'cultist', 'ghoul', 'ghoul'], helpers: ['ghoul', 'skeleton'],
    look: {
      slabs: ['#45483c', '#4a4d40', '#404337', '#4e5144'], light: '#585b4b', dark: '#32352a', speck: '#3b3e32', crack: '#20231a',
      growth: ['#5d7a2c', '#83a03e'], growthChance: 0.16,
      mortar: '#23261c', bricks: ['#545746', '#4e5141', '#5d604d', '#474a3b'], brickLight: '#6d705b', rim: '#474a38',
      accent: ['#a6c062', '#5f8449', '#35513a'],
    },
  },
  {
    boss: 'sleeper', artifacts: 1, spells: 1, budget: 7,
    early: ['skeleton', 'cultist', 'ghoul'], late: ['skeleton', 'cultist', 'cultist', 'ghoul', 'ghoul'], helpers: ['cultist', 'cultist'],
    look: {
      slabs: ['#393d52', '#3d4158', '#35394c', '#42465e'], light: '#4c516b', dark: '#292d3d', speck: '#313547', crack: '#151824',
      growth: ['#641d2b', '#8a2a38'], growthChance: 0.12,
      mortar: '#1c2030', bricks: ['#464b65', '#40455d', '#4d526e', '#3a3f55'], brickLight: '#5d6483', rim: '#3e435a',
      accent: ['#c79bf0', '#7a49ad', '#43295f'],
    },
  },
];

/** Going down a floor heals this many half hearts. */
export const DESCEND_HEAL = 4;
/** How much more health regular enemies have on every next floor. */
export const HP_PER_FLOOR = 0.65;
