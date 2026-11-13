/**
 * Le gestionnaire de tables, sans réseau, sur une horloge simulée.
 *
 * C'est ici que se vérifie ce qui ne se voit pas à l'écran : le hasard du
 * tirage, la reprise d'une place, les délais.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSeededRng, pickableWords } from '@motustom/engine';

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
