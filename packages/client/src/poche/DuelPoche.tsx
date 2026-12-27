/**
 * La partie au téléphone.
 *
 * De haut en bas : mon score et mon temps, l'adversaire en une bande, ma
 * grille qui prend tout ce qui reste, une ligne qui dit où j'en suis, et le
 * carton de lettres sous les pouces. Rien ne défile, rien ne s'ouvre pendant
 * qu'on tape.
 *
 * Cet écran ne sait rien des règles : `screens/Duel.tsx` lit la partie pour
 * les deux dispositions et lui passe ce qu'il faut montrer.
 */

import { useEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react';

import type { GameView } from '@motustom/engine';
import { bruitages } from '@tombp/arcade';

import { battement } from '../audio/bruitages.js';
import { Grid } from '../components/Grid.js';
import { LANG_LABEL } from '../components/Options.js';
import { leaveTable, submitGuess } from '../lib/actions.js';
import { loadTouches, saveTouches } from '../lib/identity.js';
import { programmeCourt } from '../lib/programme.js';
import { useStore } from '../lib/store.js';
import { useEcranAllume, vibrer } from '../lib/telephone.js';
import { AdversairePoche, Trous } from './AdversairePoche.js';
import { ClavierPoche } from './ClavierPoche.js';
import { MenuPoche } from './MenuPoche.js';

export interface DuelPocheProps {
  g: GameView;
  seat: number;
  monNom: string;
  nomAutre: string;
  draft: string;
  /** L'écran retient la manche finie : la saisie n'est pas encore la bonne. */
  retenue: boolean;
  peutJouer: boolean;
  flipRow: number;
  shake: number;
  reduit: boolean;
  /** Le temps qui me reste, en millisecondes. */
  remaining: number | null;
  temps: string;
  riposte: boolean;
  etat: string;
  etatAutre: string;
  alerteAutre: boolean;
  /** Entre deux manches : le mot, et à qui va le point. */
  verso: { mot: string; qui: string; issue: 'gagne' | 'perdu' | 'nul' } | null;
  /** Le plein écran « Mot ! » et la fin de partie, communs aux deux dispositions. */
  children: ReactNode;
}

export function DuelPoche(props: DuelPocheProps): JSX.Element {
  const { g, seat, draft, retenue, peutJouer, riposte, remaining, verso } = props;
  const other = 1 - seat;
  const type = useStore((state) => state.type);
  const backspace = useStore((state) => state.backspace);
  const avis = useStore((state) => state.notices[0]);
  const [grandes, setGrandes] = useState(loadTouches);
  const [envoi, setEnvoi] = useState(false);
  const envoiRef = useRef(false);
  const cadre = useRef<HTMLDivElement>(null);
  useEcranAllume(!g.over);

  const longueur = g.round.length;
  const plein = peutJouer && draft.length === longueur;

  // Une ligne refusée se sent sous le doigt, sans quitter la grille des yeux.
  const refus = useRef(props.shake);
  useEffect(() => {
    if (props.shake === refus.current) return;
    refus.current = props.shake;
    vibrer([30, 40, 30]);
  }, [props.shake]);

  // La poussée s'écrit droit dans le style : la grille suit le doigt sans que
  // l'écran se redessine.
  const pousser = (force: number): void => {
    const el = cadre.current;
    if (el === null) return;
    el.style.setProperty('--force', force.toFixed(3));
    if (force > 0) el.dataset.poussee = force === 1 ? 'pret' : 'cours';
    else delete el.dataset.poussee;
  };

  const valider = (): void => {
    if (envoiRef.current) return;
    envoiRef.current = true;
    if (plein) {
      setEnvoi(true);
      bruitages.claque();
      vibrer(16);
    }
    void submitGuess().finally(() => {
      envoiRef.current = false;
      setEnvoi(false);
    });
  };

  const urgent = remaining !== null && remaining <= 15_000;
  const consigne = plein ? (
    <>
      Poussez vers le haut, ou validez <span aria-hidden="true">▲</span>
    </>
  ) : (
    <>
      Manche {g.round.index} · {props.etat}
    </>
  );

  return (
    <div className={`mp-duel${riposte ? ' est-riposte' : ''}`} ref={cadre}>
      <header className="mp-tete">
        <span className="mp-moi reglette">
          <span className="feutre">{props.monNom}</span>
          <Trous gagnees={g.scores[seat] ?? 0} sur={g.needed} teinte="#e9a2a0" />
          <span className="sr-only">
            Vous avez gagné {g.scores[seat] ?? 0} manche{(g.scores[seat] ?? 0) > 1 ? 's' : ''} sur {g.needed}.
          </span>
        </span>
        <span
          className={`mp-temps tableau__chrono${urgent ? ' tableau__chrono--urgent' : ''}`}
          role="timer"
          aria-label={riposte ? 'Temps pour riposter' : 'Temps restant'}
        >
          <b className="chiffres-ambre tnum">{props.temps}</b>
        </span>
        <MenuPoche arcade>
          <Abandon />
          <label className="mp-reglage">
            <span>
              Grandes touches
              <small>L’alphabet, sept lettres par rang</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={grandes}
              onChange={(event) => {
                setGrandes(event.target.checked);
                saveTouches(event.target.checked);
              }}
            />
          </label>
          <p className="mp-resume">
            {LANG_LABEL[g.options.lang]} : {programmeCourt(g.options)}.
          </p>
        </MenuPoche>
      </header>

      <AdversairePoche
        nom={props.nomAutre}
        etat={props.etatAutre}
        length={longueur}
        tries={g.options.tries}
        rows={g.shadow}
        score={g.scores[other] ?? 0}
        needed={g.needed}
        alerte={props.alerteAutre}
        onBattement={battement}
      />

      <section className="tableau mp-tableau" aria-label="Le tableau">
        <div className="grille-zone" style={{ '--colonnes': longueur, '--lignes': g.options.tries } as CSSProperties}>
          <Grid
            length={longueur}
            tries={g.options.tries}
            rows={g.rows}
            draft={retenue ? '' : draft}
            carry={g.carry}
            active={peutJouer}
            flipRow={props.flipRow}
            shake={props.shake}
            premiere={g.round.firstLetter}
            reduit={props.reduit}
          />
        </div>
      </section>

      <div className="mp-bas carton-papier">
        {/* Une seule ligne parle, toujours au même endroit : un refus y passe
            devant l'état, au lieu de recouvrir l'adversaire. */}
        <p
          className="mp-consigne"
          role="status"
          data-ton={avis !== undefined && !g.over ? avis.tone : riposte ? 'riposte' : plein ? 'pret' : undefined}
        >
          {avis !== undefined && !g.over ? (
            avis.message
          ) : riposte ? (
            <>
              <b>RIPOSTE</b> {plein ? 'Poussez vers le haut ▲' : 'Un seul essai pour égaliser'}
            </>
          ) : (
            consigne
          )}
        </p>
        <ClavierPoche
          letters={g.letters}
          lang={g.options.lang}
          disabled={!peutJouer || envoi}
          plein={plein}
          grandes={grandes}
          onLetter={type}
          onBackspace={backspace}
          onSubmit={valider}
          onPoussee={pousser}
        />
        {verso !== null && (
          <div className="mp-verso" data-issue={verso.issue} role="status" aria-live="assertive">
            <p>Manche {g.round.index}. Le mot était</p>
            <p className="mp-verso__mot">{verso.mot}</p>
            <p className="mp-verso__qui">{verso.qui}</p>
            <p>
              <b className="tnum">
                {g.scores[seat] ?? 0} – {g.scores[other] ?? 0}
              </b>
              {!g.over && ' · la suivante arrive'}
            </p>
          </div>
        )}
      </div>

      {props.children}
    </div>
  );
}

function Abandon(): JSX.Element {
  const [demande, setDemande] = useState(false);
  if (!demande) {
    return (
      <button type="button" className="bouton-carton mp-large" onClick={() => setDemande(true)}>
        Abandonner la partie
      </button>
    );
  }
  return (
    <div className="mp-confirme" role="group" aria-label="Confirmer l’abandon">
      <p>Abandonner donne la victoire à l’autre. On arrête ?</p>
      <button type="button" className="bouton-carton est-danger" onClick={() => void leaveTable()}>
        Oui, abandonner
      </button>
      <button type="button" className="bouton-carton" onClick={() => setDemande(false)}>
        Non, je joue
      </button>
    </div>
  );
}
