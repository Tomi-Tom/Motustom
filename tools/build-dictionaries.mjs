/**
 * Fabrique les dictionnaires embarqués, une fois pour toutes.
 *
 * Trois listes par langue et par longueur, et elles ne servent pas à la même
 * chose :
 *
 * — **les mots acceptés** (`fr6.ts`) : tout ce qu'un joueur a le droit de
 *   taper. Elle doit être large, sinon le jeu refuse des mots qui existent, ce
 *   qui est la pire chose qui puisse arriver à un jeu de lettres (R21).
 *   Sources, réunies : les paquets `an-array-of-*-words` (MIT), les formes
 *   d'un dictionnaire Hunspell déroulées par `hunspell.mjs`, et pour le
 *   français toutes les formes de Lexique 3.
 *
 * — **les mots à deviner** (`fr6p.ts`) : ce que la machine tire au sort. Des
 *   **entrées de dictionnaire** courantes, comme au Motus : ni forme
 *   conjuguée, ni pluriel, ni prénom, ni ville, ni mot-outil, ni injure.
 *   Rangées par fréquence, les plus courantes d'abord.
 *
 * — **les mots courants** (`fr6c.ts`) : les formes acceptées que les gens
 *   emploient vraiment, de la plus fréquente à la moins fréquente. C'est le
 *   vocabulaire du robot : il ne cherche plus dans la liste de tirage, qui
 *   contient forcément le mot (audit P1-6).
 *
 * Sources et licences :
 *
 * | Source | Sert à | Licence |
 * |---|---|---|
 * | `an-array-of-*-words` | acceptés | MIT |
 * | FrequencyWords 2018 (hermitdave, sous-titres OpenSubtitles) | fréquences | CC-BY-SA 4.0 |
 * | Lexique 3.83 (lexique.org) | lemmes, catégories, fréquences du français | CC-BY-SA 4.0 |
 * | `dictionary-en` 4.0.0 (SCOWL, Hunspell en_US) | lemmes, formes | MIT et BSD |
 * | `dictionary-es` 4.0.0 (RLA-ES) | lemmes, formes | GPL-3.0, LGPL-3.0 ou MPL-1.1 |
 * | `dictionary-it` 2.0.0 (Italian Writing Aids) | lemmes, formes | GPL-3.0 |
 * | `dictionary-de` 3.0.0 (igerman98) | lemmes, formes | GPL-2.0 ou GPL-3.0 |
 * | `dictionary-fr` 3.0.0 (Grammalecte) | formes | MPL-2.0 |
 * | `stopwords-iso` 1.1.0 | mots-outils à ne pas tirer | MIT |
 * | LDNOOBW, relue et complétée (`tools/blocklist/`) | liste noire du tirage | CC-BY 4.0 |
 *
 * Les dictionnaires ne quittent jamais le serveur (R121) : ils ne sont pas
 * distribués aux joueurs.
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
 * sans séparateur et redécoupés par tranches à la lecture.
 *
 *     node tools/build-dictionaries.mjs
 *
 * Les sources sont téléchargées une fois dans `tools/.sources/` (ignoré par
 * git), à des versions figées : le résultat ne dépend pas du jour où on le
 * relance. Les fréquences restent dans `tools/.cache/`, versionnées.
 */

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { expand, firstLevel, parseAff, parseDic } from './hunspell.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const OUT = join(ROOT, 'packages/engine/src/data');
const CACHE = join(HERE, '.cache');
const SOURCES = join(HERE, '.sources');

/** Les cinq langues, dans l'ordre où on les propose. */
const LANGS = [
  { id: 'fr', pkg: 'an-array-of-french-words', hunspell: ['dictionary-fr', '3.0.0'] },
  { id: 'en', pkg: 'an-array-of-english-words', hunspell: ['dictionary-en', '4.0.0'] },
  { id: 'es', pkg: 'an-array-of-spanish-words', hunspell: ['dictionary-es', '4.0.0'] },
  // L'italien ne se déroule pas : ses verbes portent les pronoms enclitiques,
  // près de 9 000 formes chacun. Ses racines suffisent, la liste du paquet
  // contenant déjà les formes courantes (0 refus sur l'échantillon).
  { id: 'it', pkg: 'an-array-of-italian-words', hunspell: ['dictionary-it', '2.0.0'], stemsOnly: true },
  { id: 'de', pkg: 'an-array-of-german-words', hunspell: ['dictionary-de', '3.0.0'] },
];

