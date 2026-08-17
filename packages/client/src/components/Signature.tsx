/**
 * La signature de l'auteur, en bas de l'affiche.
 *
 * C'est le générique du plateau : la même petite capitale espacée que les
 * étiquettes du jeu, dans le bleu pâle qui n'attire jamais l'œil avant la
 * grille.
 *
 * Le site s'ouvre à côté : un duel chronométré ne se quitte pas pour aller lire
 * une page perso. `noreferrer` par principe, la table n'a pas à se présenter au
 * site d'arrivée.
 */

import { type JSX } from 'react';

const SITE_URL = 'https://www.tombp.fr';

export function Signature({ className = '' }: { className?: string }): JSX.Element {
  return (
    <p className={`text-[11px] tracking-[0.2em] text-(--color-craie-pale) uppercase ${className}`}>
      fait par{' '}
      <a
        href={SITE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="signature__nom"
      >
        Tomi-Tom
        <span className="sr-only"> (nouvel onglet)</span>
      </a>
    </p>
  );
}
