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
}

export function Shadow({ length, tries, rows, name, status }: ShadowProps): JSX.Element {
  return (
    <section className="carte flex flex-col gap-2 self-start p-3" aria-label={`Grille de ${name}`}>
      <header className="flex items-baseline justify-between gap-2">
        <h2 className="truncate text-sm font-bold">{name}</h2>
        <span className="tnum text-[11px] text-(--color-craie-pale)">
          {rows.length} / {tries}
        </span>
      </header>

      <div
        className="grid gap-1"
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

      <p className="text-[11px] leading-snug text-(--color-craie-pale)">{status}</p>
    </section>
  );
}
