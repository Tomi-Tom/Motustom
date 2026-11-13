/**
 * La machine à états d'une partie.
 *
 * Deux règles de conception traversent ce fichier.
 *
 * `applyAction` ne modifie jamais l'état reçu (R130) : elle en construit un
 * nouveau. Les tests gèlent l'état d'entrée pour le vérifier.
 *
 * Elle est **synchrone**, alors que les dictionnaires se chargent de façon
 * asynchrone. Le dictionnaire lui est donc passé : le serveur le charge avant la
 * partie (`warmUp`) et le tient prêt. Une machine à états qui attend un fichier
 * au milieu d'une transition est une machine à états dont on ne sait plus dire
 * dans quel état elle est.
 */

import { isSolved, markGuess } from './mark.js';
import {
  CLOCKS,
  DEFAULT_OPTIONS,
  LANGS,
  LENGTHS,
  ROUNDS,
  SEATS,
  TRIES,
  IllegalActionError,
  type Action,
  type GameEvent,
  type GameState,
  type GameStep,
  type Guess,
  type PlayerState,
  type RoomOptions,
} from './types.js';
import { normalizeGuess } from './normalize.js';

export { DEFAULT_OPTIONS };

/** Ce qu'il faut au moteur pour juger une proposition. */
export interface GuessContext {
  /** Les mots acceptés de la langue et de la longueur courantes (R21). */
  accepted: ReadonlySet<string>;
  /** Le siège qui agit (R131). */
  actor: number;
}

/**
 * Normalise des options venues du réseau (R68).
 *
 * Tout ce qui n'appartient pas à la liste des valeurs permises retombe sur le
 * défaut. Une option mal formée ne doit jamais empêcher une table d'exister.
 */
export function sanitizeOptions(raw: unknown): RoomOptions {
  const source: Record<string, unknown> =
    typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};

  const oneOf = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value as T) ? (value as T) : fallback;
  const bool = (key: keyof RoomOptions): boolean =>
    typeof source[key] === 'boolean' ? (source[key] as boolean) : (DEFAULT_OPTIONS[key] as boolean);

  return {
    lang: oneOf(source.lang, LANGS, DEFAULT_OPTIONS.lang),
    // `null` est une valeur légitime ici : c'est « varie » (R66).
    length: source.length === null ? null : oneOf(source.length, LENGTHS, DEFAULT_OPTIONS.length ?? 6),
    tries: oneOf(source.tries, TRIES, DEFAULT_OPTIONS.tries),
    rounds: oneOf(source.rounds, ROUNDS, DEFAULT_OPTIONS.rounds),
    firstLetter: bool('firstLetter'),
    riposte: bool('riposte'),
    carryOver: bool('carryOver'),
    clockSec: oneOf(source.clockSec, CLOCKS, DEFAULT_OPTIONS.clockSec),
  };
}

function emptyPlayer(score = 0): PlayerState {
  return { guesses: [], solved: false, spentMs: 0, outOfTime: false, score };
}

/** Combien de manches il faut gagner pour prendre la partie (R5). */
export function neededWins(rounds: number): number {
  return Math.floor(rounds / 2) + 1;
}

/** Le plafond de manches, garde-fou contre une partie qui n'en finit pas (R45). */
export function maxRounds(rounds: number): number {
  return rounds * 3;
}

export interface CreateOptions {
  options?: unknown;
  /** Le mot de la première manche, déjà tiré par l'appelant (R132). */
  word: string;
}

/** Une partie neuve, plus l'évènement d'ouverture de la première manche. */
export function createGame({ options, word }: CreateOptions): GameStep {
  const clean = sanitizeOptions(options);
  const state: GameState = {
    options: clean,
    players: Array.from({ length: SEATS }, () => emptyPlayer()),
    round: {
      word,
      length: word.length,
      index: 1,
      phase: 'racing',
      firstSolver: null,
      winner: null,
    },
    over: false,
    champion: null,
    endReason: null,
    forfeitedBy: null,
  };
  return { state, events: [roundStarted(state)] };
}

function roundStarted(state: GameState): GameEvent {
  return {
    type: 'round-started',
    index: state.round.index,
    length: state.round.length,
    // La première lettre part avec l'évènement quand l'option est active : c'est
    // une information publique du jeu, pas une fuite (R50).
    firstLetter: state.options.firstLetter ? (state.round.word[0] ?? null) : null,
  };
}

/**
 * La manche suivante, avec son mot.
 *
 * Séparée de `applyAction` parce qu'elle a besoin d'un mot que seul un tirage
 * asynchrone peut fournir. Le serveur l'appelle quand la manche précédente est
 * finie et que la partie continue.
 */
