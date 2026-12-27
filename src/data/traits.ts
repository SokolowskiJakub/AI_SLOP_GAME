import { HEROES } from './heroes';
import { WEAPON_IDS, WEAPONS, type Weapon, type WeaponId } from './weapons';

/** What the bars on the hero selection screen compare. */
export const TRAITS = ['damage', 'pace', 'reach', 'skill'] as const;
export type Trait = (typeof TRAITS)[number];
/** Length of a full bar. */
export const TRAIT_MAX = 8;

/** Arrows and bolts cross the whole room. */
const ROOM = 320;
const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length;

/** Damage of one attack, time between two attacks and their range. */
function measure(w: Weapon): [damage: number, wait: number, reach: number] {
  switch (w.kind) {
    case 'melee': return [mean(w.combo.map((s) => s.damage)), mean(w.combo.map((s) => s.cooldown)) + w.delay, w.range];
    // Halfway between a quick shot and a full draw
    case 'bow': return [mean([w.minDamage, w.maxDamage]), w.chargeTime / 2 + w.cooldown, ROOM];
    case 'crossbow': return [w.damage, w.cooldown, ROOM];
    case 'chakram': return [w.damage * 2, w.time * 2 + w.cooldown, w.range];
    case 'staff': return [(w.damage * (w.every - 1 + w.surge)) / w.every, w.cooldown, w.speed * w.life];
    case 'tome': return [w.damage, w.cooldown, w.range];
    case 'orbs': return [w.damage, (Math.PI * 2) / (w.spin * w.count), w.range];
  }
}

/** The weakest hero gets 2, the best one a full bar. Steps are proportional, so twice as much always adds the same length. */
function score(value: number, all: number[]): number {
  const low = Math.min(...all), high = Math.max(...all);
  return Math.round(2 + ((TRAIT_MAX - 2) * Math.log(value / low)) / Math.log(high / low));
}

/** Bars of a hero, from 1 to TRAIT_MAX. All but the skill come from the weapon, so they follow its balance. */
export function traitsOf(id: WeaponId): Record<Trait, number> {
  const all = WEAPON_IDS.map((w) => measure(WEAPONS[w])), [damage, wait, reach] = measure(WEAPONS[id]);
  return {
    damage: score(damage, all.map((m) => m[0])),
    pace: score(1 / wait, all.map((m) => 1 / m[1])),
    reach: score(reach, all.map((m) => m[2])),
    skill: HEROES[id].skill,
  };
}
