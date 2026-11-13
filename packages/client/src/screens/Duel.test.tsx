// packages/client/src/screens/Duel.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { GameView, RoomView } from '@motustom/engine';

// Sans ce mock, `Duel.tsx` → `lib/actions.ts` → `lib/socket.ts` ouvre une
// vraie connexion Socket.IO au chargement du module (voir le préambule de
// cette partie).
vi.mock('../lib/socket.js', () => ({
  socket: { on: vi.fn(), off: vi.fn(), connected: true },
  request: vi.fn(),
  RequestError: class RequestError extends Error {},
  ACK_TIMEOUT_MS: 8000,
}));

const { Duel } = await import('./Duel.js');
const { useStore } = await import('../lib/store.js');
const { emitGameEvents } = await import('../lib/events.js');

const options = {
  lang: 'fr' as const, length: 6 as const, tries: 6, rounds: 3,
  firstLetter: true, riposte: true, carryOver: true, clockSec: 90,
};

const room: RoomView = {
  code: 'ABCD',
  status: 'playing',
  options,
  hostId: 'p1',
  players: [
    { id: 'p1', name: 'Alice', seat: 0, connected: true, isHost: true, isBot: false, disconnectedUntil: null },
    { id: 'p2', name: 'Bob', seat: 1, connected: true, isHost: false, isBot: false, disconnectedUntil: null },
  ],
  reconnectGraceMs: 60_000,
  deadlines: [null, null],
};

function gameOver(): GameView {
  return {
    seat: 0,
    options,
    round: { index: 2, length: 6, phase: 'over', firstLetter: 'P', word: 'PROMIS', winner: 0, firstSolver: 0 },
    rows: [], shadow: [], letters: {}, carry: [],
    scores: [2, 1], needed: 2,
    solved: [true, false], outOfTime: [false, false], spentMs: [0, 0],
    triesLeft: [5, 4], canGuess: false, over: true, champion: 0,
  };
}

/** La même partie, mais entre deux manches : le voile reste celui du jeu. */
function manche(): GameView {
  return { ...gameOver(), over: false, champion: null };
}

