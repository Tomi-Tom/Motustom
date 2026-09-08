/**
 * Ce que dit l'absence de l'adversaire.
 *
 * `PlayerInfo.connected` et `disconnectedUntil` sont calculés et diffusés à
 * chaque `sync` (`rooms.ts:roomView`), et n'étaient lus par aucun écran : un
 * adversaire parti restait affiché comme s'il jouait encore, jusqu'au
 * forfait soixante secondes plus tard sans qu'aucun avertissement ne
 * l'annonce (R72, R73).
 */
export function presenceLabel(
  name: string,
  connected: boolean,
  remainingMs: number | null,
): string | null {
  if (connected || remainingMs === null) return null;
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  return `${name} a perdu la connexion — revient dans ${String(seconds)} s, sinon la partie tombe.`;
}
