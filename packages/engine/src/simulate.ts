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
import type { BotLevel } from './protocol.js';
import { createSeededRng } from './rng.js';
import type { RoomOptions } from './types.js';

import { roundBreakMs } from './pacing.js';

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
  /** Le vocabulaire des robots, du plus au moins fréquent ; la liste de tirage par défaut. */
  vocabulary: readonly string[] = pool,
): DuelSimulation {
  const rng = createSeededRng(seed);
  const drawWord = (): string => pool[rng.nextInt(pool.length)] ?? pool[0] ?? '';

  let { state } = createGame({ options, word: drawWord() });
  let rounds = 1;
  let finishedAt = 0;
  const length = (): number => state.round.length;
  const remaining: [number, number] = [1000, 1000];
  const think = (seat: 0 | 1): number => thinkDelay(level, rng, { length: length(), remaining: remaining[seat] });
  const nextReady: [number, number] = [think(0), think(1)];

  for (let guard = 0; guard < 4000 && !state.over; guard += 1) {
    const ready0 = canGuess(state, 0) ? nextReady[0] : Number.POSITIVE_INFINITY;
    const ready1 = canGuess(state, 1) ? nextReady[1] : Number.POSITIVE_INFINITY;
    if (!Number.isFinite(ready0) && !Number.isFinite(ready1)) break;

    const seat = ready0 <= ready1 ? 0 : 1;
    const when = seat === 0 ? ready0 : ready1;
    const choice = botGuess(
      vocabulary,
      state.players[seat]?.guesses ?? [],
      level,
      rng,
      options.firstLetter ? (state.round.word[0] ?? null) : null,
    );
    if (choice === null) {
      nextReady[seat] = Number.POSITIVE_INFINITY;
      continue;
    }

    remaining[seat] = choice.remaining;
    const step = applyAction(state, { type: 'guess', word: choice.word }, { accepted, actor: seat });
    state = step.state;
    finishedAt = when;

    if (state.round.phase === 'over' && !state.over) {
      rounds += 1;
      const resume = when + roundBreakMs(state.round.length);
      state = startNextRound(state, drawWord()).state;
      remaining[0] = 1000;
      remaining[1] = 1000;
      nextReady[0] = resume + think(0);
      nextReady[1] = resume + think(1);
    } else {
      nextReady[seat] = when + think(seat);
    }
  }

  return { ms: finishedAt, rounds };
}
