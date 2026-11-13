/**
 * Les matières de la salle des fêtes, peintes au canvas une fois par palier.
 *
 * Aucun fichier, aucune image générée : le mur de parpaings peints en vert
 * d'eau, le soubassement vert bouteille, le grain du carton de loto et celui
 * du kraft de la banderole sont tirés ici, à la main, au chargement.
 *
 * **Des adresses `blob:`, jamais des `data:`.** C'est la trouvaille de la
 * maquette (rapport `motustom-da.md`, point 1) : une image `data:` de plusieurs
 * centaines de kilo-octets posée dans une variable CSS est relue par le moteur
 * de style à chaque recalcul de chaque élément qui la lit. Une adresse `blob:`
 * fait quarante caractères.
 *
 * Le mur est un **carreau qui se répète** (deux rangées de parpaings) et non
 * une image de 1920 × 1080 : la salle déborde de la scène 16:9 sur un écran
 * plus large ou plus haut, et un carreau n'a pas de bord.
 */

import type { Palier } from '../lib/qualite/index.js';

/** Tirage pseudo-aléatoire stable : la même salle à chaque visite. */
function graine(depart: number): () => number {
  let s = depart;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function toile(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  return x === null ? null : [c, x];
}

/** Un grain transparent, clair et sombre, à poser sur une couleur. */
function grain(
  r: () => number,
  taille: number,
  force: number,
  opts: { fibres?: number; points?: number; teintePoint?: string } = {},
): HTMLCanvasElement | null {
  const t = toile(taille, taille);
  if (t === null) return null;
  const [c, x] = t;
  const im = x.createImageData(taille, taille);
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = r() - 0.5;
    const sombre = v < 0;
    d[i] = d[i + 1] = d[i + 2] = sombre ? 0 : 255;
    d[i + 3] = Math.abs(v) * 255 * force;
  }
  x.putImageData(im, 0, 0);
  for (let k = 0; k < (opts.fibres ?? 0); k += 1) {
    x.strokeStyle =
      r() < 0.5 ? `rgba(60,50,30,${0.05 + r() * 0.08})` : `rgba(255,255,250,${0.06 + r() * 0.1})`;
    x.lineWidth = 0.5 + r() * 0.8;
    x.beginPath();
    const px = r() * taille;
    const py = r() * taille;
    x.moveTo(px, py);
    const a = r() * Math.PI * 2;
    const l = 6 + r() * 22;
    x.quadraticCurveTo(
      px + Math.cos(a + 0.6) * l * 0.5,
      py + Math.sin(a + 0.6) * l * 0.5,
      px + Math.cos(a) * l,
      py + Math.sin(a) * l,
    );
    x.stroke();
  }
  for (let k = 0; k < (opts.points ?? 0); k += 1) {
    x.fillStyle = opts.teintePoint ?? `rgba(40,30,20,${0.15 + r() * 0.35})`;
    x.beginPath();
    x.arc(r() * taille, r() * taille, 0.4 + r() * 1.4, 0, 7);
    x.fill();
  }
  return c;
}

/** Une adresse `blob:` courte, rendue sous forme de `url(…)`. */
async function adresse(c: HTMLCanvasElement, type = 'image/png', qualite?: number): Promise<string> {
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, type, qualite));
  if (blob === null) return 'none';
  return `url(${URL.createObjectURL(blob)})`;
}

/**
 * Le carreau du mur : deux rangées de parpaings de 400 × 200, la seconde
 * décalée d'un demi-bloc. En Économie, il est peint à moitié de la
 * définition et agrandi par `background-size`.
 */
