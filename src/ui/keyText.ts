import type Phaser from 'phaser';
import { codeOf, codesOf, isAction, type Action } from '../core/bindings';
import { onSteering, steering, type Scheme } from '../core/controls';
import { buttonFor, buttonName, buttonThat, isButton, type Place } from '../core/pad';
import { T } from '../i18n';

/** Names in the texts that differ from the codes of their keys. Pairs of keys stand for a direction. */
const CODES: Record<string, string> = { Enter: 'Enter', Esc: 'Escape', Space: 'Space', Tab: 'Tab' };
const PAIRS = ['WS', 'AD'];
/** Four keys that belong together: "{move}" and "{aim}" in the texts. */
const FOURS: Record<string, readonly Action[]> = { move: ['up', 'left', 'down', 'right'], aim: ['aimUp', 'aimLeft', 'aimDown', 'aimRight'] };

/** Keys that are the same in every language. */
const SIGNS: Record<string, string> = {
  Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', IntlBackslash: '\\', Minus: '-', Equal: '=', Backquote: '`',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
};
const SHORT: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift', PageUp: 'PgUp', PageDown: 'PgDn', Insert: 'Ins', Delete: 'Del', Backspace: 'Bksp' };

/** The name of a key or of a button of the mouse. short: for places with room for a few letters only. */
export function nameOf(code: string, short = false): string {
  return (short && (T.keys.short[code] ?? SHORT[code])) || (T.keys.names[code] ?? SIGNS[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num '));
}

/** All keys of an action, such as "C / Right button". */
export const namesOf = (action: Action, way: Scheme): string => codesOf(action, way).map((code) => nameOf(code)).join(' / ');

function four(actions: readonly Action[]): string {
  const codes = actions.map((action) => codeOf(action));
  if (codes.every((code) => code.startsWith('Arrow'))) return T.keys.arrows;
  const names = codes.map((code) => nameOf(code, true));
  return names.join(names.every((name) => name.length === 1) ? '' : ' ');
}

/**
 * Texts name keys in braces: "{use}: take" for what the player may move to another key, "{Enter}: choose" for the keys of windows, which stay
 * where they are. Every such text goes through here before it is shown, because the names depend on the language, on the settings
 * and on what the player holds. On a gamepad the same key has another button in every place.
 */
export function keyed(text: string, place: Place = 'game', short = false): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (key === 'pick') return keyed(T.keys.pick[steering()], place);
    if (isButton(key)) return buttonName(key);
    if (FOURS[key]) return four(FOURS[key]);
    if (isAction(key)) return steering() === 'pad' ? buttonThat(key) : nameOf(codeOf(key), short);
    const onPad = steering() !== 'pad' ? null : PAIRS.includes(key) ? T.keys.stick : buttonFor(CODES[key] ?? `Key${key}`, place);
    return onPad ?? T.keys.names[key] ?? key;
  });
}

/** Keeps a label up to date when the player takes up something else. The text is asked for again each time. */
export function follow<L extends Phaser.GameObjects.Text>(label: L, text: () => string): L {
  const write = () => { label.setText(text()); };
  write();
  label.once('destroy', onSteering(write));
  return label;
}
