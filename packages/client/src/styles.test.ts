/**
 * L'identité « Le Grand Loto », vérifiée sur les feuilles elles-mêmes.
 *
 * Une couleur ou une police se lit en CSS, pas dans un DOM rendu : jsdom
 * n'applique pas Tailwind et ne charge aucune fonte. Le test lit donc les
 * fichiers, ce qui suffit à empêcher une valeur de retomber en douce.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

// Chemin depuis la racine du paquet, et non `import.meta.url` : sous jsdom
// l'URL du module est en `http:`, et `fileURLToPath` la refuse.
const css = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8');
const loto = readFileSync(resolve(process.cwd(), 'src/loto/loto.css'), 'utf8');
const main = readFileSync(resolve(process.cwd(), 'src/main.tsx'), 'utf8');
const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

describe('l’identité « Le Grand Loto »', () => {
  it('porte la palette de la direction retenue', () => {
    expect(css).toMatch(/--color-mur:\s*#9DBFAF/i);
    expect(css).toMatch(/--color-soubassement:\s*#3E6B5A/i);
    expect(css).toMatch(/--color-tableau:\s*#221E1B/i);
    expect(css).toMatch(/--color-opale:\s*#EDE6D2/i);
    expect(css).toMatch(/--color-place:\s*#E3372A/i);
    expect(css).toMatch(/--color-ailleurs:\s*#F4C431/i);
  });

  it('sert ses quatre polices avec le jeu, en latin seulement', () => {
    for (const police of ['big-shoulders-stencil-display', 'shrikhand', 'kalam', 'barlow-semi-condensed']) {
      expect(main).toMatch(new RegExp(`@fontsource/${police}/latin-\\d00`));
    }
    expect(main).not.toMatch(/fonts\.googleapis|latin-ext|vietnamese/);
    expect(css).toMatch(/\.case\s*\{[^}]*font-family:\s*var\(--font-pochoir\)/s);
  });

  it('allume chaque case à son tour, sans rien montrer avant', () => {
    expect(css).toMatch(/@keyframes allume/);
    // La lampe et l'anneau partent au départ de leur propre case.
    expect(css).toMatch(/\.case--revele \.case__fond,\s*\.case--revele \.anneau\s*\{[^}]*var\(--depart/s);
    // `both` : avant son départ, la lampe est éteinte.
    // La durée est celle que pose `Grid.tsx` (`--allumage`, réglée sur le
    // moteur pour que la ligne dure exactement `revealMs`).
    expect(css).toMatch(/animation: allume var\(--allumage, 250ms\) steps\(1, end\) var\(--depart, 0ms\) both/);
  });

  it('ne laisse aucun clic au plein écran « Mot ! »', () => {
    expect(loto).toMatch(/\.mot,\s*\.mot \*\s*\{\s*pointer-events: none !important;/);
    expect(loto).toMatch(/\.mot\[data-reduit\][^{]*\{\s*animation: none !important;/);
  });

  it('peint la barre du navigateur du vert d’eau du mur', () => {
    const mur = /--color-mur:\s*(#[0-9A-Fa-f]{6})/.exec(css)?.[1];
    expect(mur).toBeDefined();
    expect(html).toMatch(new RegExp(`<meta name="theme-color" content="${String(mur)}"\\s*/>`, 'i'));
  });
});
