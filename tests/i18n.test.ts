import { describe, expect, it } from 'vitest';
import { CATALOGUES, setLocale, t } from '@presentation/i18n';
import { en } from '@presentation/i18n/locales/en';
import { DAYS, RECIPES, UPGRADES } from '@domain/rules';

const holes = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '').sort();

describe('i18n', () => {
  it('ships the app’s 14 languages', () => {
    expect(Object.keys(CATALOGUES).sort()).toEqual(['ar', 'de', 'en', 'es', 'fr', 'hi', 'id', 'it', 'ja', 'ko', 'pt', 'ru', 'tr', 'zh']);
  });

  it('every language has every key, non-empty, with the same placeholders', () => {
    for (const [lang, cat] of Object.entries(CATALOGUES)) {
      for (const [key, value] of Object.entries(en)) {
        const v = (cat as Record<string, string>)[key];
        expect(v, `${lang} ${key}`).toBeTruthy();
        expect(holes(v ?? ''), `${lang} ${key}`).toEqual(holes(value));
      }
    }
  });

  it('every recipe, day and upgrade has its text', () => {
    for (const id of Object.keys(RECIPES)) expect(en).toHaveProperty(`recipe.${id}`);
    for (const d of DAYS) {
      expect(en).toHaveProperty(`day.${d.day}.title`);
      expect(en).toHaveProperty(`day.${d.day}.story`);
    }
    for (const u of UPGRADES) expect(en).toHaveProperty(`up.${u.id}.name`);
  });

  it('picks the language from a locale tag, falls back to English, fills placeholders', () => {
    setLocale('tr-TR');
    expect(t('btn.open', { n: 3 })).toBe('3. Günü Aç');
    setLocale('xx');
    expect(t('btn.open', { n: 3 })).toBe('Open Day 3');
    expect(t('no.such.key')).toBe('no.such.key');
  });
});
