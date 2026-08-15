/**
 * Le marquage : le cœur du jeu, et le seul endroit où tout le monde se trompe.
 *
 * L'erreur classique tient en une ligne : marquer « présente ailleurs » toute
 * lettre qui apparaît quelque part dans le mot cherché. Contre « SOLDE », la
 * proposition « ELLES » recevrait alors trois marques — deux « L » et deux « E »
 * — alors que le mot n'a qu'un « L » et qu'un « E ». Le joueur en déduit un mot
 * à deux « L », et il a raison de le déduire : c'est le jeu qui lui a menti.
 *
 * D'où les deux passes, dans cet ordre, qui sont la règle R31 puis R32 :
 *
 * 1. on marque toutes les lettres bien placées, et on retire chacune du stock
 *    de lettres disponibles ;
 * 2. on parcourt la proposition de gauche à droite, et l'on ne marque « présente
 *    ailleurs » que tant qu'il reste des exemplaires dans le stock.
 *
 * Le sens de parcours de la seconde passe est arbitraire mais doit être fixé :
 * contre « SOLDE », la proposition « ELLES » marque son premier « L », pas le
 * second. Tous les jeux du genre marquent de gauche à droite, et le joueur le
 * sait sans l'avoir appris.
 */

import type { Mark } from './types.js';

/**
 * Marque une proposition contre le mot cherché (R30 à R34).
 *
 * Les deux mots sont supposés déjà normalisés — majuscules, sans accent — et de
 * même longueur. La validation vit ailleurs : cette fonction ne fait que compter.
 */
export function markGuess(guess: string, target: string): Mark[] {
  const size = guess.length;
  const marks: Mark[] = new Array<Mark>(size).fill('none');

  // Le stock de lettres encore disponibles pour la seconde passe.
  const left = new Map<string, number>();
  for (let i = 0; i < size; i += 1) {
    const letter = target[i];
    if (letter === undefined) continue;
    if (guess[i] === letter) {
      marks[i] = 'right';
      continue;
    }
    left.set(letter, (left.get(letter) ?? 0) + 1);
  }

  for (let i = 0; i < size; i += 1) {
    if (marks[i] === 'right') continue;
    const letter = guess[i];
    if (letter === undefined) continue;
    const remaining = left.get(letter) ?? 0;
    if (remaining > 0) {
      marks[i] = 'moved';
      left.set(letter, remaining - 1);
    }
  }

  return marks;
}

/** Vrai si la proposition est le mot cherché. */
export function isSolved(marks: readonly Mark[]): boolean {
  return marks.length > 0 && marks.every((mark) => mark === 'right');
}

/**
 * Ce que le joueur sait de chaque lettre de l'alphabet, d'après ses essais.
 *
 * Sert au clavier de l'écran, qui grise ce qui est exclu. C'est une synthèse de
 * ce que le joueur a déjà sous les yeux, pas une aide au choix (R52) : la
 * calculer côté moteur évite que chaque écran la refasse à sa façon, et
 * qu'un client se trompe en la refaisant.
 */
export function letterState(guesses: readonly { word: string; marks: readonly Mark[] }[]): Record<string, Mark> {
  const rank: Record<Mark, number> = { none: 0, moved: 1, right: 2 };
  const out: Record<string, Mark> = {};
  for (const guess of guesses) {
    for (let i = 0; i < guess.word.length; i += 1) {
      const letter = guess.word[i];
      const mark = guess.marks[i];
      if (letter === undefined || mark === undefined) continue;
      const current = out[letter];
      // Une lettre ne redescend jamais : trouvée bien placée une fois, elle le
      // reste, même si un essai ultérieur la place mal.
      if (current === undefined || rank[mark] > rank[current]) out[letter] = mark;
    }
  }
  return out;
}

/**
 * La ligne de départ de l'essai suivant, quand le report est actif (R51).
 *
 * On garde les lettres bien placées et l'on efface le reste. Ce n'est pas une
 * suggestion : le joueur peut tout effacer. C'est un service de saisie, celui
 * que rend le plateau télévisé en laissant les lettres rouges affichées.
 */
export function carriedOver(
  guesses: readonly { word: string; marks: readonly Mark[] }[],
  length: number,
): (string | null)[] {
  const row: (string | null)[] = new Array<string | null>(length).fill(null);
  for (const guess of guesses) {
    for (let i = 0; i < length; i += 1) {
      if (guess.marks[i] === 'right') row[i] = guess.word[i] ?? null;
    }
  }
  return row;
}
