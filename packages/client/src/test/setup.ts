/**
 * Le socle jsdom : matchers étendus, et un nettoyage systématique entre deux
 * tests. Sans le second, un composant monté par un test reste dans le DOM du
 * suivant, et `getByRole` se met à trouver deux boutons « Valider ».
 */
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

afterEach(() => {
  cleanup();
});
