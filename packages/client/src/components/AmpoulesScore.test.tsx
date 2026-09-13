import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AmpoulesScore } from './AmpoulesScore.js';

describe('les ampoules de loge', () => {
  afterEach(cleanup);

  it('allume une ampoule par manche gagnée, sur les deux couleurs', () => {
    render(<AmpoulesScore myScore={2} otherScore={1} needed={2} />);
    expect(screen.getAllByLabelText(/manche gagnée/i)).toHaveLength(3);
    expect(screen.getAllByLabelText(/manche non gagnée/i)).toHaveLength(1);
  });
});
