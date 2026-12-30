/**
 * Music written as text and played by src/core/synth.ts. A file assets/music/<track>.mp3 (or .ogg, .wav) replaces a track.
 *
 * Notes are degrees of the scale: 0 is the root, 7 the root an octave higher. "." is silence, "_" holds the previous note,
 * "0+2+4" is a chord and "|" only helps to read. A shorter part repeats until the end of the track.
 * Drums use strength instead: 1 soft, 2 normal, 3 loud.
 */
export type Voice = 'pad' | 'choir' | 'organ' | 'viol' | 'stab' | 'harp' | 'pluck' | 'bass' | 'bell' | 'toll' | 'drum' | 'bones' | 'tick';

export interface Part {
  voice: Voice;
  /** Length of one symbol in steps; four steps make a beat. */
  every: number;
  notes: string;
  volume: number;
  octave?: number;
  /** Notes count from the root of the current chord. */
  follow?: boolean;
  /** -1 left, 1 right. */
  pan?: number;
}

export interface Score {
  /** Beats per minute. */
  tempo: number;
  /** Steps in a bar: 16 is 4/4, 14 is 7/8, 20 is 5/4. */
  bar: number;
  /** Midi number of the root. */
  root: number;
  scale: number[];
  /** Root of the chord in every bar. "M" makes it major by raising the seventh degree of the scale. */
  chords: string;
  parts: Part[];
}

const MINOR = [0, 2, 3, 5, 7, 8, 10], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const TRIAD = '0+2+4';

