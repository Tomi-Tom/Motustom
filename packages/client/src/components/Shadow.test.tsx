import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Shadow } from './Shadow.js';

describe('le battement de l’adversaire', () => {
  afterEach(cleanup);

  it('joue un son à chaque nouvelle ligne de l’adversaire', () => {
    const battement = vi.fn();
    const { rerender } = render(
      <Shadow length={5} tries={6} rows={[]} name="Bob" status="" onBattement={battement} />,
    );
    rerender(
      <Shadow
        length={5}
        tries={6}
        rows={[['right', 'none', 'none', 'none', 'none']]}
        name="Bob"
        status=""
        onBattement={battement}
      />,
    );
    expect(battement).toHaveBeenCalledTimes(1);
    expect(battement).toHaveBeenCalledWith(1); // une marque « right » posée
  });
});
