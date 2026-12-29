import type { SpellId } from './spells';
import type { WeaponId } from './weapons';

/**
 * Heroes. Each one owns a single weapon for the whole run and shares its key.
 * Names and descriptions are in i18n, drawings are in assets/gfx/characters/hero-<weapon>.png.
 * Values left out are the same for everybody (see PLAYER in balance.ts).
 */
export interface Hero {
  /** Health and armor in half hearts. */
  hp: number;
  armor?: number;
  /** How hard the hero is to play, from 1 to 8, only shown on the selection screen. */
  skill: number;
  /** Multipliers; 1 is normal. */
  moveSpeed?: number;
  dodgeWait?: number;
  vision?: number;
  /** More and better loot after fights (see LUCK in loot.ts). */
  luck?: number;
  /** Chance of a critical hit, if not the usual one (see CRIT in balance.ts). */
  crit?: number;
  keys?: number;
  bombs?: number;
  /** A spell known from the start. */
  spell?: SpellId;
}

export const HEROES: Record<WeaponId, Hero> = {
  sword: { hp: 10, skill: 2, luck: 1.15, keys: 1 },
  axe: { hp: 12, skill: 4, moveSpeed: 0.94, crit: 0 },
  daggers: { hp: 8, skill: 7, moveSpeed: 1.1, dodgeWait: 0.75, crit: 0.15 },
  spear: { hp: 10, skill: 3, armor: 4 },
  bow: { hp: 10, skill: 5, vision: 1.3, crit: 0.1 },
  crossbow: { hp: 10, skill: 5, bombs: 3 },
  chakram: { hp: 8, skill: 6, dodgeWait: 0.6 },
  staff: { hp: 8, skill: 3, spell: 'spirits' },
  tome: { hp: 8, skill: 6, spell: 'frost' },
  orbs: { hp: 10, skill: 4, spell: 'ward' },
};
