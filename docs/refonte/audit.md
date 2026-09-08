# Audit — Motustom (TBP-007)

*Audit mené le 8 septembre 2026 sur le dépôt local, build de production servie par
le serveur autonome (`PORT=4700`), duel complet joué à deux contextes navigateur
en français, une manche en anglais à 5 lettres, plus une manche jusqu'à la
riposte. 31 captures, 3 scripts Playwright écrits pour l'occasion.*

## Verdict en 5 lignes

Motustom est le jeu le mieux **écrit** de la collection : moteur pur et
réellement pur, serveur qui fait autorité sans une faille, dictionnaire de 5 Mo
qui ne fuit pas d'un octet dans la page, zéro erreur console sur une partie
entière. Son pire défaut n'est pas un bug, c'est un **renoncement** : le client
reçoit à chaque `sync` le flux d'évènements du moteur — `riposte-opened`,
`out-of-tries`, `round-over` — et le jette à la poubelle sans le lire ; d'où un
jeu sans un son, sans une annonce, où le riposteur n'apprend jamais qu'il est en
riposte et où son compteur lui affiche « 6 essais restants » alors qu'il en a un.
Sa meilleure qualité est le **vocabulaire des marques** : case rouge pleine
contre rond jaune évidé, une distinction de *forme* et pas seulement de couleur,
tenue partout jusque dans la silhouette de l'adversaire. Priorité : **refonte
UI/UX** — on ne touche ni au moteur ni au serveur, on rebranche l'écran sur ce
que le serveur lui envoie déjà. Note globale : **6,5/10**.

## Chiffres

| Mesure | Valeur |
|---|---|
| LOC moteur (hors data, hors tests) | 1 583 |
| LOC moteur — dictionnaires générés | 368 lignes / **5,1 Mo** |
| LOC serveur (hors tests) | 1 286 |
| LOC client (TS/TSX, hors tests) | 1 899 + **599** de CSS |
| LOC worker Cloudflare | 84 |
| LOC outil dictionnaires | 230 |
| Fichier le plus gros | `packages/server/src/rooms.ts`, **551 l.** — aucun > 600 |
| `npm run typecheck` | **passe**, 0 erreur (engine + server + client) |
| `npm test` (racine) | **104 tests verts** — 100 moteur, 4 client |
| Tests serveur (**hors** de `npm test`) | 7 verts, 250 lignes, à lancer à la main |
| Durée des tests | 0,98 s (moteur) + 0,15 s (client) + 0,41 s (serveur) |
| `any` dans le code | **0** |
| `TODO` / `FIXME` | **0** |
| `console.log` oubliés | **0** (les 13 occurrences sont un `smoke:ws` et des `console.error` de transport) |
| `dist/` après build | **560 Ko** — 384 Ko JS (125 Ko gzip), 20 Ko CSS, 148 Ko polices |
| Fuite dictionnaire dans le bundle | **aucune** — vérifiée mot à mot, 0 chunk `data/` émis |
| Erreurs / avertissements console | **0** sur ~40 minutes de jeu, 3 scripts, 6 contextes |
| Erreurs console en production | **0**, HTTP 200, à jour |
| Cibles tactiles < 44 px (accueil, 3 formats) | **0** — l'outil maison passe au vert |
| Cibles tactiles < 44 px (**duel**, 390 px) | **26** (les lettres, 33 × 44) |
| Cibles tactiles < 44 px (**duel**, 320 px) | **27** (lettres à 26 × 44, ⌫ à 43 × 44) |
| Débordement horizontal | **0** à 320, 360, 390, 820 et 844 px |
| Hauteur de l'accueil à 1280 × 800 | 1 147 px — bouton d'action **267 px sous le pli** |
| Hauteur de l'accueil à 390 × 844 | 1 464 px — 1,7 écran |
| Durée d'un duel joué (BO3, 6 lettres, 90 s) | 2 manches, ~2 min 30 |
| Contraste texte secondaire / plateau | 7,72:1 |
| Contraste lettre sur case rouge / sur rond jaune | 4,85:1 / 10,98:1 |

---

## A. Technique

### Ce qui est exemplaire

**Le moteur est réellement pur, et c'est vérifiable.** `packages/engine/src`
n'importe rien du réseau ni de React. `applyAction` est synchrone et immuable
(R130), et le dictionnaire lui est **passé** plutôt que chargé — la remarque en
tête de `game.ts` (« une machine à états qui attend un fichier au milieu d'une
transition est une machine à états dont on ne sait plus dire dans quel état elle
est ») est la bonne raison, écrite au bon endroit.

**Le secret est gardé à trois niveaux, et j'ai vérifié les trois.**
`views.ts:viewFor` ne laisse sortir `round.word` qu'une fois la manche close ;
`rooms.ts:eventFor` ampute `guessed` du mot tapé pour le destinataire adverse ;
et `vite.config.ts` aliase `@motustom/engine` vers `client.ts` et non `index.ts`,
ce qui laisse `words.ts` — donc les 25 dictionnaires — hors du graphe du client.
J'ai cherché `MAISON`, `AVION`, `CHIENS`, `TABLES`, `PARLER`, `MONDE` dans
`dist/assets/index-*.js` : **aucun**, et aucun chunk `data/` n'est émis. Le
`normalize.ts` isolé de dix lignes existe précisément pour que `game.ts` ne tire
pas les 5 Mo par ricochet — c'est une précaution que presque personne ne prend.

