/**
 * Bossowie: jeden na piętro. Odległości w pikselach świata, czasy w sekundach, obrażenia w połówkach serc.
 * Zachowanie jest w game/Boss.ts, rysunki w art/bosses.ts albo w assets/gfx/bosses/<klucz>.png.
 */
export type BossId = 'ringer' | 'matron' | 'sleeper';
export type BossAttack = 'swing' | 'toll' | 'fan' | 'charge' | 'spit' | 'spiral' | 'rift';

export const BOSSES = {
  ringer: { hp: 620, speed: 40, radius: 14, xp: 14, tall: 15 },
  matron: { hp: 1250, speed: 50, radius: 16, xp: 18, tall: 11 },
  sleeper: { hp: 2100, speed: 34, radius: 13, xp: 0, tall: 17 },
} as const;

/** Tyle trwa wejście bossa; w tym czasie stoi i nie da się go zranić. */
export const BOSS_INTRO = 1.5;
/** Poniżej tej części życia boss wpada w szał: ataki są szybsze i liczniejsze. */
export const BOSS_RAGE = 0.5;
/** Przy takiej części życia woła pomocników. */
export const BOSS_CALLS = [0.7, 0.35];

export const ATTACKS = {
  /** Zamach z bliska. */
  swing: { windup: 0.62, range: 50, halfArc: 1.15, damage: 2, recover: 0.75 },
  /** Uderzenie w dzwon: krąg na podłodze, przez który trzeba przeskoczyć unikiem. Odstęp jest dłuższy niż przerwa między unikami. */
  toll: { windup: 0.8, speed: 135, max: 260, damage: 1, gap: 1.6, recover: 0.8 },
  /** Wachlarz kul. */
  fan: { windup: 0.5, orbs: 5, rageOrbs: 7, spread: 1, speed: 122, damage: 1, recover: 0.6 },
  /** Szarża do pierwszej ściany; rozbija kamienie i kończy się ogłuszeniem. */
  charge: { windup: 0.7, speed: 255, time: 1.7, damage: 2, stun: 1.7, stunnedDamage: 1.5, recover: 0.6 },
  /** Żółć spadająca wokół bohatera; zostają po niej kałuże. */
  spit: { windup: 0.55, globs: 3, rageGlobs: 5, delay: 0.95, radius: 21, damage: 1, linger: 4.5, recover: 0.5 },
  /** Spirala kul przez kilka sekund. */
  spiral: { windup: 0.7, time: 2.4, every: 0.13, turn: 0.37, arms: 2, rageArms: 3, speed: 96, damage: 1, recover: 0.8 },
  /** Kolejne pęknięcia podłogi pod nogami bohatera. */
  rift: { windup: 0.45, count: 5, rageCount: 8, every: 0.3, delay: 0.7, radius: 19, damage: 1, recover: 0.6 },
} as const;
