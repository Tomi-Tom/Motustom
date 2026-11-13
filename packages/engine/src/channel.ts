/**
 * Le canal temps réel, côté client.
 *
 * Reprend ce que Socket.IO rendait invisible : corréler une réponse à sa
 * demande, prévenir qui écoute, et se rouvrir tout seul après une coupure. Le
 * WebSocket natif, lui, existe partout — y compris là où aucune durée maximale
 * n'est imposée à une connexion.
 *
 * La fabrique de socket et l'horloge sont injectées : le canal se teste ainsi
 * entièrement sans réseau, et ne dépend d'aucun hôte.
 */

import type { Ack } from './protocol.js';
import { decodeServerFrame, encodeFrame } from './transport.js';

/**
 * Ce que le canal attend d'une horloge.
 *
 * Le moteur n'a le droit de dépendre d'aucun hôte : ni DOM, ni Node. Les
 * minuteries sont donc décrites ici et lues sur l'objet global au moment de
 * s'en servir — jamais capturées au chargement, sans quoi une horloge simulée
 * installée plus tard resterait sans effet.
 */
export type TimerHandle = unknown;

export interface Timers {
  set: (run: () => void, delay: number) => TimerHandle;
  clear: (handle: TimerHandle) => void;
}

interface TimerHost {
  setTimeout?: (run: () => void, delay: number) => TimerHandle;
  clearTimeout?: (handle: TimerHandle) => void;
}

/** L'horloge de l'hôte, quelle qu'elle soit : navigateur, Node ou Worker. */
export const hostTimers: Timers = {
  set: (run, delay) => (globalThis as TimerHost).setTimeout?.(run, delay),
  clear: (handle) => {
    (globalThis as TimerHost).clearTimeout?.(handle);
  },
};

/** Ce que le canal attend d'un WebSocket, et rien de plus. */
export interface SocketLike {
  send: (data: string) => void;
  close: () => void;
  onopen: (() => void) | null;
  onclose: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: (() => void) | null;
}

/** Au-delà, on considère que le serveur ne répondra plus. */
export const ACK_TIMEOUT_MS = 8_000;

/**
 * Intervalle entre deux battements de cœur (`ping`).
 *
 * Un Wi-Fi qui tombe ou un téléphone qui se met en veille ne ferment pas la
 * connexion TCP : le navigateur peut mettre plusieurs dizaines de secondes à
 * le remarquer, pendant lesquelles l'écran reste figé sans rien dire. Un
 * battement applicatif rend la coupure visible en quelques secondes, et la
 * reconnexion (qui reprend la place par le jeton) suit aussitôt.
 */
export const HEARTBEAT_MS = 3_000;

/** Un battement sans réponse au bout de ce délai vaut coupure. */
export const HEARTBEAT_TIMEOUT_MS = 6_000;

/**
 * Silence au-delà duquel le **serveur** tient un client pour parti.
 *
 * Trois battements manqués et un peu de marge. Le serveur ne surveille
 * qu'un client qui a déjà battu au moins une fois : un client plus ancien,
 * muet, n'est jamais coupé pour son silence.
 */
export const SERVER_SILENCE_MS = 10_000;

/**
 * Attente entre deux tentatives de reconnexion.
 *
 * On double à chaque échec, jusqu'à un plafond : une coupure d'une heure ne
 * doit pas produire des milliers de tentatives, et une coupure d'une seconde ne
 * doit pas se faire attendre.
 */
const RETRY_MIN_MS = 500;
const RETRY_MAX_MS = 10_000;

interface Pending {
  resolve: (value: never) => void;
  reject: (reason: Error) => void;
  timer: TimerHandle;
}

type Listener = (payload: never) => void;

/** Réglages du canal. */
export interface ChannelOptions {
  /** Battement de cœur (`ping`), actif par défaut ; les tests peuvent l'éteindre. */
  heartbeat?: boolean;
}

