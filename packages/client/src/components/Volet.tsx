/**
 * Le volet mécanique.
 *
 * Une case ne se retourne pas d'un bloc : elle fait défiler trois ou quatre
 * glyphes avant de se poser sur sa lettre, comme un tableau à volets de gare.
 * Geste 1 de la direction retenue — c'est ce qui donne au verdict d'une ligne
 * la durée d'un suspense plutôt que celle d'un affichage.
 *
 * Le défilement est court exprès : quatre pas de soixante-dix millisecondes,
 * décalés d'une case à l'autre. Au-delà, on attend le résultat au lieu de le
 * lire.
 */

import { useEffect, useState, type JSX } from 'react';

const GLYPHES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const PAS = 4;
const INTERVALLE_MS = 70;

export interface VoletProps {
  lettre: string;
  /** Vrai le temps où ce volet doit défiler avant de se poser. */
  tourne: boolean;
  /** Décalage avant le premier pas — le même que celui de la colonne (voir `Grid.tsx`). */
  delaiMs: number;
  onClac?: () => void;
}

export function Volet({ lettre, tourne, delaiMs, onClac }: VoletProps): JSX.Element {
  const [affiche, setAffiche] = useState(lettre);

  useEffect(() => {
    if (!tourne) {
      setAffiche(lettre);
      return;
    }
    let pas = 0;
    let rythme: ReturnType<typeof setInterval> | null = null;
    const demarre = setTimeout(() => {
      rythme = setInterval(() => {
        pas += 1;
        if (pas >= PAS) {
          setAffiche(lettre);
          onClac?.();
          if (rythme !== null) clearInterval(rythme);
          return;
        }
        setAffiche(GLYPHES[Math.floor(Math.random() * GLYPHES.length)] ?? lettre);
        onClac?.();
      }, INTERVALLE_MS);
    }, delaiMs);
    return () => {
      clearTimeout(demarre);
      if (rythme !== null) clearInterval(rythme);
    };
  }, [tourne, lettre, delaiMs, onClac]);

  return <span className="case__lettre">{affiche}</span>;
}
