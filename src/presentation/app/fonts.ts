// Every Baloo 2 subset (Latin, Latin-ext, Vietnamese, Devanagari); the browser fetches only the ones
// a language uses (unicode-range). Cyrillic, Arabic and CJK fall back to the system font.
import '@fontsource/baloo-2/800.css';
import '@fontsource/baloo-2/700.css';

/** Imported first by main.ts: the font is ready before any card is drawn. */
await document.fonts.load('800 20px "Baloo 2"', 'Aşğıçöüé अ').catch(() => undefined);
