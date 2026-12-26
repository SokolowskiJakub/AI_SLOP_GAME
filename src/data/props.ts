/**
 * Wyposażenie komnat. Rysunki mają te same klucze (art/props.ts albo pliki z assets/gfx/props).
 * Rozmiar w kaflach; odległości w pikselach świata, czasy w sekundach.
 */
export type PropKind =
  | 'pillar' | 'broken' | 'statue' | 'sarcophagus' | 'shelf' | 'altar' | 'brazier'
  | 'barrel' | 'crate' | 'urn' | 'keg'
  | 'bones' | 'candles' | 'rubble' | 'spikes'
  | 'chest' | 'strongbox';

export interface PropDef {
  /** Szerokość w kaflach. */
  w: number;
  /** Zagradza drogę. */
  solid: boolean;
  /** Pęka od jednego ciosu. */
  breaks?: boolean;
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
  urn: { w: 1, solid: true, breaks: true },
  keg: { w: 1, solid: true, breaks: true },
  bones: { w: 1, solid: false },
  candles: { w: 1, solid: false, light: 'small' },
  rubble: { w: 1, solid: true },
  spikes: { w: 1, solid: false },
  chest: { w: 1, solid: true },
  strongbox: { w: 1, solid: true },
};

/** Beczka prochu: po trafieniu syczy, potem wybucha i rani wszystkich, także bohatera. */
export const KEG = { fuse: 0.65, radius: 46, damage: 36, playerDamage: 2 };
/** Kolce: ktoś staje na płycie, po chwili wyskakują. */
export const SPIKES = { delay: 0.5, up: 0.55, rest: 1, damage: 14, playerDamage: 1 };

/** Co wypada z rozbitej beczki, skrzynki lub dzbana. Reszta szans to nic. */
export const BREAK_LOOT = { souls: 0.14, heart: 0.05, key: 0.03 };
/** Zawartość drewnianej skrzyni; wagi. Okuta skrzynia zawsze daje wybór artefaktu. */
export const CHEST_LOOT = { souls: 3, hearts: 3, key: 2, charge: 2 };
export const CHEST_SOULS = 6;
/** Szansa na drobną nagrodę po oczyszczeniu komnaty, która nie ma innej. */
export const BONUS_CHANCE = 0.55;
/** Z czego losowana jest ta nagroda; wagi. */
export const BONUS_LOOT = { souls: 4, heart: 3, key: 3 };
export const BONUS_SOULS = 4;

/** Motyw decyduje, co stoi w komnacie. */
export interface Theme {
  /** Czym są przeszkody z układu komnaty. */
  blocks: PropKind[];
  /** Duże meble przy ścianie północnej. */
  wall: PropKind[];
  /** Duże meble na podłodze. */
  big: PropKind[];
  /** Grupki rzeczy do rozbicia. */
  breakable: PropKind[];
  groups: [number, number];
  /** Drobiazgi, przez które się przechodzi. */
  floor: PropKind[];
  /** Szansa na kolce i na beczki prochu. */
  spikes: number;
  kegs: number;
}

export const THEMES: Record<'hall' | 'store' | 'library' | 'crypt' | 'shrine' | 'ruin', Theme> = {
  hall: { blocks: ['pillar'], wall: [], big: [], breakable: ['barrel', 'urn'], groups: [1, 3], floor: ['bones', 'rubble'], spikes: 0.25, kegs: 0.25 },
  store: { blocks: ['crate', 'barrel'], wall: ['shelf'], big: [], breakable: ['barrel', 'crate', 'crate'], groups: [3, 5], floor: ['rubble'], spikes: 0, kegs: 0.8 },
  library: { blocks: ['pillar'], wall: ['shelf', 'shelf', 'shelf'], big: [], breakable: ['urn', 'crate'], groups: [1, 2], floor: ['candles', 'candles', 'rubble'], spikes: 0, kegs: 0 },
  crypt: { blocks: ['pillar', 'statue'], wall: [], big: ['sarcophagus', 'sarcophagus', 'sarcophagus'], breakable: ['urn'], groups: [2, 3], floor: ['bones', 'bones', 'candles'], spikes: 0.3, kegs: 0 },
  shrine: { blocks: ['statue'], wall: ['altar'], big: ['brazier', 'brazier'], breakable: ['urn'], groups: [1, 2], floor: ['candles', 'candles'], spikes: 0.4, kegs: 0 },
  ruin: { blocks: ['broken', 'broken', 'rubble'], wall: [], big: [], breakable: ['urn', 'barrel'], groups: [1, 2], floor: ['rubble', 'rubble', 'bones'], spikes: 0.6, kegs: 0.3 },
};
export type ThemeId = keyof typeof THEMES;

/** Światło w komnacie: ile pochodni się pali, jak daleko widać i jak gęsta jest mgła. */
export const MOODS = {
  lit: { torches: 1, vision: 1, fog: 1 },
  dark: { torches: 0, vision: 0.86, fog: 0.7 },
  misty: { torches: 0.5, vision: 0.94, fog: 2.1 },
};
export type Mood = keyof typeof MOODS;
