/**
 * Le salon sur un serveur HTTP Node : `/health` pour la santé, `CHANNEL_PATH`
 * pour le canal natif — exactement le protocole du Worker de production, et le
 * même câblage (`wireGame` sur `ChannelIO`).
 *
 * Le client ne décide de rien. Il envoie un mot, le serveur le normalise, le
 * valide contre le dictionnaire, le marque et rend une vue déjà filtrée (R120).
 * Aucun message ne contient jamais l'état brut de la partie : le mot cherché y
 * figure, et l'envoyer une seule fois suffirait à ruiner la manche.
 *
 * Sert au développement (Vite relaie `/ws` jusqu'ici), aux tests et à la
 * sonde. Rien n'écoute ici : `index.ts` ouvre le port.
 */

import { createServer, type Server as HttpServer } from 'node:http';

import { CHANNEL_PATH } from '@motustom/engine';

import { ChannelIO } from './channel-io.js';
import { wireGame, type MinimalIO } from './wire.js';
import { mountChannel } from './ws-node.js';

export function createMotustomServer(): HttpServer {
  const channel = new ChannelIO();
  const wired = wireGame(channel as unknown as MinimalIO);

  const http = createServer((request, response) => {
    if ((request.url ?? '').split('?')[0] === '/health') {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ ok: true, tables: wired.size() }));
      return;
    }
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end(`Rien ici. Le salon écoute sur ${CHANNEL_PATH}.`);
  });

  mountChannel(http, channel);
  http.on('close', () => {
    wired.stop();
  });
  return http;
}
