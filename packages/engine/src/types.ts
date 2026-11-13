/** Les types du moteur. Rien ici ne dépend du réseau ni de React. */

/** Les cinq langues jouables (R65). */
export const LANGS = ['fr', 'en', 'es', 'it', 'de'] as const;
export type Lang = (typeof LANGS)[number];

/** Les longueurs de mot disponibles (R66). */
export const LENGTHS = [5, 6, 7, 8, 9] as const;
export type WordLength = (typeof LENGTHS)[number];

/** Le nombre d'essais possibles (R61). */
export const TRIES = [4, 5, 6, 7, 8] as const;

/** Les formats de partie (R60). */
export const ROUNDS = [1, 3, 5, 7] as const;

/** Les chronomètres proposés, en secondes (R67). `0` veut dire aucun. */
export const CLOCKS = [0, 30, 60, 90, 120, 180] as const;

export const SEATS = 2;

/**
 * Les trois marques (R30).
 *
 * Les noms sont ceux du jeu, pas ceux des couleurs : une couleur se change, une
 * règle non. `right` = bien placée, `moved` = présente ailleurs, `none` = absente.
 */
export type Mark = 'right' | 'moved' | 'none';

/** Une proposition et son marquage. */
export interface Guess {
  word: string;
  marks: Mark[];
}

export interface RoomOptions {
  lang: Lang;
  /** `null` pour « varie » : chaque manche tire sa longueur (R66). */
  length: WordLength | null;
  tries: number;
  rounds: number;
  /** La première lettre est inscrite et imposée (R50, R62). */
  firstLetter: boolean;
  /** L'adversaire a droit à un dernier essai quand l'autre trouve (R41, R63). */
  riposte: boolean;
  /** Les lettres bien placées restent inscrites à la ligne suivante (R51, R64). */
  carryOver: boolean;
  /** Secondes par manche et par joueur, `0` pour aucun chronomètre (R67). */
  clockSec: number;
}

export const DEFAULT_OPTIONS: RoomOptions = {
  lang: 'fr',
  length: 6,
  tries: 6,
  rounds: 3,
  firstLetter: true,
  riposte: true,
  carryOver: true,
  clockSec: 90,
};

/** L'état d'un joueur dans la manche courante. */
export interface PlayerState {
  guesses: Guess[];
  /** Vrai dès que ce joueur a trouvé le mot. */
  solved: boolean;
  /** Millisecondes de réflexion déjà consommées dans cette manche (R67). */
  spentMs: number;
  /** Le chronomètre de ce joueur est épuisé pour la manche courante (R70). */
  outOfTime: boolean;
  /** Manches gagnées. */
  score: number;
}

export type RoundPhase = 'racing' | 'riposte' | 'over';

export interface RoundState {
  /** Le mot cherché. Ne sort jamais du serveur avant la fin (R11, R120). */
  word: string;
  length: number;
  index: number;
  phase: RoundPhase;
  /** Le siège qui a trouvé le premier, `null` tant que personne n'a trouvé. */
  firstSolver: number | null;
  /** Le vainqueur de la manche, `null` si elle est nulle (R42). */
  winner: number | null;
}

/**
 * Pourquoi la partie s'est arrêtée, pour que l'écran puisse le dire.
 *
 * — `score` : un joueur a atteint la majorité des manches (R5) ;
 * — `cap` : trop de manches nulles, l'avance tranche (R45) ;
 * — `abandon` : un joueur a quitté la partie (R73) ;
 * — `absence` : un joueur n'est pas revenu dans son délai de grâce (R72, R73).
 *
 * Sans cette raison, une victoire par forfait s'affichait « VOUS GAGNEZ
 * 0 – 0 », sans un mot d'explication (audit P2-15).
 */
export type EndReason = 'score' | 'cap' | 'abandon' | 'absence';

export interface GameState {
  options: RoomOptions;
  players: PlayerState[];
  round: RoundState;
  over: boolean;
  /** Le vainqueur de la partie, une fois `over` (R5). */
  champion: number | null;
  /** Pourquoi la partie s'est arrêtée, `null` tant qu'elle court. */
  endReason: EndReason | null;
  /** Le siège qui a perdu par forfait (`abandon`, `absence`), sinon `null`. */
  forfeitedBy: number | null;
}

export type Action =
  | { type: 'guess'; word: string }
  /** Le temps de ce siège est écoulé (R70). Émise par le serveur, pas par un joueur. */
  | { type: 'timeout' }
  /**
   * Le joueur perd la partie par forfait (R73) : il l'a quittée (`abandon`,
   * par défaut) ou n'est pas revenu à temps (`absence`, émise par le serveur).
   */
  | { type: 'forfeit'; cause?: 'abandon' | 'absence' };

export type GameEvent =
  | { type: 'round-started'; index: number; length: number; firstLetter: string | null }
  | { type: 'guessed'; seat: number; word: string; marks: Mark[]; solved: boolean }
  | { type: 'out-of-tries'; seat: number }
  | { type: 'out-of-time'; seat: number }
  | { type: 'riposte-opened'; seat: number }
  | { type: 'round-over'; index: number; winner: number | null; word: string; scores: number[] }
  | {
      type: 'game-over';
      champion: number | null;
      scores: number[];
      reason: EndReason;
      /** Le siège qui a perdu par forfait, sinon `null`. */
      forfeitedBy: number | null;
    };

export interface GameStep {
  state: GameState;
  events: GameEvent[];
}

/**
 * Le générateur, injecté (R132).
 *
 * Le moteur ne connaît pas `Math.random` : une partie rejouée avec la même
 * graine tire les mêmes mots, ce qui rend les tests et le fuzz possibles.
 */
export interface Rng {
  /** Un entier dans `[0, bound)`. */
  nextInt(bound: number): number;
}

/**
 * Un refus du moteur, avec un code que le client peut traduire.
 *
 * Le message est en français et lisible tel quel ; le code existe pour que
 * l'écran puisse réagir différemment selon la faute — un mot trop court se
 * corrige sur place, un mot inconnu demande autre chose.
 */
export class IllegalActionError extends Error {
  constructor(
    readonly code: IllegalCode,
    message: string,
  ) {
    super(message);
    this.name = 'IllegalActionError';
  }
}

export type IllegalCode =
  | 'game-over'
  | 'round-over'
  | 'already-solved'
  | 'bad-length'
  | 'bad-first-letter'
  | 'unknown-word'
  | 'already-tried'
  | 'no-tries-left'
  | 'no-time-left'
  | 'unknown-action';
