/**
 * L'accueil : ouvrir une table, ou en rejoindre une.
 *
 * Les réglages sont visibles tout de suite, dépliés, et non cachés derrière un
 * bouton « avancé ». C'est un jeu qui se joue en cinq langues et à cinq
 * longueurs : ce choix est le premier du joueur, pas un détail de configuration.
 */

import { useState, type JSX } from 'react';

import { DEFAULT_OPTIONS, type RoomOptions } from '@motustom/engine';
import { BoutonSon, LienArcade } from '@tombp/arcade';

import { Options } from '../components/Options.js';
import { Signature } from '../components/Signature.js';
import { createTable, joinTable } from '../lib/actions.js';
import { loadName } from '../lib/identity.js';

export function Home({ initialCode }: { initialCode: string }): JSX.Element {
  const [name, setName] = useState(() => loadName());
  const [code, setCode] = useState(initialCode);
  const [mode, setMode] = useState<'create' | 'join'>(initialCode === '' ? 'create' : 'join');
  const [options, setOptions] = useState<RoomOptions>(DEFAULT_OPTIONS);
  const [busy, setBusy] = useState(false);

  /*
   * Les réglages, dépliés d'emblée sur un écran large.
   *
   * La feuille efface le résumé au-dessus de 640 px (`.reglages__resume`) et
   * rend le `<details>` transparent à la mise en page (`display: contents`).
   * Mais `display` ne déplie rien : un `<details>` fermé masque son contenu
   * par le `::details-content` du navigateur, que rien de tout cela
   * n'atteint. Le résultat était un accueil de bureau sans langue, sans
   * longueur et sans règles de maison — le premier choix du joueur, disparu.
   * L'état initial le rétablit ; au téléphone, le résumé reste la poignée.
   */
  const [reglagesOuverts, setReglagesOuverts] = useState(
    () => typeof matchMedia === 'function' && matchMedia('(min-width: 640px)').matches,
  );

  const go = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    if (mode === 'create') await createTable(name, options);
    else await joinTable(code, name);
    setBusy(false);
  };

  return (
    <div className="plateau min-h-full">
      <main className="marge-cotes marge-haute relative z-10 mx-auto flex w-[min(46rem,100%)] flex-col gap-6 p-4 pb-16 sm:p-6">
        <header className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <LienArcade id="TBP-007" />
            <span className="text-[11px] tracking-[0.2em] text-(--color-craie-pale) uppercase">
              duel de mots
            </span>
            <BoutonSon />
          </div>
          <h1 className="affiche__titre font-(family-name:--font-display) text-5xl leading-none sm:text-6xl">
            Motustom
          </h1>
          <p className="affiche__texte max-w-prose text-sm leading-relaxed text-(--color-craie-pale)">
            Deux joueurs, un même mot, chacun sa grille. Une case rouge, la lettre est à sa
            place ; un rond jaune, elle est dans le mot mais ailleurs. Le premier qui trouve
            emporte la manche.
          </p>
        </header>

        <section className="carte flex flex-col gap-4 p-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-bold">Votre pseudo</span>
            <input
              className="champ"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Tom"
              maxLength={16}
            />
          </label>

          <div className="flex gap-1.5" role="tablist" aria-label="Ouvrir ou rejoindre">
            {(['create', 'join'] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                onClick={() => setMode(id)}
                className="pastille flex-1"
                style={{
                  background: mode === id ? 'var(--color-place)' : 'var(--color-case)',
                  color: mode === id ? '#fff' : 'var(--color-craie-pale)',
                }}
              >
                {id === 'create' ? 'Ouvrir une table' : 'Rejoindre'}
              </button>
            ))}
          </div>

          {mode === 'join' ? (
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold">Code de la table</span>
              <input
                className="champ tnum text-center text-2xl font-bold tracking-[0.3em] uppercase"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase().slice(0, 4))}
                placeholder="ABCD"
                maxLength={4}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void go();
                }}
              />
            </label>
          ) : (
            /* Les réglages sont le premier choix du joueur, mais ils ne sont
               pas la décision : à l'étroit ils repoussaient le bouton d'action
               trois cents pixels sous le pli. Repliés au téléphone, toujours
               dépliés sur un écran large (voir `.reglages` dans la feuille). */
            <details
              className="reglages"
              open={reglagesOuverts}
              onToggle={(event) => setReglagesOuverts(event.currentTarget.open)}
            >
              <summary className="reglages__resume pastille">Régler la table</summary>
              <div className="reglages__corps">
                <Options
                  options={options}
                  editable
                  onChange={(patch) => setOptions((current) => ({ ...current, ...patch }))}
                />
              </div>
            </details>
          )}

          <button
            type="button"
            className="btn accueil__action w-full py-3 text-base"
            onClick={() => void go()}
            disabled={busy || (mode === 'join' && code.length !== 4)}
          >
            {busy ? 'Un instant…' : mode === 'create' ? 'Ouvrir la table' : 'Rejoindre la table'}
          </button>
        </section>

        {/* Le générique, en bas de l'affiche : on le lit avant le duel, pas
            pendant, quand le chronomètre tourne. */}
        <Signature className="text-center" />
      </main>
    </div>
  );
}
