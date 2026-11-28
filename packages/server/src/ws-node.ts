/**
 * Le canal natif, monté sur un serveur HTTP Node (paquet `ws`).
 *
 * C'est la contrepartie locale du `WebSocketPair` du Worker : la façade et le
 * canal client sont les mêmes des deux côtés, seul ce branchement diffère.
 */

import type { Server as HttpServer } from 'node:http';

import { WebSocketServer, type WebSocket } from 'ws';

import { CHANNEL_PATH } from '@motustom/engine';

import type { ChannelIO } from './channel-io.js';

/** L'origine d'un client. Derrière un proxy, l'en-tête de transfert. */
function originOf(headers: Record<string, unknown>, fallback: string): string {
  const forwarded = headers['x-forwarded-for'];
  const first =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0]
      : Array.isArray(forwarded)
        ? String(forwarded[0])
        : undefined;
  return (first ?? fallback).trim();
}

/**
 * Ouvre le canal natif sur le serveur donné.
 *
 * `noServer` plutôt qu'un port à soi : le même serveur HTTP répond à `/health`.
 * On n'accepte la bascule que sur notre chemin.
 */
export function mountChannel(
  httpServer: HttpServer,
  io: ChannelIO,
  options: { path?: string; maxPayload?: number } = {},
): void {
  const path = options.path ?? CHANNEL_PATH;
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: options.maxPayload ?? 16 * 1024,
  });

  httpServer.on('upgrade', (request, socket, head) => {
    const url = request.url ?? '';
    if (!url.startsWith(path)) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (client) => {
      const headers = request.headers as unknown as Record<string, unknown>;
      attach(io, client, originOf(headers, request.socket.remoteAddress ?? ''), headers);
    });
  });
}

function attach(
  io: ChannelIO,
  client: WebSocket,
  origin: string,
  headers: Record<string, unknown>,
): void {
  const session = io.attach(
    {
      send: (data) => {
        // Une socket qui se ferme pendant qu'on lui parle n'est pas une erreur.
        if (client.readyState === client.OPEN) client.send(data);
      },
      close: () => {
        client.close();
      },
    },
    origin,
    headers,
  );

  client.on('message', (raw: unknown) => {
    try {
      session.receive(String(raw));
    } catch (error) {
      console.error('Message mal traité', error);
    }
  });

  client.on('close', () => {
    try {
      session.close();
    } catch (error) {
      console.error('Fermeture mal refermée', error);
    }
  });

  client.on('error', (error: Error) => {
    console.error('Canal en erreur', error.message);
  });
}
