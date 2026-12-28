import type { GameScene } from '../scenes/GameScene';
import { Speech } from './Speech';

/** What is still to be said from each list. A line comes back only after all the others. */
const unsaid = new WeakMap<readonly string[], { left: string[]; last: string }>();
/** Rooms where the hero has already been greeted. */
const met = new WeakSet<object>();

/** The next line of a list, in a random order. */
export function nextLine(lines: readonly string[]): string {
  const said = unsaid.get(lines) ?? { left: [], last: '' };
  unsaid.set(lines, said);
  if (!said.left.length) {
    said.left = lines.map((line) => ({ line, at: Math.random() })).sort((a, b) => a.at - b.at).map(({ line }) => line);
    // The first line of a new round is not the one that has just been said
    if (said.left.length > 1 && said.left[said.left.length - 1] === said.last) said.left.reverse();
  }
  return said.last = said.left.pop()!;
}

interface Greetings { hello: readonly string[]; again: readonly string[]; weak: readonly string[] }
/** Seconds of silence between two remarks nobody asked for. */
const PAUSE = [7, 13] as const;
/** Half hearts at which the hero looks as bad as they feel. */
const WEAK = 2;

/** The talkative side of the Witch, the Cleric and the keeper of the shop: greetings, replies and remarks from time to time. */
export class Chatter {
  private speech: Speech;
  private silence = 0;

  constructor(private g: GameScene, x: number, y: number) {
    this.speech = new Speech(g, x, y);
    this.rest();
  }

  private rest(): void { this.silence = PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]); }

  say(text: string): void {
    this.speech.say(text);
    this.rest();
  }

  /** place: what remembers that the hero has been here before. */
  greet(place: object, { hello, again, weak }: Greetings): void {
    const known = met.has(place);
    met.add(place);
    this.say(nextLine(this.g.player.hp <= WEAK ? weak : known ? again : hello));
  }

  /** talk: what there is to say when nothing happens. Tells whether something has just been said. */
  update(dt: number, talk: readonly string[] | null): boolean {
    this.speech.update(dt);
    if (this.speech.speaking || !talk || (this.silence -= dt) > 0) return false;
    this.say(nextLine(talk));
    return true;
  }

  destroy(): void { this.speech.destroy(); }
}