export function startNextRound(state: GameState, word: string): GameStep {
  if (state.over) throw new IllegalActionError('game-over', 'La partie est terminée');
  if (state.round.phase !== 'over') {
    throw new IllegalActionError('round-over', "La manche en cours n'est pas finie");
  }
  const next: GameState = {
    ...state,
    players: state.players.map((player) => emptyPlayer(player.score)),
    round: {
      word,
      length: word.length,
      index: state.round.index + 1,
      phase: 'racing',
      firstSolver: null,
      winner: null,
    },
  };
  return { state: next, events: [roundStarted(next)] };
}

function playerAt(state: GameState, seat: number): PlayerState {
  const player = state.players[seat];
  if (player === undefined) throw new RangeError(`Siège inconnu : ${String(seat)}`);
  return player;
}

/** Vrai si ce siège peut encore proposer un mot dans la manche courante. */
export function canGuess(state: GameState, seat: number): boolean {
  if (state.over || state.round.phase === 'over') return false;
  const player = playerAt(state, seat);
  if (player.solved || player.outOfTime) return false;
  if (player.guesses.length >= state.options.tries) return false;
  // Pendant la riposte, seul l'adversaire de celui qui a trouvé joue (R41).
  if (state.round.phase === 'riposte' && seat === state.round.firstSolver) return false;
  return true;
}

/** Vrai si plus personne ne peut jouer : la manche doit se conclure. */
function nobodyCanPlay(state: GameState): boolean {
  return state.players.every((_, seat) => !canGuess(state, seat));
}

/**
 * Clôt la manche et, si besoin, la partie.
 *
 * Le vainqueur est déjà décidé par l'appelant : `winner` vaut `null` pour une
 * manche nulle (R42), quelle qu'en soit la cause.
 */
function closeRound(state: GameState, winner: number | null, events: GameEvent[]): GameStep {
  const players = state.players.map((player, seat) =>
    seat === winner ? { ...player, score: player.score + 1 } : player,
  );
  const scores = players.map((player) => player.score);
  const needed = neededWins(state.options.rounds);

  let champion: number | null = null;
  let over = false;
  let endReason: GameState['endReason'] = null;
  const leader = scores.indexOf(Math.max(...scores));
  if (scores.some((score) => score >= needed)) {
    champion = leader;
    over = true;
    endReason = 'score';
  } else if (state.round.index >= maxRounds(state.options.rounds)) {
    // Trop de manches nulles : on tranche sur l'avance, et l'égalité reste
    // une égalité (R45).
    const best = Math.max(...scores);
    champion = scores.filter((score) => score === best).length === 1 ? leader : null;
    over = true;
    endReason = 'cap';
  }

  const next: GameState = {
    ...state,
    players,
    round: { ...state.round, phase: 'over', winner },
    over,
    champion,
    endReason,
  };

  const out = [
    ...events,
    {
      type: 'round-over' as const,
      index: state.round.index,
      winner,
      // Le mot n'est révélé qu'ici, jamais avant (R11).
      word: state.round.word,
      scores: [...scores],
    },
  ];
  if (over && endReason !== null) {
    out.push({ type: 'game-over', champion, scores: [...scores], reason: endReason, forfeitedBy: null });
  }
  return { state: next, events: out };
}

