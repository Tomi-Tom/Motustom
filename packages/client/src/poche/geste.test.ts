import { describe, expect, it } from 'vitest';

import { COURSE, GRANDES, poussee, toucheSous } from './geste.js';

describe('la poussée qui valide', () => {
  it('n’existe pas tant que la ligne n’est pas pleine', () => {
    expect(poussee(0, -200, false)).toBe(0);
  });

  it('part à la fin de la course, pas avant', () => {
    expect(poussee(0, -COURSE, true)).toBe(1);
    expect(poussee(0, -COURSE + 6, true)).toBeLessThan(1);
    expect(poussee(0, -8, true)).toBe(0);
  });

  it('ignore un doigt qui file de côté ou vers le bas', () => {
    expect(poussee(90, -60, true)).toBe(0);
    expect(poussee(0, 80, true)).toBe(0);
  });
});

describe('la touche sous le doigt', () => {
  const rang = [
    { gauche: 10, droite: 48 },
    { gauche: 50, droite: 88 },
    { gauche: 90, droite: 128 },
  ];
  it('suit le doigt d’une lettre à la voisine', () => {
    expect(toucheSous(rang, 30)).toBe(0);
    expect(toucheSous(rang, 70)).toBe(1);
  });
  it('rend la plus proche quand le doigt déborde', () => {
    expect(toucheSous(rang, -20)).toBe(0);
    expect(toucheSous(rang, 400)).toBe(2);
  });
});

it('les grandes touches portent tout l’alphabet, une fois chaque lettre', () => {
  expect([...GRANDES.join('')].sort().join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
});
