/**
 * La grille de l'adversaire, sans ses lettres (R44).
 *
 * C'est le composant le plus important du duel et le plus petit du dossier. On
 * y lit tout ce qui compte — combien d'essais il a brûlés, combien de lettres il
 * a placées, s'il est sur le point de trouver — et rien de ce qui se copie.
 *
 * Ce sont des jetons posés sur un carton de loto : un carré rouge, un anneau
 * jaune cerné d'encre, un trait. Assez grands pour se lire d'un coup d'œil,
 * sans une seule lettre à copier.
 */

import { useEffect, useRef, type CSSProperties, type JSX } from 'react';

import type { Mark } from '@motustom/engine';

const MARK_CLASS: Record<Mark, string> = {
  right: 'ombre ombre--place',
  moved: 'ombre ombre--ailleurs',
  none: 'ombre ombre--absente',
};

export interface ShadowProps {
  length: number;
  tries: number;
  rows: Mark[][];
  name: string;
  /** Ce que l'adversaire vient de faire, dit en clair sous sa grille. */
  status: string;
  /**
   * Geste 5 : le battement.
   *
   * Appelé à chaque ligne que l'adversaire vient de poser, avec le nombre
   * total de cases rouges de sa silhouette. C'est ce chiffre qui fait monter
   * le son d'un demi-ton : on entend l'autre se rapprocher sans quitter sa
   * propre grille des yeux, ce qui est très exactement le sujet de ce jeu.
   */
  onBattement?: (rougesTotal: number) => void;
}

/** Le damier muet : les marques de l'adversaire, jamais ses lettres (R44). */
function ShadowTiles({
  length,
  tries,
  rows,
}: {
  length: number;
  tries: number;
  rows: Mark[][];
}): JSX.Element {
  return (
    /* Les cases suivent la largeur de la colonne, elles ne l'imposent pas :
       c'est la feuille de style qui décide de l'écart (`.ombre-grille`), plus
       serré dans la colonne étroite du téléphone. */
    <div
      className="ombre-grille grid"
      style={
        {
          gridTemplateColumns: `repeat(${String(length)}, minmax(0, 1fr))`,
          '--colonnes': length,
          '--lignes': tries,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      {Array.from({ length: tries }, (_, row) =>
        Array.from({ length }, (_, at) => {
          const mark = rows[row]?.[at];
          return (
            <div
              key={`${String(row)}-${String(at)}`}
              className={mark === undefined ? 'ombre ombre--vide' : MARK_CLASS[mark]}
            />
          );
        }),
      )}
    </div>
  );
}

/** Prévient à chaque ligne que l'adversaire vient de poser, avec le total de ses rouges. */
export function useBattement(rows: Mark[][], onBattement?: (rougesTotal: number) => void): void {
  const lignesPrecedentes = useRef(rows.length);

  useEffect(() => {
    if (rows.length > lignesPrecedentes.current) {
      onBattement?.(rows.flat().filter((marque) => marque === 'right').length);
    }
    lignesPrecedentes.current = rows.length;
  }, [rows, onBattement]);
}

export function Shadow({ length, tries, rows, name, status, onBattement }: ShadowProps): JSX.Element {
  useBattement(rows, onBattement);

  return (
    <section className="ombre-carte carton-papier flex flex-col" aria-label={`Grille de ${name}`}>
      <header className="ombre-carte__tete flex items-baseline justify-between gap-2">
        <h2 className="feutre truncate">
          <span className="ombre-carte__de">Carton de </span>
          {name}
        </h2>
        <span className="tnum">
          {rows.length} / {tries}
        </span>
      </header>

      <ShadowTiles length={length} tries={tries} rows={rows} />

      <p className="ombre-carte__note">Ses jetons, pas ses lettres.</p>
      <p className="ombre-carte__etat leading-snug">{status}</p>
    </section>
  );
}
