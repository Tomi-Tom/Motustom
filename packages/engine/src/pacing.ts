/**
 * Le tempo partagé : les durées que le serveur et l'écran doivent tenir
 * ensemble.
 *
 * Le serveur ne montre rien, mais il décide quand le temps court : s'il
 * ignore combien dure une révélation, il la prend sur le chrono du joueur ;
 * s'il ignore combien dure le moment « Mot ! », il relance la manche pendant
 * que l'écran la retient encore. Ces nombres vivent donc ici, dans le moteur,
 * et le client les lit au lieu de les recopier (`client.ts` les exporte).
 *
 * Rien ici ne dépend d'un hôte : des nombres et des fonctions pures.
 */

/** Pas entre deux lettres qui se retournent, à la révélation d'un essai. */
export const REVEAL_STEP_MS = 170;

/** Ce qui suit la dernière lettre : sa propre rotation, jusqu'au repos. */
export const REVEAL_TAIL_MS = 80;

/**
 * Durée de la révélation d'un essai de `length` lettres.
 *
 * 1,1 s pour 6 lettres, 1,6 s pour 9 : le rythme prévu pour l'habillage
 * « Grand Loto ». Le serveur la rend au chrono du joueur (R67) : le temps
 * passé à regarder ses lettres se retourner n'est pas du temps de réflexion.
 */
export function revealMs(length: number): number {
  return REVEAL_STEP_MS * length + REVEAL_TAIL_MS;
}

/** L'instant où la lettre `index` (à partir de 0) commence à se retourner. */
export function letterDelayMs(index: number): number {
  return REVEAL_STEP_MS * index;
}

/**
 * Pause entre la fin d'une manche et l'ouverture de la suivante, **après**
 * la révélation de la dernière ligne.
 *
 * 3 s : la ligne gagnante suivie du plein écran « Mot ! » dure environ 2,5 s
 * pour 6 lettres et 2,8 s pour 9. Avec 2 s, l'écran retenait encore la
 * manche suivante, et le joueur perdait ce temps sur son chrono.
 */
export const BETWEEN_ROUNDS_MS = 3_000;

/**
 * Temps total entre l'essai qui clôt une manche et l'ouverture de la
 * suivante : la révélation de cette ligne, puis la pause.
 */
export function roundBreakMs(length: number): number {
  return revealMs(length) + BETWEEN_ROUNDS_MS;
}

/**
 * Le chrono d'une manche, selon la longueur du mot (R67).
 *
 * Le réglage de la table (90 s par défaut) vaut pour 5 et 6 lettres ; au-delà,
 * chaque lettre ajoute un neuvième du réglage : 100 s à 7 lettres, 110 s à 8,
 * 120 s à 9 pour le réglage par défaut. Un mot long se tape plus lentement et
 * demande plus d'essais : à 90 s fixes, deux manches sur trois à 9 lettres
 * finissaient au chrono (simulation de l'audit). `0` reste « aucun chrono ».
 */
export function roundClockMs(clockSec: number, length: number): number {
  if (clockSec <= 0) return 0;
  const extra = Math.max(0, length - 6);
  return Math.round(clockSec * 1000 * (1 + extra / 9));
}

/**
 * Délai propre à la riposte (R41, R71).
 *
 * Celui qui a trouvé attendait jusqu'à tout le reste du chrono adverse (80 s
 * mesurées), et pour toujours sans chrono. La riposte dure désormais au plus
 * 20 s — moins s'il reste moins au chrono —, et 30 s quand la table n'a pas
 * de chrono. Le compte à rebours est l'échéance du riposteur, dans
 * `RoomView.deadlines`.
 */
export const RIPOSTE_MS = 20_000;
export const RIPOSTE_NO_CLOCK_MS = 30_000;

/** L'échéance de la riposte, à partir de `now`, pour un chrono restant `remainingMs` (`null` : aucun). */
export function riposteDeadline(now: number, remainingMs: number | null): number {
  if (remainingMs === null) return now + RIPOSTE_NO_CLOCK_MS;
  return now + Math.min(RIPOSTE_MS, Math.max(0, remainingMs));
}

/** Toutes les durées, d'un bloc, pour qui veut les afficher ou les tester. */
export const PACE = {
  revealStepMs: REVEAL_STEP_MS,
  revealTailMs: REVEAL_TAIL_MS,
  betweenRoundsMs: BETWEEN_ROUNDS_MS,
  riposteMs: RIPOSTE_MS,
  riposteNoClockMs: RIPOSTE_NO_CLOCK_MS,
} as const;
