/**
 * Le robot de table, pour jouer quand personne n'est là.
 *
 * Il ne triche pas : il ne voit pas le mot cherché, seulement ses propres
 * marques, exactement comme un joueur. Sa méthode est celle de n'importe qui —
 * garder les mots encore compatibles avec ce qu'on sait, et en prendre un.
 *
 * Il cherchait dans la liste de tirage, qui contient forcément le mot : le
 * niveau « Correct » trouvait 100 % des mots en 2,7 essais et 16 s (audit du
 * 13 nov., P1-6). C'était un mur. Il cherche maintenant dans un
 * **vocabulaire** : les formes courantes de la langue, de la plus à la moins
 * fréquente (`commonWords`), dont il ne connaît qu'une part selon son niveau.
 * Ce qui fait son niveau :
 *
 * — **son vocabulaire** : un mot rare qu'il ne connaît pas, il ne le trouvera
 *   pas, comme un joueur ;
 * — **sa rigueur** : `tranquille` ne retient que les lettres bien placées ;
 *   `correct` oublie de temps en temps une lettre « présente ailleurs » ;
 *   `redoutable` applique tout ;
 * — **son choix** : parmi les candidats, il pense d'abord aux mots courants ;
 * — **son temps** : il réfléchit plus longtemps quand il reste beaucoup de
 *   possibilités et quand le mot est long, avec la dispersion d'un humain.
 */

import { markGuess } from './mark.js';
import type { BotLevel } from './protocol.js';
import type { Guess, Mark, Rng } from './types.js';

export const BOT_NAMES: Record<BotLevel, string> = {
  tranquille: 'Lettrine',
  correct: 'Scriptor',
  redoutable: 'Verbatim',
};

interface Profile {
  /** Part du vocabulaire courant qu'il connaît, et un plancher en mots. */
  knows: number;
  floor: number;
  /** Probabilité, à chaque essai, d'oublier les lettres jaunes d'une ligne. */
  forgets: number;
  /** Il choisit parmi cette part des candidats, les plus courants d'abord. */
  focus: number;
  /** Réflexion médiane pour un mot de 6 lettres, en millisecondes. */
  thinkMs: number;
}

export const BOT_PROFILES: Record<BotLevel, Profile> = {
  tranquille: { knows: 0.3, floor: 500, forgets: 1, focus: 1, thinkMs: 17_000 },
  correct: { knows: 0.6, floor: 1200, forgets: 0.5, focus: 1, thinkMs: 14_000 },
  redoutable: { knows: 1, floor: 0, forgets: 0, focus: 0.15, thinkMs: 6_000 },
};

/** Les bornes de la réflexion : jamais un réflexe, jamais une sieste. */
export const BOT_THINK_BOUNDS_MS: [number, number] = [2_500, 45_000];

/** Ce que le robot sait de la situation quand il réfléchit. */
export interface ThinkContext {
  /** Longueur du mot. */
  length?: number;
  /** Candidats encore possibles à ses yeux (après son dernier essai). */
  remaining?: number;
}

/** Un tirage log-normal de médiane `median` : la dispersion d'un humain. */
function logNormal(median: number, sigma: number, rng: Rng): number {
  const u = (rng.nextInt(1_000_000) + 1) / 1_000_001;
  const v = (rng.nextInt(1_000_000) + 1) / 1_000_001;
  const gauss = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return median * Math.exp(sigma * gauss);
}

/**
 * Le délai de réflexion avant une proposition.
 *
 * Proportionnel à la longueur du mot (taper 9 lettres prend plus de temps
 * que 6), plus long quand il reste beaucoup de candidats, plus court quand
 * il n'en reste qu'un ou deux — un joueur qui « voit » le mot le tape vite.
 */
