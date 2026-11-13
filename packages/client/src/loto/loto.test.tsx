import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_OPTIONS } from '@motustom/engine';

import { Grid } from '../components/Grid.js';
import { DISPOSITIONS, Keyboard } from '../components/Keyboard.js';
import { programme } from '../lib/programme.js';
import { chronologie, departsRevelation, dureeRevelation } from './moment.js';
import { MotPleinEcran } from './MotPleinEcran.js';
import { etatScene } from './scene.js';

afterEach(cleanup);

describe('le rythme de la révélation', () => {
  it('allume les cases dans l’ordre, une bien placée retenant un peu la suivante', () => {
    const d = departsRevelation(['right', 'moved', 'none', 'none', 'none', 'none'], false);
    expect(d[0]).toBe(0);
    for (let i = 1; i < d.length; i += 1) expect(d[i]).toBeGreaterThan(d[i - 1] ?? 0);
    expect((d[1] ?? 0) - (d[0] ?? 0)).toBeGreaterThan((d[2] ?? 0) - (d[1] ?? 0));
  });

  it('tient une ligne de six en 1,2 s et une ligne de neuf en 1,5 s au plus', () => {
    expect(dureeRevelation(Array(6).fill('none'), false)).toBeLessThanOrEqual(1200);
    expect(dureeRevelation(Array(9).fill('none'), false)).toBeLessThanOrEqual(1500);
  });

  it('finit le plein écran d’un mot de six autour de 2,5 s, attente comprise', () => {
    const c = chronologie(6, 'gagne', dureeRevelation(Array(6).fill('right'), true));
    expect(c.total).toBeGreaterThan(2000);
    expect(c.total).toBeLessThan(2700);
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
});
