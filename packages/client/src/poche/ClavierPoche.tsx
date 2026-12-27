/**
 * Le carton de lettres, tenu au pouce.
 *
 * La lettre s'annonce au-dessus du doigt dès qu'il se pose, et s'écrit quand
 * il se lève : on glisse sur la voisine pour se corriger. Un second doigt qui
 * se pose écrit la lettre du premier, on tape donc à deux pouces sans rien
 * perdre. Ligne pleine, un doigt poussé vers le haut, où qu'il soit sur le
 * carton, envoie le mot.
 *
 * Les gestes n'ont pas remplacé les boutons : « Valider » et « Effacer » sont
 * là, et chaque touche répond à un simple clic (lecteur d'écran, clavier).
 */

import { useEffect, useRef, useState, type JSX, type PointerEvent as Appui } from 'react';

import type { Lang, Mark } from '@motustom/engine';
import { bruitages } from '@tombp/arcade';

import { DISPOSITIONS } from '../components/Keyboard.js';
import { vibrer } from '../lib/telephone.js';
import { GRANDES, poussee, toucheSous, type Bord } from './geste.js';

const DIT: Record<Mark, string> = { right: ', bien placée', moved: ', ailleurs dans le mot', none: ', absente' };

interface EnCours {
  id: number;
  x: number;
  y: number;
  /** Les touches du rang, quand l'appui a commencé sur une lettre. */
  rang: { lettre: string; bord: Bord; haut: number }[] | null;
  lettre: string | null;
  force: number;
}

