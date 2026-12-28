import { describe, expect, it } from 'vitest';
import { dashed, luckOf, randomSeed, seedOf, seedText, signsIn } from '../../src/core/seed';

describe('Seeds', () => {
  it('turn into six signs and back', () => {
    for (const seed of [0, 1, 31, 32, 123456789, 32 ** 6 - 1, ...Array.from({ length: 200 }, randomSeed)]) {
      expect(seedText(seed)).toMatch(/^[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/);
      expect(seedOf(seedText(seed))).toBe(seed);
    }
  });

  it('are read however they are written', () => {
    const seed = seedOf('K7Q-2XF');
    for (const text of ['k7q2xf', ' K7Q 2XF ', 'Seed K7Q-2XF  ·  v0.4.1', 'k7q-2xf?', 'K7Q-2XF and more']) expect(seedOf(text)).toBe(seed);
    for (const text of ['', 'K7Q', 'K7Q-2X', '0O1I', '......']) expect(seedOf(text)).toBeNull();
    expect(signsIn('k0o7')).toBe('K7');
    expect([dashed('K7'), dashed('K7Q'), dashed('K7Q2')]).toEqual(['K7', 'K7Q', 'K7Q-2']);
  });

  it('give every thing a stream of luck of its own', () => {
    const draw = (seed: number, name: string) => { const luck = luckOf(seed, name); return [luck.next(), luck.next()]; };
    expect(draw(7, 'chest 3 4')).toEqual(draw(7, 'chest 3 4'));
    expect(draw(7, 'chest 3 4')).not.toEqual(draw(7, 'chest 3 5'));
    expect(draw(7, 'chest 3 4')).not.toEqual(draw(8, 'chest 3 4'));
    // The first number of many streams with similar names has to be as even as that of one long stream
    const parts = Array<number>(10).fill(0);
    for (let seed = 0; seed < 100; seed++) for (let c = 0; c < 100; c++) parts[Math.floor(luckOf(seed, `barrel ${c} 7`).next() * 10)]++;
    for (const count of parts) expect(Math.abs(count - 1000)).toBeLessThan(150);
  });

  it('choose by weight and only what is allowed', () => {
    const luck = luckOf(1, 'weights'), counts = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 4000; i++) counts[luck.weighted({ a: 3, b: 1, c: 6 }, (key) => key !== 'c')]++;
    expect(counts.c).toBe(0);
    expect(counts.a / counts.b).toBeGreaterThan(2.5);
    expect(counts.a / counts.b).toBeLessThan(3.5);
  });
});
