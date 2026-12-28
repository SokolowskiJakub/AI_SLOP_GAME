import type { Player } from '../game/Player';
import { PLAYER } from './balance';
import { GUEST } from './bargains';
import { T } from '../i18n';
import { CLEAR_CHANCE } from './loot';
import { HEROES } from './heroes';
import { hitRange, WEAPONS } from './weapons';

export type StatId = 'damage' | 'attackSpeed' | 'reach' | 'spellPower' | 'freeCast' | 'moveSpeed' | 'dodge' | 'vision' | 'loot' | 'xp' | 'gate';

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

/** Everything upgrades and artifacts can change, apart from hearts and armor, and the chance that a gate opens after the boss of this floor. */
export function heroStats(p: Player): Stat[] {
  const m = p.mods, hero = HEROES[p.weapon];
  return [
    { id: 'damage', icon: 'might', now: p.might * (1 + p.fury), start: 1 },
    { id: 'attackSpeed', icon: 'haste', now: p.pace, start: 1 },
    { id: 'reach', icon: 'reach', now: m.reach, start: 1 },
    { id: 'spellPower', icon: 'fireball', now: p.spellPower, start: p.spellPower - m.spellPower + 1 },
    { id: 'freeCast', icon: 'spirits', now: m.freeCast, start: 0 },
    { id: 'moveSpeed', icon: 'boot', now: m.moveSpeed, start: hero.moveSpeed ?? 1 },
    { id: 'dodge', icon: 'cape', now: PLAYER.dodgeCooldown * p.dodgeWait, start: PLAYER.dodgeCooldown * (hero.dodgeWait ?? 1), less: true, seconds: true },
    { id: 'vision', icon: 'lantern', now: m.vision, start: hero.vision ?? 1 },
    { id: 'loot', icon: 'clover', now: CLEAR_CHANCE + m.dropChance, start: CLEAR_CHANCE + (hero.dropChance ?? 0) },
    { id: 'xp', icon: 'insight', now: m.xp, start: 1 },
    { id: 'gate', icon: 'twogates', now: p.gateChance, start: p.gateChance > 0 ? GUEST.chance : 0 },
  ];
}

/** Damage range of one attack, with upgrades. */
export function damageRange(p: Player): string {
  const [low, high] = hitRange(WEAPONS[p.weapon]).map((d) => dec(d * p.might * (1 + p.fury)));
  return low === high ? low : `${low} - ${high}`;
}
