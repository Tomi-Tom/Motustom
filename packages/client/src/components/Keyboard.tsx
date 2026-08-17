/**
 * Le clavier à l'écran.
 *
 * Il sert deux publics qui ne se recouvrent pas : celui qui joue au téléphone et
 * n'a pas d'autre moyen de taper, et celui qui joue au clavier physique et s'en
 * sert comme d'un pense-bête. D'où deux décisions.
 *
 * **Les lettres exclues restent tapables.** Elles s'effacent, elles ne
 * disparaissent pas et ne se désactivent pas : un joueur a parfaitement le droit
 * de proposer un mot contenant une lettre qu'il sait absente, ne serait-ce que
 * pour tester une position. Un clavier qui l'en empêche décide à sa place.
 *
 * **La disposition est AZERTY.** Le jeu se joue d'abord en français ; les autres
 * langues empruntent la même, parce qu'un clavier qui change de forme selon la
 * langue oblige à réapprendre où sont les touches à chaque partie.
 *
 * **Valider et Effacer encadrent la dernière rangée**, aux deux extrémités, à
 * l'endroit exact où le pouce les cherche sur un clavier de téléphone. Ils sont
 * plus larges que les lettres parce qu'ils coûtent plus cher à rater : effacer
 * une lettre de trop se rattrape, valider un mot par erreur brûle un essai.
 */

import { type JSX } from 'react';

import type { Mark } from '@motustom/engine';

const ROWS = ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'];

export interface KeyboardProps {
  letters: Record<string, Mark>;
  disabled: boolean;
  onLetter: (letter: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
}

const MARK_CLASS: Record<Mark, string> = {
  right: 'touche touche--place',
  moved: 'touche touche--ailleurs',
  none: 'touche touche--none',
};

export function Keyboard({
  letters,
  disabled,
  onLetter,
  onBackspace,
  onSubmit,
}: KeyboardProps): JSX.Element {
  return (
    <div className="flex w-full flex-col gap-1.5" aria-label="Clavier">
      {ROWS.map((row, index) => (
        <div key={row} className="flex justify-center gap-1">
          {index === 2 && (
            <button
              type="button"
              className="touche touche--commande flex-[2.2]"
              onClick={onSubmit}
              disabled={disabled}
            >
              Valider
            </button>
          )}
          {[...row].map((letter) => (
            <button
              key={letter}
              type="button"
              className={`${letters[letter] === undefined ? 'touche' : MARK_CLASS[letters[letter]]} flex-1`}
              onClick={() => onLetter(letter)}
              disabled={disabled}
              aria-label={`Lettre ${letter}`}
            >
              {letter}
            </button>
          ))}
          {index === 2 && (
            <button
              type="button"
              className="touche touche--commande flex-[1.6] text-lg"
              onClick={onBackspace}
              disabled={disabled}
              aria-label="Effacer la dernière lettre"
            >
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
