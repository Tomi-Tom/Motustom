/**
 * Le gestionnaire de tables, sans réseau, sur une horloge simulée.
 *
 * C'est ici que se vérifie ce qui ne se voit pas à l'écran : le hasard du
 * tirage, la reprise d'une place, les délais.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BETWEEN_ROUNDS_MS,
  RIPOSTE_MS,
  RIPOSTE_NO_CLOCK_MS,
  createSeededRng,
  pickableWords,
  revealMs,
  roundBreakMs,
  roundClockMs,
} from '@motustom/engine';

import { RoomManager, type Room } from './rooms.js';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-13T08:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

/** Une table à deux humains, lancée. */
async function duel(mgr: RoomManager, options: unknown = {}): Promise<Room> {
  const { room } = mgr.createRoom('Tom', options, `a-${String(Math.random())}`);
  mgr.joinRoom(room.code, 'Margot', undefined, `b-${String(Math.random())}`);
  const error = await mgr.start(room);
  expect(error).toBeNull();
  return room;
}

describe('le tirage du mot (audit P1-2)', () => {
  it('deux tables lancées dans la même milliseconde ne tirent pas le même mot', async () => {
    const words = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      // L'horloge est figée : seule une source indépendante de l'heure varie.
      const room = await duel(new RoomManager());
      words.add(room.game?.round.word ?? '');
    }
    expect(words.size).toBeGreaterThan(10);
  });

  it('la graine tirée de l’heure du serveur ne retrouve plus le mot', async () => {
    // L'attaque de l'audit : toutes les graines des 50 dernières
    // millisecondes avant `serverNow`, filtrées par la première lettre.
    let found = 0;
    const tries = 60;
    for (let i = 0; i < tries; i += 1) {
      vi.advanceTimersByTime(1 + ((i * 7919) % 5000));
      const room = await duel(new RoomManager());
      const word = room.game?.round.word ?? '';
      const pool = await pickableWords('fr', word.length);
      const now = Date.now();
      const candidates = new Set<string>();
      for (let back = 0; back <= 50; back += 1) {
        candidates.add(pool[createSeededRng((now - back) >>> 0).nextInt(pool.length)] ?? '');
      }
      if ([...candidates].some((candidate) => candidate === word)) found += 1;
    }
    // Au hasard, une cinquantaine de candidats sur 1 200 tombent juste
    // environ 4 fois sur 100. Avant la correction : 60 sur 60.
    expect(found).toBeLessThan(12);
  });

  it('R132 — un générateur injecté rejoue la même partie', async () => {
    const a = await duel(new RoomManager({ rng: createSeededRng(42) }));
    const b = await duel(new RoomManager({ rng: createSeededRng(42) }));
    expect(a.code).toBe(b.code);
    expect(a.game?.round.word).toBe(b.game?.round.word);
  });

  it('les jetons de siège ne se ressemblent pas', () => {
    const mgr = new RoomManager();
    const tokens = new Set<string>();
    for (let i = 0; i < 50; i += 1) tokens.add(mgr.createRoom('x', {}, `s${String(i)}`).join.token);
    expect(tokens.size).toBe(50);
    for (const token of tokens) expect(token).toMatch(/^[0-9a-z]{24}$/);
  });
});