function applyGuess(state: GameState, raw: string, ctx: GuessContext): GameStep {
  const seat = ctx.actor;
  const player = playerAt(state, seat);
  const { round, options } = state;

  if (player.solved) throw new IllegalActionError('already-solved', 'Vous avez déjà trouvé');
  if (player.outOfTime) throw new IllegalActionError('no-time-left', 'Votre temps est écoulé');
  if (player.guesses.length >= options.tries) {
    throw new IllegalActionError('no-tries-left', "Vous n'avez plus d'essai");
  }
  if (round.phase === 'riposte' && seat === round.firstSolver) {
    throw new IllegalActionError('round-over', 'La manche est jouée');
  }

  const word = normalizeGuess(raw);

  // Les trois refus qui ne consomment pas d'essai (R22, R23). Ils décrivent une
  // faute de saisie, pas un coup : les compter comme un essai serait une double
  // peine pour une touche mal visée.
  if (word.length !== round.length) {
    throw new IllegalActionError(
      'bad-length',
      `Il faut ${String(round.length)} lettres`,
    );
  }
  if (options.firstLetter && word[0] !== round.word[0]) {
    throw new IllegalActionError(
      'bad-first-letter',
      `Le mot commence par ${String(round.word[0])}`,
    );
  }
  if (!ctx.accepted.has(word)) {
    throw new IllegalActionError('unknown-word', "Ce mot n'est pas dans le dictionnaire");
  }
  if (player.guesses.some((guess) => guess.word === word)) {
    throw new IllegalActionError('already-tried', 'Déjà proposé');
  }

  const marks = markGuess(word, round.word);
  const solved = isSolved(marks);
  const guess: Guess = { word, marks };

  const players = state.players.map((entry, index) =>
    index === seat
      ? { ...entry, guesses: [...entry.guesses, guess], solved }
      : entry,
  );
  const events: GameEvent[] = [
    { type: 'guessed', seat, word, marks: [...marks], solved },
  ];

  let next: GameState = { ...state, players };

  if (solved) {
    const other = 1 - seat;
    const opponent = playerAt(next, other);
    const riposteOpen =
      options.riposte &&
      round.phase === 'racing' &&
      !opponent.solved &&
      !opponent.outOfTime &&
      opponent.guesses.length < options.tries;

    if (riposteOpen) {
      // L'adversaire a droit à un dernier essai pour égaliser (R41).
      next = { ...next, round: { ...next.round, phase: 'riposte', firstSolver: seat } };
      events.push({ type: 'riposte-opened', seat: other });
      return { state: next, events };
    }

    // Sans riposte, ou riposte gagnée par les deux : celui qui avait trouvé le
    // premier garde la manche, et une égalité la rend nulle (R41).
    const winner = round.phase === 'riposte' ? null : seat;
    return closeRound(next, winner, events);
  }

  if (players[seat]?.guesses.length === options.tries) {
    events.push({ type: 'out-of-tries', seat });
  }

  if (round.phase === 'riposte') {
    // La riposte a été jouée sans trouver : celui qui a trouvé le premier gagne.
    return closeRound(next, round.firstSolver, events);
  }

  if (nobodyCanPlay(next)) {
    // Personne n'a trouvé, tout le monde est à sec : manche nulle (R42).
    return closeRound(next, null, events);
  }

  return { state: next, events };
}

function applyTimeout(state: GameState, seat: number): GameStep {
  const player = playerAt(state, seat);
  if (player.outOfTime || player.solved) return { state, events: [] };

  const players = state.players.map((entry, index) =>
    index === seat ? { ...entry, outOfTime: true } : entry,
  );
  const events: GameEvent[] = [{ type: 'out-of-time', seat }];
  const next: GameState = { ...state, players };

  if (state.round.phase === 'riposte' && seat !== state.round.firstSolver) {
    // Le riposteur n'a pas répondu à temps : la manche revient au premier (R70).
    return closeRound(next, state.round.firstSolver, events);
  }
  if (nobodyCanPlay(next)) {
    return closeRound(next, next.round.firstSolver, events);
  }
  return { state: next, events };
}

/**
 * Le forfait : la partie s'arrête et revient à l'adversaire (R73), avec sa
 * raison — l'écran doit pouvoir dire « par forfait de Margot » plutôt
 * qu'afficher une victoire à 0 – 0 sans explication.
 */
function applyForfeit(state: GameState, seat: number, cause: 'abandon' | 'absence'): GameStep {
  const other = 1 - seat;
  const scores = state.players.map((player) => player.score);
  return {
    state: {
      ...state,
      round: { ...state.round, phase: 'over' },
      over: true,
      champion: other,
      endReason: cause,
      forfeitedBy: seat,
    },
    events: [{ type: 'game-over', champion: other, scores: [...scores], reason: cause, forfeitedBy: seat }],
  };
}

/**
 * Applique une action et rend un nouvel état (R130, R131).
 *
 * `ctx.actor` est toujours fourni par le serveur : c'est lui qui fait respecter
 * « chacun sa grille ».
 */
export function applyAction(state: GameState, action: Action, ctx: GuessContext): GameStep {
  if (state.over) throw new IllegalActionError('game-over', 'La partie est terminée');
  if (state.round.phase === 'over' && action.type === 'guess') {
    throw new IllegalActionError('round-over', 'La manche est terminée');
  }

  switch (action.type) {
    case 'guess':
      return applyGuess(state, action.word, ctx);
    case 'timeout':
      return applyTimeout(state, ctx.actor);
    case 'forfeit':
      return applyForfeit(state, ctx.actor, action.cause ?? 'abandon');
    default:
      throw new IllegalActionError('unknown-action', 'Action inconnue');
  }
}
