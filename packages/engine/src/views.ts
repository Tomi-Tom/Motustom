/**
 * La vue d'un siège.
 *
 * Contrairement au Yams, il y a ici deux choses à cacher, et les deux comptent :
 *
 * — **le mot cherché** (R11, R120). Il n'apparaît qu'une fois la manche finie.
 *   Ce n'est pas une précaution théorique : le mot passerait dans la charge
 *   utile du socket, visible dans l'onglet réseau de n'importe quel navigateur.
 *
 * — **les lettres de l'adversaire** (R44). On voit ses marques, donc son avance,
 *   jamais ce qu'il a tapé. Sans cela, un joueur lit les propositions de l'autre
 *   et hérite de son travail. Avec, la course reste une course.
 *
 * La projection est donc l'endroit le plus sensible du moteur : un champ oublié
 * ici, et le jeu n'a plus d'intérêt.
 */

import { carriedOver, letterState } from './mark.js';
import { canGuess, neededWins } from './game.js';
import type { EndReason, GameState, Mark, RoomOptions } from './types.js';

/** Ma grille : les mots que j'ai tapés, avec leurs marques. */
export interface MyRow {
  word: string;
  marks: Mark[];
}

/** La grille de l'adversaire : les marques seules (R44). */
export type ShadowRow = Mark[];

export interface GameView {
  seat: number;
  options: RoomOptions;
  round: {
    index: number;
    length: number;
    phase: 'racing' | 'riposte' | 'over';
    /** La première lettre, si l'option la donne (R50). */
    firstLetter: string | null;
    /** Le mot, uniquement une fois la manche finie (R11). */
    word: string | null;
    winner: number | null;
    /** Qui a trouvé le premier, pour dire à l'écran ce qui se passe. */
    firstSolver: number | null;
  };
  /** Mes lignes, avec les lettres. */
  rows: MyRow[];
  /** Les lignes de l'adversaire, sans les lettres. */
  shadow: ShadowRow[];
  /** Ce que je sais de chaque lettre, pour le clavier. */
  letters: Record<string, Mark>;
  /** La ligne de départ du prochain essai, si le report est actif (R51). */
  carry: (string | null)[];
  scores: number[];
  /** Manches à gagner pour prendre la partie (R5). */
  needed: number;
  solved: boolean[];
  outOfTime: boolean[];
  /** Millisecondes déjà consommées par chacun (R67). */
  spentMs: number[];
  triesLeft: number[];
  /** Vrai si je peux proposer un mot maintenant. */
  canGuess: boolean;
  over: boolean;
  champion: number | null;
  /**
   * Pourquoi la partie s'est arrêtée (`score`, `cap`, `abandon`, `absence`).
   * Facultatif pour les vues construites à la main (tests de l'écran) ; le
   * serveur le remplit toujours.
   */
  endReason?: EndReason | null;
  /** Le siège qui a perdu par forfait, sinon `null`. */
  forfeitedBy?: number | null;
}

export function viewFor(state: GameState, seat: number): GameView {
  const me = state.players[seat];
  const other = state.players[1 - seat];
  const done = state.round.phase === 'over';

  const rows: MyRow[] = (me?.guesses ?? []).map((guess) => ({
    word: guess.word,
    marks: [...guess.marks],
  }));

  return {
    seat,
    options: { ...state.options },
    round: {
      index: state.round.index,
      length: state.round.length,
      phase: state.round.phase,
      firstLetter: state.options.firstLetter ? (state.round.word[0] ?? null) : null,
      // La seule ligne de ce fichier qui décide vraiment de quelque chose.
      word: done || state.over ? state.round.word : null,
      winner: state.round.winner,
      firstSolver: state.round.firstSolver,
    },
    rows,
    // Les marques de l'autre, sans un seul caractère de son mot.
    shadow: (other?.guesses ?? []).map((guess) => [...guess.marks]),
    letters: letterState(rows),
    carry: state.options.carryOver ? carriedOver(rows, state.round.length) : [],
    scores: state.players.map((player) => player.score),
    needed: neededWins(state.options.rounds),
    solved: state.players.map((player) => player.solved),
    outOfTime: state.players.map((player) => player.outOfTime),
    spentMs: state.players.map((player) => player.spentMs),
    triesLeft: state.players.map((player) => Math.max(0, state.options.tries - player.guesses.length)),
    canGuess: canGuess(state, seat),
    over: state.over,
    champion: state.champion,
    endReason: state.endReason,
    forfeitedBy: state.forfeitedBy,
  };
}
