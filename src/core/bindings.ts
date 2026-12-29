import { SCHEMES, scheme, tell, type Scheme } from './controls';

/**
 * Which key does what in the game itself. Each way of playing has its own set, the player may change every key of it,
 * and the changes are remembered between visits. Windows and menus keep their own keys, and Esc always pauses.
 * Codes name the place on the keyboard, such as KeyW; the buttons of the mouse are Mouse0, Mouse1 and so on.
 */
const COMMON = { dodge: 'Space', spell1: 'KeyQ', spell2: 'KeyE', spell3: 'KeyC', use: 'KeyF', bomb: 'KeyR', map: 'Tab', pause: 'KeyP', sound: 'KeyM', volume: 'KeyV', screen: 'KeyO' };
const WALK = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' };
const DEFAULTS = {
  mouse: { ...WALK, attack: 'Mouse0', ...COMMON },
  arrows: { ...WALK, aimUp: 'ArrowUp', aimDown: 'ArrowDown', aimLeft: 'ArrowLeft', aimRight: 'ArrowRight', ...COMMON },
} satisfies Record<Scheme, Record<string, string>>;

export type Action = keyof (typeof DEFAULTS)['mouse'] | keyof (typeof DEFAULTS)['arrows'];
type Keys = Partial<Record<Action, string>>;

/** Works next to the chosen key until something else wants it. */
const SPARE: Keys = { spell3: 'Mouse2' };
/** Keys that make sense in a game. Esc, the function keys and those that call the system or the browser are left to them. */
const FIT = /^(Key[A-Z]|Digit\d|Numpad\w+|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space|Tab|Enter|Backspace|Insert|Delete|Home|End|Page(Up|Down)|Comma|Period|Slash|Semicolon|Quote|Bracket(Left|Right)|(Intl)?Backslash|Minus|Equal|Backquote|Mouse[0-4])$/;

const STORE = 'slop-and-sorcery.keys';
export const actionsOf = (way: Scheme): Action[] => Object.keys(DEFAULTS[way]) as Action[];
export const canBind = (code: string): boolean => FIT.test(code);
export const isAction = (name: string): name is Action => SCHEMES.some((way) => name in DEFAULTS[way]);

const load = (way: Scheme): Keys => {
  const keys: Keys = { ...DEFAULTS[way] };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? '{}')[way] ?? {};
    for (const action of actionsOf(way)) if (typeof saved[action] === 'string' && canBind(saved[action])) keys[action] = saved[action];
  } catch { /* the usual keys stay */ }
  // Two actions on one key would mean that one of them is lost
  return new Set(Object.values(keys)).size === actionsOf(way).length ? keys : { ...DEFAULTS[way] };
};
const bound: Record<Scheme, Keys> = { mouse: load('mouse'), arrows: load('arrows') };

function keep(): void {
  const changed = Object.fromEntries(SCHEMES.map((way) => [way, Object.fromEntries(Object.entries(bound[way]).filter(([action, code]) => (DEFAULTS[way] as Keys)[action as Action] !== code))]));
  // Some browsers block storage for files opened from disk
  try { localStorage.setItem(STORE, JSON.stringify(changed)); } catch { /* the choice lasts until the page is closed */ }
  tell();
}

/** The key of an action; an empty text if this way of playing does not have it. */
export const codeOf = (action: Action, way = scheme()): string => bound[way][action] ?? '';
/** What a key does; null if nothing. */
export const actionOf = (code: string, way = scheme()): Action | null => actionsOf(way).find((action) => bound[way][action] === code) ?? null;
/** All keys of an action, with the spare one while it is free. */
export function codesOf(action: Action, way = scheme()): string[] {
  const spare = SPARE[action];
  return [codeOf(action, way), ...(spare && !actionOf(spare, way) ? [spare] : [])];
}

/** Gives an action another key. Whatever had that key before gets the old one, so nothing is ever left without a key. */
export function bind(way: Scheme, action: Action, code: string): void {
  if (!canBind(code)) return;
  const other = actionOf(code, way);
  if (other) bound[way][other] = bound[way][action];
  bound[way][action] = code;
  keep();
}

export const isChanged = (way: Scheme): boolean => actionsOf(way).some((action) => bound[way][action] !== (DEFAULTS[way] as Keys)[action]);
export function restoreKeys(way: Scheme): void {
  bound[way] = { ...DEFAULTS[way] };
  keep();
}
