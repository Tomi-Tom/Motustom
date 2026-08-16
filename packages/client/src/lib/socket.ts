/**
 * La connexion, et le seul endroit du client qui parle au serveur.
 *
 * Un piège a déjà coûté cher dans un jeu voisin, et il ne coûtera pas deux
 * fois : `socket.emit` détaché de son socket échoue silencieusement à chaque
 * appel, parce qu'il lit `this._opts`. On le lie donc systématiquement.
 */

import { io, type Socket } from 'socket.io-client';

import {
  Channel,
  CHANNEL_PATH,
  SOCKET_PATH_FUNCTIONS,
  SOCKET_PATH_STANDALONE,
  type Ack,
  type ClientToServerEvents,
  type ServerToClientEvents,
  type SocketLike,
} from '@motustom/engine';

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/**
 * L'adresse du canal WebSocket natif, s'il doit remplacer Socket.IO.
 *
 * Vide, rien ne change. Renseignée, le socket vise un Durable Object : une
 * seule instance pour tout le monde, et aucune connexion bornée dans le temps.
 */
const CHANNEL_URL = (import.meta.env.VITE_CHANNEL_URL ?? '') as string;

/** Adapte le `WebSocket` du navigateur à ce que le canal attend. */
function adapt(url: string): SocketLike {
  const raw = new WebSocket(url);
  const like: SocketLike = {
    send: (data) => {
      raw.send(data);
    },
    close: () => {
      raw.close();
    },
    onopen: null,
    onclose: null,
    onmessage: null,
    onerror: null,
  };
  raw.onopen = () => like.onopen?.();
  raw.onclose = () => like.onclose?.();
  raw.onerror = () => like.onerror?.();
  raw.onmessage = (event: MessageEvent) => {
    like.onmessage?.({ data: String(event.data) });
  };
  return like;
}

/** Le navigateur exige un schéma WebSocket : `https` devient `wss`. */
function absolute(base: string): string {
  const url = new URL(base);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = CHANNEL_PATH;
  return url.toString();
}

const native = CHANNEL_URL === '' ? null : new Channel(() => adapt(absolute(CHANNEL_URL)));

/**
 * Le chemin du canal.
 *
 * En développement, Vite relaie `/socket.io` vers le serveur local. En
 * production sur Vercel, la fonction ne reçoit que ce qui vise sa propre route,
 * d'où le chemin injecté à la construction.
 */
const PATH = import.meta.env.VITE_SOCKET_PATH === SOCKET_PATH_FUNCTIONS
  ? SOCKET_PATH_FUNCTIONS
  : SOCKET_PATH_STANDALONE;

/**
 * Le socket, en WebSocket seul.
 *
 * Le repli en long-polling ne survit pas à un hébergement en fonctions : chaque
 * requête y est indépendante et peut atterrir sur un autre processus, qui ne
 * connaît pas la session. Le client se voit alors refuser sa propre connexion
 * et repart en boucle, sans qu'aucun message ne l'explique. Les cinq autres
 * jeux de la maison forcent déjà ce réglage ; celui-ci l'avait perdu.
 */
const legacy: GameSocket | null =
  native === null
    ? io({
        path: PATH,
        transports: ['websocket'],
        reconnectionDelay: 250,
        reconnectionDelayMax: 3_000,
      })
    : null;

/**
 * La connexion, quel que soit le transport.
 *
 * Les deux offrent la même surface à l'application : `on`, `off`, `connected`.
 * C'est ce qui permet de basculer sans toucher un écran.
 */
export const socket = (native ?? legacy) as unknown as GameSocket;

/** Au-delà, on considère que le serveur ne répondra plus. */
export const ACK_TIMEOUT_MS = 8_000;

/** Une erreur qui porte le code du refus, pour que l'écran puisse réagir. */
export class RequestError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = 'RequestError';
  }
}

/**
 * Émet et attend l'accusé, en rejetant sur refus comme sur silence.
 *
 * Un accusé qui n'arrive jamais doit rejeter lui aussi : sans cela, un bouton
 * reste mort sans que rien ne l'explique.
 */
export function request<E extends keyof ClientToServerEvents, T>(
  event: E,
  payload: unknown,
): Promise<T> {
  if (native !== null) {
    return native.request<T>(event as string, payload).catch((error: unknown) => {
      // Le canal rejette avec un `Error` qui porte le code ; l'écran attend un
      // `RequestError`, et c'est le code qui distingue « trop court » d'« inconnu ».
      const carried = error as Error & { code?: string };
      throw new RequestError(carried.message, carried.code);
    });
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new RequestError('Le serveur ne répond pas')), ACK_TIMEOUT_MS);
    // La liaison au receveur est indispensable : une méthode détachée de son
    // socket échoue sur chaque appel, silencieusement.
    const io_ = legacy as GameSocket;
    const emit = io_.emit.bind(io_) as (
      name: E,
      data: unknown,
      ack: (result: Ack<T>) => void,
    ) => void;

    emit(event, payload, (result) => {
      clearTimeout(timer);
      if (result.ok) resolve(result.data);
      else reject(new RequestError(result.error, result.code));
    });
  });
}
