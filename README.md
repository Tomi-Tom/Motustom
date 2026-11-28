# Motustom

Le duel de mots, en cinq langues. Deux joueurs, un même mot, chacun sa grille :
une case rouge quand la lettre est à sa place, un rond jaune quand elle est dans
le mot mais ailleurs. Le premier qui trouve emporte la manche.

En ligne : https://motustom.tombp.fr · Retour au rack : https://arcade.tombp.fr

## Ce qui se règle à la création d'une table

Langue (français, anglais, espagnol, italien, allemand), longueur du mot de cinq
à neuf lettres ou variable, nombre d'essais, format en manches, chronomètre, et
trois règles de maison : première lettre donnée, riposte, report des trouvailles.
Le détail de chacune est dans [`docs/RULES.md`](docs/RULES.md), numéroté.

## L'organisation

```
packages/engine   règles pures, testées, sans réseau ni interface
packages/server   les tables, les chronomètres, le robot ; salon local sur `ws`
packages/worker   le même salon dans un Durable Object (Cloudflare)
packages/client   React + Vite
tools             la fabrique des dictionnaires
```

## Les dictionnaires

Deux listes par couple langue/longueur, pour deux usages qui n'ont rien à voir :
une liste **large** de ce qu'un joueur a le droit de taper, et une liste
**étroite** de ce que la machine tire au sort. Refuser un mot qui existe est la
faute la plus grave d'un jeu de lettres ; tirer un mot que personne n'emploie en
est la seconde.

Elles se régénèrent avec `npm run dictionaries`. Sources : les paquets
`an-array-of-*-words` pour les mots acceptés, et les fréquences de sous-titres
[hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords)
(CC-BY-SA 4.0) pour choisir ce qui se devine.

Tous les mots sont dépouillés de leurs accents et mis en majuscules : « ÉTÉ » et
« ETE » sont le même mot, une lettre occupe une case, et le joueur tape ce qu'il
voit. Le « ß » allemand devient « SS », ce qui allonge le mot d'une lettre.

Le dictionnaire ne quitte jamais le serveur : l'embarquer dans la page
livrerait la liste des réponses avec le jeu.

## Développer

```bash
npm install
npm run dictionaries   # une seule fois, puis à chaque changement de langue
npm run dev            # client sur 5177, salon local sur 3006 (Vite relaie /ws)
npm test               # moteur + serveur + client
```

## En ligne

Un seul chemin réseau, le canal WebSocket natif. Vercel sert le client, dont
le build vise le Worker (`VITE_CHANNEL_URL`, posée dans `vercel.json`) ; le
salon tourne sur Cloudflare (`packages/worker`, `npx wrangler deploy`), qui ne
se déploie pas avec Vercel.

