# Motustom

**TBP-007** · Le duel de mots, à deux, en cinq langues. Un même mot à deviner, chacun sa grille : case
rouge, la lettre est à sa place ; rond jaune, elle est ailleurs dans le mot.

- En ligne : https://motustom.tombp.fr
- Statut : jouable, affiché dans l'arcade (https://arcade.tombp.fr)
- Dépôt : https://github.com/Tomi-Tom/Motustom

## Reprendre en 2 minutes

Prendre **Node 24**. `package.json` annonce « 20 ou plus », mais Vitest et Wrangler, dans les versions
verrouillées, demandent au moins 22.19.

```bash
npm install
npm run dev          # salon local sur le port 3006 + page sur http://localhost:5177
```

`npm run dev` compile le moteur, puis lance les deux ensemble. Séparément : `npm run dev:server`
et `npm run dev:client`. Pour jouer seul, l'hôte ajoute un robot. Les dictionnaires sont déjà dans le
dépôt : rien à fabriquer au premier lancement.

Avant de livrer :

```bash
npm run typecheck                        # moteur, serveur, client
npm run typecheck -w @motustom/worker    # le worker, que la commande ci-dessus oublie
npm test                                 # moteur, serveur, client
npm run build                            # la page de production
npm run smoke:ws -w @motustom/server     # un duel de bout en bout sur un salon local
```

`node scripts/verify-duel.mjs http://localhost:5177` joue contre un robot dans un vrai navigateur
(Playwright), mesure la mise en page et prend des captures ; il faut `npm run dev` à côté.

## Où est quoi

```
packages/
  engine/   les règles et les dictionnaires, en TypeScript pur : ni réseau, ni horloge
  server/   le salon : tables, chronomètres, robot. Partagé avec le worker
  worker/   le salon en production (Cloudflare Worker + Durable Object)
  client/   la page (React, Vite, Tailwind)
tools/      la fabrique des dictionnaires, et les listes de mots refusés
scripts/    duel joué au navigateur, captures
docs/       règles numérotées, captures
vendor/     copie figée du paquet commun @tombp/arcade
```

À ouvrir en premier :

- **Règles** : `packages/engine/src/game.ts` (déroulé), `mark.ts` (couleurs des lettres), `words.ts` (mots)
- **Ce que la page a le droit d'importer** : `packages/engine/src/client.ts`
- **Réseau** : `packages/engine/src/protocol.ts` (messages), `channel.ts` (connexion)
- **Serveur** : `packages/server/src/rooms.ts` (tables, chronomètres), `wire.ts` (branchement des messages)
- **Production** : `packages/worker/src/index.ts`, `porte.ts` (sites admis, limite de débit)
- **Page** : `packages/client/src/main.tsx`, `App.tsx`, puis `screens/Home.tsx`, `Lobby.tsx`, `Duel.tsx`
- **Grille et clavier** : `packages/client/src/components/Grid.tsx`, `Keyboard.tsx`
- **État côté page** : `packages/client/src/lib/store.ts`
- **Décor et styles** : `packages/client/src/loto/`, `packages/client/src/styles.css`

## Comment ça marche

1. Le joueur valide un mot : la page envoie `game:guess` par WebSocket (une connexion qui reste
   ouverte) sur `/ws`.
2. **Le serveur vérifie le mot, colore les lettres** et prévient les deux joueurs. L'adversaire voit les
   couleurs, jamais les lettres. Le mot cherché ne part qu'à la fin de la manche.
3. Quand l'un trouve, l'autre peut avoir droit à une riposte : 20 s, ou 30 s sans chronomètre.

**Réglages.** Français, anglais, espagnol, italien ou allemand ; mots de 5 à 9 lettres, ou longueur
variable ; nombre d'essais, de manches, chronomètre ; première lettre donnée, riposte, report des
trouvailles. Chaque joueur a son propre chronomètre, les deux courent en même temps.

**État.** Les tables vivent en mémoire dans un seul Durable Object (un petit serveur à exemplaire
unique chez Cloudflare). Rien n'est enregistré.