**Le tirage n'est pas biaisé.** J'ai soupçonné `createSeededRng(Date.now())` de
corréler deux manches consécutives (mes deux premières manches ont tiré un mot en
P). Vérification faite : mulberry32 avalanche correctement, dix graines espacées
de 4,5 s donnent `JOYEUX PRETES FERMEZ POCHES DEPUIS PERDEZ NOMBRE DEDANS COUPLE
NUMERO`. **Coïncidence, pas défaut.**

**Le découpage des dictionnaires est juste.** Deux listes par couple
langue/longueur — large pour ce qu'on accepte, étroite pour ce qu'on tire —, la
seconde bornée à 1 200 mots par fréquence de sous-titres. C'est exactement le bon
arbitrage, et `words.test.ts` vérifie sur les 25 couples que **tout mot tirable
est acceptable**, ce qui est l'invariant qui compte.

### Ce qui cloche

**Le client jette le flux d'évènements.** `App.tsx:39` :

```ts
const onSync = (payload: SyncPayload): void => {
  store.applySync(payload.room, payload.game, payload.serverNow);
};
```

`payload.events` n'est lu **nulle part** dans `packages/client/src` — vérifié par
grep. Le moteur définit sept évènements (`round-started`, `guessed`,
`out-of-tries`, `out-of-time`, `riposte-opened`, `round-over`, `game-over`), le
serveur les filtre par destinataire dans `rooms.ts:eventFor`, `wire.ts:push` les
transmet à chaque `sync`… et l'écran ne les regarde pas. Tout le jeu est rendu à
partir du seul instantané d'état. C'est **la cause racine** de la plupart des
défauts de la section B : il n'y a aucun endroit où brancher un son, une
annonce, une réaction, parce que le client ne sait jamais que « quelque chose
vient de se produire », seulement que « l'état est celui-ci ».

**Deux champs du protocole sont calculés, transmis et ignorés.**
`PlayerInfo.connected` et `PlayerInfo.disconnectedUntil` (`protocol.ts:71-79`)
sont remplis par `rooms.ts:roomView` à chaque diffusion. Grep dans le client :
aucun écran ne les lit. Le `connected` du magasin est celui de *mon* socket, pas
celui de l'adversaire. Idem pour `reconnectGraceMs`.

**L'évènement `notice` n'est jamais émis.** `ServerToClientEvents.notice` existe,
`App.tsx:42` l'écoute, et aucun `emit('notice')` n'existe côté serveur. Surface
morte.

**Un second transport dort dans le dépôt, hors filet.** `channel.ts` (259 l.),
`transport.ts` (130 l.), `channel-io.ts` (212 l.), `ws-node.ts` (99 l.),
`smoke-ws.ts` (112 l.) et `packages/worker` (84 l.) forment un canal WebSocket
natif + Durable Object Cloudflare, soit ~900 lignes. Il est **éteint par défaut**
(`MOTUSTOM_NATIVE_CHANNEL === '1'`, `VITE_CHANNEL_URL` vide), **absent du
`typecheck` racine** (qui ne couvre que engine/server/client) et **couvert par
zéro test**. La justification écrite est bonne ; l'état est celui d'un chantier
laissé ouvert.

**Les tests du serveur ne sont pas dans `npm test`.** Le script racine enchaîne
`engine` puis `client` et saute `server` — le paquet qui fait autorité sur le mot,
les jetons et les chronomètres. Ses 7 tests sont bons (ils vérifient R120, R44,
R131, la reprise par jeton) ; ils ne tournent simplement pas.

**La traduction état → affichage n'est testée par rien.** Le client compte
**4 tests, tous sur le routeur** (`router.test.ts`). Aucun test sur `Grid`,
`Shadow`, `Keyboard`, `Options`, `Duel`, ni sur `store.applySync` — dont la
logique de `flipRow` et de purge du `draft` est pourtant subtile. C'est
exactement l'angle mort annoncé, et c'est là que vivent les défauts P0 et P1 de
ce rapport : ils sont tous **invisibles depuis le moteur**, qui est vert.

**Le proxy de développement est en dur.** `vite.config.ts` vise
`http://localhost:3006` alors que `index.ts` lit `process.env.PORT`. Changer le
port du serveur casse silencieusement le développement — c'est ce qui m'a fait
auditer sur la build de production servie par le serveur autonome plutôt que sur
`npm run dev`.

**Accessibilité.** Le marquage n'existe que dans la classe CSS : une case
`.case--place` n'a ni `aria-label`, ni texte alternatif. Un lecteur d'écran lit
« P A I E N T » sans savoir qu'un P est bien placé — c'est-à-dire sans rien
apprendre. Aucun `aria-live` nulle part : les avis (« Ce mot n'est pas dans le
dictionnaire »), le verdict de manche et l'avance de l'adversaire sont muets.
Les tuiles de la silhouette sont `aria-hidden`, ce qui est cohérent, mais alors
rien ne remplace l'information. Le focus clavier n'est jamais piégé dans le voile
de fin de manche.

