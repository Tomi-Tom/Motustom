/**
 * Le duel : ma grille, la sienne, et le temps qui tourne pour les deux.
 *
 * Toute la mise en page découle d'une contrainte : **je dois pouvoir surveiller
 * l'adversaire sans quitter ma grille des yeux**. C'est la seule chose qui
 * distingue ce jeu d'un Motus solitaire. La silhouette vit donc à côté de la
 * grille sur un écran large, et juste au-dessus du clavier sur un téléphone —
 * jamais derrière un onglet, jamais plus bas que le pli.
 *
 * **L'écran ne défile pas.** C'est la règle qui gouverne tout le reste ici : la
 * hauteur est découpée une fois pour toutes en trois bandes — l'en-tête, la
 * grille, le clavier —, et la grille prend ce qui reste après les deux autres
 * (voir `.grille-zone` dans la feuille de style). Un jeu de frappe où il faut
 * faire défiler entre deux lettres est un jeu où l'on tape à l'aveugle : c'était
 * le cas au téléphone, où le clavier commençait trois cents pixels sous le pli.
 *
 * La hauteur est prise en `dvh` et non en `vh` : sur mobile, `vh` vaut la
 * fenêtre *barre d'adresse dépliée*, et le clavier du jeu se retrouvait coupé
 * en bas tant qu'on n'avait pas fait défiler une fois.
 *
 * Le clavier physique est branché ici plutôt que dans le composant clavier :
 * c'est une propriété de l'écran, pas du dessin des touches, et il doit
 * fonctionner même si le clavier virtuel est hors du champ de vision.
 */

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type JSX } from 'react';

import type { RoomView } from '@motustom/engine';
import { BoutonSon, EcranFin, LienArcade } from '@tombp/arcade';

import { AmpoulesScore } from '../components/AmpoulesScore.js';
import { BarreRiposte } from '../components/BarreRiposte.js';
import { Grid } from '../components/Grid.js';
import { Keyboard } from '../components/Keyboard.js';
import { Shadow } from '../components/Shadow.js';
import { optionsSummary } from '../components/Options.js';
import { leaveTable, rematch, submitGuess } from '../lib/actions.js';
import { useCountdown } from '../lib/clock.js';
import { myStatus } from '../lib/duelStatus.js';
import { onGameEvent } from '../lib/events.js';
import { presenceLabel } from '../lib/presence.js';
import { recapLines, type RoundRecap } from '../lib/recap.js';
import { battement, riposteOuverte } from '../audio/bruitages.js';
import { nameAtSeat, useStore } from '../lib/store.js';

