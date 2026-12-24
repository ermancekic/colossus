import { useSyncExternalStore } from 'react';
import { persistent } from '../game/persistent';
import { de } from './de';
import { en } from './en';

export type { AlertFacts, EventTexts } from './de';
export { GOODS, type Formats, type Goods } from './format';

/** German is the original. The type makes sure that English lacks nothing. */
export type Texts = typeof de;

export const languages = { de, en } satisfies Record<string, Texts>;
export type Language = keyof typeof languages;

const preferred = (): Language => (navigator.language.startsWith('de') ? 'de' : 'en');
export const language = persistent<Language>('colossus-language', preferred());

/** Texts in the chosen language. */
export const useTexts = (): Texts => languages[useSyncExternalStore(language.subscribe, language.get)];
