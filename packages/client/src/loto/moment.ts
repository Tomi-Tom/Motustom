/**
 * Les temps de la révélation et du plein écran « Mot ! ».
 *
 * Tout ce que l'écran met en scène tient ici, en millisecondes, pour deux
 * raisons :
 *
 * - le tableau lumineux, le plein écran et la retenue de la manche suivante
 *   lisent les **mêmes** chiffres : si l'un change, les autres suivent ;
 * - le serveur enchaîne la manche suivante **2 000 ms** après la fin de
 *   celle-ci (`BETWEEN_ROUNDS_MS`, `packages/server/src/rooms.ts`), sans rien
 *   savoir de ce que l'écran raconte. Les chiffres sont donc tenus pour que le
 *   spectacle finisse à peu près à ce moment-là ; s'il déborde, l'écran retient
 *   la manche suivante le temps de finir (`Duel.tsx`), et ce débord est le
 *   même pour les deux joueurs.
 */

/** Une lettre de ligne jouée s'allume toutes les 170 ms, comme un néon qui grésille. */
export const PAS_LETTRE_MS = 170;
/**
 * Au-delà de sept lettres, le pas raccourcit : la révélation est prise sur le
 * chrono (audit, partie 3), et neuf lettres à 170 ms coûtaient 1,75 s par
 * essai. À 140 ms, une ligne de neuf tient en 1,5 s.
 */
export const PAS_LETTRE_LONG_MS = 140;
/** Une bien placée se fait attendre un peu plus : c'est elle qu'on espère. */
export const BONUS_PLACE = 1.15;
/** Le grésillement d'une case, du premier éclair à la lumière stable. */
export const ALLUMAGE_MS = 300;
/** La ligne gagnante va plus vite : le plein écran la reprend case par case. */
export const PAS_GAGNANT_MS = 80;

/**
 * Le départ de chaque case d'une ligne qui se révèle, en millisecondes.
 *
 * Le rythme n'est pas un métronome : chaque bien placée retient la suivante
 * d'un sixième de pas.
 */
export function departsRevelation(marques: readonly string[], gagnante: boolean): number[] {
  const departs: number[] = [];
  const pas = marques.length > 7 ? PAS_LETTRE_LONG_MS : PAS_LETTRE_MS;
  let t = 0;
  for (const m of marques) {
    departs.push(Math.round(t));
    t += gagnante ? PAS_GAGNANT_MS : pas * (m === 'right' ? BONUS_PLACE : 1);
  }
  return departs;
}

/** Durée totale d'une révélation : départ de la dernière case + son allumage. */
export function dureeRevelation(marques: readonly string[], gagnante: boolean): number {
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
    const finLettres = rangee + (n - 1) * pasLettre + ALLUMAGE_MS;
    const extinction = finLettres + 260;
    return { attente, noir: 0, poursuite: 90, boule: 140, rangee, pasLettre, extinction, total: attente + extinction + 260 };
  }
  const rangee = 220;
  const finLettres = rangee + (n - 1) * pasLettre + ALLUMAGE_MS;
  const extinction = finLettres + 420;
  return { attente, noir: 0, poursuite: 0, boule: 0, rangee, pasLettre, extinction, total: attente + extinction + 260 };
}

/** En mouvement réduit : l'état final, tout de suite, le temps de le lire. */
export const DUREE_REDUIT_MS = 1500;

/** Combien de confettis selon le palier : aucun en Économie. */
export const CONFETTIS = { bas: 0, moyen: 40, haut: 110 } as const;
