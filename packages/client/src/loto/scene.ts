/**
 * La scène : une salle de 1920 × 1080 mise à l'échelle de la fenêtre.
 *
 * Sur un écran d'ordinateur, tout est posé une fois pour toutes dans ce repère
 * (consigne de Tom : PC d'abord, en 16:9), puis la scène entière est réduite
 * d'un seul `transform`. Le boulier, le tableau et les cartons ne bougent donc
 * pas d'un écran à l'autre, ni d'une taille de fenêtre à l'autre.
 *
 * Sur un téléphone, ou dans une fenêtre trop étroite pour que 1920 pixels
 * réduits restent lisibles, la scène redevient une page fluide : c'est la mise
 * en page du téléphone, qui ne défile pas et qui a été mesurée au pouce, et
 * l'on ne change que sa peau.
 */

import { useEffect, useState } from 'react';

export const SCENE = { w: 1920, h: 1080 } as const;

export type ModeScene = 'scene' | 'fluide';

export interface EtatScene {
  mode: ModeScene;
  echelle: number;
}

/**
 * Le seuil de la scène. En dessous de 1000 px de large, 1920 pixels réduits
 * donnent des lettres de clavier de quinze pixels : on passe en page fluide.
 * Un écran presque carré (tablette debout) aussi.
 */
export function etatScene(largeur: number, hauteur: number): EtatScene {
  const echelle = Math.min(largeur / SCENE.w, hauteur / SCENE.h);
  const scene = largeur >= 1000 && hauteur >= 540 && largeur / hauteur >= 1.25;
  return { mode: scene ? 'scene' : 'fluide', echelle: scene ? echelle : 1 };
}

function lire(): EtatScene {
  if (typeof window === 'undefined') return { mode: 'fluide', echelle: 1 };
  return etatScene(window.innerWidth, window.innerHeight);
}

export function useScene(): EtatScene {
  const [etat, setEtat] = useState(lire);
  useEffect(() => {
    const maj = (): void => {
      const suivant = lire();
      setEtat((avant) =>
        avant.mode === suivant.mode && avant.echelle === suivant.echelle ? avant : suivant,
      );
    };
    window.addEventListener('resize', maj);
    return () => window.removeEventListener('resize', maj);
  }, []);
  return etat;
}
