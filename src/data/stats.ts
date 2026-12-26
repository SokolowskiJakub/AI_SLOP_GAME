import type { Player } from '../game/Player';
import { PLAYER } from './balance';
import { CLEAR_CHANCE } from './loot';
import { T } from './texts';
import { WEAPONS, type BowWeapon, type MeleeWeapon, type StaffWeapon } from './weapons';

export interface StatLine { label: string; value: string; /** Lepsza niż na początku wyprawy. */ better: boolean }

const dec = (v: number): string => String(Math.round(v * 10) / 10).replace('.', ',');
const pct = (v: number): string => `${Math.round(v * 100)}%`;

/** Statystyki bohatera na ekran pauzy; obrażenia i tempo dotyczą broni trzymanej w dłoni. */
export function heroStats(p: Player): StatLine[] {
  const w: MeleeWeapon | BowWeapon | StaffWeapon = WEAPONS[p.weapon], m = p.mods, melee = w.kind === 'melee';
  const power = melee ? m.meleeDamage : m.rangedDamage, speed = melee ? m.meleeSpeed : m.rangedSpeed;
  const [low, high] = w.kind === 'melee' ? [Math.min(...w.combo.map((s) => s.damage)), Math.max(...w.combo.map((s) => s.damage))]
    : w.kind === 'bow' ? [w.minDamage, w.maxDamage] : [w.damage, w.damage];
  const L = T.heroStats, line = (label: string, value: string, better: boolean): StatLine => ({ label, value, better });
  return [
    line(L.hearts, `${dec(p.hp / 2)} / ${dec(p.maxHp / 2)}`, p.maxHp > PLAYER.maxHp),
    line(L.armor, dec(p.armor / 2), p.armor > 0),
    line(L.damage, low === high ? dec(low * power) : `${dec(low * power)} - ${dec(high * power)}`, power > 1),
    line(L.attackSpeed, pct(speed), speed > 1),
    line(L.spellPower, pct(p.spellPower), p.spellPower > 1),
    line(L.freeCast, pct(m.freeCast), m.freeCast > 0),
    line(L.moveSpeed, pct(m.moveSpeed), m.moveSpeed > 1),
    line(L.dodge, `${dec(PLAYER.dodgeCooldown * m.dodgeWait)} s`, m.dodgeWait < 1),
    line(L.vision, pct(m.vision), m.vision > 1),
    line(L.loot, pct(Math.min(1, CLEAR_CHANCE + m.dropChance)), m.dropChance > 0),
  ];
}
