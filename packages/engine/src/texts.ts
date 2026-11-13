/**
 * Les phrases que le moteur sait dire juste, et que l'écran reprend.
 *
 * Trois textes étaient faux à l'écran (audit P2-15) : « 1 essais restants »,
 * une manche nulle racontée comme une manche trouvée, et une victoire par
 * forfait affichée « VOUS GAGNEZ 0 – 0 » sans un mot. Ils dépendent de règles
 * (R41, R42, R73) : ils vivent donc à côté d'elles.
 */

import type { EndReason } from './types.js';

/** « 1 essai », « 2 essais », « 0 essai » : en français, zéro est singulier. */
export function essais(count: number, adjective = ''): string {
  const plural = Math.abs(count) >= 2;
  const noun = plural ? 'essais' : 'essai';
  const suffix = adjective === '' ? '' : ` ${adjective}${plural ? 's' : ''}`;
  return `${String(count)} ${noun}${suffix}`;
}

/** L'issue d'une manche, vue d'un siège : gagnée, perdue ou nulle (R41, R42). */
export type RoundOutcome = 'gagnée' | 'perdue' | 'nulle';

export function roundOutcome(winner: number | null, seat: number): RoundOutcome {
  if (winner === null) return 'nulle';
  return winner === seat ? 'gagnée' : 'perdue';
}

/**
 * Pourquoi une manche est nulle, en une phrase (R41, R42, R71).
 *
 * `bothSolved` : les deux ont trouvé, la riposte a égalisé.
 */
export function drawReason(bothSolved: boolean): string {
  return bothSolved
    ? 'Manche nulle : la riposte a égalisé, le point ne va à personne.'
    : 'Manche nulle : personne n’a trouvé, le point ne va à personne.';
}

/**
 * La raison de la fin de partie, vue d'un siège, avec le nom de l'adversaire.
 *
 * Rend `null` quand il n'y a rien à expliquer au-delà du score (`score`).
 */
export function endExplanation(
  reason: EndReason | null,
  seat: number,
  forfeitedBy: number | null,
  opponentName: string,
): string | null {
  switch (reason) {
    case 'abandon':
      return forfeitedBy === seat
        ? 'Vous avez quitté la partie : elle revient à votre adversaire.'
        : `Victoire par forfait : ${opponentName} a quitté la partie.`;
    case 'absence':
      return forfeitedBy === seat
        ? 'Vous n’êtes pas revenu à temps : la partie revient à votre adversaire.'
        : `Victoire par forfait : ${opponentName} n’est pas revenu dans la minute.`;
    case 'cap':
      return 'Trop de manches nulles : la partie revient à celui qui mène.';
    default:
      return null;
  }
}
