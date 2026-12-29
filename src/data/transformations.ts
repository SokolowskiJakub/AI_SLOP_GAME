import type { Player } from '../game/Player';
import type { WeaponId } from './weapons';

/**
 * Weapon transformations: one of the cards after a boss, or the work of a forgotten forge. Each one changes how the weapon or the dodge works and has its price.
 * They stay until the end of the run, and all of them work together. Names and descriptions are in i18n, drawings use the same key.
 */
export const FORM_IDS = [
  'whirl', 'giantEdge', 'shockwave', 'bloodSteel', 'soulHunters', 'ricochet',
  'blastTips', 'fan', 'vampirism', 'afterimage', 'glassScythe', 'chainLightning',
  'cuttingDodge', 'voidStep', 'fireTrail', 'hungryMagic', 'rampage',
] as const;
export type FormId = (typeof FORM_IDS)[number];
/** The most of them in one run: after two bosses and in the forgotten forge. */
export const MOST_FORMS = 3;

/** Numbers behind the effects. The descriptions in i18n use the same values. */
export const FORM = {
  whirlPace: 0.9, whirlDamage: 1.5,
  giantReach: 0.5, giantDamage: 1.2, giantPace: 0.9,
  /** Damage of the hit that sends the wave, and of the wave itself, compared with a normal hit. */
  waveHit: 0.7, waveDamage: 0.6, waveSpeed: 235, waveLife: 1.5, waveRadius: 11,
  /** Every hit on the hero counts this many times. */
  bloodDamage: 1.8, bloodHurt: 2,
  huntersPace: 0.9, huntersTurn: 7,
  bounces: 2, bounceDamage: 0.7, bounceRange: 130, bounceLife: 0.35,
  /** Share of the shot's damage for everyone around. */
  tipDamage: 1, tipRadius: 28, tipHurt: 1,
  fanShots: 5, fanDamage: 0.4, fanAngle: 0.17, fanRange: 95,
  /** Bolts of the staff turn towards enemies only a little, or all five would hit the same one. */
  fanTurn: 0.35,
  leechHeal: 1,
  echoDamage: 0.5, echoDelay: 0.28, echoPace: 0.9,
  /** What the glass adds to the damage, and what every hit on the hero breaks off for good. */
  glassDamage: 1, glassCrack: 0.2,
  chainDamage: 0.4, chainRange: 80, chainTargets: 2,
  cutWait: 1.4,
  voidShare: 0.65, voidSafe: 0.25, voidWait: 0.7,
  trailTime: 2.6, trailRadius: 9, trailHurt: 1, trailArm: 0.5,
  hungryDamage: 0.9,
  rampageStart: 0.8, rampageStep: 0.15, rampageKills: 8,
};

/** Hits that heal with Vampirism. Weapons that hit more often need more of them. */
export const LEECH: Record<WeaponId, number> = { sword: 20, axe: 16, daggers: 30, spear: 18, bow: 18, crossbow: 10, chakram: 26, staff: 20, tome: 16, orbs: 42 };
/** Hits that charge the spells with Hungry Magic. */
export const FEAST: Record<WeaponId, number> = { sword: 16, axe: 11, daggers: 24, spear: 14, bow: 14, crossbow: 8, chakram: 21, staff: 16, tome: 12, orbs: 34 };

export interface Form {
  /** Weapons it suits; without it, all of them. */
  weapons?: readonly WeaponId[];
  /** What happens at the moment of taking; everything else works through Player.turned. */
  apply?(p: Player): void;
}

const MELEE = ['sword', 'axe', 'daggers', 'spear'] as const, ARROWS = ['bow', 'crossbow'] as const, SHOTS = [...ARROWS, 'staff'] as const;

export const FORMS: Record<FormId, Form> = {
  whirl: { weapons: MELEE, apply: (p) => { p.burden.pace *= FORM.whirlPace; } },
  giantEdge: { weapons: MELEE, apply: (p) => { p.burden.pace *= FORM.giantPace; p.form.damage *= FORM.giantDamage; p.mods.reach += FORM.giantReach; } },
  shockwave: { weapons: MELEE },
  bloodSteel: { weapons: MELEE, apply: (p) => { p.form.damage *= FORM.bloodDamage; } },
  // Bolts of the staff already find their targets
  soulHunters: { weapons: ARROWS, apply: (p) => { p.burden.pace *= FORM.huntersPace; } },
  ricochet: { weapons: SHOTS, apply: (p) => { p.burden.damage *= FORM.bounceDamage; } },
  blastTips: { weapons: SHOTS },
  fan: { weapons: SHOTS },
  vampirism: {},
  // Orbs hurt by circling, so there would be hardly anything to repeat
  afterimage: { weapons: [...MELEE, ...SHOTS, 'chakram', 'tome'], apply: (p) => { p.burden.pace *= FORM.echoPace; } },
  glassScythe: {},
  chainLightning: {},
  cuttingDodge: { apply: (p) => { p.burden.dodgeWait *= FORM.cutWait; } },
  voidStep: { apply: (p) => { p.mods.dodgeWait *= FORM.voidWait; } },
  fireTrail: {},
  hungryMagic: { apply: (p) => { p.burden.damage *= FORM.hungryDamage; } },
  rampage: {},
};

/** Whether this transformation suits the hero and is still to be had. */
export function canTurn(id: FormId, p: Player): boolean {
  const { weapons } = FORMS[id];
  if (p.turned(id) || (weapons && !weapons.includes(p.weapon))) return false;
  // Broken glass does not grow back
  if (id === 'glassScythe') return !p.cracks;
  if (id === 'hungryMagic') return p.spells.some((s) => s !== null);
  return true;
}