**Performance.** Rien à redire : `useCountdown` n'ouvre son intervalle que
lorsqu'une échéance court, le magasin zustand est lu par sélecteurs fins, et il
n'y a aucun `setState` par image. 560 Ko de `dist` dont 148 de polices, avec un
sous-ensemble **vietnamien** (13 Ko) embarqué pour un jeu en cinq langues
européennes.

## B. Exécution (gameplay)

**Comprend-on en moins de 30 secondes ?** Oui pour la moitié du jeu. L'accueil
énonce la règle en trois lignes ; la grille, le clavier coloré et le
retournement de ligne sont un langage que tout le monde a déjà appris ailleurs.
En trente secondes on sait taper, on sait ce que veulent dire le rouge et le
jaune, on sait combien il reste d'essais.

**Ce qu'on ne comprend pas, en revanche, est précisément ce qui fait ce jeu.**

**La riposte est muette pour celui qu'elle concerne.** C'est la trouvaille
principale de cet audit, et elle est captée (`33-riposte-vue-du-riposteur-mobile.png`).
Au moment où Alice trouve le mot, l'écran de Bob affiche, intégralement :

> `0–0 | manche 1 | 1:25 | Arcade | Abandonner | B | 6 essais restants |`
> `Alice 3/6 | A trouvé le mot. | [clavier]`

Rien ne dit à Bob qu'il vient d'entrer en riposte. Rien ne dit qu'il a **un seul
essai** pour égaliser. Rien ne dit que réussir rend la manche nulle. Et le
compteur sous sa grille annonce **« 6 essais restants »**, ce qui est faux : il
en a un. Pendant ce temps, la phrase « Dernier essai pour égaliser. » s'affiche
bien — **sur l'écran d'Alice**, sous la carte de Bob. Le message est sur le
mauvais écran : le joueur qui doit agir n'apprend rien, et le joueur qui ne peut
plus rien faire est informé de ce que l'autre doit faire.

Techniquement, `Duel.tsx:114` calcule ce statut dans `shadowStatus`, qui décrit
*l'adversaire* ; la branche `firstSolver === seat` ne peut donc s'afficher que
chez celui qui a trouvé. La vue possède `round.phase === 'riposte'` et
`round.firstSolver` : tout est là, rien n'est utilisé.

**On ne sait jamais si l'adversaire est encore là.** J'ai fermé l'onglet de Bob
en pleine manche et regardé l'écran d'Alice huit secondes plus tard
(`31-mobile-adversaire-parti-8s.png`) : « Bob · 0/6 · 6 essais restants · 1:13 ».
Identique à avant. Le serveur *sait* qu'il est parti, calcule la fin du délai de
grâce et l'envoie ; l'écran n'en fait rien. Soixante secondes plus tard la partie
tombera par forfait, et rien n'aura prévenu.

**Le feedback des actions est correct mais unimodal.** Chaque geste a bien une
réponse *visuelle* — retournement de ligne à 420 ms, secousse à 320 ms sur refus,
clavier qui se teinte, touche qui s'enfonce d'un pixel. Mais **aucun son, aucune
vibration** : `grep Audio|AudioContext|vibrate` dans le client ne rend rien. Pour
un jeu de vitesse où l'on tape trente fois par manche et où l'adversaire avance
en silence à côté, c'est une amputation. On ne *sent* jamais la course.

**Le rythme a un temps mort systématique.** `BETWEEN_ROUNDS_MS = 4500` : entre
deux manches, un voile opaque à 86 % occupe tout l'écran pendant quatre secondes
et demie, sans compte à rebours, sans moyen d'abréger. Et il est posé **au
centre**, donc **par-dessus la grille** — c'est-à-dire précisément par-dessus la
chose qu'on veut regarder à l'instant où l'on apprend le mot
(`11-fin-de-manche-1.png` : « Le mot était PROMIS » s'affiche pendant que
`PROFIL`, `POURRI`, `PAIENT` sont derrière le voile). Le seul moment
d'apprentissage du jeu est celui où l'on cache la leçon.

**La courbe de difficulté est réglable et bien réglée.** Les défauts (6 lettres,
6 essais, BO3, 90 s, première lettre + riposte + report) donnent une manche
tendue mais gagnable ; j'ai résolu en 3 et 2 essais. Les listes de tirage sont
saines : `PROMIS`, `PLUTOT`, `LABEL` — des mots que l'on emploie.

**La fin de partie ne donne aucune raison de revenir.** Le voile final affiche
« Vous gagnez », le mot de la dernière manche, le score, et deux boutons :
*Revanche* et *Retour à l'arcade*. Pas de récapitulatif des mots joués, pas du
nombre d'essais, pas de série, pas de « le mot que vous n'avez pas trouvé
était… ». On ne repart avec rien. C'est le défaut que la collection a déjà payé
sur Tartopom : *ce qui manque n'est pas du contenu, c'est un motif de rejouer*.

## C. Stabilité

J'ai essayé de le casser. Il tient bien.