/** Les longueurs jouables. En deçà de 5 le jeu est trivial, au-delà de 9 il est plat. */
const LENGTHS = [5, 6, 7, 8, 9];

/** Combien de mots à deviner on garde par longueur, les plus fréquents d'abord. */
const PICK_CAP = 1200;

/** Combien de mots courants le robot connaît, au plus, par longueur. */
const COMMON_CAP = 6000;

/**
 * Relus à la main : pas offensants, mais pas des mots de Motus dans cette
 * langue — prénoms, villes ou anglais restés dans les listes.
 */
const NOT_MOTUS = {
  fr: 'BUSINESS BLUES BOXER BREAK CADDY FLASH FLIRT GROOM JENNY POKER ROUND SHOOT SHORT STONE TWEED PLAZA PONGO JESUS JUDAS LOUIS OSCAR PASCAL DEVON PEKIN CAMPO DOLCE PRIMO',
  en: 'BARBIE BARNEY BETCHA BIGGIE BLIMEY GOOGLE',
  es: '',
  it: '',
  de: 'BUSINESS',
};

const LEXIQUE_URL = 'http://www.lexique.org/databases/Lexique383/Lexique383.tsv';
const MORPHIT_URL = 'https://docs.sslmit.unibo.it/lib/exe/fetch.php?media=resources:morph-it.tgz';

// ── sources ──────────────────────────────────────────────────────────────

