/**
 * Ce que les écrans demandent à la salle : faire tourner le boulier, en tirer
 * une boule.
 *
 * La salle est montée une seule fois, à la racine, et ne se démonte jamais :
 * de l'accueil au salon puis à la partie, c'est le même boulier au même
 * endroit. Les écrans ne la touchent donc pas directement ; ils lui envoient
 * un geste, et elle le joue.
 */

export type GesteSalle =
  /** Le gros bouton rouge emballe le boulier. */
  | { type: 'emballe' }
  /** Une manche commence : le boulier tourne et sort la première lettre. */
  | { type: 'tirage'; lettre: string | null; cle: number }
  /** La boule tirée retourne dans la cage (retour à l'accueil). */
  | { type: 'range' };

type Ecouteur = (geste: GesteSalle) => void;
const ecouteurs = new Set<Ecouteur>();

export function ecouterSalle(ecouteur: Ecouteur): () => void {
  ecouteurs.add(ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
  };
}

export function geste(g: GesteSalle): void {
  for (const e of ecouteurs) e(g);
}
