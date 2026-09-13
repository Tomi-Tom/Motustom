#!/usr/bin/env node
/**
 * Capture un geste signature en plein jeu.
 *
 * Vérifier une tâche de la partie 5 demande d'être *dans* un duel : l'état
 * qu'on veut voir n'existe qu'après une table ouverte, un robot ajouté et une
 * manche lancée. Rejouer ça à la main à chaque itération coûte plus cher que
 * le geste lui-même — d'où ce script, partagé par les huit tâches de geste.
 *
 * Usage : node scripts/capture-geste.mjs <geste> [url]
 */
import { mkdir } from 'node:fs/promises';

import { chromium } from 'playwright';

const geste = process.argv[2];
const url = process.argv[3] ?? 'http://localhost:5177';
if (!geste) {
  console.error('usage : node scripts/capture-geste.mjs <geste> [url]');
  process.exit(1);
}

const dossier = new URL('../docs/refonte/captures/', import.meta.url);
await mkdir(dossier, { recursive: true });
const vers = (nom) => new URL(nom, dossier).pathname;

const navigateur = await chromium.launch();
const page = await navigateur.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(url);
await page.getByRole('button', { name: /ouvrir la table/i }).click();
await page.getByRole('button', { name: /robot/i }).click();
await page.getByRole('button', { name: /commencer/i }).click();
await page.waitForSelector('.case', { timeout: 15_000 });

await page.screenshot({ path: vers(`geste-${geste}-avant.png`) });

// Chaque tâche de geste ajoute ici son propre déclencheur (taper un mot,
// attendre une riposte…) avant la capture finale.
if (geste === 'volet' || geste === 'ampoule' || geste === 'rond') {
  for (const lettre of 'PROMIS') await page.keyboard.press(lettre);
  await page.keyboard.press('Enter');
  // Au milieu du défilement : le volet dure quatre pas de 70 ms, décalés de
  // 70 ms par colonne. Le halo de l'ampoule culmine un peu plus tard.
  await page.waitForTimeout(geste === 'volet' ? 150 : geste === 'rond' ? 100 : 200);
}

if (geste === 'retournement') {
  // Jouer jusqu'à la fin d'une manche demande un adversaire : le robot s'en
  // charge, il suffit d'attendre que la manche bascule.
  await page.waitForSelector('.duel-verso', { timeout: 120_000 });
}

await page.screenshot({ path: vers(`geste-${geste}.png`) });
await navigateur.close();
console.log(`Capturé : docs/refonte/captures/geste-${geste}.png`);
