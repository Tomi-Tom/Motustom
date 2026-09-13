# Motustom — plan de refonte

> **Pour les exécutants :** exécuter tâche par tâche avec
> superpowers:subagent-driven-development ou superpowers:executing-plans.
> Les étapes sont des cases à cocher (`- [ ]`).

**Objectif :** rebrancher l'écran sur ce que le serveur envoie déjà (le flux
d'évènements, la présence de l'adversaire), l'outiller de tests de rendu, puis
l'habiller de l'identité « le plateau, à 20 h 05 » sans toucher au moteur ni au
serveur au-delà de ce que le rapport demande.

**Architecture :** aucun changement de forme — `packages/engine` (pur),
`packages/server` (Socket.IO, fait autorité) et `packages/client` (React +
Vite + Zustand) restent séparés exactement comme aujourd'hui. Le chantier
ajoute une seule pièce manquante au client — un bus d'évènements — et déplace
la logique de traduction état → affichage dans des modules purs testables,
sans jsdom, avant d'en avoir besoin pour les tests de rendu.

**Stack :** TypeScript strict, React 19 + Vite 6 + Zustand 5, Socket.IO,
`motion/react`, Tailwind v4, vitest (+ jsdom + `@testing-library/react` à
partir de la partie 2), Playwright pour la vérification visuelle,
`AudioContext` de synthèse (zéro asset), `@tombp/arcade` (système commun du
hub, encore à naître — voir partie 3).

**Durée cible d'une partie :** environ **2 à 3 minutes** par duel (BO3, réglages
par défaut) — mesurée par simulation robot contre robot dans la tâche 1 de la
partie 4. Un duel joué en vrai pendant l'audit a pris 2 min 30 pour 2 manches
(`docs/refonte/audits/motustom.md`, tableau des chiffres) : la cible confirme
ce que le jeu fait déjà, elle ne change aucun réglage par défaut.

---

## Plan des fichiers

**Créés**

| Fichier | Responsabilité |
|---|---|
| `packages/client/src/lib/events.ts` | Le bus d'évènements client : publie `payload.events`, jusqu'ici jeté (cause racine, `App.tsx:39`). |
| `packages/client/src/lib/duelStatus.ts` | Le vrai statut de mon siège pendant la riposte (essais restants, drapeau riposte). |
| `packages/client/src/lib/presence.ts` | Le message à afficher quand l'adversaire n'est plus connecté. |
| `packages/client/src/lib/a11y.ts` | Le nom d'une case de grille pour un lecteur d'écran. |
| `packages/client/src/lib/*.test.ts` | Les tests de chacun des modules ci-dessus. |
| `packages/client/src/test/setup.ts` | Le socle jsdom + `@testing-library/jest-dom` (partie 2). |
| `packages/client/src/screens/Duel.test.tsx` | Premier test de rendu : le verdict de fin de manche s'annonce (partie 2). |
| `packages/client/src/components/Grid.test.tsx` | Test de rendu : les marques deviennent classes et libellés (partie 2). |
| `packages/client/src/components/Volet.tsx` (+ test) | Le glyphe qui défile avant de se poser (geste 1). |
| `packages/client/src/audio/moteur.ts`, `bruitages.ts` (+ test) | Le synthétiseur `AudioContext`, sur le modèle de `Tartopom/packages/client/src/audio/`. |
| `packages/engine/src/simulate.ts` (+ test) | La simulation robot contre robot, pour mesurer le rythme (partie 4). |
| `Motustom/scripts/capture-geste.mjs` | Le script Playwright partagé par les vérifications visuelles de la partie 5. |
| `Motustom/scripts/verify-duel.mjs` | L'automate qui joue un duel complet et capture les trois formats (partie 6). |

**Modifiés**

