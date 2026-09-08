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
    const casse = vi.fn(() => {
      throw new Error('boum');
    });
    const marche = vi.fn();
    onGameEvent(casse);
    onGameEvent(marche);
    emitGameEvents([{ type: 'out-of-time', seat: 0 }]);
    expect(marche).toHaveBeenCalledTimes(1);
  });
});
