/**
 * Ma grille : le tableau lumineux de la salle des fêtes.
 *
 * Trois sortes de lignes, et l'écran doit les distinguer d'un coup d'œil :
 *
 * — les lignes **jouées**. Chaque case s'y allume comme un néon qui grésille :
 *   **pleine et rouge** pour une lettre bien placée, **un anneau de lampe
 *   jaune** pour une lettre présente ailleurs, éteinte pour une absente. La
 *   forme dit la marque à elle seule : une case pleine, un anneau, rien. C'est
 *   ce qui rend la grille lisible à qui confond le rouge et le jaune ;
 * — la ligne **en cours**, celle où tombe ce que je tape, lettres blanches au
 *   pochoir sur verre éteint, un trait clignotant sous la case qui attend ;
 * — les lignes **à venir**, des cases éteintes qui disent combien d'essais
 *   restent.
 *
 * La révélation se fait **lettre par lettre**, de gauche à droite, au rythme de
 * `moment.ts`, réglé sur le moteur : `revealMs(n)` en tout, le temps que le
 * serveur rend au chrono, un peu plus d'attente après une bien placée. Le rythme
 * est porté par la feuille de style (`--depart`), pas par un minuteur React :
 * une fois la ligne posée, plus rien ne se redessine.
 *
 * La première lettre (R50) sort du boulier : sa case est opale, comme une case
 * de tableau qu'on a allumée d'avance. Le report des trouvailles (R51) est une
 * **lettre fantôme**, pâle et en creux : un service de saisie, jamais une
 * réponse, et sa forme la distingue d'une lettre tapée sans compter sur
 * l'opacité seule.
 */

import { useEffect, type CSSProperties, type JSX } from 'react';

import type { Mark } from '@motustom/engine';

import { clac } from '../audio/bruitages.js';
import { caseLabel } from '../lib/a11y.js';
import { ALLUMAGE_MS, departsRevelation } from '../loto/moment.js';

export interface GridProps {
  length: number;
  tries: number;
  rows: { word: string; marks: Mark[] }[];
  /** La ligne en cours de frappe, déjà complétée par les aides. */
  draft: string;
  /** Les lettres reportées, une par case, `null` là où il n'y a rien (R51). */
  carry: (string | null)[];
  /** Vrai si c'est à moi de jouer : sinon, aucune case ne clignote. */
  active: boolean;
  /** Index de la ligne à révéler, ou `-1`. */
  flipRow: number;
  /** Change à chaque refus : secoue la ligne en cours. */
  shake: number;
  /** La première lettre donnée par le boulier (R50), ou `null`. */
  premiere?: string | null;
  /** Mouvement réduit : la ligne s'allume d'un coup. */
  reduit?: boolean;
}

const MARK_CLASS: Record<Mark, string> = {
  right: 'case case--place',
  moved: 'case case--ailleurs',
  none: 'case case--absente',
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
  premiere = null,
  reduit = false,
}: GridProps): JSX.Element {
  const remaining = Math.max(0, tries - rows.length - 1);

  // La feuille de style a besoin des deux dimensions du jeu pour calculer la
  // case : c'est le seul endroit qui les connaisse, on les lui passe.
  const geometry = {
    '--colonnes': length,
    '--lignes': tries,
    // L'allumage d'une case est réglé ici, pas dans la feuille de style : la
    // dernière case doit se poser pile à `revealMs(n)` du moteur.
    '--allumage': `${String(ALLUMAGE_MS)}ms`,
  } as CSSProperties;

  const revelee = rows[flipRow];
  const gagnante = revelee !== undefined && revelee.marks.every((m) => m === 'right');
  const departs = revelee === undefined ? [] : departsRevelation(revelee.marks, gagnante);

  // Le relais de chaque case qui s'allume. Une seule fois par ligne : la
  // dépendance est l'index de la ligne, pas son contenu.
  useEffect(() => {
    if (flipRow < 0 || departs.length === 0) return;
    if (reduit) {
      clac();
      return;
    }
    const minuteurs = departs.map((d) => setTimeout(clac, d));
    return () => {
      for (const m of minuteurs) clearTimeout(m);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipRow]);

  const colonnes = { gridTemplateColumns: `repeat(${String(length)}, minmax(0, 1fr))` };

  return (
    <div className="grille" style={geometry} role="group" aria-label="Votre grille">
      {rows.map((row, index) => {
        const enCours = index === flipRow;
        return (
          <div key={`row-${String(index)}`} className="grille__ligne grid" style={colonnes}>
            {Array.from({ length }, (_, at) => {
              const mark = row.marks[at] ?? 'none';
              return (
                <div
                  key={at}
                  className={`${MARK_CLASS[mark]}${enCours ? ' case--revele' : ''}`}
                  style={
                    enCours ? ({ '--depart': `${String(departs[at] ?? 0)}ms` } as CSSProperties) : undefined
                  }
                  aria-label={caseLabel(row.word[at] ?? '', mark)}
                >
                  <span className="case__fond" aria-hidden="true" />
                  {/* L'anneau de lampe : un SVG et non un fond, pour rester rond
                      à toutes les tailles de case et pouvoir s'allumer seul. */}
                  {mark === 'moved' && (
                    <svg className="anneau" viewBox="0 0 32 32" aria-hidden="true">
                      <circle cx="16" cy="16" r="12.5" />
                    </svg>
                  )}
                  <span className="case__lettre">{row.word[at] ?? ''}</span>
                </div>
              );
            })}
          </div>
        );
      })}

      {/* La ligne de saisie n'existe que si je peux jouer : une fois le mot
          trouvé, le report contient le mot entier, et l'afficher en pâle
          faisait une ligne fantôme sous la ligne gagnante. */}
      {rows.length < tries && !active && (
        <div className="grille__ligne grid" style={colonnes} aria-hidden="true">
          {Array.from({ length }, (_, at) => (
            <div key={at} className="case case--vide">
              <span className="case__fond" />
            </div>
          ))}
        </div>
      )}

      {rows.length < tries && active && (
        <div
          // La clé change à chaque refus : React remonte la ligne, ce qui
          // relance l'animation même quand elle vient de jouer.
          key={`draft-${String(shake)}`}
          className={`grille__ligne grille__ligne--active grid${shake > 0 ? ' secousse' : ''}`}
          style={colonnes}
          aria-label="Ligne en cours"
        >
          {Array.from({ length }, (_, at) => {
            const typed = draft[at];
            const hinted = typed === undefined ? carry[at] : undefined;
            const cursor = active && at === draft.length;
            const donnee = at === 0 && premiere !== null && typed === premiere;
            const classe = donnee
              ? ' case--donnee'
              : typed !== undefined
                ? ' case--tapee'
                : hinted != null
                  ? ' case--report'
                  : '';
            return (
              <div key={at} className={`case case--saisie${classe}${cursor ? ' case--curseur' : ''}`}>
                <span className="case__fond" aria-hidden="true" />
                <span className="case__lettre">{typed ?? hinted ?? ''}</span>
              </div>
            );
          })}
        </div>
      )}

      {Array.from({ length: remaining }, (_, index) => (
        <div key={`vide-${String(index)}`} className="grille__ligne grid" style={colonnes} aria-hidden="true">
          {Array.from({ length }, (_, at) => (
            <div key={at} className="case case--vide">
              <span className="case__fond" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
