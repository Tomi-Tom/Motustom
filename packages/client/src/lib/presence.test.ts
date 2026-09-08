// packages/client/src/lib/presence.test.ts
import { describe, expect, it } from 'vitest';

import { presenceLabel } from './presence.js';

describe('ce que dit l’absence de l’adversaire', () => {
  it('ne dit rien quand il est connecté', () => {
    expect(presenceLabel('Bob', true, null)).toBeNull();
  });

  it('annonce le retour, en secondes, quand il est parti', () => {
    expect(presenceLabel('Bob', false, 42_300)).toBe(
      'Bob a perdu la connexion — revient dans 43 s, sinon la partie tombe.',
    );
  });

  it('ne dit rien sans échéance connue, même déconnecté', () => {
    expect(presenceLabel('Bob', false, null)).toBeNull();
  });
});
