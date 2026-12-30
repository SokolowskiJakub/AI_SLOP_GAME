import type { Player } from '../game/Player';
import type { ArtifactId } from './artifacts';
import { FORMS, type FormId } from './transformations';
import { schoolOf, type School } from './weapons';

/** Upgrades offered on level-up. Names and descriptions are in i18n. */
export type UpgradeId = WeaponUpgradeId | 'vigor' | 'boots' | 'cape' | 'lantern' | 'clover' | 'focus' | 'power' | 'insight' | 'weakspots' | BoonId;
/** Damage, speed and reach; every school of weapons has its own set. */
type WeaponUpgradeId = 'blade' | 'swift' | 'length' | 'tip' | 'grip' | 'flight' | 'will' | 'chant' | 'circle';
/** The power of a defeated boss: clearly stronger than a level-up upgrade, each at most once per run. */
export type BoonId = 'bellHeart' | 'wrath' | 'frenzy' | 'gale' | 'archmage' | 'wellspring' | 'plunder' | 'bulwark';

export interface Upgrade {
  icon: string;
  /** How many times it can be taken in one run. */
  max: number;
  apply(p: Player): void;
  /** Only for heroes with this kind of weapon. */
  school?: School;
  /** Boss reward only. */
  boss?: boolean;
}

/** A card to choose: an upgrade, a boss boon, or an artifact or a weapon transformation won from a boss. */
export type Card = UpgradeId | ArtifactId | FormId;
export const isUpgrade = (id: Card): id is UpgradeId => id in UPGRADES;
export const isForm = (id: Card): id is FormId => id in FORMS;

/** Experience needed to get from the given level to the next one. */
export const xpToNext = (level: number): number => 20 + (level - 1) * 12;

export const UP = {
  vigorHp: 2,
  // Melee
  blade: 0.15, swift: 0.12, length: 0.15,
  // Ranged
  tip: 0.18, grip: 0.18, flight: 0.2,
  // Magic
  will: 0.18, chant: 0.15, circle: 0.15,
  boots: 0.08,
  cape: 0.18,
  lantern: 0.25,
  clover: 0.2,
  focus: 0.2,
  /** What strengthens spells also goes into a weapon of the school of magic, if only a little. */
  power: 0.25, powerWeapon: 0.05,
  weakspots: 0.1,
  /** Added by the first, the second and the third one. */
  insight: [0.1, 0.15, 0.2],
  // Boss boons
  bellHearts: 4,
  wrath: 0.4,
  frenzy: 0.3,
  galeRun: 0.15, galeDodge: 0.35,
  archmage: 0.7, archmageWeapon: 0.28,
  wellspring: 0.25,
  plunder: 0.35, plunderItems: 2,
  bulwark: 6, bulwarkFloor: 4,
};

/** Chances of a free spell do not add up: each one works only when the others failed. */
function luckier(p: Player, chance: number): void {
  p.mods.freeCast = 1 - (1 - p.mods.freeCast) * (1 - chance);
}

export const UPGRADES: Record<UpgradeId, Upgrade> = {
  vigor: { icon: 'heart', max: 3, apply: (p) => { p.addHearts(UP.vigorHp); p.heal(UP.vigorHp); } },
  blade: { icon: 'might', school: 'melee', max: 4, apply: (p) => { p.mods.damage += UP.blade; } },
  swift: { icon: 'haste', school: 'melee', max: 3, apply: (p) => { p.mods.attackSpeed += UP.swift; } },
  length: { icon: 'reach', school: 'melee', max: 2, apply: (p) => { p.mods.reach += UP.length; } },
  tip: { icon: 'might', school: 'ranged', max: 4, apply: (p) => { p.mods.damage += UP.tip; } },
  grip: { icon: 'haste', school: 'ranged', max: 3, apply: (p) => { p.mods.attackSpeed += UP.grip; } },
  flight: { icon: 'reach', school: 'ranged', max: 2, apply: (p) => { p.mods.reach += UP.flight; } },
  will: { icon: 'might', school: 'magic', max: 4, apply: (p) => { p.mods.damage += UP.will; } },
  chant: { icon: 'haste', school: 'magic', max: 3, apply: (p) => { p.mods.attackSpeed += UP.chant; } },
  circle: { icon: 'reach', school: 'magic', max: 2, apply: (p) => { p.mods.reach += UP.circle; } },
  boots: { icon: 'boot', max: 3, apply: (p) => { p.mods.moveSpeed += UP.boots; } },
  cape: { icon: 'cape', max: 3, apply: (p) => { p.mods.dodgeWait *= 1 - UP.cape; } },
  lantern: { icon: 'lantern', max: 3, apply: (p) => { p.mods.vision += UP.lantern; } },
  clover: { icon: 'clover', max: 2, apply: (p) => { p.mods.luck += UP.clover; } },
  focus: { icon: 'spirits', max: 2, apply: (p) => { luckier(p, UP.focus); } },
  power: { icon: 'fireball', max: 3, apply: (p) => { p.mods.spellPower += UP.power; } },
  weakspots: { icon: 'critical', max: 3, apply: (p) => { p.mods.crit += UP.weakspots; } },
  insight: { icon: 'insight', max: UP.insight.length, apply: (p) => { p.mods.xp += UP.insight[p.upgrades.get('insight')! - 1]; } },

  bellHeart: { icon: 'heart', max: 1, boss: true, apply: (p) => { p.addHearts(UP.bellHearts); p.heal(p.maxHp); } },
  wrath: { icon: 'might', max: 1, boss: true, apply: (p) => { p.mods.damage += UP.wrath; } },
  frenzy: { icon: 'haste', max: 1, boss: true, apply: (p) => { p.mods.attackSpeed += UP.frenzy; } },
  gale: { icon: 'boot', max: 1, boss: true, apply: (p) => { p.mods.moveSpeed += UP.galeRun; p.mods.dodgeWait *= 1 - UP.galeDodge; } },
  archmage: { icon: 'storm', max: 1, boss: true, apply: (p) => { p.mods.spellPower += UP.archmage; } },
  wellspring: { icon: 'spirits', max: 1, boss: true, apply: (p) => { luckier(p, UP.wellspring); } },
  plunder: { icon: 'key', max: 1, boss: true, apply: (p) => { p.mods.luck += UP.plunder; p.keys += UP.plunderItems; p.bombs += UP.plunderItems; } },
  bulwark: { icon: 'armor', max: 1, boss: true, apply: (p) => { p.addArmor(UP.bulwark); p.mods.floorArmor += UP.bulwarkFloor; } },
};

/** These upgrades appear only when the hero can make use of them. */
export function isUseful(id: UpgradeId, p: Player): boolean {
  const { school } = UPGRADES[id];
  if (school) return school === schoolOf(p.weapon);
  if (id === 'vigor' || id === 'bellHeart') return p.maxHp < p.heartCap;
  if (id === 'focus' || id === 'power' || id === 'archmage' || id === 'wellspring') return p.spells.some((s) => s !== null);
  return true;
}
