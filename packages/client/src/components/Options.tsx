/**
 * Les réglages de table, en un seul endroit.
 *
 * Le même composant sert à l'accueil, où l'on prépare sa table avant de la
 * créer, et au salon, où l'hôte peut encore changer d'avis. La différence tient
 * dans `editable` : au salon, l'invité voit les réglages sans pouvoir y toucher,
 * ce qui vaut mieux que de les lui cacher — il saura à quoi il joue.
 *
 * Chaque option porte une phrase qui dit ce qu'elle change **pour le joueur**,
 * pas ce qu'elle vaut techniquement. « Six essais » n'apprend rien ; « le mot est
 * plus long, la partie plus difficile » se décide.
 */

import { type JSX } from 'react';

import {
  CLOCKS,
  LANGS,
  LENGTHS,
  ROUNDS,
  TRIES,
  type Lang,
  type RoomOptions,
  type WordLength,
} from '@motustom/engine';

import { chronoBornes } from '../lib/programme.js';

export const LANG_LABEL: Record<Lang, string> = {
  fr: 'Français',
  en: 'Anglais',
  es: 'Espagnol',
  it: 'Italien',
  de: 'Allemand',
};

/**
 * Les cartons de langue de l'accueil : le mot « mot » dans la langue, et le
 * nom de la langue dans elle-même. Un drapeau dit un pays, pas une langue, et
 * il ne s'affiche pas sous Windows.
 */
export const LANG_CARTON: Record<Lang, { mot: string; nom: string; teinte: string }> = {
  fr: { mot: 'MOT', nom: 'Français', teinte: '#F0B3A6' },
  en: { mot: 'WORD', nom: 'English', teinte: '#A9C9E8' },
  es: { mot: 'PALABRA', nom: 'Español', teinte: '#F2D37E' },
  it: { mot: 'PAROLA', nom: 'Italiano', teinte: '#B5DCA9' },
  de: { mot: 'WORT', nom: 'Deutsch', teinte: '#D9BDE6' },
};

export interface OptionsProps {
  options: RoomOptions;
  editable: boolean;
  onChange: (patch: Partial<RoomOptions>) => void;
  /** À l'accueil, la langue se choisit sur les cartons : inutile de la redire. */
  sansLangue?: boolean;
}

