/**
 * Zaklęcia pod klawiszami Q i E. Nazwy i opisy są w texts.ts, rysunki w art/sprites.ts pod tym samym kluczem.
 *
 * Zaklęcie nie odnawia się z czasem: rzut zużywa wszystkie ładunki, a każda oczyszczona komnata oddaje jeden.
 * `rooms` mówi, ile komnat trzeba oczyścić przed kolejnym rzutem. Im więcej, tym mocniejsze ma być zaklęcie:
 * w przeliczeniu na komnatę wszystkie powinny dawać podobny zysk (mierzy to tests/browser/balance.mjs).
 */
export const SPELLS = {
  blink: { rooms: 1, distance: 110, damage: 36, radius: 48, invulnerable: 1 },
  spirits: { rooms: 1, damage: 11, count: 4, speed: 150, homing: 7 },
  fireball: { rooms: 2, damage: 55, radius: 78, speed: 240, knockback: 240 },
  ward: { rooms: 2, time: 6, damage: 14, radius: 50, knockback: 320 },
  /** Mróz trzyma całą komnatę, więc zamraża też tych, którzy dopiero się pojawią. brittle: 1 to podwójne obrażenia zadawane zamrożonym. */
  frost: { rooms: 3, damage: 10, freeze: 8, brittle: 1 },
  /** Co `every` sekund piorun uderza w losowego wroga w komnacie. */
  storm: { rooms: 3, damage: 24, time: 7, every: 0.55 },
};
export type SpellId = keyof typeof SPELLS;
export const SPELL_IDS = Object.keys(SPELLS) as SpellId[];
export const SPELL_SLOTS = 2;
export const SPELL_CHOICES = 2;
