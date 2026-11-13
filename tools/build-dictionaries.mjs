/**
 * Fabrique les dictionnaires embarqués, une fois pour toutes.
 *
 * Deux listes par langue, et elles ne servent pas à la même chose :
 *
 * — **les mots acceptés** : tout ce qu'un joueur a le droit de taper. Elle doit
 *   être large, sinon le jeu refuse des mots qui existent, ce qui est la pire
 *   chose qui puisse arriver à un jeu de lettres. Source : les paquets
 *   `an-array-of-*-words`, qui contiennent les conjugaisons et les formes rares.
 *
 * — **les mots à deviner** : ce que la machine tire au sort. Elle doit être
 *   étroite, sinon on tombe sur « ZYGOTE » et la manche est morte. Source :
 *   l'intersection de la liste large et des mots les plus fréquents des
 *   sous-titres OpenSubtitles (hermitdave/FrequencyWords, CC-BY-SA 4.0).
 *
 * La normalisation est la décision qui engage tout le reste, et elle est prise
 * ici : **on dépouille les accents**. « ÉTÉ » et « ETE » sont le même mot, une
 * lettre occupe une case, et le joueur tape au clavier sans se demander si le
 * jeu attend un accent. L'allemand suit la même règle, avec « ß » qui devient
 * « SS » — ce qui change la longueur du mot, donc le classe ailleurs.
 *
 * Le résultat est écrit en modules JavaScript plutôt qu'en fichiers de données :
 * un `import()` dynamique est suivi par le bundler, qui les emporte dans la
 * fonction serveur. Un `readFile` sur un chemin construit ne l'est pas, et le
 * dictionnaire manquerait en production.
 *
 * Tous les mots d'un fichier ont la même longueur : ils sont donc concaténés
 * sans séparateur et redécoupés par tranches à la lecture. C'est un sixième de
 * place en moins par rapport à un tableau JSON, sur des fichiers qui pèsent.
 *
 *     node tools/build-dictionaries.mjs
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const OUT = join(ROOT, 'packages/engine/src/data');
const CACHE = join(HERE, '.cache');

/** Les cinq langues, dans l'ordre où on les propose. */
const LANGS = [
  { id: 'fr', pkg: 'an-array-of-french-words' },
  { id: 'en', pkg: 'an-array-of-english-words' },
  { id: 'es', pkg: 'an-array-of-spanish-words' },
  { id: 'it', pkg: 'an-array-of-italian-words' },
  { id: 'de', pkg: 'an-array-of-german-words' },
];

/** Les longueurs jouables. En deçà de 5 le jeu est trivial, au-delà de 9 il est plat. */
const LENGTHS = [5, 6, 7, 8, 9];

/** Combien de mots à deviner on garde par longueur, les plus fréquents d'abord. */
const PICK_CAP = 1200;

/**
 * La liste noire du tirage, par langue (`tools/blocklist/<langue>.txt`).
 *
 * Les sous-titres de films sont pleins d'injures, et les mots les plus
 * fréquents en contiennent des dizaines : sans ce filtre, la machine finissait
 * par afficher en grand, à la fin d'une manche, une injure raciste ou
 * homophobe. Ces mots restent **acceptés** comme essais — refuser un mot qui
 * existe est la faute la plus grave d'un jeu de lettres (R21) — mais ils ne
 * sont jamais tirés (R10).
 *
 * Format : des mots séparés par des blancs, `#` en début de ligne pour un
 * commentaire, et un astérisque final pour un préfixe (`NAZI*`).
 */
async function loadBlocklist(lang) {
  const text = await readFile(join(HERE, 'blocklist', `${lang}.txt`), 'utf8');
  const exact = new Set();
  const prefixes = [];
  for (const line of text.split('\n')) {
    if (line.trimStart().startsWith('#')) continue;
    for (const token of line.split(/\s+/)) {
      if (token === '') continue;
      const star = token.endsWith('*');
      const word = normalize(star ? token.slice(0, -1).toLowerCase() : token.toLowerCase());
      if (word === null) throw new Error(`liste noire ${lang} : entrée illisible « ${token} »`);
      if (star) prefixes.push(word);
      else exact.add(word);
    }
  }
  return (word) => exact.has(word) || prefixes.some((prefix) => word.startsWith(prefix));
}

/**
 * Dépouille un mot.
 *
 * Rend `null` pour tout ce qui n'est pas un mot simple : noms propres, formes
 * avec apostrophe ou trait d'union, sigles. Un mot à deviner doit tenir dans une
 * grille de cases, et une apostrophe n'a pas de case.
 */
function normalize(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  // Une majuscule initiale dans ces listes signale un nom propre.
  if (trimmed[0] !== trimmed[0].toLowerCase()) return null;
  if (/[^\p{L}]/u.test(trimmed)) return null;

  const folded = trimmed
    .toUpperCase()
    // « ß » majuscule reste « ß » selon les moteurs : on le traite avant tout.
    .replace(/ß/g, 'SS')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');

  return /^[A-Z]+$/.test(folded) ? folded : null;
}

/**
 * Les mots d'un paquet.
 *
 * Ces paquets exposent un JSON, pas un module : on le lit et on l'analyse
 * plutôt que de l'importer, un `import` de JSON exigeant une clause de type que
 * tous les runtimes n'écrivent pas de la même façon.
 */
