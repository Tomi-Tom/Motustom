import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { BarreRiposte } from './BarreRiposte.js';

describe('la barre de riposte', () => {
  afterEach(cleanup);

  it('n’existe pas quand ce n’est pas la riposte', () => {
    render(<BarreRiposte active={false} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('s’affiche et s’annonce quand c’est la riposte', () => {
    render(<BarreRiposte active />);
    const barre = screen.getByRole('status');
    expect(barre).toHaveTextContent('RIPOSTE');
    expect(barre).toHaveTextContent('un seul essai');
  });

  it('montre le compte à rebours de la riposte, en secondes', () => {
    render(<BarreRiposte active restantMs={17_200} />);
    expect(screen.getByRole('status')).toHaveTextContent('18 s');
    expect(screen.getByRole('timer', { name: 'Temps pour riposter' })).toHaveTextContent('18 s');
  });
});
