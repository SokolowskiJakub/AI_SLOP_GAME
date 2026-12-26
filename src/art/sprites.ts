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
