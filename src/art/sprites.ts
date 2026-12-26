/**
 * Rysunki postaci i przedmiotów. Spacja = przezroczystość, znaki z palety = kolor.
 * Czarny kontur dorysowuje kod, więc każdy rysunek zostawia 1 piksel marginesu.
 * Wszystkie postacie patrzą w prawo.
 */
export interface CharacterArt {
  w: number;
  body: string[];
  /** Kolejne klatki nóg: stanie, krok A, krok B. */
  legs: string[][];
}

export const HERO: CharacterArt = {
  w: 16,
  body: [
    '',
    '     cccc',
    '    ceeeec',
    '   ceecccec',
    '   ceccaaaa',
    '   cecaYaaY',
    '   cbcaYaaY',
    '    cbcaaaa',
    '   rRRRRRRR',
    '  rRrcecRRc',
    '  R bceceec',
    '  r bcceecs',
    '    nyyyynn',
    '    bcbbcb',
  ],
  legs: [
    ['    nn  nn', ''],
    ['   nn    nn', ''],
    ['     nnnn', ''],
  ],
};

export const SKELETON: CharacterArt = {
  w: 16,
  body: [
    '',
    '     wwwww',
    '    wwwwwww',
    '    gwkkwkk',
    '    gwkRwkR',
    '    ggwwkww',
    '      gwgwg',
    '       kk',
    '   gwwwwwwg',
    '   w kgwgk w',
    '   g gwwwg g',
    '   w kgwgk w',
    '      ggw',
    '     gwkwg',
  ],
  legs: [
    ['     w   w', ''],
    ['    w     w', ''],
    ['      w w', ''],
  ],
};

export const CULTIST: CharacterArt = {
  w: 16,
  body: [
    '      VV',
    '     VVVV',
    '    VVVVVV',
    '    VVaaaaV',
    '    VaaTaaT',
    '    VaaTaaT',
    '    vVaaaaV',
    '    yvVVVVy',
    '   VVyvvvyVV',
    '   VvVyyyVvV',
    '  VVvVVyVVvVV',
    '  sTvVVyVVvTs',
    '    vVVyVVv',
    '    vVVyVVv',
  ],
  legs: [
    ['   vvVvvvVvv', ''],
    ['  vvVvvvVvv', ''],
    ['    vvVvvvVvv', ''],
  ],
};

export const GHOUL: CharacterArt = {
  w: 22,
  body: [
    '',
    '',
    '      L LL L',
    '     MMMMMMMM',
    '   MMMmMMmMMMMLLLL',
    '  MMmMMmMMmMMLLLLLL',
    ' MMmMMmMMmMMMLkRLkRL',
    ' MmMMMMMMMMMMLLLLLLL',
    ' MmMMMMMMMMMMmkwkwkw',
    ' MmmMMmmmMMMMmkkkkk',
    ' mm mMMmmmMMMmwkwkw',
    ' m  MMm   mMMMmmmm',
  ],
  legs: [
    ['    MMm    MMm MM', '    mMM    mMM mM', '    www    www ww', ''],
    ['   MMm      MMm MM', '  mMM        mMM mM', '  www        www ww', ''],
    ['     MMm  MMm  MM', '      mMM mMM mM', '      www www ww', ''],
  ],
};

export const ITEMS: Record<string, string[]> = {
  'torch-out': ['', '   n', '  nNn', '  nNn', '   nN', '   n', ''],
  arrow: [
    '',
    ' RR       I',
    ' gNNNNNNNNJJ',
    ' RR       I',
    '',
  ],
  // Ikona ulepszenia, której nie ma na arkuszu
  cape: ['', '   RRRR', '   RRRRR', '  RRrRRR', '  RrRRrRR', ' RRrRRrRR', ' RrRRrRRR', ' Rr Rr RR', ''],
  alert: [
    '',
    ' YY',
    ' YY',
    ' yy',
    ' yy',
    '',
    ' YY',
    '',
  ],
};

/** Znaki na mapie; rozmiar 9x9 razem z konturem. */
export const MAP_GLYPHS: Record<string, string[]> = {
  start: ['', '  ggggg', ' gfffffg', ' gf   fg', ' gf   fg', ' gf   fg', ' gf   fg', ' gf   fg', ''],
  final: ['', '  wwwww', ' wwwwwww', ' wRRwRRw', ' wRRwRRw', ' wwwkwww', '  wwwww', '  wkwkw', ''],
  stairs: ['', ' JJ', ' IJ', ' IIJJ', ' iIIJ', ' iiIIJJ', ' iiiIIJ', ' iiiiIIJ', ''],
  artifact: ['', '  TTTTT', ' TwwTTTT', ' TwTTTTt', ' TTTTTTt', '  TTTTt', '   TTt', '    t', ''],
  spell: ['', '    W', '    W', '   WwW', ' WWwwwWW', '   WwW', '    W', '    W', ''],
  weapon: ['', '      YY', '     YYy', '    YYy', ' y YYy', '  yYy', '  Nyy', ' N   y', ''],
  chest: ['', '', '  NNNNN', ' NyNNNyN', ' NyNNNyN', ' yyyYyyy', ' NyNYNyN', ' NyNNNyN', ''],
  strongbox: ['', '', '  IIIII', ' IyIIIyI', ' IyIIIyI', ' yyyYyyy', ' IyIkIyI', ' IyIIIyI', ''],
  heart: ['', '', '  RR RR', ' RoRRRRR', ' RRRRRRr', '  RRRRr', '   RRr', '    r', ''],
  armor: ['', '', '  JJ JJ', ' JwJIIII', ' JJIIIIi', '  IIIIi', '   IIi', '    i', ''],
  key: ['', '   yYy', '   y y', '   yyy', '    y', '    yy', '    y', '    yy', ''],
  bomb: ['', '     oY', '    g', '   iii', '  iJiii', '  iiiii', '  iiiii', '   iii', ''],
  unknown: ['', '   ccc', '  c   c', '      c', '     c', '    c', '', '    c', ''],
};

export const TORCH: string[][] = [
  ['', '    y', '   yY', '   yYy', '  oYYy', '  oYYo', '   oo', '   nN', '   nN', '    n', ''],
  ['', '   y', '   yy', '  yYy', '  oYYo', '  oYYo', '   oo', '   nN', '   nN', '    n', ''],
  ['', '', '    yy', '   yYy', '   YYo', '  oYYo', '   oo', '   nN', '   nN', '    n', ''],
];
