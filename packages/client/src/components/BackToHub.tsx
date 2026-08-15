/** Le retour à l'arcade, présent dans tous les jeux de la collection. */

import { type JSX } from 'react';

export function BackToHub({ className = '' }: { className?: string }): JSX.Element {
  return (
    <a
      href="https://arcade.tombp.fr"
      className={`btn btn--sourd px-3 py-1.5 text-xs ${className}`}
    >
      <span aria-hidden="true">←</span> Arcade
    </a>
  );
}
