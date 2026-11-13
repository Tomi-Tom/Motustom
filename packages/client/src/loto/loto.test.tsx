import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  BETWEEN_ROUNDS_MS,
  DEFAULT_OPTIONS,
  letterDelayMs,
  revealMs,
  roundBreakMs,
  type Mark,
} from '@motustom/engine';

import { Grid } from '../components/Grid.js';
import { DISPOSITIONS, Keyboard } from '../components/Keyboard.js';
import { optionsSummary } from '../components/Options.js';
import { chronoBornes, programme } from '../lib/programme.js';
import { chronologie, departsRevelation, dureeRevelation } from './moment.js';
import { dureeMoment, MotPleinEcran } from './MotPleinEcran.js';
import { etatScene } from './scene.js';

afterEach(cleanup);

describe('le rythme de la révélation', () => {
  const MARQUES: readonly Mark[] = ['right', 'moved', 'none'];
  /** Une ligne au hasard (graine fixe), jamais toute bien placée. */
  function ligne(n: number, graine: number): Mark[] {
    const m: Mark[] = Array.from({ length: n }, (_, i): Mark => MARQUES[(graine * 7 + i * 13 + i * i) % 3] ?? 'none');
    if (!m.some((x) => x !== 'right')) m[n - 1] = 'none';
    return m;
  }

  it('allume les cases dans l’ordre, une bien placée retenant un peu la suivante', () => {
    const d = departsRevelation(['right', 'moved', 'none', 'none', 'none', 'none'], false);
    expect(d[0]).toBe(0);
    for (let i = 1; i < d.length; i += 1) expect(d[i]).toBeGreaterThan(d[i - 1] ?? 0);
    expect((d[1] ?? 0) - (d[0] ?? 0)).toBeGreaterThan((d[2] ?? 0) - (d[1] ?? 0));
  });

  it('dure exactement `revealMs` du moteur, le temps que le serveur rend au chrono', () => {
    for (let n = 5; n <= 9; n += 1) {
      for (let graine = 0; graine < 12; graine += 1) {
        const m = ligne(n, graine);
        const d = departsRevelation(m, false);
        expect(d[n - 1]).toBe(letterDelayMs(n - 1));
        expect(dureeRevelation(m, false)).toBe(revealMs(n));
      }
    }
    expect(revealMs(6)).toBe(1100);
    expect(revealMs(9)).toBe(1610);
  });

  it('va plus vite sur la ligne gagnante, jamais plus lentement que `revealMs`', () => {
    for (let n = 5; n <= 9; n += 1) {
      expect(dureeRevelation(Array<Mark>(n).fill('right'), true)).toBeLessThanOrEqual(revealMs(n));
    }
  });

  it('finit le plein écran d’un mot de six autour de 2,5 s, attente comprise', () => {
    const c = chronologie(6, 'gagne', dureeRevelation(Array(6).fill('right'), true));
    expect(c.total).toBeGreaterThan(2000);
    expect(c.total).toBeLessThan(2700);
  });

  /**
   * Le serveur ouvre la manche suivante `roundBreakMs(n)` après l'essai qui
   * clôt la manche. Si le spectacle durait plus, l'écran retiendrait la
   * nouvelle manche, et ce retard serait pris sur le chrono du joueur. On
   * garde une demi-seconde de marge pour le réseau.
   */
  it('tient « Mot ! » et la ligne gagnante dans la pause entre manches, à toutes les longueurs', () => {
    const MARGE = 500;
    for (let n = 5; n <= 9; n += 1) {
      const mot = 'A'.repeat(n);
      const gagne = { genre: 'gagne' as const, mot, cle: 1, manche: 1, attente: dureeRevelation(Array<Mark>(n).fill('right'), true) };
      const perdu = { genre: 'perdu' as const, mot, cle: 2, manche: 1, attente: revealMs(n) };
      expect(dureeMoment(gagne, false)).toBeLessThanOrEqual(roundBreakMs(n) - MARGE);
      expect(dureeMoment(perdu, false)).toBeLessThanOrEqual(roundBreakMs(n) - MARGE);
      expect(dureeMoment({ ...perdu, attente: 150 }, false)).toBeLessThanOrEqual(BETWEEN_ROUNDS_MS - MARGE);
      expect(dureeMoment(gagne, true)).toBeLessThanOrEqual(BETWEEN_ROUNDS_MS - MARGE);
    }
  });
});

