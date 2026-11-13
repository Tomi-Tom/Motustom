/**
 * Contrat réseau entre le client et le serveur.
 *
 * Le moteur ne connaît que la partie ; tout ce qui touche à la table, au
 * transport et aux accusés de réception vit ici. Un seul fichier décrit les deux
 * sens de la conversation : impossible d'ajouter un évènement d'un côté sans que
 * l'autre cesse de compiler.
 *
 * Deux choses distinguent ce protocole de celui des autres jeux de la
 * collection. Il n'y a **jamais d'état brut** dans un message : le mot cherché
 * vit dans `GameState`, et l'envoyer même une fois suffirait à ruiner la partie
 * (R120). Et les évènements sont filtrés par destinataire : `guessed` porte le
 * mot tapé, qui n'appartient qu'à son auteur (R44).
 */

import type { GameEvent, RoomOptions } from './types.js';
import type { GameView } from './views.js';

/** Chemin du canal Socket.IO en hébergement classique. */
export const SOCKET_PATH_STANDALONE = '/socket.io';

/**
 * Chemin du canal en hébergement par fonctions (Vercel).
 *
 * La plateforme ne route vers la fonction que les requêtes adressées à sa propre
 * route : le canal doit vivre dessous, sinon rien n'arrive. La valeur est
 * imposée par l'emplacement du fichier `api/socket.ts`.
 */
export const SOCKET_PATH_FUNCTIONS = '/api/socket';

/**
 * Chemin du canal WebSocket natif.
 *
 * Distinct de celui de Socket.IO pour que les deux transports cohabitent le
 * temps de la bascule.
 */
export const CHANNEL_PATH = '/ws';

/** Chemin effectif du canal, déduit de l'environnement. */
export function socketPathFor(env: { VERCEL?: string | undefined }): string {
  return env.VERCEL ? SOCKET_PATH_FUNCTIONS : SOCKET_PATH_STANDALONE;
}

/** Une table de Motustom compte exactement deux places (R1). */
export const PLAYERS = 2;

/**
 * Délai de reconnexion, en millisecondes (R72).
 *
 * Le chronomètre du joueur absent continue de courir pendant ce délai : la
 * course ne s'arrête pas parce qu'un onglet s'est fermé. Passé le délai, la
 * partie est perdue par forfait (R73).
 */
export const RECONNECT_GRACE_MS = 60_000;

/** Réponse d'un accusé de réception : soit la donnée, soit un message d'erreur. */
export type Ack<T> = { ok: true; data: T } | { ok: false; error: string; code?: string };

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export type BotLevel = 'tranquille' | 'correct' | 'redoutable';

/** Ce que la table sait d'un joueur, et qui peut être diffusé aux deux. */
export interface PlayerInfo {
  id: string;
  name: string;
  seat: number;
  connected: boolean;
  isHost: boolean;
  isBot: boolean;
  /** Fin du délai de reconnexion dans l'horloge du serveur, `null` si présent. */
  disconnectedUntil: number | null;
}

export interface RoomView {
  code: string;
  status: RoomStatus;
  options: RoomOptions;
  hostId: string;
  players: PlayerInfo[];
  reconnectGraceMs: number;
  /**
   * Fin du chronomètre de chaque siège dans l'horloge du serveur, `null` si
   * aucun chronomètre ne court pour lui (R67).
   *
   * Le serveur tient déjà ces minuteries pour clore les manches : sans ce
   * champ, il les tiendrait en secret et le joueur verrait son temps expirer
   * sans avertissement.
   */
  deadlines: (number | null)[];
}

/**
 * Charge utile de `sync`, unique message d'état du serveur vers le client.
 *
 * `serverNow` est la référence de temps : les échéances sont exprimées dans
 * l'horloge du serveur, et le client n'a aucune raison d'avoir la même. En
 * comparant à `serverNow` plutôt qu'à son propre `Date.now()`, il affiche un
 * compte à rebours juste même si sa machine est décalée.
 */
export interface SyncPayload {
  room: RoomView;
  /** Vue du destinataire, `null` tant qu'aucune partie ne court. */
  game: GameView | null;
  /** Évènements de la dernière action, déjà filtrés pour le destinataire. */
  events: GameEvent[];
  serverNow: number;
}

export interface NoticePayload {
  message: string;
  tone: 'info' | 'error';
  /** Code machine quand l'avis vient d'une action refusée. */
  code?: string;
}

/** Ce qu'un client reçoit en entrant à une table : sa place et son jeton. */
export interface JoinResult {
  code: string;
  playerId: string;
  /** Secret de reconnexion. Ne doit jamais transiter vers l'autre joueur. */
  token: string;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { name: string; options?: unknown },
    ack: (result: Ack<JoinResult>) => void,
  ) => void;
  'room:join': (
    payload: { code: string; name: string; token?: string },
    ack: (result: Ack<JoinResult>) => void,
  ) => void;
  'room:options': (payload: { options: unknown }, ack: (result: Ack<null>) => void) => void;
  'room:add-bot': (payload: { level?: BotLevel }, ack: (result: Ack<null>) => void) => void;
  'room:remove-bot': (payload: Record<string, never>, ack: (result: Ack<null>) => void) => void;
  'room:start': (payload: Record<string, never>, ack: (result: Ack<null>) => void) => void;
  'room:rematch': (payload: Record<string, never>, ack: (result: Ack<null>) => void) => void;
  'room:leave': (payload: Record<string, never>, ack: (result: Ack<null>) => void) => void;
  /** Battement de cœur du canal natif : l'accusé seul compte. */
  ping: (payload: Record<string, never>, ack: (result: Ack<null>) => void) => void;
  /** Proposer un mot. Le serveur normalise, valide et marque (R120). */
  'game:guess': (payload: { word: string }, ack: (result: Ack<null>) => void) => void;
}

export interface ServerToClientEvents {
  sync: (payload: SyncPayload) => void;
  notice: (payload: NoticePayload) => void;
}
