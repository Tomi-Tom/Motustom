/**
 * Ce qu'une case dit à qui ne la voit pas.
 *
 * Le marquage n'existait que dans la classe CSS : un lecteur d'écran lisait
 * « P A I E N T » sans jamais dire quelle lettre est bien placée. Une case
 * sans lettre (ligne pas encore jouée) n'a rien à décrire.
 */
import type { Mark } from '@motustom/engine';

const MARK_LABEL: Record<Mark, string> = {
  right: 'bien placée',
  moved: 'présente ailleurs',
  none: 'absente',
};

export function caseLabel(letter: string, mark: Mark): string | undefined {
  if (letter === '') return undefined;
  return `${letter}, ${MARK_LABEL[mark]}`;
}
