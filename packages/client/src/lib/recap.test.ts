import { describe, expect, it } from 'vitest';

import { recapLines } from './recap.js';

describe('le récapitulatif de fin de partie', () => {
  it('donne une ligne par manche, avec le nombre d’essais', () => {
    const lignes = recapLines(
      [
        { word: 'PROMIS', winner: 0, mySolvedIn: 3 },
        { word: 'LABEL', winner: 1, mySolvedIn: null },
      ],
      0,
    );
    expect(lignes[0]).toBe('Manche 1 — PROMIS, trouvé en 3 essais.');
    expect(lignes[1]).toBe('Manche 2 — LABEL, non trouvé.');
  });

  it('accorde le singulier sur un seul essai', () => {
    expect(recapLines([{ word: 'MOTUS', winner: 0, mySolvedIn: 1 }], 0)[0]).toBe(
      'Manche 1 — MOTUS, trouvé en 1 essai.',
    );
  });
});
