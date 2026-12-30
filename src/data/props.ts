/**
 * Room furnishings. Drawings use the same keys (art/props.ts or files in assets/gfx/props).
 * Sizes in tiles; distances in world pixels, times in seconds.
 */
export type PropKind =
  | 'pillar' | 'broken' | 'statue' | 'sarcophagus' | 'shelf' | 'altar' | 'brazier'
  | 'barrel' | 'crate' | 'jar' | 'keg'
  | 'rock' | 'ore'
  | 'bones' | 'candles' | 'rubble' | 'spikes'
  | 'chest' | 'strongbox'
  // The armory
  | 'pedestal' | 'swords' | 'rack' | 'armorstand' | 'anvil' | 'forge'
  // The shop; the keeper stands here like a piece of furniture
  | 'keeper' | 'counter' | 'cushion' | 'junk' | 'cheese' | 'lanterns'
  // Hidden rooms
  | 'predecessor' | 'hoard' | 'bloodaltar' | 'wayshrine' | 'geode' | 'maptable' | 'gambler' | 'lookingglass' | 'obelisk' | 'oddchest' | 'prisoner'
  // The Witch and the Cleric, who stand in their rooms like the keeper in his
  | 'witch' | 'elixirs' | 'alembic' | 'rootstand' | 'ratcage' | 'frogjar' | 'cat' | 'herbs' | 'skullcandle' | 'spiltpot'
  | 'cleric' | 'holyaltar' | 'marblestand' | 'kneeler' | 'votives' | 'font'
  // The arena
  | 'warbell' | 'prizecage' | 'stakes' | 'warbanner' | 'helmpole' | 'armsheap' | 'splitshield'
  // Those who lost there, and their weapons: stuck in the ground, left by the wall, broken
  | 'deadknight' | 'deadgladiator' | 'deadshield' | 'deadwarrior' | 'crawler' | 'helmheap'
  | 'stuckblade' | 'stuckspear' | 'stuckaxe' | 'stuckarrows' | 'stuckhelm' | 'stuckshield'
  | 'leanspears' | 'leanshield' | 'leanhammer' | 'brokenrack' | 'choppost' | 'dummy' | 'brokenblade' | 'brokenspear' | 'brokenaxe'
  // Old things in the hidden rooms, and the anvil of the forgotten forge
  | 'greatanvil' | 'sunkshelf' | 'bareshelf' | 'fallenshelf' | 'wardrobe' | 'brokenchair' | 'brokentable' | 'oldclock' | 'sacks' | 'coveredchair' | 'webbed'
  | 'potsherds' | 'sandheap' | 'fallenbeams' | 'oldcarpet' | 'puddle'
  // The Grimoire
  | 'bookcase' | 'curios' | 'ladder' | 'scrolls' | 'lectern' | 'desk' | 'candelabra' | 'globe' | 'books' | 'bookpile' | 'openbook' | 'pages'
  // The Crypts
  | 'tombstone' | 'urns' | 'stubs' | 'fence'
  // The Nests
  | 'hive' | 'stalk' | 'cocoon' | 'eggs' | 'web' | 'roots' | 'mushrooms' | 'stoneface' | 'fern' | 'stump' | 'pod'
  // The lair of the Ghoul Mother
  | 'boneheap' | 'beastheap' | 'ribcage' | 'fallen' | 'giantskull' | 'skulls' | 'sporeskull' | 'ribs' | 'oldboot' | 'spine' | 'gnawed' | 'bonenest'
  // Under the Bell
  | 'wreck' | 'crystal' | 'weeds' | 'debris' | 'chains' | 'shards' | 'drowned' | 'sunkangel' | 'stonehand' | 'kelp' | 'shells' | 'corals' | 'handbell'
  // The Foundry
  | 'smelter' | 'claymould' | 'crackedbell' | 'coalheap' | 'coalbarrow' | 'ingots' | 'toolrack' | 'workbench' | 'gear' | 'chainhook' | 'waterbutt' | 'brokenmould'
  | 'floorhook' | 'floorhammer' | 'mouldhalf' | 'coals' | 'tongs' | 'oldladle' | 'looseingots' | 'coldslag' | 'swarf'
  | 'gloves' | 'apron' | 'coldbronze' | 'bellshards' | 'smallbell' | 'floorgear' | 'plank' | 'bellsketch' | 'spiltbucket' | 'bonehand'
  // The hall of the Bellfounder
  | 'trough' | 'bellrack' | 'bellheap'
  // The melting vat and the room of penance
  | 'vat' | 'vattable' | 'maiden' | 'thorncandles' | 'bloodbowl' | 'irons' | 'handbanner'
  // What the rats have dragged into their shop
  | 'shopcrates' | 'grainsacks' | 'swordbarrel' | 'cheesetable' | 'coinscales' | 'coatrack' | 'drawerbed' | 'noticeboard' | 'coinjar' | 'shoplantern';

