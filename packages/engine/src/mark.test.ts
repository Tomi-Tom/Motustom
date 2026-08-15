/**
 * Le marquage, et rien d'autre.
 *
 * C'est la partie du jeu où une erreur ne se voit pas : le jeu continue de
 * fonctionner, il ment simplement au joueur une fois sur vingt. Chaque cas de
 * doublon a donc son test, avec le numéro de la règle qu'il tient.
 */

import { describe, expect, it } from 'vitest';

import { carriedOver, isSolved, letterState, markGuess } from './mark.js';

/** Abrège les marques pour que les cas restent lisibles : R, m, . */
const short = (marks: readonly string[]): string =>
  marks.map((mark) => (mark === 'right' ? 'R' : mark === 'moved' ? 'm' : '.')).join('');

describe('markGuess', () => {
  it('R31 — marque les lettres bien placées', () => {
    expect(short(markGuess('SALUT', 'SALUT'))).toBe('RRRRR');
  });

  it('R33 — marque absentes les lettres qui ne sont pas dans le mot', () => {
    expect(short(markGuess('BONBON', 'SALUTS'))).toBe('......');
  });

  it('R32 — marque présente une lettre placée ailleurs', () => {
    // A et I tombent juste. Le P et le S de PARIS existent dans SAPIN, ailleurs.
    // Le R n'y est pas du tout.
    expect(short(markGuess('PARIS', 'SAPIN'))).toBe('mR.Rm');
  });

  it('R34 — ne marque pas plus d’exemplaires que le mot n’en contient', () => {
    // SOLDE n'a qu'un E et qu'un L : ELLES ne peut pas recevoir deux marques
    // pour chacun, sinon le joueur déduit un mot qui n'existe pas.
    const marks = markGuess('ELLES', 'SOLDE');
    expect(short(marks)).toBe('m.R.m');
    // Deux marques seulement : le E initial et le S final. Le second L et le
    // second E ne reçoivent rien, leur exemplaire est déjà pris.
    expect(marks.filter((mark) => mark === 'moved')).toHaveLength(2);
  });

  it('R32 — les lettres bien placées consomment leur exemplaire en premier', () => {
    // ETAGE contre PESEE : le mot cherché a deux E. Le E final d'ETAGE est bien
    // placé, le E initial prend le second exemplaire. Il n'en reste plus.
    expect(short(markGuess('ETAGE', 'PESEE'))).toBe('m...R');
  });

  it('R32 — un doublon proposé contre un simple ne marque qu’une fois', () => {
    // MAMAN contre AMANT : deux M proposés, un seul dans le mot.
    const marks = markGuess('MAMAN', 'AMANT');
    expect(short(marks)).toBe('mm.mm');
    // Quatre marques : les deux A, le premier M, le N. Le second M n'a plus
    // d'exemplaire disponible.
    expect(marks.filter((mark) => mark !== 'none')).toHaveLength(4);
  });

  it('R32 — un simple proposé contre un doublon reste marqué une fois', () => {
    expect(short(markGuess('AMANT', 'MAMAN'))).toBe('mmmm.');
  });

  it('marque de gauche à droite quand il faut choisir', () => {
    // OSSEUX contre POSTES : le S de la position 2 tombe juste, celui de la
    // position 1 prend le second exemplaire. Rien pour le U ni le X.
    expect(short(markGuess('OSSEUX', 'POSTES'))).toBe('mmRm..');
  });
});

describe('isSolved', () => {
  it('R4 — le mot est trouvé quand toutes les lettres sont bien placées', () => {
    expect(isSolved(markGuess('SALUT', 'SALUT'))).toBe(true);
    expect(isSolved(markGuess('SALUE', 'SALUT'))).toBe(false);
  });

  it('une grille vide n’est pas une victoire', () => {
    expect(isSolved([])).toBe(false);
  });
});

describe('letterState', () => {
  it('retient la meilleure marque obtenue pour chaque lettre', () => {
    const state = letterState([
      { word: 'PARIS', marks: markGuess('PARIS', 'SAPIN') },
      { word: 'SAPIN', marks: markGuess('SAPIN', 'SAPIN') },
    ]);
    expect(state.S).toBe('right');
    expect(state.A).toBe('right');
    expect(state.R).toBe('none');
    expect(state.P).toBe('right');
  });

  it('ne redescend jamais une lettre déjà trouvée bien placée', () => {
    // Le A est bien placé au premier essai, mal placé au second : il reste
    // acquis, sinon le clavier oublierait ce que le joueur a appris.
    const state = letterState([
      { word: 'SAPIN', marks: markGuess('SAPIN', 'SAPIN') },
      { word: 'AVION', marks: markGuess('AVION', 'SAPIN') },
    ]);
    expect(state.A).toBe('right');
  });
});

describe('carriedOver', () => {
  it('R51 — reporte les lettres bien placées, et elles seules', () => {
    const row = carriedOver([{ word: 'PARIS', marks: markGuess('PARIS', 'SAPIN') }], 5);
    expect(row).toEqual([null, 'A', null, 'I', null]);
  });

  it('cumule les trouvailles de plusieurs essais', () => {
    const row = carriedOver(
      [
        { word: 'PARIS', marks: markGuess('PARIS', 'SAPIN') },
        { word: 'SUPER', marks: markGuess('SUPER', 'SAPIN') },
      ],
      5,
    );
    // PARIS donne le A et le I, SUPER donne le S initial et le P central.
    expect(row).toEqual(['S', 'A', 'P', 'I', null]);
  });
});
