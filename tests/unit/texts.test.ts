import { describe, expect, it } from 'vitest';
import { en } from '../../src/i18n/en';
import { pl } from '../../src/i18n/pl';

/** Every text of a language with the way to it; functions are asked with numbers. */
function* texts(node: unknown, path = ''): Generator<[string, string]> {
  if (typeof node === 'function') {
    let said: unknown;
    try { said = node(2, 3, 4); } catch { return; }
    yield* texts(said, `${path}()`);
  } else if (typeof node === 'string') yield [path, node];
  else if (node && typeof node === 'object') for (const [key, value] of Object.entries(node)) yield* texts(value, `${path}.${key}`);
}
const keysIn = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('texts', () => {
  const english = new Map(texts(en)), polish = new Map(texts(pl));

  it('name the same keys in both languages', () => {
    let named = 0;
    for (const [path, text] of english) {
      const keys = keysIn(text);
      named += keys.length;
      if (polish.has(path)) expect(keysIn(polish.get(path)!), path).toEqual(keys);
      else expect(keys, path).toEqual([]);
    }
    expect(named).toBeGreaterThan(40);
  });

  it('fit on three lines of the parchment at the bottom of the screen', () => {
    for (const [path, text] of [...english, ...polish]) if (/^\.(artifacts|ownArtifacts|spells|hints|secret\.hints)\b/.test(path)) expect(text.length, `${path}: ${text}`).toBeLessThan(190);
  });

  it('never write the name of a key straight, because a gamepad has none', () => {
    for (const [path, text] of [...english, ...polish]) if (!path.startsWith('.controls')) expect(text, path).not.toMatch(/(^| )(F|Q|E|R|V|C|S|H|A D|W S|Enter|Esc): /);
  });
});