describe('l’écran de duel annonce le verdict', () => {
  afterEach(() => {
    cleanup();
    useStore.setState({ game: null, draft: '', notices: [] });
  });

  it('porte le verdict de manche dans une région annoncée aux lecteurs d’écran', () => {
    useStore.setState({ game: manche() });
    render(<Duel room={room} seat={0} />);

    const verdict = screen.getByRole('status');
    expect(verdict).toHaveTextContent('Manche 2');
    expect(verdict).toHaveTextContent('Manche pour vous');
  });

  it('porte un bouton de son dans son en-tête', () => {
    useStore.setState({ game: gameOver() });
    render(<Duel room={room} seat={0} />);
    expect(screen.getByRole('button', { name: /son/i })).toBeInTheDocument();
  });

  it('utilise l’écran de fin commun quand la partie est terminée', () => {
    useStore.setState({ game: gameOver() });
    render(<Duel room={room} seat={0} />);
    expect(screen.getByRole('button', { name: /rejouer/i })).toBeInTheDocument();
    // L'écran type porte lui-même la région annoncée : le verdict de fin de
    // partie reste dit à voix haute, ailleurs qu'avant.
    expect(screen.getByRole('status')).toHaveTextContent('VOUS GAGNEZ');
  });

  it('révèle le mot sans couvrir la grille pendant la transition de manche', () => {
    useStore.setState({ game: manche() });
    render(<Duel room={room} seat={0} />);

    expect(screen.getByRole('group', { name: 'Votre grille' })).toBeVisible();
    const annonce = screen.getByRole('status');
    expect(annonce).toHaveTextContent('PROMIS');
    // jsdom ne sait pas juger un recouvrement ; il sait dire que le voile
    // plein écran qui cachait la grille n'existe plus, et que l'annonce est
    // posée dans la colonne de la grille.
    expect(annonce).toHaveClass('duel-verso');
    expect(document.querySelector('.fixed.inset-0')).toBeNull();
  });

  it('tient son en-tête sur une seule ligne, et replie « Abandonner » derrière un menu', () => {
    useStore.setState({ game: gameOver() });
    render(<Duel room={room} seat={0} />);
    expect(screen.queryByRole('button', { name: /^abandonner$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /options de la partie|⋯/i })).toBeInTheDocument();
  });
  /**
   * Le geste 6 pose l'annonce de fin de manche en `position: absolute`, calée
   * au bas de la colonne de la grille — c'est-à-dire exactement là où vit
   * déjà la ligne d'état (« Vous avez trouvé. », « Votre temps est écoulé. »).
   * Les deux se recouvraient : capture `geste-retournement.png`, où la raison
   * de l'arrêt se lit à moitié sous le panneau. Une seule des deux phrases
   * doit occuper cette place, et c'est celle qui apprend quelque chose.
   */
  it('ne pose pas deux textes au même endroit à la fin d’une manche', () => {
    useStore.setState({ game: manche() });
    render(<Duel room={room} seat={0} />);

    const annonce = screen.getByRole('status');
    expect(annonce).toHaveTextContent('Vous avez trouvé.');
    // La ligne d'état de la colonne a cédé la place : sa phrase n'apparaît
    // qu'une fois dans l'écran, dans l'annonce.
    expect(screen.getAllByText('Vous avez trouvé.')).toHaveLength(1);
    expect(annonce.contains(screen.getByText('Vous avez trouvé.'))).toBe(true);
  });

  it('garde la ligne d’état tant que la manche court', () => {
    useStore.setState({
      game: { ...manche(), round: { ...manche().round, phase: 'racing' as const, winner: null }, canGuess: true, solved: [false, false] },
    });
    render(<Duel room={room} seat={0} />);
    expect(screen.getByText('5 essais restants')).toBeInTheDocument();
  });

  it('accorde « 1 essai restant » au singulier, par le texte du moteur', () => {
    useStore.setState({
      game: {
        ...manche(),
        round: { ...manche().round, phase: 'racing' as const, winner: null },
        canGuess: true,
        solved: [false, false],
        triesLeft: [1, 4],
      },
    });
    render(<Duel room={room} seat={0} />);
    expect(screen.getByText('1 essai restant')).toBeInTheDocument();
    expect(screen.queryByText(/1 essais/)).not.toBeInTheDocument();
  });

  it('dit sur l’écran de fin pourquoi la partie s’arrête, avec le nom de l’adversaire', () => {
    useStore.setState({
      game: { ...gameOver(), scores: [0, 0], endReason: 'abandon', forfeitedBy: 1 },
    });
    render(<Duel room={room} seat={0} />);
    expect(screen.getByText('Victoire par forfait : Bob a quitté la partie.')).toBeInTheDocument();
  });

  it('dit à celui qui est parti que la partie revient à l’autre', () => {
    useStore.setState({
      game: { ...gameOver(), champion: 1, scores: [0, 0], endReason: 'absence', forfeitedBy: 0 },
    });
    render(<Duel room={room} seat={0} />);
    expect(screen.getByText('Vous n’êtes pas revenu à temps : la partie revient à votre adversaire.')).toBeInTheDocument();
  });

  it('ne dit rien de plus qu’un score quand la partie finit au score', () => {
    useStore.setState({ game: { ...gameOver(), endReason: 'score', forfeitedBy: null } });
    render(<Duel room={room} seat={0} />);
    expect(screen.queryByText(/forfait/)).not.toBeInTheDocument();
  });

  it('affiche l’échéance de la riposte, lue dans `room.deadlines[seat]`', () => {
    useStore.setState({
      clockOffset: 0,
      game: {
        ...manche(),
        round: { ...manche().round, phase: 'riposte' as const, winner: null, firstSolver: 1 },
        canGuess: true,
        solved: [false, true],
      },
    });
    render(<Duel room={{ ...room, deadlines: [Date.now() + 19_500, null] }} seat={0} />);
    expect(screen.getByRole('timer', { name: 'Temps pour riposter' })).toHaveTextContent('20 s');
    expect(screen.getByRole('timer', { name: 'Temps pour riposter, au tableau' })).toHaveTextContent('0:20');
  });

  it('montre à celui qui a trouvé le temps qu’il reste à la riposte adverse', () => {
    useStore.setState({
      clockOffset: 0,
      game: {
        ...manche(),
        round: { ...manche().round, phase: 'riposte' as const, winner: null, firstSolver: 0 },
        canGuess: false,
        solved: [true, false],
      },
    });
    render(<Duel room={{ ...room, deadlines: [null, Date.now() + 12_000] }} seat={0} />);
    expect(screen.getByText(/Dernier essai pour égaliser · 12 s/)).toBeInTheDocument();
  });

  it('garde le nom de l’adversaire parti : « Margot a quitté la partie », pas « Joueur 2 »', () => {
    useStore.setState({ game: { ...manche(), round: { ...manche().round, phase: 'racing' as const, winner: null }, canGuess: true } });
    const { rerender } = render(<Duel room={room} seat={0} />);
    // Il abandonne : le serveur le retire de la table, puis la partie finit.
    useStore.setState({ game: { ...gameOver(), scores: [0, 0], endReason: 'abandon', forfeitedBy: 1 } });
    rerender(<Duel room={{ ...room, players: room.players.filter((p) => p.seat === 0) }} seat={0} />);
    expect(screen.getByText('Victoire par forfait : Bob a quitté la partie.')).toBeInTheDocument();
  });

  it('repart d’un récapitulatif vide à la revanche', () => {
    vi.useFakeTimers();
    try {
      useStore.setState({ game: { ...manche(), round: { ...manche().round, phase: 'racing' as const, winner: null }, canGuess: true } });
      render(<Duel room={room} seat={0} />);
      act(() => emitGameEvents([{ type: 'round-over', index: 1, winner: 1, word: 'RIDEAU', scores: [0, 1] }]));
      act(() => vi.advanceTimersByTime(5000));
      // La revanche : le serveur repart directement de la manche 1.
      act(() => emitGameEvents([{ type: 'round-started', index: 1, length: 6, firstLetter: 'P' }]));
      act(() => emitGameEvents([{ type: 'round-over', index: 1, winner: 0, word: 'PROMIS', scores: [1, 0] }]));
      act(() => vi.advanceTimersByTime(5000));
      act(() => useStore.setState({ game: gameOver() }));
      expect(screen.getByText(/PROMIS/)).toBeInTheDocument();
      expect(screen.queryByText(/RIDEAU/)).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