function peindreMur(r: () => number, k: number): HTMLCanvasElement | null {
  const W = 800 * k;
  const H = 400 * k;
  const t = toile(W, H);
  if (t === null) return null;
  const [c, x] = t;
  const bw = 400 * k;
  const bh = 200 * k;
  x.fillStyle = 'rgba(70,95,85,1)';
  x.fillRect(0, 0, W, H);
  for (let rang = 0; rang < 2; rang += 1) {
    const y = rang * bh;
    for (let xx = rang === 1 ? -bw / 2 : 0; xx < W; xx += bw) {
      const v = (r() - 0.5) * 10;
      x.fillStyle = `rgb(${157 + v},${191 + v},${175 + v})`;
      x.fillRect(xx + 3 * k, y + 3 * k, bw - 6 * k, bh - 6 * k);
      // Le bloc à cheval sur le bord est repeint de l'autre côté : le carreau
      // se raccorde sans couture.
      if (xx < 0) x.fillRect(xx + W + 3 * k, y + 3 * k, bw - 6 * k, bh - 6 * k);
      for (let i = 0; i < 120 * k; i += 1) {
        x.fillStyle = r() < 0.5 ? 'rgba(60,80,70,.18)' : 'rgba(255,255,255,.14)';
        x.beginPath();
        x.arc(xx + 3 * k + r() * (bw - 6 * k), y + 3 * k + r() * (bh - 6 * k), (0.6 + r() * 2.2) * k, 0, 7);
        x.fill();
      }
    }
  }
  const g = grain(r, 256, 0.12);
  if (g !== null) {
    const motif = x.createPattern(g, 'repeat');
    if (motif !== null) {
      x.fillStyle = motif;
      x.fillRect(0, 0, W, H);
    }
  }
  return c;
}

/** Le soubassement : peinture vert bouteille, coups et éraflures de chaises. */
function peindreSoubassement(r: () => number, k: number): HTMLCanvasElement | null {
  const W = 640 * k;
  const H = 320 * k;
  const t = toile(W, H);
  if (t === null) return null;
  const [c, x] = t;
  x.fillStyle = '#3E6B5A';
  x.fillRect(0, 0, W, H);
  for (let i = 0; i < 260 * k; i += 1) {
    x.strokeStyle = `rgba(200,210,200,${r() * 0.2})`;
    x.lineWidth = k;
    const px = r() * W;
    const py = r() * H;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + (r() - 0.5) * 30 * k, py + (r() - 0.5) * 6 * k);
    x.stroke();
  }
  const g = grain(r, 256, 0.12);
  if (g !== null) {
    const motif = x.createPattern(g, 'repeat');
    if (motif !== null) {
      x.fillStyle = motif;
      x.fillRect(0, 0, W, H);
    }
  }
  return c;
}

export interface Matieres {
  mur: string;
  soubassement: string;
  carton: string;
  kraft: string;
}

const cache = new Map<Palier, Promise<Matieres>>();

/** Les matières d'un palier, peintes au premier appel puis gardées. */
export function matieres(palier: Palier): Promise<Matieres> {
  const deja = cache.get(palier);
  if (deja !== undefined) return deja;
  const promesse = (async (): Promise<Matieres> => {
    const r = graine(23);
    const grand = palier !== 'bas';
    const k = grand ? 1 : 0.5;
    const mur = peindreMur(r, k);
    const soub = peindreSoubassement(r, k);
    const carton = grain(r, grand ? 320 : 160, 0.14, {
      fibres: grand ? 300 : 80,
      points: grand ? 60 : 15,
      teintePoint: 'rgba(90,60,40,.25)',
    });
    const kraft = grain(r, grand ? 320 : 160, 0.2, { fibres: grand ? 600 : 150 });
    const [a, b, cc, d] = await Promise.all([
      mur === null ? 'none' : adresse(mur, 'image/jpeg', 0.86),
      soub === null ? 'none' : adresse(soub, 'image/jpeg', 0.86),
      carton === null ? 'none' : adresse(carton),
      kraft === null ? 'none' : adresse(kraft),
    ]);
    return { mur: a, soubassement: b, carton: cc, kraft: d };
  })();
  cache.set(palier, promesse);
  return promesse;
}

/** Pose les matières sur la racine : la feuille de style les lit en variables. */
export function poserMatieres(m: Matieres, racine: HTMLElement = document.documentElement): void {
  racine.style.setProperty('--tex-mur', m.mur);
  racine.style.setProperty('--tex-soubassement', m.soubassement);
  racine.style.setProperty('--tex-carton', m.carton);
  racine.style.setProperty('--tex-kraft', m.kraft);
}
