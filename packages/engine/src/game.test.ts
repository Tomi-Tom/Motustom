/**
 * La machine à états : la course, la riposte, les refus et le score.
 *
 * Les tests travaillent sur un dictionnaire minuscule construit sur place. Le
 * vrai dictionnaire ne prouverait rien de plus et rendrait chaque cas illisible :
 * ce qui compte ici est la mécanique, pas le vocabulaire.
 */

import { describe, expect, it } from 'vitest';

import {
  applyAction,
  canGuess,
  createGame,
  maxRounds,
  neededWins,
  sanitizeOptions,
  startNextRound,
} from './game.js';
import { IllegalActionError, type GameState, type RoomOptions } from './types.js';
import { viewFor } from './views.js';

const WORDS = ['SALUT', 'SAPIN', 'PARIS', 'ELLES', 'SOLDE', 'TABLE', 'MARIE', 'CARTE'];
const DICT = new Set(WORDS);

function start(over: Partial<RoomOptions> = {}, word = 'SALUT') {
  return createGame({
    options: { ...sanitizeOptions({}), firstLetter: false, ...over },
    word,
  });
}

/** Joue un mot pour un siège et rend le pas obtenu. */
function guess(state: GameState, seat: number, word: string) {
  return applyAction(state, { type: 'guess', word }, { accepted: DICT, actor: seat });
}

/**
 * Le plus petit nombre d'essais qu'une table accepte (R61).
 *
 * `sanitizeOptions` refuse tout ce qui n'est pas dans la liste : demander
 * `tries: 1` pour raccourcir un test rend silencieusement six essais, et le test
 * mesure alors autre chose que ce qu'il annonce.
 */
const MIN_TRIES = 4;

/** Épuise les essais d'un siège sans jamais tomber sur le mot cherché. */
function exhaust(state: GameState, seat: number, target: string): GameState {
  let current = state;
  const wrong = WORDS.filter((word) => word !== target);
  for (let i = 0; i < MIN_TRIES; i += 1) {
    const word = wrong[i];
    if (word === undefined) throw new Error('Pas assez de mots faux dans le dictionnaire de test');
    current = guess(current, seat, word).state;
  }
  return current;
}

describe('sanitizeOptions', () => {
  it('R68 — une option inconnue retombe sur son défaut', () => {
    const options = sanitizeOptions({ lang: 'klingon', tries: 99, rounds: 4, clockSec: 7 });
    expect(options.lang).toBe('fr');
    expect(options.tries).toBe(6);
    expect(options.rounds).toBe(3);
    expect(options.clockSec).toBe(90);
  });

  it('R66 — « varie » est une valeur légitime, pas une erreur', () => {
    expect(sanitizeOptions({ length: null }).length).toBeNull();
    expect(sanitizeOptions({ length: 8 }).length).toBe(8);
    expect(sanitizeOptions({ length: 42 }).length).toBe(6);
  });

  it('accepte n’importe quelle entrée sans jeter', () => {
    expect(() => sanitizeOptions(null)).not.toThrow();
    expect(() => sanitizeOptions('bonjour')).not.toThrow();
    expect(sanitizeOptions(undefined)).toEqual(sanitizeOptions({}));
  });
});

describe('les refus qui ne coûtent pas d’essai', () => {
  it('R20 — un mot de la mauvaise longueur', () => {
    const { state } = start();
    expect(() => guess(state, 0, 'SEL')).toThrow(IllegalActionError);
    expect(state.players[0]?.guesses).toHaveLength(0);
  });

  it('R21 — un mot absent du dictionnaire', () => {
    const { state } = start();
    try {
      guess(state, 0, 'XXXXX');
      expect.unreachable('aurait dû refuser');
    } catch (error) {
      expect((error as IllegalActionError).code).toBe('unknown-word');
    }
    expect(state.players[0]?.guesses).toHaveLength(0);
  });

  it('R23 — deux fois le même mot', () => {
    const first = guess(start().state, 0, 'SAPIN');
    try {
      guess(first.state, 0, 'SAPIN');
      expect.unreachable('aurait dû refuser');
    } catch (error) {
      expect((error as IllegalActionError).code).toBe('already-tried');
    }
    expect(first.state.players[0]?.guesses).toHaveLength(1);
  });

  it('R50 — la première lettre imposée', () => {
    const { state } = start({ firstLetter: true }, 'SALUT');
    try {
      guess(state, 0, 'PARIS');
      expect.unreachable('aurait dû refuser');
    } catch (error) {
      expect((error as IllegalActionError).code).toBe('bad-first-letter');
    }
    expect(() => guess(state, 0, 'SAPIN')).not.toThrow();
  });

  it('R24 — plus d’essai disponible', () => {
    const state = exhaust(start({ tries: MIN_TRIES }).state, 0, 'SALUT');
    try {
      guess(state, 0, 'SOLDE');
      expect.unreachable('aurait dû refuser');
    } catch (error) {
      expect((error as IllegalActionError).code).toBe('no-tries-left');
    }
  });

  it('R12 — un mot accentué ou en minuscules est compris', () => {
    const step = guess(start(undefined, 'SALUT').state, 0, ' sàlut ');
    expect(step.state.players[0]?.guesses[0]?.word).toBe('SALUT');
    expect(step.state.players[0]?.solved).toBe(true);
  });
});

