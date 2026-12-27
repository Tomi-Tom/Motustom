/**
 * L'adversaire, d'un coup d'œil : une bande au-dessus de ma grille.
 *
 * Trois choses se lisent sans quitter le jeu : combien de lettres il a au
 * mieux bien placées (le jeton), combien d'essais il a brûlés (son damier), et
 * le temps qui lui reste. Toucher la bande ouvre son carton en grand.
 */

import { useState, type CSSProperties, type JSX } from 'react';

import { essais, type Mark } from '@motustom/engine';

import { Shadow, useBattement } from '../components/Shadow.js';
import { Feuille } from './Feuille.js';

export function AdversairePoche({
  nom,
  etat,
  length,
  tries,
  rows,
  score,
  needed,
  alerte,
  onBattement,
}: {
  nom: string;
  etat: string;
  length: number;
  tries: number;
  rows: Mark[][];
  score: number;
  needed: number;
  /** Absent, ou sur le point d'égaliser : la bande le signale. */
  alerte: boolean;
  onBattement: (rougesTotal: number) => void;
}): JSX.Element {
  const [ouvert, setOuvert] = useState(false);
  useBattement(rows, onBattement);
  const mieux = rows.reduce((max, row) => Math.max(max, row.filter((m) => m === 'right').length), 0);

  return (
    <>
      <button
        type="button"
        className={`mp-adversaire carton-papier${alerte ? ' est-alerte' : ''}`}
        onClick={() => setOuvert(true)}
        aria-haspopup="dialog"
        aria-label={`${nom} : ${essais(rows.length)} sur ${String(tries)}, au mieux ${String(mieux)} ${mieux >= 2 ? 'lettres bien placées' : 'lettre bien placée'}. ${etat}. Voir son carton.`}
      >
        <span className="mp-adversaire__qui">
          <span className="feutre">
            <span className="mp-adversaire__nom">{nom}</span>
            <Trous gagnees={score} sur={needed} teinte="#9fc3e6" />
          </span>
          <small>{etat}</small>
        </span>
        <span className="mp-adversaire__jeton" key={mieux} data-vide={mieux === 0 ? '' : undefined}>
          {mieux}
        </span>
        <span
          className="mp-damier"
          style={{ '--colonnes': length, '--lignes': tries } as CSSProperties}
          aria-hidden="true"
        >
          {Array.from({ length: tries }, (_, r) =>
            Array.from({ length }, (_, c) => {
              const marque = rows[r]?.[c];
              return <i key={`${String(r)}-${String(c)}`} data-marque={marque} />;
            }),
          )}
        </span>
      </button>
      {ouvert && (
        <Feuille titre={`Le carton de ${nom}`} onFermer={() => setOuvert(false)}>
          <Shadow length={length} tries={tries} rows={rows} name={nom} status={etat} />
          <p className="mp-resume">
            Vous voyez ses jetons, jamais ses lettres. Le chiffre sur sa bande dit combien de lettres il a bien placées
            dans sa meilleure ligne.
          </p>
        </Feuille>
      )}
    </>
  );
}

/** Les manches gagnées, en trous de réglette. */
export function Trous({ gagnees, sur, teinte }: { gagnees: number; sur: number; teinte: string }): JSX.Element {
  return (
    <span className="mp-trous" aria-hidden="true">
      {Array.from({ length: sur }, (_, i) => (
        <i key={i} data-gagne={i < gagnees ? '' : undefined} style={{ '--c': teinte } as CSSProperties} />
      ))}
    </span>
  );
}
