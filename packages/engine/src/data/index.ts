/**
 * Où trouver chaque dictionnaire.
 *
 * Généré par tools/build-dictionaries.mjs. Ne pas modifier à la main.
 *
 * Chaque entrée est un import dynamique écrit en clair, pour que le bundler
 * l'emporte. Rien n'est chargé tant qu'une table n'a pas demandé sa langue :
 * charger les cinq langues au démarrage coûterait plusieurs mégaoctets pour
 * une partie qui n'en emploie qu'une.
 */

export type Loader = () => Promise<{ default: string }>;

export const ACCEPTED: Record<string, Loader> = {
  'fr5': () => import('./fr5.js'),
  'fr6': () => import('./fr6.js'),
  'fr7': () => import('./fr7.js'),
  'fr8': () => import('./fr8.js'),
  'fr9': () => import('./fr9.js'),
  'en5': () => import('./en5.js'),
  'en6': () => import('./en6.js'),
  'en7': () => import('./en7.js'),
  'en8': () => import('./en8.js'),
  'en9': () => import('./en9.js'),
  'es5': () => import('./es5.js'),
  'es6': () => import('./es6.js'),
  'es7': () => import('./es7.js'),
  'es8': () => import('./es8.js'),
  'es9': () => import('./es9.js'),
  'it5': () => import('./it5.js'),
  'it6': () => import('./it6.js'),
  'it7': () => import('./it7.js'),
  'it8': () => import('./it8.js'),
  'it9': () => import('./it9.js'),
  'de5': () => import('./de5.js'),
  'de6': () => import('./de6.js'),
  'de7': () => import('./de7.js'),
  'de8': () => import('./de8.js'),
  'de9': () => import('./de9.js'),
};

export const PICKS: Record<string, Loader> = {
  'fr5': () => import('./fr5p.js'),
  'fr6': () => import('./fr6p.js'),
  'fr7': () => import('./fr7p.js'),
  'fr8': () => import('./fr8p.js'),
  'fr9': () => import('./fr9p.js'),
  'en5': () => import('./en5p.js'),
  'en6': () => import('./en6p.js'),
  'en7': () => import('./en7p.js'),
  'en8': () => import('./en8p.js'),
  'en9': () => import('./en9p.js'),
  'es5': () => import('./es5p.js'),
  'es6': () => import('./es6p.js'),
  'es7': () => import('./es7p.js'),
  'es8': () => import('./es8p.js'),
  'es9': () => import('./es9p.js'),
  'it5': () => import('./it5p.js'),
  'it6': () => import('./it6p.js'),
  'it7': () => import('./it7p.js'),
  'it8': () => import('./it8p.js'),
  'it9': () => import('./it9p.js'),
  'de5': () => import('./de5p.js'),
  'de6': () => import('./de6p.js'),
  'de7': () => import('./de7p.js'),
  'de8': () => import('./de8p.js'),
  'de9': () => import('./de9p.js'),
};

export const COMMON: Record<string, Loader> = {
  'fr5': () => import('./fr5c.js'),
  'fr6': () => import('./fr6c.js'),
  'fr7': () => import('./fr7c.js'),
  'fr8': () => import('./fr8c.js'),
  'fr9': () => import('./fr9c.js'),
  'en5': () => import('./en5c.js'),
  'en6': () => import('./en6c.js'),
  'en7': () => import('./en7c.js'),
  'en8': () => import('./en8c.js'),
  'en9': () => import('./en9c.js'),
  'es5': () => import('./es5c.js'),
  'es6': () => import('./es6c.js'),
  'es7': () => import('./es7c.js'),
  'es8': () => import('./es8c.js'),
  'es9': () => import('./es9c.js'),
  'it5': () => import('./it5c.js'),
  'it6': () => import('./it6c.js'),
  'it7': () => import('./it7c.js'),
  'it8': () => import('./it8c.js'),
  'it9': () => import('./it9c.js'),
  'de5': () => import('./de5c.js'),
  'de6': () => import('./de6c.js'),
  'de7': () => import('./de7c.js'),
  'de8': () => import('./de8c.js'),
  'de9': () => import('./de9c.js'),
};
