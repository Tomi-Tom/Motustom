// packages/client/src/lib/store.test.ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { vi } from 'vitest';

import { useStore } from './store.js';

describe('les avis ne s’empilent plus', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useStore.setState({ notices: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('un avis identique qui revient se recompte au lieu de s’empiler', () => {
    const { pushNotice } = useStore.getState();
    for (let i = 0; i < 8; i += 1) pushNotice('Il faut 5 lettres', 'error');

    const notices = useStore.getState().notices;
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ message: 'Il faut 5 lettres', count: 8 });
  });

  it('un avis différent remplace le précédent plutôt que de s’y ajouter', () => {
    const { pushNotice } = useStore.getState();
    pushNotice('Il faut 5 lettres', 'error');
    pushNotice('Déjà proposé', 'error');

    const notices = useStore.getState().notices;
    expect(notices).toHaveLength(1);
    expect(notices[0]?.message).toBe('Déjà proposé');
  });

  it('disparaît après son délai', () => {
    useStore.getState().pushNotice('Il faut 5 lettres', 'error');
    expect(useStore.getState().notices).toHaveLength(1);
    vi.advanceTimersByTime(3200);
    expect(useStore.getState().notices).toHaveLength(0);
  });
});
