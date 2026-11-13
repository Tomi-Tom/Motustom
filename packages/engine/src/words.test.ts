/**
 * Les dictionnaires, sur les invariants qui ne pardonnent pas.
 *
 * Le générateur est un script lancé à la main, jamais rejoué en intégration :
 * si l'un des vingt-cinq fichiers sort de travers, rien ne le dit avant qu'un
 * joueur ne tombe dessus. Ces tests-là sont donc la seule barrière.
 */

import { describe, expect, it } from 'vitest';

import blockDe from '../../../tools/blocklist/de.txt?raw';
import blockEn from '../../../tools/blocklist/en.txt?raw';
import blockEs from '../../../tools/blocklist/es.txt?raw';
import blockFr from '../../../tools/blocklist/fr.txt?raw';
import blockIt from '../../../tools/blocklist/it.txt?raw';
import { createSeededRng } from './rng.js';
import { LANGS, LENGTHS } from './types.js';
import { acceptedWords, commonWords, drawWord, normalizeGuess, pickableWords } from './words.js';

describe('normalizeGuess', () => {
  it('R12 — dépouille les accents et met en majuscules', () => {
    expect(normalizeGuess('été')).toBe('ETE');
    expect(normalizeGuess('Français')).toBe('FRANCAIS');
    expect(normalizeGuess('MAÑANA')).toBe('MANANA');
    expect(normalizeGuess('perché')).toBe('PERCHE');
  });

  it('R13 — le ß allemand devient SS, et le mot s’allonge', () => {
    expect(normalizeGuess('straße')).toBe('STRASSE');
    expect(normalizeGuess('straße')).toHaveLength(7);
  });

  it('jette tout ce qui n’est pas une lettre', () => {
    expect(normalizeGuess("  s a l u t 3 !")).toBe('SALUT');
    expect(normalizeGuess('')).toBe('');
  });
});

describe('les vingt-cinq dictionnaires', () => {
  for (const lang of LANGS) {
    for (const length of LENGTHS) {
      it(`${lang}/${String(length)} — existe, et tous ses mots ont la bonne longueur`, async () => {
        const accepted = await acceptedWords(lang, length);
        const picks = await pickableWords(lang, length);

        expect(accepted.size).toBeGreaterThan(500);
        expect(picks.length).toBeGreaterThan(200);

        for (const word of picks) {
          expect(word).toHaveLength(length);
          expect(word).toMatch(/^[A-Z]+$/);
        }
      });

      it(`${lang}/${String(length)} — R21 : tout mot tirable est acceptable`, async () => {
        // L'invariant qui compte. Un mot tiré mais absent de la liste acceptée
        // serait impossible à valider : le joueur le trouverait, le taperait, et
        // le jeu lui répondrait qu'il n'existe pas.
        const accepted = await acceptedWords(lang, length);
        const picks = await pickableWords(lang, length);
        const orphans = picks.filter((word) => !accepted.has(word));
        expect(orphans).toEqual([]);
      });
    }
  }
});

/**
 * La liste noire, relue ici depuis sa source et non depuis les fichiers
 * générés : si quelqu'un l'enrichit sans relancer le générateur, ce test le
 * dit avant qu'un joueur ne voie le mot s'afficher en grand.
 */
const BLOCKLISTS = { fr: blockFr, en: blockEn, es: blockEs, it: blockIt, de: blockDe };

function blocklist(text: string): (word: string) => boolean {
  const exact = new Set<string>();
  const prefixes: string[] = [];
  for (const line of text.split('\n')) {
    if (line.trimStart().startsWith('#')) continue;
    for (const token of line.split(/\s+/)) {
      if (token === '') continue;
      if (token.endsWith('*')) prefixes.push(normalizeGuess(token.slice(0, -1)));
      else exact.add(normalizeGuess(token));
    }
  }
  return (word) => exact.has(word) || prefixes.some((prefix) => word.startsWith(prefix));
}

