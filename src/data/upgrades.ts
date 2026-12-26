import type { Player } from '../game/Player';
import { isMelee } from './weapons';

/** Upgrades offered on level-up. Names and descriptions are in i18n. */
export type UpgradeId = 'vigor' | 'blade' | 'swift' | 'grip' | 'tip' | 'boots' | 'cape' | 'lantern' | 'clover' | 'focus' | 'power' | BoonId;
/** The power of a defeated boss: clearly stronger than a level-up upgrade, each at most once per run. */
export type BoonId = 'bellHeart' | 'wrath' | 'frenzy' | 'gale' | 'archmage' | 'wellspring' | 'plunder' | 'bulwark';

export interface Upgrade {
  icon: string;
  /** How many times it can be taken in one run. */
  max: number;
  apply(p: Player): void;
  /** Boss reward only. */
  boss?: boolean;
}

/** Experience needed to get from the given level to the next one. */
export const xpToNext = (level: number): number => 12 + (level - 1) * 3;

export const UP = {
  vigorHp: 2,
  blade: 0.15,
  swift: 0.12,
  grip: 0.25,
  tip: 0.2,
  boots: 0.08,
  cape: 0.18,
  lantern: 0.18,
  clover: 0.2,
  focus: 0.25,
  power: 0.25,
  // Boss boons
  bellHearts: 4,
  wrath: 0.4,
  frenzy: 0.3,
  galeRun: 0.15, galeDodge: 0.35,
  archmage: 0.7,
  wellspring: 0.35,
  plunder: 0.35, plunderItems: 2,
  bulwark: 6, bulwarkFloor: 4,
};

export const UPGRADES: Record<UpgradeId, Upgrade> = {
  vigor: { icon: 'heart', max: 3, apply: (p) => { p.maxHp += UP.vigorHp; p.heal(UP.vigorHp); } },
  blade: { icon: 'sword', max: 4, apply: (p) => { p.mods.meleeDamage += UP.blade; } },
  swift: { icon: 'sword', max: 3, apply: (p) => { p.mods.meleeSpeed += UP.swift; } },
  grip: { icon: 'bow', max: 3, apply: (p) => { p.mods.rangedSpeed += UP.grip; } },
  tip: { icon: 'arrow', max: 4, apply: (p) => { p.mods.rangedDamage += UP.tip; } },
  boots: { icon: 'boot', max: 3, apply: (p) => { p.mods.moveSpeed += UP.boots; } },
  cape: { icon: 'cape', max: 3, apply: (p) => { p.mods.dodgeWait *= 1 - UP.cape; } },
  lantern: { icon: 'lantern', max: 3, apply: (p) => { p.mods.vision += UP.lantern; } },
  clover: { icon: 'clover', max: 2, apply: (p) => { p.mods.dropChance += UP.clover; } },
  focus: { icon: 'spirits', max: 2, apply: (p) => { p.mods.freeCast += UP.focus; } },
  power: { icon: 'fireball', max: 3, apply: (p) => { p.mods.spellPower += UP.power; } },

  bellHeart: { icon: 'heart', max: 1, boss: true, apply: (p) => { p.maxHp += UP.bellHearts; p.heal(p.maxHp); } },
  wrath: { icon: 'axe', max: 1, boss: true, apply: (p) => { p.mods.meleeDamage += UP.wrath; p.mods.rangedDamage += UP.wrath; } },
  frenzy: { icon: 'daggers', max: 1, boss: true, apply: (p) => { p.mods.meleeSpeed += UP.frenzy; p.mods.rangedSpeed += UP.frenzy; } },
  gale: { icon: 'boot', max: 1, boss: true, apply: (p) => { p.mods.moveSpeed += UP.galeRun; p.mods.dodgeWait *= 1 - UP.galeDodge; } },
  archmage: { icon: 'storm', max: 1, boss: true, apply: (p) => { p.mods.spellPower += UP.archmage; } },
  wellspring: { icon: 'spirits', max: 1, boss: true, apply: (p) => { p.mods.freeCast += UP.wellspring; } },
  plunder: { icon: 'key', max: 1, boss: true, apply: (p) => { p.mods.dropChance += UP.plunder; p.keys += UP.plunderItems; p.bombs += UP.plunderItems; } },
  bulwark: { icon: 'armor', max: 1, boss: true, apply: (p) => { p.addArmor(UP.bulwark); p.mods.floorArmor += UP.bulwarkFloor; } },
};

/** These upgrades appear only when the hero can make use of them. */
export function isUseful(id: UpgradeId, p: Player): boolean {
  if (id === 'blade' || id === 'swift') return p.weapons.some(isMelee);
  if (id === 'grip' || id === 'tip') return p.weapons.some((w) => !isMelee(w));
  if (id === 'focus' || id === 'power' || id === 'archmage' || id === 'wellspring') return p.spells.some((s) => s !== null);
  return true;
}