async function loadPackage(pkg) {
  const path = createRequire(import.meta.url).resolve(pkg);
  const words = JSON.parse(await readFile(path, 'utf8'));
  if (!Array.isArray(words)) throw new Error(`${pkg} ne rend pas un tableau`);
  return words;
}

/**
 * Les mots les plus fréquents de la langue, dans l'ordre.
 *
 * Le fichier est mis en cache : la génération se relance sans réseau, et le
 * résultat ne dépend pas du jour où on l'a lancée.
 */
async function frequencies(lang) {
  const cached = join(CACHE, `${lang}_50k.txt`);
  if (!existsSync(cached)) {
    const url = `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/${lang}/${lang}_50k.txt`;
    process.stdout.write(`  téléchargement des fréquences ${lang}…`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`fréquences ${lang} : ${String(response.status)}`);
    await mkdir(CACHE, { recursive: true });
    await writeFile(cached, await response.text(), 'utf8');
    process.stdout.write(' fait\n');
  }
  const text = await readFile(cached, 'utf8');
  const order = [];
  const seen = new Set();
  for (const line of text.split('\n')) {
    const word = normalize(line.split(' ')[0]);
    if (word === null || seen.has(word)) continue;
    seen.add(word);
    order.push(word);
  }
  return order;
}

function moduleSource(lang, length, kind, words) {
  const what = kind === 'ok' ? 'acceptés' : 'à deviner';
  return [
    `/** Mots ${what} · ${lang} · ${String(length)} lettres · ${String(words.length)} entrées.`,
    ` *`,
    ` * Généré par tools/build-dictionaries.mjs. Ne pas modifier à la main.`,
    ` * Tous les mots font ${String(length)} lettres : ils sont collés, et relus par tranches.`,
    ` */`,
    `export default '${words.join('')}';`,
    ``,
  ].join('\n');
}

/**
 * La table de chargement.
 *
 * Les vingt-cinq couples langue/longueur sont écrits un par un, en clair. Un
 * `import()` dont le chemin se construit à l'exécution n'est suivi par aucun
 * bundler : le dictionnaire serait absent de la fonction déployée, et le jeu
 * refuserait tous les mots en production sans rien dire en développement.
 */
function indexSource(langs, lengths) {
  const lines = [
    `/**`,
    ` * Où trouver chaque dictionnaire.`,
    ` *`,
    ` * Généré par tools/build-dictionaries.mjs. Ne pas modifier à la main.`,
    ` *`,
    ` * Chaque entrée est un import dynamique écrit en clair, pour que le bundler`,
    ` * l'emporte. Rien n'est chargé tant qu'une table n'a pas demandé sa langue :`,
    ` * charger les cinq langues au démarrage coûterait plusieurs mégaoctets pour`,
    ` * une partie qui n'en emploie qu'une.`,
    ` */`,
    ``,
    `export type Loader = () => Promise<{ default: string }>;`,
    ``,
    `export const ACCEPTED: Record<string, Loader> = {`,
  ];
  for (const { id } of langs) {
    for (const length of lengths) {
      lines.push(`  '${id}${String(length)}': () => import('./${id}${String(length)}.js'),`);
    }
  }
  lines.push(`};`, ``, `export const PICKS: Record<string, Loader> = {`);
  for (const { id } of langs) {
    for (const length of lengths) {
      lines.push(`  '${id}${String(length)}': () => import('./${id}${String(length)}p.js'),`);
    }
  }
  lines.push(`};`, ``);
  return lines.join('\n');
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const report = [];

  for (const { id, pkg } of LANGS) {
    process.stdout.write(`${id} :\n`);
    const raw = await loadPackage(pkg);
    const order = await frequencies(id);
    const rank = new Map(order.map((word, index) => [word, index]));
    const blocked = await loadBlocklist(id);

    const accepted = new Map(LENGTHS.map((n) => [n, new Set()]));
    for (const entry of raw) {
      const word = normalize(entry);
      if (word === null) continue;
      accepted.get(word.length)?.add(word);
    }

    for (const length of LENGTHS) {
      const ok = [...accepted.get(length)].sort();
      // Le tirage se fait dans les mots que les gens emploient vraiment, sans
      // jamais sortir de la liste acceptée : un mot tiré doit être tapable.
      const picks = ok
        .filter((word) => rank.has(word) && !blocked(word))
        .sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0))
        .slice(0, PICK_CAP)
        .sort();

      await writeFile(join(OUT, `${id}${String(length)}.ts`), moduleSource(id, length, 'ok', ok), 'utf8');
      await writeFile(join(OUT, `${id}${String(length)}p.ts`), moduleSource(id, length, 'pick', picks), 'utf8');

      report.push({ lang: id, length, ok: ok.length, picks: picks.length });
      process.stdout.write(
        `  ${String(length)} lettres : ${String(ok.length)} acceptés, ${String(picks.length)} à deviner\n`,
      );
    }
  }

  await writeFile(join(OUT, 'index.ts'), indexSource(LANGS, LENGTHS), 'utf8');

  const thin = report.filter((row) => row.picks < 200);
  if (thin.length > 0) {
    process.stdout.write(
      `\nAttention, listes de tirage maigres : ${thin
        .map((row) => `${row.lang}/${String(row.length)} (${String(row.picks)})`)
        .join(', ')}\n`,
    );
  }
}

await main();
