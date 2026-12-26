import type { Player } from '../game/Player';
import { isMelee } from './weapons';

/** Ulepszenia do wyboru przy awansie. Nazwy i opisy są w texts.ts. */
export type UpgradeId = 'vigor' | 'blade' | 'swift' | 'grip' | 'tip' | 'boots' | 'cape' | 'lantern' | 'clover' | 'focus' | 'power';

export interface Upgrade {
  icon: string;
  /** Ile razy można je wziąć w jednej wyprawie. */
  max: number;
  apply(p: Player): void;
}

/** Doświadczenie potrzebne do przejścia z danego poziomu na następny. */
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
  clover: { icon: 'clover', max: 2, apply: (p) => { p.mods.heartChance += UP.clover; } },
  focus: { icon: 'spirits', max: 2, apply: (p) => { p.mods.freeCast += UP.focus; } },
  power: { icon: 'fireball', max: 3, apply: (p) => { p.mods.spellPower += UP.power; } },
};

/** Te ulepszenia pojawiają się tylko wtedy, gdy bohater ma z nich pożytek. */
export function isUseful(id: UpgradeId, p: Player): boolean {
  if (id === 'blade' || id === 'swift') return p.weapons.some(isMelee);
  if (id === 'grip' || id === 'tip') return p.weapons.some((w) => !isMelee(w));
  if (id === 'focus' || id === 'power') return p.spells.some((s) => s !== null);
  return true;
}
