/**
 * Ce qu'un test de son peut honnêtement affirmer : qu'un son a été *demandé*.
 * Ce qu'il donne à entendre se règle à l'oreille.
 *
 * La doublure d'`AudioContext` vient du socle commun (`@tombp/arcade/test`) :
 * elle compte les nœuds créés au lieu de sonner, et elle est déjà en place
 * avant ce fichier.
 */
import { ContexteAudioFactice } from '@tombp/arcade/test/setup';
import { describe, expect, it } from 'vitest';

const { clac } = await import('./bruitages.js');

describe('le clac du volet', () => {
  it('démarre un oscillateur sans jeter', () => {
    expect(() => clac()).not.toThrow();
    expect(ContexteAudioFactice.noeudsCrees).toBeGreaterThan(0);
  });
});
