/**
 * Le programme de la soirée, écrit comme on l'affiche au comité des fêtes.
 *
 * « Six lettres, six essais, quatre-vingt-dix secondes par manche. » Les
 * nombres sont en toutes lettres : c'est une affichette, pas un formulaire.
 */

import { roundClockMs, type RoomOptions } from '@motustom/engine';

const NOMBRES: Record<number, string> = {
  1: 'une',
  2: 'deux',
  3: 'trois',
  4: 'quatre',
  5: 'cinq',
  6: 'six',
  7: 'sept',
  8: 'huit',
  9: 'neuf',
  30: 'trente',
  60: 'soixante',
  40: 'quarante',
  80: 'quatre-vingts',
  90: 'quatre-vingt-dix',
  100: 'cent',
  110: 'cent dix',
  120: 'cent vingt',
  160: 'cent soixante',
  180: 'cent quatre-vingts',
  200: 'deux cents',
  220: 'deux cent vingt',
  240: 'deux cent quarante',
};

export function enLettres(n: number): string {
  return NOMBRES[n] ?? String(n);
}

function majuscule(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Le chrono d'une manche, en secondes, du mot le plus court au plus long
 * que la table peut tirer (`roundClockMs` du moteur, R67) : le réglage vaut
 * pour 5 et 6 lettres, un neuvième de plus par lettre au-delà. `[0, 0]` :
 * pas de chrono.
 */
export function chronoBornes(o: RoomOptions, longueur: number | null = o.length): [number, number] {
  const sec = (n: number): number => Math.round(roundClockMs(o.clockSec, n) / 1000);
  return longueur === null ? [sec(5), sec(9)] : [sec(longueur), sec(longueur)];
}

export function programme(o: RoomOptions): string {
  const longueur = o.length === null ? 'De cinq à neuf lettres' : `${majuscule(enLettres(o.length))} lettres`;
  const essais = `${enLettres(o.tries)} essais`;
  const [court, long] = chronoBornes(o);
  const chrono =
    o.clockSec === 0
      ? 'pas de chronomètre'
      : court === long
        ? `${enLettres(court)} secondes par manche`
        : `de ${enLettres(court)} à ${enLettres(long)} secondes par manche, selon la longueur`;
  const manches = o.rounds === 1 ? 'Une seule manche.' : `${majuscule(enLettres(o.rounds))} manches au plus.`;
  const boule = o.firstLetter ? ' La première lettre sort du boulier.' : '';
  return `${longueur}, ${essais}, ${chrono}. ${manches}${boule}`;
}

/** Le même programme, tel qu'il tient sur une ligne de téléphone. */
export function programmeCourt(o: RoomOptions): string {
  const [court, long] = chronoBornes(o);
  return [
    o.length === null ? '5 à 9 lettres' : `${String(o.length)} lettres`,
    `${String(o.tries)} essais`,
    o.clockSec === 0 ? 'sans chrono' : court === long ? `${String(court)} s` : `${String(court)} à ${String(long)} s`,
    o.rounds === 1 ? 'une manche' : `au meilleur des ${String(o.rounds)}`,
  ].join(', ');
}
