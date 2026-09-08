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
