/**
 * Les dictionnaires, sur les invariants qui ne pardonnent pas.
 *
 * Le générateur est un script lancé à la main, jamais rejoué en intégration :
 * si l'un des vingt-cinq fichiers sort de travers, rien ne le dit avant qu'un
 * joueur ne tombe dessus. Ces tests-là sont donc la seule barrière.
 */

import { describe, expect, it } from 'vitest';

import { createSeededRng } from './rng.js';
import { LANGS, LENGTHS } from './types.js';
import { acceptedWords, drawWord, normalizeGuess, pickableWords } from './words.js';

describe('normalizeGuess', () => {
  it('R12 — dépouille les accents et met en majuscules', () => {
    expect(normalizeGuess('été')).toBe('ETE');
    expect(normalizeGuess('Français')).toBe('FRANCAIS');
    expect(normalizeGuess('MAÑANA')).toBe('MANANA');
    expect(normalizeGuess('perché')).toBe('PERCHE');
  });

  it('R13 — le ß allemand devient SS, et le mot s’allonge', () => {
    expect(normalizeGuess('straße')).toBe('STRASSE');
    expect(normalizeGuess('straße')).toHaveLength(7);
  });

  it('jette tout ce qui n’est pas une lettre', () => {
    expect(normalizeGuess("  s a l u t 3 !")).toBe('SALUT');
    expect(normalizeGuess('')).toBe('');
  });
});

describe('les vingt-cinq dictionnaires', () => {
  for (const lang of LANGS) {
    for (const length of LENGTHS) {
      it(`${lang}/${String(length)} — existe, et tous ses mots ont la bonne longueur`, async () => {
        const accepted = await acceptedWords(lang, length);
        const picks = await pickableWords(lang, length);

        expect(accepted.size).toBeGreaterThan(500);
        expect(picks.length).toBeGreaterThan(200);

        for (const word of picks) {
          expect(word).toHaveLength(length);
          expect(word).toMatch(/^[A-Z]+$/);
        }
      });

      it(`${lang}/${String(length)} — R21 : tout mot tirable est acceptable`, async () => {
        // L'invariant qui compte. Un mot tiré mais absent de la liste acceptée
        // serait impossible à valider : le joueur le trouverait, le taperait, et
        // le jeu lui répondrait qu'il n'existe pas.
        const accepted = await acceptedWords(lang, length);
        const picks = await pickableWords(lang, length);
        const orphans = picks.filter((word) => !accepted.has(word));
        expect(orphans).toEqual([]);
      });
    }
  }
});

describe('drawWord', () => {
  it('R132 — la même graine tire le même mot', async () => {
    const a = await drawWord('fr', 6, createSeededRng(1234));
    const b = await drawWord('fr', 6, createSeededRng(1234));
    expect(a).toBe(b);
  });

  it('tire des mots variés, et tous acceptables', async () => {
    const rng = createSeededRng(7);
    const accepted = await acceptedWords('fr', 6);
    const drawn = new Set<string>();
    for (let i = 0; i < 60; i += 1) {
      const word = await drawWord('fr', 6, rng);
      expect(accepted.has(word)).toBe(true);
      drawn.add(word);
    }
    // Soixante tirages dans mille deux cents mots : tomber deux fois sur le même
    // est possible, en obtenir moins de quarante distincts ne l'est pas.
    expect(drawn.size).toBeGreaterThan(40);
  });
});