/** Un fichier distant, téléchargé une fois. */
async function source(name, url) {
  const path = join(SOURCES, name);
  if (!existsSync(path)) {
    process.stdout.write(`  téléchargement de ${name}…`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${name} : ${String(response.status)}`);
    await mkdir(SOURCES, { recursive: true });
    await writeFile(path, Buffer.from(await response.arrayBuffer()));
    process.stdout.write(' fait\n');
  }
  return path;
}

/** Un paquet npm à version figée, déballé dans `.sources/`. */
async function npmPackage(name, version) {
  const dir = join(SOURCES, `${name}-${version}`);
  if (!existsSync(join(dir, 'package'))) {
    const tgz = await source(`${name}-${version}.tgz`, `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`);
    await mkdir(dir, { recursive: true });
    execFileSync('tar', ['-xzf', tgz, '-C', dir]);
  }
  return join(dir, 'package');
}

/**
 * Dépouille un mot d'une liste `an-array-of-*-words`.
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
  return fold(trimmed);
}

/** Le pliage seul, sans juger la majuscule : les noms allemands en portent une. */
function fold(raw) {
  if (typeof raw !== 'string' || /[^\p{L}]/u.test(raw)) return null;
  const folded = raw
    .toUpperCase()
    // « ß » majuscule reste « ß » selon les moteurs : on le traite avant tout.
    .replace(/ß/g, 'SS')
    .replace(/Œ/g, 'OE')
    .replace(/Æ/g, 'AE')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
  return /^[A-Z]+$/.test(folded) ? folded : null;
}

/**
 * Les mots d'un paquet `an-array-of-*-words`.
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

/** Les mots-outils (stopwords-iso, MIT) : « WHICH », « DONC », « AUCH » ne se devinent pas. */
async function stopwords(lang) {
  const dir = await npmPackage('stopwords-iso', '1.1.0');
  const all = JSON.parse(await readFile(join(dir, 'stopwords-iso.json'), 'utf8'));
  return new Set((all[lang] ?? []).map(fold).filter(Boolean));
}

/** Le dictionnaire Hunspell d'une langue : ses entrées et ses règles. */
async function hunspell([name, version]) {
  const dir = await npmPackage(name, version);
  const aff = parseAff(await readFile(join(dir, 'index.aff'), 'utf8'));
  const entries = parseDic(await readFile(join(dir, 'index.dic'), 'utf8'), aff);
  return { aff, entries };
}

/**
 * Lexique 3.83 : une ligne par forme, avec son lemme, sa catégorie et ses
 * fréquences (films et livres, par million de mots).
 */
async function lexique() {
  const path = await source('Lexique383.tsv', LEXIQUE_URL);
  const lines = (await readFile(path, 'utf8')).split('\n');
  const head = lines[0].split('\t');
  const col = (name) => head.indexOf(name);
  const [ORTHO, LEMME, CGRAM, GENRE, NOMBRE, FFILMS, FLIVRES, INFOVER, ISLEM] = [
    'ortho', 'lemme', 'cgram', 'genre', 'nombre', 'freqlemfilms2', 'freqlemlivres', 'infover', 'islem',
  ].map(col);
  const rows = [];
  for (const line of lines.slice(1)) {
    const cells = line.split('\t');
    if (cells.length < head.length) continue;
    rows.push({
      ortho: cells[ORTHO],
      lemme: cells[LEMME],
      cgram: cells[CGRAM],
      genre: cells[GENRE],
      nombre: cells[NOMBRE],
      films: Number(cells[FFILMS]) || 0,
      livres: Number(cells[FLIVRES]) || 0,
      infover: cells[INFOVER] ?? '',
      islem: cells[ISLEM] === '1',
    });
  }
  return rows;
}

/**
 * Morph-it! 0.48 (CC-BY-SA 2.0 ou LGPL) : le lexique morphologique de
 * l'italien, une ligne par forme avec son lemme et sa catégorie. On en garde
 * les lemmes : noms au singulier, adjectifs au masculin singulier, verbes à
 * l'infinitif, adverbes. Le dictionnaire Hunspell italien liste à part des
 * gérondifs et des imparfaits (ANDANDO, ANDAVA) qu'on ne sait pas écarter
 * autrement.
 */
async function italianLemmas() {
  const dir = join(SOURCES, 'morph-it');
  const file = join(dir, 'current_version', 'morph-it_048.txt');
  if (!existsSync(file)) {
    const tgz = await source('morph-it.tgz', MORPHIT_URL);
    await mkdir(dir, { recursive: true });
    execFileSync('tar', ['-xzf', tgz, '-C', dir]);
  }
  const text = new TextDecoder('latin1').decode(await readFile(file));
  const out = new Set();
  for (const line of text.split('\n')) {
    const [form, lemma, tag = ''] = line.split('\t');
    if (form !== lemma) continue;
    if (!/^(NOUN-[MF]:s|ADJ:pos\+m\+s|VER:infi|ADV)$/u.test(tag.trim())) continue;
    const word = fold(form);
    if (word !== null) out.add(word);
  }
  return out;
}

/**
 * Les lemmes d'un corpus annoté Universal Dependencies 2.14 : noms,
 * adjectifs, verbes et adverbes, plus souvent annotés ainsi que comme nom
 * propre. Un dictionnaire Hunspell mêle à ses entrées des formes fléchies
 * (ANDABA, DARLES ; BOUGHT, DEATHS ; BEGANN, STÄDTE) et des noms propres
 * (BRASIL, LONDON) ; le corpus, lui, dit quel mot est un lemme.
 *
 * - espagnol : UD Spanish-AnCora (CC-BY 4.0) ;
 * - anglais : UD English-EWT (CC-BY-SA 4.0) ;
 * - allemand : UD German-GSD et German-HDT, dev et test (CC-BY-SA 4.0).
 */
const UD = {
  es: [['UD_Spanish-AnCora', 'es_ancora-ud', ['train', 'dev', 'test']]],
  en: [['UD_English-EWT', 'en_ewt-ud', ['train', 'dev', 'test']]],
  de: [
    ['UD_German-GSD', 'de_gsd-ud', ['train', 'dev', 'test']],
    ['UD_German-HDT', 'de_hdt-ud', ['dev', 'test']],
  ],
};

async function udLemmas(lang) {
  const counts = new Map();
  for (const [repo, prefix, parts] of UD[lang] ?? []) {
    for (const part of parts) {
      const file = `${prefix}-${part}.conllu`;
      const path = await source(file, `https://raw.githubusercontent.com/UniversalDependencies/${repo}/r2.14/${file}`);
      for (const line of (await readFile(path, 'utf8')).split('\n')) {
        const cells = line.split('\t');
        if (cells.length !== 10) continue;
        const word = fold(cells[2]);
        if (word === null) continue;
        const entry = counts.get(word) ?? { content: 0, proper: 0 };
        if (['NOUN', 'ADJ', 'VERB', 'ADV'].includes(cells[3])) entry.content += 1;
        else if (cells[3] === 'PROPN') entry.proper += 1;
        counts.set(word, entry);
      }
    }
  }
  return new Set([...counts].filter(([, { content, proper }]) => content > proper).map(([word]) => word));
}

