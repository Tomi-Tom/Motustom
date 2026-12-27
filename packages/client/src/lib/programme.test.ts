import { describe, expect, it } from 'vitest';

import { DEFAULT_OPTIONS, type RoomOptions } from '@motustom/engine';

import { programmeCourt } from './programme.js';

const options = (o: Partial<RoomOptions>): RoomOptions => ({ ...DEFAULT_OPTIONS, ...o });

describe('le programme court du téléphone', () => {
  it('tient la règle en une ligne', () => {
    expect(programmeCourt(options({ length: 6, tries: 6, clockSec: 90, rounds: 3 }))).toBe(
      '6 lettres, 6 essais, 90 s, au meilleur des 3',
    );
  });

  it('dit la fourchette du chrono quand la longueur varie', () => {
    expect(programmeCourt(options({ length: null, tries: 8, clockSec: 90, rounds: 1 }))).toBe(
      '5 à 9 lettres, 8 essais, 90 à 120 s, une manche',
    );
  });

  it('dit quand il n’y a pas de chrono', () => {
    expect(programmeCourt(options({ length: 5, clockSec: 0 }))).toContain('sans chrono');
  });
});
