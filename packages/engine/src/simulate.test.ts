import { describe, expect, it } from 'vitest';

import { simulateDuel } from './simulate.js';
import { DEFAULT_OPTIONS } from './types.js';
import { acceptedWords, pickableWords } from './words.js';

describe('le rythme d’un duel aux réglages par défaut', () => {
  it('dure entre 45 secondes et 5 minutes en moyenne, au niveau correct', async () => {
    const length = DEFAULT_OPTIONS.length ?? 6;
    const pool = await pickableWords(DEFAULT_OPTIONS.lang, length);
    const accepted = await acceptedWords(DEFAULT_OPTIONS.lang, length);

    const seeds = Array.from({ length: 40 }, (_, i) => i * 97 + 11);
    const durations = seeds.map((seed) => simulateDuel(seed, 'correct', DEFAULT_OPTIONS, pool, accepted).ms);
    const average = durations.reduce((a, b) => a + b, 0) / durations.length;

    // Cible retenue (docs/refonte/plans/motustom.md, partie 4) : un duel de
    // mots se joue entre une pause café et un trajet de bus, pas moins, pas
    // une soirée. La mesure confirme les réglages actuels — pas de
    // changement à `DEFAULT_OPTIONS`.
    expect(average).toBeGreaterThan(45_000);
    expect(average).toBeLessThan(5 * 60_000);
  });
});
