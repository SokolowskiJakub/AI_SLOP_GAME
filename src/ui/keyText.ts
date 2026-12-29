import type Phaser from 'phaser';
import { onSteering, steering } from '../core/controls';
import { buttonFor, buttonName, isButton, type Place } from '../core/pad';
import { T } from '../i18n';

/** Names in the texts that differ from the codes of their keys. Pairs of keys stand for a direction. */
const CODES: Record<string, string> = { Enter: 'Enter', Esc: 'Escape', Space: 'Space', Tab: 'Tab' };
const PAIRS = ['WS', 'AD'];

/**
 * Texts name keys in braces, such as "{F}: take", because the name depends on the language and on what the player holds.
 * Every such text goes through here before it is shown. On a gamepad the same key has another button in every place.
 */
export function keyed(text: string, place: Place = 'game'): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (key === 'pick') return keyed(T.keys.pick[steering()], place);
    if (isButton(key)) return buttonName(key);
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
