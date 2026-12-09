import { ar } from '@presentation/i18n/locales/ar';
import { de } from '@presentation/i18n/locales/de';
import { en, type Key } from '@presentation/i18n/locales/en';
import { es } from '@presentation/i18n/locales/es';
import { fr } from '@presentation/i18n/locales/fr';
import { hi } from '@presentation/i18n/locales/hi';
import { id } from '@presentation/i18n/locales/id';
import { it } from '@presentation/i18n/locales/it';
import { ja } from '@presentation/i18n/locales/ja';
import { ko } from '@presentation/i18n/locales/ko';
import { pt } from '@presentation/i18n/locales/pt';
import { ru } from '@presentation/i18n/locales/ru';
import { tr } from '@presentation/i18n/locales/tr';
import { zh } from '@presentation/i18n/locales/zh';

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

export const t = (key: string, vars?: Readonly<Record<string, string | number>>): string => {
  const raw = (CATALOGUES[lang] as Record<string, string> | undefined)?.[key] ?? (en as Record<string, string>)[key] ?? key;
  return vars === undefined ? raw : raw.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
};
