/**
 * Le serveur, sur deux canaux réels.
 *
 * Ce qui se teste ici et nulle part ailleurs : ce qui part effectivement sur le
 * fil. Le moteur peut être parfait, il suffit d'un `viewFor` oublié dans un
 * message pour que le mot cherché voyage — et personne ne s'en apercevrait, le
 * jeu continuerait de fonctionner.
 */

import type { AddressInfo } from 'node:net';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';

import { Channel, CHANNEL_PATH, type SocketLike } from '@motustom/engine';

import { createMotustomServer } from './app.js';

type Socket = Channel;

let server: ReturnType<typeof createMotustomServer>;
let url = '';

/** Ce que chaque client a reçu, dans l'ordre, pour pouvoir fouiller après coup. */
const inbox = new Map<Socket, Record<string, unknown>[]>();

/** Le `WebSocket` de Node, présenté comme le canal l'attend. */
function adapt(address: string): SocketLike {
  const raw = new WebSocket(address);
  const like: SocketLike = {
    send: (data) => raw.send(data),
    close: () => raw.close(),
    onopen: null,
    onclose: null,
    onmessage: null,
    onerror: null,
  };
  raw.onopen = () => like.onopen?.();
  raw.onclose = () => like.onclose?.();
  raw.onerror = () => like.onerror?.();
  raw.onmessage = (event: { data: unknown }) => {
    like.onmessage?.({ data: String(event.data) });
  };
  return like;
}

function open(): Promise<Socket> {
  return new Promise((resolve) => {
    const socket = new Channel(() => adapt(url));
    inbox.set(socket, []);
    socket.on('sync', (payload: Record<string, unknown>) => {
      inbox.get(socket)?.push(payload);
    });
    socket.on('connect', () => resolve(socket));
  });
}

function ask<T>(socket: Socket, event: string, payload: unknown): Promise<T> {
  return socket.request<T>(event, payload);
}

/** Attend qu'une condition soit vraie dans les messages reçus. */
async function until(check: () => boolean, label: string, ms = 6000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < ms) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  throw new Error(`Trop long : ${label}`);
}

function last(socket: Socket): Record<string, unknown> | undefined {
  return inbox.get(socket)?.at(-1);
}

beforeAll(async () => {
  server = createMotustomServer();
  await new Promise<void>((resolve) => {
    server.listen(0, resolve);
  });
  const address = server.address() as AddressInfo;
  url = `ws://localhost:${String(address.port)}${CHANNEL_PATH}`;
});

afterAll(() => {
  for (const socket of inbox.keys()) socket.close();
  server.close();
});

