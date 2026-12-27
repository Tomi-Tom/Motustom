/** Un carton qui monte du bas : ce qu'on consulte, puis qu'on range. */

import { useEffect, useRef, type JSX, type ReactNode } from 'react';

import { useRetour } from '../lib/telephone.js';

export function Feuille({
  titre,
  onFermer,
  children,
}: {
  titre: string;
  onFermer: () => void;
  children: ReactNode;
}): JSX.Element {
  const panneau = useRef<HTMLDivElement>(null);
  useRetour(true, onFermer);
  useEffect(() => {
    panneau.current?.focus({ preventScroll: true });
  }, []);
  return (
    <>
      <div className="mp-voile" aria-hidden="true" onClick={onFermer} />
      <div
        ref={panneau}
        tabIndex={-1}
        className="mp-feuille carton-papier"
        role="dialog"
        aria-modal="true"
        aria-label={titre}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onFermer();
        }}
      >
        <header className="mp-feuille__tete">
          <h2 className="feutre">{titre}</h2>
          <button type="button" className="mp-fermer" onClick={onFermer} aria-label="Fermer">
            ×
          </button>
        </header>
        <div className="mp-feuille__corps">{children}</div>
      </div>
    </>
  );
}
