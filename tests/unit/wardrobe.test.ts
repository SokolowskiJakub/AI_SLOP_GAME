import { describe, expect, it } from 'vitest';
import { MOST_WORN, visible } from '../../src/art/wardrobe';
import type { ArtifactId } from '../../src/data/artifacts';

const shown = (...owned: ArtifactId[]): ArtifactId[] => [...visible(owned)].sort();

describe('what shows on the hero', () => {
  it('shows everything while there is little of it', () => expect(shown('belt', 'fang')).toEqual(['belt', 'fang']));
  it('shows only the newest things', () => {
    expect(shown('belt', 'fang', 'thorns', 'urn', 'magnet', 'keyring', 'dice')).toEqual(['dice', 'keyring', 'magnet', 'thorns', 'urn']);
    expect(MOST_WORN).toBe(5);
  });
  it('puts only the newest hat on the head, and an older thing takes the free place', () => {
    expect(shown('belt', 'crown', 'fang', 'thorns', 'urn', 'straw', 'magnet')).toEqual(['belt', 'fang', 'magnet', 'straw', 'thorns', 'urn'].filter((id) => id !== 'belt'));
    expect(shown('belt', 'fang', 'crown', 'urn', 'straw', 'magnet')).toEqual(['belt', 'fang', 'magnet', 'straw', 'urn']);
  });
  it('takes one hat off for another, whoever has worn it', () => expect(shown('chefhat', 'throwingHat', 'carrot')).toEqual(['carrot', 'throwingHat']));
  it('does not count things without a place on the body', () => expect(shown('belt', 'fang', 'thorns', 'urn', 'magnet', 'map', 'imp', 'note')).toEqual(['belt', 'fang', 'magnet', 'thorns', 'urn']));
  it('always shows the ready skull and the glass of the weapon', () => expect(shown('guard', 'glass', 'belt', 'fang', 'thorns', 'urn', 'magnet', 'dice')).toEqual(['dice', 'fang', 'glass', 'guard', 'magnet', 'thorns', 'urn']));
});