// ── liste noire ──────────────────────────────────────────────────────────

/**
 * La liste noire du tirage, par langue (`tools/blocklist/<langue>.txt`).
 *
 * Les sous-titres de films sont pleins d'injures, et les mots les plus
 * fréquents en contiennent des dizaines : sans ce filtre, la machine finissait
 * par afficher en grand, à la fin d'une manche, une injure raciste ou
 * homophobe. Ces mots restent **acceptés** comme essais — refuser un mot qui
 * existe est la faute la plus grave d'un jeu de lettres (R21) — mais ils ne
 * sont jamais tirés (R10), et le robot ne les joue pas.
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
      const word = fold(star ? token.slice(0, -1) : token);
      if (word === null) throw new Error(`liste noire ${lang} : entrée illisible « ${token} »`);
      if (star) prefixes.push(word);
      else exact.add(word);
    }
  }
  return (word) => exact.has(word) || prefixes.some((prefix) => word.startsWith(prefix));
}

// ── les lemmes ───────────────────────────────────────────────────────────

/**
 * Les entrées de dictionnaire du français, avec leur fréquence.
 *
 * Lexique dit, pour chaque forme, si elle est le lemme : on ne garde que les
 * noms au singulier, les adjectifs au masculin singulier, les verbes à
 * l'infinitif et les adverbes. « AIMERIONS », « ALLIONS », « ACTEURS » ne
 * passent plus.
 */
function frenchLemmas(rows) {
  // Les participes passés employés comme adjectifs (ARRIVÉ, APPELÉ, ACQUIS)
  // sont des lemmes pour Lexique, pas pour un joueur de Motus.
  const participles = new Set(rows.filter((row) => row.cgram === 'VER' && row.infover.includes('par:pas')).map((row) => row.ortho));
  const out = new Map();
  for (const row of rows) {
    if (row.cgram === 'ADJ' && participles.has(row.ortho)) continue;
    if (!row.islem || row.ortho !== row.lemme) continue;
    if (!['NOM', 'ADJ', 'VER', 'ADV'].includes(row.cgram)) continue;
    if (row.cgram === 'VER' && !row.infover.includes('inf')) continue;
    if (row.cgram === 'NOM' && row.nombre === 'p') continue;
    if (row.cgram === 'ADJ' && (row.nombre === 'p' || row.genre === 'f')) continue;
    const word = fold(row.ortho);
    if (word === null) continue;
    const score = row.films + row.livres;
    const previous = out.get(word);
    if (previous === undefined || previous.score < score) {
      out.set(word, { score, livres: row.livres, films: row.films });
    }
  }
  return out;
}

/**
 * Les prénoms et les lieux, pour l'allemand.
 *
 * En allemand, tous les noms prennent une majuscule : « Blume » et « Berlin »
 * se ressemblent dans le dictionnaire. On écarte donc une entrée capitalisée
 * quand un dictionnaire voisin ne la connaît **que** capitalisée — c'est un
 * nom propre là-bas aussi (Berlin, Thomas, Maria, Paris).
 */
