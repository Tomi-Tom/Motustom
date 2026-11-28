/**
 * La connexion, et le seul endroit du client qui parle au serveur.
 *
 * Un seul transport : le canal WebSocket natif. En production, il vise le
 * Durable Object (`VITE_CHANNEL_URL`, posée au build par `vercel.json`) ; en
 * développement, la page elle-même, dont Vite relaie `/ws` jusqu'au salon
 * local — rien à configurer.
 */

import {
  Channel,
  CHANNEL_PATH,
  type ClientToServerEvents,
  type SocketLike,
} from '@motustom/engine';

/** L'adresse du salon ; le chemin, lui, vient toujours de `CHANNEL_PATH`. */
const CHANNEL_URL = ((import.meta.env.VITE_CHANNEL_URL ?? '') as string).trim();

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

/** La connexion : l'application y écoute `sync`, `notice`, `connect` et `disconnect`. */
export const socket = new Channel(() =>
  adapt(absolute(CHANNEL_URL === '' ? globalThis.location.origin : CHANNEL_URL)),
);

/** Une erreur qui porte le code du refus, pour que l'écran puisse réagir. */
export class RequestError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = 'RequestError';
  }
}

/**
 * Émet et attend l'accusé, en rejetant sur refus comme sur silence : le canal
 * tient son propre délai de garde, et aucun bouton ne reste mort.
 */
export function request<E extends keyof ClientToServerEvents, T>(
  event: E,
  payload: unknown,
): Promise<T> {
  return socket.request<T>(event, payload).catch((error: unknown) => {
    // Le canal rejette avec un `Error` qui porte le code ; l'écran attend un
    // `RequestError`, et c'est le code qui distingue « trop court » d'« inconnu ».
    const carried = error as Error & { code?: string };
    throw new RequestError(carried.message, carried.code);
  });
}
