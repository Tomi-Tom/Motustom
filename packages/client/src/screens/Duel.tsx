/**
 * Le duel : ma grille, la sienne, et le temps qui tourne pour les deux.
 *
 * Toute la mise en page découle d'une contrainte : **je dois pouvoir surveiller
 * l'adversaire sans quitter ma grille des yeux**. C'est la seule chose qui
 * distingue ce jeu d'un Motus solitaire. La silhouette vit donc à côté de la
 * grille sur un écran large, et juste au-dessus du clavier sur un téléphone —
 * jamais derrière un onglet, jamais plus bas que le pli.
 *
 * Le clavier physique est branché ici plutôt que dans le composant clavier :
 * c'est une propriété de l'écran, pas du dessin des touches, et il doit
 * fonctionner même si le clavier virtuel est hors du champ de vision.
 */

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, type JSX } from 'react';

import type { RoomView } from '@motustom/engine';

import { BackToHub } from '../components/BackToHub.js';
import { Grid } from '../components/Grid.js';
import { Keyboard } from '../components/Keyboard.js';
import { Shadow } from '../components/Shadow.js';
import { optionsSummary } from '../components/Options.js';
import { leaveTable, rematch, submitGuess } from '../lib/actions.js';
import { useCountdown } from '../lib/clock.js';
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

  const deadline = room.deadlines[seat] ?? null;
  const remaining = useCountdown(deadline, clockOffset);
  const otherRemaining = useCountdown(room.deadlines[other] ?? null, clockOffset);

  if (game === null) {
    return (
      <div className="plateau grid min-h-full place-items-center">
        <p className="text-sm text-(--color-craie-pale)">La partie se prépare…</p>
      </div>
    );
  }

  const roundOver = game.round.phase === 'over';
  const myScore = game.scores[seat] ?? 0;
  const otherScore = game.scores[other] ?? 0;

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
    <div className="plateau min-h-full">
      <main className="relative z-10 mx-auto flex w-[min(64rem,100%)] flex-col gap-3 p-3 pb-6 sm:p-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <span className="font-(family-name:--font-display) text-2xl">
              <span style={{ color: 'var(--color-place)' }}>{myScore}</span>
              <span className="mx-1.5 text-(--color-craie-pale)">–</span>
              <span style={{ color: 'var(--color-ailleurs)' }}>{otherScore}</span>
            </span>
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
            <BackToHub />
            <button type="button" className="btn btn--sourd text-xs" onClick={() => void leaveTable()}>
              Abandonner
            </button>
          </div>
        </header>

        {/* La silhouette est calée en haut : étirée sur la hauteur de la
            grille, elle devenait une grande carte vide qui attirait l'œil pour
            ne rien montrer. */}
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="flex flex-col gap-3">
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

            <p className="text-center text-xs text-(--color-craie-pale)">
              {game.canGuess
                ? `${String(game.triesLeft[seat] ?? 0)} essais restants`
                : game.solved[seat] === true
                  ? 'Vous avez trouvé.'
                  : game.outOfTime[seat] === true
                    ? 'Votre temps est écoulé.'
                    : roundOver
                      ? 'Manche terminée.'
                      : 'Plus d’essai pour cette manche.'}
            </p>
          </div>

          <Shadow
            length={length}
            tries={game.options.tries}
            rows={game.shadow}
            name={nameAtSeat(room, other)}
            status={shadowStatus}
          />
        </div>

        <Keyboard
          letters={game.letters}
          disabled={!game.canGuess}
          onLetter={type}
          onBackspace={backspace}
          onSubmit={() => void submitGuess()}
        />

        <p className="text-center text-[11px] text-(--color-craie-pale)">
          {optionsSummary(game.options)}
        </p>
      </main>

      <AnimatePresence>
        {roundOver && (
          <motion.div
            className="fixed inset-0 z-20 grid place-items-center p-4"
            style={{ background: 'rgb(7 18 50 / 0.86)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="carte flex w-[min(28rem,100%)] flex-col items-center gap-3 p-6 text-center"
              initial={{ scale: 0.94, y: 8 }}
              animate={{ scale: 1, y: 0 }}
            >
              <p className="text-[11px] tracking-[0.2em] text-(--color-craie-pale) uppercase">
                {game.over ? 'Fin de la partie' : `Manche ${String(game.round.index)}`}
              </p>
              <p className="font-(family-name:--font-display) text-3xl">
                {game.over
                  ? game.champion === null
                    ? 'Égalité'
                    : game.champion === seat
                      ? 'Vous gagnez'
                      : `${nameAtSeat(room, game.champion)} gagne`
                  : game.round.winner === null
                    ? 'Manche nulle'
                    : game.round.winner === seat
                      ? 'Manche pour vous'
                      : `Manche pour ${nameAtSeat(room, game.round.winner)}`}
              </p>
              <p className="text-sm text-(--color-craie-pale)">
                Le mot était{' '}
                <strong className="font-(family-name:--font-display) text-lg text-(--color-craie)">
                  {game.round.word ?? '—'}
                </strong>
              </p>
              <p className="tnum text-sm">
                {myScore} – {otherScore}
              </p>
              {game.over ? (
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" className="btn" onClick={() => void rematch()}>
                    Revanche
                  </button>
                  <a href="https://arcade.tombp.fr" className="btn btn--sourd">
                    Retour à l’arcade
                  </a>
                </div>
              ) : (
                <p className="text-xs text-(--color-craie-pale)">La manche suivante arrive…</p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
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
