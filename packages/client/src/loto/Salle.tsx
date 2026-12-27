/**
 * La salle des fêtes : le mur, le néon, les guirlandes, le haut-parleur et le
 * boulier.
 *
 * Montée une fois à la racine, sous tous les écrans, et jamais démontée. Les
 * écrans changent ce qui est posé devant (la banderole de l'accueil, le
 * tableau lumineux de la partie), pas la salle : Tom tient à ce que la même
 * pièce soit au même endroit de l'accueil au jeu. Seul le boulier se déplace,
 * une fois, quand on quitte l'accueil pour monter sur l'estrade.
 *
 * Le mur et le soubassement débordent largement de la scène 16:9 : sur un
 * écran plus large ou plus haut, on voit encore la salle, jamais une bande
 * noire.
 */

import { memo, useEffect, useRef, useState, type JSX } from 'react';

import { useQualite } from '../lib/qualite/index.js';
import { animerBoulier, creerBoulier, EMBALLE, POLICE_BOULE, REPOS, type Boulier } from './boulier.js';
import { ecouterSalle } from './gestes.js';
import { matieres, poserMatieres } from './textures.js';

export type EcranSalle = 'accueil' | 'salon' | 'duel';

const COULEURS_GUIRLANDE = ['#e3372a', '#f4c431', '#4f86c6', '#f2b38a', '#7cbf6a'];

/** Deux festons de papier crépon, en languettes, sur trois largeurs de scène. */
const Guirlande = memo(function Guirlande(): JSX.Element {
  const traits: JSX.Element[] = [];
  const festons: [number, number, number][] = [
    [30, 92, 0],
    [8, 70, 1],
  ];
  for (const [y0, creux, o] of festons) {
    for (let a = -9; a < 17; a += 1) {
      const x0 = a * 240 + o * 120;
      const x1 = x0 + 240;
      const c = COULEURS_GUIRLANDE[(((a + 5 + o * 2) % 5) + 5) % 5] ?? '#e3372a';
      let d = '';
      for (let k = 0; k <= 20; k += 1) {
        const t = k / 20;
        const xx = x0 + (x1 - x0) * t;
        const yy = y0 + Math.sin(Math.PI * t) * creux;
        d += `${k === 0 ? 'M' : 'L'}${xx.toFixed(1)} ${yy.toFixed(1)}`;
      }
      traits.push(
        <path key={`o${String(o)}${String(a)}`} d={d} className="guirlande__ombre" />,
        <path key={`p${String(o)}${String(a)}`} d={d} stroke={c} className="guirlande__papier" />,
        <circle key={`c${String(o)}${String(a)}`} cx={x0} cy={y0} r={7} fill="#f7f1e2" />,
      );
    }
  }
  return (
    <svg className="salle-guirlande" viewBox="-1920 0 5760 140" preserveAspectRatio="none" aria-hidden="true">
      {traits}
    </svg>
  );
});

export function Salle({ ecran }: { ecran: EcranSalle }): JSX.Element {
  const { palier, mouvement } = useQualite();
  const toile = useRef<HTMLCanvasElement>(null);
  const boulier = useRef<Boulier | null>(null);
  const boule = useRef<HTMLDivElement>(null);
  const [tiree, setTiree] = useState<{ lettre: string; attente: boolean } | null>(null);
  const lecture = useRef({ palier, reduit: mouvement === 'reduit' });
  lecture.current = { palier, reduit: mouvement === 'reduit' };

  // Les matières : peintes une fois par palier, en adresses `blob:`.
  useEffect(() => {
    let vivant = true;
    void matieres(palier).then((m) => {
      if (vivant) poserMatieres(m);
    });
    return () => {
      vivant = false;
    };
  }, [palier]);

  // Le boulier : ses boules portent des lettres au pochoir, qu'on attend avant
  // de peindre leurs lutins — sinon elles naîtraient dans la police de repli.
  useEffect(() => {
    const canvas = toile.current;
    if (canvas === null) return;
    let arret: (() => void) | null = null;
    let vivant = true;
    const demarrer = (): void => {
      if (!vivant) return;
      const b = creerBoulier(canvas, 22);
      if (b === null) return;
      boulier.current = b;
      arret = animerBoulier(b, canvas, () => lecture.current);
    };
    const polices = typeof document !== 'undefined' ? document.fonts : undefined;
    if (polices === undefined) demarrer();
    else void polices.load(`800 40px ${POLICE_BOULE}`).then(demarrer, demarrer);
    return () => {
      vivant = false;
      arret?.();
    };
  }, []);

  // Les gestes demandés par les écrans.
  useEffect(() => {
    const minuteurs: ReturnType<typeof setTimeout>[] = [];
    const retirer = ecouterSalle((g) => {
      const reduit = lecture.current.reduit;
      if (g.type === 'emballe') {
        if (reduit) return;
        boulier.current?.lancer(EMBALLE);
        minuteurs.push(setTimeout(() => boulier.current?.lancer(REPOS), 700));
        return;
      }
      if (g.type === 'range') {
        setTiree(null);
        return;
      }
      // Le tirage : la cage s'emballe, ralentit, et la boule roule dans la
      // goulotte. Rien n'attend ce spectacle : la première lettre est déjà dans
      // la grille, le joueur peut taper dès la première image.
      if (g.lettre === null) {
        setTiree(null);
        return;
      }
      const lettre = g.lettre;
      setTiree({ lettre, attente: !reduit });
      if (reduit) return;
      boulier.current?.lancer(EMBALLE);
      minuteurs.push(
        setTimeout(() => {
          boulier.current?.lancer(REPOS);
          setTiree({ lettre, attente: false });
          boule.current?.animate(
            [
              { transform: 'translate(-250px,-70px) rotate(-200deg)', opacity: 0 },
              { transform: 'translate(-200px,0) rotate(-160deg)', opacity: 1, offset: 0.2 },
              { transform: 'translate(8px,0) rotate(10deg)', offset: 0.85 },
              { transform: 'none', opacity: 1 },
            ],
            { duration: 640, easing: 'cubic-bezier(.3,.6,.4,1)' },
          );
        }, 760),
      );
    });
    return () => {
      retirer();
      for (const m of minuteurs) clearTimeout(m);
    };
  }, []);

  return (
    <div className="salle" data-ecran={ecran} aria-hidden="true">
      <div className="salle-mur" />
      <div className="salle-soubassement" />
      <div className="salle-lumiere" />
      <div className="salle-neon">
        <i />
      </div>
      <Guirlande />
      <div className="salle-haut-parleur">
        <div className="salle-pavillon" />
      </div>
      <div className="salle-boulier">
        <canvas ref={toile} width={620} height={560} />
        <div className="salle-goulotte">
          <div className="salle-rail" />
          <div className="salle-boules-accueil">
            <span className="boule" style={{ ['--c' as string]: '#e9a2a0' }}>M</span>
            <span className="boule" style={{ ['--c' as string]: '#9fc3e6' }}>O</span>
            <span className="boule" style={{ ['--c' as string]: '#f3d27a' }}>T</span>
          </div>
          {tiree !== null && (
            <div className="boule-tiree" ref={boule} data-attente={tiree.attente ? '' : undefined}>
              <span>{tiree.lettre}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