export interface PropDef {
  /** Width in tiles. */
  w: number;
  /** Blocks the way. */
  solid: boolean;
  /** Breaks from a single hit. */
  breaks?: boolean;
  /** Nothing ever falls out of it. */
  empty?: boolean;
  /** Broken only by a powder keg or a bomb. */
  mined?: boolean;
  /** Throws a shadow in the light of the hero's lamp. */
  tall?: boolean;
  /** Stands on something else or hangs on the wall: this many world pixels above the floor. */
  raised?: number;
  /** Stands up although it does not block the way: the hero can walk behind it. */
  upright?: boolean;
  /** Glows in the dark. */
  light?: 'torch' | 'small';
  /** Colour of the glow, that of fire if not given. */
  glow?: number;
  /** Height of the flame above the floor in world pixels, 10 if not given. */
  flame?: number;
}

export const PROPS: Record<PropKind, PropDef> = {
  pillar: { w: 1, solid: true, tall: true },
  broken: { w: 1, solid: true },
  statue: { w: 1, solid: true, tall: true },
  sarcophagus: { w: 2, solid: true },
  shelf: { w: 2, solid: true, tall: true },
  altar: { w: 2, solid: true, light: 'small' },
  brazier: { w: 1, solid: true, light: 'torch' },
  barrel: { w: 1, solid: true, breaks: true },
  crate: { w: 1, solid: true, breaks: true },
  jar: { w: 1, solid: true, breaks: true },
  keg: { w: 1, solid: true, breaks: true },
  rock: { w: 1, solid: true, tall: true, mined: true },
  ore: { w: 1, solid: true, tall: true, mined: true },
  bones: { w: 1, solid: false },
  candles: { w: 1, solid: false, light: 'small' },
  rubble: { w: 1, solid: true },
  spikes: { w: 1, solid: false },
  chest: { w: 1, solid: true },
  strongbox: { w: 1, solid: true },
  pedestal: { w: 2, solid: true },
  swords: { w: 1, solid: true, breaks: true },
  rack: { w: 2, solid: true, tall: true },
  armorstand: { w: 1, solid: true, tall: true },
  anvil: { w: 2, solid: true },
  forge: { w: 3, solid: true, tall: true, light: 'torch' },
  keeper: { w: 2, solid: true },
  counter: { w: 4, solid: true },
  cushion: { w: 2, solid: true },
  junk: { w: 2, solid: true, tall: true },
  cheese: { w: 1, solid: true },
  lanterns: { w: 1, solid: true, light: 'torch', flame: 18 },
  predecessor: { w: 3, solid: true },
  hoard: { w: 2, solid: false, upright: true },
  bloodaltar: { w: 3, solid: true, light: 'torch', glow: 0xe0503a, flame: 28 },
  wayshrine: { w: 2, solid: true, tall: true, light: 'torch', glow: 0x5fd0e8, flame: 28 },
  geode: { w: 2, solid: true, breaks: true, light: 'small', glow: 0x4fe0c8, flame: 18 },
  maptable: { w: 3, solid: true, light: 'small', flame: 32 },
  gambler: { w: 2, solid: true },
  lookingglass: { w: 2, solid: true, tall: true },
  obelisk: { w: 3, solid: true, tall: true, light: 'torch', glow: 0x4fb8ff, flame: 28 },
  oddchest: { w: 1, solid: true },
  prisoner: { w: 2, solid: true },
  witch: { w: 2, solid: true, light: 'torch', glow: 0x86e05a, flame: 14 },
  elixirs: { w: 2, solid: true, tall: true },
  alembic: { w: 3, solid: true, light: 'small', glow: 0x86e05a, flame: 16 },
  rootstand: { w: 2, solid: true },
  ratcage: { w: 1, solid: true },
  frogjar: { w: 1, solid: true },
  cat: { w: 1, solid: true },
  herbs: { w: 2, solid: true, tall: true },
  skullcandle: { w: 1, solid: false, upright: true, light: 'small', flame: 16 },
  spiltpot: { w: 1, solid: true, light: 'small', glow: 0x86d84a },
  cleric: { w: 2, solid: true, light: 'small', flame: 20 },
  holyaltar: { w: 4, solid: true, light: 'torch', glow: 0xe8c26a, flame: 30 },
  marblestand: { w: 2, solid: true },
  kneeler: { w: 1, solid: true },
  votives: { w: 2, solid: true, light: 'torch', flame: 22 },
  font: { w: 1, solid: true, light: 'small', glow: 0x9fd8ff, flame: 18 },
  warbell: { w: 2, solid: true },
  prizecage: { w: 2, solid: true, light: 'small', glow: 0xe8c26a, flame: 22 },
  stakes: { w: 3, solid: true },
  warbanner: { w: 1, solid: true, tall: true },
  helmpole: { w: 1, solid: true },
  armsheap: { w: 2, solid: true },
  splitshield: { w: 2, solid: false },
  deadknight: { w: 1, solid: false, upright: true },
  deadgladiator: { w: 1, solid: false, upright: true },
  deadshield: { w: 1, solid: false, upright: true },
  deadwarrior: { w: 1, solid: false, upright: true },
  crawler: { w: 1, solid: false, upright: true },
  helmheap: { w: 1, solid: false, upright: true },
  stuckblade: { w: 1, solid: false, upright: true },
  stuckspear: { w: 1, solid: false, upright: true },
  stuckaxe: { w: 1, solid: false, upright: true },
  stuckarrows: { w: 1, solid: false, upright: true },
  stuckhelm: { w: 1, solid: false, upright: true },
  stuckshield: { w: 1, solid: false, upright: true },
  leanspears: { w: 2, solid: true },
  leanshield: { w: 2, solid: true },
  leanhammer: { w: 1, solid: true },
  brokenrack: { w: 2, solid: true },
  choppost: { w: 1, solid: true },
  dummy: { w: 1, solid: true },
  brokenblade: { w: 1, solid: false },
  brokenspear: { w: 1, solid: false },
  brokenaxe: { w: 1, solid: false },
  greatanvil: { w: 2, solid: true, light: 'torch', glow: 0xff7a2e, flame: 20 },
  sunkshelf: { w: 2, solid: true, tall: true },
  bareshelf: { w: 2, solid: true, tall: true },
  fallenshelf: { w: 3, solid: true },
  wardrobe: { w: 2, solid: true, tall: true },
  brokenchair: { w: 1, solid: true, breaks: true, empty: true },
  brokentable: { w: 2, solid: true },
  oldclock: { w: 1, solid: true, tall: true },
  sacks: { w: 2, solid: true },
  coveredchair: { w: 2, solid: true },
  webbed: { w: 1, solid: true, tall: true },
  potsherds: { w: 1, solid: false, upright: true },
  sandheap: { w: 1, solid: false },
  fallenbeams: { w: 1, solid: false },
  oldcarpet: { w: 2, solid: false },
  puddle: { w: 1, solid: false },
  bookcase: { w: 3, solid: true, tall: true },
  curios: { w: 3, solid: true, tall: true, light: 'small', flame: 22 },
  ladder: { w: 2, solid: true, tall: true },
  scrolls: { w: 2, solid: true, tall: true },
  lectern: { w: 2, solid: true },
  desk: { w: 3, solid: true, light: 'small', flame: 20 },
  candelabra: { w: 1, solid: true, light: 'torch', glow: 0xe8a93c, flame: 28 },
  globe: { w: 1, solid: true },
  books: { w: 1, solid: true, breaks: true },
  bookpile: { w: 1, solid: true, breaks: true, light: 'small', flame: 14 },
  openbook: { w: 1, solid: false },
  pages: { w: 1, solid: false },
  tombstone: { w: 1, solid: true },
  urns: { w: 2, solid: true, breaks: true },
  stubs: { w: 1, solid: false, upright: true },
  fence: { w: 2, solid: true },
  hive: { w: 2, solid: true, tall: true },
  stalk: { w: 1, solid: true, light: 'small', glow: 0x86d84a },
  cocoon: { w: 1, solid: true, breaks: true },
  eggs: { w: 1, solid: true, breaks: true },
  web: { w: 1, solid: false },
  roots: { w: 1, solid: true },
  mushrooms: { w: 1, solid: false, upright: true, light: 'small', glow: 0x86d84a },
  stoneface: { w: 2, solid: true },
  fern: { w: 1, solid: false, upright: true },
  stump: { w: 1, solid: true, breaks: true, empty: true },
  pod: { w: 1, solid: true, breaks: true },
  boneheap: { w: 1, solid: false, upright: true },
  beastheap: { w: 1, solid: false, upright: true },
  ribcage: { w: 1, solid: false, upright: true },
  fallen: { w: 1, solid: false, upright: true },
  giantskull: { w: 1, solid: false, upright: true },
  skulls: { w: 1, solid: false, upright: true },
  sporeskull: { w: 1, solid: false, upright: true, light: 'small', glow: 0x86d84a, flame: 12 },
  ribs: { w: 1, solid: false, upright: true },
  oldboot: { w: 1, solid: false, upright: true },
  spine: { w: 1, solid: false },
  gnawed: { w: 1, solid: false },
  bonenest: { w: 1, solid: false },
  wreck: { w: 2, solid: true, tall: true },
  crystal: { w: 1, solid: true, light: 'small', glow: 0x7c78ff },
  weeds: { w: 1, solid: false, upright: true },
  debris: { w: 1, solid: false },
  chains: { w: 1, solid: false },
  shards: { w: 1, solid: false, upright: true, light: 'small', glow: 0x7c78ff },
  drowned: { w: 1, solid: false },
  sunkangel: { w: 2, solid: true, tall: true },
  stonehand: { w: 1, solid: true, tall: true },
  kelp: { w: 1, solid: false, upright: true },
  shells: { w: 1, solid: false, upright: true },
  corals: { w: 1, solid: false, upright: true, light: 'small', glow: 0x5fb8e8 },
  handbell: { w: 1, solid: false, upright: true },
  smelter: { w: 2, solid: true, tall: true, light: 'torch', glow: 0xff7a2e, flame: 14 },
  claymould: { w: 2, solid: true, breaks: true, empty: true },
  crackedbell: { w: 2, solid: true },
  coalheap: { w: 2, solid: true, breaks: true },
  coalbarrow: { w: 2, solid: true, breaks: true },
  ingots: { w: 2, solid: true },
  toolrack: { w: 2, solid: true, tall: true },
  workbench: { w: 2, solid: true },
  gear: { w: 1, solid: true },
  chainhook: { w: 1, solid: false, upright: true, raised: 8 },
  waterbutt: { w: 1, solid: true, breaks: true },
  brokenmould: { w: 1, solid: false },
  floorhook: { w: 1, solid: false },
  floorhammer: { w: 1, solid: false },
  mouldhalf: { w: 1, solid: false },
  coals: { w: 1, solid: false },
  tongs: { w: 1, solid: false },
  oldladle: { w: 1, solid: false },
  looseingots: { w: 1, solid: false },
  coldslag: { w: 1, solid: false },
  swarf: { w: 1, solid: false },
  gloves: { w: 1, solid: false },
  apron: { w: 1, solid: false },
  coldbronze: { w: 1, solid: false },
  bellshards: { w: 1, solid: false },
  smallbell: { w: 1, solid: false },
  floorgear: { w: 1, solid: false },
  plank: { w: 1, solid: false },
  bellsketch: { w: 1, solid: false },
  spiltbucket: { w: 1, solid: false },
  bonehand: { w: 1, solid: false },
  trough: { w: 4, solid: true },
  bellrack: { w: 4, solid: true, tall: true },
  bellheap: { w: 2, solid: true },
  vat: { w: 3, solid: true, tall: true, light: 'torch', glow: 0xff8a3a, flame: 26 },
  vattable: { w: 2, solid: true },
  maiden: { w: 2, solid: true, tall: true },
  thorncandles: { w: 1, solid: true, light: 'torch', glow: 0xe07a4a, flame: 32 },
  bloodbowl: { w: 1, solid: true },
  irons: { w: 2, solid: false },
  handbanner: { w: 1, solid: true, tall: true },
  shopcrates: { w: 2, solid: true },
  grainsacks: { w: 2, solid: true },
  swordbarrel: { w: 1, solid: true },
  cheesetable: { w: 2, solid: true },
  coinscales: { w: 2, solid: false, upright: true, raised: 17 },
  coatrack: { w: 1, solid: true, tall: true },
  drawerbed: { w: 2, solid: true },
  noticeboard: { w: 2, solid: true, tall: true },
  coinjar: { w: 1, solid: false, upright: true, raised: 17 },
  shoplantern: { w: 1, solid: false, upright: true, raised: 15, light: 'torch', flame: 22 },
};

