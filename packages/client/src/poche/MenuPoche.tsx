/**
 * Le menu du téléphone : tout ce qui ne sert pas à chaque coup.
 *
 * Le son, le rendu, la règle, l'arcade et la sortie étaient sur la barre, au
 * prix des noms et du score. Ici ils sont derrière un seul bouton, loin du
 * trajet du pouce, et la sortie d'une partie demande confirmation.
 */

import { useState, type JSX, type ReactNode } from 'react';

import { BoutonSon, LienArcade } from '@tombp/arcade';

import { ChoixRendu } from '../loto/ChoixRendu.js';
import { Feuille } from './Feuille.js';

export function MenuPoche({
  children,
  arcade = false,
}: {
  /** Ce que l'écran ajoute, en tête : quitter, abandonner, les touches. */
  children?: ReactNode;
  /** Vrai quand le lien vers l'arcade n'est pas déjà sur la barre. */
  arcade?: boolean;
}): JSX.Element {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button
        type="button"
        className="mp-plaque"
        aria-haspopup="dialog"
        aria-expanded={ouvert}
        onClick={() => setOuvert(true)}
      >
        Menu
      </button>
      {ouvert && (
        <Feuille titre="La buvette" onFermer={() => setOuvert(false)}>
          {children}
          <div className="mp-reglage">
            <span>Le son</span>
            <BoutonSon />
          </div>
          <ChoixRendu className="mp-reglage" />
          <section className="mp-regle">
            <h3 className="feutre">La règle</h3>
            <p>
              Les deux joueurs cherchent le même mot, en même temps. Le premier qui le trouve gagne la manche ; si la
              riposte est permise, l’autre garde un dernier essai pour égaliser.
            </p>
            <ul className="mp-legende">
              <li>
                <i data-marque="right">A</i> case pleine : bien placée
              </li>
              <li>
                <i data-marque="moved">B</i> anneau : dans le mot, mais ailleurs
              </li>
              <li>
                <i data-marque="none">C</i> éteinte : pas dans le mot
              </li>
            </ul>
            <p>
              Ligne pleine, poussez le doigt vers le haut depuis le clavier : le mot part au tableau. « Valider » fait
              la même chose. Doigt posé sur la mauvaise lettre ? Glissez sur la voisine avant de lâcher.
            </p>
            <p>Les accents ne comptent pas : É se tape E, Ñ se tape N, et ß se tape SS.</p>
          </section>
          {arcade && <LienArcade id="TBP-007" />}
        </Feuille>
      )}
    </>
  );
}