export class Channel {
  private socket: SocketLike | null = null;
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();
  private readonly listeners = new Map<string, Set<Listener>>();
  private retryMs = RETRY_MIN_MS;
  private retryTimer: TimerHandle | null = null;
  private stopped = false;
  private readonly heartbeat: boolean;
  private heartbeatTimer: TimerHandle | null = null;

  /** Vrai entre l'ouverture effective et la coupure. */
  connected = false;

  constructor(
    private readonly open: () => SocketLike,
    private readonly timers: Timers = hostTimers,
    options: ChannelOptions = {},
  ) {
    this.heartbeat = options.heartbeat ?? true;
    this.connectSocket();
  }

  // ── écoute ─────────────────────────────────────────────────────────────

  on(event: string, handler: (payload: never) => void): void {
    const set = this.listeners.get(event) ?? new Set<Listener>();
    set.add(handler);
    this.listeners.set(event, set);
  }

  off(event: string, handler: (payload: never) => void): void {
    this.listeners.get(event)?.delete(handler);
  }

  private emit(event: string, payload?: unknown): void {
    for (const handler of this.listeners.get(event) ?? []) {
      (handler as (value: unknown) => void)(payload);
    }
  }

  // ── demandes ───────────────────────────────────────────────────────────

  /**
   * Émet une demande et attend l'accusé du serveur.
   *
   * Rejette dans trois cas, et il faut les trois : refus métier, silence
   * prolongé, et coupure de la connexion. Sans le troisième, un bouton
   * resterait bloqué jusqu'au délai de garde à chaque reconnexion.
   */
  request<T>(event: string, payload: unknown): Promise<T> {
    const socket = this.socket;
    if (!socket || !this.connected) {
      return Promise.reject(new Error('Pas de connexion au serveur'));
    }

    const id = this.nextId;
    this.nextId += 1;

    return new Promise<T>((resolve, reject) => {
      const timer = this.timers.set(() => {
        this.pending.delete(id);
        reject(new Error('Le serveur ne répond pas'));
      }, ACK_TIMEOUT_MS);

      this.pending.set(id, { resolve: resolve as (value: never) => void, reject, timer });
      socket.send(encodeFrame({ t: 'req', id, e: event, d: payload }));
    });
  }

  /**
   * Coupe volontairement, sans rouvrir toute seule.
   *
   * Reprend la sémantique de Socket.IO : après `disconnect`, plus aucune
   * tentative tant qu'on n'a pas rappelé `connect`.
   */
  disconnect(): void {
    this.stopped = true;
    this.stopHeartbeat();
    if (this.retryTimer !== null) this.timers.clear(this.retryTimer);
    this.retryTimer = null;
    this.socket?.close();
    this.socket = null;
    this.abortPending('Connexion fermée');
    if (this.connected) {
      this.connected = false;
      this.emit('disconnect');
    }
  }

  /** Rouvre après une coupure demandée, et réarme les reconnexions. */
  connect(): void {
    if (this.socket !== null) return;
    this.stopped = false;
    this.retryMs = RETRY_MIN_MS;
    this.connectSocket();
  }

  /** Ferme pour de bon : aucune reconnexion ne sera tentée. */
  close(): void {
    this.disconnect();
  }

  // ── plomberie ──────────────────────────────────────────────────────────

  private connectSocket(): void {
    if (this.stopped) return;
    const socket = this.open();
    this.socket = socket;

    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.connected = true;
      this.retryMs = RETRY_MIN_MS;
      this.startHeartbeat();
      this.emit('connect');
    };

    socket.onmessage = (event) => {
      if (this.socket !== socket) return;
      this.receive(event.data);
    };

    socket.onclose = () => {
      // Un socket déjà abandonné par le battement peut finir par se fermer :
      // il ne doit plus rien décider.
      if (this.socket !== socket) return;
      this.handleClose();
    };

