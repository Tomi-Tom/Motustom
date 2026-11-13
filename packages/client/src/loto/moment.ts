/**
 * Les temps de la révélation et du plein écran « Mot ! ».
 *
 * Tout ce que l'écran met en scène tient ici, en millisecondes. Les durées
 * qui engagent le chrono viennent du moteur (`engine/src/pacing.ts`), que le
 * serveur lit aussi :
 *
 * - une ligne jouée se révèle en `revealMs(n)` (170 ms par lettre + 80 ms),
 *   exactement le temps que le serveur rend au chrono de celui qui joue : ce
 *   qu'on passe à regarder ses lettres s'allumer n'est pas pris sur sa
 *   réflexion ;
 * - la manche suivante s'ouvre `roundBreakMs(n)` après l'essai qui clôt la
 *   manche (révélation + `BETWEEN_ROUNDS_MS`, 3 s). La ligne gagnante puis
 *   « Mot ! » tiennent dedans avec plus d'une seconde de marge (test
 *   `loto.test.tsx`) : `Duel.tsx` ne retient donc jamais la nouvelle manche
 *   sur le chrono du joueur.
 */

import { letterDelayMs, REVEAL_STEP_MS, REVEAL_TAIL_MS, revealMs } from '@motustom/engine';

/** Une bien placée se fait attendre un peu plus : c'est elle qu'on espère. */
export const BONUS_PLACE = 1.15;
/**
 * Le grésillement d'une case de la grille, du premier éclair à la lumière
 * stable : un pas et la traîne du moteur, pour que la dernière case se pose
 * pile à `revealMs(n)`.
 */
export const ALLUMAGE_MS = REVEAL_STEP_MS + REVEAL_TAIL_MS;
/** Le grésillement d'une case du plein écran, hors chrono. */
export const ALLUMAGE_MOT_MS = 300;
/** La ligne gagnante va plus vite : le plein écran la reprend case par case. */
export const PAS_GAGNANT_MS = 80;

/**
 * Le départ de chaque case d'une ligne qui se révèle, en millisecondes.
 *
 * Le rythme n'est pas un métronome : chaque bien placée retient la suivante
 * d'un sixième de pas. Les écarts sont ensuite resserrés pour que la dernière
 * case parte à `letterDelayMs(n - 1)`, comme le moteur le compte : la ligne
 * dure ainsi exactement `revealMs(n)`, quelles que soient ses marques.
 */
export function departsRevelation(marques: readonly string[], gagnante: boolean): number[] {
  const n = marques.length;
  if (gagnante) return marques.map((_, i) => i * PAS_GAGNANT_MS);
  const bruts: number[] = [];
  let t = 0;
  for (const m of marques) {
    bruts.push(t);
    t += REVEAL_STEP_MS * (m === 'right' ? BONUS_PLACE : 1);
  }
  const dernier = bruts[n - 1] ?? 0;
  const cible = letterDelayMs(Math.max(0, n - 1));
  const echelle = dernier === 0 ? 1 : cible / dernier;
  return bruts.map((d, i) => (i === n - 1 ? cible : Math.round(d * echelle)));
}

/** Durée totale d'une révélation : départ de la dernière case + son allumage. */
export function dureeRevelation(marques: readonly string[], gagnante: boolean): number {
  if (!gagnante) return revealMs(marques.length);
  const d = departsRevelation(marques, gagnante);
  return (d[d.length - 1] ?? 0) + ALLUMAGE_MS;
}

export type GenreMoment = 'gagne' | 'perdu' | 'nul';

export interface Chronologie {
  /** Attente avant le noir : la ligne gagnante finit de s'allumer. */
  attente: number;
  noir: number;
  poursuite: number;
  boule: number;
  rangee: number;
  pasLettre: number;
  extinction: number;
  /** Fin du spectacle, attente comprise. */
  total: number;
}

/**
 * La chorégraphie, case par case.
 *
 * Gagné : la salle s'éteint, la poursuite s'allume, une boule géante roule
 * jusqu'au centre, puis le mot s'allume case par case sous les confettis.
 * Perdu ou nul : la version calme, le mot s'allume en opale, sans boule.
 */
export function chronologie(n: number, genre: GenreMoment, attente: number): Chronologie {
  const pasLettre = Math.round(Math.min(90, Math.max(50, 480 / Math.max(1, n))));
  if (genre === 'gagne') {
    const rangee = 560;
    const finLettres = rangee + (n - 1) * pasLettre + ALLUMAGE_MOT_MS;
    const extinction = finLettres + 260;
    return { attente, noir: 0, poursuite: 90, boule: 140, rangee, pasLettre, extinction, total: attente + extinction + 260 };
  }
  const rangee = 220;
  const finLettres = rangee + (n - 1) * pasLettre + ALLUMAGE_MOT_MS;
  const extinction = finLettres + 420;
  return { attente, noir: 0, poursuite: 0, boule: 0, rangee, pasLettre, extinction, total: attente + extinction + 260 };
}

/** En mouvement réduit : l'état final, tout de suite, le temps de le lire. */
export const DUREE_REDUIT_MS = 1500;

/** Combien de confettis selon le palier : aucun en Économie. */
export const CONFETTIS = { bas: 0, moyen: 40, haut: 110 } as const;
