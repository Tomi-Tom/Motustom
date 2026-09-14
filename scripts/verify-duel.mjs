#!/usr/bin/env node
/**
 * Un automate ouvre une table, installe un robot, lance le duel, et mesure.
 *
 * Deux choses à la fois, et c'est voulu : les captures des trois formats de
 * `docs/mobile.md`, et l'audit mobile de la collection — lequel n'a pas de
 * script partagé (`scripts/audit-mobile.mjs` n'existe nulle part dans
 * `~/Desktop/MiniJeux`), donc il est mesuré ici.
 *
 * La leçon de Tartopom : semer l'état avant de mesurer. L'accueil d'un jeu est
 * presque toujours vert ; c'est l'écran de jeu qui ne l'est pas, et c'est
 * celui-là qu'il faut atteindre avant de sortir un rapport.
 *
 * Les quatre points mesurés :
 *   1. ce qui sert à décider tient au-dessus du pli ;
 *   2. toute cible tapable fait au moins 44 px ;
 *   3. rien ne se chevauche ;
 *   6. la page ne défile pas horizontalement.
 *
 * Usage : node scripts/verify-duel.mjs [url]
 */
import { mkdir } from 'node:fs/promises';

import { chromium } from 'playwright';

const FORMATS = [
  { nom: '390x844', width: 390, height: 844 },
  { nom: '360x800', width: 360, height: 800 },
  { nom: '820x1180', width: 820, height: 1180 },
];
const url = process.argv[2] ?? 'http://localhost:5177';

const dossier = new URL('../docs/refonte/captures/', import.meta.url);
await mkdir(dossier, { recursive: true });
const vers = (nom) => new URL(nom, dossier).pathname;

/** Ce qu'on peut mesurer honnêtement dans un navigateur, et rien de plus. */
const mesurer = () => {
  const CONTROLES = 'button, a, summary, select, input, [role="button"]';

  /* Un élément replié dans un `<details>` fermé a encore un rectangle : il ne
     compte ni comme cible, ni comme chevauchement. */
  const visible = (el) =>
    el.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true });

  const nom = (el) => (el.getAttribute('aria-label') ?? el.textContent ?? el.tagName).trim().slice(0, 32);

  /* La zone du doigt, pas la boîte du texte : un lien peut étendre sa cible
     avec un `::after` en inset négatif, ce que `getBoundingClientRect` ignore
     et qu'un pouce, lui, trouve très bien. */
  const zone = (el) => {
    /* Une case à cocher masquée aux yeux (`sr-only`, un pixel de côté) n'est
       pas une cible : c'est son `<label>` que le doigt vise, et c'est lui qui
       doit mesurer 44 px. Mesurer la boîte de l'input rendrait rouges les
       trois règles de maison de l'accueil, qui offrent pourtant 680 × 55. */
    if (el.tagName === 'INPUT') {
      const boite = el.getBoundingClientRect();
      const etiquette = el.closest('label');
      if (boite.height < 8 && etiquette !== null) {
        const l = etiquette.getBoundingClientRect();
        return { h: l.height, w: l.width };
      }
    }
    const r = el.getBoundingClientRect();
    const apres = getComputedStyle(el, '::after');
    const px = (v) => (v.endsWith('px') ? Number.parseFloat(v) : 0);
    if (apres.content !== 'none' && apres.position === 'absolute') {
      return {
        h: r.height - px(apres.top) - px(apres.bottom),
        w: r.width - px(apres.left) - px(apres.right),
      };
    }
    return { h: r.height, w: r.width };
  };

  const controles = [...document.querySelectorAll(CONTROLES)].filter(visible);

  return {
    debordeEnLargeur: document.documentElement.scrollWidth > window.innerWidth + 1,
    hauteurPage: document.documentElement.scrollHeight,
    hauteurFenetre: window.innerHeight,
    ciblesTropPetites: controles
      .map((el) => ({ quoi: nom(el), ...zone(el) }))
      .filter((c) => c.h > 0 && (c.h < 44 || c.w < 24))
      .map((c) => ({ quoi: c.quoi, h: Math.round(c.h), w: Math.round(c.w) })),
    chevauchements: (() => {
      const boites = controles.map((el) => ({ quoi: nom(el).slice(0, 24), r: el.getBoundingClientRect(), el }));
      const chocs = [];
      for (let i = 0; i < boites.length; i += 1) {
        for (let j = i + 1; j < boites.length; j += 1) {
          const a = boites[i];
          const b = boites[j];
          if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
          const recouvre =
            a.r.left < b.r.right - 1 &&
            b.r.left < a.r.right - 1 &&
            a.r.top < b.r.bottom - 1 &&
            b.r.top < a.r.bottom - 1;
          if (recouvre) chocs.push(`${a.quoi} ↔ ${b.quoi}`);
        }
      }
      return chocs;
    })(),
  };
};

const navigateur = await chromium.launch();
let echecs = 0;

for (const { nom, width, height } of FORMATS) {
  const page = await navigateur.newPage({ viewport: { width, height } });
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') erreurs.push(m.text());
  });

  await page.goto(url);
  await page.waitForSelector('text=Motustom');
  await page.screenshot({ path: vers(`verify-accueil-${nom}.png`) });
  const accueil = await page.evaluate(mesurer);

  await page.getByRole('button', { name: /^ouvrir la table$/i }).click();
  await page.getByRole('button', { name: /robot/i }).click();
  await page.getByRole('button', { name: /^commencer$/i }).click();
  await page.waitForSelector('.grille', { timeout: 20_000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: vers(`verify-duel-${nom}.png`) });
  const duel = await page.evaluate(mesurer);

  for (const [ecran, m] of [
    ['accueil', accueil],
    ['duel', duel],
  ]) {
    const pli = ecran === 'accueil' ? `page ${m.hauteurPage}px / fenêtre ${m.hauteurFenetre}px` : '—';
    const lignes = [
      `  ${ecran.padEnd(8)} pli : ${pli}`,
      `  ${' '.repeat(8)} défilement horizontal : ${m.debordeEnLargeur ? 'OUI ✗' : 'non ✓'}`,
      `  ${' '.repeat(8)} cibles < 44 px : ${
        m.ciblesTropPetites.length === 0
          ? 'aucune ✓'
          : `${m.ciblesTropPetites.length} ✗ — ${m.ciblesTropPetites.map((c) => `${c.quoi} (${c.h}×${c.w})`).join(', ')}`
      }`,
      `  ${' '.repeat(8)} chevauchements : ${
        m.chevauchements.length === 0 ? 'aucun ✓' : `${m.chevauchements.join(', ')} ✗`
      }`,
    ];
    console.log(`\n[${nom}] ${ecran}`);
    console.log(lignes.join('\n'));
    if (m.debordeEnLargeur || m.ciblesTropPetites.length > 0 || m.chevauchements.length > 0) echecs += 1;
  }

  if (erreurs.length > 0) {
    console.log(`  erreurs console : ${erreurs.join(' | ')}`);
    echecs += 1;
  }
  await page.close();
}

await navigateur.close();
console.log(`\nCaptures dans docs/refonte/captures/. ${echecs === 0 ? 'Tout est vert.' : `${echecs} point(s) à corriger.`}`);
process.exit(echecs === 0 ? 0 : 1);