    socket.onerror = () => {
      // Rien à faire : la fermeture suit, et c'est elle qui décide.
    };
  }

  /** Bascule en coupé, que la coupure vienne du navigateur ou du battement. */
  private handleClose(): void {
    const wasConnected = this.connected;
    this.connected = false;
    this.socket = null;
    this.stopHeartbeat();
    // Ce qui était en vol décrit une réponse qui n'arrivera jamais.
    this.abortPending('Connexion perdue');
    if (wasConnected) this.emit('disconnect');
    this.scheduleRetry();
  }

  // ── battement de cœur ──────────────────────────────────────────────────

  private startHeartbeat(): void {
    if (!this.heartbeat) return;
    this.stopHeartbeat();
    this.heartbeatTimer = this.timers.set(() => {
      this.beat();
    }, HEARTBEAT_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) this.timers.clear(this.heartbeatTimer);
    this.heartbeatTimer = null;
  }

  /**
   * Un battement : un `ping` qui attend son accusé.
   *
   * **Toute** réponse prouve que la liaison tient, y compris un refus. Un
   * serveur plus ancien que le client — l'ancien Worker, tant qu'il n'est
   * pas redéployé — répond « Demande inconnue » : c'est une réponse, et la
   * table doit rester en place. Seul le silence vaut coupure.
   */
  private beat(): void {
    const socket = this.socket;
    this.heartbeatTimer = null;
    if (socket === null || !this.connected) return;

    const id = this.nextId;
    this.nextId += 1;
    const timer = this.timers.set(() => {
      this.pending.delete(id);
      if (this.socket !== socket) return;
      // Le navigateur n'a rien vu : on fait comme s'il avait vu.
      try {
        socket.close();
      } catch {
        /* déjà fermé */
      }
      this.handleClose();
    }, HEARTBEAT_TIMEOUT_MS);

    const alive = (): void => {
      if (this.socket === socket) this.startHeartbeat();
    };
    this.pending.set(id, { resolve: alive as (value: never) => void, reject: alive, timer });
    socket.send(encodeFrame({ t: 'req', id, e: 'ping', d: {} }));
  }

  private scheduleRetry(): void {
    if (this.stopped || this.retryTimer !== null) return;
    const wait = this.retryMs;
    this.retryMs = Math.min(this.retryMs * 2, RETRY_MAX_MS);
    this.retryTimer = this.timers.set(() => {
      this.retryTimer = null;
      this.connectSocket();
    }, wait);
  }

  private receive(raw: unknown): void {
    const frame = decodeServerFrame(raw);
    // Un message illisible est ignoré : il ne doit ni casser la partie en
    // cours, ni faire tomber la connexion sur laquelle elle repose.
    if (!frame) return;

    if (frame.t === 'ev') {
      this.emit(frame.e, frame.d);
      return;
    }

    const waiting = this.pending.get(frame.id);
    if (!waiting) return;
    this.pending.delete(frame.id);
    this.timers.clear(waiting.timer);
    settle(waiting, frame.r);
  }

  private abortPending(reason: string): void {
    const waiting = [...this.pending.values()];
    this.pending.clear();
    for (const entry of waiting) {
      this.timers.clear(entry.timer);
      entry.reject(new Error(reason));
    }
  }
}

/**
 * Résout ou rejette, en conservant le code du refus.
 *
 * Certains jeux distinguent leurs refus par un code — « trop court », qui se
 * corrige sur place, de « mot inconnu », qui demande autre chose. Le perdre en
 * route reviendrait à afficher le même message dans les deux cas.
 */
function settle(waiting: Pending, result: Ack<unknown>): void {
  if (result.ok) {
    waiting.resolve(result.data as never);
    return;
  }
  const error: Error & { code?: string } = new Error(result.error);
  const code = (result as { code?: unknown }).code;
  if (typeof code === 'string') error.code = code;
  waiting.reject(error);
}
