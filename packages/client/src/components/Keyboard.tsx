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
 * **La disposition suit la langue** (`DISPOSITIONS`) : AZERTY en français,
 * QWERTZ en allemand, QWERTY ailleurs. Le carton de lettres doit ressembler au
 * clavier qu'on a sous les doigts.
 *
 * **Valider et Effacer encadrent la dernière rangée**, aux deux extrémités, à
 * l'endroit exact où le pouce les cherche sur un clavier de téléphone. Ils sont
 * plus larges que les lettres parce qu'ils coûtent plus cher à rater : effacer
 * une lettre de trop se rattrape, valider un mot par erreur brûle un essai.
 */

import { type JSX } from 'react';

import type { Lang, Mark } from '@motustom/engine';

/**
 * La disposition suit la langue de la partie : celle du clavier qu'un joueur
 * de cette langue a sous les doigts. L'espagnol et l'italien prennent le
 * QWERTY (le Ñ se plie en N, comme les accents).
 */
export const DISPOSITIONS: Record<Lang, readonly [string, string, string]> = {
  fr: ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'],
  en: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
  es: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
  it: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
  de: ['QWERTZUIOP', 'ASDFGHJKL', 'YXCVBNM'],
};

export interface KeyboardProps {
  letters: Record<string, Mark>;
  disabled: boolean;
  onLetter: (letter: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
  /** La langue de la partie : elle choisit la disposition. */
  lang?: Lang;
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
  lang = 'fr',
}: KeyboardProps): JSX.Element {
  const ROWS = DISPOSITIONS[lang];
  return (
    <div className="clavier flex w-full flex-col" aria-label="Clavier">
      {ROWS.map((row, index) => (
        <div key={row} className="clavier__rang flex justify-center">
          {index === 2 && (
            <button
              type="button"
              className="touche touche--commande flex-[2.2]"
              onClick={onSubmit}
              disabled={disabled}
            >
              <span>Valider</span>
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
              <span>{letter}</span>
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
              <span>⌫</span>
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
