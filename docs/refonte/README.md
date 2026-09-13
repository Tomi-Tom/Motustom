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

**Vague 1 : terminée** (8-9 septembre 2026) — parties 1, 2 et 4 du plan.
**Vague 2 : terminée le 13 septembre 2026** — parties 3, 5 et 6 (le cadre
commun `@tombp/arcade`, l'identité et le motion, la vérification finale).
**Rien n'est poussé : tout est en local sur `main`.**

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

### L'archive provisoire du paquet

`@tombp/arcade` n'est pas publié sur npm. Le client en dépend par une archive
`npm pack` vendue dans ce dépôt :

```json
"@tombp/arcade": "file:../../vendor/tombp-arcade-0.1.0.tgz"
```

C'est le seul chemin qui traverse le build Vercel d'un dépôt privé sans
jeton : l'archive voyage avec le jeu. **Le jour de la publication, cette ligne
redevient `"^0.1.0"` et `vendor/tombp-arcade-0.1.0.tgz` disparaît.**

### Ce qui reste, et qui revient à Tom

1. **Publier `@tombp/arcade`** (compte npm, `npm publish` depuis
   `hub-mini-games/packages/arcade`), puis remplacer la spec `file:` par
   `^0.1.0` ici et supprimer `vendor/`.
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

1. `plan.md` : toutes les cases des parties 1 à 6 sont cochées jusqu'à la
   tâche 6.3 comprise ; les tâches 6.4 et 6.5 restent ouvertes, exprès.
2. Après la publication de `@tombp/arcade`, remplacer la spec `file:` par
   `^0.1.0`, supprimer `vendor/`, relancer `npm run typecheck && npm test`.
3. Relancer l'audit à tout moment : `npm run dev` dans un terminal, puis
   `node scripts/verify-duel.mjs http://localhost:5177` dans un autre. Il sort
   en erreur si un point retombe au rouge.
