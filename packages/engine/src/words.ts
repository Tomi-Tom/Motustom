/**
 * L'accès aux dictionnaires.
 *
 * Deux listes par couple langue/longueur, et elles ne servent pas à la même
 * chose : l'une dit ce qu'un joueur a le droit de taper, l'autre ce que la
 * machine a le droit de tirer. Voir `tools/build-dictionaries.mjs`.
 *
 * Rien n'est chargé au démarrage. Une table qui joue en français à six lettres
 * ne doit pas payer les quatre autres langues, et le serveur en tient beaucoup
 * en mémoire à la fois. Chaque liste est chargée une fois puis conservée : le
 * second chargement est immédiat, et deux tables qui jouent la même langue
 * partagent le même ensemble.
 */

import { ACCEPTED, COMMON, PICKS } from './data/index.js';
import { LENGTHS, type Lang, type Rng, type WordLength } from './types.js';

// La normalisation vit à part : elle est le seul morceau de ce fichier dont le
// client ait besoin, et il ne doit pas payer les dictionnaires pour l'obtenir.
export { normalizeGuess } from './normalize.js';

/** Découpe une chaîne de mots collés de longueur fixe. */
function slice(blob: string, length: number): string[] {
  const out: string[] = [];
  for (let i = 0; i + length <= blob.length; i += length) {
    out.push(blob.slice(i, i + length));
  }
  return out;
}

const acceptedCache = new Map<string, Set<string>>();
const pickCache = new Map<string, string[]>();
const commonCache = new Map<string, string[]>();

function key(lang: Lang, length: number): string {
  return `${lang}${String(length)}`;
}

/** L'ensemble des mots qu'un joueur peut proposer (R21). */
export async function acceptedWords(lang: Lang, length: number): Promise<Set<string>> {
  const id = key(lang, length);
  const cached = acceptedCache.get(id);
  if (cached !== undefined) return cached;

  const loader = ACCEPTED[id];
  if (loader === undefined) throw new Error(`Aucun dictionnaire pour ${id}`);
  const set = new Set(slice((await loader()).default, length));
  acceptedCache.set(id, set);
  return set;
}

/** La liste des mots que la machine peut tirer (R10). */
export async function pickableWords(lang: Lang, length: number): Promise<string[]> {
  const id = key(lang, length);
  const cached = pickCache.get(id);
  if (cached !== undefined) return cached;

  const loader = PICKS[id];
  if (loader === undefined) throw new Error(`Aucune liste de tirage pour ${id}`);
  const words = slice((await loader()).default, length);
  pickCache.set(id, words);
  return words;
}

/**
 * Les mots courants, du plus au moins fréquent : le vocabulaire du robot.
 *
 * Des formes que les gens emploient vraiment, conjuguées ou non, toutes
 * acceptées. Le robot n'y cherche plus le mot dans la liste de tirage, qui
 * le contient forcément (audit P1-6) : son niveau tient à la part de ce
 * vocabulaire qu'il connaît.
 */
export async function commonWords(lang: Lang, length: number): Promise<string[]> {
  const id = key(lang, length);
  const cached = commonCache.get(id);
  if (cached !== undefined) return cached;

  const loader = COMMON[id];
  if (loader === undefined) throw new Error(`Aucun vocabulaire courant pour ${id}`);
  const words = slice((await loader()).default, length);
  commonCache.set(id, words);
  return words;
}

/**
 * Prépare tout ce dont une table a besoin, avant que la partie ne commence.
 *
 * Le chargement d'une liste prend quelques dizaines de millisecondes la
 * première fois. Le faire au lancement de la partie plutôt qu'à la première
 * proposition évite qu'un joueur attende sa réponse pendant que le serveur lit
 * un fichier.
 */
export async function warmUp(lang: Lang, length: WordLength | null): Promise<void> {
  const lengths = length === null ? LENGTHS : [length];
  await Promise.all(
    lengths.flatMap((size) => [acceptedWords(lang, size), pickableWords(lang, size), commonWords(lang, size)]),
  );
}

/** Tire un mot au hasard dans la liste des mots à deviner (R10, R132). */
export async function drawWord(lang: Lang, length: number, rng: Rng): Promise<string> {
  const words = await pickableWords(lang, length);
  if (words.length === 0) throw new Error(`Liste de tirage vide pour ${key(lang, length)}`);
  return words[rng.nextInt(words.length)] ?? words[0] ?? '';
}
