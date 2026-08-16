/**
 * Scénario de bout en bout sur le canal natif.
 *
 * Il vérifie ce que les tests unitaires ne peuvent pas : qu'un vrai client
 * parle bien au serveur à travers le nouveau transport, accusés compris — y
 * compris les refus qui portent un code, puisque c'est le code qui distingue
 * « trop court » de « mot inconnu » à l'écran.
 *
 * Sans adresse, il monte le serveur Node local ; avec, il éprouve un serveur
 * déjà debout — un Durable Object local ou déployé :
 *
 *     MOTUSTOM_CHANNEL_URL=wss://… npx tsx packages/server/src/smoke-ws.ts
 */

import { WebSocket } from 'ws';

import { Channel, CHANNEL_PATH, type SocketLike } from '@motustom/engine';

import { createMotustomServer } from './app.js';

function fail(message: string): never {
  console.error(`ÉCHEC : ${message}`);
  process.exit(1);
}

function adapt(url: string): SocketLike {
  const socket = new WebSocket(url);
  const like: SocketLike = {
    send: (data) => socket.send(data),
    close: () => socket.close(),
    onopen: null,
    onclose: null,
    onmessage: null,
    onerror: null,
  };
  socket.onopen = () => like.onopen?.();
  socket.onclose = () => like.onclose?.();
  socket.onerror = () => like.onerror?.();
  socket.onmessage = (event: { data: unknown }) => {
    like.onmessage?.({ data: String(event.data) });
  };
  return like;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface Sync {
  room: { code: string; players: unknown[]; status?: string };
  game: { rows?: unknown[]; length?: number } | null;
}

async function main(): Promise<void> {
  const external = process.env.MOTUSTOM_CHANNEL_URL;
  let server: ReturnType<typeof createMotustomServer> | null = null;
  let url: string;

  if (external !== undefined && external.length > 0) {
    url = external;
  } else {
    process.env.MOTUSTOM_NATIVE_CHANNEL = '1';
    server = createMotustomServer();
    await new Promise<void>((resolve) => server?.listen(0, resolve));
    const address = server.address();
    if (address === null || typeof address === 'string') fail('port introuvable');
    url = `ws://127.0.0.1:${String(address.port)}${CHANNEL_PATH}`;
  }
  console.log(`Serveur visé : ${url}`);

  const channel = new Channel(() => adapt(url));
  let last: Sync | null = null;
  channel.on('sync', (payload) => {
    last = payload as Sync;
  });
  while (!channel.connected) await wait(25);
  console.log('Canal ouvert');

  const table = await channel.request<{ code: string }>('room:create', {
    name: 'Sentinelle',
    options: {},
  });
  console.log(`Table ${table.code} créée`);

  await channel.request('room:add-bot', { level: 'moyen' });
  await channel.request('room:start', {});
  await wait(800);

  const opening = last as Sync | null;
  if (!opening?.game) fail('aucune partie reçue après le lancement');
  if (opening.room.players.length !== 2) fail('la table devrait compter deux joueurs');
  console.log(`Partie lancée à ${String(opening.room.players.length)} (1 joueur, 1 robot)`);

  // Un mot trop court doit être refusé **avec son code** : c'est lui qui permet
  // à l'écran de laisser le joueur corriger sur place.
  const refus = await channel.request('game:guess', { word: 'AB' }).then(
    () => null,
    (error: Error & { code?: string }) => ({ message: error.message, code: error.code }),
  );
  if (refus === null) fail('un mot de deux lettres aurait dû être refusé');
  console.log(`Refus transmis : « ${refus.message} » (code : ${refus.code ?? 'aucun'})`);
  if (refus.code === undefined) fail('le code du refus s’est perdu en route');

  channel.close();
  server?.close();
  console.log('Tout est vert.');
  process.exit(0);
}

main().catch((error: unknown) => {
  fail(error instanceof Error ? error.message : String(error));
});
