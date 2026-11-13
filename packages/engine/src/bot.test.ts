/**
 * La force du robot, mesurée sur de vraies manches (audit P1-6).
 *
 * « Correct » trouvait 100 % des mots en 2,7 essais et 16 s : un mur. Il doit
 * rester un adversaire sérieux, mais battable — rater des mots, mettre le
 * temps d'un humain.
 */
import { describe, expect, it } from 'vitest';

import { botGuess, thinkDelay, type ThinkContext } from './bot.js';
import { markGuess } from './mark.js';
import type { BotLevel } from './protocol.js';
import { createSeededRng } from './rng.js';
import type { Guess } from './types.js';
import { commonWords, pickableWords } from './words.js';

async function play(level: BotLevel, rounds: number, seed: number) {
  const rng = createSeededRng(seed);
  const pool = await pickableWords('fr', 6);
  const vocabulary = await commonWords('fr', 6);
  let found = 0;
  let tries = 0;
  const times: number[] = [];
  for (let k = 0; k < rounds; k += 1) {
    const target = pool[rng.nextInt(pool.length)] ?? '';
    const guesses: Guess[] = [];
    let elapsed = 0;
    const context: ThinkContext = { length: 6, remaining: 1000 };
    for (let i = 0; i < 6; i += 1) {
      elapsed += thinkDelay(level, rng, context);
      const choice = botGuess(vocabulary, guesses, level, rng, target[0] ?? null);
      if (choice === null) break;
      context.remaining = choice.remaining;
      guesses.push({ word: choice.word, marks: markGuess(choice.word, target) });
      if (choice.word === target) {
        found += 1;
        tries += guesses.length;
        times.push(elapsed);
        break;
      }
    }
  }
  times.sort((a, b) => a - b);
  return { rate: found / rounds, tries: tries / found, median: times[times.length >> 1] ?? 0 };
}

describe('le robot', () => {
  it('« Correct » est battable : il rate des mots, et prend le temps d’un humain', async () => {
    const { rate, tries, median } = await play('correct', 300, 7);
    expect(rate).toBeGreaterThan(0.6);
    expect(rate).toBeLessThan(0.95);
    expect(tries).toBeGreaterThan(2.9);
    expect(median).toBeGreaterThan(35_000);
    expect(median).toBeLessThan(75_000);
  });

  it('« Redoutable » reste redoutable, « Tranquille » reste tranquille', async () => {
    const strong = await play('redoutable', 150, 11);
    const weak = await play('tranquille', 150, 13);
    expect(strong.rate).toBeGreaterThan(0.95);
    expect(weak.rate).toBeLessThan(strong.rate);
    expect(weak.median).toBeGreaterThan(strong.median);
  });

  it('réfléchit plus longtemps sur un mot long et quand tout reste possible', () => {
    const median = (context: ThinkContext) => {
      const rng = createSeededRng(3);
      const all = Array.from({ length: 401 }, () => thinkDelay('correct', rng, context)).sort((a, b) => a - b);
      return all[200] ?? 0;
    };
    expect(median({ length: 9, remaining: 500 })).toBeGreaterThan(median({ length: 6, remaining: 500 }));
    expect(median({ length: 6, remaining: 500 })).toBeGreaterThan(median({ length: 6, remaining: 1 }));
  });

  it('ne connaît pas les mots qu’il n’a pas appris', async () => {
    const vocabulary = await commonWords('fr', 6);
    const rng = createSeededRng(1);
    const rare = vocabulary.at(-1) ?? '';
    // Un robot « tranquille » ne propose jamais un mot hors de sa part du vocabulaire.
    for (let i = 0; i < 50; i += 1) {
      expect(botGuess(vocabulary, [], 'tranquille', rng, null)?.word).not.toBe(rare);
    }
  });
});
