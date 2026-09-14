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

/**
 * Une connexion qui n'a jamais été établie n'est pas une connexion perdue.
 *
 * Au chargement, `connected` vaut `false` et l'écran annonçait « Connexion
 * perdue — on réessaie… » en rouge plein écran. Mesuré en production : 180 ms
 * à chaque ouverture de la page, davantage sur un réseau lent. Le magasin doit
 * donc distinguer « pas encore » de « plus ».
 */
describe('la première connexion n’est pas une connexion perdue', () => {
  beforeEach(() => {
    useStore.setState({ connected: false, dejaConnecte: false });
  });

  it('n’a jamais été connecté au démarrage', () => {
    expect(useStore.getState().dejaConnecte).toBe(false);
  });

  it('retient qu’il l’a été une fois, même après une coupure', () => {
    const { setConnected } = useStore.getState();
    setConnected(true);
    expect(useStore.getState().dejaConnecte).toBe(true);
    setConnected(false);
    expect(useStore.getState()).toMatchObject({ connected: false, dejaConnecte: true });
  });

  it('ne se souvient de rien si la connexion n’a jamais abouti', () => {
    const { setConnected } = useStore.getState();
    setConnected(false);
    setConnected(false);
    expect(useStore.getState().dejaConnecte).toBe(false);
  });
});
