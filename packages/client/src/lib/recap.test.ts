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
    expect(lignes[0]).toBe('Manche 1 — PROMIS, gagnée, trouvé en 3 essais.');
    expect(lignes[1]).toBe('Manche 2 — LABEL, perdue, non trouvé.');
  });

  it('accorde le singulier sur un seul essai', () => {
    expect(recapLines([{ word: 'MOTUS', winner: 0, mySolvedIn: 1 }], 0)[0]).toBe(
      'Manche 1 — MOTUS, gagnée, trouvé en 1 essai.',
    );
  });

  it('dit « nulle » quand l’autre a égalisé en riposte, même si l’on a trouvé, et dit pourquoi', () => {
    expect(recapLines([{ word: 'BALADE', winner: null, mySolvedIn: 2 }], 0)[0]).toBe(
      'Manche 1 — BALADE, trouvé en 2 essais. Manche nulle : la riposte a égalisé, le point ne va à personne.',
    );
  });

  it('dit pourquoi une manche est nulle quand personne n’a trouvé', () => {
    expect(recapLines([{ word: 'BALADE', winner: null, mySolvedIn: null }], 1)[0]).toBe(
      'Manche 1 — BALADE, non trouvé. Manche nulle : personne n’a trouvé, le point ne va à personne.',
    );
  });

  it('lit l’issue vue du siège : la même manche est gagnée pour l’un, perdue pour l’autre', () => {
    const manches = [{ word: 'MOTUS', winner: 1, mySolvedIn: null }];
    expect(recapLines(manches, 1)[0]).toContain('gagnée');
    expect(recapLines(manches, 0)[0]).toContain('perdue');
  });
});
