/**
 * Générateur déterministe à graine.
 *
 * Le moteur n'appelle jamais `Math.random` (R132) : une partie doit pouvoir être
 * rejouée à l'identique, sans quoi ni les tests ni le fuzz ne prouvent rien.
 */

import type { Rng } from './types.js';

/** mulberry32 : court, rapide, et de qualité largement suffisante ici. */
export function createSeededRng(seed: number): Rng {
  let state = seed >>> 0;
  return {
    nextInt(maxExclusive: number): number {
      if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
        throw new RangeError('Borne invalide');
      }
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      const unit = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      return Math.floor(unit * maxExclusive);
    },
  };
}

interface CryptoHost {
  crypto?: { getRandomValues: <T extends ArrayBufferView>(array: T) => T };
}

/**
 * Générateur adossé à `crypto.getRandomValues`, pour tout ce qui doit rester
 * imprévisible : le mot à deviner, la longueur tirée, les jetons de siège.
 *
 * Le générateur à graine reste celui des tests et du fuzz (R132). En
 * production, il ne doit plus servir au tirage : sa graine était
 * `Date.now()`, et chaque message porte l'heure du serveur à la milliseconde.
 * Un navigateur retrouvait le mot de la manche du premier coup (audit du
 * 13 nov. : 600 sur 600). `crypto` existe partout où le jeu tourne —
 * navigateur, Node 20 et Workers — et il est lu à l'appel, jamais capturé.
 *
 * Le tirage est sans biais : une valeur qui tomberait dans la dernière
 * tranche incomplète est rejetée et retirée.
 */
export function createCryptoRng(): Rng {
  const host = globalThis as CryptoHost;
  if (host.crypto === undefined) throw new Error('crypto.getRandomValues est introuvable');
  const buffer = new Uint32Array(1);
  return {
    nextInt(maxExclusive: number): number {
      if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > 2 ** 32) {
        throw new RangeError('Borne invalide');
      }
      const limit = 2 ** 32 - (2 ** 32 % maxExclusive);
      for (;;) {
        host.crypto?.getRandomValues(buffer);
        const value = buffer[0] ?? 0;
        if (value < limit) return value % maxExclusive;
      }
    },
  };
}

/** Un identifiant imprévisible, en base 36, d'au moins `length` caractères. */
export function randomId(rng: Rng, length = 24): string {
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
  let out = '';
  for (let i = 0; i < length; i += 1) out += alphabet[rng.nextInt(alphabet.length)];
  return out;
}