describe('la coupure réseau (audit P1-3)', () => {
  /** Le ménage du serveur passe toutes les 5 s ; on le rejoue ici. */
  function wait(mgr: RoomManager, ms: number): void {
    for (let t = 0; t < ms; t += 5_000) {
      vi.advanceTimersByTime(Math.min(5_000, ms - t));
      mgr.sweep();
    }
  }

  async function table(mgr: RoomManager) {
    const { room, join } = mgr.createRoom('Tom', { clockSec: 0, length: 6 }, 'tom-1');
    mgr.joinRoom(room.code, 'Margot', undefined, 'margot-1');
    await mgr.start(room);
    return { room, token: join.token };
  }

  it('une coupure d’une seconde : Tom reprend sa place, la partie continue, aucun forfait', async () => {
    const mgr = new RoomManager();
    const { room, token } = await table(mgr);
    const pool = await pickableWords('fr', 6);
    const first = room.game?.round.word[0];
    const wrong = pool.find((word) => word[0] === first && word !== room.game?.round.word) ?? '';
    expect(mgr.step(room, 0, { type: 'guess', word: wrong })).toBeNull();

    mgr.disconnect('tom-1');
    expect(mgr.roomView(room).players[0]?.connected).toBe(false);
    wait(mgr, 1_000);

    const back = mgr.joinRoom(room.code, 'Tom', token, 'tom-2');
    expect(back).toMatchObject({ seat: 0 });
    expect(mgr.roomView(room).players[0]).toMatchObject({ connected: true, disconnectedUntil: null });
    expect(mgr.audience(room)).toContainEqual({ seat: 0, socketId: 'tom-2' });

    // Bien au-delà du délai de grâce : rien ne doit tomber.
    wait(mgr, 120_000);
    expect(room.game?.over).toBe(false);
    expect(room.status).toBe('playing');
    // Sa grille l'attend, et il peut rejouer.
    expect(mgr.gameView(room, 0)?.rows).toHaveLength(1);
    expect(mgr.step(room, 0, { type: 'guess', word: room.game?.round.word ?? '' })).toBeNull();
  });

  it('sans reprise, le forfait tombe après le délai de grâce (R73), pas avant', async () => {
    const mgr = new RoomManager();
    const { room } = await table(mgr);
    mgr.disconnect('tom-1');
    wait(mgr, 55_000);
    expect(room.game?.over).toBe(false);
    wait(mgr, 10_000);
    expect(room.game?.over).toBe(true);
    expect(room.game?.champion).toBe(1);
  });

  it('la vieille connexion qui se ferme après la reprise ne rend pas Tom absent', async () => {
    const mgr = new RoomManager();
    const { room, token } = await table(mgr);
    // La liaison est à moitié morte : le client revient avant que le serveur
    // n'ait vu partir l'ancienne connexion.
    mgr.joinRoom(room.code, 'Tom', token, 'tom-2');
    mgr.disconnect('tom-1');
    expect(mgr.roomView(room).players[0]?.connected).toBe(true);
  });
});

describe('le robot face à un humain rapide (audit P1-6)', () => {
  it('un humain qui joue toutes les 2 s n’empêche pas le robot de jouer', async () => {
    const mgr = new RoomManager({ rng: createSeededRng(5) });
    const { room } = mgr.createRoom('Tom', { tries: 8, clockSec: 180, length: 6, riposte: false }, 'tom-1');
    expect(mgr.addBot(room, 'correct')).toBeNull();
    await mgr.start(room);
    const word = room.game?.round.word ?? '';
    const pool = (await pickableWords('fr', 6)).filter((w) => w[0] === word[0] && w !== word);
    let i = 0;
    for (let t = 0; t < 16_000 && (room.game?.players[0]?.guesses.length ?? 8) < 8; t += 2_000) {
      vi.advanceTimersByTime(2_000);
      if (room.game?.round.phase !== 'racing') break;
      mgr.step(room, 0, { type: 'guess', word: pool[i++] ?? '' });
    }
    // En 16 s, un robot « correct » (réflexion médiane ≈ 13 s) a joué au moins une fois.
    vi.advanceTimersByTime(30_000);
    expect(room.game?.players[1]?.guesses.length ?? 0).toBeGreaterThan(0);
  });
});

