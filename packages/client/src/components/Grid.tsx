/**
 * Ma grille : ce que j'ai proposé, ce que je tape, ce qu'il me reste.
 *
 * Trois sortes de lignes, et l'écran doit les distinguer d'un coup d'œil :
 *
 * — les lignes **jouées**, avec leurs marques. Elles ne bougent plus ;
 * — la ligne **en cours**, celle où tombe ce que je tape. Une seule case y
 *   pulse, celle où ira la prochaine lettre ;
 * — les lignes **à venir**, vides et sans relief, qui disent seulement combien
 *   d'essais restent.
 *
 * La première lettre imposée (R50) est écrite d'avance dans la ligne en cours et
 * ne s'efface pas. Le report des trouvailles (R51) remplit les cases déjà
 * gagnées, en encre pâle tant que le joueur n'a rien tapé par-dessus : c'est un
 * service de saisie, jamais une suggestion.
 */

import { type CSSProperties, type JSX } from 'react';

import type { Mark } from '@motustom/engine';

import { clac } from '../audio/bruitages.js';
import { caseLabel } from '../lib/a11y.js';
import { Volet } from './Volet.js';

export interface GridProps {
  length: number;
  tries: number;
  rows: { word: string; marks: Mark[] }[];
  /** La ligne en cours de frappe, déjà complétée par les aides. */
  draft: string;
  /** Les lettres reportées, une par case, `null` là où il n'y a rien (R51). */
  carry: (string | null)[];
  /** Vrai si c'est à moi de jouer : sinon, aucune case ne pulse. */
  active: boolean;
  /** Index de la ligne à retourner, ou `-1`. */
  flipRow: number;
  /** Change à chaque refus : secoue la ligne en cours. */
  shake: number;
}

const MARK_CLASS: Record<Mark, string> = {
  right: 'case case--place',
  moved: 'case case--ailleurs',
  none: 'case',
};

export function Grid({
  length,
  tries,
  rows,
  draft,
  carry,
  active,
  flipRow,
  shake,
}: GridProps): JSX.Element {
  const remaining = Math.max(0, tries - rows.length - 1);

  // La feuille de style a besoin des deux dimensions du jeu pour calculer la
  // case : c'est le seul endroit qui les connaisse, on les lui passe.
  const geometry = {
    '--colonnes': length,
    '--lignes': tries,
  } as CSSProperties;

  return (
    <div className="grille" style={geometry} role="group" aria-label="Votre grille">
      {rows.map((row, index) => (
        <div
          key={`row-${String(index)}`}
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${String(length)}, minmax(0, 1fr))` }}
        >
          {Array.from({ length }, (_, at) => (
            <div
              key={at}
              className={`${MARK_CLASS[row.marks[at] ?? 'none']}${
                index === flipRow ? ' case--retourne' : ''
              }`}
              // Le décalage fait lire la ligne de gauche à droite plutôt que de
              // la retourner d'un bloc.
              style={index === flipRow ? { animationDelay: `${String(at * 70)}ms` } : undefined}
              aria-label={caseLabel(row.word[at] ?? '', row.marks[at] ?? 'none')}
            >
              {/* Geste 3 : l'anneau se trace au lieu d'apparaître. Un SVG et
                  non le disque `::before` d'avant — un trait qui se dessine
                  dit « cette lettre existe, mais pas ici », là où un aplat
                  qui surgit ne dit rien du tout. */}
              {(row.marks[at] ?? 'none') === 'moved' && (
                <svg
                  className={`anneau${index === flipRow ? ' anneau--trace' : ''}`}
                  viewBox="0 0 32 32"
                  aria-hidden="true"
                >
                  <circle
                    cx="16"
                    cy="16"
                    r="12"
                    fill="none"
                    stroke="var(--color-ailleurs)"
                    strokeWidth="3"
                  />
                </svg>
              )}
              <Volet
                lettre={row.word[at] ?? ''}
                tourne={index === flipRow}
                delaiMs={at * 70}
                onClac={clac}
              />
            </div>
          ))}
        </div>
      ))}

      {rows.length < tries && (
        <div
          // La clé change à chaque refus : React remonte la ligne, ce qui
          // relance l'animation même quand elle vient de jouer.
          key={`draft-${String(shake)}`}
          className={`grid gap-1.5${shake > 0 ? ' secousse' : ''}`}
          style={{ gridTemplateColumns: `repeat(${String(length)}, minmax(0, 1fr))` }}
          aria-label="Ligne en cours"
        >
          {Array.from({ length }, (_, at) => {
            const typed = draft[at];
            const hinted = typed === undefined ? carry[at] : undefined;
            const cursor = active && at === draft.length;
            return (
              <div
                key={at}
                className={`case case--saisie${cursor ? ' case--curseur' : ''}`}
              >
                <span
                  className="case__lettre"
                  // La lettre reportée est pâle : elle est là pour aider la
                  // frappe, pas pour se faire passer pour une réponse.
                  style={hinted != null ? { opacity: 0.4 } : undefined}
                >
                  {typed ?? hinted ?? ''}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {Array.from({ length: remaining }, (_, index) => (
        <div
          key={`vide-${String(index)}`}
          className="grid gap-1.5 opacity-45"
          style={{ gridTemplateColumns: `repeat(${String(length)}, minmax(0, 1fr))` }}
          aria-hidden="true"
        >
          {Array.from({ length }, (_, at) => (
            <div key={at} className="case" />
          ))}
        </div>
      ))}
    </div>
  );
}