describe('le tableau lumineux', () => {
  it('donne à chaque case son propre départ, anneau compris', () => {
    render(
      <Grid
        length={5}
        tries={6}
        rows={[{ word: 'PLACE', marks: ['right', 'none', 'none', 'none', 'moved'] }]}
        draft=""
        carry={[]}
        active
        flipRow={0}
        shake={0}
      />,
    );
    const anneau = screen.getByLabelText('E, présente ailleurs');
    expect(Number.parseInt(anneau.style.getPropertyValue('--depart'), 10)).toBeGreaterThanOrEqual(600);
    expect(screen.getByLabelText('P, bien placée').style.getPropertyValue('--depart')).toBe('0ms');
    expect(anneau.style.getPropertyValue('--depart')).toBe(`${String(letterDelayMs(4))}ms`);
    expect(screen.getByRole('group', { name: 'Votre grille' }).style.getPropertyValue('--allumage')).toBe(
      `${String(revealMs(5) - letterDelayMs(4))}ms`,
    );
  });

  it('ne montre pas de ligne fantôme quand je ne peux plus jouer', () => {
    render(
      <Grid
        length={5}
        tries={6}
        rows={[{ word: 'MOTUS', marks: Array(5).fill('right') }]}
        draft=""
        carry={['M', 'O', 'T', 'U', 'S']}
        active={false}
        flipRow={-1}
        shake={0}
      />,
    );
    expect(screen.queryByLabelText('Ligne en cours')).not.toBeInTheDocument();
    expect(document.querySelectorAll('.case--report')).toHaveLength(0);
  });

  it('distingue la lettre donnée d’une lettre tapée', () => {
    render(
      <Grid length={5} tries={6} rows={[]} draft="MO" carry={[]} active flipRow={-1} shake={0} premiere="M" />,
    );
    const cases = screen.getByLabelText('Ligne en cours').querySelectorAll('.case');
    expect(cases[0]).toHaveClass('case--donnee');
    expect(cases[1]).toHaveClass('case--tapee');
  });
});

describe('le carton de lettres', () => {
  it('suit la langue de la partie', () => {
    expect(DISPOSITIONS.de[0]).toBe('QWERTZUIOP');
    expect(DISPOSITIONS.en[0]).toBe('QWERTYUIOP');
    render(<Keyboard letters={{}} disabled={false} onLetter={vi.fn()} onBackspace={vi.fn()} onSubmit={vi.fn()} lang="de" />);
    const premiere = screen.getAllByRole('button')[0];
    expect(premiere).toHaveAccessibleName('Lettre Q');
    expect(screen.getByRole('button', { name: 'Lettre Z' }).parentElement?.textContent?.startsWith('QWERTZ')).toBe(true);
  });
});

describe('le plein écran « Mot ! »', () => {
  it('ne prend aucun clic et se range seul', () => {
    vi.useFakeTimers();
    const fin = vi.fn();
    render(
      <MotPleinEcran
        moment={{ genre: 'gagne', mot: 'MOTUS', attente: 500, cle: 1, manche: 1 }}
        palier="haut"
        reduit={false}
        onFin={fin}
      />,
    );
    expect(document.querySelector('.mot')).toHaveAttribute('aria-hidden', 'true');
    expect(document.querySelectorAll('.mot-confettis i').length).toBeGreaterThan(0);
    vi.advanceTimersByTime(4000);
    expect(fin).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('montre l’état final sans confettis en mouvement réduit', () => {
    render(
      <MotPleinEcran
        moment={{ genre: 'gagne', mot: 'MOTUS', attente: 500, cle: 2, manche: 1 }}
        palier="haut"
        reduit
        onFin={vi.fn()}
      />,
    );
    expect(document.querySelector('.mot')).toHaveAttribute('data-reduit');
    expect(document.querySelector('.mot-confettis')).toBeNull();
  });
});

describe('la scène et le programme', () => {
  it('pose la salle en 16:9 sur un écran d’ordinateur, en page fluide au téléphone', () => {
    expect(etatScene(1920, 1080)).toEqual({ mode: 'scene', echelle: 1 });
    expect(etatScene(1280, 720).echelle).toBeCloseTo(0.6667, 3);
    expect(etatScene(390, 844).mode).toBe('fluide');
    expect(etatScene(844, 390).mode).toBe('fluide');
  });

  it('écrit le programme en toutes lettres', () => {
    expect(programme(DEFAULT_OPTIONS)).toBe(
      'Six lettres, six essais, quatre-vingt-dix secondes par manche. Trois manches au plus. La première lettre sort du boulier.',
    );
  });

  it('donne le vrai chrono d’un mot long, et sa fourchette quand la longueur varie', () => {
    expect(programme({ ...DEFAULT_OPTIONS, length: 9 })).toContain('Neuf lettres, six essais, cent vingt secondes par manche.');
    expect(programme({ ...DEFAULT_OPTIONS, length: 7 })).toContain('cent secondes par manche');
    expect(programme({ ...DEFAULT_OPTIONS, length: null })).toContain(
      'de quatre-vingt-dix à cent vingt secondes par manche, selon la longueur.',
    );
    expect(programme({ ...DEFAULT_OPTIONS, clockSec: 0 })).toContain('pas de chronomètre');
  });

  it('résume la table avec le chrono de la longueur jouée, jamais « 90 s » en dur', () => {
    expect(optionsSummary({ ...DEFAULT_OPTIONS, length: 8 })).toContain('110 s');
    expect(optionsSummary({ ...DEFAULT_OPTIONS, length: null })).toContain('90 à 120 s');
    expect(optionsSummary({ ...DEFAULT_OPTIONS, length: null }, 7)).toContain('100 s');
    expect(optionsSummary({ ...DEFAULT_OPTIONS, length: null }, 7)).not.toContain('90');
    expect(chronoBornes({ ...DEFAULT_OPTIONS, length: 5 })).toEqual([90, 90]);
  });
});