describe('le tempo (pacing.ts)', () => {
  async function table(options: Record<string, unknown>) {
    const mgr = new RoomManager({ rng: createSeededRng(9) });
    const { room } = mgr.createRoom('Tom', options, 'tom-1');
    mgr.joinRoom(room.code, 'Margot', undefined, 'margot-1');
    await mgr.start(room);
    const word = room.game?.round.word ?? '';
    const wrong = (await pickableWords('fr', word.length)).find((w) => w[0] === word[0] && w !== word) ?? '';
    return { mgr, room, word, wrong };
  }

  it('R67 — 90 s à 6 lettres, 120 s à 9 lettres', async () => {
    const six = await table({ length: 6 });
    expect((six.room.deadlines[0] ?? 0) - Date.now()).toBe(90_000);
    const nine = await table({ length: 9 });
    expect((nine.room.deadlines[0] ?? 0) - Date.now()).toBe(roundClockMs(90, 9));
    expect(roundClockMs(90, 9)).toBe(120_000);
  });

  it('R67 — la révélation est rendue au chrono de celui qui joue', async () => {
    const { mgr, room, wrong } = await table({ length: 6 });
    const before = room.deadlines[0] ?? 0;
    vi.advanceTimersByTime(5_000);
    expect(mgr.step(room, 0, { type: 'guess', word: wrong })).toBeNull();
    expect(room.deadlines[0]).toBe(before + revealMs(6));
    expect(room.deadlines[1]).toBe(before);
  });

  it('R41 — la riposte dure 20 s au plus, puis la manche revient au premier', async () => {
    const { mgr, room, word } = await table({ length: 6 });
    vi.advanceTimersByTime(10_000);
    mgr.step(room, 0, { type: 'guess', word });
    expect(room.game?.round.phase).toBe('riposte');
    expect(room.deadlines[1]).toBe(Date.now() + RIPOSTE_MS);
    vi.advanceTimersByTime(RIPOSTE_MS - 1);
    expect(room.game?.round.phase).toBe('riposte');
    vi.advanceTimersByTime(1);
    expect(room.game?.round.phase).toBe('over');
    expect(room.game?.round.winner).toBe(0);
  });

  it('R71 — sans chrono, la riposte dure 30 s : la manche ne fige plus', async () => {
    const { mgr, room, word } = await table({ length: 6, clockSec: 0 });
    vi.advanceTimersByTime(60_000);
    mgr.step(room, 1, { type: 'guess', word });
    expect(room.game?.round.phase).toBe('riposte');
    vi.advanceTimersByTime(RIPOSTE_NO_CLOCK_MS);
    expect(room.game?.round.phase).toBe('over');
    expect(room.game?.round.winner).toBe(1);
  });

  it('la riposte ne dépasse jamais le chrono qui reste', async () => {
    const { mgr, room, word } = await table({ length: 6 });
    vi.advanceTimersByTime(80_000);
    mgr.step(room, 0, { type: 'guess', word });
    // Il restait 10 s à Margot : sa riposte en dure 10, pas 20.
    expect(room.deadlines[1]).toBe(Date.now() + 10_000);
  });

  it('la manche suivante part après la révélation de la dernière ligne et 3 s de pause', async () => {
    const { mgr, room, word } = await table({ length: 6, riposte: false });
    mgr.step(room, 0, { type: 'guess', word });
    expect(room.game?.round.phase).toBe('over');
    vi.advanceTimersByTime(roundBreakMs(6) - 1);
    expect(room.game?.round.index).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(room.game?.round.index).toBe(2);
    expect(roundBreakMs(6)).toBe(revealMs(6) + BETWEEN_ROUNDS_MS);
    expect(BETWEEN_ROUNDS_MS).toBe(3_000);
  });
});

describe('R73 — le forfait porte sa raison', () => {
  it('absence au-delà du délai de grâce : `absence`, et le perdant est nommé', async () => {
    const mgr = new RoomManager({ rng: createSeededRng(4) });
    const { room } = mgr.createRoom('Tom', { clockSec: 0 }, 'tom-1');
    mgr.joinRoom(room.code, 'Margot', undefined, 'margot-1');
    await mgr.start(room);
    mgr.disconnect('margot-1');
    vi.advanceTimersByTime(61_000);
    mgr.sweep();
    expect(mgr.gameView(room, 0)).toMatchObject({ over: true, champion: 0, endReason: 'absence', forfeitedBy: 1 });
  });

  it('départ volontaire : `abandon`', async () => {
    const mgr = new RoomManager({ rng: createSeededRng(4) });
    const { room } = mgr.createRoom('Tom', { clockSec: 0 }, 'tom-1');
    mgr.joinRoom(room.code, 'Margot', undefined, 'margot-1');
    await mgr.start(room);
    mgr.leave('tom-1');
    expect(room.game).toMatchObject({ over: true, champion: 1, endReason: 'abandon', forfeitedBy: 0 });
  });
});
