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
  type Ack,
  type ClientToServerEvents,
  type ServerToClientEvents,
  type GameEvent,
} from '@motustom/engine';

import { RoomManager, eventFor, type Room } from './rooms.js';

export const SOCKET_PATH = socketPathFor(process.env);

/** Cadence du ménage : absences trop longues et tables oubliées. */
const SWEEP_MS = 5_000;

function fail(message: string, code?: string): Ack<never> {
  return code === undefined ? { ok: false, error: message } : { ok: false, error: message, code };
}

export function createMotustomServer(): HttpServer {
  const app = express();
  const http = createServer(app);
  const io = new IOServer<ClientToServerEvents, ServerToClientEvents>(http, {
    path: SOCKET_PATH,
    cors: { origin: true },
  });

  const mgr = new RoomManager();

  /**
   * Envoie l'état à chaque siège connecté.
   *
   * Chaque destinataire reçoit sa propre vue et ses propres évènements : c'est
   * le seul endroit du serveur où le filtrage a lieu, et c'est voulu.
   */
  const push = (room: Room, events: GameEvent[] = []): void => {
    const serverNow = Date.now();
    const view = mgr.roomView(room);
    for (const { seat, socketId } of mgr.audience(room)) {
      io.to(socketId).emit('sync', {
        room: view,
        game: mgr.gameView(room, seat),
        events: events.map((event) => eventFor(event, seat)),
        serverNow,
      });
    }
  };

  mgr.onBroadcast((room, events) => push(room, events));

  io.on('connection', (socket) => {
    socket.on('room:create', (payload, ack) => {
      const name = typeof payload?.name === 'string' ? payload.name : '';
      const { room, join } = mgr.createRoom(name, payload?.options, socket.id);
      ack({ ok: true, data: { code: room.code, playerId: join.playerId, token: join.token } });
      push(room);
    });

    socket.on('room:join', (payload, ack) => {
      const code = typeof payload?.code === 'string' ? payload.code : '';
      const name = typeof payload?.name === 'string' ? payload.name : '';
      const token = typeof payload?.token === 'string' ? payload.token : undefined;
      const result = mgr.joinRoom(code, name, token, socket.id);
      if ('error' in result) {
        ack(fail(result.error));
        return;
      }
      const room = mgr.getRoom(code);
      if (room === undefined) {
        ack(fail("Cette table n'existe pas"));
        return;
      }
      ack({
        ok: true,
        data: { code: room.code, playerId: result.playerId, token: result.token },
      });
      push(room);
    });

    socket.on('room:options', (payload, ack) => {
      const found = mgr.locate(socket.id);
      if (found === undefined) {
        ack(fail("Vous n'êtes à aucune table"));
        return;
      }
      const error = mgr.setOptions(found.room, payload?.options, found.seat);
      if (error !== null) {
        ack(fail(error.error));
        return;
      }
      ack({ ok: true, data: null });
      push(found.room);
    });

    socket.on('room:add-bot', (payload, ack) => {
      const found = mgr.locate(socket.id);
      if (found === undefined) {
        ack(fail("Vous n'êtes à aucune table"));
        return;
      }
      const error = mgr.addBot(found.room, payload?.level);
      if (error !== null) {
        ack(fail(error.error));
        return;
      }
      ack({ ok: true, data: null });
      push(found.room);
    });

    socket.on('room:remove-bot', (_payload, ack) => {
      const found = mgr.locate(socket.id);
      if (found === undefined) {
        ack(fail("Vous n'êtes à aucune table"));
        return;
      }
      const error = mgr.removeBot(found.room);
      if (error !== null) {
        ack(fail(error.error));
        return;
      }
      ack({ ok: true, data: null });
      push(found.room);
    });

    socket.on('room:start', (_payload, ack) => {
      const found = mgr.locate(socket.id);
      if (found === undefined) {
        ack(fail("Vous n'êtes à aucune table"));
        return;
      }
      // Le chargement du dictionnaire est asynchrone : l'accusé part après, pour
      // que le bouton reste dans son état d'attente jusqu'à ce que ce soit vrai.
      void mgr
        .start(found.room)
        .then((error) => {
          if (error !== null) {
            ack(fail(error.error));
            return;
          }
          ack({ ok: true, data: null });
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : 'Impossible de lancer';
          ack(fail(message));
        });
    });

    socket.on('room:rematch', (_payload, ack) => {
      const found = mgr.locate(socket.id);
      if (found === undefined) {
        ack(fail("Vous n'êtes à aucune table"));
        return;
      }
      void mgr
        .rematch(found.room)
        .then((error) => {
          if (error !== null) {
            ack(fail(error.error));
            return;
          }
          ack({ ok: true, data: null });
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : 'Impossible de rejouer';
          ack(fail(message));
        });
    });

    socket.on('game:guess', (payload, ack) => {
      const found = mgr.locate(socket.id);
      if (found === undefined) {
        ack(fail("Vous n'êtes à aucune table"));
        return;
      }
      const word = typeof payload?.word === 'string' ? payload.word : '';
      const error = mgr.step(found.room, found.seat, { type: 'guess', word });
      if (error !== null) {
        // Le code part avec le refus : l'écran distingue « trop court », qui se
        // corrige sur place, de « inconnu », qui demande un autre mot.
        ack(fail(error.error, error.code));
        return;
      }
      ack({ ok: true, data: null });
    });

    socket.on('room:leave', (_payload, ack) => {
      const room = mgr.leave(socket.id);
      ack({ ok: true, data: null });
      if (room !== undefined) push(room);
    });

    socket.on('disconnect', () => {
      const room = mgr.disconnect(socket.id);
      if (room !== undefined) push(room);
    });
  });

  const sweeper = setInterval(() => {
    for (const room of mgr.sweep()) push(room);
  }, SWEEP_MS);
  // Le ménage ne doit pas retenir le processus : sans cela, un serveur de
  // développement refuse de s'arrêter au Ctrl-C.
  sweeper.unref?.();

  app.get('/health', (_req, res) => {
    res.json({ ok: true, tables: mgr.size(), path: SOCKET_PATH });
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
