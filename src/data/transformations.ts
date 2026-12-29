import type { Player } from '../game/Player';
import type { WeaponId } from './weapons';

/**
 * Weapon transformations: one of the cards after a boss, or the work of a forgotten forge. Each one changes how the weapon or the dodge works and has its price.
 * The last ten belong to one weapon each and turn up less often (OWN_FORMS).
 * They stay until the end of the run, and all of them work together. Names and descriptions are in i18n, drawings use the same key.
 */
export const FORM_IDS = [
  'whirl', 'giantEdge', 'shockwave', 'bloodSteel', 'soulHunters', 'ricochet',
  'blastTips', 'fan', 'vampirism', 'afterimage', 'glassScythe', 'chainLightning',
  'cuttingDodge', 'voidStep', 'fireTrail', 'hungryMagic', 'rampage',
  'riposte', 'thrownAxe', 'pistol', 'vault', 'quiver', 'cannon', 'yinYang', 'ray', 'inks', 'constellation',
] as const;
export type FormId = (typeof FORM_IDS)[number];
/** The most of them in one run: after two bosses and in the forgotten forge. */
export const MOST_FORMS = 3;

/** The transformation that only this weapon can go through. */
export const OWN_FORMS: Record<WeaponId, FormId> = {
  sword: 'riposte', axe: 'thrownAxe', daggers: 'pistol', spear: 'vault', bow: 'quiver', crossbow: 'cannon', chakram: 'yinYang', staff: 'ray', tome: 'inks', orbs: 'constellation',
};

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
  scytheDamage: 2, scytheHp: 6,
  chainDamage: 0.4, chainRange: 80, chainTargets: 2,
  cutWait: 1.4,
  voidShare: 0.65, voidSafe: 0.25, voidWait: 0.7,
  trailTime: 2.6, trailRadius: 9, trailHurt: 1, trailArm: 0.5,
  hungryDamage: 0.9,
  rampageStart: 0.8, rampageStep: 0.15, rampageKills: 8,

  /** How often the transformation offered is the one that belongs to the weapon. */
  ownChance: 0.15,
  /** Damage of a shot sent back, how fast it flies and turns, and for how long after its beginning a cut wards off a blow. */
  riposteDamage: 30, riposteSpeed: 270, riposteTurn: 6, riposteWindow: 0.22,
  /** Compared with a swing. The axe has to be raised for a moment before it can fly. */
  axeDamage: 2, axeRaise: 0.3, axeSpeed: 330, axeRange: 190,
  kickDamage: 8, kickPace: 0.55, kickReach: 20, kickThrow: 420,
  pistolDamage: 8, pistolSpeed: 430,
  vaultDamage: 19, vaultRadius: 30, vaultThrow: 170, vaultWait: 1.4, vaultHeight: 20,
  /** Arrows, and the share of their damage on the way back. */
  quiverSize: 5, recallDamage: 0.5, recallSpeed: 430,
  /** Balls of a fan or of the Triple String make smaller explosions, those with Blast Tips bigger ones. The pace is that of reloading. */
  cannonPace: 1.25, cannonSpeed: 270, cannonLife: 1.1, cannonSmall: 0.7, cannonTips: 1.4,
  /** Share of the damage of each of the two discs, the bonus for a catch during a dodge, and the pause between the two throws. */
  discDamage: 0.7, discBoost: 1.5, discPause: 0.25,
  /** Damage per second, seconds between two burns (only every second one counts as a hit for whatever counts hits), length, turning in radians per second and the pace of the hero. */
  rayDamage: 20, rayTick: 0.375, rayRange: 150, rayWidth: 4, rayTurn: 1.8, raySlow: 0.75,
  /** Ice holds this long, a boss is only slower for a while. Pull drags everyone from this far before the rune goes off. */
  inkFreeze: 0.7, inkSlow: 0.6, inkSlowTime: 2, inkReach: 58, inkPull: 170, inkPullTime: 0.4,
  /** Stars instead of orbs, their damage and speed; how much the light between them hurts every half second on top of the fire, how thick its lines are, how long a star hangs and how far it may stay behind. */
  stars: 5, starDamage: 0.7, starPace: 1.17, starLight: 7, starLine: 4, starStay: 6, starFar: 260,
};

/** Many weaker hits: healing and charging need as many more of them. */
const crowded = (forms: ReadonlySet<FormId>): number => (forms.has('yinYang') || forms.has('constellation') ? 1.6 : 1);
/** Hits that heal with Vampirism. */
export const leechOf = (w: WeaponId, forms: ReadonlySet<FormId>): number => Math.round(LEECH[w] * crowded(forms));
/** Hits that charge the spells with Hungry Magic. */
export const feastOf = (w: WeaponId, forms: ReadonlySet<FormId>): number => Math.round(FEAST[w] * crowded(forms));

/** Weapons that hit more often need more hits. */
const LEECH: Record<WeaponId, number> = { sword: 20, axe: 16, daggers: 30, spear: 18, bow: 18, crossbow: 10, chakram: 26, staff: 20, tome: 16, orbs: 42 };
const FEAST: Record<WeaponId, number> = { sword: 16, axe: 11, daggers: 24, spear: 14, bow: 14, crossbow: 8, chakram: 21, staff: 16, tome: 12, orbs: 34 };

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
  glassScythe: { apply: (p) => { p.form.damage *= FORM.scytheDamage; p.capHearts(FORM.scytheHp); } },
  chainLightning: {},
  cuttingDodge: { apply: (p) => { p.burden.dodgeWait *= FORM.cutWait; } },
  voidStep: { apply: (p) => { p.mods.dodgeWait *= FORM.voidWait; } },
  fireTrail: {},
  hungryMagic: { apply: (p) => { p.burden.damage *= FORM.hungryDamage; } },
  rampage: {},
  riposte: { weapons: ['sword'] },
  thrownAxe: { weapons: ['axe'] },
  pistol: { weapons: ['daggers'] },
  vault: { weapons: ['spear'], apply: (p) => { p.burden.dodgeWait *= FORM.vaultWait; } },
  quiver: { weapons: ['bow'] },
  cannon: { weapons: ['crossbow'], apply: (p) => { p.mods.attackSpeed *= FORM.cannonPace; } },
  yinYang: { weapons: ['chakram'], apply: (p) => { p.form.damage *= FORM.discDamage; } },
  ray: { weapons: ['staff'] },
  inks: { weapons: ['tome'] },
  constellation: { weapons: ['orbs'], apply: (p) => { p.burden.damage *= FORM.starDamage; } },
};

/** Whether this transformation suits the hero and is still to be had. */
export function canTurn(id: FormId, p: Player): boolean {
  const { weapons } = FORMS[id];
  if (p.turned(id) || (weapons && !weapons.includes(p.weapon))) return false;
  if (id === 'hungryMagic') return p.spells.some((s) => s !== null);
  if (id === 'glassScythe') return p.maxHp > FORM.scytheHp;
  return true;
}
