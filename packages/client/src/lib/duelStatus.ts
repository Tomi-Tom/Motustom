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
