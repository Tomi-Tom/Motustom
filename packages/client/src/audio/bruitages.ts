/**
 * Les bruitages du plateau : synthèse pure, zéro fichier, zéro requête.
 *
 * **Le contexte audio n'est pas ouvert ici.** Il appartient au cadre commun
 * (`@tombp/arcade`) : un onglet n'a droit qu'à un petit nombre d'`AudioContext`,
 * et le bouton de son de l'en-tête règle le volume d'un seul bus, partagé par
 * les onze jeux de la collection. Chaque son du plateau se branche donc sur
 * `bus()` du paquet — ce qui le met sous le volume de l'utilisateur sans que
 * ce fichier ait à le savoir : volume à zéro, gain du bus à zéro, silence.
 *
 * Le plan prévoyait ici un `moteur.ts` local sur le modèle de Tartopom. Il
 * ferait doublon avec le moteur du paquet, qui n'existait pas encore quand le
 * plan a été écrit ; le paquet fait autorité.
 *
 * Chaque bruitage décrit ce qu'il imite, pas ses réglages.
 */

import { bus, deverrouiller } from '@tombp/arcade';

/**
 * Une note, une enveloppe, un filtre. Le passe-bas n'est pas un ornement : un
 * carré nu pique les oreilles au casque, et ce jeu se joue au casque.
 *
 * `deverrouiller()` est appelé ici et sans rien d'asynchrone avant : sur iOS,
 * un `await` entre le geste de l'utilisateur et l'ouverture du contexte perd
 * le jeton du geste, et le son ne revient jamais.
 */
function jouer(
  hz: number,
  duree: number,
  volume: number,
  forme: OscillatorType = 'square',
  vers?: number,
): void {
  const ctx = deverrouiller();
  const sortie = bus();
  if (ctx === null || sortie === null) return;

  const t0 = ctx.currentTime;

  const osc = ctx.createOscillator();
  osc.type = forme;
  osc.frequency.setValueAtTime(hz, t0);
  if (vers !== undefined) osc.frequency.exponentialRampToValueAtTime(vers, t0 + duree);

  const enveloppe = ctx.createGain();
  enveloppe.gain.setValueAtTime(0.0001, t0);
  enveloppe.gain.exponentialRampToValueAtTime(volume, t0 + 0.008);
  enveloppe.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);

  const passeBas = ctx.createBiquadFilter();
  passeBas.type = 'lowpass';
  passeBas.frequency.value = 4200;

  osc.connect(enveloppe);
  enveloppe.connect(passeBas);
  passeBas.connect(sortie);
  osc.start(t0);
  osc.stop(t0 + duree + 0.02);
}

/** Le clac d'un pas de volet : sec, aigu, sans queue. */
export function clac(): void {
  jouer(1200, 0.04, 0.08, 'square');
}

/**
 * L'ouverture de la riposte : deux notes qui montent, brèves et franches.
 *
 * Elle ne sonne que pour celui qu'elle concerne (voir `Duel.tsx`) : un son
 * qui prévient les deux joueurs préviendrait surtout celui qui vient de
 * gagner la manche.
 */
export function riposteOuverte(): void {
  jouer(523, 0.09, 0.09, 'square');
  jouer(784, 0.14, 0.08, 'square', 1046);
}

/**
 * Le battement de l'adversaire : monte d'un demi-ton par rouge déjà placé.
 *
 * On entend l'autre se rapprocher sans lever les yeux de sa propre grille.
 * C'est le seul son du jeu qui porte une information continue, et c'est
 * volontairement le plus discret.
 */
export function battement(rougesTotal: number): void {
  jouer(220 * Math.pow(2, rougesTotal / 12), 0.09, 0.07, 'triangle');
}
