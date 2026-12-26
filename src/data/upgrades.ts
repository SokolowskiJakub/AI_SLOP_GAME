import type { Player } from '../game/Player';

/** Ulepszenia do wyboru przy awansie. Nazwy i opisy są w texts.ts. */
export type UpgradeId = 'vigor' | 'blade' | 'swift' | 'grip' | 'tip' | 'boots' | 'cape' | 'lantern' | 'clover';

export interface Upgrade {
  icon: string;
  /** Ile razy można je wziąć w jednej wyprawie. */
  max: number;
  apply(p: Player): void;
}

/** Doświadczenie potrzebne do przejścia z danego poziomu na następny. */
export const xpToNext = (level: number): number => 10 + (level - 1) * 3;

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
};

export const UPGRADES: Record<UpgradeId, Upgrade> = {
  vigor: { icon: 'heart', max: 3, apply: (p) => { p.maxHp += UP.vigorHp; p.heal(UP.vigorHp); } },
  blade: { icon: 'sword', max: 4, apply: (p) => { p.mods.swordDamage += UP.blade; } },
  swift: { icon: 'sword', max: 3, apply: (p) => { p.mods.swordSpeed += UP.swift; } },
  grip: { icon: 'bow', max: 3, apply: (p) => { p.mods.bowSpeed += UP.grip; } },
  tip: { icon: 'arrow', max: 4, apply: (p) => { p.mods.bowDamage += UP.tip; } },
  boots: { icon: 'boot', max: 3, apply: (p) => { p.mods.moveSpeed += UP.boots; } },
  cape: { icon: 'cape', max: 3, apply: (p) => { p.mods.dodgeWait *= 1 - UP.cape; } },
  lantern: { icon: 'lantern', max: 3, apply: (p) => { p.mods.vision += UP.lantern; } },
  clover: { icon: 'clover', max: 2, apply: (p) => { p.mods.heartChance += UP.clover; } },
};

/** Ulepszenia działające tylko z łukiem pojawiają się dopiero, gdy bohater go ma. */
export const NEEDS_BOW: readonly UpgradeId[] = ['grip', 'tip'];
