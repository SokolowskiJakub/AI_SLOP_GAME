import type { Player } from '../game/Player';
import { PLAYER } from './balance';
import { T } from '../i18n';
import { CLEAR_CHANCE } from './loot';
import { HEROES } from './heroes';
import { WEAPONS, type Weapon } from './weapons';

export interface StatLine { label: string; value: string; /** Better than at the start of the run. */ better: boolean }

const dec = (v: number): string => T.number(Math.round(v * 10) / 10);
const pct = (v: number): string => `${Math.round(v * 100)}%`;

/** Damage range of one attack, before upgrades. */
function damageOf(w: Weapon): [number, number] {
  switch (w.kind) {
    case 'melee': return [Math.min(...w.combo.map((s) => s.damage)), Math.max(...w.combo.map((s) => s.damage))];
    case 'bow': return [w.minDamage, w.maxDamage];
    case 'staff': return [w.damage, w.damage * w.surge];
    case 'orbs': return [w.damage, w.thrown];
    default: return [w.damage, w.damage];
  }
}

/** Hero statistics for the pause screen. */
export function heroStats(p: Player): StatLine[] {
  const m = p.mods, hero = HEROES[p.weapon], [low, high] = damageOf(WEAPONS[p.weapon]);
  const L = T.heroStats, line = (label: string, value: string, better: boolean): StatLine => ({ label, value, better });
  return [
    line(L.hearts, `${dec(p.hp / 2)} / ${dec(p.maxHp / 2)}`, p.maxHp > hero.hp),
    line(L.armor, dec(p.armor / 2), p.armor > 0),
    line(L.damage, low === high ? dec(low * m.damage) : `${dec(low * m.damage)} - ${dec(high * m.damage)}`, m.damage > 1),
    line(L.attackSpeed, pct(m.attackSpeed), m.attackSpeed > 1),
    line(L.reach, pct(m.reach), m.reach > 1),
    line(L.spellPower, pct(p.spellPower), m.spellPower > 1),
    line(L.freeCast, pct(m.freeCast), m.freeCast > 0),
    line(L.moveSpeed, pct(m.moveSpeed), m.moveSpeed > (hero.moveSpeed ?? 1)),
    line(L.dodge, `${dec(PLAYER.dodgeCooldown * m.dodgeWait)} s`, m.dodgeWait < (hero.dodgeWait ?? 1)),
    line(L.vision, pct(m.vision), m.vision > (hero.vision ?? 1)),
    line(L.loot, pct(Math.min(1, CLEAR_CHANCE + m.dropChance)), m.dropChance > (hero.dropChance ?? 0)),
  ];
}
