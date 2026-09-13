/**
 * L'identité, vérifiée sur la feuille elle-même.
 *
 * Une couleur ou une police se lit en CSS, pas dans un DOM rendu : jsdom
 * n'applique pas Tailwind et ne charge aucune fonte. Le test lit donc le
 * fichier, ce qui suffit à empêcher une valeur de retomber en douce à
 * l'ancienne palette.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

// Chemin depuis la racine du paquet, et non `import.meta.url` : sous jsdom
// l'URL du module est en `http:`, et `fileURLToPath` la refuse.
const css = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8');

describe('l’identité « le plateau, à 20 h 05 »', () => {
  it('porte les six couleurs de la direction retenue (audit, section D)', () => {
    expect(css).toMatch(/--color-nuit:\s*#0A1230/i);
    expect(css).toMatch(/--color-case:\s*#132A6B/i);
    expect(css).toMatch(/--color-place:\s*#E0332B/i);
    expect(css).toMatch(/--color-ailleurs:\s*#F5C518/i);
    expect(css).toMatch(/--color-craie:\s*#F2EFE6/i);
    expect(css).toMatch(/--color-acier:\s*#8A93A8/i);
  });
});