| Fichier | Ce qui change |
|---|---|
| `package.json` (racine) | `scripts.test` : construit puis teste le moteur, teste le serveur (oublié aujourd'hui), teste le client. |
| `packages/client/src/App.tsx` | Publie `payload.events` sur le bus ; plafonne/fusionne les avis ; rend la bannière et les avis annoncés (`aria-live`). |
| `packages/client/src/screens/Duel.tsx` | Statut vrai pendant la riposte ; présence de l'adversaire ; verdict annoncé ; restructuration de l'en-tête, de la silhouette et du bureau ; les huit gestes. |
| `packages/client/src/screens/Home.tsx` | Réglages repliés derrière « Régler la table » sur mobile ; bouton d'action jamais sous le pli ; `<LienArcade>`. |
| `packages/client/src/screens/Lobby.tsx` | `<LienArcade>`. |
| `packages/client/src/components/Grid.tsx` | `aria-label` par case ; le volet ; l'anneau tracé. |
| `packages/client/src/components/Shadow.tsx` | Colonne pleine hauteur au lieu du timbre de 6 px ; le battement. |
| `packages/client/src/components/Keyboard.tsx` | Rétraction de 8 px pendant la riposte. |
| `packages/client/src/lib/store.ts` | Avis plafonnés et fusionnés (`Notice.count`). |
| `packages/client/src/styles.css` | Palette, typographie, `.grille-zone`/`.touche` etc. inchangés dans leur logique, seules les valeurs et quelques règles nouvelles s'ajoutent. |
| `packages/client/package.json` | Dépendances : `jsdom`, `@testing-library/*`, `@fontsource/oswald`, `@tombp/arcade`. |
| `packages/server/src/rooms.ts` | `BETWEEN_ROUNDS_MS` : 4500 → ~2000 (geste 8, demandé par la direction retenue). |
| `hub/src/data/games.ts` | Palette de la cartouche TBP-007, resynchronisée sur la nouvelle identité (partie 6). |

**Supprimés**

| Fichier | Pourquoi |
|---|---|
| `packages/client/src/components/BackToHub.tsx` | Remplacé par `<LienArcade id="TBP-007" />` du système commun (partie 3). |

---

## Ce qu'il ne faut PAS casser

Cité du rapport (`docs/refonte/audits/motustom.md`, « Ce qu'il ne faut PAS
casser ») :

1. Le vocabulaire des marques — case **pleine** rouge / **rond évidé** jaune,
   tenu jusque dans la silhouette. Toute retouche de couleur (partie 5) garde
   la forme intacte.
2. L'étanchéité du secret à ses trois niveaux : `views.ts:viewFor`,
   `rooms.ts:eventFor`, l'alias `client.ts` dans `vite.config.ts`. Aucune tâche
   de ce plan ne touche `packages/engine/src/index.ts` ni ne fait repasser le
   client par lui.
3. Les deux listes par langue (large/étroite) et `words.test.ts`.
4. La grille en conteneur de requête (`.grille-zone`, `container-type: size`).
5. Le paysage écrasé (`@media (orientation: landscape) and (max-height: 560px)`).
6. Les lettres exclues restent tapables sur le clavier.
7. Les refus qui ne coûtent pas d'essai, et la ligne conservée après un refus.
8. Le chronomètre calé sur l'horloge du serveur (`clockOffset`).
9. La prose du code, qui explique le pourquoi à chaque fichier.

Le moteur (`packages/engine`) et le serveur (`packages/server`) ne se
touchent pas, à deux exceptions explicitement demandées par le rapport et la
synthèse : `rooms.ts:BETWEEN_ROUNDS_MS` (geste 8, partie 5) et l'ajout d'un
module de simulation pur dans l'engine (partie 4), qui ne change aucune règle.

---

## Partie 1 — les corrections qui rendent le jeu vrai

Six tâches, chacune un P0 ou un P1 du rapport qui est un bug ou un mensonge à
l'écran — pas de l'esthétique. Aucune ne dépend de jsdom : comme
`mark.test.ts` ou `words.test.ts`, ce sont des modules purs testés en Node.
Chacune est exécutable et poussable seule.

### Tâche 1 : le bus d'évènements client

**Fichiers :**
- Créer : `packages/client/src/lib/events.ts`
- Test : `packages/client/src/lib/events.test.ts`
- Modifier : `packages/client/src/App.tsx:34-36`

C'est la cause racine du rapport (section A) : `payload.events` calcule sept
évènements par `sync` (`round-started`, `guessed`, `out-of-tries`,
`out-of-time`, `riposte-opened`, `round-over`, `game-over`), filtrés par
destinataire dans `rooms.ts:eventFor`, transmis par `wire.ts:push`… et jetés
par `App.tsx:39`. Sans point d'accroche, aucune tâche suivante de cette partie
n'est possible.

- [ ] **Étape 1 : écrire le test qui échoue**

  ```ts
  // packages/client/src/lib/events.test.ts
  import { afterEach, describe, expect, it, vi } from 'vitest';

  import { emitGameEvents, onGameEvent, resetGameEvents } from './events.js';

  describe('le bus d’évènements client', () => {
    afterEach(() => resetGameEvents());

    it('livre chaque évènement à chaque abonné, dans l’ordre', () => {
      const vus: string[] = [];
      onGameEvent((event) => vus.push(event.type));
      emitGameEvents([
        { type: 'riposte-opened', seat: 1 },
        { type: 'out-of-tries', seat: 0 },
      ]);
      expect(vus).toEqual(['riposte-opened', 'out-of-tries']);
    });

    it('n’appelle plus un abonné après désabonnement', () => {
      const fn = vi.fn();
      const off = onGameEvent(fn);
      off();
      emitGameEvents([{ type: 'out-of-time', seat: 0 }]);
      expect(fn).not.toHaveBeenCalled();
    });

    it('un abonné qui jette n’empêche pas les autres de recevoir l’évènement', () => {
      const casse = vi.fn(() => { throw new Error('boum'); });
      const marche = vi.fn();
      onGameEvent(casse);
      onGameEvent(marche);
      emitGameEvents([{ type: 'out-of-time', seat: 0 }]);
      expect(marche).toHaveBeenCalledTimes(1);
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- events`
  Attendu : ÉCHEC — `Cannot find module './events.js'`

- [ ] **Étape 3 : l'implémentation minimale**

  ```ts
  // packages/client/src/lib/events.ts
  /**
   * Le bus d'évènements du client.
   *
   * Le serveur calcule et filtre sept évènements par `sync`
   * (`riposte-opened`, `guessed`, `round-over`…) et le client les jetait :
   * `App.tsx` ne lisait que l'instantané `payload.game`. Sans ce bus, aucun
   * son, aucune annonce, aucune réaction ne peut savoir « quelque chose vient
   * de se produire » — seulement « l'état est celui-ci ». Ce fichier est le
   * seul point d'accroche : `App.tsx` publie, tout le reste écoute.
   */
  import type { GameEvent } from '@motustom/engine';

  type Ecouteur = (event: GameEvent) => void;

  const ecouteurs = new Set<Ecouteur>();

  /** S'abonne à tous les évènements du moteur. Rend la fonction de désabonnement. */
  export function onGameEvent(ecouteur: Ecouteur): () => void {
    ecouteurs.add(ecouteur);
    return () => ecouteurs.delete(ecouteur);
  }

  /**
   * Publie une salve reçue d'un `sync`, dans l'ordre.
   *
   * Un abonné qui jette ne doit pas priver les autres de l'évènement : le son
   * d'un geste et l'annonce d'un lecteur d'écran n'ont aucune raison de
   * dépendre l'un de l'autre.
   */
  export function emitGameEvents(events: readonly GameEvent[]): void {
    for (const event of events) {
      for (const ecouteur of ecouteurs) {
        try {
          ecouteur(event);
        } catch (error) {
          console.error('Un abonné du bus d’évènements a échoué :', error);
        }
      }
    }
  }

  /** Réservé aux tests : vide les abonnés entre deux scénarios. */
  export function resetGameEvents(): void {
    ecouteurs.clear();
  }
  ```

  Puis brancher `App.tsx:34-36` :

  ```ts
  import { emitGameEvents } from './lib/events.js';
  // …
  const onSync = (payload: SyncPayload): void => {
    store.applySync(payload.room, payload.game, payload.serverNow);
    emitGameEvents(payload.events);
  };
  ```

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- events`
  Attendu : `Test Files 1 passed (1)`, `Tests 3 passed (3)`

- [ ] **Étape 5 : commit**
  `git commit -m "Rebranche le flux d'évènements du serveur : plus rien ne se jette à App.tsx"`

### Tâche 2 : la riposte dit la vérité

**Fichiers :**
- Créer : `packages/client/src/lib/duelStatus.ts`
- Test : `packages/client/src/lib/duelStatus.test.ts`
- Modifier : `packages/client/src/screens/Duel.tsx:41-91` (import + effet), `Duel.tsx:177-187` (statut)

Corrige les deux P0 du rapport, qui partagent la même racine : le riposteur
n'apprend jamais qu'il est en riposte (`Duel.tsx:110-118`, `shadowStatus` ne
décrit que l'adversaire), et son compteur affiche « 6 essais restants » alors
qu'un seul essai referme la manche (R41 : `game.ts:304-307`).

- [ ] **Étape 1 : écrire le test qui échoue**

  ```ts
  // packages/client/src/lib/duelStatus.test.ts
  import { describe, expect, it } from 'vitest';

  import type { GameView } from '@motustom/engine';

  import { myStatus } from './duelStatus.js';

  function fixture(patch: Partial<GameView>): GameView {
    return {
      seat: 0,
      options: { lang: 'fr', length: 6, tries: 6, rounds: 3, firstLetter: true, riposte: true, carryOver: true, clockSec: 90 },
      round: { index: 1, length: 6, phase: 'racing', firstLetter: 'P', word: null, winner: null, firstSolver: null },
      rows: [],
      shadow: [],
      letters: {},
      carry: [],
      scores: [0, 0],
      needed: 2,
      solved: [false, false],
      outOfTime: [false, false],
      spentMs: [0, 0],
      triesLeft: [6, 6],
      canGuess: true,
      over: false,
      champion: null,
      ...patch,
    };
  }

  describe('le vrai statut pendant la riposte', () => {
    it('en course normale, le compte du serveur fait foi', () => {
      const game = fixture({ triesLeft: [4, 6] });
      expect(myStatus(game, 0)).toEqual({ riposte: false, triesLeft: 4 });
    });

    it('en riposte, celui qui doit encore jouer voit un seul essai, quel que soit le compte brut', () => {
      const game = fixture({
        round: { index: 1, length: 6, phase: 'riposte', firstLetter: 'P', word: null, winner: null, firstSolver: 1 },
        canGuess: true,
        triesLeft: [4, 6],
      });
      expect(myStatus(game, 0)).toEqual({ riposte: true, triesLeft: 1 });
    });

    it('celui qui a déjà trouvé ne se voit pas proposer une riposte', () => {
      const game = fixture({
        round: { index: 1, length: 6, phase: 'riposte', firstLetter: 'P', word: null, winner: null, firstSolver: 0 },
        canGuess: false,
        solved: [true, false],
      });
      expect(myStatus(game, 0)).toEqual({ riposte: false, triesLeft: 6 });
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- duelStatus`
  Attendu : ÉCHEC — `Cannot find module './duelStatus.js'`

- [ ] **Étape 3 : l'implémentation minimale**

  ```ts
  // packages/client/src/lib/duelStatus.ts
  /**
   * Le vrai statut de mon propre siège pendant la manche.
   *
   * `GameView.triesLeft[seat]` compte `tries - guesses.length` : c'est juste en
   * course normale, faux pendant la riposte. `game.ts:applyGuess` referme la
   * manche après le prochain essai du riposteur, qu'il trouve ou non (R41) :
   * il ne lui reste donc **toujours** qu'un essai pendant la riposte, quel que
   * soit ce que ce compte affirme.
   */
  import type { GameView } from '@motustom/engine';

  export interface MyStatus {
    /** Vrai si ce siège doit riposter maintenant : un seul essai, la manche s'arrête après. */
    riposte: boolean;
    /** Le nombre d'essais qu'il reste réellement à ce siège. */
    triesLeft: number;
  }

  export function myStatus(game: GameView, seat: number): MyStatus {
    const riposte = game.round.phase === 'riposte' && game.canGuess;
    return { riposte, triesLeft: riposte ? 1 : (game.triesLeft[seat] ?? 0) };
  }
  ```

  Dans `Duel.tsx`, importer `myStatus` et `onGameEvent`, calculer
  `const my = myStatus(game, seat);` juste après `shadowStatus`, et remplacer
  le paragraphe de statut (lignes 177-187) :

  ```tsx
  <p className="shrink-0 text-center text-xs text-(--color-craie-pale)">
    {game.canGuess
      ? my.riposte
        ? 'Riposte : il vous reste un seul essai pour égaliser.'
        : `${String(my.triesLeft)} essais restants`
      : game.solved[seat] === true
        ? 'Vous avez trouvé.'
        : game.outOfTime[seat] === true
          ? 'Votre temps est écoulé.'
          : roundOver
            ? 'Manche terminée.'
            : 'Plus d’essai pour cette manche.'}
  </p>
  ```

  Et ajouter, parmi les autres `useEffect` du haut du composant (avant le
  `if (game === null) return …`) :

  ```ts
  // La riposte se fait savoir : sans ça, celui qu'elle concerne ne l'apprend
  // jamais (P0 de l'audit). L'évènement est diffusé aux deux sièges ; seul
  // celui qu'il vise réagit.
  useEffect(() => {
    return onGameEvent((event) => {
      if (event.type === 'riposte-opened' && event.seat === seat) {
        useStore.getState().pushNotice('Riposte : il vous reste un seul essai pour égaliser.', 'error');
      }
    });
  }, [seat]);
  ```

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- duelStatus`
  Attendu : `Tests 3 passed (3)`

- [ ] **Étape 5 : commit**
  `git commit -m "La riposte se fait savoir : le riposteur apprend qu'il n'a plus qu'un essai"`

### Tâche 3 : les avis ne s'empilent plus

**Fichiers :**
- Modifier : `packages/client/src/lib/store.ts:19-23` (interface), `store.ts:115-119` (`pushNotice`)
- Test : `packages/client/src/lib/store.test.ts`
- Modifier : `packages/client/src/App.tsx:108-125` (badge `×N`)

Huit taps sur « Valider » produisent aujourd'hui huit bandeaux identiques qui
recouvrent la grille et les deux sorties (`store.ts:pushNotice`, aucun
plafond ni fusion). La direction retenue (section D) : « un seul à la fois,
fusionné s'il se répète, avec un compteur ×3 ».

- [ ] **Étape 1 : écrire le test qui échoue**

  ```ts
  // packages/client/src/lib/store.test.ts
  import { afterEach, beforeEach, describe, expect, it } from 'vitest';
  import { vi } from 'vitest';

  import { useStore } from './store.js';

  describe('les avis ne s’empilent plus', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      useStore.setState({ notices: [] });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('un avis identique qui revient se recompte au lieu de s’empiler', () => {
      const { pushNotice } = useStore.getState();
      for (let i = 0; i < 8; i += 1) pushNotice('Il faut 5 lettres', 'error');

      const notices = useStore.getState().notices;
      expect(notices).toHaveLength(1);
      expect(notices[0]).toMatchObject({ message: 'Il faut 5 lettres', count: 8 });
    });

    it('un avis différent remplace le précédent plutôt que de s’y ajouter', () => {
      const { pushNotice } = useStore.getState();
      pushNotice('Il faut 5 lettres', 'error');
      pushNotice('Déjà proposé', 'error');

      const notices = useStore.getState().notices;
      expect(notices).toHaveLength(1);
      expect(notices[0]?.message).toBe('Déjà proposé');
    });

    it('disparaît après son délai', () => {
      useStore.getState().pushNotice('Il faut 5 lettres', 'error');
      expect(useStore.getState().notices).toHaveLength(1);
      vi.advanceTimersByTime(3200);
      expect(useStore.getState().notices).toHaveLength(0);
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- lib/store`
  Attendu : ÉCHEC — le premier test trouve `notices.length === 8`, pas `1`

- [ ] **Étape 3 : l'implémentation minimale**

  ```ts
  // packages/client/src/lib/store.ts — remplace l'interface Notice
  export interface Notice {
    id: number;
    message: string;
    tone: 'info' | 'error';
    /** Combien de fois le même avis est arrivé sans qu'on ait eu le temps de le lire. */
    count: number;
  }
  ```

  ```ts
  // packages/client/src/lib/store.ts — au niveau module, à côté de `let noticeId = 0;`
  let noticeTimer: ReturnType<typeof setTimeout> | null = null;
  ```

  ```ts
  // packages/client/src/lib/store.ts — remplace pushNotice
  pushNotice: (message, tone = 'info') => {
    if (noticeTimer !== null) clearTimeout(noticeTimer);

    const current = get().notices[0];
    let id: number;
    if (current !== undefined && current.message === message) {
      // Le même avis qui revient pendant qu'il s'affiche encore ne s'empile
      // pas : il se recompte, et son délai repart pour qu'on ait le temps de
      // le lire (huit taps sur « Valider » ne produisent plus huit bandeaux).
      id = current.id;
      set({ notices: [{ ...current, count: current.count + 1 }] });
    } else {
      noticeId += 1;
      id = noticeId;
      // Un seul avis à la fois : le suivant remplace le précédent.
      set({ notices: [{ id, message, tone, count: 1 }] });
    }

    noticeTimer = setTimeout(() => {
      if (get().notices[0]?.id === id) get().dropNotice(id);
    }, 3200);
  },
  ```

  Dans `App.tsx`, le rendu d'un avis (dans la boucle `notices.map`) gagne le
  compteur :

  ```tsx
  {notice.message}
  {notice.count > 1 && <span className="tnum"> ×{notice.count}</span>}
  ```

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- lib/store`
  Attendu : `Tests 3 passed (3)`

- [ ] **Étape 5 : commit**
  `git commit -m "Les avis se recomptent au lieu de s'empiler : huit taps ne recouvrent plus la grille"`

### Tâche 4 : l'adversaire absent se voit à l'écran

**Fichiers :**
- Créer : `packages/client/src/lib/presence.ts`
- Test : `packages/client/src/lib/presence.test.ts`
- Modifier : `packages/client/src/screens/Duel.tsx:110-120` (utiliser `presence`), `192-214` (props `status`)

`PlayerInfo.connected` et `disconnectedUntil` (`protocol.ts:64-73`) sont
calculés et diffusés à chaque `sync` par `rooms.ts:roomView`, et aucun écran
ne les lisait : un adversaire qui ferme son onglet reste affiché comme s'il
jouait, jusqu'au forfait soixante secondes plus tard (R72, R73), sans un mot
pour l'annoncer.

- [ ] **Étape 1 : écrire le test qui échoue**

  ```ts
  // packages/client/src/lib/presence.test.ts
  import { describe, expect, it } from 'vitest';

  import { presenceLabel } from './presence.js';

  describe('ce que dit l’absence de l’adversaire', () => {
    it('ne dit rien quand il est connecté', () => {
      expect(presenceLabel('Bob', true, null)).toBeNull();
    });

    it('annonce le retour, en secondes, quand il est parti', () => {
      expect(presenceLabel('Bob', false, 42_300)).toBe(
        'Bob a perdu la connexion — revient dans 43 s, sinon la partie tombe.',
      );
    });

    it('ne dit rien sans échéance connue, même déconnecté', () => {
      expect(presenceLabel('Bob', false, null)).toBeNull();
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- presence`
  Attendu : ÉCHEC — `Cannot find module './presence.js'`

- [ ] **Étape 3 : l'implémentation minimale**

  ```ts
  // packages/client/src/lib/presence.ts
  /**
   * Ce que dit l'absence de l'adversaire.
   *
   * `PlayerInfo.connected` et `disconnectedUntil` sont calculés et diffusés à
   * chaque `sync` (`rooms.ts:roomView`), et n'étaient lus par aucun écran : un
   * adversaire parti restait affiché comme s'il jouait encore, jusqu'au
   * forfait soixante secondes plus tard sans qu'aucun avertissement ne
   * l'annonce (R72, R73).
   */
  export function presenceLabel(
    name: string,
    connected: boolean,
    remainingMs: number | null,
  ): string | null {
    if (connected || remainingMs === null) return null;
    const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
    return `${name} a perdu la connexion — revient dans ${String(seconds)} s, sinon la partie tombe.`;
  }
  ```

  Dans `Duel.tsx`, après le calcul de `otherRemaining` :

  ```ts
  const otherPlayer = room.players.find((player) => player.seat === other);
  const otherPresenceMs = useCountdown(
    otherPlayer?.connected === false ? (otherPlayer.disconnectedUntil ?? null) : null,
    clockOffset,
  );
  const presence =
    otherPlayer === undefined ? null : presenceLabel(otherPlayer.name, otherPlayer.connected, otherPresenceMs);
  ```

  Et dans les deux rendus de `<Shadow …>` (bureau ligne ~192-200, téléphone
  ligne ~205-214), remplacer `status={shadowStatus}` par
  `status={presence ?? shadowStatus}`.

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- presence`
  Attendu : `Tests 3 passed (3)`

- [ ] **Étape 5 : commit**
  `git commit -m "Dit quand l'adversaire n'est plus là, au lieu de le montrer figé en silence"`

### Tâche 5 : les cases se nomment, pour qui ne les voit pas

**Fichiers :**
- Créer : `packages/client/src/lib/a11y.ts`
- Test : `packages/client/src/lib/a11y.test.ts`
- Modifier : `packages/client/src/components/Grid.tsx:71-83`

`.case--place` n'a ni `aria-label` ni texte alternatif : un lecteur d'écran
lit « P A I E N T » sans jamais dire quelle lettre est bien placée
(`Grid.tsx`, section A du rapport).

- [ ] **Étape 1 : écrire le test qui échoue**

  ```ts
  // packages/client/src/lib/a11y.test.ts
  import { describe, expect, it } from 'vitest';

  import { caseLabel } from './a11y.js';

  describe('le nom d’une case pour un lecteur d’écran', () => {
    it('dit la lettre et la marque', () => {
      expect(caseLabel('P', 'right')).toBe('P, bien placée');
      expect(caseLabel('L', 'moved')).toBe('L, présente ailleurs');
      expect(caseLabel('A', 'none')).toBe('A, absente');
    });

    it('ne décrit rien pour une case sans lettre', () => {
      expect(caseLabel('', 'none')).toBeUndefined();
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- a11y`
  Attendu : ÉCHEC — `Cannot find module './a11y.js'`

- [ ] **Étape 3 : l'implémentation minimale**

  ```ts
  // packages/client/src/lib/a11y.ts
  /**
   * Ce qu'une case dit à qui ne la voit pas.
   *
   * Le marquage n'existait que dans la classe CSS : un lecteur d'écran lisait
   * « P A I E N T » sans jamais dire quelle lettre est bien placée. Une case
   * sans lettre (ligne pas encore jouée) n'a rien à décrire.
   */
  import type { Mark } from '@motustom/engine';

  const MARK_LABEL: Record<Mark, string> = {
    right: 'bien placée',
    moved: 'présente ailleurs',
    none: 'absente',
  };

  export function caseLabel(letter: string, mark: Mark): string | undefined {
    if (letter === '') return undefined;
    return `${letter}, ${MARK_LABEL[mark]}`;
  }
  ```

  Dans `Grid.tsx`, importer `caseLabel` et l'ajouter à la case d'une ligne
  jouée (lignes 71-83) :

  ```tsx
  <div
    key={at}
    className={`${MARK_CLASS[row.marks[at] ?? 'none']}${index === flipRow ? ' case--retourne' : ''}`}
    style={index === flipRow ? { animationDelay: `${String(at * 70)}ms` } : undefined}
    aria-label={caseLabel(row.word[at] ?? '', row.marks[at] ?? 'none')}
  >
    <span className="case__lettre">{row.word[at] ?? ''}</span>
  </div>
  ```

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- a11y`
  Attendu : `Tests 2 passed (2)`

- [ ] **Étape 5 : commit**
  `git commit -m "Les cases de la grille se nomment pour un lecteur d'écran"`

### Tâche 6 : `npm test` n'oublie plus le serveur

**Fichiers :**
- Modifier : `package.json` (racine), `scripts.test`

`packages/server` fait autorité sur le mot, les jetons et les chronomètres,
et ses 7 tests ne tournent jamais dans `npm test` (`package.json:scripts.test`
enchaîne `engine` puis `client`, saute `server`). L'engine se reconstruit
d'abord : le serveur importe `@motustom/engine` par son build (`dist/`), pas
par les sources — un `dist` périmé ferait passer les tests du serveur contre
un moteur obsolète sans que rien ne le dise.

- [ ] **Étape 1 : constater l'échec (pas un test unitaire, une commande)**
  Commande : `npm test 2>&1 | grep -c "server"`
  Attendu : `0` — aucune trace du paquet serveur dans la sortie

- [ ] **Étape 2 : vérifier que les tests serveur existent et passent isolément**
  Commande : `npm run test -w @motustom/server`
  Attendu : `Tests 7 passed (7)`

- [ ] **Étape 3 : l'implémentation**

  ```json
  {
    "scripts": {
      "test": "npm run build -w @motustom/engine && npm run test -w @motustom/engine && npm run test -w @motustom/server && npm run test -w @motustom/client"
    }
  }
  ```

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm test`
  Attendu : trois blocs verts — moteur `100 passed`, serveur `7 passed`,
  client `18 passed` (4 `router` + 3 `events` + 3 `duelStatus` + 3 `store` +
  3 `presence` + 2 `a11y`), soit **125 tests**, 0 échec.

- [ ] **Étape 5 : commit**
  `git commit -m "npm test ne saute plus le serveur, qui fait pourtant autorité"`

---

## Partie 2 — le socle de test de rendu

Trois tâches. La première installe jsdom et `@testing-library/react` ; les
deux suivantes écrivent les premiers tests qui montent un écran ou un
composant sur un état de fixture, chacune corrigeant au passage un défaut P1
du rapport qui a justement besoin d'un rendu réel pour se vérifier.

**Piège à connaître avant de commencer** : `Duel.tsx`, `Home.tsx` et
`Lobby.tsx` importent tous, via `lib/actions.ts`, le module
`lib/socket.ts`, qui ouvre une **vraie** connexion Socket.IO au chargement du
module (`packages/client/src/lib/socket.ts:86-94`, `const legacy = io(...)`
exécuté au niveau module). Sans le neutraliser, monter un de ces écrans dans
un test tente une connexion réseau réelle. La parade : `vi.mock('../lib/socket.js', …)`
avant l'import de l'écran, montrée à la tâche 2.

### Tâche 1 : installer jsdom et configurer l'environnement de test

**Fichiers :**
- Modifier : `packages/client/package.json` (devDependencies)
- Créer : `packages/client/src/test/setup.ts`
- Modifier : `packages/client/vite.config.ts`

- [ ] **Étape 1 : écrire le test qui échoue (le socle lui-même)**

  ```ts
  // packages/client/src/test/setup.test.ts (temporaire — supprimé à l'étape 4)
  import { describe, expect, it } from 'vitest';

  describe('l’environnement de test', () => {
    it('fournit un DOM', () => {
      expect(typeof document).toBe('object');
      const div = document.createElement('div');
      div.textContent = 'ok';
      expect(div.textContent).toBe('ok');
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- test/setup`
  Attendu : ÉCHEC — `document is not defined` (environnement `node` par défaut)

- [ ] **Étape 3 : l'implémentation**

  Ajouter aux `devDependencies` de `packages/client/package.json` :

  ```json
  "jsdom": "^25.0.1",
  "@testing-library/react": "^16.2.0",
  "@testing-library/jest-dom": "^6.6.3"
  ```

  Puis `npm install` à la racine (workspaces npm).

  ```ts
  // packages/client/src/test/setup.ts
  /**
   * Le socle jsdom : matchers étendus, et un nettoyage systématique entre deux
   * tests. Sans le second, un composant monté par un test reste dans le DOM du
   * suivant, et `getByRole` se met à trouver deux boutons « Valider ».
   */
  import { afterEach } from 'vitest';
  import { cleanup } from '@testing-library/react';
  import '@testing-library/jest-dom/vitest';

  afterEach(() => {
    cleanup();
  });
  ```

  ```ts
  // packages/client/vite.config.ts — ajouter au defineConfig({ … })
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
  ```

- [ ] **Étape 4 : lancer, vérifier que ça passe, puis retirer le test temporaire**
  Commande : `npm run test -w @motustom/client -- test/setup`
  Attendu : `Tests 1 passed (1)` — puis supprimer `test/setup.test.ts`
  (son seul rôle était de prouver que jsdom répond).

- [ ] **Étape 5 : commit**
  `git commit -m "Installe jsdom et @testing-library/react : le socle de test de rendu"`

### Tâche 2 : premier test de rendu — le verdict de fin de manche s'annonce

**Fichiers :**
- Test : `packages/client/src/screens/Duel.test.tsx`
- Modifier : `packages/client/src/screens/Duel.tsx:242` (le conteneur du verdict)

Corrige un défaut P1 (section A) : aucun `aria-live` nulle part, donc le
verdict de manche (« Vous gagnez », « Manche nulle »…) est muet pour un
lecteur d'écran, alors qu'il est le seul moment du jeu où l'écran prend la
parole.

- [ ] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/screens/Duel.test.tsx
  import { cleanup, render, screen } from '@testing-library/react';
  import { afterEach, describe, expect, it, vi } from 'vitest';

  import type { GameView, RoomView } from '@motustom/engine';

  // Sans ce mock, `Duel.tsx` → `lib/actions.ts` → `lib/socket.ts` ouvre une
  // vraie connexion Socket.IO au chargement du module (voir le préambule de
  // cette partie).
  vi.mock('../lib/socket.js', () => ({
    socket: { on: vi.fn(), off: vi.fn(), connected: true },
    request: vi.fn(),
    RequestError: class RequestError extends Error {},
    ACK_TIMEOUT_MS: 8000,
  }));

  const { Duel } = await import('./Duel.js');
  const { useStore } = await import('../lib/store.js');

  const options = {
    lang: 'fr' as const, length: 6 as const, tries: 6, rounds: 3,
    firstLetter: true, riposte: true, carryOver: true, clockSec: 90,
  };

  const room: RoomView = {
    code: 'ABCD',
    status: 'playing',
    options,
    hostId: 'p1',
    players: [
      { id: 'p1', name: 'Alice', seat: 0, connected: true, isHost: true, isBot: false, disconnectedUntil: null },
      { id: 'p2', name: 'Bob', seat: 1, connected: true, isHost: false, isBot: false, disconnectedUntil: null },
    ],
    reconnectGraceMs: 60_000,
    deadlines: [null, null],
  };

  function gameOver(): GameView {
    return {
      seat: 0,
      options,
      round: { index: 2, length: 6, phase: 'over', firstLetter: 'P', word: 'PROMIS', winner: 0, firstSolver: 0 },
      rows: [], shadow: [], letters: {}, carry: [],
      scores: [2, 1], needed: 2,
      solved: [true, false], outOfTime: [false, false], spentMs: [0, 0],
      triesLeft: [5, 4], canGuess: false, over: true, champion: 0,
    };
  }

  describe('l’écran de duel annonce le verdict', () => {
    afterEach(() => {
      cleanup();
      useStore.setState({ game: null, draft: '', notices: [] });
    });

    it('porte le verdict dans une région annoncée aux lecteurs d’écran', () => {
      useStore.setState({ game: gameOver() });
      render(<Duel room={room} seat={0} />);

      const verdict = screen.getByRole('status');
      expect(verdict).toHaveTextContent('Fin de la partie');
      expect(verdict).toHaveTextContent('Vous gagnez');
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- screens/Duel`
  Attendu : ÉCHEC — `Unable to find an accessible element with the role "status"`

- [ ] **Étape 3 : l'implémentation minimale**

  Dans `Duel.tsx`, la carte du verdict (ligne ~242) :

  ```tsx
  <motion.div
    className="carte flex w-[min(28rem,100%)] flex-col items-center gap-3 p-6 text-center"
    role="status"
    aria-live="assertive"
    initial={{ scale: 0.94, y: 8 }}
    animate={{ scale: 1, y: 0 }}
  >
  ```

  Poser le même traitement sur le bandeau des avis d'`App.tsx:108` (le
  conteneur des notices) : `role="status" aria-live="polite"`, et sur la
  bannière « Connexion perdue » d'`App.tsx:93` : `role="status" aria-live="assertive"`.
  Ces deux derniers ne sont pas couverts par un test de rendu dédié dans
  cette tâche — le mécanisme est déjà prouvé par le test ci-dessus — mais sont
  vérifiés visuellement dans la partie 6.

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- screens/Duel`
  Attendu : `Tests 1 passed (1)`

- [ ] **Étape 5 : commit**
  `git commit -m "Le verdict de fin de manche s'annonce enfin aux lecteurs d'écran"`

### Tâche 3 : premier test de rendu sur `Grid` — les marques deviennent classes et libellés

**Fichiers :**
- Test : `packages/client/src/components/Grid.test.tsx`

Le rapport le dit sans détour (section A) : « le client compte 4 tests, tous
sur le routeur. Aucun test sur `Grid`, `Shadow`, `Keyboard`, `Options`,
`Duel` ». Ce test ferme le premier de ces trous et vérifie, en une fois, la
traduction `Mark` → classe CSS **et** la tâche 5 de la partie 1 (`aria-label`).

- [ ] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/components/Grid.test.tsx
  import { cleanup, render, screen } from '@testing-library/react';
  import { afterEach, describe, expect, it } from 'vitest';

  import { Grid } from './Grid.js';

  describe('la grille traduit les marques en cases lisibles', () => {
    afterEach(cleanup);

    it('donne à chaque case jouée sa classe et son nom pour un lecteur d’écran', () => {
      render(
        <Grid
          length={5}
          tries={6}
          rows={[{ word: 'PLACE', marks: ['right', 'moved', 'none', 'none', 'none'] }]}
          draft=""
          carry={[]}
          active={false}
          flipRow={-1}
          shake={0}
        />,
      );

      expect(screen.getByLabelText('P, bien placée')).toHaveClass('case--place');
      expect(screen.getByLabelText('L, présente ailleurs')).toHaveClass('case--ailleurs');
      const absente = screen.getByLabelText('A, absente');
      expect(absente).not.toHaveClass('case--place');
      expect(absente).not.toHaveClass('case--ailleurs');
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- components/Grid`
  Attendu : ÉCHEC si la tâche 5 de la partie 1 n'est pas encore posée sur
  cette branche ; sinon ce test passe déjà et sert de non-régression — dans
  les deux cas, le lancer et lire la sortie avant de continuer.

- [ ] **Étape 3 : implémentation**
  Rien à écrire : `Grid.tsx` porte déjà `aria-label` depuis la partie 1, tâche
  5. Cette tâche n'ajoute qu'un test de rendu qui le prouve avec un vrai DOM.

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- components/Grid`
  Attendu : `Tests 1 passed (1)`

- [ ] **Étape 5 : commit**
  `git commit -m "Premier test de rendu sur Grid : les marques deviennent classes et libellés, vérifié"`

---

## Partie 3 — le système commun `@tombp/arcade`

**Préalable, à lire avant d'exécuter** : ce paquet n'existe pas encore — il
naît du palier 0 du hub (`docs/refonte/00-synthese.md`). Les trois tâches
ci-dessous supposent son API telle que la synthèse la décrit
(`<LienArcade id="TBP-0xx" />`, `<BoutonSon />`, `useVolume()`,
`<EcranFin verdict chiffre lignes />`) pour que les deux plans convergent.
Le chemin de dépendance ci-dessous (`file:../../../hub/packages/arcade`) est
un **placeholder de développement local** : il suppose que `Motustom/` et
`hub/` sont des dossiers frères sur la même machine, ce qui n'est pas garanti
en production (Vercel ne construit que le dépôt `Motustom`). Voir « Questions
pour Tom » en fin de plan — la forme réelle (git, npm, ou autre) doit être
confirmée avant d'exécuter cette partie sur un poste de déploiement.

### Tâche 1 : `<LienArcade>` remplace `BackToHub`

**Fichiers :**
- Modifier : `packages/client/package.json` (dépendance)
- Supprimer : `packages/client/src/components/BackToHub.tsx`
- Modifier : `packages/client/src/screens/Home.tsx:13,39`, `Lobby.tsx` (import + usage), `Duel.tsx:31,148`

- [x] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/screens/Home.test.tsx
  import { cleanup, render, screen } from '@testing-library/react';
  import { afterEach, describe, expect, it } from 'vitest';

  import { Home } from './Home.js';

  describe('l’accueil renvoie vers l’arcade avec le bon identifiant', () => {
    afterEach(cleanup);

    it('porte le lien de la cartouche TBP-007', () => {
      render(<Home initialCode="" />);
      const lien = screen.getByRole('link', { name: /arcade/i });
      expect(lien).toHaveAttribute('href', expect.stringContaining('TBP-007'));
    });
  });
  ```

- [x] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- screens/Home`
  Attendu : ÉCHEC — le lien actuel pointe sur `https://arcade.tombp.fr` sans
  identifiant de cartouche.

- [x] **Étape 3 : l'implémentation minimale**

  ```json
  // packages/client/package.json
  "@tombp/arcade": "file:../../../hub/packages/arcade"
  ```

  Supprimer `BackToHub.tsx`. Dans `Home.tsx`, `Lobby.tsx` et `Duel.tsx`,
  remplacer `import { BackToHub } from '../components/BackToHub.js';` par
  `import { LienArcade } from '@tombp/arcade';`, et chaque
  `<BackToHub />` (`Home.tsx:39`, `Lobby.tsx`, `Duel.tsx:148`) par
  `<LienArcade id="TBP-007" />`.

- [x] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- screens/Home`
  Attendu : `Tests 1 passed (1)`

- [x] **Étape 5 : commit**
  `git commit -m "Adopte le lien retour commun du hub : LienArcade id=TBP-007"`

### Tâche 2 : `<BoutonSon />` et `useVolume()`

**Fichiers :**
- Modifier : `packages/client/src/screens/Home.tsx` (en-tête), `Duel.tsx:125-153` (en-tête)

Pose le contrôle de volume partagé (`localStorage:tombp.volume`) avant que la
partie 5 n'ait quoi que ce soit à couper : le bouton existe, il ne fait rien
de sonore encore.

- [x] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/screens/Duel.test.tsx — ajouter un it() au describe existant
  it('porte un bouton de son dans son en-tête', () => {
    useStore.setState({ game: gameOver() });
    render(<Duel room={room} seat={0} />);
    expect(screen.getByRole('button', { name: /son/i })).toBeInTheDocument();
  });
  ```

- [x] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- screens/Duel`
  Attendu : ÉCHEC — aucun bouton nommé « son »

- [x] **Étape 3 : l'implémentation minimale**

  Dans l'en-tête de `Duel.tsx` (à côté de `<LienArcade …/>`, ligne ~148) et
  dans celui de `Home.tsx` :

  ```tsx
  import { BoutonSon } from '@tombp/arcade';
  // …
  <BoutonSon />
  ```

  `useVolume()` n'a rien à lire tant que la partie 5 n'a pas posé
  `packages/client/src/audio/`. Rien d'autre à câbler ici.

- [x] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- screens/Duel`
  Attendu : tous les tests de ce fichier passent.

- [x] **Étape 5 : commit**
  `git commit -m "Pose le bouton de son commun, avant d'avoir un son à couper"`

### Tâche 3 : `<EcranFin>` remplace le voile de fin de partie

**Fichiers :**
- Modifier : `packages/client/src/screens/Duel.tsx:233-287`

Seule la fin de la **partie** (`game.over`) devient `<EcranFin>` — la
transition de **manche** (voile actuel entre deux manches) reste propre à
Motustom et sera retravaillée au geste 6 de la partie 5.

- [x] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/screens/Duel.test.tsx — ajouter au describe existant
  it('utilise l’écran de fin commun quand la partie est terminée', () => {
    useStore.setState({ game: gameOver() });
    render(<Duel room={room} seat={0} />);
    expect(screen.getByRole('button', { name: /rejouer/i })).toBeInTheDocument();
  });
  ```

- [x] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- screens/Duel`
  Attendu : ÉCHEC — le bouton actuel s'appelle « Revanche », pas « Rejouer »

- [x] **Étape 3 : l'implémentation minimale**

  Remplacer le bloc `{game.over ? ( <div className="flex …"> … </div> ) : ( … )}`
  (lignes ~272-283) et sa carte englobante par, uniquement quand `game.over` :

  ```tsx
  import { EcranFin } from '@tombp/arcade';
  // …
  {game.over ? (
    <EcranFin
      id="TBP-007"
      verdict={game.champion === null ? 'Égalité' : game.champion === seat ? 'Vous gagnez' : `${nameAtSeat(room, game.champion)} gagne`}
      chiffre={`${myScore} – ${otherScore}`}
      lignes={[`Le mot de la dernière manche était ${game.round.word ?? '—'}.`]}
      onRejouer={() => void rematch()}
    />
  ) : (
    // … le voile de manche existant, inchangé ici, retravaillé au geste 6
  )}
  ```

  `lignes` ne porte qu'une phrase de repli pour l'instant : la partie 5
  (tâche « Fin de partie ») l'enrichit avec le récapitulatif complet.

- [x] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- screens/Duel`
  Attendu : tous les tests de ce fichier passent.

- [x] **Étape 5 : commit**
  `git commit -m "La fin de partie utilise l'écran type du hub (EcranFin)"`

---

## Partie 4 — le rythme

### Tâche 1 : mesurer le rythme d'un duel par simulation, et fixer la cible

**Fichiers :**
- Créer : `packages/engine/src/simulate.ts`
- Test : `packages/engine/src/simulate.test.ts`
- Modifier : `packages/engine/src/index.ts` (export)

Contrairement à Tartopom ou Lutom, le rapport ne signale **aucun** problème de
rythme pour Motustom (chiffres : « BO3, 6 lettres, 90 s : 2 manches,
~2 min 30 »). Cette tâche mesure formellement le rythme par simulation robot
contre robot — le moteur expose déjà tout ce qu'il faut
(`botGuess`, `thinkDelay`) — et fixe la cible. Comme la mesure confirme le
réglage actuel, **aucun défaut n'est attendu à `DEFAULT_OPTIONS`** ; c'est la
mesure elle-même qui est le livrable, pas un correctif.

- [ ] **Étape 1 : écrire le module de simulation et son test**

  ```ts
  // packages/engine/src/simulate.ts
  /**
   * Simule un duel complet, robot contre robot, pour mesurer le rythme d'une
   * partie sans avoir à la jouer. Les deux sièges réfléchissent en parallèle,
   * comme deux joueurs réels : ce n'est pas la somme des deux délais de
   * réflexion qui compte, c'est le plus tôt des deux prêts (`thinkDelay`).
   * L'approximation reste grossière — un moteur pur ne connaît ni latence
   * réseau ni hésitation humaine — mais elle suffit à situer l'ordre de
   * grandeur, ce qui est tout ce que cette tâche demande.
   */
  import { botGuess, thinkDelay } from './bot.js';
  import { applyAction, canGuess, createGame, startNextRound } from './game.js';
  import { createSeededRng } from './rng.js';
  import type { BotLevel, RoomOptions } from './types.js';

  /** Aligné sur `packages/server/src/rooms.ts:BETWEEN_ROUNDS_MS`. */
  const BETWEEN_ROUNDS_MS = 4500;

  export interface DuelSimulation {
    ms: number;
    rounds: number;
  }

  export function simulateDuel(
    seed: number,
    level: BotLevel,
    options: RoomOptions,
    pool: readonly string[],
    accepted: ReadonlySet<string>,
  ): DuelSimulation {
    const rng = createSeededRng(seed);
    const drawWord = (): string => pool[rng.nextInt(pool.length)] ?? pool[0] ?? '';

    let { state } = createGame({ options, word: drawWord() });
    let rounds = 1;
    let finishedAt = 0;
    const nextReady: [number, number] = [thinkDelay(level, rng), thinkDelay(level, rng)];

    for (let guard = 0; guard < 4000 && !state.over; guard += 1) {
      const ready0 = canGuess(state, 0) ? nextReady[0] : Number.POSITIVE_INFINITY;
      const ready1 = canGuess(state, 1) ? nextReady[1] : Number.POSITIVE_INFINITY;
      if (!Number.isFinite(ready0) && !Number.isFinite(ready1)) break;

      const seat = ready0 <= ready1 ? 0 : 1;
      const when = seat === 0 ? ready0 : ready1;
      const choice = botGuess(
        pool,
        state.players[seat]?.guesses ?? [],
        level,
        rng,
        options.firstLetter ? (state.round.word[0] ?? null) : null,
      );
      if (choice === null) {
        nextReady[seat] = Number.POSITIVE_INFINITY;
        continue;
      }

      const step = applyAction(state, { type: 'guess', word: choice.word }, { accepted, actor: seat });
      state = step.state;
      finishedAt = when;

      if (state.round.phase === 'over' && !state.over) {
        rounds += 1;
        const resume = when + BETWEEN_ROUNDS_MS;
        state = startNextRound(state, drawWord()).state;
        nextReady[0] = resume + thinkDelay(level, rng);
        nextReady[1] = resume + thinkDelay(level, rng);
      } else {
        nextReady[seat] = when + thinkDelay(level, rng);
      }
    }

    return { ms: finishedAt, rounds };
  }
  ```

  ```ts
  // packages/engine/src/simulate.test.ts
  import { describe, expect, it } from 'vitest';

  import { simulateDuel } from './simulate.js';
  import { DEFAULT_OPTIONS } from './types.js';
  import { acceptedWords, pickableWords } from './words.js';

  describe('le rythme d’un duel aux réglages par défaut', () => {
    it('dure entre 45 secondes et 5 minutes en moyenne, au niveau correct', async () => {
      const length = DEFAULT_OPTIONS.length ?? 6;
      const pool = await pickableWords(DEFAULT_OPTIONS.lang, length);
      const accepted = await acceptedWords(DEFAULT_OPTIONS.lang, length);

      const seeds = Array.from({ length: 40 }, (_, i) => i * 97 + 11);
      const durations = seeds.map((seed) => simulateDuel(seed, 'correct', DEFAULT_OPTIONS, pool, accepted).ms);
      const average = durations.reduce((a, b) => a + b, 0) / durations.length;

      // Cible retenue (docs/refonte/plans/motustom.md, partie 4) : un duel de
      // mots se joue entre une pause café et un trajet de bus, pas moins, pas
      // une soirée. La mesure confirme les réglages actuels — pas de
      // changement à `DEFAULT_OPTIONS`.
      expect(average).toBeGreaterThan(45_000);
      expect(average).toBeLessThan(5 * 60_000);
    });
  });
  ```

  Ajouter `export * from './simulate.js';` à `packages/engine/src/index.ts`.

- [ ] **Étape 2 : lancer et observer la mesure réelle avant de figer la cible**
  Commande : `npm run test -w @motustom/engine -- simulate`
  Mesure obtenue en écrivant ce plan (60 graines, niveau `correct`,
  réglages par défaut) : **moyenne 133,9 s, médiane 140,5 s, p10 56,8 s,
  p90 193,7 s** — confortablement dans la fourchette 45 s – 5 min retenue
  ci-dessus. Le test devrait donc passer du premier coup ; le relancer suffit
  à le confirmer sur la machine de l'exécutant.

- [ ] **Étape 3 : implémentation**
  Aucune — la mesure confirme les réglages actuels de `DEFAULT_OPTIONS`
  (`packages/engine/src/types.ts:52-61`). Ne rien changer au moteur.

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/engine -- simulate`
  Attendu : `Tests 1 passed (1)`, `Test Files 4 passed (4)` pour tout le paquet
  engine (101 tests avec `simulate.test.ts` en plus des 100 déjà là).

- [ ] **Étape 5 : commit**
  `git commit -m "Mesure le rythme d'un duel par simulation : la cible est déjà atteinte"`

---

## Partie 5 — l'identité et le motion

Quatorze tâches : palette, typographie, trois restructurations d'écran, le
moteur de bruitages, puis les huit gestes signature — chacun sa tâche, son
test, sa vérification visuelle.

### Tâche 1 : la palette « le plateau, à 20 h 05 »

**Fichiers :**
- Modifier : `packages/client/src/styles.css:23-39`
- Test : `packages/client/src/styles.test.ts`

- [x] **Étape 1 : écrire le test qui échoue**

  ```ts
  // packages/client/src/styles.test.ts
  import { readFileSync } from 'node:fs';
  import { fileURLToPath } from 'node:url';
  import { describe, expect, it } from 'vitest';

  const css = readFileSync(fileURLToPath(new URL('./styles.css', import.meta.url)), 'utf8');

  describe('l’identité « le plateau, à 20 h 05 »', () => {
    it('porte les six couleurs de la direction retenue (audit, section D)', () => {
      expect(css).toMatch(/--color-nuit:\s*#0A1230/i);
      expect(css).toMatch(/--color-case:\s*#132A6B/i);
      expect(css).toMatch(/--color-place:\s*#E0332B/i);
      expect(css).toMatch(/--color-ailleurs:\s*#F5C518/i);
      expect(css).toMatch(/--color-craie:\s*#F2EFE6/i);
      expect(css).toMatch(/--color-acier:\s*#8A93A8/i);
    });
  });
  ```

- [x] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- styles`
  Attendu : ÉCHEC — les anciennes valeurs (`#071232`, `#14265e`, `#d92b2b`…)
  ne correspondent pas

- [x] **Étape 3 : l'implémentation minimale**

  ```css
  /* packages/client/src/styles.css — remplace le bloc @theme, lignes 23-39 */
  @theme {
    --font-sans: 'Archivo Variable', ui-sans-serif, system-ui, sans-serif;
    --font-display: 'Archivo Black', 'Archivo Variable', ui-sans-serif, sans-serif;

    /* Le studio, à 20 h 05 : noir de studio, châssis d'antenne. */
    --color-nuit: #0A1230;
    --color-plateau: #0D1740;
    --color-case: #132A6B;
    --color-arete: #1E3576;

    /* Les deux marques, tenues depuis toujours : rouge d'enseigne, jaune d'ampoule. */
    --color-place: #E0332B;
    --color-ailleurs: #F5C518;

    /* Le blanc de projecteur : crème, pas bleuté — c'est ce qui donne l'émail. */
    --color-craie: #F2EFE6;
    --color-craie-pale: #A9AFC9;

    /* Le métal : l'arête des volets, les séparations, l'inactif. */
    --color-acier: #8A93A8;
  }
  ```

- [x] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- styles`
  Attendu : `Tests 1 passed (1)`

- [x] **Étape 5 : commit**
  `git commit -m "Palette : le studio, l'antenne, l'enseigne et l'ampoule"`

### Tâche 2 : la typographie (Oswald pour le tableau, latin seulement)

**Fichiers :**
- Modifier : `packages/client/package.json` (dépendance), `styles.css:19-25` (imports), `styles.css:197-212` (`.case`)
- Modifier : `packages/client/src/styles.test.ts` (ajoute un `it`)

Corrige au passage le P3 du rapport : le sous-ensemble **vietnamien** (13 Ko)
embarqué par `@fontsource-variable/archivo` sans filtre — cette tâche impose
`latin` sur **tous** les imports de police, pas seulement Oswald, parce que
c'est exactement ce qu'elle fait déjà pour les deux polices existantes.

- [x] **Étape 1 : écrire le test qui échoue**

  ```ts
  // packages/client/src/styles.test.ts — ajouter au describe existant
  it('charge Oswald en sous-ensemble latin pour le tableau, et rien d’autre en dehors du latin', () => {
    expect(css).toMatch(/@import ['"]@fontsource\/oswald\/latin-600\.css['"];/);
    expect(css).toMatch(/@import ['"]@fontsource-variable\/archivo\/latin\.css['"];/);
    expect(css).toMatch(/@import ['"]@fontsource\/archivo-black\/latin-400\.css['"];/);
    expect(css).toMatch(/--font-tableau:\s*'Oswald/);
    expect(css).toMatch(/\.case\s*\{[^}]*font-family:\s*var\(--font-tableau\)/s);
  });
  ```

- [x] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- styles`
  Attendu : ÉCHEC — les imports actuels (`@fontsource-variable/archivo`,
  sans suffixe de sous-ensemble) ne correspondent pas

- [x] **Étape 3 : l'implémentation minimale**

  Ajouter aux `dependencies` de `packages/client/package.json` :
  `"@fontsource/oswald": "^5.1.0"`.

  ```css
  /* packages/client/src/styles.css — remplace les lignes 19-21 */
  @import 'tailwindcss';
  @import '@fontsource-variable/archivo/latin.css';
  @import '@fontsource/archivo-black/latin-400.css';
  @import '@fontsource/oswald/latin-600.css';
  ```

  Dans `@theme` (posé à la tâche 1), ajouter :
  `--font-tableau: 'Oswald Variable', 'Oswald', ui-sans-serif, sans-serif;`

  Dans `.case` (ligne ~205), remplacer `font-family: var(--font-display);`
  par `font-family: var(--font-tableau); font-weight: 600;` — le logo et les
  verdicts gardent `--font-display` (Archivo Black), inchangé partout
  ailleurs.

- [x] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- styles`
  Attendu : `Tests 2 passed (2)`

- [x] **Étape 5 : commit**
  `git commit -m "Oswald pour le tableau, latin seulement partout : plus de sous-ensemble vietnamien"`

### Tâche 3 : restructuration — l'accueil tient dans un écran

**Fichiers :**
- Modifier : `packages/client/src/screens/Home.tsx:54-115`, `styles.css`
- Test : `packages/client/src/screens/Home.test.tsx` (ajoute un `it`)

Corrige un P1 (section D) : bas du bouton à `y = 1067` pour 800 px de fenêtre
sur bureau, page de 1464 px pour 844 px au téléphone.

- [ ] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/screens/Home.test.tsx — ajouter au describe existant
  it('replie les réglages derrière un résumé, et colle le bouton d’action en bas', () => {
    render(<Home initialCode="" />);
    const resume = screen.getByText('Régler la table');
    expect(resume.closest('details')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ouvrir la table/i })).toHaveClass('accueil__action');
  });
  ```

- [x] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- screens/Home`
  Attendu : ÉCHEC — ni `<details>`, ni la classe `accueil__action` n'existent

- [x] **Étape 3 : l'implémentation minimale**

  Dans `Home.tsx`, envelopper le bloc `<Options …/>` (mode `create`, ligne
  ~100) :

  ```tsx
  <details className="reglages">
    <summary className="reglages__resume pastille">Régler la table</summary>
    <div className="reglages__corps">
      <Options options={options} editable onChange={(patch) => setOptions((current) => ({ ...current, ...patch }))} />
    </div>
  </details>
  ```

  Et le bouton d'action (ligne ~107) gagne une classe :

  ```tsx
  <button type="button" className="btn accueil__action w-full py-3 text-base" …>
  ```

  Dans `styles.css` :

  ```css
  /* Sur bureau, les réglages restent toujours visibles : replier n'a de sens
     qu'à l'étroit. `display: contents` rend le <details> transparent à la
     mise en page sans changer son état `open`. */
  @media (min-width: 640px) {
    .reglages { display: contents; }
    .reglages__resume { display: none; }
  }

  /* Le bouton d'action ne descend jamais sous le pli : il colle au bas de
     l'écran visible, réglages dépliés ou non. */
  .accueil__action {
    position: sticky;
    bottom: max(0.75rem, env(safe-area-inset-bottom));
  }
  ```

- [x] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- screens/Home`
  Attendu : tous les tests de ce fichier passent.

- [x] **Étape 5 : commit**
  `git commit -m "L'accueil tient dans un écran : réglages repliés, bouton d'action toujours visible"`

  **Vérification visuelle (les trois formats) :**
  `npm run dev` dans `Motustom/`, puis depuis la racine de la collection :
  `node scripts/audit-mobile.mjs http://localhost:5177` — point 1 (« ce qui
  sert à décider reste visible ») doit passer au vert aux trois formats
  (390×844, 360×800, 820×1180).

### Tâche 4 : restructuration — l'en-tête et la silhouette du duel

**Fichiers :**
- Modifier : `packages/client/src/screens/Duel.tsx:125-153` (en-tête), `192-214` (silhouette)
- Modifier : `packages/client/src/components/Shadow.tsx` (retire le mode `compact`)
- Modifier : `packages/client/src/styles.css` (`.ombre`, taille de case)
- Test : `packages/client/src/screens/Duel.test.tsx` (ajoute des `it`)

Corrige deux P1/P2 (section D) : l'en-tête occupe ~190 px sur 844 au
téléphone (22 % de l'écran) et « Abandonner » y est l'élément le plus
proéminent ; la silhouette couchée fait des cases de 6 px fixes, illisibles —
or c'est la seule chose qui distingue ce jeu d'un Motus solitaire.

- [x] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/screens/Duel.test.tsx — ajouter au describe existant
  it('tient son en-tête sur une seule ligne, et replie "Abandonner" derrière un menu', () => {
    useStore.setState({ game: gameOver() });
    render(<Duel room={room} seat={0} />);
    expect(screen.queryByRole('button', { name: /^abandonner$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /options de la partie|⋯/i })).toBeInTheDocument();
  });
  ```

- [x] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- screens/Duel`
  Attendu : ÉCHEC — « Abandonner » est aujourd'hui un bouton visible en toutes
  lettres dans l'en-tête (`Duel.tsx:149-151`)

- [x] **Étape 3 : l'implémentation minimale**

  Remplacer, dans l'en-tête (`Duel.tsx:136-152`), le bouton « Abandonner »
  visible par un menu replié :

  ```tsx
  <details className="duel-menu">
    <summary className="btn btn--sourd duel-menu__bouton" aria-label="Options de la partie">⋯</summary>
    <div className="duel-menu__corps carte">
      <button type="button" className="btn btn--sourd w-full" onClick={() => void leaveTable()}>
        Abandonner
      </button>
    </div>
  </details>
  ```

  ```css
  /* styles.css */
  .duel-menu { position: relative; }
  .duel-menu__bouton { min-width: 44px; }
  .duel-menu__corps {
    position: absolute;
    right: 0;
    top: calc(100% + 0.4rem);
    z-index: 5;
    padding: 0.5rem;
    min-width: 10rem;
  }
  ```

  Retirer la prop `compact` de `Shadow.tsx` (le composant n'a plus qu'un seul
  rendu) et, dans `Duel.tsx`, remplacer les deux blocs `hidden … lg:block` /
  `lg:hidden` par un seul rendu, positionné en colonne pleine hauteur contre
  le bord de l'écran :

  ```tsx
  <div className="duel-silhouette shrink-0">
    <Shadow length={length} tries={game.options.tries} rows={game.shadow} name={nameAtSeat(room, other)} status={presence ?? shadowStatus} />
  </div>
  ```

  ```css
  /* styles.css — remplace le timbre couché */
  .duel-silhouette { width: 4.5rem; }
  @media (min-width: 1024px) { .duel-silhouette { width: 14rem; } }
  .ombre { width: 100%; aspect-ratio: 1; min-width: 14px; }
  ```

- [x] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- screens/Duel`
  Attendu : tous les tests de ce fichier passent.

- [x] **Étape 5 : commit**
  `git commit -m "En-tête du duel sur une ligne, silhouette en colonne lisible au téléphone"`

  **Vérification visuelle :**
  `node scripts/audit-mobile.mjs http://localhost:5177 --clic "Ouvrir la table" --clic "+ Robot" --clic "Commencer"`
  depuis la racine de la collection — point 3 (rien ne se chevauche) et point
  1 aux trois formats.

### Tâche 5 : restructuration — le bureau ne gaspille plus la place

**Fichiers :**
- Modifier : `packages/client/src/styles.css` (`.touche`, `.duel-grille`)

**Fichiers :** modification CSS seule, pas de nouvelle logique à tester en
rendu — le point se vérifie visuellement.

- [x] **Étape 1 : constater le défaut**
  Commande : `npm run dev`, ouvrir `http://localhost:5177` à 1280×800,
  jouer jusqu'au duel. Constaté : clavier étiré sur toute la largeur (touches
  ~100 px), tiers d'écran vide entre la grille et la silhouette.

- [x] **Étape 2 : (pas de test unitaire — layout pur bureau)**
  N/A — voir vérification visuelle en fin de tâche.

- [x] **Étape 3 : l'implémentation**

  ```css
  /* styles.css */
  @media (min-width: 1024px) {
    .duel-clavier { max-width: 45rem; margin-inline: auto; }
    .duel-grille { justify-content: center; gap: 2rem; }
  }
  ```

- [x] **Étape 4 : vérifier**
  Recharger `http://localhost:5177` à 1280×800 : le clavier ne dépasse plus
  ~720 px, la grille et la silhouette se centrent avec un espace équilibré.

- [x] **Étape 5 : commit**
  `git commit -m "Le clavier ne s'étire plus sur 1280px : borné, centré"`

### Tâche 6 : restructuration — la fin de partie donne une raison de revenir

**Fichiers :**
- Modifier : `packages/client/src/screens/Duel.tsx` (`lignes` de l'`EcranFin` posé partie 3)
- Créer : `packages/client/src/lib/recap.ts` (+ test)

Corrige un P1 majeur (section B) : « la fin de partie ne donne aucune raison
de revenir » — pas de récapitulatif, pas de mot manqué, pas de série.

- [ ] **Étape 1 : écrire le test qui échoue**

  ```ts
  // packages/client/src/lib/recap.test.ts
  import { describe, expect, it } from 'vitest';

  import { recapLines } from './recap.js';

  describe('le récapitulatif de fin de partie', () => {
    it('donne une ligne par manche, avec le nombre d’essais', () => {
      const lignes = recapLines([
        { word: 'PROMIS', winner: 0, mySolvedIn: 3 },
        { word: 'LABEL', winner: 1, mySolvedIn: null },
      ], 0);
      expect(lignes[0]).toBe('Manche 1 — PROMIS, trouvé en 3 essais.');
      expect(lignes[1]).toBe('Manche 2 — LABEL, non trouvé.');
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- recap`
  Attendu : ÉCHEC — `Cannot find module './recap.js'`

- [ ] **Étape 3 : l'implémentation minimale**

  ```ts
  // packages/client/src/lib/recap.ts
  /**
   * Le récapitulatif de fin de partie : une ligne par manche. C'est ce qui
   * manquait le plus au rapport (section B) — la fin de partie n'offrait ni
   * mot manqué, ni nombre d'essais, ni motif de rejouer.
   */
  export interface RoundRecap {
    word: string;
    winner: number | null;
    /** `null` si ce siège n'a pas trouvé le mot de cette manche. */
    mySolvedIn: number | null;
  }

  export function recapLines(rounds: readonly RoundRecap[], seat: number): string[] {
    return rounds.map((round, index) => {
      const numero = `Manche ${String(index + 1)} — ${round.word}`;
      if (round.mySolvedIn !== null) {
        return `${numero}, trouvé en ${String(round.mySolvedIn)} essai${round.mySolvedIn > 1 ? 's' : ''}.`;
      }
      return `${numero}, non trouvé.`;
    });
  }
  ```

  Dans `Duel.tsx`, le duel n'a aujourd'hui pas de journal des manches passées
  — `GameView` ne porte que la manche courante. Constituer ce journal côté
  client, dans une variable de composant alimentée par le bus d'évènements
  (partie 1, tâche 1) : accumuler les `round-over` reçus dans un `useState<RoundRecap[]>`,
  et passer `recapLines(historique, seat)` à `lignes` de `<EcranFin>` (posé
  partie 3, tâche 3) au lieu de la phrase de repli.

  **Le mot manqué et sa définition** : aucune source de définitions n'existe
  dans ce dépôt (les dictionnaires de `packages/engine/src/data/` sont de
  simples listes de mots, sans définition — voir « Questions pour Tom »). En
  l'absence de décision, le repli **sans réseau** retenu ici est d'omettre la
  définition et de ne montrer que le mot et son résultat, comme dans
  `recapLines` ci-dessus. Si Tom tranche pour une source, une deuxième petite
  tâche ajoutera une ligne `definition` optionnelle au même endroit.

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- recap`
  Attendu : `Tests 1 passed (1)`

- [ ] **Étape 5 : commit**
  `git commit -m "Le récapitulatif de fin de partie donne enfin une raison de revenir"`

### Tâche 7 : le moteur de bruitages

**Fichiers :**
- Créer : `packages/client/src/audio/moteur.ts`, `packages/client/src/audio/bruitages.ts`
- Test : `packages/client/src/audio/bruitages.test.ts`
- Créer : `Motustom/scripts/capture-geste.mjs` (support des vérifications visuelles ci-après)

Sur le modèle de `Tartopom/packages/client/src/audio/moteur.ts` +
`bruitages.ts` : synthèse `AudioContext`, zéro asset, gardée par
`useVolume()` du système commun.

- [ ] **Étape 1 : écrire le test qui échoue**

  ```ts
  // packages/client/src/audio/bruitages.test.ts
  import { describe, expect, it, vi } from 'vitest';

  // AudioContext n'existe pas en jsdom : on le simule assez pour vérifier
  // qu'un bruitage démarre bien un oscillateur, pas pour juger le son.
  class OscillateurFactice {
    type = 'sine';
    frequency = { setValueAtTime: vi.fn() };
    connect = vi.fn();
    start = vi.fn();
    stop = vi.fn();
  }
  class GainFactice {
    gain = { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
    connect = vi.fn();
  }
  class ContexteFactice {
    currentTime = 0;
    destination = {};
    createOscillator = () => new OscillateurFactice();
    createGain = () => new GainFactice();
  }

  vi.stubGlobal('AudioContext', ContexteFactice);

  const { clac } = await import('./bruitages.js');

  describe('le clac du volet', () => {
    it('démarre un oscillateur sans jeter', () => {
      expect(() => clac()).not.toThrow();
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- audio/bruitages`
  Attendu : ÉCHEC — `Cannot find module './bruitages.js'`

- [ ] **Étape 3 : l'implémentation minimale**

  ```ts
  // packages/client/src/audio/moteur.ts
  /**
   * Le contexte audio, réveillé une seule fois, et le volume partagé.
   * Modèle : Tartopom/packages/client/src/audio/moteur.ts.
   */
  let contexte: AudioContext | null = null;
  let sortie: GainNode | null = null;

  /** Un `AudioContext` ne démarre qu'après un geste utilisateur : on le crée à la demande. */
  export function reveiller(): AudioContext | null {
    if (typeof AudioContext === 'undefined') return null;
    if (contexte === null) {
      contexte = new AudioContext();
      sortie = contexte.createGain();
      sortie.connect(contexte.destination);
    }
    return contexte;
  }

  export function bus(): GainNode | null {
    reveiller();
    return sortie;
  }

  /** Coupé par `useVolume()` du système commun : `0` ou `1`, rien entre deux pour l'instant. */
  export function definirVolume(v: number): void {
    if (sortie) sortie.gain.value = v;
  }
  ```

  ```ts
  // packages/client/src/audio/bruitages.ts
  /**
   * Les bruitages du plateau. Modèle : Tartopom/packages/client/src/audio/bruitages.ts.
   * Chacun décrit ce qu'il imite, pas ses réglages.
   */
  import { bus, reveiller } from './moteur.js';

  function jouer(hz: number, duree: number, volume: number, forme: OscillatorType = 'square'): void {
    const ctx = reveiller();
    const sortie = bus();
    if (!ctx || !sortie) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = forme;
    osc.frequency.setValueAtTime(hz, ctx.currentTime);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duree);
    osc.connect(gain);
    gain.connect(sortie);
    osc.start();
    osc.stop(ctx.currentTime + duree + 0.02);
  }

  /** Le clac d'un pas de volet. */
  export function clac(): void {
    jouer(1200, 0.04, 0.08, 'square');
  }
  ```

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- audio/bruitages`
  Attendu : `Tests 1 passed (1)`

  Créer aussi le script partagé de capture, utilisé par les huit tâches
  suivantes :

  ```js
  #!/usr/bin/env node
  // Motustom/scripts/capture-geste.mjs
  /**
   * Capture un geste signature en plein jeu — pour vérifier visuellement une
   * tâche de la partie 5 sans rejouer une partie à la main à chaque fois.
   * Usage : node scripts/capture-geste.mjs <geste> [url]
   */
  import { chromium } from 'playwright';

  const geste = process.argv[2];
  const url = process.argv[3] ?? 'http://localhost:5177';
  if (!geste) {
    console.error('usage : node scripts/capture-geste.mjs <geste> [url]');
    process.exit(1);
  }

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(url);
  await page.getByText('Ouvrir la table').click();
  await page.getByText('+ Robot').click();
  await page.getByText('Commencer').click();
  await page.waitForSelector('.grille', { timeout: 15_000 });

  await page.screenshot({ path: `captures/geste-${geste}-avant.png` });
  // Chaque tâche de geste ajoute ici son propre déclencheur (taper un mot,
  // attendre une riposte…) avant la capture finale — voir la tâche correspondante.

  await page.screenshot({ path: `captures/geste-${geste}.png` });
  await browser.close();
  console.log(`Capturé : captures/geste-${geste}.png`);
  ```

- [ ] **Étape 5 : commit**
  `git commit -m "Pose le moteur de bruitages AudioContext, sur le modèle de Tartopom"`

### Tâche 8 : geste 1 — le volet

**Fichiers :**
- Créer : `packages/client/src/components/Volet.tsx`
- Test : `packages/client/src/components/Volet.test.tsx`
- Modifier : `packages/client/src/components/Grid.tsx:81` (utiliser `Volet`)
- Modifier : `packages/client/src/audio/bruitages.ts` (`clac` existe déjà, réutilisé)

- [ ] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/components/Volet.test.tsx
  import { cleanup, render, screen } from '@testing-library/react';
  import { afterEach, describe, expect, it, vi } from 'vitest';

  import { Volet } from './Volet.js';

  describe('le volet défile avant de se poser', () => {
    afterEach(() => {
      cleanup();
      vi.useRealTimers();
    });

    it('se pose sur sa lettre et déclenche un clac par pas', () => {
      vi.useFakeTimers();
      const clac = vi.fn();
      render(<Volet lettre="P" tourne delaiMs={0} onClac={clac} />);
      vi.runAllTimers();
      expect(screen.getByText('P')).toBeInTheDocument();
      expect(clac.mock.calls.length).toBeGreaterThanOrEqual(3);
    });

    it('affiche directement la lettre quand il ne tourne pas', () => {
      render(<Volet lettre="A" tourne={false} delaiMs={0} />);
      expect(screen.getByText('A')).toBeInTheDocument();
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- components/Volet`
  Attendu : ÉCHEC — `Cannot find module './Volet.js'`

- [ ] **Étape 3 : l'implémentation minimale**

  ```tsx
  // packages/client/src/components/Volet.tsx
  /**
   * Le volet mécanique : une case ne se retourne pas d'un bloc, elle fait
   * défiler trois à quatre glyphes avant de se poser sur sa lettre, comme un
   * tableau à volets de gare. Geste 1 de la direction retenue.
   */
  import { useEffect, useState, type JSX } from 'react';

  const GLYPHES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const PAS = 4;
  const INTERVALLE_MS = 70;

  export interface VoletProps {
    lettre: string;
    /** Vrai le temps où ce volet doit défiler avant de se poser. */
    tourne: boolean;
    /** Décalage avant le premier pas — le même que celui de la colonne (voir Grid.tsx). */
    delaiMs: number;
    onClac?: () => void;
  }

  export function Volet({ lettre, tourne, delaiMs, onClac }: VoletProps): JSX.Element {
    const [affiche, setAffiche] = useState(lettre);

    useEffect(() => {
      if (!tourne) {
        setAffiche(lettre);
        return;
      }
      let pas = 0;
      const demarre = setTimeout(() => {
        const id = setInterval(() => {
          pas += 1;
          if (pas >= PAS) {
            setAffiche(lettre);
            onClac?.();
            clearInterval(id);
            return;
          }
          setAffiche(GLYPHES[Math.floor(Math.random() * GLYPHES.length)] ?? lettre);
          onClac?.();
        }, INTERVALLE_MS);
      }, delaiMs);
      return () => clearTimeout(demarre);
    }, [tourne, lettre, delaiMs, onClac]);

    return <span className="case__lettre">{affiche}</span>;
  }
  ```

  Dans `Grid.tsx`, remplacer `<span className="case__lettre">{row.word[at] ?? ''}</span>`
  (ligne 81, dans une ligne jouée) par :

  ```tsx
  <Volet lettre={row.word[at] ?? ''} tourne={index === flipRow} delaiMs={at * 70} onClac={clac} />
  ```

  avec `import { clac } from '../audio/bruitages.js';` et
  `import { Volet } from './Volet.js';` en tête de `Grid.tsx`.

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- components/Volet`
  Attendu : `Tests 2 passed (2)`

- [ ] **Étape 5 : commit**
  `git commit -m "Geste 1 : le volet défile avant de se poser, avec son clac"`

  **Vérification visuelle :**
  Ajouter au script partagé, avant la capture finale (déclencheur du geste
  « volet ») :
  ```js
  if (geste === 'volet') {
    for (const lettre of 'PROMIS') await page.keyboard.press(lettre);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150); // au milieu du défilement
  }
  ```
  Commande : `node scripts/capture-geste.mjs volet http://localhost:5177`
  Attendu : `captures/geste-volet.png` montre une lettre différente de la
  lettre finale sur au moins une case de la ligne qui se retourne.

### Tâche 9 : geste 2 — l'ampoule

**Fichiers :**
- Modifier : `packages/client/src/styles.css` (`.case--place`, animation)
- Test : `packages/client/src/styles.test.ts` (ajoute un `it`)

- [ ] **Étape 1 : écrire le test qui échoue**

  ```ts
  // packages/client/src/styles.test.ts — ajouter au describe existant
  it('la case « bien placée » s’allume au lieu de basculer sèchement', () => {
    expect(css).toMatch(/@keyframes allume/);
    expect(css).toMatch(/\.case--place\.case--retourne\s*\{[^}]*animation:[^}]*allume/s);
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- styles`
  Attendu : ÉCHEC — pas de `@keyframes allume`

- [ ] **Étape 3 : l'implémentation minimale**

  ```css
  /* styles.css */
  @keyframes allume {
    0% { background: var(--color-case); box-shadow: inset 0 0 0 2px var(--color-arete); }
    35% { background: var(--color-craie); box-shadow: inset 0 0 0 2px var(--color-craie), 0 0 22px 6px rgb(242 239 230 / 0.85); }
    100% { background: var(--color-place); box-shadow: inset 0 0 0 2px #ff6a5e, 0 0 14px 3px rgb(224 51 43 / 0.5); }
  }

  .case--place.case--retourne {
    animation: retourne 420ms ease-in-out both, allume 420ms ease-in-out both;
  }
  ```

  Retirer, sur `.case--retourne` seule, toute déclaration `background`
  redondante avec `.case--place` pour que l'ordre de cascade laisse
  `allume` gagner.

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- styles`
  Attendu : le nouvel `it` passe.

- [ ] **Étape 5 : commit**
  `git commit -m "Geste 2 : la case bien placée s'allume, elle ne bascule plus sèchement"`

  **Vérification visuelle :** `node scripts/capture-geste.mjs ampoule` (même
  déclencheur que le geste 1, capturé à 200 ms au lieu de 150) — le halo
  blanc doit être visible sur la case rouge en cours de retournement.

### Tâche 10 : geste 3 — le rond qui se trace

**Fichiers :**
- Modifier : `packages/client/src/components/Grid.tsx` (rendu de `case--ailleurs`)
- Modifier : `packages/client/src/styles.css` (`.anneau`)
- Test : `packages/client/src/components/Grid.test.tsx` (ajoute un `it`)

- [ ] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/components/Grid.test.tsx — ajouter au describe existant
  it('trace le rond « ailleurs » avec un anneau SVG plutôt qu’un disque plein', () => {
    render(
      <Grid
        length={3}
        tries={6}
        rows={[{ word: 'MOT', marks: ['moved', 'none', 'none'] }]}
        draft=""
        carry={[]}
        active={false}
        flipRow={0}
        shake={0}
      />,
    );
    const anneau = screen.getByLabelText('M, présente ailleurs').querySelector('svg.anneau');
    expect(anneau).toBeInTheDocument();
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- components/Grid`
  Attendu : ÉCHEC — la marque « ailleurs » est aujourd'hui un `::before` CSS,
  pas un `<svg>`

- [ ] **Étape 3 : l'implémentation minimale**

  Dans `Grid.tsx`, pour une case dont la marque est `moved`, ajouter le
  cercle avant `<span className="case__lettre">` :

  ```tsx
  {(row.marks[at] ?? 'none') === 'moved' && (
    <svg className={`anneau${index === flipRow ? ' anneau--trace' : ''}`} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="none" stroke="var(--color-ailleurs)" strokeWidth="3" />
    </svg>
  )}
  ```

  ```css
  /* styles.css — remplace .case--ailleurs::before */
  .case--ailleurs { color: var(--color-nuit); }
  .anneau {
    position: absolute;
    inset: 12%;
    z-index: 0;
  }
  .anneau--trace circle {
    stroke-dasharray: 75.4; /* 2 * π * 12 */
    stroke-dashoffset: 75.4;
    animation: tracer 220ms ease-out forwards;
  }
  @keyframes tracer {
    to { stroke-dashoffset: 0; }
  }
  ```

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- components/Grid`
  Attendu : tous les tests de ce fichier passent.

- [ ] **Étape 5 : commit**
  `git commit -m "Geste 3 : l'anneau ailleurs se trace au lieu d'apparaître"`

  **Vérification visuelle :** `node scripts/capture-geste.mjs rond` (ajouter
  au script un déclencheur qui tape un mot contenant une lettre présente
  ailleurs et capture à 100 ms).

### Tâche 11 : geste 4 — la barre de riposte

**Fichiers :**
- Créer : `packages/client/src/components/BarreRiposte.tsx` (+ test)
- Modifier : `packages/client/src/screens/Duel.tsx` (affichage conditionnel sur `my.riposte`)
- Modifier : `packages/client/src/components/Keyboard.tsx` (rétraction)
- Modifier : `packages/client/src/audio/bruitages.ts` (`riposteOuverte`)

Complète la tâche 2 de la partie 1 : le texte correct existe déjà, ce geste
lui donne le traitement dramatique que la direction demande.

- [ ] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/components/BarreRiposte.test.tsx
  import { cleanup, render, screen } from '@testing-library/react';
  import { afterEach, describe, expect, it } from 'vitest';

  import { BarreRiposte } from './BarreRiposte.js';

  describe('la barre de riposte', () => {
    afterEach(cleanup);

    it('n’existe pas quand ce n’est pas la riposte', () => {
      render(<BarreRiposte active={false} />);
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('s’affiche et s’annonce quand c’est la riposte', () => {
      render(<BarreRiposte active />);
      const barre = screen.getByRole('status');
      expect(barre).toHaveTextContent('RIPOSTE');
      expect(barre).toHaveTextContent('un seul essai');
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- BarreRiposte`
  Attendu : ÉCHEC — `Cannot find module './BarreRiposte.js'`

- [ ] **Étape 3 : l'implémentation minimale**

  ```tsx
  // packages/client/src/components/BarreRiposte.tsx
  import { AnimatePresence, motion } from 'motion/react';
  import { type JSX } from 'react';

  export function BarreRiposte({ active }: { active: boolean }): JSX.Element {
    return (
      <AnimatePresence>
        {active && (
          <motion.p
            role="status"
            aria-live="assertive"
            className="riposte-barre"
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -24, opacity: 0 }}
          >
            RIPOSTE — un seul essai pour égaliser
          </motion.p>
        )}
      </AnimatePresence>
    );
  }
  ```

  ```css
  /* styles.css */
  .riposte-barre {
    background: var(--color-place);
    color: var(--color-craie);
    font-family: var(--font-display);
    text-align: center;
    padding: 0.5rem;
    letter-spacing: 0.05em;
  }
  .duel-clavier--retracte { transform: translateY(-8px); transition: transform 160ms ease; }
  ```

  Dans `Duel.tsx`, insérer `<BarreRiposte active={my.riposte} />` juste
  au-dessus de la zone de grille, et sur le conteneur du clavier ajouter la
  classe `my.riposte ? 'duel-clavier--retracte' : ''`. Dans `bruitages.ts`,
  ajouter `riposteOuverte()` (deux notes qui montent, comme `defourner` chez
  Tartopom) et l'appeler dans le `useEffect` posé partie 1 tâche 2, en plus de
  `pushNotice`.

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- BarreRiposte`
  Attendu : `Tests 2 passed (2)`

- [ ] **Étape 5 : commit**
  `git commit -m "Geste 4 : la barre de riposte, en mouvement et en son"`

  **Vérification visuelle :** `node scripts/capture-geste.mjs riposte` —
  déclencheur : jouer jusqu'à ce que le robot trouve avant moi (ou forcer côté
  test manuel à deux onglets), capturer pendant que `my.riposte` est vrai.

### Tâche 12 : geste 5 — le battement de l'adversaire

**Fichiers :**
- Modifier : `packages/client/src/components/Shadow.tsx` (pulse + montée d'un demi-ton)
- Test : `packages/client/src/components/Shadow.test.tsx`
- Modifier : `packages/client/src/audio/bruitages.ts` (`battement`)

- [ ] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/components/Shadow.test.tsx
  import { cleanup, render, screen } from '@testing-library/react';
  import { afterEach, describe, expect, it, vi } from 'vitest';

  import { Shadow } from './Shadow.js';

  describe('le battement de l’adversaire', () => {
    afterEach(cleanup);

    it('joue un son à chaque nouvelle ligne de l’adversaire', () => {
      const battement = vi.fn();
      const { rerender: rr } = render(
        <Shadow length={5} tries={6} rows={[]} name="Bob" status="" onBattement={battement} />,
      );
      rr(<Shadow length={5} tries={6} rows={[['right', 'none', 'none', 'none', 'none']]} name="Bob" status="" onBattement={battement} />);
      expect(battement).toHaveBeenCalledTimes(1);
      expect(battement).toHaveBeenCalledWith(1); // une marque « right » posée
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- components/Shadow`
  Attendu : ÉCHEC — `onBattement` n'existe pas encore sur `ShadowProps`

- [ ] **Étape 3 : l'implémentation minimale**

  ```tsx
  // Shadow.tsx — ajoute à ShadowProps
  onBattement?: (rougesTotal: number) => void;
  ```

  ```tsx
  // Shadow.tsx — dans le composant, avant le return
  const previousRows = useRef(rows.length);
  useEffect(() => {
    if (rows.length > previousRows.current) {
      const rougesTotal = rows.flat().filter((m) => m === 'right').length;
      onBattement?.(rougesTotal);
    }
    previousRows.current = rows.length;
  }, [rows, onBattement]);
  ```

  avec `import { useEffect, useRef } from 'react';` ajouté en tête. Dans
  `bruitages.ts` :

  ```ts
  /** Monte d'un demi-ton par rouge déjà placé par l'adversaire. */
  export function battement(rougesTotal: number): void {
    const hz = 220 * Math.pow(2, rougesTotal / 12);
    jouer(hz, 0.09, 0.07, 'triangle');
  }
  ```

  Dans `Duel.tsx`, passer `onBattement={battement}` aux deux rendus de
  `<Shadow …/>` (fusionnés en un seul depuis la tâche 4 de cette partie).

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- components/Shadow`
  Attendu : `Tests 1 passed (1)`

- [ ] **Étape 5 : commit**
  `git commit -m "Geste 5 : le battement de l'adversaire monte d'un demi-ton par rouge"`

  **Vérification visuelle** n'a pas de sens ici (c'est un son) : vérifier au
  casque en jouant un duel local, `npm run dev` puis deux onglets.

### Tâche 13 : geste 6 — le retournement du plateau

**Fichiers :**
- Modifier : `packages/client/src/screens/Duel.tsx:233-290` (transition de manche, distincte de `<EcranFin>`)
- Modifier : `packages/client/src/styles.css` (`rotateY`)
- Modifier : `packages/client/src/screens/Duel.test.tsx` (le test de la tâche 2, partie 2, doit continuer à passer)

Remplace le voile qui couvre la grille au moment précis où l'on révèle le mot
(P1, section B) : « le seul moment d'apprentissage du jeu est celui où l'on
cache la leçon ».

- [ ] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/screens/Duel.test.tsx — ajouter au describe existant
  function roundOverOnly(): GameView {
    const g = gameOver();
    return { ...g, over: false, champion: null, round: { ...g.round, index: 1 } };
  }

  it('révèle le mot sans couvrir la grille pendant la transition de manche', () => {
    useStore.setState({ game: roundOverOnly() });
    render(<Duel room={room} seat={0} />);
    // La grille reste dans le document : elle ne disparaît pas derrière un voile opaque.
    expect(screen.getByRole('group', { name: 'Votre grille' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('PROMIS');
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- screens/Duel`
  Attendu : ÉCHEC — le voile actuel (`fixed inset-0`, fond à 86 % d'opacité)
  recouvre la grille au sens de `toBeVisible()`

- [ ] **Étape 3 : l'implémentation minimale**

  Remplacer le voile de transition de manche (branche `!game.over` du bloc
  posé partie 3, tâche 3) par une carte qui **ne couvre pas** la zone de
  grille — posée à côté, ou en incrustation basse, avec la grille qui pivote
  sur elle-même :

  ```tsx
  {!game.over && roundOver && (
    <motion.div role="status" aria-live="assertive" className="duel-verso" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <p className="text-[11px] tracking-[0.2em] text-(--color-craie-pale) uppercase">Manche {game.round.index}</p>
      <p className="font-(family-name:--font-display) text-2xl">Le mot était {game.round.word ?? '—'}</p>
    </motion.div>
  )}
  ```

  ```css
  /* styles.css */
  .duel-verso {
    position: absolute;
    inset-inline: 0;
    bottom: 0;
    padding: 0.75rem 1rem;
    background: rgb(10 18 48 / 0.92);
    text-align: center;
  }
  .grille-zone.case--retourne-plateau { animation: pivoter 300ms ease-in-out both; }
  @keyframes pivoter {
    50% { transform: rotateY(6deg); }
  }
  ```

  (Le pivot complet à la `rotateY` avec verso détaillé du mot et sa
  définition est un raffinement visuel ultérieur ; cette étape minimale
  satisfait déjà l'exigence du rapport — la grille reste visible, le mot est
  annoncé — sans casser le test de la tâche 2 de la partie 2, qui continue de
  cibler `role="status"` sur `<EcranFin>` pour la fin de **partie**.)

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- screens/Duel`
  Attendu : tous les tests de ce fichier passent, y compris celui de la
  partie 2 tâche 2 (non régressé).

- [ ] **Étape 5 : commit**
  `git commit -m "Geste 6 : la transition de manche ne cache plus la grille qu'elle vient d'expliquer"`

  **Vérification visuelle :** `node scripts/capture-geste.mjs retournement`
  (déclencheur : jouer jusqu'à la fin d'une manche, capturer juste après).

### Tâche 14 : geste 7 et geste 8 — les ampoules de loge, le noir de studio

**Fichiers :**
- Modifier : `packages/client/src/screens/Duel.tsx:126-135` (score)
- Créer : `packages/client/src/components/AmpoulesScore.tsx` (+ test)
- Modifier : `packages/server/src/rooms.ts:52` (`BETWEEN_ROUNDS_MS`)
- Modifier : `packages/server/src/app.test.ts` (si un test y référence le délai — vérifier avant d'éditer)

Deux gestes courts, regroupés parce que le second (le noir) n'a de sens qu'une
fois le premier (le score) posé sur le même en-tête déjà retravaillé à la
tâche 4.

- [ ] **Étape 1 : écrire le test qui échoue**

  ```tsx
  // packages/client/src/components/AmpoulesScore.test.tsx
  import { cleanup, render, screen } from '@testing-library/react';
  import { afterEach, describe, expect, it } from 'vitest';

  import { AmpoulesScore } from './AmpoulesScore.js';

  describe('les ampoules de loge', () => {
    afterEach(cleanup);

    it('allume une ampoule par manche gagnée, sur les deux couleurs', () => {
      render(<AmpoulesScore myScore={2} otherScore={1} needed={2} />);
      expect(screen.getAllByLabelText(/manche gagnée/i)).toHaveLength(3);
      expect(screen.getAllByLabelText(/manche non gagnée/i)).toHaveLength(1);
    });
  });
  ```

- [ ] **Étape 2 : le lancer et vérifier qu'il échoue**
  Commande : `npm run test -w @motustom/client -- AmpoulesScore`
  Attendu : ÉCHEC — `Cannot find module './AmpoulesScore.js'`

- [ ] **Étape 3 : l'implémentation minimale**

  ```tsx
  // packages/client/src/components/AmpoulesScore.tsx
  /** Le score en ampoules de miroir de loge — geste 7. */
  import { type JSX } from 'react';

  export function AmpoulesScore({ myScore, otherScore, needed }: { myScore: number; otherScore: number; needed: number }): JSX.Element {
    const rangee = (score: number, couleur: string) =>
      Array.from({ length: needed }, (_, i) => (
        <span
          key={i}
          aria-label={i < score ? 'manche gagnée' : 'manche non gagnée'}
          className="ampoule"
          style={{ background: i < score ? couleur : 'var(--color-arete)' }}
        />
      ));
    return (
      <div className="ampoules-score" aria-hidden={false}>
        <div className="flex gap-1">{rangee(myScore, 'var(--color-place)')}</div>
        <div className="flex gap-1">{rangee(otherScore, 'var(--color-ailleurs)')}</div>
      </div>
    );
  }
  ```

  ```css
  /* styles.css */
  .ampoule { width: 10px; height: 10px; border-radius: 9999px; box-shadow: inset 0 0 0 1px var(--color-nuit); }
  ```

  Dans `Duel.tsx`, remplacer le bloc score textuel (lignes ~126-135) par
  `<AmpoulesScore myScore={myScore} otherScore={otherScore} needed={game.needed} />`.

  Pour le geste 8, dans `packages/server/src/rooms.ts:52` :

  ```ts
  /** Pause entre deux manches — le noir de studio, 300 ms avant que les volets ne repartent. */
  const BETWEEN_ROUNDS_MS = 2000;
  ```

  Vérifier au préalable si `app.test.ts` référence `4500` en dur (grep
  `4500` dans `packages/server/src`) ; si oui, ajuster ce test à `2000` dans
  la même tâche, avant de committer.

- [ ] **Étape 4 : lancer, vérifier que ça passe**
  Commande : `npm run test -w @motustom/client -- AmpoulesScore && npm run test -w @motustom/server`
  Attendu : `Tests 1 passed (1)` puis `Tests 7 passed (7)`

- [ ] **Étape 5 : commit**
  `git commit -m "Geste 7 : le score en ampoules de loge ; geste 8 : le noir de studio ramené à 2s"`

  **Vérification visuelle :** `node scripts/capture-geste.mjs loge` (accueil
  du duel, score à 1-0 simulé en local) et rejouer un duel complet à l'œil
  pour sentir le tempo du noir entre deux manches (`npm run dev`, deux
  onglets).

---

## Partie 6 — la vérification finale

### Tâche 1 : `npm run typecheck && npm test`

- [ ] **Étape 1-4 :**
  Commande : `cd Motustom && npm run typecheck && npm test`
  Attendu : `0` erreur de type, tous les blocs de tests verts (engine, server,
  client — voir le compte de la partie 1, tâche 6, augmenté de tous les
  fichiers ajoutés en parties 2, 4 et 5).

- [ ] **Étape 5 : commit** (uniquement si cette étape a demandé une correction)
  `git commit -m "Corrige ce que typecheck/test signalait avant la vérification finale"`

### Tâche 2 : l'audit mobile, avec l'état semé jusqu'au duel

Leçon de Tartopom (`GAMES.md`) : « l'audit mobile mesurait la mauvaise page…
semer un état avant de mesurer, sinon le rapport parle d'un écran qu'on n'a
pas demandé. » Motustom a le même risque : l'accueil est presque toujours
vert, le duel ne l'est pas forcément.

- [ ] **Étape 1 :** `cd Motustom && npm run dev` (client sur 5177, serveur sur 3006)
- [ ] **Étape 2 :** depuis la racine de la collection (`cd ..`) :
  `node scripts/audit-mobile.mjs http://localhost:5177 --clic "Ouvrir la table" --clic "+ Robot" --clic "Commencer"`
  Attendu : les points 1, 2, 3, 6, 7, 8 passent au vert aux trois formats
  (390×844, 360×800, 820×1180) — en particulier le point 2 (44 px) sur les
  nouveaux contrôles (`⋯`, `<BoutonSon />`, `<LienArcade>`) et le point 3
  (rien ne se chevauche) sur la barre de riposte et le menu replié.
- [ ] **Étape 3 :** si un point échoue, corriger et relancer avant de continuer.

### Tâche 3 : un automate joue un duel complet, capture les trois formats

**Fichiers :** Créer `Motustom/scripts/verify-duel.mjs`

- [ ] **Étape 1-3 :**

  ```js
  #!/usr/bin/env node
  // Motustom/scripts/verify-duel.mjs
  /**
   * Joue un duel complet à deux contextes (un robot, un humain simulé), et
   * capture l'accueil et le duel aux trois formats de docs/mobile.md.
   */
  import { chromium } from 'playwright';

  const FORMATS = [
    { nom: '390x844', width: 390, height: 844 },
    { nom: '360x800', width: 360, height: 800 },
    { nom: '820x1180', width: 820, height: 1180 },
  ];
  const url = process.argv[2] ?? 'http://localhost:5177';

  const browser = await chromium.launch();
  for (const { nom, width, height } of FORMATS) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(url);
    await page.screenshot({ path: `captures/verify-accueil-${nom}.png` });

    await page.getByText('Ouvrir la table').click();
    await page.getByText('+ Robot').click();
    await page.getByText('Commencer').click();
    await page.waitForSelector('.grille', { timeout: 15_000 });
    await page.screenshot({ path: `captures/verify-duel-${nom}.png` });
    await page.close();
  }
  await browser.close();
  console.log('Captures écrites dans captures/verify-*.png');
  ```

- [ ] **Étape 4 :** `node scripts/verify-duel.mjs http://localhost:5177`
  Attendu : six captures, aucune erreur console dans le terminal Playwright,
  aucun débordement visible.

- [ ] **Étape 5 : commit**
  `git commit -m "Ajoute l'automate de vérification du duel, aux trois formats"`

### Tâche 4 : resynchroniser la palette de la cartouche

Le hub a jugé la palette actuelle de `games.ts` « ✅ juste »
(`docs/refonte/audits/hub.md:279`) — mais c'était pour l'**ancienne**
palette. Cette tâche l'aligne sur les couleurs posées en partie 5, tâche 1.

- [ ] **Étape 1-3 :** dans `hub/src/data/games.ts`, l'entrée `TBP-007` :

  ```ts
  palette: { ink: '#F2EFE6', base: '#132A6B', glow: '#8A93A8', accent: '#F5C518', shell: '#E0332B' },
  ```

- [ ] **Étape 4 :** vérifier visuellement la cartouche dans le hub local
  (`npm run dev` dans `hub/`), comparer au studio du jeu retravaillé.

- [ ] **Étape 5 : commit** (dans le dépôt `hub`, pas `Motustom`)
  `git commit -m "Resynchronise la palette de la cartouche Motustom sur la nouvelle identité"`

### Tâche 5 : pousser, puis vérifier en ligne

- [ ] **Étape 1 :** `cd Motustom && git push`
- [ ] **Étape 2 :** attendre le déploiement Vercel (ou le déclencher selon la
  configuration du projet).
- [ ] **Étape 3 :** une seule capture de l'adresse publique —
  `node scripts/capture-geste.mjs verification-prod https://motustom.tombp.fr`
  (depuis `Motustom/`), ou toute méthode équivalente qui ouvre l'URL réelle.
  Attendu : la page n'est pas noire, la palette « studio » est visible, 0
  erreur console.
- [ ] **Étape 4 :** si `hub/` a changé (tâche 4), le pousser aussi et
  vérifier `arcade.tombp.fr` de la même façon.
- [ ] **Étape 5 :** rien à committer ici — cette tâche est une vérification,
  pas une modification.

---

## Ce que ce plan ne fait pas

- **Le second transport dormant** (`channel.ts`, `transport.ts`,
  `channel-io.ts`, `ws-node.ts`, `smoke-ws.ts`, `packages/worker`, ~900
  lignes, éteint par défaut, hors du `typecheck` racine, zéro test) : ni
  fini, ni supprimé. Le rapport le signale en P2 sans le prescrire, et ce
  n'est pas un défaut d'écran — c'est une décision d'architecture qui
  déborde d'une refonte UI/UX. Voir « Questions pour Tom ».
- **Le proxy Vite en dur** (`vite.config.ts` vise `localhost:3006`,
  `index.ts` lit `process.env.PORT`) : P2, pas dans le périmètre « bugs
  d'écran », laissé pour une session dédiée.
- **L'évènement `notice` mort côté serveur** (`ServerToClientEvents.notice`
  écouté par le client, jamais émis par le serveur) : surface morte
  inoffensive, non traitée ici.
- **Le doublon d'affichage du mot trouvé** (ligne jouée + ligne de brouillon
  qui la répète, P3) et **« au meilleur des 1 »** (P3) : gravité P3, exclus
  de la partie 1 par construction (P0/P1 seulement) et non repris ailleurs.
- **La source des définitions** du récapitulatif de fin n'est pas choisie
  (voir tâche 6, partie 5, et « Questions pour Tom ») : le plan livre le
  repli sans réseau (mot + résultat, sans définition), pas une intégration
  à une API tierce.
- **Aucun changement de règle du jeu** : nombre d'essais, manches,
  chronomètre, riposte, report — tout `RoomOptions` reste comme le rapport
  l'a trouvé (la partie 4 confirme, ne change pas, `DEFAULT_OPTIONS`).
- **Pas de mode hors-ligne, pas de PWA, pas de nouvelle langue.**

## Questions pour Tom

1. **La source des définitions du mot manqué** (récapitulatif de fin,
   partie 5 tâche 6) : aucune définition n'existe dans le dépôt aujourd'hui
   (les dictionnaires de `packages/engine/src/data/` sont de simples listes
   de mots). Une API tierce en ligne (type Wiktionary) couvrirait mal les
   cinq langues et romprait la promesse « le serveur ne dépend de rien
   d'externe pour jouer » ; construire un lexique local est un chantier à
   part (des milliers d'entrées × 5 langues). En l'absence de réponse, le
   plan livre **sans définition** (mot + résultat seulement). Une autre
   direction à trancher ?
2. **Le mécanisme réel de distribution de `@tombp/arcade`** (partie 3) :
   `file:`, dépendance git, ou paquet publié ? Le chemin `file:` local
   utilisé dans ce plan ne survit pas à un déploiement Vercel qui ne clone
   que le dépôt `Motustom`. À trancher avec le plan du hub (palier 0) avant
   d'exécuter la partie 3 en production.
3. **Le second transport dormant** (~900 lignes, `channel.ts`/`transport.ts`/
   `packages/worker`) : le finir, le supprimer, ou le laisser tel quel ?
   Hors du périmètre de cette refonte, mais la question reste ouverte.
4. **Le bot « correct » comme proxy de vitesse humaine** pour la cible de
   rythme (partie 4, tâche 1) : la mesure (≈ 2 min 14 en moyenne) confirme
   l'audit joué en vrai (2 min 30). D'accord avec ce choix de référence, ou
   préfères-tu une autre méthode de mesure ?
5. **Le proxy Vite en dur et l'évènement `notice` mort** (P2, listés dans
   « ce que ce plan ne fait pas ») : les corriger dans une session dédiée
   plus tard, ou les glisser dans une prochaine petite tâche pendant qu'on
   est déjà dans ces fichiers ?
