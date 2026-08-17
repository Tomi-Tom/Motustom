/**
 * Le routage par fragment, sur le banc.
 *
 * C'est le seul code du client qui décide de quelque chose sans écran : ce que
 * dit l'adresse quand on ouvre un lien d'invitation. Un lien mal relu envoie le
 * second joueur sur l'accueil au lieu de la table, et le premier attend tout
 * seul sans comprendre. Les deux fonctions se testent ensemble, aller et
 * retour, pour qu'aucune ne dérive de l'autre.
 */

import { describe, expect, it } from 'vitest';

import { codeFromHash, invitationLink } from './router.js';

describe('routage par fragment', () => {
  it('reconnaît une table et normalise la casse', () => {
    expect(codeFromHash('#/t/abcd')).toBe('ABCD');
    expect(codeFromHash('#/t/ABCD')).toBe('ABCD');
    expect(codeFromHash('#/t/AbCd')).toBe('ABCD');
  });

  it('ne reconnaît rien d’autre : sans code lisible, on reste à l’accueil', () => {
    expect(codeFromHash('')).toBe('');
    expect(codeFromHash('#/')).toBe('');
    expect(codeFromHash('#/t/ABC')).toBe('');
    expect(codeFromHash('#/t/ABCDE')).toBe('');
    expect(codeFromHash('#/t/AB-D')).toBe('');
    expect(codeFromHash('#/t/12CD')).toBe('');
    expect(codeFromHash('#/table/ABCD')).toBe('');
  });

  it('construit un lien partageable, code en capitales', () => {
    expect(invitationLink('abcd', 'https://motustom.example')).toBe(
      'https://motustom.example/#/t/ABCD',
    );
  });

  it('fait l’aller-retour : un lien construit se relit', () => {
    const link = invitationLink('wxyz', 'https://motustom.example');
    expect(codeFromHash(link.slice(link.indexOf('#')))).toBe('WXYZ');
  });
});
