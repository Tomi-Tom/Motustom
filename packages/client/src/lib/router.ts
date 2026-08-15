/**
 * Le routage, réduit à ce dont le jeu a besoin : une table dans l'adresse.
 *
 * `#/t/ABCD` plutôt qu'un vrai chemin, pour que le lien d'invitation marche sur
 * un hébergement statique sans règle de réécriture.
 */

import { useEffect, useState } from 'react';

/** Le code de table lu dans l'adresse, ou une chaîne vide. */
export function codeFromHash(hash: string): string {
  const match = /^#\/t\/([A-Za-z]{4})$/.exec(hash);
  return match?.[1]?.toUpperCase() ?? '';
}

export function goToTable(code: string): void {
  window.location.hash = `#/t/${code.toUpperCase()}`;
}

export function goHome(): void {
  window.location.hash = '';
}

/** Le lien à donner à l'autre joueur. */
export function invitationLink(code: string, origin: string): string {
  return `${origin}/#/t/${code.toUpperCase()}`;
}

export function useRoute(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return codeFromHash(hash);
}
