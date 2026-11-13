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

  it('ouvre une table d’un gros bouton rouge, collé au bas de l’écran au téléphone', () => {
    render(<Home initialCode="" />);
    expect(screen.getByRole('button', { name: /ouvrir une table/i })).toHaveClass('champignon', 'accueil__action');
  });

  it('dit le programme de la soirée, et ouvre les règles en fenêtre', async () => {
    const { default: userEvent } = await import('@testing-library/user-event');
    render(<Home initialCode="" />);
    expect(screen.getByText(/six lettres, six essais/i)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Les règles de la table' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Régler la table' }));
    expect(screen.getByRole('region', { name: 'Les règles de la table' })).toBeInTheDocument();
  });

  it('choisit la langue sur les cartons, un seul à la fois', async () => {
    const { default: userEvent } = await import('@testing-library/user-event');
    render(<Home initialCode="" />);
    await userEvent.click(screen.getByRole('button', { name: 'Deutsch' }));
    expect(screen.getByRole('button', { name: 'Deutsch' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Français' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('rejoint la table de l’invitation par le gros bouton', () => {
    render(<Home initialCode="KRTB" />);
    expect(screen.getByRole('button', { name: /rejoindre la table KRTB/i })).toBeInTheDocument();
  });
});