| Épreuve | Résultat |
|---|---|
| Duel complet BO3, 2 contextes, ~40 min cumulées | **0 erreur, 0 avertissement console** |
| F5 en pleine manche | **reprise correcte** par jeton, grille et chrono retrouvés |
| Fermeture de l'onglet adverse | siège gardé 60 s puis forfait — **mais rien à l'écran** (voir B) |
| Double-clic sur « Commencer » | aucune double partie, aucun message d'erreur |
| Spam de « Valider » × 8, ligne incomplète | aucun essai consommé — **mais 8 avis empilés** (voir ci-dessous) |
| Mot inconnu (`MCCUSE`) | refusé, ligne conservée, essai **non** consommé (R22 respecté) |
| Redimensionnement 320 × 720 | pas de débordement, grille lisible |
| Paysage écrasé 844 × 390 | **excellent** — grille à gauche, clavier à droite, rien de rétréci |
| `scrollY` après le geste principal | **0** |
| Production `motustom.tombp.fr` | HTTP 200, 0 erreur, identique au local |

**Le seul vrai défaut de stabilité est l'empilement des avis.** Huit taps sur
« Valider » avec une ligne incomplète produisent **huit bandeaux identiques**
« Il faut 5 lettres », empilés du haut de l'écran jusqu'au milieu de la grille
(`27-mobile-spam-valider.png`). Ils recouvrent la grille, le bouton
« Abandonner » et le bouton « Arcade ». `store.pushNotice` n'a ni
dédoublonnage, ni plafond, ni fusion : chaque appel ajoute une entrée qui vit
3,2 s. Ils sont `pointer-events-none`, donc ils n'interceptent pas le tap — la
leçon de `docs/mobile.md` a bien été apprise — mais ils **aveuglent** le joueur
au moment exact où il s'énerve sur son clavier.

**Détail** : après avoir trouvé le mot, la grille l'affiche **deux fois** — la
ligne jouée, puis la ligne de brouillon que le report remplit intégralement
(`34-riposte-vue-du-vainqueur.png`, `BLAGUE` puis `BLAGUE`). Inoffensif, mais
c'est un doublon qu'aucun plateau ne montrerait.

## D. UI/UX et identité

### Identité actuelle

**Une charte, pas un univers.** Motustom emprunte au plateau télévisé français de
la fin des années quatre-vingt-dix — bleu de nuit, lettres massives en Archivo
Black, case rouge et rond jaune — et s'arrête là. Le décor est un dégradé radial
plus une trame de balayage à 3,5 % d'opacité qu'il faut chercher pour la voir. La
matière est absente : rien n'a d'épaisseur, de reflet, de mécanique. L'époque est
citée, pas incarnée.

Ce qui est **juste** et doit survivre : le choix de la **forme** contre la
couleur seule — case pleine pour « bien placée », **rond évidé** pour « présente
ailleurs » —, tenu jusque dans la silhouette de l'adversaire où le rond devient
un anneau. C'est du bon design, et ça sauve un homme sur douze.

Ce qui **manque** : tout le mouvement. Un retournement de 420 ms, une secousse de
320 ms, une pulsation de curseur. C'est tout. Le fond ne bouge jamais — décision
assumée en commentaire, et défendable — mais rien d'autre ne bouge non plus.
Aucun son. Aucune transition entre les écrans : on passe de l'accueil au salon au
duel par remplacement sec.

**Cohérence entre écrans** : bonne sur la palette, faible sur la structure.
L'accueil est une longue colonne défilante ; le duel est un écran fixe en trois
bandes. Le passage de l'un à l'autre ne raconte rien.

**Mobile, les trois lois.**
1. *Ce qui sert à décider reste visible* — **respectée sur le duel** : la grille
   se calcule en `cqi`/`cqh` dans un conteneur de requête, le clavier ne passe
   jamais sous le pli, rien ne bouge pendant la frappe. C'est du très bon travail.
   **Violée sur l'accueil** : 1 464 px pour 844 de fenêtre, le bouton d'action à
   un écran et demi sous le pli. Et sur le bureau aussi : à 1280 × 800, le bas du
   bouton « Ouvrir la table » est à **y = 1067**, soit 267 px sous le pli.
2. *44 px* — respectée partout **sauf le clavier** : 26 touches à 33 × 44 px à
   390 de large, 26 × 44 à 320. L'écart est assumé en commentaire (« dix touches
   sur une rangée de 390 px font 33 px chacune, exactement comme le clavier natif
   du téléphone »), et l'argument tient à 390. À 320 px il ne tient plus, et il
   n'est pas discuté.
3. *Ce qu'on consulte se replie* — **violée**. L'en-tête du duel passe à la ligne
   au téléphone et occupe ~190 px sur 844, soit **22 % de l'écran**, pour un
   score, un numéro de manche, un chronomètre, un lien « Arcade » et un bouton
   « Abandonner ». Deux sorties de jeu, en gros et en haut, sur un écran où le
   seul geste utile est de taper des lettres. Et « Abandonner » est, en volume
   visuel, **l'élément le plus proéminent de tout l'écran de duel**.

**La silhouette de l'adversaire est illisible au téléphone.** C'est la seule
chose qui distingue Motustom d'un Motus solitaire, et le commentaire de
`Shadow.tsx` la défend justement (« on y lit tout ce qui compte […] et rien de ce
qui se copie »). En version couchée, ses cases font **6 px de côté fixes**. Sur
la capture 24 le damier de Bob se lit comme une texture décorative ; on ne
distingue ni les colonnes, ni le nombre de rouges, ni la progression. On ne peut
donc pas faire ce que le jeu demande — surveiller l'adversaire d'un coup d'œil.
Sur écran large, la version dépliée est en revanche parfaitement lisible.