describe('R130 — l’état d’entrée n’est jamais modifié', () => {
  it('une proposition construit un nouvel état', () => {
    const { state } = start();
    Object.freeze(state);
    Object.freeze(state.players);
    Object.freeze(state.round);
    expect(() => guess(state, 0, 'SAPIN')).not.toThrow();
    expect(state.players[0]?.guesses).toHaveLength(0);
  });
});

describe('la course', () => {
  it('R4, R40 — sans riposte, le premier qui trouve prend la manche', () => {
    const { state } = start({ riposte: false });
    const step = guess(state, 0, 'SALUT');
    expect(step.state.round.winner).toBe(0);
    expect(step.state.round.phase).toBe('over');
    expect(step.state.players[0]?.score).toBe(1);
    expect(step.events.some((event) => event.type === 'round-over')).toBe(true);
  });

  it('R41 — avec riposte, l’adversaire garde un dernier essai', () => {
    const step = guess(start({ riposte: true }).state, 0, 'SALUT');
    expect(step.state.round.phase).toBe('riposte');
    expect(step.state.round.firstSolver).toBe(0);
    expect(step.state.round.winner).toBeNull();
    expect(canGuess(step.state, 1)).toBe(true);
    // Celui qui a trouvé ne rejoue pas.
    expect(canGuess(step.state, 0)).toBe(false);
  });

  it('R41 — la riposte réussie rend la manche nulle', () => {
    let state = guess(start({ riposte: true }).state, 0, 'SALUT').state;
    const step = guess(state, 1, 'SALUT');
    expect(step.state.round.winner).toBeNull();
    expect(step.state.players[0]?.score).toBe(0);
    expect(step.state.players[1]?.score).toBe(0);
  });

  it('R41 — la riposte manquée laisse la manche au premier', () => {
    let state = guess(start({ riposte: true }).state, 0, 'SALUT').state;
    const step = guess(state, 1, 'SAPIN');
    expect(step.state.round.winner).toBe(0);
    expect(step.state.players[0]?.score).toBe(1);
  });

  it('R41 — pas de riposte pour qui n’a plus d’essai', () => {
    const state = exhaust(start({ riposte: true, tries: MIN_TRIES }).state, 1, 'SALUT');
    const step = guess(state, 0, 'SALUT');
    expect(step.state.round.phase).toBe('over');
    expect(step.state.round.winner).toBe(0);
  });

  it('R42 — deux joueurs à sec font une manche nulle', () => {
    let state = exhaust(start({ tries: MIN_TRIES }).state, 0, 'SALUT');
    // Le dernier essai du second joueur doit clore la manche de lui-même.
    for (let i = 0; i < MIN_TRIES - 1; i += 1) {
      state = guess(state, 1, WORDS.filter((word) => word !== 'SALUT')[i] ?? '').state;
    }
    expect(state.round.phase).toBe('racing');
    const step = guess(state, 1, 'CARTE');
    expect(step.state.round.phase).toBe('over');
    expect(step.state.round.winner).toBeNull();
    expect(step.state.players.every((player) => player.score === 0)).toBe(true);
  });

  it('R24 — un joueur à sec n’arrête pas l’autre', () => {
    const state = exhaust(start({ tries: MIN_TRIES }).state, 0, 'SALUT');
    expect(canGuess(state, 0)).toBe(false);
    expect(canGuess(state, 1)).toBe(true);
    expect(state.round.phase).toBe('racing');
  });
});

describe('le temps', () => {
  it('R70 — le temps écoulé ferme la grille de son joueur', () => {
    const step = applyAction(start().state, { type: 'timeout' }, { accepted: DICT, actor: 0 });
    expect(step.state.players[0]?.outOfTime).toBe(true);
    expect(canGuess(step.state, 0)).toBe(false);
    expect(canGuess(step.state, 1)).toBe(true);
  });

  it('R71 — les deux temps écoulés font une manche nulle', () => {
    let state = applyAction(start().state, { type: 'timeout' }, { accepted: DICT, actor: 0 }).state;
    const step = applyAction(state, { type: 'timeout' }, { accepted: DICT, actor: 1 });
    expect(step.state.round.phase).toBe('over');
    expect(step.state.round.winner).toBeNull();
  });

  it('R70 — le temps écoulé pendant la riposte donne la manche au premier', () => {
    const solved = guess(start({ riposte: true }).state, 0, 'SALUT').state;
    const step = applyAction(solved, { type: 'timeout' }, { accepted: DICT, actor: 1 });
    expect(step.state.round.winner).toBe(0);
  });
});

