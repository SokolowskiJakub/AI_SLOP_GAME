import { describe, expect, it } from 'vitest';
import { lengthInSteps, pitch, readNotes, stepTime } from '../../src/core/synth';
import { FLOORS } from '../../src/data/floors';
import { SCORES, type Score } from '../../src/data/scores';

const words = (text: string) => text.replace(/\|/g, ' ').trim().split(/\s+/);

describe('music', () => {
  it('every floor and every boss has a track of its own', () => {
    for (const [i, floor] of FLOORS.entries()) for (const id of [`floor${i + 1}`, floor.boss]) expect(SCORES).toHaveProperty(id);
  });

  it.each(Object.entries(SCORES) as [string, Score][])('%s is written correctly', (_, score) => {
    const steps = lengthInSteps(score);
    expect(steps * stepTime(score)).toBeGreaterThan(25);
    for (const part of score.parts) {
      const list = words(part.notes);
      // A part that does not fit would be cut in the middle at the end of the loop.
      expect(steps % (list.length * part.every), part.voice).toBe(0);
      for (const word of list) expect(word, part.voice).toMatch(/^([._]|\d+(\+\d+)*)$/);
      expect(readNotes(part.notes, part.every, steps).length, part.voice).toBeGreaterThan(0);
    }
  });

  it('a major chord raises the seventh degree only', () => {
    const { menu } = SCORES;
    expect(pitch(menu, 6, true) - pitch(menu, 6, false)).toBe(1);
    expect(pitch(menu, 4, true)).toBe(pitch(menu, 4, false));
    expect(pitch(menu, 7, false) - pitch(menu, 0, false)).toBe(12);
  });

  it('a held note gets longer instead of sounding again', () => {
    expect(readNotes('0 _ . 2+4', 4, 16)).toEqual([{ at: 0, long: 8, values: [0] }, { at: 12, long: 4, values: [2, 4] }]);
  });
});
