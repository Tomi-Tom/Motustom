/**
 * Les tables : qui joue où, avec quel jeton, et qui a la main sur le temps.
 *
 * Le moteur ne connaît que la partie. Tout ce qui vit plus longtemps qu'une
 * manche est ici : les sièges, les jetons de reconnexion, les chronomètres, le
 * robot, et l'enchaînement des manches.
 *
 * Trois choses demandent de l'attention dans ce fichier.
 *
 * **Le chronomètre est individuel et court en parallèle** (R67). Les deux
 * joueurs cherchent en même temps : il y a donc deux minuteries actives par
 * manche, pas une. Celle d'un joueur s'arrête dès qu'il trouve ou qu'il est à
 * sec, et le temps déjà consommé est figé à ce moment-là.
 *
 * **Les évènements sont filtrés par destinataire.** `guessed` porte le mot tapé,
 * qui n'appartient qu'à son auteur (R44) : l'adversaire reçoit le même évènement
 * amputé de ses lettres. C'est fait ici, une fois, et non dans chaque appelant.
 *
 * **Le dictionnaire est chargé avant la partie** (`warmUp`), parce que
 * `applyAction` est synchrone et ne peut pas attendre un fichier.
 */

import {
  applyAction,
  botGuess,
  canGuess,
  createGame,
  drawWord,
  sanitizeOptions,
  sanitizeLevel,
  startNextRound,
  thinkDelay,
  revealMs,
  riposteDeadline,
  roundBreakMs,
  roundClockMs,
  viewFor,
  warmUp,
  acceptedWords,
  commonWords,
  createCryptoRng,
  randomId,
  BOT_NAMES,
  LENGTHS,
  PLAYERS,
  RECONNECT_GRACE_MS,
  IllegalActionError,
  type BotLevel,
  type GameEvent,
  type GameState,
  type PlayerInfo,
  type RoomOptions,
  type RoomStatus,
  type RoomView,
  type Rng,
} from '@motustom/engine';

/*
 * Le tempo vit dans le moteur (`engine/src/pacing.ts`), que l'écran lit
 * aussi : la pause entre deux manches (3 s après la révélation de la
 * dernière ligne), la révélation rendue au chrono, le chrono selon la
 * longueur et le délai de riposte.
 */

/** Codes de table : quatre lettres, sans I ni O qui se confondent avec 1 et 0. */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function randomCode(rng: Rng): string {
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += CODE_ALPHABET[rng.nextInt(CODE_ALPHABET.length)];
  }
  return code;
}

/** Réglages du gestionnaire, pour les tests. */
export interface RoomManagerOptions {
  /**
   * Le hasard de la table : mot tiré, longueur, codes, jetons, robot.
   *
   * Par défaut `crypto` : rien de ce qui est tiré ne doit se déduire de
   * l'heure ni d'un message (audit du 13 nov., P1-2). Les tests injectent un
   * générateur à graine pour rejouer une partie à l'identique (R132).
   */
  rng?: Rng;
}

interface Seat {
  id: string;
  name: string;
  token: string;
  socketId: string | null;
  isBot: boolean;
  botLevel: BotLevel;
  disconnectedAt: number | null;
}

export interface Room {
  code: string;
  status: RoomStatus;
  options: RoomOptions;
  hostId: string;
  seats: (Seat | null)[];
  game: GameState | null;
  /** Les mots acceptés de la longueur courante, chargés avant la partie. */
  accepted: ReadonlySet<string>;
  /**
   * Le vocabulaire du robot pour la longueur courante : les mots courants, du
   * plus au moins fréquent. Ce n'est plus la liste de tirage, qui contenait
   * forcément le mot (audit P1-6).
   */
  vocabulary: readonly string[];
  /** Candidats qui restaient au robot après son dernier essai : règle sa réflexion. */
  botRemaining: number;
  /** Fin du chronomètre de chaque siège, en horloge serveur (R67). */
  deadlines: (number | null)[];
  timers: (NodeJS.Timeout | null)[];
  botTimer: NodeJS.Timeout | null;
  roundTimer: NodeJS.Timeout | null;
  touchedAt: number;
}

/** Ce qu'un appelant obtient en entrant à une table. */
export interface JoinOutcome {
  seat: number;
  playerId: string;
  token: string;
}

