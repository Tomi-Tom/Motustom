// packages/client/src/components/Grid.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Grid } from './Grid.js';

describe('la grille traduit les marques en cases lisibles', () => {
  afterEach(cleanup);

  it('donne à chaque case jouée sa classe et son nom pour un lecteur d’écran', () => {
    render(
      <Grid
        length={5}
        tries={6}
        rows={[{ word: 'PLACE', marks: ['right', 'moved', 'none', 'none', 'none'] }]}
        draft=""
        carry={[]}
        active={false}
        flipRow={-1}
        shake={0}
      />,
    );

    expect(screen.getByLabelText('P, bien placée')).toHaveClass('case--place');
    expect(screen.getByLabelText('L, présente ailleurs')).toHaveClass('case--ailleurs');
    const absente = screen.getByLabelText('A, absente');
    expect(absente).not.toHaveClass('case--place');
    expect(absente).not.toHaveClass('case--ailleurs');
  });

  it('trace le rond « ailleurs » avec un anneau SVG plutôt qu’un disque plein', () => {
    render(
      <Grid
        length={3}
        tries={6}
        rows={[{ word: 'MOT', marks: ['moved', 'none', 'none'] }]}
        draft=""
        carry={[]}
        active={false}
        flipRow={0}
        shake={0}
      />,
    );
    const anneau = screen.getByLabelText('M, présente ailleurs').querySelector('svg.anneau');
    expect(anneau).toBeInTheDocument();
  });
});
