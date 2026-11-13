/**
 * Le moteur, vu du client : tout sauf les dictionnaires.
 *
 * Le client aliase ce fichier plutôt que `index.ts`. La différence est un
 * import : `words.ts`, qui tire les vingt-cinq listes de mots, soit cinq
 * mégaoctets qui n'ont rien à faire dans une page web — et que le jeu ne doit de
 * toute façon pas livrer, la liste des candidats étant la réponse (R121).
 *
 * Le client garde les règles, les vues, le marquage et le protocole : de quoi
 * afficher, jamais de quoi valider.
 */

export * from './types.js';
export * from './mark.js';
export * from './normalize.js';
export * from './game.js';
export * from './views.js';
export * from './protocol.js';
export * from './transport.js';
export * from './channel.js';
export * from './bot.js';
export * from './pacing.js';
export * from './texts.js';
export { createSeededRng } from './rng.js';
