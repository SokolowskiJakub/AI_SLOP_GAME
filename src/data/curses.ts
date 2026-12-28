import type { Player } from '../game/Player';

/** Curses: what some goods of the Witch cost. They stay until the end of the run. Names and descriptions are in i18n, the seals are called curse-<id>. */
export const CURSE_IDS = [
  'moth', 'lead', 'purse', 'cold', 'restless', 'lastword', 'rust', 'context', 'fame', 'scatter', 'thick', 'badluck', 'guest', 'laststand',
] as const;
export type CurseId = (typeof CURSE_IDS)[number];
/** The drawing of its seal. */
export const sealOf = (id: CurseId): string => `curse-${id}`;

/** Numbers behind the curses. The descriptions in i18n use the same values. */
export const CURSE = {
  mothVision: 0.75, mothFog: 1.7,
  leadWait: 1.5,
  purseCoins: 3,
  coldHeal: 0.5,
  /** One in this many of the slain stands up again, with this share of its health, after so many seconds. */
  restlessEvery: 8, restlessHp: 0.5, restlessTime: 1.3,
  /** The orb gathers over the body before it flies. */
  wordTime: 0.55, wordSpeed: 105, wordDamage: 1,
  rustArmor: 2,
  famePrice: 1.5,
  thickHp: 1.15,
  badluck: 0.25,
  lastPace: 1.4,
};

/** What happens at the moment of the bargain; everything else works through Player.cursed. */
export const ON_CURSE: Partial<Record<CurseId, (p: Player) => void>> = {
  moth: (p) => { p.mods.vision *= CURSE.mothVision; },
  lead: (p) => { p.mods.dodgeWait *= CURSE.leadWait; },
  badluck: (p) => { p.mods.dropChance -= CURSE.badluck; },
};
