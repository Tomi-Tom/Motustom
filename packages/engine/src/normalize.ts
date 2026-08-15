/**
 * La normalisation d'un mot, isolée de tout le reste.
 *
 * Ce module tient en dix lignes et vit pourtant seul, pour une raison de poids
 * au sens propre : `words.ts` importe les vingt-cinq dictionnaires, soit cinq
 * mégaoctets. Le client a besoin de normaliser ce que le joueur tape — pour
 * afficher ses lettres au fur et à mesure — mais n'a aucune raison d'embarquer
 * le dictionnaire, qui de toute façon ne doit pas quitter le serveur (R121).
 *
 * Laisser cette fonction dans `words.ts` suffisait à ce que `game.ts` l'importe,
 * donc à ce que le client tire les cinq mégaoctets avec la page.
 */

/**
 * Met un mot dans la forme du jeu : majuscules, sans accent, lettres seules.
 *
 * Un joueur qui tape « ÉTÉ » sur un clavier français, ou « été » en minuscules,
 * doit être compris (R12). Le « ß » allemand devient « SS », ce qui allonge le
 * mot d'une lettre (R13). Tout ce qui n'est pas une lettre saute, y compris les
 * espaces collés par un copier-coller.
 */
export function normalizeGuess(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/ß/g, 'SS')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^A-Z]/g, '');
}
