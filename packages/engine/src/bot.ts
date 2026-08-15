/**
 * Le robot de table, pour jouer quand personne n'est là.
 *
 * Il ne triche pas : il ne voit pas le mot cherché, seulement ses propres
 * marques, exactement comme un joueur. Sa méthode est celle de n'importe qui —
 * garder les mots encore compatibles avec ce qu'on sait, et en prendre un.
 *
 * Ce qui fait son niveau n'est pas son intelligence mais sa **vitesse** et sa
 * **rigueur** :
 *
 * — `tranquille` réfléchit longtemps et ne retient qu'une partie des indices :
 *   il ignore les lettres « présentes ailleurs », comme un débutant qui n'en
 *   fait rien ;
 * — `correct` applique tous les indices, à une allure humaine ;
 * — `redoutable` applique tout, vite, et commence par un mot riche en voyelles,
 *   ce qui est la seule vraie ouverture du jeu.
 *
 * Un robot qui trouverait en deux coups à tous les coups ne serait pas un
 * adversaire, ce serait un mur. Le plafond est ici la chance du tirage, pas un
 * handicap artificiel qu'il faudrait doser.
 */

import { markGuess } from './mark.js';
import type { BotLevel } from './protocol.js';
import type { Guess, Mark, Rng } from './types.js';

/** Le temps de réflexion, en millisecondes, avant chaque proposition. */
export const BOT_THINK_MS: Record<BotLevel, [number, number]> = {
  tranquille: [7000, 13000],
  correct: [4000, 8000],
  redoutable: [2200, 4500],
};

export const BOT_NAMES: Record<BotLevel, string> = {
  tranquille: 'Lettrine',
  correct: 'Scriptor',
  redoutable: 'Verbatim',
};

/** Un délai de réflexion tiré dans la fourchette du niveau. */
export function thinkDelay(level: BotLevel, rng: Rng): number {
  const [low, high] = BOT_THINK_MS[level];
  return low + rng.nextInt(Math.max(1, high - low));
}

/**
 * Un mot reste-t-il possible au vu d'une proposition déjà marquée ?
 *
 * La vérification exacte tient en une ligne : si l'on avait proposé le même mot
 * contre ce candidat, aurait-on obtenu les mêmes marques ? Cette formulation
 * traite les doublons correctement sans avoir à les traiter — c'est `markGuess`
 * qui s'en charge, et il n'y a donc qu'un seul endroit où cette subtilité vit.
 */
function stillPossible(candidate: string, guess: Guess, strict: boolean): boolean {
  const marks = markGuess(guess.word, candidate);
  if (strict) return marks.every((mark, index) => mark === guess.marks[index]);
  // Le robot tranquille ne retient que les lettres bien placées : il laisse
  // passer des candidats qu'un joueur attentif aurait éliminés.
  return marks.every(
    (mark, index) => guess.marks[index] !== 'right' || mark === 'right',
  );
}

/** Compte les voyelles distinctes, pour choisir une ouverture qui informe. */
function vowelScore(word: string): number {
  return new Set([...word].filter((letter) => 'AEIOU'.includes(letter))).size;
}

export interface BotChoice {
  word: string;
  /** Combien de candidats restaient : sert aux tests, jamais à l'écran. */
  remaining: number;
}

/**
 * Le prochain mot du robot.
 *
 * `pool` est la liste des mots à deviner de la manche : le robot cherche parmi
 * les mots courants, comme un joueur, et non parmi les quarante mille formes
 * conjuguées que le dictionnaire accepte.
 */
export function botGuess(
  pool: readonly string[],
  guesses: readonly Guess[],
  level: BotLevel,
  rng: Rng,
  firstLetter: string | null,
): BotChoice | null {
  const strict = level !== 'tranquille';
  const tried = new Set(guesses.map((guess) => guess.word));

  let candidates = pool.filter(
    (word) =>
      !tried.has(word) &&
      (firstLetter === null || word[0] === firstLetter) &&
      guesses.every((guess) => stillPossible(word, guess, strict)),
  );

  // Aucun candidat ne colle : le robot s'est enfermé, souvent parce qu'il a
  // ignoré un indice. Il repart de la liste entière plutôt que de ne rien
  // jouer, ce qui vaut mieux qu'un siège qui se fige.
  if (candidates.length === 0) {
    candidates = pool.filter((word) => !tried.has(word));
    if (candidates.length === 0) return null;
  }

  if (level === 'redoutable' && guesses.length === 0) {
    // La première proposition ne peut rien éliminer par déduction : autant
    // qu'elle teste le plus de lettres possible.
    const best = Math.max(...candidates.slice(0, 400).map(vowelScore));
    const rich = candidates.filter((word) => vowelScore(word) === best);
    const pick = rich[rng.nextInt(rich.length)];
    if (pick !== undefined) return { word: pick, remaining: candidates.length };
  }

  const word = candidates[rng.nextInt(candidates.length)];
  return word === undefined ? null : { word, remaining: candidates.length };
}

/** Le niveau, tel qu'il arrive du réseau : on n'accepte que les trois connus. */
export function sanitizeLevel(raw: unknown): BotLevel {
  return raw === 'tranquille' || raw === 'redoutable' || raw === 'correct'
    ? raw
    : 'correct';
}

export type { Mark };
