import { Rng } from './rng';

/** Signs of a seed, without the ones that are easy to mix up: I and 1, O and 0. */
const SIGNS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SEED_LENGTH = 6;
const COUNT = SIGNS.length ** SEED_LENGTH;

export const randomSeed = (): number => Math.floor(Math.random() * COUNT);

/** Puts a dash in the middle, also while the seed is still being typed. */
export const dashed = (signs: string): string => (signs.length > SEED_LENGTH / 2 ? `${signs.slice(0, SEED_LENGTH / 2)}-${signs.slice(SEED_LENGTH / 2)}` : signs);

/** The seed as the player sees it, such as K7Q-2XF. */
export function seedText(seed: number): string {
  let signs = '';
  for (let i = 0, left = seed % COUNT; i < SEED_LENGTH; i++, left = Math.floor(left / SIGNS.length)) signs = SIGNS[left % SIGNS.length] + signs;
  return dashed(signs);
}

/** The signs of a seed in a text that was typed or pasted. A whole seed with its dash is found even in the middle of a sentence. */
export function signsIn(text: string): string {
  const upper = text.toUpperCase(), half = `[${SIGNS}]{${SEED_LENGTH / 2}}`, whole = upper.match(new RegExp(`(?<![A-Z0-9])${half}-${half}(?![A-Z0-9])`));
  return [...(whole?.[0] ?? upper)].filter((sign) => SIGNS.includes(sign)).join('').slice(0, SEED_LENGTH);
}

/** The number of a seed, or null when it is not whole. */
export function seedOf(text: string): number | null {
  const signs = signsIn(text);
  return signs.length < SEED_LENGTH ? null : [...signs].reduce((n, sign) => n * SIGNS.length + SIGNS.indexOf(sign), 0);
}

/** A stream of luck for one thing in a run. It depends only on the seed and the name, not on what was drawn before. */
export function luckOf(seed: number, name: string): Rng {
  let hash = 0x811c9dc5;
  for (const sign of `${seed} ${name}`) hash = Math.imul(hash ^ sign.charCodeAt(0), 0x01000193);
  return new Rng(hash);
}
