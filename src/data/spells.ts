/**
 * Spells. Names and descriptions are in i18n, drawings use the same key.
 *
 * Spells do not recharge over time: a cast uses up all charges and every cleared room gives one back.
 * `rooms` says how many rooms must be cleared before the next cast. The more, the stronger the spell should be:
 * per room, all of them should bring a similar gain (measured by tests/browser/balance.mjs).
 */
export const SPELLS = {
  blink: { rooms: 1, distance: 110, damage: 36, radius: 48, invulnerable: 1 },
  spirits: { rooms: 1, damage: 11, count: 4, speed: 150, homing: 7 },
  fireball: { rooms: 2, damage: 55, radius: 78, speed: 240, knockback: 240 },
  ward: { rooms: 2, time: 6, damage: 14, radius: 50, knockback: 320 },
  /** Frost holds the whole room, so it also freezes enemies that appear later. brittle: 1 means double damage to the frozen, boss is the share of the time for which a boss stays frozen. */
  frost: { rooms: 3, damage: 10, freeze: 8, brittle: 1, boss: 0.5 },
  /** Every `every` seconds lightning strikes a random enemy in the room. */
  storm: { rooms: 3, damage: 24, time: 7, every: 0.55 },
  /** Stands across the way the hero looks, `ahead` pixels in front. Every `every` seconds it burns whoever is within half of its width. */
  firewall: { rooms: 2, damage: 10, time: 6, every: 0.4, length: 118, width: 9, ahead: 38 },
  /** stun: how long everybody is dazed, boss: how long a boss is. */
  bell: { rooms: 2, damage: 16, stun: 3, boss: 1.5, knockback: 60 },
  stoneEye: { rooms: 2, damage: 15, time: 10, every: 0.7, range: 210, speed: 260 },
  /** share: how much of a hit the others on the chain feel, loose: what every link that holds nobody adds to it. */
  soulChain: { rooms: 3, time: 8, count: 3, share: 0.5, loose: 0.2 },
  /** back: how many seconds the hero goes back. */
  undo: { rooms: 3, back: 4, invulnerable: 0.8 },
  /** weak: how much harder a rat is hit, dizzy: how long a boss, who is nobody's rat, sees stars. */
  hallucination: { rooms: 3, time: 8, weak: 1.5, dizzy: 2.5 },
  swap: { rooms: 1, damage: 20, stun: 1.8, boss: 0.8, range: 260, invulnerable: 0.6 },
  double: { rooms: 2, damage: 60, time: 5, radius: 66, knockback: 200 },
};
export type SpellId = keyof typeof SPELLS;
export const SPELL_IDS = Object.keys(SPELLS) as SpellId[];
export const SPELL_SLOTS = 2;
/** With the Third Hand. */
export const MOST_SPELLS = 3;
export const SPELL_CHOICES = 2;