export function Duel({ room, seat }: { room: RoomView; seat: number }): JSX.Element {
  const game = useStore((state) => state.game);
  const draft = useStore((state) => state.draft);
  const flipRow = useStore((state) => state.flipRow);
  const shake = useStore((state) => state.shake);
  const type = useStore((state) => state.type);
  const backspace = useStore((state) => state.backspace);
  const setDraft = useStore((state) => state.setDraft);
  const clockOffset = useStore((state) => state.clockOffset);

  const other = 1 - seat;
  const length = game?.round.length ?? 6;

  /**
   * La ligne de départ : première lettre imposée et lettres reportées.
   *
   * Posée à l'ouverture de chaque ligne plutôt qu'affichée par-dessus : le
   * joueur doit pouvoir effacer ce report (R51), donc il faut que ce soit sa
   * saisie, pas une décoration.
   */
  useEffect(() => {
    if (game === null || !game.canGuess || draft.length > 0) return;
    const first = game.round.firstLetter;
    if (first !== null) setDraft(first);
  }, [game, draft, setDraft]);

  // Le clavier physique. Il ne prend la main que si le joueur peut jouer, pour
  // laisser les raccourcis du navigateur tranquilles le reste du temps.
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;

      if (event.key === 'Enter') {
        event.preventDefault();
        void submitGuess();
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        backspace();
        return;
      }
      if (/^[a-zA-Zà-üÀ-Ü]$/.test(event.key)) {
        event.preventDefault();
        type(event.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [type, backspace]);

  // La riposte se fait savoir : sans ça, celui qu'elle concerne ne l'apprend
  // jamais (P0 de l'audit). L'évènement est diffusé aux deux sièges ; seul
  // celui qu'il vise réagit.
  useEffect(() => {
    return onGameEvent((event) => {
      if (event.type === 'riposte-opened' && event.seat === seat) {
        useStore.getState().pushNotice('Riposte : il vous reste un seul essai pour égaliser.', 'error');
        riposteOuverte();
      }
    });
  }, [seat]);

  /**
   * Le journal des manches passées, tenu ici parce qu'il n'existe nulle part
   * ailleurs : `GameView` ne porte que la manche courante, et le serveur ne
   * garde pas d'historique. On le reconstitue depuis le bus d'évènements —
   * combien de fois j'ai proposé un mot, si j'ai fini par le trouver — et il
   * alimente le récapitulatif de l'écran de fin.
   */
  const [historique, setHistorique] = useState<RoundRecap[]>([]);
  const essais = useRef(0);
  const trouveEn = useRef<number | null>(null);

  useEffect(() => {
    return onGameEvent((event) => {
      if (event.type === 'round-started') {
        essais.current = 0;
        trouveEn.current = null;
        return;
      }
      if (event.type === 'guessed' && event.seat === seat) {
        essais.current += 1;
        if (event.solved) trouveEn.current = essais.current;
        return;
      }
      if (event.type === 'round-over') {
        const solvedIn = trouveEn.current;
        setHistorique((passe) => [...passe, { word: event.word, winner: event.winner, mySolvedIn: solvedIn }]);
      }
    });
  }, [seat]);

  const deadline = room.deadlines[seat] ?? null;
  const remaining = useCountdown(deadline, clockOffset);
  const otherRemaining = useCountdown(room.deadlines[other] ?? null, clockOffset);

  // La présence de l'adversaire : le serveur la calcule et la diffuse à
  // chaque `sync` (`rooms.ts:roomView`), et aucun écran ne la lisait — un
  // adversaire parti restait affiché comme s'il jouait encore (P1 de l'audit).
  const otherPlayer = room.players.find((player) => player.seat === other);
  const otherPresenceMs = useCountdown(
    otherPlayer?.connected === false ? (otherPlayer.disconnectedUntil ?? null) : null,
    clockOffset,
  );
  const presence =
    otherPlayer === undefined ? null : presenceLabel(otherPlayer.name, otherPlayer.connected, otherPresenceMs);

  if (game === null) {
    return (
      <div className="plateau grid min-h-full place-items-center">
        <p className="text-sm text-(--color-craie-pale)">La partie se prépare…</p>
      </div>
    );
  }

  const roundOver = game.round.phase === 'over';
  /** Le verso de fin de manche : il n'apparaît pas quand c'est la partie qui finit. */
  const afficheLeVerso = roundOver && !game.over;
  const myScore = game.scores[seat] ?? 0;
  const otherScore = game.scores[other] ?? 0;
  const my = myStatus(game, seat);

  /** Où j'en suis : le nombre d'essais, ou la raison pour laquelle je n'en ai plus. */
  const etat = game.canGuess
    ? my.riposte
      ? 'Riposte : il vous reste un seul essai pour égaliser.'
      : `${String(my.triesLeft)} essais restants`
    : game.solved[seat] === true
      ? 'Vous avez trouvé.'
      : game.outOfTime[seat] === true
        ? 'Votre temps est écoulé.'
        : roundOver
          ? 'Manche terminée.'
          : 'Plus d’essai pour cette manche.';

  /** Ce que fait l'adversaire, dit en une phrase plutôt qu'en icônes. */
  const shadowStatus = ((): string => {
    if (game.solved[other] === true) return 'A trouvé le mot.';
    if (game.outOfTime[other] === true) return 'Temps écoulé.';
    if ((game.triesLeft[other] ?? 0) === 0) return 'Plus d’essai.';
    if (game.round.phase === 'riposte' && game.round.firstSolver === seat) {
      return 'Dernier essai pour égaliser.';
    }
    return `${String(game.triesLeft[other] ?? 0)} essais restants${
      otherRemaining === null ? '' : ` · ${formatClock(otherRemaining)}`
    }`;
  })();

  return (
    <div className="plateau flex h-[100dvh] min-h-full flex-col overflow-hidden">
      <main className="marge-cotes marge-haute relative z-10 mx-auto flex min-h-0 w-[min(64rem,100%)] flex-1 flex-col gap-2 sm:gap-3">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <AmpoulesScore myScore={myScore} otherScore={otherScore} needed={game.needed} />
            <span className="text-[11px] text-(--color-craie-pale)">
              manche {game.round.index} · au meilleur des {game.options.rounds}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {remaining !== null && (
              <span
                className="tnum rounded-md px-2.5 py-1 text-sm font-bold"
                style={{
                  background: remaining <= 15000 ? 'var(--color-place)' : 'var(--color-case)',
                  color: '#fff',
                }}
              >
                {formatClock(remaining)}
              </span>
            )}
            <LienArcade id="TBP-007" />
            <BoutonSon />
            <MenuPartie />
          </div>
        </header>

        {/* Le corps : la grille et le clavier. En portrait ils s'empilent, en
            paysage écrasé ils se mettent côte à côte — voir `.duel-corps`. */}
        <div className="duel-corps flex min-h-0 flex-1 flex-col gap-2 sm:gap-3">
        {/* La bande souple : elle prend toute la hauteur que l'en-tête et le
            clavier laissent, et la grille s'y ajuste. La silhouette est calée
            en haut — étirée sur la hauteur de la grille, elle devenait une
            grande carte vide qui attirait l'œil pour ne rien montrer. */}
        <div className="duel-grille flex min-h-0 flex-1 gap-3">
          <div className="relative flex min-h-0 flex-1 flex-col gap-2">
            <BarreRiposte active={my.riposte} />
            <div className="grille-zone flex-1">
              <Grid
                length={length}
                tries={game.options.tries}
                rows={game.rows}
                draft={draft}
                carry={game.carry}
                active={game.canGuess}
                flipRow={flipRow}
                shake={shake}
              />
            </div>

            {/* Tant que la manche court, la ligne d'état vit au pied de la
                grille. Dès qu'elle s'achève, l'annonce du verso prend cette
                place exacte — `position: absolute`, calée en bas de la même
                colonne : garder les deux, c'était les superposer, et rendre
                illisible la phrase qui dit pourquoi l'on s'est arrêté. Elle
                déménage donc dans l'annonce, qui la dit une seule fois. */}
            {!afficheLeVerso && (
              <p className="shrink-0 text-center text-xs text-(--color-craie-pale)">{etat}</p>
            )}

            {/* Geste 6 : le retournement du plateau.
                La fin d'une manche est le seul moment d'apprentissage du jeu —
                celui où l'on découvre le mot en regardant ce qu'on a essayé.
                Un voile plein écran cachait très exactement la leçon. L'annonce
                se pose maintenant au pied de la grille, qui reste lisible. */}
            <AnimatePresence>
              {afficheLeVerso && (
                <motion.div
                  role="status"
                  aria-live="assertive"
                  className="duel-verso"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <p className="text-[11px] tracking-[0.2em] text-(--color-craie-pale) uppercase">
                    Manche {game.round.index}
                  </p>
                  <p className="font-(family-name:--font-display) text-2xl">
                    Le mot était {game.round.word ?? '—'}
                  </p>
                  <p className="text-sm text-(--color-craie-pale)">
                    {game.round.winner === null
                      ? 'Manche nulle'
                      : game.round.winner === seat
                        ? 'Manche pour vous'
                        : `Manche pour ${nameAtSeat(room, game.round.winner)}`}
                    {' · '}
                    <span className="tnum">
                      {myScore} – {otherScore}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-(--color-craie-pale)">{etat}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Un seul dessin, une seule colonne, à droite de ma grille et à
              toutes les tailles. Le timbre couché du téléphone faisait des
              cases de six pixels fixes : on voyait qu'il se passait quelque
              chose, on ne voyait pas quoi. En colonne, la case suit la
              largeur qu'on lui donne. */}
          <div className="duel-silhouette shrink-0">
            <Shadow
              length={length}
              tries={game.options.tries}
              rows={game.shadow}
              name={nameAtSeat(room, other)}
              status={presence ?? shadowStatus}
              onBattement={battement}
            />
          </div>
        </div>

        {/* Le bas de l'écran : ce sur quoi le pouce tape, et rien d'autre. */}
        <div
          className={`duel-clavier marge-basse flex shrink-0 flex-col justify-center gap-2${
            my.riposte ? ' duel-clavier--retracte' : ''
          }`}
        >
          <Keyboard
            letters={game.letters}
            disabled={!game.canGuess}
            onLetter={type}
            onBackspace={backspace}
            onSubmit={() => void submitGuess()}
          />

          {/* Le rappel des règles se consulte, il ne se joue pas : au téléphone
              il céderait sa ligne au clavier, on le replie derrière l'en-tête. */}
          <p className="hidden text-center text-[11px] text-(--color-craie-pale) sm:block">
            {optionsSummary(game.options)}
          </p>
        </div>
        </div>
      </main>

      <AnimatePresence>
        {roundOver && game.over && (
          <motion.div
            className="fixed inset-0 z-20 grid place-items-center overflow-y-auto"
            style={{ background: 'var(--color-nuit)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* La fin de la **partie** est l'écran type de la collection : le
                même verdict, le même chiffre, et surtout les trois mêmes
                actions dans le même ordre (REJOUER · ARCADE · PARTAGER) d'un
                jeu à l'autre. La `couleur` est donnée explicitement : le
                paquet la devine sur le mot « gagne », qui apparaît aussi bien
                quand c'est l'adversaire qui gagne. */}
            <EcranFin
              id="TBP-007"
              verdict={
                game.champion === null
                  ? 'ÉGALITÉ'
                  : game.champion === seat
                    ? 'VOUS GAGNEZ'
                    : `${nameAtSeat(room, game.champion).toUpperCase()} GAGNE`
              }
              couleur={game.champion === null ? 'neutre' : game.champion === seat ? 'gagne' : 'perdu'}
              chiffre={`${String(myScore)} – ${String(otherScore)}`}
              lignes={
                historique.length > 0
                  ? recapLines(historique, seat)
                  : [`Le mot de la dernière manche était ${game.round.word ?? '—'}.`]
              }
              surRejouer={() => void rematch()}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Le menu de la partie : « Abandonner », et ce qu'on y ajoutera.
 *
 * Le bouton d'abandon était jusqu'ici l'élément le plus proéminent de
 * l'en-tête, juste au-dessus de la grille, sur le trajet du pouce. La sortie
 * d'un jeu ne se met pas là où l'on tape.
 *
 * Un état React plutôt qu'un `<details>` : tant que le menu est fermé, son
 * contenu n'existe pas du tout — ni pour le pouce, ni pour le lecteur
 * d'écran, ni pour la tabulation. Un `<details>` fermé garde ses enfants dans
 * l'arbre, et c'est précisément ce qu'on ne veut pas d'une commande qui met
 * fin à la partie.
 */
function MenuPartie(): JSX.Element {
  const [ouvert, setOuvert] = useState(false);
  const boite = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const fermer = (event: Event): void => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && event.target instanceof Node && boite.current?.contains(event.target) === true) {
        return;
      }
      setOuvert(false);
    };
    window.addEventListener('keydown', fermer);
    window.addEventListener('pointerdown', fermer);
    return () => {
      window.removeEventListener('keydown', fermer);
      window.removeEventListener('pointerdown', fermer);
    };
  }, [ouvert]);

  return (
    <div className="duel-menu" ref={boite}>
      <button
        type="button"
        className="btn btn--sourd duel-menu__bouton"
        aria-label="Options de la partie"
        aria-expanded={ouvert}
        onClick={() => setOuvert((etat) => !etat)}
      >
        ⋯
      </button>
      {ouvert && (
        <div className="duel-menu__corps carte">
          <button type="button" className="btn btn--sourd w-full" onClick={() => void leaveTable()}>
            Abandonner
          </button>
        </div>
      )}
    </div>
  );
}

/** Le temps restant, en minutes et secondes quand il en faut. */
function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return min === 0 ? `${String(sec)} s` : `${String(min)}:${String(sec).padStart(2, '0')}`;
}