function Segment<T extends string | number | null>({
  label,
  hint,
  value,
  choices,
  render,
  editable,
  onPick,
}: {
  label: string;
  hint: string;
  value: T;
  choices: readonly T[];
  render: (choice: T) => string;
  editable: boolean;
  onPick: (choice: T) => void;
}): JSX.Element {
  return (
    <div className="reglage flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="reglage__nom">{label}</span>
        <span className="reglage__aide">{hint}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {choices.map((choice) => {
          const picked = choice === value;
          return (
            <button
              key={String(choice)}
              type="button"
              disabled={!editable}
              onClick={() => onPick(choice)}
              className="pastille"
              style={{ cursor: editable ? 'pointer' : 'default' }}
              aria-pressed={picked}
            >
              {render(choice)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  editable,
  onToggle,
}: {
  label: string;
  hint: string;
  checked: boolean;
  editable: boolean;
  onToggle: () => void;
}): JSX.Element {
  return (
    <label
      className="reglage-coche flex min-h-11 cursor-pointer items-start gap-3 rounded-lg p-2 transition"
      style={{ cursor: editable ? 'pointer' : 'default' }}
    >
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        disabled={!editable}
        onChange={() => {
          if (editable) onToggle();
        }}
      />
      {/* La case cochée reçoit un jeton rouge, comme une case de carton de
          loto : la même forme que « bien placée », sans avoir à lire. */}
      <span aria-hidden="true" className="coche mt-0.5 shrink-0" data-coche={checked ? '' : undefined} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="reglage__nom">{label}</span>
        <span className="reglage__aide leading-snug">{hint}</span>
      </span>
    </label>
  );
}

export function Options({ options, editable, onChange, sansLangue = false }: OptionsProps): JSX.Element {
  return (
    <div className="reglages-liste flex flex-col gap-4">
      {!sansLangue && (
        <Segment<Lang>
          label="Langue"
          hint="le dictionnaire et les mots tirés"
          value={options.lang}
          choices={LANGS}
          render={(lang) => LANG_LABEL[lang]}
          editable={editable}
          onPick={(lang) => onChange({ lang })}
        />
      )}

      <Segment<WordLength | null>
        label="Longueur"
        hint="plus c’est long, plus c’est dur"
        value={options.length}
        choices={[...LENGTHS, null]}
        render={(length) => (length === null ? 'Varie' : `${String(length)} lettres`)}
        editable={editable}
        onPick={(length) => onChange({ length })}
      />

      <Segment<number>
        label="Essais"
        hint="par joueur et par manche"
        value={options.tries}
        choices={TRIES}
        render={(tries) => String(tries)}
        editable={editable}
        onPick={(tries) => onChange({ tries })}
      />

      <Segment<number>
        label="Manches"
        hint={`il faut en gagner ${String(Math.floor(options.rounds / 2) + 1)}`}
        value={options.rounds}
        choices={ROUNDS}
        render={(rounds) => (rounds === 1 ? 'Une seule' : `Au meilleur des ${String(rounds)}`)}
        editable={editable}
        onPick={(rounds) => onChange({ rounds })}
      />

      <Segment<number>
        label="Chronomètre"
        hint="par manche, pour chacun, jusqu’à six lettres ; un neuvième de plus par lettre au-delà"
        value={options.clockSec}
        choices={CLOCKS}
        render={(sec) => (sec === 0 ? 'Aucun' : `${String(sec)} s`)}
        editable={editable}
        onPick={(clockSec) => onChange({ clockSec })}
      />

      <div className="flex flex-col gap-1">
        <Toggle
          label="Première lettre donnée"
          hint="La grille commence par la bonne lettre, et tous les mots proposés doivent commencer par elle. C’est la règle du jeu télévisé."
          checked={options.firstLetter}
          editable={editable}
          onToggle={() => onChange({ firstLetter: !options.firstLetter })}
        />
        <Toggle
          label="Riposte"
          hint="Quand l’un trouve, l’autre garde un dernier essai. S’il trouve aussi, la manche est nulle et personne ne marque."
          checked={options.riposte}
          editable={editable}
          onToggle={() => onChange({ riposte: !options.riposte })}
        />
        <Toggle
          label="Report des trouvailles"
          hint="Les lettres bien placées restent inscrites à la ligne suivante. Vous pouvez toujours les effacer."
          checked={options.carryOver}
          editable={editable}
          onToggle={() => onChange({ carryOver: !options.carryOver })}
        />
      </div>
    </div>
  );
}

/**
 * Le résumé d'une table, en une ligne, pour l'invité et l'écran de jeu.
 *
 * `longueur` : celle de la manche en cours, quand on la connaît. Le chrono
 * suit la longueur du mot (`chronoBornes`) : « 90 s » est faux à 7 lettres.
 */
export function optionsSummary(options: RoomOptions, longueur: number | null = options.length): string {
  const [court, long] = chronoBornes(options, longueur);
  const bits = [
    LANG_LABEL[options.lang],
    options.length === null ? 'longueur variable' : `${String(options.length)} lettres`,
    `${String(options.tries)} essais`,
    options.rounds === 1 ? 'une manche' : `BO${String(options.rounds)}`,
    options.clockSec === 0 ? 'sans chrono' : court === long ? `${String(court)} s` : `${String(court)} à ${String(long)} s`,
  ];
  if (options.firstLetter) bits.push('première lettre');
  if (options.riposte) bits.push('riposte');
  return bits.join(' · ');
}
