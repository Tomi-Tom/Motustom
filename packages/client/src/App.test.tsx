// packages/client/src/App.test.tsx
/**
 * La reprise de place après une coupure réseau (audit P1-3).
 *
 * Le socket se rouvrait tout seul, mais le client ne renvoyait jamais
 * `room:join` : le serveur ne savait plus qui il était, l'écran restait figé
 * et le forfait tombait 60 s plus tard.
 */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

type Handler = (payload?: unknown) => void;
const handlers = new Map<string, Set<Handler>>();
const fakeSocket = {
  connected: false,
  on: (event: string, handler: Handler) => {
    const set = handlers.get(event) ?? new Set<Handler>();
    set.add(handler);
    handlers.set(event, set);
  },
  off: (event: string, handler: Handler) => {
    handlers.get(event)?.delete(handler);
  },
};
function fire(event: string, payload?: unknown): void {
  for (const handler of handlers.get(event) ?? []) handler(payload);
}

const request = vi.fn((_event: string, payload: { code?: string }) =>
  Promise.resolve({ code: payload.code ?? 'ABCD', playerId: 'p1', token: 'jeton-tom' }),
);

vi.mock('./lib/socket.js', () => ({
  socket: fakeSocket,
  request,
  RequestError: class RequestError extends Error {},
  ACK_TIMEOUT_MS: 8000,
}));
// Les écrans ne servent à rien ici, et ils ont leurs propres tests.
vi.mock('./screens/Home.js', () => ({ Home: () => null }));
vi.mock('./screens/Lobby.js', () => ({ Lobby: () => null }));
vi.mock('./screens/Duel.js', () => ({ Duel: () => null }));

const { default: App } = await import('./App.js');
const { useStore } = await import('./lib/store.js');

afterEach(() => {
  cleanup();
  handlers.clear();
  request.mockClear();
  window.localStorage.clear();
});

const ROOM = {
  code: 'ABCD',
  status: 'playing' as const,
  options: {} as never,
  hostId: 'p1',
  players: [],
  reconnectGraceMs: 60_000,
  deadlines: [null, null],
};

describe('la coupure réseau', () => {
  it('connect → disconnect → connect : le client reprend sa place avec son jeton', async () => {
    window.localStorage.setItem('motustom.name', 'Tom');
    window.localStorage.setItem('motustom.token.ABCD', 'jeton-tom');
    window.location.hash = '#/t/ABCD';
    useStore.setState({ room: ROOM, playerId: 'p1', connected: true, dejaConnecte: true });
    render(<App />);
    request.mockClear();

    act(() => fire('disconnect'));
    expect(useStore.getState().connected).toBe(false);
    await act(async () => {
      fire('connect');
      await Promise.resolve();
    });

    expect(request).toHaveBeenCalledWith('room:join', { code: 'ABCD', name: 'Tom', token: 'jeton-tom' });
    expect(useStore.getState().connected).toBe(true);
  });

  it('sans jeton sur cette machine, rien à reprendre', async () => {
    window.location.hash = '#/t/ABCD';
    useStore.setState({ room: ROOM, playerId: 'p1', connected: true, dejaConnecte: true });
    render(<App />);
    request.mockClear();
    await act(async () => {
      fire('disconnect');
      fire('connect');
      await Promise.resolve();
    });
    expect(request).not.toHaveBeenCalled();
  });
});
