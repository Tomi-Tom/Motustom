/**
 * L'accueil : la salle des fêtes un samedi soir, avant le loto.
 *
 * La banderole du comité, le carton à son nom, les cartons des cinq langues, et
 * le gros bouton rouge qui emballe le boulier. Les réglages ne sont pas cachés
 * derrière un « avancé » : le programme de la soirée les dit en une phrase,
 * et « Régler la table » les ouvre en fenêtre, sur un carton.
 *
 * Arriver par un lien d'invitation change le gros bouton : il rejoint la table
 * de l'autre au lieu d'en ouvrir une.
 */

import { useState, type CSSProperties, type JSX } from 'react';

import { DEFAULT_OPTIONS, LANGS, type RoomOptions } from '@motustom/engine';
import { BoutonSon, LienArcade } from '@tombp/arcade';

import { LANG_CARTON, Options } from '../components/Options.js';
import { Signature } from '../components/Signature.js';
import { createTable, joinTable } from '../lib/actions.js';
import { loadName } from '../lib/identity.js';
import { programme } from '../lib/programme.js';
import { ChoixRendu } from '../loto/ChoixRendu.js';
import { geste } from '../loto/gestes.js';

/** Le numéro du carton : tiré du nom, il ne change pas d'une visite à l'autre. */
export function numeroCarton(nom: string): string {
  let h = 427;
  for (const c of nom.trim().toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return String(nom.trim() === '' ? 427 : h).padStart(4, '0');
}

export function Home({ initialCode }: { initialCode: string }): JSX.Element {
  const [name, setName] = useState(() => loadName());
  const [code, setCode] = useState(initialCode);
  const [options, setOptions] = useState<RoomOptions>(DEFAULT_OPTIONS);
  const [busy, setBusy] = useState(false);
  const [reglagesOuverts, setReglagesOuverts] = useState(false);

  const invite = initialCode !== '';

  const ouvrir = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    geste({ type: 'emballe' });
    await createTable(name, options);
    setBusy(false);
  };

  const rejoindre = async (): Promise<void> => {
    if (busy || code.length !== 4) return;
    setBusy(true);
    geste({ type: 'emballe' });
    await joinTable(code, name);
    setBusy(false);
  };

  return (
    <div className="accueil">
      <div className="barre-salle">
        <LienArcade id="TBP-007" />
        <span className="barre-salle__vide" />
        <ChoixRendu />
        <BoutonSon />
      </div>

      <header className="banniere">
        <p className="banniere__sur">Le comité des fêtes présente</p>
        <h1 className="banniere__titre">Motustom</h1>
        <p className="banniere__sous">le grand loto des mots, en duel</p>
        <span className="scotch scotch--g" aria-hidden="true" />
        <span className="scotch scotch--d" aria-hidden="true" />
      </header>

      <section className="carton-nom carton-papier">
        <div className="carton-nom__tete">
          <span>Carton n° {numeroCarton(name)}</span>
          <span>valable pour un duel</span>
        </div>
        <label className="carton-nom__champ">
          <span>Votre nom</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Jeanne"
            maxLength={16}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <div className="carton-nom__cases" aria-hidden="true">
          <i className="jeton-place" />
          <i />
          <i className="jeton-ailleurs" />
          <i />
          <i />
          <i className="jeton-place" />
        </div>
      </section>

      {!invite && (
        <section className="langues" role="group" aria-label="Langue des mots">
          <p className="feutre langues__titre">Langue des mots</p>
          <div className="langues__cartons">
            {LANGS.map((lang) => (
              <button
                key={lang}
                type="button"
                className="carton-langue"
                aria-pressed={options.lang === lang}
                aria-label={LANG_CARTON[lang].nom}
                style={{ ['--c' as string]: LANG_CARTON[lang].teinte } as CSSProperties}
                onClick={() => setOptions((o) => ({ ...o, lang }))}
              >
                <b aria-hidden="true">{LANG_CARTON[lang].mot}</b>
                <span aria-hidden="true">{LANG_CARTON[lang].nom}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="pupitre">
        <button
          type="button"
          className="champignon accueil__action"
          onClick={() => void (invite ? rejoindre() : ouvrir())}
          disabled={busy || (invite && code.length !== 4)}
        >
          <span>
            {busy ? 'Un instant…' : invite ? `Rejoindre la table ${code}` : 'Ouvrir une table'}
          </span>
        </button>

        {!invite && (
          <form
            className="code-carton carton-papier"
            onSubmit={(event) => {
              event.preventDefault();
              void rejoindre();
            }}
          >
            <label className="code-carton__champ">
              <span>Rejoindre avec un code</span>
              <input
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
                placeholder="ABCD"
                maxLength={4}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <button type="submit" className="bouton-carton" disabled={busy || code.length !== 4}>
              Rejoindre
            </button>
          </form>
        )}
      </div>

      {!invite && (
        <section className="programme carton-papier">
          <p className="feutre programme__titre">Ce soir</p>
          <p className="programme__texte">{programme(options)}</p>
          <button
            type="button"
            className="lien-feutre"
            aria-expanded={reglagesOuverts}
            aria-controls="reglages-fenetre"
            onClick={() => setReglagesOuverts((o) => !o)}
          >
            Régler la table
          </button>
        </section>
      )}

      {/* Les règles de la table, en fenêtre : un carton posé par-dessus la
          salle sur un écran large, déplié sous le programme au téléphone. */}
      {!invite && reglagesOuverts && (
        <section
          id="reglages-fenetre"
          className="reglages-fenetre fenetre-carton carton-papier"
          aria-label="Les règles de la table"
        >
          <div className="fenetre-carton__tete">
            <p className="feutre">Les règles de la table</p>
            <button type="button" className="bouton-carton" onClick={() => setReglagesOuverts(false)}>
              C’est réglé
            </button>
          </div>
          <Options
            options={options}
            editable
            sansLangue
            onChange={(patch) => setOptions((current) => ({ ...current, ...patch }))}
          />
        </section>
      )}

      {invite && (
        <section className="programme carton-papier">
          <p className="feutre programme__titre">On vous attend</p>
          <p className="programme__texte">
            Table {code}. Les règles sont celles de l’hôte : vous les verrez au salon.
          </p>
        </section>
      )}

      <Signature className="accueil-signature" />
    </div>
  );
}
