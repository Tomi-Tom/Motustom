/**
 * La barre de riposte : geste 4.
 *
 * La riposte est le moment le plus tendu du jeu — l'adversaire a trouvé, il me
 * reste un essai et un seul pour égaliser. Le texte disait déjà la vérité
 * depuis la partie 1 ; il la disait dans la même petite ligne grise que le
 * reste. Ici, la barre **tombe** du haut de la grille, en rouge d'enseigne, et
 * s'annonce aux lecteurs d'écran en même temps.
 *
 * Elle est montée et démontée par `AnimatePresence` plutôt que masquée : une
 * région `status` qui existe en permanence n'annonce rien quand elle change
 * de texte sur certains lecteurs, et surtout elle occuperait la place d'une
 * rangée de grille pendant tout le reste de la manche.
 */

import { AnimatePresence, motion } from 'motion/react';
import { type JSX } from 'react';

/**
 * Le compte à rebours de la riposte vit dans la barre elle-même : 20 s au
 * plus (`RIPOSTE_MS` du moteur), lus tels quels dans `room.deadlines[seat]`.
 * Le chiffre est arrondi au-dessus, comme le tableau : « 1 s » tant qu'il
 * reste une miette de temps, jamais « 0 s » avant la fin.
 */
export function BarreRiposte({ active, restantMs = null }: { active: boolean; restantMs?: number | null }): JSX.Element {
  return (
    <AnimatePresence>
      {active && (
        <motion.p
          role="status"
          aria-live="assertive"
          className="riposte-barre"
          initial={{ y: -24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -24, opacity: 0 }}
        >
          <span className="riposte-barre__titre">RIPOSTE</span>
          {restantMs !== null && (
            <b className="riposte-barre__compte tnum" role="timer" aria-label="Temps pour riposter" aria-live="off">
              {String(Math.max(0, Math.ceil(restantMs / 1000)))} s
            </b>
          )}
          <small className="riposte-barre__sous">un seul essai pour égaliser</small>
        </motion.p>
      )}
    </AnimatePresence>
  );
}