describe('les manches et la partie', () => {
  it('R5 — il faut la majorité des manches', () => {
    expect(neededWins(1)).toBe(1);
    expect(neededWins(3)).toBe(2);
    expect(neededWins(5)).toBe(3);
    expect(neededWins(7)).toBe(4);
  });

  it('R5 — la partie s’arrête dès la majorité atteinte', () => {
    const first = guess(start({ rounds: 1, riposte: false }).state, 0, 'SALUT');
    expect(first.state.over).toBe(true);
    expect(first.state.champion).toBe(0);
    expect(first.events.some((event) => event.type === 'game-over')).toBe(true);
  });

  it('R43 — une manche nulle ne compte pour personne et la partie continue', () => {
    let state = exhaust(start({ rounds: 1, tries: MIN_TRIES }).state, 0, 'SALUT');
    state = exhaust(state, 1, 'SALUT');
    expect(state.round.winner).toBeNull();
    expect(state.over).toBe(false);
  });

  it('R45 — une suite de nulles finit par être tranchée', () => {
    expect(maxRounds(1)).toBe(3);
    let state = start({ rounds: 1, tries: MIN_TRIES }).state;
    // Trois manches nulles d'affilée : au plafond, la partie s'arrête.
    for (let round = 1; round <= 3; round += 1) {
      state = exhaust(state, 0, 'SALUT');
      state = exhaust(state, 1, 'SALUT');
      if (round < 3) state = startNextRound(state, 'SALUT').state;
    }
    expect(state.over).toBe(true);
    // Personne n'a rien gagné : l'égalité reste une égalité.
    expect(state.champion).toBeNull();
  });

  it('la manche suivante repart à zéro sans effacer le score', () => {
    const won = guess(start({ rounds: 3, riposte: false }).state, 0, 'SALUT').state;
    const next = startNextRound(won, 'PARIS').state;
    expect(next.round.index).toBe(2);
    expect(next.round.word).toBe('PARIS');
    expect(next.players[0]?.guesses).toHaveLength(0);
    expect(next.players[0]?.solved).toBe(false);
    expect(next.players[0]?.score).toBe(1);
  });

  it('on ne saute pas une manche en cours', () => {
    expect(() => startNextRound(start().state, 'PARIS')).toThrow(IllegalActionError);
  });

  it('R73 — l’abandon donne la partie à l’adversaire', () => {
    const step = applyAction(start().state, { type: 'forfeit' }, { accepted: DICT, actor: 1 });
    expect(step.state.over).toBe(true);
    expect(step.state.champion).toBe(0);
  });
});

describe('R11, R44 — ce que la vue laisse voir', () => {
  it('le mot reste caché tant que la manche court', () => {
    const state = guess(start().state, 0, 'SAPIN').state;
    expect(viewFor(state, 0).round.word).toBeNull();
    expect(viewFor(state, 1).round.word).toBeNull();
  });

  it('le mot est révélé aux deux à la fin de la manche', () => {
    const state = guess(start({ riposte: false }).state, 0, 'SALUT').state;
    expect(viewFor(state, 0).round.word).toBe('SALUT');
    expect(viewFor(state, 1).round.word).toBe('SALUT');
  });

  it('la grille de l’adversaire n’expose que ses marques', () => {
    const state = guess(start().state, 1, 'PARIS').state;
    const mine = viewFor(state, 0);
    expect(mine.rows).toHaveLength(0);
    expect(mine.shadow).toHaveLength(1);
    // La silhouette est un tableau de marques : aucune lettre n'y figure.
    expect(mine.shadow[0]).toHaveLength(5);
    expect(JSON.stringify(mine.shadow)).not.toContain('PARIS');
    expect(JSON.stringify(mine)).not.toContain('PARIS');
  });

  it('R50 — la première lettre est publique quand l’option la donne', () => {
    const withHint = viewFor(start({ firstLetter: true }, 'SALUT').state, 1);
    expect(withHint.round.firstLetter).toBe('S');
    const without = viewFor(start({ firstLetter: false }, 'SALUT').state, 1);
    expect(without.round.firstLetter).toBeNull();
    expect(JSON.stringify(without)).not.toContain('SALUT');
  });
});
