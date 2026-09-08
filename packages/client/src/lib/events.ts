/**
 * Le bus d'évènements du client.
 *
 * Le serveur calcule et filtre sept évènements par `sync`
 * (`riposte-opened`, `guessed`, `round-over`…) et le client les jetait :
 * `App.tsx` ne lisait que l'instantané `payload.game`. Sans ce bus, aucun
 * son, aucune annonce, aucune réaction ne peut savoir « quelque chose vient
 * de se produire » — seulement « l'état est celui-ci ». Ce fichier est le
 * seul point d'accroche : `App.tsx` publie, tout le reste écoute.
 */
import type { GameEvent } from '@motustom/engine';

type Ecouteur = (event: GameEvent) => void;

const ecouteurs = new Set<Ecouteur>();

/** S'abonne à tous les évènements du moteur. Rend la fonction de désabonnement. */
export function onGameEvent(ecouteur: Ecouteur): () => void {
  ecouteurs.add(ecouteur);
  return () => ecouteurs.delete(ecouteur);
}

/**
 * Publie une salve reçue d'un `sync`, dans l'ordre.
 *
 * Un abonné qui jette ne doit pas priver les autres de l'évènement : le son
 * d'un geste et l'annonce d'un lecteur d'écran n'ont aucune raison de
 * dépendre l'un de l'autre.
 */
export function emitGameEvents(events: readonly GameEvent[]): void {
  for (const event of events) {
    for (const ecouteur of ecouteurs) {
      try {
        ecouteur(event);
      } catch (error) {
        console.error('Un abonné du bus d’évènements a échoué :', error);
      }
    }
  }
}

/** Réservé aux tests : vide les abonnés entre deux scénarios. */
export function resetGameEvents(): void {
  ecouteurs.clear();
}