export function thinkDelay(level: BotLevel, rng: Rng, context: ThinkContext = {}): number {
  const { thinkMs } = BOT_PROFILES[level];
  const length = context.length ?? 6;
  const remaining = context.remaining ?? 100;
  const doubt = 0.6 + 0.4 * Math.min(1, Math.log10(remaining + 1) / 2);
  const median = thinkMs * (0.55 + (0.45 * length) / 6) * doubt;
  const [low, high] = BOT_THINK_BOUNDS_MS;
  return Math.round(Math.min(high, Math.max(low, logNormal(median, 0.35, rng))));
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
  // Une ligne lue à moitié : seules les lettres bien placées sont retenues.
  return marks.every((mark, index) => guess.marks[index] !== 'right' || mark === 'right');
}

/** Compte les voyelles distinctes, pour choisir une ouverture qui informe. */
function vowelScore(word: string): number {
  return new Set([...word].filter((letter) => 'AEIOU'.includes(letter))).size;
}

/** La part du vocabulaire qu'un niveau connaît. */
export function knownVocabulary(vocabulary: readonly string[], level: BotLevel): readonly string[] {
  const { knows, floor } = BOT_PROFILES[level];
  const size = Math.min(vocabulary.length, Math.max(floor, Math.round(vocabulary.length * knows)));
  return vocabulary.slice(0, size);
}

export interface BotChoice {
  word: string;
  /** Combien de candidats restaient : sert au temps de réflexion et aux tests. */
  remaining: number;
}

/**
 * Le prochain mot du robot.
 *
 * `vocabulary` : les mots courants de la manche, **du plus au moins
 * fréquent** (`commonWords`). Le robot n'en connaît qu'une part selon son
 * niveau, et il pense d'abord aux plus courants.
 */
export function botGuess(
  vocabulary: readonly string[],
  guesses: readonly Guess[],
  level: BotLevel,
  rng: Rng,
  firstLetter: string | null,
): BotChoice | null {
  const profile = BOT_PROFILES[level];
  const known = knownVocabulary(vocabulary, level);
  const tried = new Set(guesses.map((guess) => guess.word));

  // Une ligne dont il oublie les jaunes ce tour-ci : l'erreur d'un joueur
  // pressé, qui retient où sont les rouges et perd de vue le reste.
  const forgotten =
    guesses.length > 0 && rng.nextInt(1000) < profile.forgets * 1000 ? rng.nextInt(guesses.length) : -1;

  const usable = (word: string): boolean =>
    !tried.has(word) && (firstLetter === null || word[0] === firstLetter);
  let candidates = known.filter(
    (word) =>
      usable(word) &&
      guesses.every((guess, index) => stillPossible(word, guess, profile.forgets < 1 && index !== forgotten)),
  );

  // Aucun candidat ne colle : le mot n'est pas dans son vocabulaire, ou il
  // s'est enfermé en oubliant un indice. Il joue alors un mot qui respecte au
  // moins les lettres bien placées, comme un joueur qui tente sa chance.
  if (candidates.length === 0) {
    candidates = known.filter((word) => usable(word) && guesses.every((guess) => stillPossible(word, guess, false)));
  }
  if (candidates.length === 0) candidates = known.filter(usable);
  if (candidates.length === 0) return null;

  if (level === 'redoutable' && guesses.length === 0) {
    // La première proposition ne peut rien éliminer par déduction : autant
    // qu'elle teste le plus de lettres possible.
    const head = candidates.slice(0, 400);
    const best = Math.max(...head.map(vowelScore));
    const rich = head.filter((word) => vowelScore(word) === best);
    const pick = rich[rng.nextInt(rich.length)];
    if (pick !== undefined) return { word: pick, remaining: candidates.length };
  }

  // Les candidats sont dans l'ordre de fréquence : il pense d'abord aux mots
  // courants, sans jamais être certain de tomber sur le plus courant.
  const span = Math.max(1, Math.ceil(candidates.length * profile.focus));
  const word = candidates[rng.nextInt(span)];
  return word === undefined ? null : { word, remaining: candidates.length };
}

/** Le niveau, tel qu'il arrive du réseau : on n'accepte que les trois connus. */
export function sanitizeLevel(raw: unknown): BotLevel {
  return raw === 'tranquille' || raw === 'redoutable' || raw === 'correct'
    ? raw
    : 'correct';
}

export type { Mark };
