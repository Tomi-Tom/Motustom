/**
 * Le câblage du jeu, indépendant du transport.
 *
 * Le même code sert le serveur Node de développement et le Durable Object : ce
 * qui suit ne connaît de son serveur que trois gestes — écouter les connexions,
 * écouter un évènement, émettre vers une cible.
 */

import type {
  Ack,
  ClientToServerEvents,
  GameEvent,
  ServerToClientEvents,
} from '@motustom/engine';

import { RoomManager, eventFor, type Room } from './rooms.js';

/** Cadence du ménage : absences trop longues et tables oubliées. */
const SWEEP_MS = 5_000;

/** Une connexion, telle que ce câblage la voit. */
export interface WiredSocket {
  id: string;
  on<E extends keyof ClientToServerEvents>(event: E, handler: ClientToServerEvents[E]): void;
  on(event: 'disconnect', handler: () => void): void;
}

/**
 * Le serveur, tel que ce câblage le voit : la petite part que la façade
 * `ChannelIO` implémente. Elle se présente sous ce type par un cast, ses
 * gestionnaires n'étant pas typés évènement par évènement.
 */
export interface MinimalIO {
  on(event: 'connection', handler: (socket: WiredSocket) => void): void;
  to(target: string): {
    emit<E extends keyof ServerToClientEvents>(
      event: E,
      ...payload: Parameters<ServerToClientEvents[E]>
    ): void;
  };
}

function fail(message: string, code?: string): Ack<never> {
  return code === undefined ? { ok: false, error: message } : { ok: false, error: message, code };
}

export interface Wired {
  size: () => number;
  stop: () => void;
}

export function wireGame(io: MinimalIO): Wired {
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
    // Le battement de cœur du canal natif : un accusé, rien d'autre. C'est sa
    // réponse qui prouve au client que la liaison tient (voir `Channel`).
    socket.on('ping', (_payload, ack) => {
      ack({ ok: true, data: null });
    });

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

  return { size: () => mgr.size(), stop: () => { clearInterval(sweeper); } };
}