/**
 * Things that look different on every floor: their drawings, from the first floor down. Repeating a name raises its chance.
 * A whole statue throws a shadow and is cover from the Gaze, so the ruined ones are among the broken pillars.
 */
export const LOOKS: Partial<Record<PropKind, readonly (readonly string[])[]>> = {
  pillar: [['pillar'], ['pillar'], ['pillar'], ['ironpillar', 'ironpillar', 'pillar']],
  statue: [
    ['statue', 'statue-angel', 'statue-kneeling', 'statue-king', 'statue-veiled'],
    ['statue', 'statue-webbed', 'statue-rooted', 'statue-mushrooms', 'statue-eggs', 'statue-idol'],
    ['statue', 'statue-ringer', 'statue-deaf', 'statue-crystals'],
    ['statue-founder', 'statue-bellmaid', 'statue-bellhead'],
  ],
  broken: [
    ['broken', 'broken', 'ruin-angel', 'ruin-knight', 'ruin-king', 'ruin-ivy'],
    ['broken', 'broken', 'ruin-mushroom', 'ruin-nest'],
    ['broken', 'broken', 'ruin-crystals', 'ruin-sunk', 'ruin-feet'],
    ['broken', 'broken', 'ruin-hammer', 'ruin-melted'],
  ],
  rock: [
    ['rock', 'rock-2', 'rock-3', 'rock-ivy', 'rock-cobweb', 'rock-skull'],
    ['rock', 'rock-2', 'rock-3', 'rock-moss', 'rock-roots', 'rock-slime', 'rock-mushrooms'],
    ['rock', 'rock-2', 'rock-3', 'rock-barnacles', 'rock-algae', 'rock-chained'],
    ['rock', 'rock-2', 'rock-3', 'rock-slag', 'rock-slag', 'rock-rust', 'rock-rust'],
  ],
  // Crystals in a rock that can be blown up would promise loot, so these stones only lie around.
  rubble: [['rubble'], ['rubble'], ['rubble', 'rock-shards']],
  tombstone: [['tombstone', 'tombstone', 'gravecross']],
  mushrooms: [['mushrooms'], ['mushrooms', 'paleshrooms']],
};

