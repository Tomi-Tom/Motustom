/**
 * Le programme de la soirée, écrit comme on l'affiche au comité des fêtes.
 *
 * « Six lettres, six essais, quatre-vingt-dix secondes par manche. » Les
 * nombres sont en toutes lettres : c'est une affichette, pas un formulaire.
 */

import type { RoomOptions } from '@motustom/engine';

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
  90: 'quatre-vingt-dix',
  120: 'cent vingt',
  180: 'cent quatre-vingts',
};

export function enLettres(n: number): string {
  return NOMBRES[n] ?? String(n);
}

function majuscule(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function programme(o: RoomOptions): string {
  const longueur = o.length === null ? 'De cinq à neuf lettres' : `${majuscule(enLettres(o.length))} lettres`;
  const essais = `${enLettres(o.tries)} essais`;
  const chrono = o.clockSec === 0 ? 'pas de chronomètre' : `${enLettres(o.clockSec)} secondes par manche`;
  const manches = o.rounds === 1 ? 'Une seule manche.' : `${majuscule(enLettres(o.rounds))} manches au plus.`;
  const boule = o.firstLetter ? ' La première lettre sort du boulier.' : '';
  return `${longueur}, ${essais}, ${chrono}. ${manches}${boule}`;
}
