/**
 * Le score en réglettes de bois, une boule par manche gagnée.
 *
 * Au loto, on ne compte pas les points : on pose les boules gagnantes dans les
 * trous de sa réglette. Autant de trous que de manches à gagner : on voit d'un
 * coup d'œil combien il en reste à prendre, ce qu'un « 2 – 1 » oblige à
 * calculer. La boule gagnée tombe dans son trou.
 *
 * Chaque trou porte son nom pour un lecteur d'écran : le chiffre existait, il
 * ne doit pas disparaître avec la typographie.
 */

import { type JSX } from 'react';

function trous(score: number, needed: number, qui: string, teinte: string): JSX.Element[] {
  return Array.from({ length: needed }, (_, index) => (
    <span
      key={index}
      aria-label={`${qui} : manche ${index < score ? 'gagnée' : 'non gagnée'}`}
      className={`trou${index < score ? ' trou--gagne' : ''}`}
      style={index < score ? { ['--c' as string]: teinte } : undefined}
    />
  ));
}

export function AmpoulesScore({
  myScore,
  otherScore,
  needed,
  myName = 'Vous',
  otherName = 'L’adversaire',
}: {
  myScore: number;
  otherScore: number;
  needed: number;
  myName?: string;
  otherName?: string;
}): JSX.Element {
  return (
    <div className="reglettes">
      <div className="reglette">
        <span className="feutre reglette__nom">{myName}</span>
        <span className="reglette__trous">{trous(myScore, needed, 'Vous', '#e9a2a0')}</span>
      </div>
      <div className="reglette">
        <span className="feutre reglette__nom">{otherName}</span>
        <span className="reglette__trous">{trous(otherScore, needed, 'L’adversaire', '#9fc3e6')}</span>
      </div>
    </div>
  );
}
