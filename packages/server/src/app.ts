/**
 * Le serveur temps réel : un socket, une table, une autorité.
 *
 * Le client ne décide de rien. Il envoie un mot, le serveur le normalise, le
 * valide contre le dictionnaire, le marque et rend une vue déjà filtrée (R120).
 * Aucun message ne contient jamais l'état brut de la partie : le mot cherché y
 * figure, et l'envoyer une seule fois suffirait à ruiner la manche.
 */

import { createServer, type Server as HttpServer } from 'node:http';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import express from 'express';
import { Server as IOServer } from 'socket.io';

import {
  socketPathFor,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@motustom/engine';

import { ChannelIO } from './channel-io.js';
import { wireGame, type MinimalIO } from './wire.js';
import { mountChannel } from './ws-node.js';

export const SOCKET_PATH = socketPathFor(process.env);

export function createMotustomServer(): HttpServer {
  const app = express();
  const http = createServer(app);
  const io = new IOServer<ClientToServerEvents, ServerToClientEvents>(http, {
    path: SOCKET_PATH,
    cors: { origin: true },
    // Une liaison morte sans fermeture se voit en 20 s au plus, au lieu de 45.
    pingInterval: 10_000,
    pingTimeout: 10_000,
  });

  const wired = wireGame(io as unknown as MinimalIO);

  // Le canal natif, à côté de Socket.IO et non à sa place, et **éteint par
  // défaut**. Les deux transports ont chacun leur gestionnaire, donc leurs
  // tables : une table ouverte sur l'un est invisible depuis l'autre. Tant que
  // la bascule n'est pas faite, on ne l'allume que sur demande explicite.
  if (process.env.MOTUSTOM_NATIVE_CHANNEL === '1') {
    const channel = new ChannelIO();
    wireGame(channel as unknown as MinimalIO);
    mountChannel(http, channel);
  }


  app.get('/health', (_req, res) => {
    res.json({ ok: true, tables: wired.size(), path: SOCKET_PATH });
  });

  // En hébergement autonome, le même processus sert le client construit. En
  // fonctions, la plateforme sert les fichiers et ce bloc ne trouve rien.
  const here = dirname(fileURLToPath(import.meta.url));
  const dist = join(here, '../../client/dist');
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/.*/, (_req, res) => {
      res.sendFile(join(dist, 'index.html'));
    });
  }

  return http;
}