**Densité et espace perdu, sur bureau.** À 1280 × 800, la grille occupe une
colonne à gauche, la silhouette un timbre en haut à droite, et environ un tiers
de l'écran reste vide entre les deux et sous la silhouette. Le clavier virtuel,
lui, est étiré sur toute la largeur : des touches de 100 px sur une machine où
l'on tape au clavier physique. La mise en page ne fait aucun cas de la place
qu'elle a.

**Notes.**

- **Caractère : 5/10.** Le vocabulaire des marques est irréprochable et la
  palette est juste, mais il n'y a ni matière, ni son, ni mouvement, ni récit.
  On reconnaît la référence sans jamais y être. C'est propre et c'est éteint.
- **Clarté : 7/10.** On sait taper en quinze secondes et lire sa grille en cinq.
  Les trois points retirés sont trois états que l'écran connaît et ne dit pas :
  la riposte, le nombre d'essais réel pendant la riposte, et la présence de
  l'adversaire.

### Direction proposée

#### Le concept, en une phrase

> **« Le plateau, à 20 h 05 »** — non pas la télévision vue du canapé, mais le
> plateau vu du plateau : un mur de **volets mécaniques** en acier émaillé, dans
> le noir d'un studio, où chaque lettre arrive en claquant et où chaque bonne
> réponse **allume une ampoule**.

Le geste central du jeu — une lettre qui se retourne — devient un **objet
physique** : le tableau à volets (split-flap) des gares et des plateaux télé.
C'est une matière, une époque et un son en un seul choix, et c'est le seul
mécanisme qui rende audible et visible exactement ce que le jeu fait déjà. Le
plateau télé de Motus reste la référence, mais on cesse de la citer : on la
fabrique.

#### Palette

| Rôle | Hex | Emploi |
|---|---|---|
| Noir de studio | `#0A1230` | le fond, les coulisses, hors du tableau |
| Bleu d'antenne | `#132A6B` | le châssis du tableau, les cartes, le repos |
| Rouge d'enseigne | `#E0332B` | **bien placée** — une ampoule allumée, pas un aplat |
| Jaune d'ampoule | `#F5C518` | **présente ailleurs** — l'anneau, et les liens |
| Blanc de projecteur | `#F2EFE6` | les lettres, légèrement crème et non bleuté |
| *(métal)* Acier brossé | `#8A93A8` | l'arête des volets, les séparations, l'inactif |

