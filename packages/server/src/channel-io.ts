/**
 * La façade serveur du canal natif : ce que `wire.ts` manipule.
 *
 * Trois gestes, dans la forme qu'a gardée le câblage — `io.on('connection')`,
 * `socket.on(event, (payload, ack) => …)`, `io.to(connexion).emit(…)` — et
 * rien d'autre : ni salles, ni espaces de noms, ni repli en long-polling.
 * Chaque émission vise une connexion précise, donc un siège précis.
 *
 * La façade ignore le transport sous elle : elle ne connaît que `send` et
 * `close`. C'est ce qui lui permet de servir aussi bien derrière un serveur
 * Node (paquet `ws`) que dans un Durable Object (`WebSocketPair`).
 */

import { randomUUID } from 'node:crypto';

import {
  decodeClientFrame,
  encodeFrame,
  hostTimers,
  SERVER_SILENCE_MS,
  type Ack,
  type TimerHandle,
  type Timers,
} from '@motustom/engine';

/** Fréquence de la ronde qui ferme les connexions muettes. */
export const SILENCE_SWEEP_MS = 2_000;

/** Horloge et minuteries de la façade, injectables pour les tests. */
export interface ChannelIOOptions {
  now?: () => number;
  timers?: Timers;
}

/** Ce que la façade attend d'une connexion, et rien de plus. */
export interface ChannelSocket {
  send: (data: string) => void;
  close: () => void;
}

/** De quoi piloter une connexion attachée. */
export interface ChannelSession {
  id: string;
  receive: (raw: unknown) => void;
  close: () => void;
}

type Ack1 = (result: Ack<unknown>) => void;
type Handler = (payload: never, ack: Ack1) => void;

/** Ce que le câblage existant croit manipuler. */
export interface ShimSocket {
  id: string;
  handshake: { address: string; headers: Record<string, unknown> };
  on: (event: string, handler: Handler) => void;
  emit: (event: string, payload?: unknown) => void;
  disconnect: () => void;
}

interface Live {
  transport: ChannelSocket;
  socket: ShimSocket;
  handlers: Map<string, Handler>;
  /** Heure du dernier cadre reçu de ce client. */
  lastSeen: number;
  /** Le client bat le cœur (`ping`) : son silence veut dire coupure. */
  beating: boolean;
}

export class ChannelIO {
  private connection: ((socket: ShimSocket) => void) | null = null;
  private readonly live = new Map<string, Live>();
  private readonly now: () => number;
  private readonly timers: Timers;
  private sweepTimer: TimerHandle | null = null;

  /**
   * Seuls `close` et `error` libéraient un siège : un réseau tombé sans
   * fermeture TCP laissait le joueur « présent » et son écran figé. Un client
   * qui bat le cœur (`ping` toutes les 3 s) et se tait
   * {@link SERVER_SILENCE_MS} est fermé ici ; le câblage le marque absent,
   * comme pour une vraie coupure, et son délai de grâce commence. Un client
   * qui n'a jamais battu n'est jamais fermé pour son silence.
   */
  constructor(options: ChannelIOOptions = {}) {
    this.now = options.now ?? (() => Date.now());
    this.timers = options.timers ?? hostTimers;
  }

  /** Le seul évènement de serveur qu'on imite. */
  on(event: 'connection', handler: (socket: ShimSocket) => void): void {
    if (event === 'connection') this.connection = handler;
  }

  /**
   * Une cible d'émission : une connexion. Une cible inconnue n'émet vers
   * personne — un siège qui vient de se déconnecter, typiquement.
   */
  to(target: string): { emit: (event: string, payload?: unknown) => void } {
    return {
      emit: (event, payload) => {
        const entry = this.live.get(target);
        if (entry) this.push(entry, event, payload);
      },
    };
  }

  /** Le nombre de connexions ouvertes, pour les sondes de diagnostic. */
  get clientsCount(): number {
    return this.live.size;
  }

  attach(
    transport: ChannelSocket,
    address: string,
    headers: Record<string, unknown> = {},
  ): ChannelSession {
    const id = randomUUID();
    const handlers = new Map<string, Handler>();

    const socket: ShimSocket = {
      id,
      handshake: { address, headers },
      on: (event, handler) => {
        handlers.set(event, handler);
      },
      emit: (event, payload) => {
        const self = this.live.get(id);
        if (self) this.push(self, event, payload);
      },
      disconnect: () => {
        this.detach(id);
        transport.close();
      },
    };

    const entry: Live = { transport, socket, handlers, lastSeen: this.now(), beating: false };
    this.live.set(id, entry);
    this.connection?.(socket);

    return {
      id,
      receive: (raw) => {
        this.receive(id, raw);
      },
      close: () => {
        this.detach(id);
      },
    };
  }

  // ── plomberie ──────────────────────────────────────────────────────────

  private push(entry: Live, event: string, payload: unknown): void {
    entry.transport.send(encodeFrame({ t: 'ev', e: event, d: payload }));
  }

  private receive(id: string, raw: unknown): void {
    const entry = this.live.get(id);
    if (!entry) return;

    entry.lastSeen = this.now();
    const frame = decodeClientFrame(raw);
    if (frame?.e === 'ping' && !entry.beating) {
      entry.beating = true;
      this.startSweep();
    }
    // Un cadre illisible est ignoré : couper la connexion pour un octet de
    // travers ferait boucler un client déjà en peine.
    if (!frame) return;

    const handler = entry.handlers.get(frame.e);
    const reply: Ack1 = (result) => {
      entry.transport.send(encodeFrame({ t: 'ack', id: frame.id, r: result }));
    };

    if (!handler) {
      reply({ ok: false, error: 'Demande inconnue' });
      return;
    }

    try {
      handler(frame.d as never, reply);
    } catch (error) {
      // Le câblage d'origine attrapait déjà ses erreurs métier ; ce filet ne
      // sert qu'à ce qu'une exception imprévue n'abatte pas la connexion.
      console.error('Demande en échec', frame.e, error);
      reply({ ok: false, error: 'Une erreur inattendue est survenue' });
    }
  }

  /**
   * Ronde des silences. Elle ne tourne que tant qu'un client bat le cœur :
   * un serveur sans joueur, ou avec d'anciens clients seulement, ne se
   * réveille pas pour rien.
   */
  private startSweep(): void {
    if (this.sweepTimer !== null) return;
    const sweep = (): void => {
      this.sweepTimer = null;
      const now = this.now();
      let beating = 0;
      for (const [id, entry] of [...this.live]) {
        if (!entry.beating) continue;
        if (now - entry.lastSeen > SERVER_SILENCE_MS) {
          this.detach(id);
          try {
            entry.transport.close();
          } catch {
            /* déjà fermée */
          }
        } else {
          beating += 1;
        }
      }
      if (beating > 0) this.sweepTimer = this.timers.set(sweep, SILENCE_SWEEP_MS);
    };
    this.sweepTimer = this.timers.set(sweep, SILENCE_SWEEP_MS);
  }

  private detach(id: string): void {
    const entry = this.live.get(id);
    if (!entry) return;
    this.live.delete(id);

    // Prévenu en dernier : le gestionnaire va diffuser aux sièges restants, et
    // cette connexion ne doit plus en faire partie.
    const bye = entry.handlers.get('disconnect');
    try {
      bye?.(undefined as never, () => undefined);
    } catch (error) {
      console.error('Fermeture mal refermée', error);
    }
  }
}
