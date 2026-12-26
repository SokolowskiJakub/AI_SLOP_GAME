import type { Player } from '../game/Player';
import { PLAYER } from './balance';
import { T } from '../i18n';
import { CLEAR_CHANCE } from './loot';
import { HEROES } from './heroes';
import { WEAPONS, type Weapon } from './weapons';

export type StatId = 'damage' | 'attackSpeed' | 'reach' | 'spellPower' | 'freeCast' | 'moveSpeed' | 'dodge' | 'vision' | 'loot';

export interface Stat {
  id: StatId;
  icon: string;
  /** Present value and the one this hero starts with. */
  now: number;
  start: number;
  /** A smaller value is better, for example a shorter wait. */
  less?: boolean;
  /** Seconds instead of per cent. */
  seconds?: boolean;
}

export const dec = (v: number): string => T.number(Math.round(v * 10) / 10);
const pct = (v: number): string => `${Math.round(v * 100)}%`;

export const showStat = (s: Stat, value = s.now): string => (s.seconds ? `${dec(value)} s` : pct(value));
/** A change with its sign, for example "+15%"; empty when it is too small to show. */
export function showChange(s: Stat, change: number): string {
  const text = showStat(s, Math.abs(change));
  return parseFloat(text.replace(',', '.')) === 0 ? '' : `${change > 0 ? '+' : '-'}${text}`;
}
/** 1 when a change is good for the hero, -1 when it is bad, 0 when nothing changed. */
export const judge = (s: Stat, change: number): number => (Math.abs(change) < 0.001 ? 0 : change > 0 !== !!s.less ? 1 : -1);

/** Everything upgrades and artifacts can change, apart from hearts and armor. */
export function heroStats(p: Player): Stat[] {
  const m = p.mods, hero = HEROES[p.weapon];
  return [
    { id: 'damage', icon: 'might', now: m.damage * (1 + p.pride), start: 1 },
    { id: 'attackSpeed', icon: 'haste', now: p.pace, start: 1 },
    { id: 'reach', icon: 'reach', now: m.reach, start: 1 },
    { id: 'spellPower', icon: 'fireball', now: p.spellPower, start: p.spellPower - m.spellPower + 1 },
    { id: 'freeCast', icon: 'spirits', now: m.freeCast, start: 0 },
    { id: 'moveSpeed', icon: 'boot', now: m.moveSpeed, start: hero.moveSpeed ?? 1 },
    { id: 'dodge', icon: 'cape', now: PLAYER.dodgeCooldown * m.dodgeWait, start: PLAYER.dodgeCooldown * (hero.dodgeWait ?? 1), less: true, seconds: true },
    { id: 'vision', icon: 'lantern', now: m.vision, start: hero.vision ?? 1 },
    { id: 'loot', icon: 'clover', now: Math.min(1, CLEAR_CHANCE + m.dropChance), start: CLEAR_CHANCE + (hero.dropChance ?? 0) },
  ];
}

/** Damage range of one attack, with upgrades. */
export function damageRange(p: Player): string {
  const [low, high] = damageOf(WEAPONS[p.weapon]).map((d) => dec(d * p.mods.damage * (1 + p.pride)));
  return low === high ? low : `${low} - ${high}`;
}

function damageOf(w: Weapon): [number, number] {
  switch (w.kind) {
    case 'melee': return [Math.min(...w.combo.map((s) => s.damage)), Math.max(...w.combo.map((s) => s.damage))];
    case 'bow': return [w.minDamage, w.maxDamage];
    case 'staff': return [w.damage, w.damage * w.surge];
    case 'orbs': return [w.damage, w.thrown];
    default: return [w.damage, w.damage];
  }
}
