import type { Rng } from '../core/rng';

/** Things that come once in a run: whatever has been dealt never turns up again, whether the hero has taken it, left it or not even seen it. */
export class Deck<T extends string> {
  private readonly gone = new Set<T>();

  /** Random things from the pool that have not been dealt yet. Fewer than asked for when the pool runs dry. */
  deal<U extends T>(rng: Rng, pool: readonly U[], count: number, fits: (id: U) => boolean = () => true): U[] {
    const ids = rng.shuffle([...pool]).filter((id) => !this.gone.has(id) && fits(id)).slice(0, Math.max(0, count));
    ids.forEach((id) => this.gone.add(id));
    return ids;
  }

  /** Everything that has been dealt. */
  get dealt(): T[] { return [...this.gone]; }

  /** All cards back in the deck, but for the ones that have been dealt. */
  shuffle(dealt: readonly T[] = []): void {
    this.gone.clear();
    dealt.forEach((id) => this.gone.add(id));
  }
}
