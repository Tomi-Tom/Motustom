import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Volet } from './Volet.js';

describe('le volet défile avant de se poser', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('se pose sur sa lettre et déclenche un clac par pas', () => {
    vi.useFakeTimers();
    const clac = vi.fn();
    render(<Volet lettre="P" tourne delaiMs={0} onClac={clac} />);
    // `act` autour des minuteries : sans lui, React 19 planifie les rendus sur
    // un ordonnanceur que les faux minuteurs ne font pas tourner.
    act(() => {
      vi.runAllTimers();
    });
    expect(screen.getByText('P')).toBeInTheDocument();
    expect(clac.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it('affiche directement la lettre quand il ne tourne pas', () => {
    render(<Volet lettre="A" tourne={false} delaiMs={0} />);
    expect(screen.getByText('A')).toBeInTheDocument();
  });
});
