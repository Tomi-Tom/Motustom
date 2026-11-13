import { describe, expect, it } from 'vitest';

import { applyAction, createGame } from './game.js';
import { drawReason, endExplanation, essais, roundOutcome } from './texts.js';
import { viewFor } from './views.js';

describe('les textes du moteur (audit P2-15)', () => {
  it('accorde « essai » : 0 et 1 au singulier', () => {
    expect(essais(0)).toBe('0 essai');
    expect(essais(1)).toBe('1 essai');
    expect(essais(2)).toBe('2 essais');
    expect(essais(1, 'restant')).toBe('1 essai restant');
    expect(essais(3, 'restant')).toBe('3 essais restants');
  });

  it('R41, R42 — une manche nulle se dit nulle', () => {
    expect(roundOutcome(null, 0)).toBe('nulle');
    expect(roundOutcome(1, 1)).toBe('gagnée');
    expect(roundOutcome(1, 0)).toBe('perdue');
    expect(drawReason(true)).toMatch(/riposte a égalisé/);
    expect(drawReason(false)).toMatch(/personne n’a trouvé/);
  });

  it('R73 — une victoire par forfait est expliquée, des deux côtés', () => {
    const { state } = createGame({ word: 'MAISON' });
    const gone = applyAction(state, { type: 'forfeit', cause: 'absence' }, { accepted: new Set(), actor: 1 });
    expect(gone.events).toEqual([{ type: 'game-over', champion: 0, scores: [0, 0], reason: 'absence', forfeitedBy: 1 }]);
    const winner = viewFor(gone.state, 0);
    expect(winner.endReason).toBe('absence');
    expect(endExplanation(winner.endReason ?? null, 0, winner.forfeitedBy ?? null, 'Margot')).toBe(
      'Victoire par forfait : Margot n’est pas revenu dans la minute.',
    );
    const left = applyAction(state, { type: 'forfeit' }, { accepted: new Set(), actor: 0 });
    expect(left.state.endReason).toBe('abandon');
    expect(endExplanation('abandon', 1, 0, 'Tom')).toBe('Victoire par forfait : Tom a quitté la partie.');
    expect(endExplanation('abandon', 0, 0, 'Margot')).toMatch(/Vous avez quitté/);
    expect(endExplanation('score', 0, null, 'Margot')).toBeNull();
  });

  it('R5 — une fin au score porte sa raison', () => {
    const { state } = createGame({ word: 'MAISON', options: { rounds: 1 } });
    const won = applyAction(state, { type: 'guess', word: 'MAISON' }, { accepted: new Set(['MAISON']), actor: 0 });
    // La riposte s'ouvre ; Margot rate, la partie est finie au score.
    const done = applyAction(won.state, { type: 'timeout' }, { accepted: new Set(), actor: 1 });
    expect(done.state.over).toBe(true);
    expect(done.state.endReason).toBe('score');
    expect(done.events.at(-1)).toMatchObject({ type: 'game-over', reason: 'score', forfeitedBy: null });
  });
});
