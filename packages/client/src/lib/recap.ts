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

export interface RoundRecap {
  word: string;
  winner: number | null;
  /** `null` si ce siège n'a pas trouvé le mot de cette manche. */
  mySolvedIn: number | null;
}

/**
 * Les lignes du récapitulatif, dans l'ordre des manches.
 *
 * `seat` n'est pas lu pour l'instant : `mySolvedIn` est déjà calculé du point
 * de vue du joueur par l'appelant. Il reste dans la signature parce que la
 * ligne nommera le vainqueur de la manche le jour où elle le dira autrement
 * que par « trouvé / non trouvé ».
 */
export function recapLines(rounds: readonly RoundRecap[], seat: number): string[] {
  return rounds.map((round, index) => {
    const numero = `Manche ${String(index + 1)} — ${round.word}`;
    // L'issue d'abord : une manche nulle n'est pas une manche « trouvée »,
    // même quand on a trouvé (riposte réussie de l'autre).
    const issue = round.winner === null ? 'nulle' : round.winner === seat ? 'gagnée' : 'perdue';
    if (round.mySolvedIn !== null) {
      return `${numero}, ${issue}, trouvé en ${String(round.mySolvedIn)} essai${round.mySolvedIn > 1 ? 's' : ''}.`;
    }
    return `${numero}, ${issue}, non trouvé.`;
  });
}