export function ClavierPoche({
  letters,
  lang,
  disabled,
  plein,
  grandes,
  onLetter,
  onBackspace,
  onSubmit,
  onPoussee,
}: {
  letters: Record<string, Mark>;
  lang: Lang;
  disabled: boolean;
  /** La ligne est pleine : il ne reste qu'à l'envoyer, ou à effacer. */
  plein: boolean;
  grandes: boolean;
  onLetter: (lettre: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
  /** La force de la poussée, de 0 à 1 : le tableau la montre. */
  onPoussee: (force: number) => void;
}): JSX.Element {
  const [bulle, setBulle] = useState<{ lettre: string; x: number; y: number } | null>(null);
  const appui = useRef<EnCours | null>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const repetition = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Un appui déjà traité : le clic que le navigateur ajoute ne compte pas. */
  const traite = useRef(false);

  const arreter = (): void => {
    if (repetition.current !== null) clearTimeout(repetition.current);
    repetition.current = null;
  };
  useEffect(() => arreter, []);

  const lacher = (): void => {
    appui.current = null;
    setBulle(null);
    onPoussee(0);
  };
  // Le tour s'arrête pendant l'appui (temps écoulé) : rien ne s'écrit.
  useEffect(() => {
    if (!disabled) return;
    arreter();
    lacher();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);

  const annoncer = (lettre: string, bord: Bord, haut: number): void => {
    const c = cadre.current?.getBoundingClientRect();
    if (c === undefined) return;
    setBulle({ lettre, x: (bord.gauche + bord.droite) / 2 - c.left, y: haut - c.top });
  };

  const ecrire = (a: EnCours): void => {
    if (a.lettre !== null && a.force === 0) onLetter(a.lettre);
  };

  const surAppui = (event: Appui<HTMLDivElement>): void => {
    traite.current = false;
    if (disabled || event.button > 0) return;
    const cible = event.target as Element;
    // Le second pouce est déjà posé : la lettre du premier est acquise.
    if (appui.current !== null) ecrire(appui.current);

    const touche = cible.closest<HTMLElement>('[data-lettre]');
    const a: EnCours = { id: event.pointerId, x: event.clientX, y: event.clientY, rang: null, lettre: null, force: 0 };
    if (touche !== null) {
      const voisines = [...(touche.parentElement?.querySelectorAll<HTMLElement>('[data-lettre]') ?? [])];
      a.rang = voisines.map((v) => {
        const r = v.getBoundingClientRect();
        return { lettre: v.dataset.lettre ?? '', bord: { gauche: r.left, droite: r.right }, haut: r.top };
      });
      a.lettre = touche.dataset.lettre ?? null;
      const ici = a.rang.find((v) => v.lettre === a.lettre);
      if (ici !== undefined && a.lettre !== null && !plein) annoncer(a.lettre, ici.bord, ici.haut);
      bruitages.clic();
      vibrer(6);
    } else if (cible.closest('[data-effacer]') !== null) {
      bruitages.clic();
      vibrer(6);
      onBackspace();
      const encore = (): void => {
        onBackspace();
        repetition.current = setTimeout(encore, 90);
      };
      repetition.current = setTimeout(encore, 380);
    }
    appui.current = a;
  };

  const surMouvement = (event: Appui<HTMLDivElement>): void => {
    const a = appui.current;
    if (a === null || a.id !== event.pointerId) return;
    const force = poussee(event.clientX - a.x, event.clientY - a.y, plein);
    if (force !== a.force) {
      if (force === 1 && a.force < 1) vibrer(10);
      a.force = force;
      onPoussee(force);
    }
    if (a.rang === null || plein) return;
    const la = a.rang[toucheSous(a.rang.map((v) => v.bord), event.clientX)];
    if (la === undefined || la.lettre === a.lettre) return;
    a.lettre = la.lettre;
    annoncer(la.lettre, la.bord, la.haut);
    vibrer(4);
  };

  const surLever = (event: Appui<HTMLDivElement>): void => {
    arreter();
    const a = appui.current;
    if (a === null) return;
    // Un doigt déjà remplacé par le suivant : sa lettre est écrite.
    traite.current = a.rang !== null || a.force === 1 || (event.target as Element).closest('[data-effacer]') !== null;
    if (a.id !== event.pointerId) return;
    lacher();
    if (a.force === 1) onSubmit();
    else ecrire(a);
  };

  const auClic = (faire: () => void) => (): void => {
    if (traite.current) {
      traite.current = false;
      return;
    }
    faire();
  };

  const rangs = grandes ? GRANDES : DISPOSITIONS[lang];
  const effacer = (
    <button
      type="button"
      data-effacer
      className="mp-touche mp-touche--effacer"
      disabled={disabled}
      onClick={auClic(onBackspace)}
      aria-label="Effacer la dernière lettre"
    >
      <span aria-hidden="true">⌫</span>
    </button>
  );

  return (
    <div
      ref={cadre}
      className="mp-clavier"
      role="group"
      aria-label="Clavier"
      data-grandes={grandes ? '' : undefined}
      onPointerDown={surAppui}
      onPointerMove={surMouvement}
      onPointerUp={surLever}
      onPointerCancel={() => {
        arreter();
        lacher();
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {rangs.map((rang, i) => (
        <div key={rang} className="mp-rang">
          {[...rang].map((lettre) => {
            const marque = letters[lettre];
            return (
              <button
                key={lettre}
                type="button"
                data-lettre={lettre}
                data-marque={marque}
                className={`mp-touche${bulle?.lettre === lettre ? ' est-sous-le-doigt' : ''}`}
                disabled={disabled}
                onClick={auClic(() => onLetter(lettre))}
                aria-label={`Lettre ${lettre}${marque === undefined ? '' : DIT[marque]}`}
              >
                <span>{lettre}</span>
              </button>
            );
          })}
          {i === rangs.length - 1 && effacer}
        </div>
      ))}
      <button
        type="button"
        className={`mp-valider${plein ? ' est-pret' : ''}`}
        disabled={disabled}
        onClick={auClic(onSubmit)}
      >
        <span>Valider</span>
      </button>
      {bulle !== null && (
        <span className="mp-bulle-lettre" style={{ left: bulle.x, top: bulle.y }} aria-hidden="true">
          {bulle.lettre}
        </span>
      )}
    </div>
  );
}
