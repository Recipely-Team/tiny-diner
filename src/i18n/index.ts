import { ar } from './locales/ar';
import { de } from './locales/de';
import { en, type Key } from './locales/en';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { hi } from './locales/hi';
import { id } from './locales/id';
import { it } from './locales/it';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { pt } from './locales/pt';
import { ru } from './locales/ru';
import { tr } from './locales/tr';
import { zh } from './locales/zh';

/**
 * The game's text in the app's 14 languages.
 *
 * - The language comes from the Recipely launch message (`locale`), else the browser's language;
 *   anything else falls back to English.
 * - `t('key', { n: 3 })` fills `{n}`; content keys are built from ids (`recipe.${id}`), so an
 *   unknown key falls back to English, then to the key itself.
 */
export const CATALOGUES: Readonly<Record<string, Readonly<Record<Key, string>>>> = { en, tr, es, pt, fr, de, it, ru, id, ar, hi, zh, ja, ko };

const pick = (locale: string | undefined): string => {
  const base = (locale ?? '').toLowerCase().split(/[-_]/)[0] ?? '';
  return base in CATALOGUES ? base : 'en';
};

let lang = pick(typeof navigator === 'undefined' ? 'en' : navigator.language);

/** Switches the language; returns true when it changed (callers re-render their screen). */
export const setLocale = (locale: string | undefined): boolean => {
  const next = pick(locale);
  if (next === lang) return false;
  lang = next;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
  }
  return true;
};

export const locale = (): string => lang;

export const t = (key: Key | string, vars?: Readonly<Record<string, string | number>>): string => {
  const raw = (CATALOGUES[lang] as Record<string, string> | undefined)?.[key] ?? (en as Record<string, string>)[key] ?? key;
  return vars === undefined ? raw : raw.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
};
