/** Les actions du joueur : le seul chemin du client vers le serveur. */

import type { JoinResult, RoomOptions } from '@motustom/engine';

import { forgetToken, loadName, loadToken, saveName, saveToken } from './identity.js';
import { goHome, goToTable } from './router.js';
import { RequestError, request } from './socket.js';
import { useStore } from './store.js';

/** Exécute une action et signale l'échec sans casser l'écran. */
async function run<T>(task: () => Promise<T>): Promise<T | undefined> {
  try {
    return await task();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Action impossible';
    useStore.getState().pushNotice(message, 'error');
    return undefined;
  }
}

export async function createTable(name: string, options: RoomOptions): Promise<void> {
  saveName(name);
  const result = await run(() => request<'room:create', JoinResult>('room:create', { name, options }));
  if (result === undefined) return;
  saveToken(result.code, result.token);
  useStore.getState().setPlayerId(result.playerId);
  goToTable(result.code);
}

export async function joinTable(code: string, name: string): Promise<void> {
  saveName(name);
  const normalized = code.trim().toUpperCase();
  const token = loadToken(normalized);
  const result = await run(() =>
    request<'room:join', JoinResult>('room:join', {
      code: normalized,
      name,
      // `token` absent plutôt qu'`undefined` : le serveur distingue « je
      // reviens » de « j'arrive », et une clé vide brouillerait la différence.
      ...(token === undefined ? {} : { token }),
    }),
  );
  if (result === undefined) return;
  saveToken(result.code, result.token);
  useStore.getState().setPlayerId(result.playerId);
  goToTable(result.code);
}

/**
 * Reprend sa place après une coupure réseau (audit P1-3).
 *
 * Le socket se rouvre tout seul, mais le serveur ne sait pas qui il est : sans
 * un nouveau `room:join` avec le jeton de siège, le joueur ne reçoit plus
 * rien, son écran se fige, et il perd par forfait 60 s plus tard. Sans jeton
 * sur cette machine, il n'y a rien à reprendre.
 */
export async function resumeSeat(code: string): Promise<void> {
  if (loadToken(code.toUpperCase()) === undefined) return;
  await joinTable(code, loadName());
}

/**
 * Les options, empilées localement tant qu'un envoi est en vol.
 *
 * Elles s'envoient en entier : partir de `room.options`, qui n'est à jour qu'au
 * retour du serveur, ferait perdre la première de deux bascules enchaînées. Le
 * piège a déjà été payé dans un jeu voisin.
 */
let optionsInFlight = 0;
let optionsDraft: RoomOptions | null = null;

export async function updateOptions(patch: Partial<RoomOptions>): Promise<void> {
  const base = optionsDraft ?? useStore.getState().room?.options;
  if (base === undefined) return;
  const options: RoomOptions = { ...base, ...patch };

  optionsDraft = options;
  optionsInFlight += 1;
  try {
    await run(() => request<'room:options', null>('room:options', { options }));
  } finally {
    optionsInFlight -= 1;
    if (optionsInFlight === 0) optionsDraft = null;
  }
}

export const addBot = (level: string) =>
  run(() => request<'room:add-bot', null>('room:add-bot', { level }));

export const removeBot = () =>
  run(() => request<'room:remove-bot', null>('room:remove-bot', {}));

export const startGame = () => run(() => request<'room:start', null>('room:start', {}));

export const rematch = () => run(() => request<'room:rematch', null>('room:rematch', {}));

export async function leaveTable(): Promise<void> {
  const code = useStore.getState().room?.code;
  await run(() => request<'room:leave', null>('room:leave', {}));
  if (code !== undefined) forgetToken(code);
  useStore.getState().reset();
  goHome();
}

/**
 * Proposer le mot en cours de frappe.
 *
 * Le refus est traité ici et pas ailleurs, parce que sa conséquence est visuelle
 * et dépend du code : un mot trop court ou inconnu secoue la ligne et la laisse
 * en place, pour que le joueur la corrige. La vider serait le punir deux fois.
 */
export async function submitGuess(): Promise<void> {
  const store = useStore.getState();
  const { draft, game } = store;
  if (game === null || !game.canGuess) return;

  if (draft.length < game.round.length) {
    store.bump();
    store.pushNotice(`Il faut ${String(game.round.length)} lettres`, 'error');
    return;
  }

  try {
    await request<'game:guess', null>('game:guess', { word: draft });
    store.clearDraft();
  } catch (error) {
    store.bump();
    const message = error instanceof Error ? error.message : 'Refusé';
    store.pushNotice(message, 'error');
    // Un mot déjà proposé n'a plus rien à corriger : on rend la ligne vide,
    // alors qu'un mot inconnu se retouche d'une lettre.
    if (error instanceof RequestError && error.code === 'already-tried') store.clearDraft();
  }
}
