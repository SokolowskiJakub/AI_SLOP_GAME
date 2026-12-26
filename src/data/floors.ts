import type { EnemyKind } from './balance';
import type { BossId } from './bosses';
import type { Mood } from './props';

/** Colours of a dungeon floor; the floor and wall textures are in assets/gfx/dungeon. */
export interface FloorLook {
  /** Edge of the walls. */
  rim: string;
  /** Colour of the ring in the boss arena: light, normal, dark. */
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
  /** Light in the rooms; repeating a name raises its chance. The deeper, the darker. */
  moods: Mood[];
  /** Extra enemy budget in every room. */
  budget: number;
  /** Helpers called by the boss. */
  helpers: EnemyKind[];
}

export const FLOORS: FloorDef[] = [
  {
    boss: 'ringer', artifacts: 1, spells: 1, budget: 0, moods: ['lit', 'lit', 'dark', 'misty'],
    early: ['skeleton', 'skeleton', 'cultist'], late: ['skeleton', 'skeleton', 'cultist', 'ghoul'], helpers: ['skeleton', 'skeleton'],
    look: { rim: '#4b4158', accent: ['#e8a93c', '#a8702c', '#5f3c1e'] },
  },
  {
    boss: 'matron', artifacts: 1, spells: 1, budget: 4, moods: ['lit', 'dark', 'dark', 'misty', 'misty'],
    early: ['skeleton', 'cultist', 'ghoul'], late: ['skeleton', 'cultist', 'ghoul', 'ghoul', 'spitter', 'spitter'], helpers: ['ghoul', 'skeleton'],
    look: { rim: '#474a38', accent: ['#a6c062', '#5f8449', '#35513a'] },
  },
  {
    boss: 'sleeper', artifacts: 1, spells: 1, budget: 7, moods: ['lit', 'dark', 'dark', 'dark', 'misty'],
    early: ['skeleton', 'cultist', 'ghoul', 'knight'], late: ['skeleton', 'cultist', 'cultist', 'ghoul', 'spitter', 'knight', 'knight'], helpers: ['cultist', 'cultist'],
    look: { rim: '#3e435a', accent: ['#c79bf0', '#7a49ad', '#43295f'] },
  },
];

/** Going down a floor heals this many half hearts. */
export const DESCEND_HEAL = 4;
/** How much more health regular enemies have on every next floor. */
export const HP_PER_FLOOR = 0.65;