/** Powder keg: hisses when hit, then explodes and hurts everyone, the hero included. Crushes rocks. */
export const KEG = { fuse: 0.65, radius: 46, damage: 36, playerDamage: 2 };
/** The bomb the hero drops; explodes just like a keg. */
export const BOMB = { fuse: 1.3, radius: 46, damage: 45, playerDamage: 2 };
export const START_BOMBS = 1;
/** Spikes: someone steps on the plate and they pop up a moment later. */
export const SPIKES = { delay: 0.5, up: 0.55, rest: 1, damage: 14, playerDamage: 1 };

/** Room theme: what stands on "o", ",", "MM" and "Y" tiles in the plans from world/rooms.ts. */
/** What stands in the rooms of a theme. landmark is two tiles wide, growth and idol one. */
export interface Theme { breakable: PropKind[]; floor: PropKind[]; landmark?: PropKind; growth?: PropKind; idol?: PropKind }

export type ThemeId = 'hall' | 'store' | 'library' | 'grimoire' | 'crypt' | 'shrine' | 'ruin'
  // The Nests
  | 'nest' | 'grove' | 'burrow' | 'overgrown'
  // Under the Bell
  | 'flood' | 'cavern' | 'chapel' | 'hold'
  // The Foundry
  | 'foundry' | 'smithy' | 'mouldyard' | 'belfry' | 'boilers';
