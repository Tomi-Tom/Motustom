/**
 * Le geste du clavier, sans écran ni React : ce que dit la course d'un doigt.
 *
 * Deux gestes partagent les mêmes touches, et ne peuvent pas se confondre :
 * - ligne **incomplète** : le doigt choisit une lettre, et peut glisser sur la
 *   voisine avant de lâcher ;
 * - ligne **pleine** : les lettres n'ont plus rien à écrire. Pousser vers le
 *   haut envoie le mot. Une frappe trop vive ne peut donc jamais valider.
 */

/** Course à partir de laquelle le mot part. */
export const COURSE = 52;
/** En deçà, le doigt tremble : rien ne bouge. */
const SEUIL = 10;

/** De 0 (posé) à 1 (le mot part si l'on lâche). */
export function poussee(dx: number, dy: number, plein: boolean): number {
  if (!plein || -dy <= SEUIL || -dy < Math.abs(dx)) return 0;
  return Math.min(1, (-dy - SEUIL) / (COURSE - SEUIL));
}

export interface Bord {
  gauche: number;
  droite: number;
}

/**
 * La touche du rang sous le doigt, la plus proche s'il déborde.
 *
 * Tout le rang répond, jusqu'aux bords de l'écran : un pouce ne vise pas une
 * case, il vise une direction.
 */
export function toucheSous(bords: readonly Bord[], x: number): number {
  let mieux = 0;
  let ecart = Number.POSITIVE_INFINITY;
  bords.forEach((b, i) => {
    const d = x < b.gauche ? b.gauche - x : x > b.droite ? x - b.droite : 0;
    if (d < ecart) {
      ecart = d;
      mieux = i;
    }
  });
  return mieux;
}

/** Les grandes touches : l'alphabet, sept par rang. */
export const GRANDES: readonly string[] = ['ABCDEFG', 'HIJKLMN', 'OPQRSTU', 'VWXYZ'];