function properNames(entriesByLang) {
  const capital = new Set();
  const lower = new Set();
  for (const entries of entriesByLang) {
    for (const { word } of entries) {
      const folded = fold(word);
      if (folded === null) continue;
      if (word[0] !== word[0].toLowerCase()) capital.add(folded);
      else lower.add(folded);
    }
  }
  return new Set([...capital].filter((word) => !lower.has(word)));
}

// ── écriture ─────────────────────────────────────────────────────────────

function moduleSource(lang, length, kind, words) {
  const what = { ok: 'acceptés', pick: 'à deviner', common: 'courants (vocabulaire du robot, du plus au moins fréquent)' }[kind];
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
 * Les couples langue/longueur sont écrits un par un, en clair. Un `import()`
 * dont le chemin se construit à l'exécution n'est suivi par aucun bundler :
 * le dictionnaire serait absent de la fonction déployée, et le jeu refuserait
 * tous les mots en production sans rien dire en développement.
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
  ];
  for (const [name, suffix] of [['ACCEPTED', ''], ['PICKS', 'p'], ['COMMON', 'c']]) {
    lines.push(`export const ${name}: Record<string, Loader> = {`);
    for (const { id } of langs) {
      for (const length of lengths) {
        lines.push(`  '${id}${String(length)}': () => import('./${id}${String(length)}${suffix}.js'),`);
      }
    }
    lines.push(`};`, ``);
  }
  return lines.join('\n');
}

// ── assemblage ───────────────────────────────────────────────────────────

