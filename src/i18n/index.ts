import type { ArtifactId } from '../data/artifacts';
import type { WeaponId } from '../data/weapons';
import { en, type Texts } from './en';
import { pl } from './pl';

/** To add a language, copy en.ts, translate it and list it here. */
export const LANGUAGES = { en: { name: 'English', texts: en }, pl: { name: 'Polski', texts: pl } } satisfies Record<string, { name: string; texts: Texts }>;
export type Language = keyof typeof LANGUAGES;

const KEY = 'slop-and-sorcery.language';

/** Texts in the current language. Read them when drawing: a copy kept from earlier would stay in the old language. */
export let T: Texts = en;
export let language: Language = 'en';

export function setLanguage(id: Language): void {
  language = id;
  T = LANGUAGES[id].texts;
  document.documentElement.lang = id;
  document.title = T.title;
  // Some browsers block storage for files opened from disk
  try { localStorage.setItem(KEY, id); } catch { /* the choice lasts until the page is closed */ }
}

/** Name and description of an artifact for the hero with this weapon. */
export function artifactText(id: ArtifactId, weapon: WeaponId): [name: string, about: string] {
  const [name, about] = T.artifacts[id];
  return [name, T.ownArtifacts[id]?.[weapon] ?? about];
}

export function loadLanguage(): void {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* English stays */ }
  setLanguage(saved !== null && saved in LANGUAGES ? saved as Language : 'en');
}