export const THEMES: Record<ThemeId, Theme> = {
  hall: { breakable: ['barrel', 'jar'], floor: ['bones'] },
  store: { breakable: ['barrel', 'crate', 'crate'], floor: ['candles'] },
  library: { breakable: ['jar', 'crate'], floor: ['candles'] },
  grimoire: { breakable: ['books', 'books', 'bookpile'], floor: ['pages', 'pages', 'openbook'] },
  crypt: { breakable: ['jar'], floor: ['bones', 'bones', 'candles'] },
  shrine: { breakable: ['jar'], floor: ['candles'] },
  ruin: { breakable: ['jar', 'barrel'], floor: ['bones'] },
  nest: { breakable: ['cocoon', 'eggs', 'eggs'], floor: ['web', 'mushrooms'], landmark: 'hive', growth: 'stalk' },
  grove: { breakable: ['pod', 'pod', 'eggs'], floor: ['fern', 'fern', 'mushrooms'], landmark: 'stoneface', growth: 'stalk', idol: 'stump' },
  burrow: { breakable: ['cocoon', 'cocoon', 'eggs'], floor: ['web', 'web', 'bones'], landmark: 'hive', growth: 'roots', idol: 'stump' },
  overgrown: { breakable: ['jar', 'cocoon', 'pod'], floor: ['fern', 'web'], landmark: 'stoneface', growth: 'stalk', idol: 'stump' },
  flood: { breakable: ['barrel', 'crate', 'jar'], floor: ['weeds', 'debris'], landmark: 'wreck', growth: 'crystal', idol: 'stonehand' },
  cavern: { breakable: ['barrel', 'jar'], floor: ['shards', 'shards', 'corals', 'shells'], landmark: 'wreck', growth: 'crystal', idol: 'stonehand' },
  chapel: { breakable: ['jar', 'jar', 'crate'], floor: ['weeds', 'handbell', 'kelp'], landmark: 'sunkangel', growth: 'crystal', idol: 'stonehand' },
  hold: { breakable: ['barrel', 'crate', 'crate'], floor: ['chains', 'debris', 'shells'], landmark: 'wreck', growth: 'crystal', idol: 'stonehand' },
  foundry: { breakable: ['barrel', 'crate', 'waterbutt'], floor: ['coldslag', 'coldbronze', 'coals', 'brokenmould', 'floorhook', 'floorgear', 'spiltbucket'], landmark: 'smelter', growth: 'looseingots', idol: 'gear' },
  smithy: { breakable: ['waterbutt', 'waterbutt', 'crate'], floor: ['tongs', 'floorhammer', 'swarf', 'gloves', 'apron', 'brokenblade', 'brokenaxe'], landmark: 'workbench', growth: 'gear', idol: 'chainhook' },
  mouldyard: { breakable: ['jar', 'jar', 'waterbutt'], floor: ['brokenmould', 'mouldhalf', 'coldbronze', 'oldladle', 'bellsketch', 'bellshards'], landmark: 'claymould', growth: 'mouldhalf', idol: 'gear' },
  belfry: { breakable: ['crate', 'crate', 'barrel'], floor: ['chains', 'floorhook', 'candles', 'smallbell', 'bellshards', 'bellsketch'], landmark: 'crackedbell', growth: 'floorhook', idol: 'statue' },
  boilers: { breakable: ['barrel', 'waterbutt'], floor: ['coals', 'coals', 'chains', 'coldslag', 'plank', 'spiltbucket'], landmark: 'coalheap', growth: 'gear', idol: 'coals' },
};
/** Things that open like a chest. */
export const isChest = (kind: PropKind): boolean => kind === 'chest' || kind === 'strongbox' || kind === 'oddchest';

