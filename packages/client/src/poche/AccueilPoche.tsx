/**
 * L'accueil au téléphone : l'affiche en haut, tout le reste sous le pouce.
 *
 * Un écran, une main. Un seul gros bouton : il ouvre une table, et devient
 * « Rejoindre » dès qu'un code complet est écrit. La langue se choisit sur ses
 * cartons ; les autres règles tiennent en une ligne et s'ouvrent à la demande.
 */

import { useState, type CSSProperties, type JSX } from 'react';

import { DEFAULT_OPTIONS, LANGS, type RoomOptions } from '@motustom/engine';
import { bruitages, LienArcade } from '@tombp/arcade';

import { LANG_CARTON, Options } from '../components/Options.js';
import { Signature } from '../components/Signature.js';
import { createTable, joinTable } from '../lib/actions.js';
import { loadName } from '../lib/identity.js';
import { programmeCourt } from '../lib/programme.js';
import { vibrer } from '../lib/telephone.js';
import { geste } from '../loto/gestes.js';
import { Feuille } from './Feuille.js';
import { MenuPoche } from './MenuPoche.js';

export function AccueilPoche({ initialCode }: { initialCode: string }): JSX.Element {
  const [name, setName] = useState(() => loadName());
  const [code, setCode] = useState(initialCode);
  const [options, setOptions] = useState<RoomOptions>(DEFAULT_OPTIONS);
  const [busy, setBusy] = useState(false);
  const [regler, setRegler] = useState(false);

  const invite = initialCode !== '';
  const rejoint = code.length === 4;

  const partir = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    bruitages.claque();
    vibrer([14, 40, 22]);
    geste({ type: 'emballe' });
    if (rejoint) await joinTable(code, name);
    else await createTable(name, options);
    setBusy(false);
  };

  return (
    <div className="mp-accueil">
      <header className="mp-tete">
        <LienArcade id="TBP-007" />
        <MenuPoche>
          <Signature />
        </MenuPoche>
      </header>

      <div className="banniere mp-affiche">
        <h1 className="banniere__titre">Motustom</h1>
        <p className="banniere__sous">le grand loto des mots, en duel</p>
      </div>
      <div className="mp-estrade" aria-hidden="true" />

      <div className="mp-comptoir">
        {invite ? (
          <p className="mp-invite carton-papier">
            <b className="feutre">On vous attend à la table {initialCode}.</b> Les règles sont celles de l’hôte, vous
            les verrez au salon.
          </p>
        ) : (
          <>
            <div className="mp-langues" role="group" aria-label="Langue des mots">
              {LANGS.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  className="carton-langue"
                  aria-pressed={options.lang === lang}
                  aria-label={LANG_CARTON[lang].nom}
                  style={{ ['--c' as string]: LANG_CARTON[lang].teinte } as CSSProperties}
                  onClick={() => {
                    vibrer(8);
                    setOptions((o) => ({ ...o, lang }));
                  }}
                >
                  <b aria-hidden="true">{LANG_CARTON[lang].mot}</b>
                  <span aria-hidden="true">{LANG_CARTON[lang].nom}</span>
                </button>
              ))}
            </div>
            <button type="button" className="mp-programme carton-papier" onClick={() => setRegler(true)}>
              <span>
                <b className="feutre">Ce soir</b>
                {programmeCourt(options)}
              </span>
              <i>Régler</i>
            </button>
          </>
        )}

        <div className="mp-champs">
          <label className="mp-champ carton-papier">
            <span>Votre nom</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              placeholder="Jeanne"
              maxLength={16}
              autoComplete="off"
              enterKeyHint="done"
              spellCheck={false}
            />
          </label>
          {!invite && (
            <label className="mp-champ mp-champ--code carton-papier">
              <span>Un code ?</span>
              <input
                value={code}
                onChange={(event) => {
                  const lu = event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
                  setCode(lu);
                  // Code complet : le clavier se range, le gros bouton revient.
                  if (lu.length === 4) event.target.blur();
                }}
                placeholder="ABCD"
                maxLength={4}
                autoComplete="off"
                autoCapitalize="characters"
                enterKeyHint="go"
                spellCheck={false}
                aria-label="Rejoindre avec un code"
              />
            </label>
          )}
        </div>

        <button type="button" className="champignon mp-champignon" onClick={() => void partir()} disabled={busy}>
          <span>{busy ? 'Un instant…' : rejoint ? `Rejoindre la table ${code}` : 'Ouvrir une table'}</span>
        </button>
      </div>

      {regler && (
        <Feuille titre="Les règles de la table" onFermer={() => setRegler(false)}>
          <Options
            options={options}
            editable
            sansLangue
            onChange={(patch) => setOptions((current) => ({ ...current, ...patch }))}
          />
        </Feuille>
      )}
    </div>
  );
}
