/**
 * Le récapitulatif de fin de partie : une ligne par manche.
 *
 * C'est ce qui manquait le plus au rapport (section B) : la fin de partie
 * n'offrait ni mot manqué, ni nombre d'essais, ni motif de rejouer — juste un
 * score et un bouton. Une ligne par manche suffit à rouvrir le sujet : « le
 * mot était LABEL et je ne l'ai pas eu » est exactement la phrase qui fait
 * relancer une partie.
 *
 * Pas de définition du mot : aucune source n'existe dans ce dépôt — les
 * dictionnaires de `packages/engine/src/data/` sont des listes de mots nues —
 * et le jeu ne va pas en chercher une sur le réseau à la fin d'un duel. Voir
 * « Questions pour Tom » dans le plan.
 */

import { drawReason, essais, roundOutcome } from '@motustom/engine';

export interface RoundRecap {
  word: string;
  winner: number | null;
  /** `null` si ce siège n'a pas trouvé le mot de cette manche. */
  mySolvedIn: number | null;
}

/**
 * Les lignes du récapitulatif, dans l'ordre des manches.
 *
 * L'issue et la raison d'une manche nulle viennent du moteur (`texts.ts`) :
 * elles dépendent des règles (R41, R42), pas de l'écran. Une manche nulle où
 * j'ai trouvé est forcément une riposte égalisée : si j'avais trouvé seul,
 * elle serait gagnée.
 */
export function recapLines(rounds: readonly RoundRecap[], seat: number): string[] {
  return rounds.map((round, index) => {
    const numero = `Manche ${String(index + 1)} — ${round.word}`;
    const trouve = round.mySolvedIn === null ? 'non trouvé' : `trouvé en ${essais(round.mySolvedIn)}`;
    const issue = roundOutcome(round.winner, seat);
    if (issue === 'nulle') return `${numero}, ${trouve}. ${drawReason(round.mySolvedIn !== null)}`;
    return `${numero}, ${issue}, ${trouve}.`;
  });
}
