/**
 * Small drawings made of characters: a space is transparent, other characters are palette colours.
 * The black outline is added by code, so every drawing leaves a 1-pixel margin.
 */
/** The mark above an enemy that winds up. */
export const ALERT = ['', ' YY', ' YY', ' yy', ' yy', '', ' YY', ''];

/** Map glyphs; 9x9 including the outline. */
export const MAP_GLYPHS: Record<string, string[]> = {
  start: ['', '  ggggg', ' gfffffg', ' gf   fg', ' gf   fg', ' gf   fg', ' gf   fg', ' gf   fg', ''],
  final: ['', '  wwwww', ' wwwwwww', ' wRRwRRw', ' wRRwRRw', ' wwwkwww', '  wwwww', '  wkwkw', ''],
  stairs: ['', ' JJ', ' IJ', ' IIJJ', ' iIIJ', ' iiIIJJ', ' iiiIIJ', ' iiiiIIJ', ''],
  armory: ['', ' w     w', '  w   w', '   w w', '    w', ' y w w y', '  y   y', ' y y y y', ''],
  artifact: ['', '  TTTTT', ' TwwTTTT', ' TwTTTTt', ' TTTTTTt', '  TTTTt', '   TTt', '    t', ''],
  spell: ['', '', ' WWW WWW', ' WwWwWwW', ' WWWwWWW', ' WwWwWwW', ' WWWwWWW', '  wwwww', ''],
  chest: ['', '', '  NNNNN', ' NyNNNyN', ' NyNNNyN', ' yyyYyyy', ' NyNYNyN', ' NyNNNyN', ''],
  strongbox: ['', '', '  IIIII', ' IyIIIyI', ' IyIIIyI', ' yyyYyyy', ' IyIkIyI', ' IyIIIyI', ''],
  heart: ['', '', '  RR RR', ' RoRRRRR', ' RRRRRRr', '  RRRRr', '   RRr', '    r', ''],
  armor: ['', ' JJ   JJ', ' JfJJJfe', ' JfJwJfe', '  fJJfe', '  fJffe', '  yyYyy', '  fe fe', ''],
  key: ['', '   yYy', '   y y', '   yyy', '    y', '    yy', '    y', '    yy', ''],
  bomb: ['', '     oY', '    g', '   iii', '  iJiii', '  iiiii', '  iiiii', '   iii', ''],
  coin: ['', '', '   yyy', '  yYYyo', ' yYyyyyo', ' yYyyyyo', '  yyyyo', '   ooo', ''],
  shop: ['', '   NsN', '    n', '   NNN', '  NsNNN', ' NsYYNNn', ' NNYyNNn', ' NNNNNnn', '  nnnn'],
  arena: ['', '    y', '   yYy', '  yYyyo', '  yYyyo', '  yYyyo', ' yYyyyyo', '    N', ''],
  vat: ['', '  o Y o', '   Y y', ' IIIIIII', ' IoyYyoI', '  IIIII', '  iiiii', '   o o', ''],
  penance: ['', '   III', '  IwwwI', '  IwwwI', '  IIIII', ' IIrIrII', ' IIIkIII', ' IIIkIII', '  iiiii'],
  witch: ['', '    v', '   VVv', '   VVv', '  VVVVv', ' vvvvvvv', '  f  f', '  ffff', ''],
  cleric: ['', '    Y', '   YYY', '    Y', '   www', '   wwf', '   wwf', '  fffff', ''],
  lock: ['', '   JJJ', '  J   J', '  J   J', ' IIIIIII', ' IIIkIII', ' IIIkIII', '  iiiii', ''],
  secret: ['', '    n', '  NNn NN', ' NN    N', ' N     nn', ' nN    N', '  N   NN', ' NNnN Nn', ''],
  treasure: ['', '', ' RR   RR', '  RR RR', '   RRR', '   RRr', '  RR RR', ' RRr  Rr', ''],
  unknown: ['', '   ccc', '  c   c', '      c', '     c', '    c', '', '    c', ''],
};