export const SCORES = {
  // The bell motif of the whole game, alone in the dark
  menu: {
    tempo: 60, bar: 16, root: 57, scale: MINOR, chords: '0 5 3 4M 0 2 3 4M',
    parts: [
      { voice: 'pad', every: 16, notes: TRIAD, follow: true, volume: 0.5 },
      { voice: 'bell', every: 4, octave: 1, volume: 0.5, notes: '0 . . 4 | 2 . . . | 3 . . 5 | 4 . . . | 7 . . 4 | 2 . 4 . | 3 . 5 . | 4 . . .' },
      { voice: 'harp', every: 4, notes: '. 2 4 7', follow: true, volume: 0.3, pan: -0.3 },
      { voice: 'bass', every: 16, octave: -1, notes: '0', follow: true, volume: 0.4 },
    ],
  },
  // I. The Crypts: a slow procession
  floor1: {
    tempo: 74, bar: 16, root: 57, scale: MINOR, chords: '0 0 5 5 3 3 4M 4M 0 0 2 5 3 3 4M 4M',
    parts: [
      { voice: 'pad', every: 16, notes: TRIAD, follow: true, volume: 0.42 },
      { voice: 'bell', every: 4, octave: 1, volume: 0.42, notes: '0 . . 4 | . . 2 . | 5 . . 4 | . . . . | 3 . . 5 | . . 3 . | 4 . . 6 | . . . . | 7 . . 4 | . 5 4 2 | 4 . . 2 | 0 . . . | 3 . 5 . | 7 . 5 3 | 4 . 6 . | 4 . . .' },
      { voice: 'harp', every: 2, notes: '0 2 4 7 4 2 4 2 | 0 4 7 9 7 4 2 4', follow: true, volume: 0.3, pan: -0.35 },
      { voice: 'viol', every: 8, volume: 0.24, pan: 0.3, notes: '. . . . . . . . . . . . . . . . | 4 _ 2 _ 4 _ 5 4 | 3 _ 5 _ 4 _ 6 4' },
      { voice: 'bass', every: 8, octave: -1, notes: '0 _ | 0 4', follow: true, volume: 0.5 },
      { voice: 'drum', every: 4, notes: '2 . . 1 | 2 . 1 .', volume: 0.5 },
      { voice: 'bones', every: 4, notes: '. . 1 . | . . 1 1', volume: 0.25, pan: 0.4 },
    ],
  },
  // II. The Nests: a limping seven-eight dance with something scuttling around
  floor2: {
    tempo: 104, bar: 14, root: 52, scale: PHRYGIAN, chords: '0 0 1 1 0 0 6 6 | 0 0 1 1 3 3 1 1 | 5 5 1 1 0 0 1 0',
    parts: [
      { voice: 'pluck', every: 2, notes: '0 4 2 0 4 7 4 | 0 4 2 0 7 4 2', follow: true, octave: 1, volume: 0.3, pan: -0.4 },
      { voice: 'bass', every: 2, notes: '0 . 4 . 0 . .', follow: true, octave: -1, volume: 0.55 },
      { voice: 'pad', every: 14, notes: TRIAD, follow: true, volume: 0.28 },
      { voice: 'viol', every: 2, octave: 1, volume: 0.28, pan: 0.25, notes: `${'. . . . . . . | '.repeat(8)}
        4 _ _ _ 5 _ _ | 4 _ 3 _ 2 _ _ | 3 _ _ _ 5 _ _ | 3 _ 2 _ 1 _ _ | 5 _ _ _ 7 _ _ | 5 _ 4 _ 3 _ _ | 3 _ _ _ 1 _ _ | 1 _ _ _ _ _ _ |
        7 _ _ _ 9 _ _ | 8 _ 7 _ 5 _ _ | 8 _ _ _ 5 _ _ | 3 _ 5 _ 3 _ _ | 4 _ _ _ 2 _ _ | 4 _ 2 _ 0 _ _ | 1 _ _ _ 3 _ _ | 0 _ _ _ _ _ _` },
      { voice: 'bell', every: 14, octave: 2, notes: '4 . . 5 . 2 . . | 0 . 5 . . 7 . 3 | 5 . . 1 . 4 . 0', volume: 0.16, pan: 0.5 },
      { voice: 'drum', every: 2, notes: '3 . . . 2 . . | 3 . . . 2 . 1', volume: 0.5 },
      { voice: 'bones', every: 1, notes: '2 . . . 1 . . . 2 . 1 . 1 . | 2 . . 1 1 . . . 2 . 1 1 1 .', volume: 0.3, pan: 0.45 },
      { voice: 'tick', every: 2, notes: '. 1 . 1 . 1 1', volume: 0.16, pan: -0.5 },
    ],
  },
  // III. Under the Bell: a heartbeat, a choir and the great bell overhead
  floor3: {
    tempo: 58, bar: 16, root: 50, scale: MINOR, chords: '0 0 5 5 3 3 4M 4M 0 5 3 4M',
    parts: [
      { voice: 'toll', every: 16, notes: '0 . . . 3 . 4 . 0 . . .', volume: 0.55 },
      { voice: 'choir', every: 16, octave: 1, notes: TRIAD, follow: true, volume: 0.36 },
      { voice: 'pad', every: 16, notes: '0+4', follow: true, octave: -1, volume: 0.45 },
      { voice: 'viol', every: 4, octave: 1, volume: 0.24, pan: 0.25, notes: '0 _ _ 1 | 2 _ 1 _ | 5 _ _ 4 | 2 _ _ _ | 3 _ _ 5 | 4 _ 3 _ | 4 _ _ 6 | 4 _ _ _ | 7 _ _ 6 | 5 _ 4 2 | 3 _ 2 _ | 1 _ 4 _' },
      { voice: 'harp', every: 2, octave: 1, notes: '0 7 4 7 2 7 4 7', follow: true, volume: 0.2, pan: -0.4 },
      { voice: 'drum', every: 2, notes: '3 1 . . 2 1 . .', volume: 0.6 },
      { voice: 'tick', every: 4, notes: '1', volume: 0.12, pan: 0.5 },
    ],
  },
  // IV. The Foundry: hammers that never miss a beat, bellows breathing under them
  floor4: {
    tempo: 84, bar: 16, root: 52, scale: PHRYGIAN, chords: '0 0 1 0 5 5 1 0 | 0 0 3 1 6 5 1 1',
    parts: [
      { voice: 'stab', every: 4, octave: -1, notes: '0 . . 0 | . . 0 . | 0 . . 0 | . 4 . 1', follow: true, volume: 0.34, pan: -0.15 },
      { voice: 'bass', every: 8, octave: -1, notes: '0 _ | 0 4', follow: true, volume: 0.55 },
      { voice: 'pad', every: 16, notes: '0+4', follow: true, volume: 0.32 },
      { voice: 'bell', every: 2, octave: 2, notes: '. . 4 . . . 4 . | . . 4 . 4 . . . | . . 4 . . . 4 . | . 4 . 4 . . 1 .', volume: 0.15, pan: 0.45 },
      { voice: 'viol', every: 4, octave: 1, volume: 0.26, pan: 0.25, notes: `${'. . . . | '.repeat(8)}
        0 _ _ 1 | 3 _ _ 4 | 5 _ _ 4 | 3 _ 1 _ | 7 _ _ 8 | 7 _ 5 _ | 6 _ 5 3 | 1 _ _ 0` },
      { voice: 'choir', every: 16, octave: 0, notes: `${'. '.repeat(8)} ${'0+4 '.repeat(8)}`, follow: true, volume: 0.24 },
      { voice: 'drum', every: 2, notes: '3 . . 1 2 . . . | 3 . 1 . 2 . . 1', volume: 0.55 },
      { voice: 'bones', every: 2, notes: '. . 2 . . . 2 . | . . 2 . 2 . 1 1', volume: 0.34, pan: 0.4 },
      { voice: 'tick', every: 2, notes: '1 . 1 1', volume: 0.13, pan: -0.45 },
    ],
  },
  // The Bell-Ringer: the motif of the crypts at a gallop
  ringer: {
    tempo: 138, bar: 16, root: 57, scale: MINOR, chords: '0 0 5 4M 0 0 3 4M | 0 6 5 4M 3 3 4M 4M | 5 6 0 0 5 6 4M 4M',
    parts: [
      { voice: 'stab', every: 2, octave: -1, notes: '0 0 7 0 0 7 0 4 | 0 0 7 0 0 7 4 2', follow: true, volume: 0.42, pan: -0.2 },
      { voice: 'bass', every: 4, octave: -1, notes: '0 0 0 4', follow: true, volume: 0.5 },
      { voice: 'bell', every: 4, octave: 1, volume: 0.42, notes: `0 . 4 . | 2 . 4 . | 5 . 4 . | 6 . 4 . | 7 . 4 . | 2 . 0 . | 3 . 5 . | 4 . 6 . |
        7 . 4 2 | 6 . 3 1 | 5 . 2 0 | 4 . . . | 3 . 5 7 | 5 . 3 . | 4 . 6 8 | 6 . 4 . | 9 . 7 5 | 8 . 6 3 | 7 . 4 2 | 4 . . . | 9 . 7 5 | 10 . 8 6 | 11 . 8 . | 6 . 4 .` },
      { voice: 'viol', every: 8, volume: 0.28, pan: 0.3, notes: `${'. . '.repeat(8)} 7 4 6 3 5 2 4 _ 3 7 5 3 4 8 6 4 | 9 7 8 6 7 4 4 _ 9 7 10 8 11 8 6 4` },
      { voice: 'choir', every: 16, octave: 1, notes: `${'. '.repeat(16)} ${`${TRIAD} `.repeat(8)}`, follow: true, volume: 0.3 },
      { voice: 'drum', every: 2, notes: '3 . 1 2 . 1 3 1 | 3 . 1 2 . 1 2 2', volume: 0.62 },
      { voice: 'bones', every: 4, notes: '. 2 . 2', volume: 0.4, pan: 0.2 },
      { voice: 'tick', every: 2, notes: '1', volume: 0.14, pan: -0.4 },
    ],
  },
  // The Ghoul Mother: drums in twelve-eight and a horn that never sounds safe
  matron: {
    tempo: 94, bar: 12, root: 52, scale: PHRYGIAN, chords: '0 0 1 0 0 0 1 1 | 0 0 6 6 1 1 0 0 | 3 3 1 1 5 5 1 1',
    parts: [
      { voice: 'drum', every: 1, notes: '3 . 1 2 . . 3 . 1 2 1 1 | 3 . 1 2 . . 3 . 2 2 . 1', volume: 0.65 },
      { voice: 'bones', every: 1, notes: '. . 1 . . 2 . . 1 . . 2', volume: 0.36, pan: 0.4 },
      { voice: 'stab', every: 1, octave: -1, notes: '0 . 0 2 . . 0 . 0 4 . 2', follow: true, volume: 0.42, pan: -0.25 },
      { voice: 'bass', every: 3, octave: -1, notes: '0 0 4 0', follow: true, volume: 0.55 },
      { voice: 'viol', every: 6, volume: 0.34, notes: '. . . . . . . . 4 5 4 2 3 _ 1 _ | 7 _ 4 _ 8 _ 6 _ 5 _ 3 _ 4 _ 0 _ | 7 _ 5 3 5 _ 3 1 7 _ 9 7 8 _ 5 _' },
      { voice: 'pad', every: 12, notes: TRIAD, follow: true, volume: 0.28 },
      { voice: 'choir', every: 12, octave: 1, notes: `${'. '.repeat(16)} ${`${TRIAD} `.repeat(8)}`, follow: true, volume: 0.28 },
    ],
  },
  // The Sleeper: organ and choir marching in five
  sleeper: {
    tempo: 126, bar: 20, root: 50, scale: MINOR, chords: '0 0 0 0 5 5 4M 4M 0 0 3 3 5 5 4M 4M 3 5 4M 4M',
    parts: [
      { voice: 'stab', every: 2, notes: '0 0 4 0 0 7 0 4 2 4', octave: -1, follow: true, volume: 0.42, pan: -0.2 },
      { voice: 'organ', every: 20, notes: TRIAD, follow: true, volume: 0.3 },
      { voice: 'choir', every: 20, octave: 1, notes: `${'. '.repeat(8)} ${`${TRIAD} `.repeat(12)}`, follow: true, volume: 0.34 },
      { voice: 'bass', every: 4, octave: -1, notes: '0 0 0 4 2', follow: true, volume: 0.5 },
      { voice: 'bell', every: 10, octave: 1, volume: 0.42, notes: '0 . 4 . 3 . 2 . | 5 . 7 . 6 . 4 . | 7 . 4 . 5 . 3 . | 9 . 7 . 8 . 6 . | 10 7 9 5 8 6 4 .' },
      { voice: 'toll', every: 20, notes: '0 . . . 5 . 4 . 0 . 3 . 5 . 4 . 3 . 4 .', volume: 0.4 },
      { voice: 'drum', every: 2, notes: '3 . 1 1 2 . 3 . 2 . | 3 . 1 1 2 . 3 . 2 2', volume: 0.62 },
      { voice: 'bones', every: 4, notes: '. 1 . 1 2', volume: 0.36, pan: 0.35 },
    ],
  },
  // The Bellfounder: a trip-hammer in three, three and two, and a bell cast while the band plays
  founder: {
    tempo: 132, bar: 16, root: 52, scale: PHRYGIAN, chords: '0 0 1 1 0 0 6 1 | 0 0 5 5 3 3 1 1 | 5 6 0 0 5 3 1 1',
    parts: [
      { voice: 'stab', every: 2, octave: -1, notes: '0 . 0 0 . 0 4 . | 0 . 0 0 . 0 1 3', follow: true, volume: 0.44, pan: -0.2 },
      { voice: 'bass', every: 2, octave: -1, notes: '0 . . 0 . . 0 .', follow: true, volume: 0.55 },
      { voice: 'organ', every: 16, notes: `${'. '.repeat(8)} ${`${TRIAD} `.repeat(16)}`, follow: true, volume: 0.24 },
      { voice: 'bell', every: 4, octave: 1, volume: 0.4, notes: `0 . . 1 | 0 . 3 . | 1 . . 3 | 1 . 0 . | 4 . . 3 | 4 . 5 . | 6 . 5 . | 1 . . . |
        7 . 4 . | 3 . 1 . | 5 . 7 . | 8 . 7 5 | 3 . 5 . | 7 . 5 3 | 1 . 3 . | 1 . . . | 9 . 7 . | 6 . 8 . | 7 . 4 3 | 4 . . . | 9 . 8 7 | 5 . 3 . | 1 . 3 4 | 1 . . .` },
      { voice: 'choir', every: 16, octave: 1, notes: `${'. '.repeat(16)} ${`${TRIAD} `.repeat(8)}`, follow: true, volume: 0.32 },
      { voice: 'viol', every: 8, octave: 0, volume: 0.28, pan: 0.3, notes: `${'. . '.repeat(8)} 7 _ 8 7 5 _ 7 5 3 _ 5 3 1 _ 3 1 | 9 7 8 6 7 _ 4 _ 9 8 7 5 4 3 1 _` },
      { voice: 'toll', every: 16, notes: '0 . . . | 0 . 1 .', volume: 0.35 },
      { voice: 'drum', every: 2, notes: '3 . 1 3 . 1 3 . | 3 . 1 3 . 1 3 2', volume: 0.66 },
      { voice: 'bones', every: 2, notes: '. . 2 . . 2 . 2', volume: 0.42, pan: 0.35 },
      { voice: 'tick', every: 2, notes: '1', volume: 0.12, pan: -0.4 },
    ],
  },
} satisfies Record<string, Score>;

export type TrackId = keyof typeof SCORES;
