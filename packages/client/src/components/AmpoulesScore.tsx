/**
 * Le score en ampoules de miroir de loge — geste 7.
 *
 * Un score de plateau télé ne s'écrit pas en chiffres : il s'allume. Deux
 * rangées d'ampoules, la mienne en rouge d'enseigne, la sienne en jaune
 * d'ampoule, autant d'ampoules que de manches à gagner. On voit d'un coup
 * d'œil combien il en reste à prendre, ce qu'un « 2 – 1 » oblige à calculer.
 *
 * Chaque ampoule porte son nom pour un lecteur d'écran : le chiffre existait,
 * il ne doit pas disparaître avec la typographie.
 */

import { type JSX } from 'react';

function rangee(score: number, needed: number, couleur: string, qui: string): JSX.Element[] {
  return Array.from({ length: needed }, (_, index) => (
    <span
      key={index}
      aria-label={`${qui} : manche ${index < score ? 'gagnée' : 'non gagnée'}`}
      className={`ampoule${index < score ? ' ampoule--allumee' : ''}`}
      // La couleur passe par `color` et non `background` : le halo de la
      // feuille de style se déduit de `currentColor`.
      style={index < score ? { color: couleur } : undefined}
    />
  ));
}

export function AmpoulesScore({
  myScore,
  otherScore,
  needed,
}: {
  myScore: number;
  otherScore: number;
  needed: number;
}): JSX.Element {
  return (
    <div className="ampoules-score">
      <div className="flex gap-1">{rangee(myScore, needed, 'var(--color-place)', 'Vous')}</div>
      <div className="flex gap-1">
        {rangee(otherScore, needed, 'var(--color-ailleurs)', 'L’adversaire')}
      </div>
    </div>
  );
}