describe('R10 — la liste noire du tirage', () => {
  it('chaque langue a sa liste, et elle n’est pas maigre', () => {
    for (const lang of LANGS) {
      const text = BLOCKLISTS[lang];
      const entries = text.split('\n').filter((line) => !line.startsWith('#')).join(' ').split(/\s+/).filter(Boolean);
      expect(entries.length).toBeGreaterThan(150);
    }
  });

  it('reconnaît les mots et les préfixes', () => {
    const fr = blocklist(BLOCKLISTS.fr);
    expect(fr('SALOPE')).toBe(true);
    expect(fr('NAZIS')).toBe(true);
    expect(fr('MAISON')).toBe(false);
    const it_ = blocklist(BLOCKLISTS.it);
    // Le préfixe ne doit pas emporter la nation avec les nazis.
    expect(it_('NAZIONE')).toBe(false);
    expect(it_('NAZISTI')).toBe(true);
  });

  for (const lang of LANGS) {
    it(`${lang} — aucun mot de la liste noire n’est tirable, à aucune longueur`, async () => {
      const blocked = blocklist(BLOCKLISTS[lang]);
      const found: string[] = [];
      for (const length of LENGTHS) {
        for (const word of await pickableWords(lang, length)) if (blocked(word)) found.push(word);
      }
      expect(found).toEqual([]);
    });
  }
});

/**
 * Des mots de tous les jours, écrits à la main : couleurs, animaux, maison,
 * nourriture, verbes de base. Refuser l'un d'eux est la faute la plus grave
 * d'un jeu de lettres (R21). Avant le 13 nov., l'allemand en refusait 43 sur
 * 92 (BLUME, KATZE, GARTEN, APFEL, KIRCHE…).
 */
const EVERYDAY: Record<(typeof LANGS)[number], string> = {
  "fr": "maison jardin fenêtre cuisine chambre table chaise porte escalier voiture cheval oiseau poisson lapin souris chien pomme poire orange cerise fraise carotte tomate salade fromage beurre sucre farine blanc rouge jaune violet soleil nuage pluie neige orage hiver automne printemps montagne rivière forêt plage arbre fleur herbe pierre sable manger boire dormir courir marcher parler chanter danser écrire petit grand heureux triste rapide musique livre cahier crayon école mouton cochon vache canard tigre zèbre girafe frère sœur cœur oncle tante grand-mère bateau avion vélo train route ville village église château épée bouteille verre assiette couteau fourchette cuillère gâteau bonbon chocolat lettre papier chapeau manteau chemise pantalon chaussure",
  "en": "house garden window kitchen table chair ladder horse rabbit mouse apple orange cherry banana carrot tomato salad cheese butter sugar flour bread white black green brown purple yellow cloud winter summer autumn spring mountain river forest beach flower grass stone planet water money sleep drink write speak smile dance happy quiet small large music pencil school teacher doctor sheep tiger zebra giraffe chicken bottle blanket pillow candle brother sister mother father uncle cousin heart train plane bridge castle church sword glass plate knife spoon cake candy chocolate letter paper jacket shirt trousers shoe village street",
  "es": "jardín ventana cocina silla puerta escalera caballo pájaro pescado conejo ratón manzana naranja cereza fresa zanahoria tomate ensalada queso azúcar harina blanco amarillo verde morado lluvia nieve invierno verano otoño primavera montaña bosque playa árbol hierba piedra arena comer beber dormir correr caminar hablar cantar bailar escribir pequeño grande feliz triste rápido música libro cuaderno lápiz escuela oveja cerdo tigre cebra jirafa perro camisa zapato hermano hermana madre padre corazón barco avión tren puente castillo iglesia espada vaso plato cuchillo cuchara pastel dulce carta papel sombrero abrigo pueblo ciudad calle",
  "it": "giardino finestra cucina tavolo sedia porta scala cavallo uccello pesce coniglio arancia ciliegia fragola carota pomodoro insalata formaggio burro zucchero farina bianco rosso giallo verde viola nuvola pioggia inverno estate autunno primavera montagna fiume foresta spiaggia albero fiore pietra sabbia mangiare dormire correre camminare parlare cantare ballare scrivere leggere piccolo grande felice triste veloce musica libro quaderno matita scuola pecora maiale tigre zebra giraffa gatto camicia scarpa fratello sorella madre padre cuore barca aereo treno ponte castello chiesa spada bicchiere piatto coltello cucchiaio torta lettera carta cappello cappotto paese città strada",
  "de": "Blume Katze Garten Apfel Kirche Brief Messer Gabel Tasche Mantel Bahnhof Strand Schnee Herbst Stuhl Schwester Fenster Küche Tisch Treppe Pferd Vogel Fisch Birne Orange Kirsche Karotte Tomate Salat Käse Butter Zucker weiß schwarz grün braun Sonne Wolke Regen Winter Sommer Frühling Fluss Stein essen trinken schlafen laufen gehen sprechen singen tanzen schreiben lesen klein groß traurig schnell Musik Schule Schaf Schwein Tiger Zebra Giraffe Schuh Bruder Mutter Vater Zimmer Wohnung Herz Schiff Flugzeug Brücke Schloss Schwert Glas Teller Löffel Kuchen Papier Hemd Hose Dorf Stadt Straße Kerze Kissen Decke Flasche Lehrer Onkel Tante Wald Berg Baum Insel Hafen Kartoffel Brot Milch Ei"
};

