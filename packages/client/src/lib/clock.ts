/**
 * Le temps, réglé sur l'horloge du serveur.
 *
 * Les échéances arrivent dans l'horloge du serveur (R67). Celle du navigateur
 * peut être décalée de plusieurs minutes sans que personne s'en aperçoive : on
 * corrige donc par l'écart mesuré au dernier message, plutôt que de comparer
 * deux horloges qui n'ont aucune raison d'être d'accord.
 */

import { useEffect, useState } from 'react';

/** Cadence d'affichage. Dix images par seconde suffisent pour un compte à rebours. */
const TICK_MS = 100;

/** Millisecondes restantes avant l'échéance, ou `null` s'il n'y en a pas. */
export function remainingMs(deadline: number | null, offset: number, now = Date.now()): number | null {
  if (deadline === null) return null;
  return Math.max(0, deadline - (now + offset));
}

/**
 * Le compte à rebours vivant.
 *
 * L'intervalle n'existe que tant qu'une échéance court : une page qui reste
 * ouverte sur un salon ne réveille pas le processeur dix fois par seconde.
 */
export function useCountdown(deadline: number | null, offset: number): number | null {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (deadline === null) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [deadline]);

  return remainingMs(deadline, offset, now);
}