Le rouge et le jaune ne bougent pas : ce sont les deux mots du vocabulaire, ils
sont acquis. Ce qui change est le blanc (crème plutôt que bleuté, c'est ce qui
donne l'émail) et l'ajout d'un **métal**, qui est ce qui manque aujourd'hui pour
que quelque chose ait une épaisseur.

#### Typographie (Google Fonts)

- **Oswald** 600 pour les lettres du tableau — condensée, mécanique, taillée
  pour un volet ; elle tient à 80 px comme à 10 px, ce dont la silhouette a
  besoin ;
- **Archivo Black** conservée pour le logo et les verdicts — elle est déjà juste,
  et c'est l'enseigne du jeu ;
- **Archivo Variable** conservée pour l'interface.

#### Huit gestes signature

1. **Le volet.** Une case validée ne se retourne pas d'un bloc : elle **fait
   défiler trois à quatre glyphes intermédiaires** avant de s'arrêter, avec un
   *clac* sec. Le décalage de 70 ms par colonne existe déjà — on le garde, il est
   juste. C'est la signature du jeu, et elle est audible.
2. **L'ampoule.** La case « bien placée » ne change pas de fond : elle
   **s'allume**. Amorce blanche de 60 ms, halo qui déborde du cadre, puis rouge
   stable. On voit la lumière avant de lire la lettre.
3. **Le rond qui se trace.** Le jaune « ailleurs » se dessine par
   `stroke-dashoffset` en 220 ms au lieu d'apparaître — l'anneau se referme.
4. **La barre de riposte.** Quand l'adversaire trouve, une **bande rouge traverse
   l'écran du riposteur** : « RIPOSTE — UN SEUL ESSAI ». Le compteur bascule de
   « 6 essais » à « **1 essai** », le chronomètre monte au centre en grand, et le
   clavier se rétracte de 8 px puis revient. *Ceci corrige le défaut P0-1 par le
   mouvement : le moment le plus dramatique du jeu cesse d'être une ligne de
   statut.*
5. **Le battement de l'adversaire.** Chaque marque qu'il pose fait **pulser** sa
   case dans la silhouette, avec un tic sourd qui **monte d'un demi-ton par
   rouge placé**. On entend l'autre approcher sans quitter sa grille des yeux —
   c'est la promesse du jeu, rendue par le son.
6. **Le retournement du plateau.** Plus de voile centré : à la fin d'une manche,
   **toute la grille pivote sur son axe** (`rotateY`) et présente au dos le mot
   en grand avec sa définition, la grille restant en vis-à-vis. On apprend en
   regardant ce qu'on a écrit, pas en le cachant.
7. **Les ampoules de loge.** Le score n'est plus « 2 – 0 » mais deux rangées
   d'ampoules de miroir de loge, une par manche gagnée, qui s'allument avec le
   même flash que la case rouge.
8. **Le noir de studio.** Entre deux manches, le plateau **s'éteint 300 ms**
   avant que les volets ne repartent. C'est ce qui donne le tempo — et cela
   remplace les 4 500 ms d'attente muette actuelles, qu'on ramène à ~2 000.

#### Ce qu'il faut changer de la structure des écrans

- **Accueil** — tenir dans un écran, partout. L'affiche en haut, le pseudo, les
  deux onglets, et les réglages **repliés** derrière « Régler la table » (ouverts
  par défaut sur bureau seulement). Le bouton d'action collé en bas, toujours
  visible. Aujourd'hui il est 267 px sous le pli sur bureau et 620 px sous le pli
  au téléphone.
- **Duel, en-tête** — **une seule ligne**, partout. Ampoules de score à gauche,
  chronomètre au centre (c'est lui qu'on regarde), et les deux sorties repliées
  derrière un unique bouton « ⋯ ». Récupère ~120 px sur 844 au téléphone, et
  retire du duel le bouton « Abandonner » qui en est aujourd'hui l'élément le
  plus voyant.
- **Duel, silhouette** — passer d'un timbre de 6 px à une **colonne verticale
  pleine hauteur** contre le bord de l'écran, au téléphone comme sur bureau :
  une case de 14 à 18 px, les rouges et les anneaux lisibles d'un coup d'œil.
  C'est le seul élément dont l'agrandissement se justifie par la loi 1.
- **Duel, bureau** — cesser d'étirer le clavier sur 1280 px. Grille centrée,
  silhouette en colonne à droite à la même hauteur, clavier ramené à ~720 px et
  discret (sur bureau, il est un pense-bête, pas une commande).
- **Fin de partie** — un **récapitulatif** : les mots de chaque manche, en
  combien d'essais chacun, et surtout **le mot qu'on n'a pas trouvé, avec sa
  définition**. Plus une série (« 3 duels gagnés d'affilée ») conservée en
  `localStorage`. C'est la raison de revenir, et elle manque entièrement.
- **Avis** — un seul à la fois, **fusionné** s'il se répète, avec un compteur
  « ×3 ». Jamais huit.

---

## Liste des défauts, triés par gravité

| Gravité | Axe | Défaut | Où | Constaté par |
|---|---|---|---|---|
| **P0** | B | **La riposte est muette pour le riposteur** : rien ne lui dit qu'il y entre, ni qu'il n'a qu'un essai. La phrase « Dernier essai pour égaliser. » s'affiche chez l'**autre** joueur. | `screens/Duel.tsx:110-118` (`shadowStatus` décrit l'adversaire) | Capture `33-riposte-vue-du-riposteur-mobile.png` + relevé texte de l'écran |
| **P0** | B/A | **Le compteur ment pendant la riposte** : « 6 essais restants » quand il en reste un. `triesLeft` est affiché sans tenir compte de `round.phase`. | `screens/Duel.tsx:224-228` | Même capture : Bob à 0 essai joué, phase `riposte` |
| **P0** | A | **`payload.events` n'est lu nulle part dans le client.** Les 7 évènements du moteur sont calculés, filtrés par destinataire et transmis à chaque `sync`, puis jetés. Aucun point d'accroche pour un son, une annonce, une réaction. | `App.tsx:39-41` ; grep `events` dans `packages/client/src` | Lecture de code + grep |
| **P1** | B/A | **`connected` et `disconnectedUntil` jamais lus** : un adversaire qui ferme son onglet reste affiché normalement 60 s, puis la partie tombe par forfait sans explication. | `protocol.ts:71-79` produit, aucun écran ne consomme | Onglet de Bob fermé, écran d'Alice inchangé à +8 s (`31-…`) |
| **P1** | C/D | **Les avis s'empilent sans plafond ni dédoublonnage** : 8 taps = 8 bandeaux identiques couvrant la grille et les deux sorties. | `lib/store.ts:pushNotice` (aucune fusion) | Capture `27-mobile-spam-valider.png` |
| **P1** | B/D | **Le voile de fin de manche couvre la grille** au moment où l'on révèle le mot ; 4,5 s sans compte à rebours ni moyen d'abréger. | `screens/Duel.tsx` (voile centré) ; `rooms.ts:BETWEEN_ROUNDS_MS` | Capture `11-fin-de-manche-1.png` |
| **P1** | D | **La silhouette de l'adversaire est illisible au téléphone** (cases de 6 px fixes) — or c'est la seule chose qui distingue ce jeu d'un Motus solo. | `components/Shadow.tsx` (`cell="6px"`) | Captures `24-…`, `27-…`, `30-…` |
| **P1** | A | **Aucune alternative textuelle au marquage, aucun `aria-live`.** Un lecteur d'écran lit les lettres sans les marques, et n'annonce ni les refus, ni le verdict de manche. | `components/Grid.tsx` (cases sans `aria`) ; grep `aria-live` = 0 | Lecture de code + grep |
| **P1** | B/D | **Aucun son, aucune vibration**, sur un jeu de vitesse en duel. | grep `Audio|AudioContext|vibrate` = 0 | grep |
| **P1** | A | **`npm test` n'exécute pas les tests du serveur** (7 tests, 250 l.) — le paquet qui fait autorité est hors du filet. | `package.json:scripts.test` | Exécution : 104 tests via `npm test`, 111 en ajoutant le serveur à la main |
| **P1** | A | **La traduction état → affichage n'est testée par rien** : 4 tests client, tous sur le routeur. Aucun sur `Grid`, `Shadow`, `Duel`, `store.applySync`. | `packages/client/src` | `vitest run` : 1 fichier, 4 tests |
| **P1** | B | **Aucune raison de revenir** : la fin de partie n'offre ni récapitulatif des mots, ni nombre d'essais, ni série, ni définition du mot manqué. | `screens/Duel.tsx` (voile final) | Capture `16-fin-de-partie-ou-manche-2.png` |
| **P1** | D | **Le bouton d'action est sous le pli sur les deux plateformes** : bas du bouton à y=1067 pour 800 de fenêtre (bureau), page de 1464 px pour 844 (téléphone). | `screens/Home.tsx` (colonne dépliée) | Mesuré (`hauteurs.mjs`) |
| **P2** | D | **En-tête du duel : ~190 px sur 844 au téléphone** (22 % de l'écran), passe à la ligne, et « Abandonner » y est l'élément le plus proéminent de l'écran. | `screens/Duel.tsx:130-160` | Captures `24-…`, `33-…` |
| **P2** | D | **Touches à 33 × 44 px** (390 de large) et **26 × 44** (320) — écart assumé en commentaire à 390, non discuté à 320 ; « ⌫ » tombe à 43 px. | `styles.css:.touche` | Mesure `getBoundingClientRect()` sur l'écran de duel |
| **P2** | A | **~900 lignes de second transport dormant** (canal natif + Durable Object) : éteint par défaut, **hors du `typecheck` racine**, zéro test. | `channel.ts`, `transport.ts`, `channel-io.ts`, `ws-node.ts`, `smoke-ws.ts`, `packages/worker` | `wc -l` + lecture de `app.ts:44` + `package.json:scripts.typecheck` |
| **P2** | A | **Le proxy Vite vise `localhost:3006` en dur** alors que le serveur lit `PORT` : changer de port casse le développement en silence. | `packages/client/vite.config.ts` vs `server/src/index.ts:8` | Lecture de code (m'a obligé à auditer sur la build) |
| **P2** | D | **Disposition bureau déséquilibrée** : ~1/3 de l'écran vide, clavier virtuel étiré sur 1280 px avec des touches de 100 px là où l'on tape au clavier physique. | `screens/Duel.tsx` | Capture `07-duel-ouverture.png` |
| **P2** | A | **L'évènement `notice` du protocole n'est jamais émis** par le serveur, alors que le client l'écoute. | `protocol.ts:ServerToClientEvents` ; grep `emit('notice')` = 0 | grep |
| **P3** | B | Après avoir trouvé, la grille affiche le mot **deux fois** (ligne jouée + report dans la ligne de brouillon). | `components/Grid.tsx` (ligne de brouillon rendue tant que `rows.length < tries`) | Capture `34-riposte-vue-du-vainqueur.png` |
| **P3** | D | « manche 1 · **au meilleur des 1** » quand l'option vaut une seule manche — l'accueil dit « Une seule », le duel non. | `screens/Duel.tsx:141` | Relevé texte de l'écran de duel |
| **P3** | A | Sous-ensemble de police **vietnamien** (13 Ko) embarqué pour un jeu en cinq langues européennes. | `dist/assets/archivo-vietnamese-*.woff2` | `ls dist/assets` |
| **P3** | D | Le report des trouvailles ne se distingue d'une lettre tapée que par `opacity: 0.4` — aucune différence de forme ni de couleur. | `components/Grid.tsx:110` | Lecture de code ; m'a fait écrire un scraper faux |

---

## Ce qu'il ne faut PAS casser

1. **Le vocabulaire des marques** : case **pleine** rouge / **rond évidé** jaune.
   La distinction est de *forme* avant d'être de couleur, elle est tenue partout,
   jusque dans la silhouette où le rond devient un anneau. C'est la meilleure
   décision de design du jeu.
2. **L'étanchéité du secret**, aux trois niveaux : `viewFor` qui ne révèle le mot
   qu'à la fin, `eventFor` qui ampute `guessed` pour l'adversaire, et l'alias
   `client.ts` qui laisse les 5 Mo de dictionnaire hors du bundle. Chaque niveau
   est nécessaire, aucun n'est redondant. Une refonte du client qui repasserait
   par `index.ts` remettrait les réponses dans la page.
3. **Les deux listes par langue** — large pour ce qu'on accepte, étroite pour ce
   qu'on tire — et le test qui vérifie sur les 25 couples que tout mot tirable
   est acceptable. C'est l'invariant qui empêche la pire faute d'un jeu de
   lettres.
4. **La grille en conteneur de requête** (`.grille-zone` en `container-type: size`,
   case = `min(cqi, cqh)`). Aucun JavaScript ne mesure, rien ne saute quand la
   barre d'adresse se replie, et le clavier ne passe jamais sous le pli. C'est ce
   qui rend le jeu jouable au téléphone.
5. **Le paysage écrasé** (`@media (orientation: landscape) and (max-height: 560px)`) :
   grille à gauche, clavier à droite, rien de rétréci. C'est le meilleur écran du
   jeu, et il est le fruit d'un refus explicite de « réduire jusqu'à ce que ça
   rentre ».
6. **Les lettres exclues restent tapables** sur le clavier : elles s'effacent, ne
   se désactivent pas. Un clavier qui empêcherait de tester une lettre déciderait
   à la place du joueur.
7. **Les refus qui ne coûtent pas d'essai** (R22, R23), et la ligne conservée
   après un refus pour qu'on la corrige — sauf « déjà proposé », où elle se vide.
   Le détail est juste et il est testé.
8. **Le chronomètre calé sur l'horloge du serveur** (`clockOffset = serverNow -
   Date.now()`), et l'intervalle qui n'existe que tant qu'une échéance court.
9. **La prose du code.** Chaque fichier explique *pourquoi*, avec l'erreur qu'il
   évite. `mark.ts` et `views.ts` sont des documents autant que du code. C'est un
   actif : ne pas le perdre dans une réécriture d'écran.

---

## Captures

Toutes dans `captures/`, produites par `duel.mjs`, `mobile-stress.mjs`,
`riposte.mjs` et `hauteurs.mjs` (dans ce dossier).

| Fichier | Ce qu'elle montre |
|---|---|
| `01-accueil-bureau.png` | L'accueil à 1280 × 800 : l'affiche, le pseudo, les réglages dépliés — et le bouton d'action déjà hors champ |
| `02-accueil-options-depliees.png` | Les six groupes de réglages, langue et longueur en tête |
| `03-salon-hote-seul.png` | Le salon avant l'arrivée de l'invité, code de table en grand |
| `04-accueil-lien-invitation.png` | Ce que voit l'invité en ouvrant `#/t/CODE` : onglet « Rejoindre » présélectionné |
| `05-salon-complet.png` | Le salon à deux — cadrage bas, la liste des joueurs est au-dessus du pli |
| `06-salon-vu-par-invite.png` | Les réglages en lecture seule côté invité |
| `07-duel-ouverture.png` | Le duel sur bureau : grille à gauche, silhouette en haut à droite, un tiers d'écran vide |
| `08-duel-ouverture-bob.png` | Le même instant vu du second siège |
| `09/14-manche{1,2}-apres-1er-essai.png` | La ligne retournée, le clavier qui se teinte |
| `10/15-manche{1,2}-bob-voit-la-silhouette.png` | La silhouette d'Alice vue par Bob, et un refus « pas dans le dictionnaire » |
| `11-fin-de-manche-1.png` | **Le voile de fin de manche par-dessus la grille** — le mot révélé, la leçon cachée |
| `12-fin-de-manche-1-bob.png` | Le même verdict côté perdant |
| `13-manche-2-ouverte.png` | La manche suivante, grille remise à zéro, score conservé |
| `16-fin-de-partie-ou-manche-2.png` | **La fin de partie** : « Vous gagnez », Revanche / Arcade, et rien à emporter |
| `17-fin-de-partie-bob.png` | La fin de partie côté perdant |
| `21-mobile-accueil.png` | L'accueil à 390 × 844 : 1 464 px de haut |
| `22-mobile-accueil-anglais-5-lettres.png` | Le réglage d'une table en anglais, 5 lettres, une manche |
| `23-mobile-salon.png` | Le salon au téléphone |
| `24-mobile-duel-anglais.png` | **Le duel au téléphone** : en-tête sur deux lignes (~190 px), silhouette réduite à un damier de 6 px |
| `25-mobile-duel-ligne-en-cours.png` | La ligne en cours de frappe au doigt, curseur qui pulse |
| `26-mobile-duel-apres-validation.png` | Après validation tactile — `scrollY` reste à 0 |
| `27-mobile-spam-valider.png` | **Huit avis empilés** couvrant la grille, « Arcade » et « Abandonner » |
| `28-mobile-apres-F5.png` | Reprise réussie après rechargement en pleine manche |
| `29-mobile-320px.png` | 320 × 720 : pas de débordement, touches à 26 px |
| `30-mobile-paysage-844x390.png` | **Le paysage écrasé** — le meilleur écran du jeu |
| `31-mobile-adversaire-parti-8s.png` | Huit secondes après la fermeture de l'onglet adverse : **rien n'a changé** |
| `32-production-accueil.png` | `motustom.tombp.fr` — vivant, à jour, 0 erreur console |
| `33-riposte-vue-du-riposteur-mobile.png` | **Le défaut P0** : l'écran de celui à qui la riposte est ouverte, « 6 essais restants » et pas un mot sur la riposte |
| `34-riposte-vue-du-vainqueur.png` | Le même instant chez celui qui a trouvé : c'est *lui* qui lit « Dernier essai pour égaliser. » |
| `35-salon-bureau-haut-de-page.png` | Le salon sur bureau, haut de page : « Commencer » est sous le pli |
