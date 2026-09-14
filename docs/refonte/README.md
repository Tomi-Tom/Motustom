# La refonte — Motustom

Ce dossier est la copie, dans ce dépôt, de ce que la refonte de la collection
a produit pour ce jeu. L'original et les onze autres vivent dans le dépôt
[`Tomi-Tom/mini-games-docs`](https://github.com/Tomi-Tom/mini-games-docs),
sous `docs/refonte/`.

| Document | Ce qu'il contient |
|---|---|
| [`audit.md`](audit.md) | L'audit du 8 septembre 2026 : chiffres, défauts par gravité, ce qu'il ne faut pas casser, direction d'identité |
| [`plan.md`](plan.md) | Le plan d'implémentation, tâche par tâche, avec ses tests, ses commandes et ses commits |
| [`synthese-collection.md`](synthese-collection.md) | Ce que les douze audits disent ensemble, le système commun `@tombp/arcade`, l'ordre des paliers |
| [`decisions.md`](decisions.md) | Les questions posées à Tom et sa réponse du 8 septembre : **les défauts des plans, partout** |




## Où en est-on

**Passé à `@tombp/arcade` 0.1.1 le 14 septembre 2026 au soir** : archive
`vendor/tombp-arcade-0.1.1.tgz`, `test.server.deps.inline` retiré (le
`dist/` du paquet importe désormais ses modules avec `.js`), bouton de son
vérifié au navigateur (`document.cookie` et `localStorage` portent tous deux
`tombp.volume`, zéro erreur console).

**Vague 1 : terminée** (8-9 septembre 2026) — parties 1, 2 et 4 du plan.
**Vague 2 : terminée le 13 septembre 2026** — parties 3, 5 et 6 (le cadre
commun `@tombp/arcade`, l'identité et le motion, la vérification finale).
**Poussé et déployé le 14 septembre 2026** : le jeu est en ligne sur
<https://motustom.tombp.fr>. La passe de vérification du 14 au soir a ajouté
cinq commits (voir plus bas), qui ne sont pas encore poussés.

### Vague 1 — parties 1, 2, 4

- `d14067d` Rebranche le flux d'évènements du serveur : plus rien ne se jette à App.tsx
- `6efb69a` La riposte se fait savoir : le riposteur apprend qu'il n'a plus qu'un essai
- `57886c0` Les avis se recomptent au lieu de s'empiler : huit taps ne recouvrent plus la grille
- `f37b860` Dit quand l'adversaire n'est plus là, au lieu de le montrer figé en silence
- `752bcc7` Les cases de la grille se nomment pour un lecteur d'écran
- `fafe96a` npm test ne saute plus le serveur, qui fait pourtant autorité
- `362959c` Installe jsdom et @testing-library/react : le socle de test de rendu
- `4411803` Le verdict de fin de manche s'annonce enfin aux lecteurs d'écran
- `5b2c93f` Premier test de rendu sur Grid : les marques deviennent classes et libellés, vérifié
- `d6cbd70` Mesure le rythme d'un duel par simulation : la cible est déjà atteinte

### Vague 2 — partie 3, le cadre commun

| Commit | Tâche |
|---|---|
| `3bbeabc` | Adopte le lien retour commun du hub : LienArcade id=TBP-007 (3.1, + l'archive du paquet) |
| `3531559` | Pose le bouton de son commun, avant d'avoir un son à couper (3.2) |
| `91bb925` | La fin de partie utilise l'écran type du hub (EcranFin) (3.3) |

### Vague 2 — partie 5, l'identité et le motion

| Commit | Tâche |
|---|---|
| `b9a3bbd` | Palette : le studio, l'antenne, l'enseigne et l'ampoule (5.1) |
| `bc7561d` | Oswald pour le tableau, latin seulement partout (5.2) |
| `c2d6d7f` | L'accueil tient dans un écran : réglages repliés, bouton d'action toujours visible (5.3) |
| `15d46b5` | En-tête du duel sur une ligne, silhouette en colonne lisible au téléphone (5.4) |
| `15d7e79` | Le clavier ne s'étire plus sur 1280px : borné, centré (5.5) |
| `3eeab84` | Le récapitulatif de fin de partie donne enfin une raison de revenir (5.6) |
| `cc66f50` | Pose le moteur de bruitages, branché sur le bus du cadre commun (5.7) |
| `d93f0f7` | Geste 1 : le volet défile avant de se poser, avec son clac (5.8) |
| `4ef8fb4` | Geste 2 : la case bien placée s'allume (5.9) |
| `a53a347` | Geste 3 : l'anneau ailleurs se trace au lieu d'apparaître (5.10) |
| `9704ae5` | Geste 4 : la barre de riposte, en mouvement et en son (5.11) |
| `3204540` | Geste 5 : le battement de l'adversaire monte d'un demi-ton par rouge (5.12) |
| `ab633ae` | Geste 6 : la transition de manche ne cache plus la grille (5.13) |
| `b705ce7` | Geste 7 : le score en ampoules ; geste 8 : le noir de studio à 2 s (5.14) |

### Vague 2 — partie 6, la vérification finale

| Commit | Tâche |
|---|---|
| `11ee5cb` | Ajoute l'automate de vérification du duel, aux trois formats (6.1, 6.2, 6.3) |

`npm run typecheck` : zéro erreur. `npm test` : **147 tests verts** — 101
engine, 7 server, 39 client (16 fichiers). L'audit mobile est vert sur les
deux écrans aux trois formats (390×844, 360×800, 820×1180) : pas de
débordement horizontal, aucune cible sous 44 px, aucun chevauchement, aucune
erreur de console. Six captures dans [`captures/`](captures/).

## Vérifié en ligne le 14 septembre au soir

Passe de vérification de bout en bout, en local **et** en production, sur le
commit déployé `5c1bcc9`. Tout ce qui suit a été mesuré dans un navigateur,
pas relu dans le code.

### Ce qui a été joué, et où

| Épreuve | Local | Production |
|---|---|---|
| Accueil, réglages, ouverture d'une table | ✓ | ✓ |
| **Duel complet à deux contextes de navigateur** — Alice ouvre, Bob rejoint par le code, manche jouée jusqu'à la trouvaille | ✓ | ✓ (`api/socket` répond, mot `VIRUS` trouvé en 3 essais) |
| Riposte : barre rouge et « un seul essai » chez celui qu'elle concerne | ✓ | ✓ |
| Fin de partie : `EcranFin`, verdict, score, récapitulatif, REJOUER · ARCADE · PARTAGER | ✓ | ✓ |
| Retour au hub avec le numéro : `https://arcade.tombp.fr/#TBP-007` sur les trois écrans | ✓ | ✓ |
| Bouton de son : bascule et persiste (`tombp.volume` 0.350 ↔ 0.000) | ✓ | ✓ |
| Moteur de bruitages : un `AudioContext` ouvert au premier geste | ✓ | — |
| Adversaire qui ferme son onglet : « Bob a perdu la connexion — revient dans 58 s » | ✓ | — |
| Avis répétés : « Ce mot n'est pas dans le dictionnaire ×7 », un seul bandeau | ✓ | ✓ |
| Audit mobile aux trois formats (390×844, 360×800, 820×1180) | ✓ | ✓ |
| 1280×800 : bouton d'action au-dessus du pli (bas à *y* = 788, collé) | ✓ | ✓ |
| Polices : trois familles servies en latin seul depuis `/assets/*.woff2` | ✓ | ✓ (`document.fonts.size = 3`, Oswald 287 px contre 386 px de repli) |
| Dictionnaire dans le bundle | aucun mot, aucun chunk `data/` | idem |
| Erreurs console, requêtes ≥ 400, `pageerror` | **0** | **0** |

Le rideau de transition (`Rideau` du paquet commun) n'est branché nulle part :
aucune tâche du plan ne le demande pour ce jeu. C'est une absence, pas une
panne — voir les paliers suivants.

### Ce qui était cassé, et qui est réparé

1. **Les réglages de table avaient disparu de l'écran large** (`598d4ff`).
   À 640, 820 et 1280 px : vingt-six boutons dans le DOM, **zéro visible**, et
   aucun moyen de les atteindre. La feuille effaçait le résumé du `<details>`
   en comptant sur `display: contents` pour le déplier — ce que `display` ne
   fait pas. Un jeu en cinq langues sans choix de langue sur bureau.
2. **« Connexion perdue » à chaque chargement de page** (`c5681ef`). Mesuré en
   production : 180 ms de bandeau rouge plein écran, par-dessus le bouton
   « Arcade », alors que rien n'était perdu — le socket n'était pas encore
   ouvert. Deux messages désormais, pour deux situations.
3. **`theme-color` resté à l'ancienne palette** (`38e785f`) : `#0b1a4a` au lieu
   du noir de studio `#0A1230`.
4. **Deux textes au même endroit à la fin d'une manche** (`ede649f`) :
   l'annonce du geste 6, en `position: absolute` au bas de la colonne,
   recouvrait la ligne d'état — « Votre temps est écoulé. » illisible au moment
   précis où elle explique quelque chose.
5. **L'automate mesurait une case à cocher sur son pixel** (`d63631a`) : les
   réglages revenus, les trois `sr-only` des règles de maison passaient pour
   des cibles de 1 × 1 px. C'est leur `<label>` (680 × 55) que le doigt vise.

### Les contrôles, après réparation

```
npm run typecheck   0 erreur (engine + server + client)
npm run test        155 tests verts — 101 moteur (4 fichiers),
                    7 serveur (1 fichier), 47 client (16 fichiers)
npm run build       ✓ built in 10.99s — dist 552 Ko :
                    JS 412 Ko (132 Ko gzip), CSS 27,8 Ko, 95 Ko de polices latines
node scripts/verify-duel.mjs <url>   tout vert, en local et en production
```

### Ce qui reste ouvert, et pourquoi

- **Le rythme au casque** : les gestes sonores et le noir de studio se jugent à
  l'oreille, dans un vrai duel. Aucun test ne peut le faire.
- **« Manche 2 · au meilleur des 1 »** : le moteur autorise jusqu'à `rounds × 3`
  manches quand personne ne gagne (R5, `maxRounds`), ce qui est juste — mais
  l'en-tête, lui, se contredit. Formulation à trancher.
- **Le mot affiché deux fois après la trouvaille** : la ligne jouée, puis la
  ligne de brouillon que le report remplit en entier. Signalé par l'audit comme
  inoffensif, jamais traité.
- **Les cartes-source de `@tombp/arcade`** : chaque fichier de `dist/` porte un
  `//# sourceMappingURL` dont les sources ne sont pas dans le paquet, d'où un
  avertissement par module à chaque `vitest`. Défaut du paquet commun, à
  traiter dans le hub (`files` ne retient que `dist`).

### L'archive provisoire du paquet

`@tombp/arcade` n'est pas publié sur npm. Le client en dépend par une archive
`npm pack` vendue dans ce dépôt :

```json
"@tombp/arcade": "file:../../vendor/tombp-arcade-0.1.1.tgz"
```

C'est le seul chemin qui traverse le build Vercel d'un dépôt privé sans
jeton : l'archive voyage avec le jeu. **Le jour de la publication, cette ligne
redevient `"^0.1.1"` et `vendor/tombp-arcade-0.1.1.tgz` disparaît.**

### Ce qui reste, et qui revient à Tom

1. **Publier `@tombp/arcade`** (compte npm, `npm publish` depuis
   `hub-mini-games/packages/arcade`), puis remplacer la spec `file:` par
   `^0.1.1` ici et supprimer `vendor/`.
2. **Partie 6, tâche 4 — la palette de la cartouche.** Elle modifie
   `hub/src/data/games.ts`, c'est-à-dire **un autre dépôt** : hors du
   périmètre de cette vague, qui ne touche que `Motustom`. L'entrée `TBP-007`
   doit reprendre les couleurs posées en 5.1 : `nuit #0A1230`, `case #132A6B`,
   `place #E0332B`, `ailleurs #F5C518`, `craie #F2EFE6`.
3. **Partie 6, tâche 5 — pousser et vérifier en ligne.** `git push`, attendre
   Vercel, capturer l'adresse publique. Non fait : la consigne de cette vague
   interdit le push.
4. **La définition du mot manqué** (partie 5, tâche 6) : aucune source de
   définitions n'existe dans le dépôt, et le jeu n'ira pas en chercher une sur
   le réseau à la fin d'un duel. Le récapitulatif donne le mot et le nombre
   d'essais ; si Tom tranche pour une source, une ligne `definition` s'ajoute
   au même endroit (`packages/client/src/lib/recap.ts`).
5. **Le tempo au casque.** Les gestes sonores (volet, riposte, battement) et
   le noir de studio ramené à 2 s se jugent à l'oreille, en jouant un duel :
   `npm run dev`, deux onglets. Aucun test ne peut le faire.

### Là où la réalité a contredit le plan

Chaque écart est expliqué dans le corps du commit concerné. Les quatre qui
comptent :

- l'API réelle du paquet dit `surRejouer` et non `onRejouer`, et déduit la
  couleur du son de fin du mot « gagne » — donc à tort quand c'est
  l'adversaire qui gagne : elle est donnée explicitement (`91bb925`) ;
- `@fontsource-variable/archivo` n'a pas de fichier par sous-ensemble : la
  face latine est déclarée à la main dans la feuille (`bc7561d`) ;
- le menu du duel est un état React et non un `<details>` : fermé, un
  `<details>` garde ses enfants dans l'arbre, donc le bouton d'abandon restait
  atteignable à la tabulation (`15d46b5`) ;
- pas de `audio/moteur.ts` local : il ferait doublon avec le moteur de
  `@tombp/arcade`, qui n'existait pas quand le plan a été écrit (`cc66f50`).

## Reprendre

Le plan est exécuté en entier, sauf les deux tâches listées ci-dessus qui ne
relèvent pas de ce dépôt (la cartouche du hub, le push). Pour la suite :

1. `plan.md` : 147 cases cochées. Les quatre qui restent tiennent toutes au
   dépôt `hub` — la palette de la cartouche (tâche 6.4) et la vérification
   d'`arcade.tombp.fr` qui en dépend (tâche 6.5, étape 4). Les cases des
   parties 1, 2 et 4, oubliées par la vague 1 alors que le travail était fait
   et committé, ont été cochées le 14 au soir après vérification dans le
   navigateur.
2. Après la publication de `@tombp/arcade`, remplacer la spec `file:` par
   `^0.1.1`, supprimer `vendor/`, relancer `npm run typecheck && npm test`.
3. Relancer l'audit à tout moment : `npm run dev` dans un terminal, puis
   `node scripts/verify-duel.mjs http://localhost:5177` dans un autre. Il sort
   en erreur si un point retombe au rouge.