async function main() {
  await mkdir(OUT, { recursive: true });
  const report = [];

  const dictionaries = new Map();
  for (const lang of LANGS) dictionaries.set(lang.id, await hunspell(lang.hunspell));
  const names = properNames(['fr', 'en', 'es', 'it'].map((id) => dictionaries.get(id).entries));
  const english = new Set(
    dictionaries.get('en').entries.filter(({ word }) => word[0] === word[0].toLowerCase()).map(({ word }) => fold(word)),
  );
  const lexiqueRows = await lexique();

  for (const { id, pkg, stemsOnly } of LANGS) {
    process.stdout.write(`${id} :\n`);
    const order = await frequencies(id);
    const rank = new Map(order.map((word, index) => [word, index]));
    const blocked = await loadBlocklist(id);
    const stop = await stopwords(id);
    for (const word of NOT_MOTUS[id].split(' ')) if (word) stop.add(word);
    const { aff, entries } = dictionaries.get(id);

    // 1. Les mots acceptés : la réunion de tout ce qui est attesté.
    const accepted = new Map(LENGTHS.map((n) => [n, new Set()]));
    const accept = (word) => {
      if (word !== null) accepted.get(word.length)?.add(word);
    };
    for (const entry of await loadPackage(pkg)) {
      accept(normalize(entry));
      // « grand-mère » se tape GRANDMERE : le jeu retire le trait d'union.
      if (typeof entry === 'string' && /^\p{Ll}+(-\p{L}+)+$/u.test(entry)) accept(fold(entry.replace(/-/g, '')));
    }
    for (const entry of entries) {
      // Hors de l'allemand, une majuscule signale un nom propre.
      if (id !== 'de' && entry.word[0] !== entry.word[0].toLowerCase()) continue;
      if (stemsOnly) accept(fold(entry.word));
      else for (const form of expand(entry, aff)) accept(fold(form));
    }
    if (id === 'fr') {
      for (const row of lexiqueRows) {
        accept(fold(row.ortho));
        if (/^\p{Ll}+(-\p{L}+)+$/u.test(row.ortho)) accept(fold(row.ortho.replace(/-/g, '')));
      }
    }
    if (id === 'de') {
      // Les composés (« Bahnhof », « Hausaufgabe ») ne se déroulent pas : on
      // accepte ceux que les gens emploient, s'ils se coupent en deux mots
      // connus de trois lettres au moins.
      const known = new Set(LENGTHS.flatMap((n) => [...accepted.get(n)]));
      const short = new Set();
      for (const entry of entries) for (const form of expand(entry, aff)) {
        const word = fold(form);
        if (word !== null && word.length >= 3 && word.length <= 6) short.add(word);
      }
      for (const word of order) {
        if (word.length < 5 || word.length > 9 || known.has(word)) continue;
        for (let cut = 3; cut <= word.length - 3; cut += 1) {
          const head = word.slice(0, cut);
          const tail = word.slice(cut);
          if ((short.has(head) || known.has(head)) && (short.has(tail) || known.has(tail))) {
            accept(word);
            break;
          }
        }
      }
    }

    // 2. Les lemmes candidats, avec leur rang de fréquence.
    const lemmas = new Map();
    if (id === 'fr') {
      for (const [word, info] of frenchLemmas(lexiqueRows)) {
        // L'anglais des sous-titres (« BUSINESS », « HELLO ») : connu en
        // anglais, et à peine lu dans les livres français.
        if (english.has(word) && info.livres < 2) continue;
        if (names.has(word)) continue;
        lemmas.set(word, -info.score);
      }
    } else {
      // Une « racine » qui est la forme fléchie d'une autre n'est pas un lemme :
      // le dictionnaire liste parfois BANCOS, ANDANDO ou AKTEN à part.
      // L'italien ne se déroule qu'au premier niveau (trop de formes), mais
      // Morph-it! dit quels mots sont des lemmes.
      const inflected = new Set();
      for (const entry of entries) {
        for (const form of stemsOnly ? firstLevel(entry, aff) : expand(entry, aff)) {
          const word = fold(form);
          if (word !== null && word !== fold(entry.word)) inflected.add(word);
        }
      }
      const italian = id === 'it' ? await italianLemmas() : null;
      const corpus = UD[id] === undefined ? null : await udLemmas(id);
      for (const entry of entries) {
        const capital = entry.word[0] !== entry.word[0].toLowerCase();
        if (capital && id !== 'de') continue;
        const word = fold(entry.word);
        if (word === null || !rank.has(word) || inflected.has(word)) continue;
        if (italian !== null && !italian.has(word)) continue;
        // Un mot italien finit par une voyelle : BASKET, KILLER, SERVER sont de
        // l'anglais que Morph-it! range parmi les noms.
        if (id === 'it' && !/[AEIOU]$/u.test(word)) continue;
        if (corpus !== null && !corpus.has(word)) continue;
        // Un prénom ou un lieu, connu seulement avec sa majuscule chez les voisins.
        if (names.has(word) && (id !== 'de' || capital)) continue;
        lemmas.set(word, rank.get(word));
      }
    }

    for (const length of LENGTHS) {
      const ok = [...accepted.get(length)].sort();
      const okSet = accepted.get(length);
      const picks = [...lemmas]
        .filter(([word]) => word.length === length && okSet.has(word) && !blocked(word) && !stop.has(word) && rank.has(word))
        .sort((a, b) => a[1] - b[1])
        .slice(0, PICK_CAP)
        .map(([word]) => word)
        .sort();
      const common = order
        .filter((word) => word.length === length && okSet.has(word) && !blocked(word))
        .slice(0, COMMON_CAP);

      await writeFile(join(OUT, `${id}${String(length)}.ts`), moduleSource(id, length, 'ok', ok), 'utf8');
      await writeFile(join(OUT, `${id}${String(length)}p.ts`), moduleSource(id, length, 'pick', picks), 'utf8');
      await writeFile(join(OUT, `${id}${String(length)}c.ts`), moduleSource(id, length, 'common', common), 'utf8');

      report.push({ lang: id, length, ok: ok.length, picks: picks.length });
      process.stdout.write(
        `  ${String(length)} lettres : ${String(ok.length)} acceptés, ${String(picks.length)} à deviner, ${String(common.length)} courants\n`,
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
