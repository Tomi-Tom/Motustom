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
});