export type Broadcast = (room: Room, events: GameEvent[]) => void;

/**
 * Retire d'un évènement ce que ce siège n'a pas le droit de voir (R44).
 *
 * Le mot tapé n'appartient qu'à son auteur. Le reste — les marques, donc
 * l'avance — est public : c'est ce qui rend la course lisible.
 */
export function eventFor(event: GameEvent, seat: number): GameEvent {
  if (event.type === 'guessed' && event.seat !== seat) {
    return { ...event, word: '' };
  }
  return event;
}

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private broadcast: Broadcast = () => undefined;
  private readonly rng: Rng;

  constructor(options: RoomManagerOptions = {}) {
    this.rng = options.rng ?? createCryptoRng();
  }

  private token(): string {
    return randomId(this.rng, 24);
  }

  onBroadcast(fn: Broadcast): void {
    this.broadcast = fn;
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  /** La table où ce socket est assis, et son siège. */
  locate(socketId: string): { room: Room; seat: number } | undefined {
    for (const room of this.rooms.values()) {
      const seat = room.seats.findIndex((entry) => entry?.socketId === socketId);
      if (seat >= 0) return { room, seat };
    }
    return undefined;
  }

  createRoom(name: string, options: unknown, socketId: string): { room: Room; join: JoinOutcome } {
    let code = randomCode(this.rng);
    while (this.rooms.has(code)) code = randomCode(this.rng);

    const id = randomId(this.rng, 12);
    const token = this.token();
    const room: Room = {
      code,
      status: 'lobby',
      options: sanitizeOptions(options),
      hostId: id,
      seats: [
        { id, name: cleanName(name), token, socketId, isBot: false, botLevel: 'correct', disconnectedAt: null },
        null,
      ],
      game: null,
      accepted: new Set(),
      vocabulary: [],
      botRemaining: 1000,
      deadlines: [null, null],
      timers: [null, null],
      botTimer: null,
      roundTimer: null,
      touchedAt: Date.now(),
    };
    this.rooms.set(code, room);
    return { room, join: { seat: 0, playerId: id, token } };
  }

  joinRoom(
    code: string,
    name: string,
    token: string | undefined,
    socketId: string,
  ): JoinOutcome | { error: string } {
    const room = this.getRoom(code);
    if (room === undefined) return { error: "Cette table n'existe pas" };

    // Une reprise passe avant tout : le jeton rend sa place à celui qui revient,
    // même si la table est pleine et la partie commencée (R72).
    if (token !== undefined) {
      const seat = room.seats.findIndex((entry) => entry?.token === token);
      const entry = room.seats[seat];
      if (entry != null) {
        entry.socketId = socketId;
        entry.disconnectedAt = null;
        entry.name = cleanName(name) || entry.name;
        room.touchedAt = Date.now();
        return { seat, playerId: entry.id, token: entry.token };
      }
    }

    if (room.status !== 'lobby') return { error: 'La partie a déjà commencé' };
    const free = room.seats.findIndex((entry) => entry === null);
    if (free < 0) return { error: 'La table est complète' };

    const id = randomId(this.rng, 12);
    const fresh = this.token();
    room.seats[free] = {
      id,
      name: cleanName(name),
      token: fresh,
      socketId,
      isBot: false,
      botLevel: 'correct',
      disconnectedAt: null,
    };
    room.touchedAt = Date.now();
    return { seat: free, playerId: id, token: fresh };
  }

  setOptions(room: Room, options: unknown, seat: number): { error: string } | null {
    if (room.status !== 'lobby') return { error: 'La partie a commencé' };
    if (room.seats[seat]?.id !== room.hostId) return { error: "Seul l'hôte règle la table" };
    room.options = sanitizeOptions(options);
    return null;
  }

  addBot(room: Room, level: unknown): { error: string } | null {
    if (room.status !== 'lobby') return { error: 'La partie a commencé' };
    const free = room.seats.findIndex((entry) => entry === null);
    if (free < 0) return { error: 'La table est complète' };
    const botLevel = sanitizeLevel(level);
    room.seats[free] = {
      id: randomId(this.rng, 12),
      name: BOT_NAMES[botLevel],
      token: this.token(),
      socketId: null,
      isBot: true,
      botLevel,
      disconnectedAt: null,
    };
    return null;
  }

  removeBot(room: Room): { error: string } | null {
    if (room.status !== 'lobby') return { error: 'La partie a commencé' };
    const seat = room.seats.findIndex((entry) => entry?.isBot === true);
    if (seat < 0) return { error: 'Aucun robot à retirer' };
    room.seats[seat] = null;
    return null;
  }

  /**
   * Lance la partie.
   *
   * Asynchrone parce que le dictionnaire se charge ici, et seulement ici :
   * `applyAction` le reçoit tout prêt (R21).
   */
  async start(room: Room): Promise<{ error: string } | null> {
    if (room.status !== 'lobby') return { error: 'La partie a déjà commencé' };
    if (room.seats.some((entry) => entry === null)) {
      return { error: 'Il faut être deux pour jouer' };
    }

    await warmUp(room.options.lang, room.options.length);
    const length = this.pickLength(room);
    const word = await drawWord(room.options.lang, length, this.rng);

    room.accepted = await acceptedWords(room.options.lang, length);
    room.vocabulary = await commonWords(room.options.lang, length);
    room.botRemaining = 1000;

    const { state, events } = createGame({ options: room.options, word });
    room.game = state;
    room.status = 'playing';
    this.openRound(room, events);
    return null;
  }

  /** La longueur de la manche : celle des options, ou tirée si « varie » (R66). */
  private pickLength(room: Room): number {
    const fixed = room.options.length;
    if (fixed !== null) return fixed;
    return LENGTHS[this.rng.nextInt(LENGTHS.length)] ?? 6;
  }

  /** Ouvre les chronomètres de la manche et réveille le robot. */
  private openRound(room: Room, events: GameEvent[]): void {
    const game = room.game;
    if (game === null) return;

    const now = Date.now();
    // 90 s pour 6 lettres, 120 s pour 9 au réglage par défaut (R67).
    const limit = roundClockMs(room.options.clockSec, game.round.length);
    for (let seat = 0; seat < PLAYERS; seat += 1) {
      this.clearTimer(room, seat);
      room.deadlines[seat] = null;
      if (limit > 0) this.armTimer(room, seat, now + limit);
    }
    this.scheduleBot(room);
    this.broadcast(room, events);
  }

  /** Fixe l'échéance d'un siège et la minuterie qui la fera tomber. */
  private armTimer(room: Room, seat: number, deadline: number): void {
    this.clearTimer(room, seat);
    room.deadlines[seat] = deadline;
    room.timers[seat] = setTimeout(() => this.fireTimeout(room, seat), Math.max(0, deadline - Date.now()));
  }

  private clearTimer(room: Room, seat: number): void {
    const timer = room.timers[seat];
    if (timer !== null && timer !== undefined) clearTimeout(timer);
    room.timers[seat] = null;
  }

  private clearAllTimers(room: Room): void {
    for (let seat = 0; seat < PLAYERS; seat += 1) {
      this.clearTimer(room, seat);
      room.deadlines[seat] = null;
    }
    if (room.botTimer !== null) clearTimeout(room.botTimer);
    room.botTimer = null;
    if (room.roundTimer !== null) clearTimeout(room.roundTimer);
    room.roundTimer = null;
  }

  private fireTimeout(room: Room, seat: number): void {
    if (room.game === null || room.game.over) return;
    this.clearTimer(room, seat);
    room.deadlines[seat] = null;
    this.step(room, seat, { type: 'timeout' });
  }

  /** Applique une action au nom d'un siège, puis diffuse. */
  step(room: Room, seat: number, action: Parameters<typeof applyAction>[1]): { error: string; code?: string } | null {
    const game = room.game;
    if (game === null) return { error: "La partie n'a pas commencé" };

    try {
      const { state, events } = applyAction(game, action, { accepted: room.accepted, actor: seat });
      room.game = state;
      const now = Date.now();
      room.touchedAt = now;

      // La révélation n'est pas du temps de réflexion : elle est rendue au
      // chrono de celui qui vient de jouer (R67).
      const deadline = room.deadlines[seat];
      if (action.type === 'guess' && deadline !== null && deadline !== undefined) {
        this.armTimer(room, seat, deadline + revealMs(state.round.length));
      }

      // La riposte a son propre délai : 20 s au plus, 30 s sans chrono
      // (R41, R71). Sans lui, celui qui avait trouvé attendait tout le reste
      // du chrono adverse, et pour toujours sans chrono.
      const opened = events.find((event) => event.type === 'riposte-opened');
      if (opened?.type === 'riposte-opened') {
        const left = room.deadlines[opened.seat];
        const remaining = left === null || left === undefined ? null : left - now;
        this.armTimer(room, opened.seat, riposteDeadline(now, remaining));
      }

      // Un joueur qui a fini n'use plus son temps (R67).
      for (let index = 0; index < PLAYERS; index += 1) {
        const player = state.players[index];
        if (player?.solved === true || player?.outOfTime === true) {
          this.clearTimer(room, index);
          room.deadlines[index] = null;
        }
      }

      if (state.round.phase === 'over') {
        this.clearAllTimers(room);
        if (state.over) {
          room.status = 'finished';
        } else {
          // La manche suivante part toute seule, après le temps de lire le mot.
          room.roundTimer = setTimeout(() => {
            void this.nextRound(room);
          }, roundBreakMs(state.round.length));
        }
      } else {
        // Le robot garde son rendez-vous : un essai de l'humain ne relance
        // plus sa réflexion (audit P1-6). Il n'en prend un que s'il n'en a pas.
        this.scheduleBot(room);
      }

      this.broadcast(room, events);
      return null;
    } catch (error) {
      if (error instanceof IllegalActionError) return { error: error.message, code: error.code };
      throw error;
    }
  }

  private async nextRound(room: Room): Promise<void> {
    const game = room.game;
    if (game === null || game.over) return;
    room.roundTimer = null;

    const length = this.pickLength(room);
    const word = await drawWord(room.options.lang, length, this.rng);
    room.accepted = await acceptedWords(room.options.lang, length);
    room.vocabulary = await commonWords(room.options.lang, length);
    room.botRemaining = 1000;

    const { state, events } = startNextRound(game, word);
    room.game = state;
    this.openRound(room, events);
  }

  /**
   * Programme la prochaine proposition du robot, s'il n'en a pas déjà une.
   *
   * Un seul rendez-vous à la fois, et **il n'est jamais annulé par un essai
   * de l'humain** : auparavant, chaque action rappelait cette méthode, qui
   * annulait le rendez-vous en cours. Face à quelqu'un qui tape toutes les
   * 3,5 s, le robot ne jouait plus du tout (audit P1-6). Le rendez-vous ne
   * tombe qu'avec la manche (`clearAllTimers`) ; s'il se réveille alors que
   * le robot ne peut plus jouer, il ne fait rien.
   */
  private scheduleBot(room: Room): void {
    if (room.botTimer !== null) return;

    const game = room.game;
    if (game === null || game.over || game.round.phase === 'over') return;
    const seat = room.seats.findIndex((entry) => entry?.isBot === true);
    if (seat < 0) return;
    const bot = room.seats[seat];
    if (bot == null) return;

    const player = game.players[seat];
    if (player === undefined || player.solved || player.outOfTime) return;
    if (game.round.phase === 'riposte' && seat === game.round.firstSolver) return;

    const rng = this.rng;
    const delay = thinkDelay(bot.botLevel, rng, { length: game.round.length, remaining: room.botRemaining });
    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      const current = room.game;
      if (current === null || current.over || current.round.phase === 'over') return;
      if (!canGuess(current, seat)) return;
      const choice = botGuess(
        room.vocabulary,
        current.players[seat]?.guesses ?? [],
        bot.botLevel,
        rng,
        current.options.firstLetter ? (current.round.word[0] ?? null) : null,
      );
      if (choice === null) return;
      room.botRemaining = choice.remaining;
      this.step(room, seat, { type: 'guess', word: choice.word });
    }, delay);
  }

  /** Marque un joueur absent et démarre son délai de grâce (R72). */
  disconnect(socketId: string): Room | undefined {
    const found = this.locate(socketId);
    if (found === undefined) return undefined;
    const { room, seat } = found;
    const entry = room.seats[seat];
    if (entry == null) return undefined;

    entry.socketId = null;
    entry.disconnectedAt = Date.now();

    if (room.status === 'lobby') {
      // Au salon, partir libère la place tout de suite : personne n'attend.
      room.seats[seat] = null;
      if (room.seats.every((place) => place === null || place.isBot)) {
        this.clearAllTimers(room);
        this.rooms.delete(room.code);
        return undefined;
      }
    }
    return room;
  }

  /** Le joueur part de son plein gré. */
  leave(socketId: string): Room | undefined {
    const found = this.locate(socketId);
    if (found === undefined) return undefined;
    const { room, seat } = found;

    if (room.status === 'playing' && room.game !== null && !room.game.over) {
      this.clearAllTimers(room);
      this.step(room, seat, { type: 'forfeit' });
      room.status = 'finished';
    }
    room.seats[seat] = null;
    if (room.seats.every((place) => place === null || place.isBot)) {
      this.clearAllTimers(room);
      this.rooms.delete(room.code);
      return undefined;
    }
    return room;
  }

  /** Une revanche : même table, même options, scores remis à zéro. */
  async rematch(room: Room): Promise<{ error: string } | null> {
    if (room.status !== 'finished') return { error: "La partie n'est pas finie" };
    if (room.seats.some((entry) => entry === null)) return { error: 'Il manque un joueur' };
    room.status = 'lobby';
    room.game = null;
    this.clearAllTimers(room);
    return this.start(room);
  }

  /**
   * Fait le ménage des absents et des tables mortes.
   *
   * Appelé périodiquement par le serveur. Un joueur absent trop longtemps perd
   * la partie (R73) : un duel n'a pas de suppléant.
   */
  sweep(now = Date.now()): Room[] {
    const changed: Room[] = [];
    for (const room of this.rooms.values()) {
      for (let seat = 0; seat < PLAYERS; seat += 1) {
        const entry = room.seats[seat];
        if (entry == null || entry.isBot || entry.disconnectedAt === null) continue;
        if (now - entry.disconnectedAt < RECONNECT_GRACE_MS) continue;

        if (room.status === 'playing' && room.game !== null && !room.game.over) {
          this.clearAllTimers(room);
          this.step(room, seat, { type: 'forfeit', cause: 'absence' });
          room.status = 'finished';
        }
        room.seats[seat] = null;
        changed.push(room);
      }

      // Une table oubliée depuis deux heures n'intéresse plus personne.
      if (now - room.touchedAt > 2 * 60 * 60 * 1000) {
        this.clearAllTimers(room);
        this.rooms.delete(room.code);
      }
    }
    return changed;
  }

  /** La vue publique de la table, identique pour les deux joueurs. */
  roomView(room: Room): RoomView {
    const players: PlayerInfo[] = [];
    room.seats.forEach((entry, seat) => {
      if (entry == null) return;
      players.push({
        id: entry.id,
        name: entry.name,
        seat,
        connected: entry.socketId !== null || entry.isBot,
        isHost: entry.id === room.hostId,
        isBot: entry.isBot,
        disconnectedUntil:
          entry.disconnectedAt === null ? null : entry.disconnectedAt + RECONNECT_GRACE_MS,
      });
    });

    return {
      code: room.code,
      status: room.status,
      options: { ...room.options },
      hostId: room.hostId,
      players,
      reconnectGraceMs: RECONNECT_GRACE_MS,
      deadlines: [...room.deadlines],
    };
  }

  /** La vue d'un siège sur la partie, ou `null` si aucune partie ne court. */
  gameView(room: Room, seat: number) {
    return room.game === null ? null : viewFor(room.game, seat);
  }

  /** Tous les sièges connectés d'une table, pour la diffusion. */
  audience(room: Room): { seat: number; socketId: string }[] {
    const out: { seat: number; socketId: string }[] = [];
    room.seats.forEach((entry, seat) => {
      if (entry?.socketId != null) out.push({ seat, socketId: entry.socketId });
    });
    return out;
  }

  /** Nombre de tables vivantes, pour la page d'accueil du serveur. */
  size(): number {
    return this.rooms.size;
  }
}

/** Un pseudo présentable : ni vide, ni assez long pour casser la mise en page. */
function cleanName(raw: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  return trimmed.slice(0, 16);
}
