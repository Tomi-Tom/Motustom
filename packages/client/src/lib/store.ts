/**
 * L'état du client.
 *
 * Le serveur envoie une vérité complète à chaque `sync` : ce magasin ne calcule
 * rien du jeu, il range ce qui arrive et garde ce qui n'appartient qu'à cet
 * écran — la ligne en cours de frappe, les avis, le décalage d'horloge.
 *
 * La ligne en cours est le seul état vraiment local, et elle mérite son
 * explication. Elle n'est pas envoyée lettre par lettre : le serveur ne connaît
 * une proposition qu'au moment où elle est validée. Sans cela, chaque touche
 * ferait un aller-retour réseau, et l'adversaire pourrait en déduire la vitesse
 * de frappe, ce qui n'est le sujet de personne.
 */

import { create } from 'zustand';

import { normalizeGuess, type GameView, type RoomView } from '@motustom/engine';

export interface Notice {
  id: number;
  message: string;
  tone: 'info' | 'error';
  /** Combien de fois le même avis est arrivé sans qu'on ait eu le temps de le lire. */
  count: number;
}

interface StoreState {
  connected: boolean;
  /**
   * Vrai dès que la connexion a abouti **une fois**.
   *
   * Sans lui, `connected: false` couvre deux situations opposées : la page qui
   * vient de s'ouvrir et n'a pas encore fini de se connecter, et le joueur à
   * qui le serveur vient d'échapper. L'écran annonçait « Connexion perdue » à
   * chaque chargement — 180 ms de bandeau rouge en production, davantage sur
   * un réseau lent, et un mensonge à chaque fois.
   */
  dejaConnecte: boolean;
  room: RoomView | null;
  game: GameView | null;
  playerId: string | null;

  /** Ce que le joueur est en train de taper, lettre par lettre. */
  draft: string;
  /** Numéro de la ligne à faire tourner, pour ne l'animer qu'une fois. */
  flipRow: number;
  /** Change à chaque refus : déclenche la secousse. */
  shake: number;

  notices: Notice[];
  /** `serverNow - Date.now()` au dernier message : l'horloge du serveur fait foi. */
  clockOffset: number;

  setConnected: (connected: boolean) => void;
  setPlayerId: (id: string) => void;
  applySync: (room: RoomView, game: GameView | null, serverNow: number) => void;

  type: (letter: string) => void;
  backspace: () => void;
  clearDraft: () => void;
  setDraft: (draft: string) => void;
  bump: () => void;

  pushNotice: (message: string, tone?: 'info' | 'error') => void;
  dropNotice: (id: number) => void;
  reset: () => void;
}

let noticeId = 0;
let noticeTimer: ReturnType<typeof setTimeout> | null = null;

export const useStore = create<StoreState>((set, get) => ({
  connected: false,
  dejaConnecte: false,
  room: null,
  game: null,
  playerId: null,
  draft: '',
  flipRow: -1,
  shake: 0,
  notices: [],
  clockOffset: 0,

  setConnected: (connected) =>
    set({ connected, dejaConnecte: get().dejaConnecte || connected }),
  setPlayerId: (playerId) => set({ playerId }),

  applySync: (room, game, serverNow) => {
    const previous = get().game;
    // Une ligne de plus dans ma grille : c'est elle qu'on retourne. Une manche
    // qui change remet le compteur, sinon la première ligne de la manche
    // suivante hériterait de l'animation de la précédente.
    const rows = game?.rows.length ?? 0;
    const sameRound = previous?.round.index === game?.round.index;
    const flipRow = sameRound && rows > (previous?.rows.length ?? 0) ? rows - 1 : get().flipRow;

    set({
      room,
      game,
      clockOffset: serverNow - Date.now(),
      flipRow,
      // La ligne en cours n'a plus de sens dès qu'une proposition est passée ou
      // que la manche tourne.
      draft: sameRound && rows === (previous?.rows.length ?? 0) ? get().draft : '',
    });
  },

  type: (letter) => {
    const { game, draft } = get();
    if (game === null || !game.canGuess) return;
    const clean = normalizeGuess(letter);
    if (clean.length !== 1) return;
    if (draft.length >= game.round.length) return;
    set({ draft: draft + clean });
  },

  backspace: () => {
    const { draft, game } = get();
    // La première lettre imposée ne s'efface pas : elle n'est pas une saisie
    // du joueur, c'est une donnée de la manche (R50).
    const floor = game?.round.firstLetter === null ? 0 : 1;
    if (draft.length <= floor) return;
    set({ draft: draft.slice(0, -1) });
  },

  clearDraft: () => set({ draft: '' }),
  setDraft: (draft) => set({ draft }),
  bump: () => set({ shake: get().shake + 1 }),

  pushNotice: (message, tone = 'info') => {
    if (noticeTimer !== null) clearTimeout(noticeTimer);

    const current = get().notices[0];
    let id: number;
    if (current !== undefined && current.message === message) {
      // Le même avis qui revient pendant qu'il s'affiche encore ne s'empile
      // pas : il se recompte, et son délai repart pour qu'on ait le temps de
      // le lire (huit taps sur « Valider » ne produisent plus huit bandeaux).
      id = current.id;
      set({ notices: [{ ...current, count: current.count + 1 }] });
    } else {
      noticeId += 1;
      id = noticeId;
      // Un seul avis à la fois : le suivant remplace le précédent.
      set({ notices: [{ id, message, tone, count: 1 }] });
    }

    noticeTimer = setTimeout(() => {
      if (get().notices[0]?.id === id) get().dropNotice(id);
    }, 3200);
  },

  dropNotice: (id) => set({ notices: get().notices.filter((notice) => notice.id !== id) }),

  reset: () =>
    set({ room: null, game: null, playerId: null, draft: '', flipRow: -1, notices: [] }),
}));

/** Mon siège, ou `null` tant que la table ne m'a pas placé. */
export function mySeat(state: { room: RoomView | null; playerId: string | null }): number | null {
  const me = state.room?.players.find((player) => player.id === state.playerId);
  return me?.seat ?? null;
}

/** Le nom d'un siège, avec un repli lisible plutôt qu'un numéro nu. */
export function nameAtSeat(room: RoomView | null, seat: number): string {
  const player = room?.players.find((entry) => entry.seat === seat);
  if (player === undefined) return `Joueur ${String(seat + 1)}`;
  return player.name.length > 0 ? player.name : `Joueur ${String(seat + 1)}`;
}

/** L'adversaire, quand il existe. */
export function opponentOf(room: RoomView | null, seat: number | null) {
  if (seat === null) return undefined;
  return room?.players.find((player) => player.seat !== seat);
}
