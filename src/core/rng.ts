/** Seeded random generator (mulberry32): the same seed always gives the same dungeon. */
export class Rng {
  private s: number;

  constructor(seed: number) {
    this.s = seed >>> 0;
  }

  /** How far it has got. A generator made from this number goes on from the same place. */
  get state(): number { return this.s; }

  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(a: number, b: number): number {
    return a + this.next() * (b - a);
  }

  /** An integer from a to b, inclusive. */
  int(a: number, b: number): number {
    return Math.floor(this.range(a, b + 1));
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  /** One of the keys; the bigger its number, the more often it comes. */
  weighted<K extends string>(weights: Partial<Record<K, number>>, allowed: (key: K) => boolean = () => true): K {
    const all = (Object.entries(weights) as [K, number][]).filter(([key]) => allowed(key));
    let roll = this.next() * all.reduce((sum, [, weight]) => sum + weight, 0);
    return (all.find(([, weight]) => (roll -= weight) < 0) ?? all[0])[0];
  }

  /** Shuffles the given array itself. */
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}
