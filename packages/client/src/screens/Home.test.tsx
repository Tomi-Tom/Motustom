// packages/client/src/screens/Home.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Sans ce mock, `Home.tsx` → `lib/actions.ts` → `lib/socket.ts` ouvre une
// vraie connexion Socket.IO au chargement du module (voir `Duel.test.tsx`).
vi.mock('../lib/socket.js', () => ({
  socket: { on: vi.fn(), off: vi.fn(), connected: true },
  request: vi.fn(),
  RequestError: class RequestError extends Error {},
  ACK_TIMEOUT_MS: 8000,
}));

const { Home } = await import('./Home.js');

describe('l’accueil renvoie vers l’arcade avec le bon identifiant', () => {
  afterEach(cleanup);

  it('porte le lien de la cartouche TBP-007', () => {
    render(<Home initialCode="" />);
    const lien = screen.getByRole('link', { name: /arcade/i });
    expect(lien).toHaveAttribute('href', expect.stringContaining('TBP-007'));
  });

  it('replie les réglages derrière un résumé, et colle le bouton d’action en bas', () => {
    render(<Home initialCode="" />);
    const resume = screen.getByText('Régler la table');
    expect(resume.closest('details')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ouvrir la table/i })).toHaveClass('accueil__action');
  });
  /**
   * Le `<details>` fermé garde son contenu masqué quelle que soit la valeur de
   * `display` qu'on lui donne : le navigateur masque l'intérieur par son
   * propre `::details-content`, que `display: contents` sur le `<details>`
   * n'atteint pas. Or la feuille efface aussi le résumé au-dessus de 640 px —
   * donc, sans état initial, les réglages sont à la fois invisibles et
   * inatteignables sur un écran large : plus de langue, plus de longueur,
   * plus de règles de maison.
   */
  it('déplie les réglages d’emblée sur un écran large, où le résumé est effacé', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('640'),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }));
    render(<Home initialCode="" />);
    expect(screen.getByText('Régler la table').closest('details')).toHaveAttribute('open');
    vi.unstubAllGlobals();
  });

  it('les laisse repliés au téléphone, où le résumé sert de poignée', () => {
    render(<Home initialCode="" />);
    expect(screen.getByText('Régler la table').closest('details')).not.toHaveAttribute('open');
  });
});