/** Room light: how many torches burn, how far the hero sees, how dense the fog is, how dark it is away from any light and how strongly flames glow. */
interface Light { torches: number; vision: number; fog: number; gloom: number; glow?: number }
const LIGHTS = {
  lit: { torches: 1, vision: 1, fog: 0.9, gloom: 1 },
  dark: { torches: 0, vision: 0.84, fog: 0.6, gloom: 1 },
  misty: { torches: 0.5, vision: 0.94, fog: 2.4, gloom: 1 },
  /** Boss arenas only: more visibility keeps the fight fair. */
  arena: { torches: 1, vision: 1.6, fog: 0.5, gloom: 1 },
  /** The arena with the bell: everything can be seen, although it is not a friendly place. */
  court: { torches: 1, vision: 1.6, fog: 0, gloom: 0.5 },
  /** Peaceful rooms such as the armory: nothing hides here. */
  calm: { torches: 1, vision: 1.6, fog: 0, gloom: 0.28 },
  /** Hidden rooms: no torches, only what glows by itself in a thin mist. */
  forgotten: { torches: 0, vision: 1.6, fog: 0.5, gloom: 0.42 },
  /** The rooms of the Witch and the Cleric: no fog and no torches, they have lights of their own. */
  still: { torches: 0, vision: 1.6, fog: 0, gloom: 0.42 },
  /** The Grimoire: there is a fight, but by the light of a hundred candles. */
  bright: { torches: 1, vision: 1.6, fog: 0, gloom: 0.06, glow: 2 },
};
export type Mood = keyof typeof LIGHTS;
export const MOODS: Record<Mood, Light> = LIGHTS;
