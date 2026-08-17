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

import { type JSX } from 'react';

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
   * Version couchée, pour le téléphone.
   *
   * En portrait, la place verticale appartient à ma grille et au clavier : une
   * seconde grille empilée dessous repousserait les touches sous le pli, et
   * c'est exactement ce qu'on cherche à éviter. La silhouette se met alors sur
   * le flanc — un timbre de quelques dizaines de pixels, le nom et l'état à
   * côté —, et reste donc visible en permanence au lieu d'être repliée. On voit
   * toujours l'adversaire avancer ; on le voit simplement plus petit.
   */
  compact?: boolean;
}

/** Le damier muet : les marques de l'adversaire, jamais ses lettres (R44). */
function ShadowTiles({
  length,
  tries,
  rows,
  cell,
}: {
  length: number;
  tries: number;
  rows: Mark[][];
  /** Côté d'une case, en CSS. La version couchée en impose un, petit et fixe. */
  cell?: string;
}): JSX.Element {
  return (
    <div
      className="grid"
      style={{
        gap: cell === undefined ? '0.25rem' : '2px',
        gridTemplateColumns:
          cell === undefined
            ? `repeat(${String(length)}, minmax(0, 1fr))`
            : `repeat(${String(length)}, ${cell})`,
      }}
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

export function Shadow({
  length,
  tries,
  rows,
  name,
  status,
  compact = false,
}: ShadowProps): JSX.Element {
  if (compact) {
    return (
      <section
        className="carte flex shrink-0 items-center gap-3 p-2"
        aria-label={`Grille de ${name}`}
      >
        <ShadowTiles length={length} tries={tries} rows={rows} cell="6px" />
        <div className="flex min-w-0 flex-col">
          <span className="flex items-baseline gap-2">
            <h2 className="truncate text-sm font-bold">{name}</h2>
            <span className="tnum shrink-0 text-xs text-(--color-craie-pale)">
              {rows.length} / {tries}
            </span>
          </span>
          <span className="truncate text-xs text-(--color-craie-pale)">{status}</span>
        </div>
      </section>
    );
  }

  return (
    <section className="carte flex flex-col gap-2 self-start p-3" aria-label={`Grille de ${name}`}>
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
