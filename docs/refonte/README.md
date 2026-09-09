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

**Vague 1, lancée et terminée le 8 septembre 2026** (reprise et close le
9 septembre 2026). Le périmètre de cette vague pour ce dépôt : les parties 1,
2 et 4 du plan (corrections qui rendent le jeu vrai, socle de test de rendu,
rythme). Les parties 3, 5 et 6 (paquet commun, identité et motion,
vérification finale) forment la vague 2, qui attend la publication de
`@tombp/arcade`.

**Commits terminés dans cette vague** (chacun est une tâche du plan, testée) :

- `5b2c93f` Premier test de rendu sur Grid : les marques deviennent classes et libellés, vérifié
- `4411803` Le verdict de fin de manche s'annonce enfin aux lecteurs d'écran
- `362959c` Installe jsdom et @testing-library/react : le socle de test de rendu
- `fafe96a` npm test ne saute plus le serveur, qui fait pourtant autorité
- `752bcc7` Les cases de la grille se nomment pour un lecteur d'écran
- `f37b860` Dit quand l'adversaire n'est plus là, au lieu de le montrer figé en silence
- `57886c0` Les avis se recomptent au lieu de s'empiler : huit taps ne recouvrent plus la grille
- `6efb69a` La riposte se fait savoir : le riposteur apprend qu'il n'a plus qu'un essai
- `d14067d` Rebranche le flux d'évènements du serveur : plus rien ne se jette à App.tsx
- `d6cbd70` Mesure le rythme d'un duel par simulation : la cible est déjà atteinte

**Vague 1 terminée.** Les parties 1, 2 et 4 sont commitées, `npm run
typecheck` et `npm test` passent en entier (128 tests : 101 engine, 7 server,
20 client). La vague 2 (parties 3, 5, 6) attend la publication de
`@tombp/arcade`.


## Reprendre

1. Lire `plan.md`, repérer la première tâche dont le commit n'est pas dans la
   liste ci-dessus (les messages de commit nomment ce qu'ils font).
2. Regarder le travail en cours : s'il correspond à cette tâche, le terminer
   (test, typecheck, commit) ; sinon le mettre de côté.
3. Continuer tâche par tâche, avec `superpowers:executing-plans` : le test
   d'abord, un commit par tâche, `npm run check` toutes les cinq tâches, push
   à la fin.
4. Les parties qui adoptent `@tombp/arcade` attendent que le paquet soit
   publié (voir `synthese-collection.md` et `decisions.md`).