describe('R21 — les mots de tous les jours sont acceptés', () => {
  for (const lang of LANGS) {
    it(`${lang} — aucun refus`, async () => {
      const words = EVERYDAY[lang]
        .split(/\s+/)
        .map(normalizeGuess)
        .filter((word) => word.length >= 5 && word.length <= 9);
      expect(words.length).toBeGreaterThan(80);
      const refused: string[] = [];
      for (const word of words) if (!(await acceptedWords(lang, word.length)).has(word)) refused.push(word);
      expect(refused).toEqual([]);
    });
  }
});

describe('R10 — les mots à deviner sont des entrées de dictionnaire', () => {
  it('ni conjugaison, ni prénom, ni ville, ni anglais égaré', async () => {
    const bad = [
      'AIMERIONS', 'VOUDRIONS', 'ADORERAIT', 'ALLIONS', 'AIMERAIT', 'ACTEURS',
      'ADRIAN', 'AMELIA', 'BERLIN', 'MARIA', 'PARIS', 'THOMAS', 'CARLOS', 'AFRIKA', 'LONDON',
      'HELLO', 'ABOUT', 'BUSINESS',
      'BOUGHT', 'DEATHS', 'BEGGED', 'ANDABA', 'DARLES', 'ANDANDO', 'BEGANN', 'STADTE',
    ];
    const found: string[] = [];
    for (const lang of LANGS) {
      for (const word of bad) {
        if (word.length < 5 || word.length > 9) continue;
        if ((await pickableWords(lang, word.length)).includes(word)) found.push(`${lang}:${word}`);
      }
    }
    expect(found).toEqual([]);
  });

  it('français : moins de 1 % de terminaisons verbales conjuguées', async () => {
    const verbal = /(IONS|IEZ|AIENT|ERAIT|ERAIS|ERONT|ERIONS|ERIEZ|ASSENT|ASSIEZ|IRENT|ERENT)$/;
    let total = 0;
    let conjugated = 0;
    for (const length of LENGTHS) {
      for (const word of await pickableWords('fr', length)) {
        total += 1;
        if (verbal.test(word)) conjugated += 1;
      }
    }
    expect(conjugated / total).toBeLessThan(0.01);
  });
});

describe('le vocabulaire du robot', () => {
  for (const lang of LANGS) {
    it(`${lang} — des mots acceptés, sans liste noire`, async () => {
      const blocked = blocklist(BLOCKLISTS[lang]);
      for (const length of LENGTHS) {
        const accepted = await acceptedWords(lang, length);
        const common = await commonWords(lang, length);
        expect(common.length).toBeGreaterThan(1000);
        expect(common.filter((word) => !accepted.has(word) || blocked(word))).toEqual([]);
      }
    });
  }
});

describe('drawWord', () => {
  it('R132 — la même graine tire le même mot', async () => {
    const a = await drawWord('fr', 6, createSeededRng(1234));
    const b = await drawWord('fr', 6, createSeededRng(1234));
    expect(a).toBe(b);
  });

  it('tire des mots variés, et tous acceptables', async () => {
    const rng = createSeededRng(7);
    const accepted = await acceptedWords('fr', 6);
    const drawn = new Set<string>();
    for (let i = 0; i < 60; i += 1) {
      const word = await drawWord('fr', 6, rng);
      expect(accepted.has(word)).toBe(true);
      drawn.add(word);
    }
    // Soixante tirages dans mille deux cents mots : tomber deux fois sur le même
    // est possible, en obtenir moins de quarante distincts ne l'est pas.
    expect(drawn.size).toBeGreaterThan(40);
  });
});
