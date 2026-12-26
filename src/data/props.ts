/**
 * Wyposażenie komnat. Rysunki mają te same klucze (art/props.ts albo pliki z assets/gfx/props).
 * Rozmiar w kaflach; odległości w pikselach świata, czasy w sekundach.
 */
export type PropKind =
  | 'pillar' | 'broken' | 'statue' | 'sarcophagus' | 'shelf' | 'altar' | 'brazier'
  | 'barrel' | 'crate' | 'jar' | 'keg'
  | 'rock' | 'ore'
  | 'bones' | 'candles' | 'rubble' | 'spikes'
  | 'chest' | 'strongbox';

export interface PropDef {
  /** Szerokość w kaflach. */
  w: number;
  /** Zagradza drogę. */
  solid: boolean;
  /** Pęka od jednego ciosu. */
  breaks?: boolean;
  /** Rozbija go tylko beczka prochu albo bomba. */
  mined?: boolean;
  /** Świeci w mroku. */
  light?: 'torch' | 'small';
}

export const PROPS: Record<PropKind, PropDef> = {
  pillar: { w: 1, solid: true },
  broken: { w: 1, solid: true },
  statue: { w: 1, solid: true },
  sarcophagus: { w: 2, solid: true },
  shelf: { w: 2, solid: true },
  altar: { w: 2, solid: true, light: 'small' },
  brazier: { w: 1, solid: true, light: 'torch' },
  barrel: { w: 1, solid: true, breaks: true },
  crate: { w: 1, solid: true, breaks: true },
  jar: { w: 1, solid: true, breaks: true },
  keg: { w: 1, solid: true, breaks: true },
  rock: { w: 1, solid: true, mined: true },
  ore: { w: 1, solid: true, mined: true },
  bones: { w: 1, solid: false },
  candles: { w: 1, solid: false, light: 'small' },
  rubble: { w: 1, solid: true },
  spikes: { w: 1, solid: false },
  chest: { w: 1, solid: true },
  strongbox: { w: 1, solid: true },
};

/** Beczka prochu: po trafieniu syczy, potem wybucha i rani wszystkich, także bohatera. Kruszy kamienie. */
export const KEG = { fuse: 0.65, radius: 46, damage: 36, playerDamage: 2 };
/** Bomba spod nóg bohatera; wybucha tak samo jak beczka. */
export const BOMB = { fuse: 1.3, radius: 46, damage: 45, playerDamage: 2 };
export const START_BOMBS = 1;
/** Kolce: ktoś staje na płycie, po chwili wyskakują. */
export const SPIKES = { delay: 0.5, up: 0.55, rest: 1, damage: 14, playerDamage: 1 };

/** Motyw komnaty: co stoi na polach „o” i „,” w planach z world/rooms.ts. */
export interface Theme { breakable: PropKind[]; floor: PropKind[] }

export const THEMES: Record<'hall' | 'store' | 'library' | 'crypt' | 'shrine' | 'ruin', Theme> = {
  hall: { breakable: ['barrel', 'jar'], floor: ['bones'] },
  store: { breakable: ['barrel', 'crate', 'crate'], floor: ['candles'] },
  library: { breakable: ['jar', 'crate'], floor: ['candles'] },
  crypt: { breakable: ['jar'], floor: ['bones', 'bones', 'candles'] },
  shrine: { breakable: ['jar'], floor: ['candles'] },
  ruin: { breakable: ['jar', 'barrel'], floor: ['bones'] },
};
export type ThemeId = keyof typeof THEMES;

/** Światło w komnacie: ile pochodni się pali, jak daleko widać i jak gęsta jest mgła. */
export const MOODS = {
  lit: { torches: 1, vision: 1, fog: 1 },
  dark: { torches: 0, vision: 0.86, fog: 0.7 },
  misty: { torches: 0.5, vision: 0.94, fog: 2.1 },
  /** Tylko arena bossa: widać więcej, żeby walka była uczciwa. */
  arena: { torches: 1, vision: 1.35, fog: 0.5 },
};
export type Mood = keyof typeof MOODS;