describe('une table', () => {
  it('se crée, se rejoint, et refuse un troisième joueur', async () => {
    const host = await open();
    const guest = await open();
    const spare = await open();

    const created = await ask<{ code: string }>(host, 'room:create', { name: 'Tom', options: {} });
    expect(created.code).toMatch(/^[A-Z]{4}$/);

    await ask(guest, 'room:join', { code: created.code, name: 'Léa' });
    await expect(ask(spare, 'room:join', { code: created.code, name: 'Trop' })).rejects.toThrow(
      /complète/,
    );

    await until(() => {
      const room = last(host)?.room as { players?: unknown[] } | undefined;
      return (room?.players?.length ?? 0) === 2;
    }, 'deux joueurs à table');

    host.close();
    guest.close();
    spare.close();
  });

  it('refuse une table qui n’existe pas', async () => {
    const socket = await open();
    await expect(ask(socket, 'room:join', { code: 'ZZZZ', name: 'X' })).rejects.toThrow(/n'existe/);
    socket.close();
  });
});

describe('R120 — le mot ne sort jamais du serveur', () => {
  it('aucun message ne contient le mot avant la fin de la manche', async () => {
    const host = await open();
    const guest = await open();

    const created = await ask<{ code: string }>(host, 'room:create', {
      name: 'Tom',
      // Une seule manche, sans chronomètre : le test ne dépend d'aucun délai.
      options: { lang: 'fr', length: 5, rounds: 1, tries: 6, clockSec: 0, firstLetter: false },
    });
    await ask(guest, 'room:join', { code: created.code, name: 'Léa' });
    await ask(host, 'room:start', {});

    await until(() => (last(host)?.game as { round?: unknown } | null)?.round !== undefined, 'partie lancée');

    // Le mot est connu du serveur seul : on le devine par une proposition
    // volontairement fausse, puis on vérifie que rien ne l'a trahi.
    await ask(host, 'game:guess', { word: 'PARIS' }).catch(() => undefined);

    const game = last(host)?.game as { round: { word: string | null; length: number } };
    expect(game.round.word).toBeNull();

    // On fouille l'intégralité de ce qui a transité, pas seulement le dernier
    // message : une fuite unique, au premier envoi, suffirait.
    const everything = JSON.stringify(inbox.get(host) ?? []);
    // Le mot fait cinq lettres ; s'il figurait quelque part, il serait entouré
    // de guillemets dans un champ `word`. On vérifie qu'aucun `word` non vide
    // autre que nos propres propositions n'apparaît.
    const words = [...everything.matchAll(/"word":"([A-Z]+)"/g)].map((match) => match[1]);
    for (const word of words) {
      expect(['PARIS']).toContain(word);
    }

    host.close();
    guest.close();
  });

  it('R44 — l’adversaire voit les marques, jamais les lettres', async () => {
    const host = await open();
    const guest = await open();

    const created = await ask<{ code: string }>(host, 'room:create', {
      name: 'Tom',
      options: { lang: 'fr', length: 5, rounds: 1, clockSec: 0, firstLetter: false },
    });
    await ask(guest, 'room:join', { code: created.code, name: 'Léa' });
    await ask(host, 'room:start', {});
    await until(() => (last(host)?.game as { round?: unknown } | null)?.round !== undefined, 'partie lancée');

    await ask(host, 'game:guess', { word: 'PARIS' });

    await until(() => {
      const game = last(guest)?.game as { shadow?: unknown[] } | null;
      return (game?.shadow?.length ?? 0) === 1;
    }, 'la silhouette arrive chez l’adversaire');

    const seen = last(guest)?.game as { shadow: string[][]; rows: unknown[] };
    expect(seen.shadow[0]).toHaveLength(5);
    expect(seen.rows).toHaveLength(0);
    // Rien de ce que l'adversaire a reçu ne contient les lettres tapées.
    expect(JSON.stringify(inbox.get(guest) ?? [])).not.toContain('PARIS');

    host.close();
    guest.close();
  });
});

describe('proposer un mot', () => {
  it('R21, R22 — un mot inconnu est refusé avec son code et ne coûte pas d’essai', async () => {
    const host = await open();
    const guest = await open();
    const created = await ask<{ code: string }>(host, 'room:create', {
      name: 'Tom',
      options: { lang: 'fr', length: 5, rounds: 1, clockSec: 0, firstLetter: false },
    });
    await ask(guest, 'room:join', { code: created.code, name: 'Léa' });
    await ask(host, 'room:start', {});
    await until(() => (last(host)?.game as { round?: unknown } | null)?.round !== undefined, 'partie lancée');

    await expect(ask(host, 'game:guess', { word: 'XYZWK' })).rejects.toMatchObject({
      code: 'unknown-word',
    });

    const game = last(host)?.game as { rows: unknown[]; triesLeft: number[] };
    expect(game.rows).toHaveLength(0);
    expect(game.triesLeft[0]).toBe(6);

    host.close();
    guest.close();
  });

  it('R131 — un mot proposé n’atterrit que dans la grille de son auteur', async () => {
    const host = await open();
    const guest = await open();
    const created = await ask<{ code: string }>(host, 'room:create', {
      name: 'Tom',
      options: { lang: 'fr', length: 5, rounds: 1, clockSec: 0, firstLetter: false },
    });
    await ask(guest, 'room:join', { code: created.code, name: 'Léa' });
    await ask(host, 'room:start', {});
    await until(() => (last(host)?.game as { round?: unknown } | null)?.round !== undefined, 'partie lancée');

    await ask(guest, 'game:guess', { word: 'PARIS' });
    await until(() => ((last(guest)?.game as { rows?: unknown[] })?.rows?.length ?? 0) === 1, 'ligne posée');

    expect((last(guest)?.game as { rows: unknown[] }).rows).toHaveLength(1);
    expect((last(host)?.game as { rows: unknown[] }).rows).toHaveLength(0);
    expect((last(host)?.game as { shadow: unknown[] }).shadow).toHaveLength(1);

    host.close();
    guest.close();
  });
});

describe('la reprise', () => {
  it('R72 — le jeton rend sa place, et sa grille', async () => {
    const host = await open();
    const guest = await open();
    const created = await ask<{ code: string; token: string }>(host, 'room:create', {
      name: 'Tom',
      options: { lang: 'fr', length: 5, rounds: 1, clockSec: 0, firstLetter: false },
    });
    await ask(guest, 'room:join', { code: created.code, name: 'Léa' });
    await ask(host, 'room:start', {});
    await until(() => (last(host)?.game as { round?: unknown } | null)?.round !== undefined, 'partie lancée');
    await ask(host, 'game:guess', { word: 'PARIS' });

    host.close();

    const back = await open();
    await ask(back, 'room:join', { code: created.code, name: 'Tom', token: created.token });
    await until(() => ((last(back)?.game as { rows?: unknown[] })?.rows?.length ?? 0) === 1, 'grille retrouvée');

    const game = last(back)?.game as { rows: { word: string }[]; seat: number };
    expect(game.seat).toBe(0);
    expect(game.rows[0]?.word).toBe('PARIS');

    back.close();
    guest.close();
  });
});
