/**
 * La grille de l'adversaire, sans ses lettres (R44).
 *
 * C'est le composant le plus important du duel et le plus petit du dossier. On
 * y lit tout ce qui compte — combien d'essais il a brûlés, combien de lettres il
 * a placées, s'il est sur le point de trouver — et rien de ce qui se copie.
 *
 * La taille réduite fait partie du message : personne n'essaie de lire des
 * cases de huit pixels, donc personne ne cherche à y trouver un mot.
 */

import { useEffect, useRef, type JSX } from 'react';

import type { Mark } from '@motustom/engine';

const MARK_CLASS: Record<Mark, string> = {
  right: 'ombre ombre--place',
  moved: 'ombre ombre--ailleurs',
  none: 'ombre',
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
      style={{ gridTemplateColumns: `repeat(${String(length)}, minmax(0, 1fr))` }}
      aria-hidden="true"
    >
      {Array.from({ length: tries }, (_, row) =>
        Array.from({ length }, (_, at) => {
          const mark = rows[row]?.[at];
          return (
            <div
              key={`${String(row)}-${String(at)}`}
              className={mark === undefined ? 'ombre opacity-40' : MARK_CLASS[mark]}
            />
          );
        }),
      )}
    </div>
  );
}

export function Shadow({ length, tries, rows, name, status, onBattement }: ShadowProps): JSX.Element {
  const lignesPrecedentes = useRef(rows.length);

  useEffect(() => {
    if (rows.length > lignesPrecedentes.current) {
      onBattement?.(rows.flat().filter((marque) => marque === 'right').length);
    }
    lignesPrecedentes.current = rows.length;
  }, [rows, onBattement]);

  return (
    <section className="carte ombre-carte flex flex-col gap-2 self-start" aria-label={`Grille de ${name}`}>
      <header className="flex items-baseline justify-between gap-2">
        <h2 className="truncate text-sm font-bold">{name}</h2>
        <span className="tnum text-xs text-(--color-craie-pale)">
          {rows.length} / {tries}
        </span>
      </header>

      <ShadowTiles length={length} tries={tries} rows={rows} />

      <p className="text-xs leading-snug text-(--color-craie-pale)">{status}</p>
    </section>
  );
}
