# Les règles de Motustom

Numérotées pour être citées : chaque test du moteur porte le numéro de la règle
qu'il vérifie, et chaque décision d'écran peut renvoyer ici plutôt que de
répéter la règle en commentaire.

## 1. Le jeu

- **R1** — Motustom est un duel de deux joueurs. Une table se joue à deux, jamais
  plus : la tension du jeu vient de la course, et une course à six n'est plus une
  course, c'est une file d'attente.
- **R2** — Une partie est une suite de manches. Chaque manche tire **un mot**,
  le même pour les deux joueurs.
- **R3** — Les deux joueurs cherchent **en même temps**, chacun sur sa grille.
  Personne n'attend son tour.
- **R4** — Le premier qui trouve le mot gagne la manche.
- **R5** — La partie se joue au meilleur de N manches (R60). Le premier à
  remporter la majorité l'emporte.

## 2. Le mot

- **R10** — Le mot est tiré parmi les mots **fréquents** de la langue choisie, de
  la longueur choisie. Un mot que personne n'emploie ne se devine pas, il
  s'attend.
- **R11** — Le mot ne quitte jamais le serveur avant la fin de la manche. Aucune
  vue de joueur ne le contient, pas même chiffré (R120).
- **R12** — Tous les mots sont écrits sans accent ni cédille, en majuscules. « ÉTÉ »
  et « ETE » sont le même mot. Une lettre occupe une case, et le joueur tape ce
  qu'il voit.
- **R13** — L'allemand « ß » compte pour deux lettres, « SS ». Un mot qui en
  contient change donc de longueur, et se range avec les mots de sa longueur
  dépouillée.

## 3. Proposer un mot

- **R20** — Une proposition doit avoir exactement la longueur du mot cherché.
- **R21** — Une proposition doit exister dans la liste des mots acceptés de la
  langue. Cette liste est **beaucoup plus large** que celle des mots à deviner :
  refuser un mot qui existe est la faute la plus grave d'un jeu de lettres.
- **R22** — Une proposition refusée pour ces deux raisons **ne consomme pas
  d'essai**. Le joueur s'est trompé de touche, il n'a pas joué.
- **R23** — Un joueur ne peut pas proposer deux fois le même mot dans la même
  manche. Cela ne consomme pas d'essai non plus : c'est une étourderie, pas un
  coup.
- **R24** — Chaque joueur dispose du même nombre d'essais (R61). Un joueur qui
  les a tous consommés sans trouver a perdu la manche, mais l'autre continue.

## 4. Le marquage

C'est le cœur du jeu, et la seule partie où l'on se trompe facilement.

- **R30** — Chaque lettre proposée reçoit une des trois marques : **bien placée**,
  **présente ailleurs**, ou **absente**.
- **R31** — On marque d'abord toutes les lettres bien placées.
- **R32** — On marque ensuite, de gauche à droite, les lettres présentes ailleurs
  — mais seulement dans la limite du nombre d'exemplaires **restants** de cette
  lettre dans le mot cherché, une fois retirés ceux déjà consommés par les
  lettres bien placées.
- **R33** — Toute lettre qui n'a pas été marquée aux deux étapes précédentes est
  absente.
- **R34** — Conséquence de R32, celle qu'on oublie : proposer « ELLES » contre
  « SOLDE » ne marque qu'un seul « E » présent, pas deux, parce que le mot
  cherché n'a qu'un « E ». Un jeu qui en marque deux ment au joueur.

## 5. La course

- **R40** — Dès qu'un joueur trouve, la manche s'arrête et il la remporte.
- **R41** — Sauf si la riposte est active (R63) : l'adversaire a alors droit à
  **un dernier essai**. S'il trouve aussi, la manche est nulle et ne compte pour
  personne.
- **R42** — Si les deux joueurs épuisent leurs essais sans trouver, la manche est
  nulle. Le mot est révélé aux deux.
- **R43** — Une manche nulle ne rapporte de point à personne, et la partie
  continue. Une partie peut donc dépasser son nombre de manches annoncé.
- **R45** — Une partie ne peut pas durer indéfiniment sur des manches nulles :
  passé trois fois le nombre de manches annoncé, le joueur qui mène l'emporte,
  et l'égalité parfaite est déclarée nulle.
- **R44** — Chaque joueur voit la grille de l'autre **en silhouette** : les
  couleurs des marques, jamais les lettres. On sait que l'adversaire avance, on
  ne sait pas avec quoi. C'est ce qui rend la course jouable sans la rendre
  copiable.

## 6. Les aides

- **R50** — **Première lettre donnée** (R62) : la grille commence avec la
  première lettre du mot inscrite, et toute proposition doit commencer par elle.
  C'est la règle du Motus télévisé, et elle change beaucoup le jeu.
- **R51** — **Report des trouvailles** (R64) : les lettres bien placées trouvées
  restent inscrites dans la ligne suivante, comme sur le plateau télévisé. Elles
  n'imposent rien : le joueur peut les effacer et proposer autre chose.
- **R52** — Aucune aide ne désigne un mot. Le jeu ne suggère jamais de
  proposition, ne classe pas les candidats et n'affiche pas combien il en reste.

## 7. Les options de table

Fixées par l'hôte à la création, modifiables tant que la partie n'a pas commencé.

- **R60** — **Manches** : 1, 3, 5 ou 7. Défaut 3.
- **R61** — **Essais** : de 4 à 8. Défaut 6.
- **R62** — **Première lettre donnée** : oui ou non. Défaut oui.
- **R63** — **Riposte** : oui ou non. Défaut oui.
- **R64** — **Report des trouvailles** : oui ou non. Défaut oui.
- **R65** — **Langue** : français, anglais, espagnol, italien, allemand. Défaut
  français.
- **R66** — **Longueur** : de 5 à 9, ou « varie » — dans ce cas chaque manche
  tire une longueur au sort. Défaut 6.
- **R67** — **Chronomètre** : temps par manche et par joueur, de 30 à 180
  secondes, ou aucun. Défaut 90 secondes. Le temps ne court que pendant la
  manche, et il est individuel : chacun consomme le sien.
- **R68** — Une option inconnue ou mal formée retombe sur son défaut. Une table
  ne doit jamais échouer à se créer à cause d'une option.

## 8. Le temps et l'absence

- **R70** — Un joueur qui épuise son chronomètre ne peut plus proposer : ses
  essais restants sont perdus, exactement comme s'il les avait consommés.
- **R71** — Si les deux chronomètres sont épuisés, la manche est nulle (R42).
- **R72** — Un joueur déconnecté garde sa place pendant soixante secondes. Son
  chronomètre continue de courir : le jeu ne s'arrête pas parce qu'un onglet
  s'est fermé.
- **R73** — Passé ce délai, la partie est abandonnée et l'adversaire la remporte.
  Un duel n'a pas de suppléant : remplacer un joueur par un robot en cours de
  partie fausserait le score.

## 9. Le serveur fait autorité

- **R120** — Le mot cherché n'est jamais envoyé à un client avant la fin de la
  manche. Le marquage est calculé par le serveur ; le client ne peut pas le
  recalculer, il n'a pas de quoi.
- **R121** — Le dictionnaire vit sur le serveur. L'embarquer dans le client
  livrerait la liste des candidats avec la page.
- **R130** — `applyAction` ne modifie jamais l'état reçu : elle en construit un
  nouveau.
- **R131** — Le serveur vérifie qui agit. Un joueur ne peut jouer que pour
  lui-même.
- **R132** — Le tirage du mot appartient au moteur, par son générateur injecté.
  Une partie rejouée avec la même graine donne les mêmes mots.
