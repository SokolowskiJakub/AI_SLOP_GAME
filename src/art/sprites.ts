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
  sword: [
    '',
    '    y',
    '    yIIIIIIIII',
    ' nNnyJJJJJJJJJJ',
    '    yIIIIIIIII',
    '    y',
    '',
  ],
  axe: ['', '        JJJJJ', '        IIIII', '         iii', ' nNNNNNNNNyNN', '         iii', '        IIIII', '        JJJJJ', ''],
  daggers: ['', '   y', ' nNyJJJJJJ', '   yIIIII', '   y', ''],
  spear: ['', '                II', ' nNNNNNNNNNNNNNRIJJJJ', '                II', ''],
  staff: ['', '            NN', '           N TT', ' nNNNNNNNNNN TwT', '           N TT', '            NN', ''],
  // Zaklęcia
  fireball: ['', '    rRR', '   RooRR', '  RoyyoR', '  RoYYyoR', '  RoYYyoR', '   RoyoR', '    RRR', ''],
  frost: ['', '     J', '  J  J  J', '   J J J', '    JJJ', ' JJJJwJJJJ', '    JJJ', '   J J J', '  J  J  J', '     J', ''],
  storm: ['', '    VVV', '  VVWWWVV', ' VWWWWWWWV', ' VVVVVVVVV', '     YY', '    YY', '   YYYY', '     y', '    y', ''],
  ward: ['', ' TTTTTTTT', ' TttttttT', ' TtTTTTtT', ' TtTttTtT', ' TtTTTTtT', '  TttttT', '   TttT', '    TT', ''],
  blink: ['', '  v   VV', ' v   VWWV', '  v  VWWV', ' v  VVVVVV', '  v VVVVVV', ' v   VVVV', '  v  V  V', ' v   V  V', ''],
  spirits: ['', '    TTT', '   TwwwT', '  TwkwkwT', '  TwwwwwT', '  TwwkwwT', '  TwwwwwT', '  TwTwTwT', '  T T T T', ''],
  'torch-out': ['', '   n', '  nNn', '  nNn', '   nN', '   n', ''],
  key: ['', '  yyy', ' yY yy', ' y   y', ' yy yy', '  yyy', '   y', '   y', '   yy', '   y', '   yyy', ''],
  bow: [
    '',
    ' gNN',
    ' g NN',
    ' g  NN',
    ' g   N',
    ' g   NN',
    ' g   nn',
    ' g   nn',
    ' g   nn',
    ' g   NN',
    ' g   N',
    ' g  NN',
    ' g NN',
    ' gNN',
    '',
  ],
  arrow: [
    '',
    ' RR       I',
    ' gNNNNNNNNJJ',
    ' RR       I',
    '',
  ],
  heart: [
    '',
    '  RR RR',
    ' RoRRRRR',
    ' RRRRRRR',
    ' rRRRRRr',
    '  rRRRr',
    '   rRr',
    '    r',
    '',
  ],
  heartHalf: [
    '',
    '  RR bb',
    ' RoRRbbb',
    ' RRRRbbb',
    ' rRRRbbb',
    '  rRRbb',
    '   rRb',
    '    r',
    '',
  ],
  heartEmpty: [
    '',
    '  bb bb',
    ' bbbbbbb',
    ' bbbbbbb',
    ' bbbbbbb',
    '  bbbbb',
    '   bbb',
    '    b',
    '',
  ],
  // Zbroja: na podłodze i, bez środka, jako okucie serca na pasku
  armor: ['', '  JJ JJ', ' JIIIIIJ', ' IIJIIIi', ' iIIIIIi', '  iIIIi', '   iIi', '    i', ''],
  armorHalf: ['', '  JJ bb', ' JIIbbbb', ' IIJIbbb', ' iIIIbbb', '  iIIbb', '   iIb', '    i', ''],
  // Artefakty
  fang: ['', ' ww', ' wwww', '  gwww', '   gwww', '    gwww', '     gww', '      gw', '       w', ''],
  ember: ['', '     y', '    yY', '   oYYy', '   oYYyo', '  RoYYoR', '  RRooRR', '   rRRr', ''],
  spark: ['', '     YY', '    YY', '   YY', '  YYYYY', '     yy', '    yy', '   yy', '   y', ''],
  thorns: ['', '    MM', '   mMMm', '  LmMMmL', '  mMMMMm', ' LmMMMMmL', '  mMMMMm', ' LmMmmMmL', '  mm  mm', ''],
  split: ['', ' J  J  J', ' I  J  I', '  N N N', '  N N N', '   NNN', '   NNN', '   gNg', '   R R', ''],
  guard: ['', '  gwwwwg', '  wwwwww', '  wkwwkw', '  wkwwkw', '  gwwwwg', '   wkkw', '   gwwg', ''],
  eye: ['', '    VVVV', '   VwwwwV', '  VwwTTwwV', '  VwTkkTwV', '  VwwTTwwV', '   VwwwwV', '    VVVV', ''],
  bile: ['', '    NN', '    gg', '    gg', '   gLLg', '  gLLLLg', '  gLYLLg', '  gMLLMg', '   gggg', ''],
  urn: ['', '   nNNn', '    NN', '   RooR', '  NoYYoN', '  NNooNN', '  NkNNkN', '  nNkkNn', '   nnnn', ''],
  vengeance: ['', '    RR', '   RRRR', '  RRoRRr', '  RoRRRr', '  RRRRrr', '  rRRRrr', '   rRrr', '    rr', ''],
  feather: ['', '       Ie', '     IeeI', '    IeeIe', '   IeeIe', '   IeIee', '  IeIee', '  IIee', '  g', ' g', ''],
  breath: ['', '    JJ', '   J  J', '      J', ' JJJJJ', '', ' IIIIIII', '        I', '     I  I', '      II', ''],
  // Ikony ulepszeń
  boot: ['', '  NNN', '  NNN', '  nNN', '  nNN', '  nNNNN', '  nNNNNN', '  iiiiii', ''],
  cape: ['', '   RRRR', '   RRRRR', '  RRrRRR', '  RrRRrRR', ' RRrRRrRR', ' RrRRrRRR', ' Rr Rr RR', ''],
  lantern: ['', '    II', '   I  I', '   IIII', '   yYYy', '   YYYY', '   yYYy', '   IIII', ''],
  clover: ['', '   LL LL', '  LLLLLLL', '  LLLMLLL', '   LMMML', '  LLLMLLL', '  LLL LLL', '     M', '    M', ''],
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

export const TORCH: string[][] = [
  ['', '    y', '   yY', '   yYy', '  oYYy', '  oYYo', '   oo', '   nN', '   nN', '    n', ''],
  ['', '   y', '   yy', '  yYy', '  oYYo', '  oYYo', '   oo', '   nN', '   nN', '    n', ''],
  ['', '', '    yy', '   yYy', '   YYo', '  oYYo', '   oo', '   nN', '   nN', '    n', ''],
];