**Coupure.** La place est gardée 60 s grâce à un jeton dans le navigateur (`motustom.token.` suivi du
code), et le chronomètre continue. Au-delà, l'adversaire gagne par forfait : aucun robot ne remplace
un joueur en cours de duel.

**Dictionnaires.** Trois listes par langue et par longueur, dans `packages/engine/src/data/` : les mots
acceptés (`fr6.ts`), les mots à deviner (`fr6p.ts`), les mots courants pour le robot (`fr6c.ts`). Les
accents sont retirés, et le « ß » allemand devient « SS ». `npm run dictionaries` les refabrique, en
téléchargeant les sources, seulement si on change une langue ou une règle de tri.

## L'univers et le téléphone

**Le téléphone a ses propres écrans**, dans `packages/client/src/poche/` (`poche.css` pour le style, `geste.ts` pour le mot envoyé d'une poussée du doigt,
`../lib/telephone.ts` pour savoir si l'on est sur un téléphone).
L'ordinateur et la tablette gardent les leurs.

« Le Grand Loto » : une salle des fêtes, un boulier, des néons. Polices Big Shoulders Stencil,
Shrikhand, Kalam et Barlow Semi Condensed, livrées avec le jeu.

`packages/client/src/loto/scene.ts` choisit entre deux présentations : une scène 1920 × 1080 mise à
l'échelle sur grand écran (au moins 1000 × 540), une page souple sur tablette. Les ajustements fins
sont dans `packages/client/src/loto/loto.css`.

## Mise en ligne

- **La page part toute seule** : chaque push sur `main` est reconstruit par Vercel (`vercel.json`).
- **Le serveur se déploie à la main**, après `npx wrangler login` une fois :

```bash
npm run build -w @motustom/engine && npm run deploy -w @motustom/worker
```

Santé du serveur : https://motustom-salon.yamstom-worker.workers.dev/health

Variables (noms seulement) : `VITE_CHANNEL_URL` (adresse du serveur, posée dans `vercel.json`),
`ORIGINES` (sites admis, dans `packages/worker/wrangler.jsonc`), `PORT` (salon local),
`MOTUSTOM_CHANNEL_URL` (serveur visé par l'essai `smoke:ws`).

## Pièges connus

- **Redéployer le worker ferme toutes les tables en cours.**
- **Ports partagés** : 3006 avec Yamstom, 5177 avec Garoutom. Ne pas les lancer en même temps.
- **Le dictionnaire ne doit jamais arriver dans la page** : ce serait livrer les réponses (règle R121).
  La page passe donc par `packages/engine/src/client.ts`, jamais par le moteur complet.
- `npm run typecheck` ne vérifie pas le worker, et `packages/worker/src/porte.test.ts` n'est lancé par
  aucune commande.
- Changer une fiche au hub ne change rien ici tant que l'archive de `vendor/` n'est pas remplacée.

## Documentation, crédits

- [docs/RULES.md](docs/RULES.md) : les règles numérotées, citées par les tests

Sources des dictionnaires, avec leurs licences (détail dans `tools/build-dictionaries.mjs`) :

| Source | Licence |
|---|---|
| paquets `an-array-of-*-words` | MIT |
| [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) 2018 (OpenSubtitles) | CC-BY-SA 4.0 |
| Lexique 3.83 | CC-BY-SA 4.0 |
| `dictionary-en` 4.0.0 (SCOWL) | MIT et BSD |
| `dictionary-es` 4.0.0 (RLA-ES) | GPL-3.0, LGPL-3.0 ou MPL-1.1 |
| `dictionary-it` 2.0.0 | GPL-3.0 |
| `dictionary-de` 3.0.0 (igerman98) | GPL-2.0 ou GPL-3.0 |
| `dictionary-fr` 3.0.0 (Grammalecte) | MPL-2.0 |
| `stopwords-iso` 1.1.0 | MIT |
| LDNOOBW (mots refusés, liste relue dans `tools/blocklist/`) | CC-BY 4.0 |
