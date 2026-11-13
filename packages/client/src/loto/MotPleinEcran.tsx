/**
 * Le plein écran « Mot ! ».
 *
 * La salle s'éteint, la poursuite s'allume, une boule géante roule jusqu'au
 * centre, puis le mot s'allume case par case sous les confettis. Côté perdant,
 * la version calme : la salle baisse, le mot s'allume en opale.
 *
 * Trois règles, tenues ici :
 *
 * - **il ne capte aucun clic** (`pointer-events: none` jusqu'au dernier
 *   confetti) : un spectacle qui passe devant un bouton ne doit pas le voler ;
 * - toute la chorégraphie est **en CSS**, réglée par des délais : une fois
 *   monté, le composant ne se redessine plus, et rien ne dépend d'un minuteur
 *   React à la milliseconde. Un seul minuteur dit la fin ;
 * - en **mouvement réduit**, l'état final est montré tout de suite, immobile,
 *   le temps de le lire.
 */

import { useEffect, useMemo, type CSSProperties, type JSX } from 'react';

import type { Palier } from '../lib/qualite/index.js';
import { chronologie, CONFETTIS, DUREE_REDUIT_MS, type GenreMoment } from './moment.js';

export interface Moment {
  genre: GenreMoment;
  mot: string;
  /** Attente avant le noir : le temps que la ligne finisse de s'allumer. */
  attente: number;
  /** Change à chaque moment, pour remonter le composant. */
  cle: number;
  /** La manche qu'il conclut : la suivante attend qu'il finisse. */
  manche: number;
}

const TEINTES = ['#e3372a', '#f4c431', '#4f86c6', '#f2b38a', '#7cbf6a', '#f7f1e2'];

/** Durée totale d'un moment, telle que la retenue de la manche suivante la lit. */
export function dureeMoment(moment: Moment, reduit: boolean): number {
  if (reduit) return DUREE_REDUIT_MS;
  return chronologie(moment.mot.length, moment.genre, moment.attente).total;
}

function confettis(n: number, graine: number): JSX.Element[] {
  let s = graine || 1;
  const r = (): number => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  return Array.from({ length: n }, (_, i) => (
    <i
      key={i}
      style={
        {
          left: `${(r() * 100).toFixed(2)}%`,
          background: TEINTES[i % TEINTES.length],
          width: `${(8 + r() * 10).toFixed(0)}px`,
          height: `${(12 + r() * 14).toFixed(0)}px`,
          '--dx': `${((r() - 0.5) * 300).toFixed(0)}px`,
          '--rot': `${((r() - 0.5) * 1440).toFixed(0)}deg`,
          animationDuration: `${(1.9 + r() * 1.6).toFixed(2)}s`,
          animationDelay: `calc(var(--attente) + ${(140 + r() * 700).toFixed(0)}ms)`,
        } as CSSProperties
      }
    />
  ));
}

export function MotPleinEcran({
  moment,
  palier,
  reduit,
  onFin,
}: {
  moment: Moment;
  palier: Palier;
  reduit: boolean;
  onFin: () => void;
}): JSX.Element {
  const n = moment.mot.length;
  const c = chronologie(n, moment.genre, reduit ? 0 : moment.attente);
  const total = dureeMoment(moment, reduit);

  useEffect(() => {
    const fin = setTimeout(onFin, total);
    return () => clearTimeout(fin);
    // `onFin` change à chaque rendu du parent : seul le moment compte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment.cle, total]);

  const pluie = useMemo(
    () => (moment.genre === 'gagne' && !reduit ? confettis(CONFETTIS[palier], moment.cle * 97 + 13) : []),
    [moment.genre, moment.cle, palier, reduit],
  );

  const temps = {
    '--n': n,
    '--attente': `${String(c.attente)}ms`,
    '--t-poursuite': `${String(c.poursuite)}ms`,
    '--t-boule': `${String(c.boule)}ms`,
    '--t-rangee': `${String(c.rangee)}ms`,
    '--pas-lettre': `${String(c.pasLettre)}ms`,
    '--t-extinction': `${String(c.extinction)}ms`,
  } as CSSProperties;

  return (
    <div
      className="mot"
      data-genre={moment.genre}
      data-reduit={reduit ? '' : undefined}
      style={temps}
      aria-hidden="true"
    >
      <div className="mot-noir" />
      {moment.genre === 'gagne' && <div className="mot-poursuite" />}
      {moment.genre === 'gagne' ? (
        <div className="mot-boule">
          <div className="mot-sphere">
            <div className="mot-disque">
              <span>Mot&#8239;!</span>
            </div>
          </div>
        </div>
      ) : (
        <p className="mot-legende">{moment.genre === 'nul' ? 'Trouvé des deux côtés' : 'Le mot était'}</p>
      )}
      <div className="mot-rangee">
        {[...moment.mot].map((lettre, i) => (
          <i key={i} style={{ ['--i' as string]: i } as CSSProperties}>
            {lettre}
          </i>
        ))}
      </div>
      {pluie.length > 0 && <div className="mot-confettis">{pluie}</div>}
    </div>
  );
}
