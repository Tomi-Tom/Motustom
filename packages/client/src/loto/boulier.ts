/**
 * Le boulier : une cage de fil en vraie 3D, dessinée au canvas 2D.
 *
 * Une sphère de méridiens qui tournent autour d'un axe horizontal, cinq
 * cercles fixes, une vingtaine de boules numérotées de lettres qui montent
 * avec la cage et retombent. La projection est une simple rotation de deux
 * angles : pas de bibliothèque 3D, pas de WebGL, et le dessin d'une image
 * coûte moins d'une milliseconde.
 *
 * Deux économies par rapport à la maquette, qui traçait chaque segment de fil
 * à part et redessinait le texte de chaque boule à chaque image :
 *
 * - les fils de derrière et ceux de devant forment **deux chemins**, tracés
 *   d'un seul `stroke` chacun ;
 * - chaque boule est un **lutin** peint une fois (dégradé, pastille crème,
 *   lettre au pochoir), que l'on pose ensuite d'un `drawImage`.
 *
 * Le rythme suit le palier : en Économie, la cage ne se redessine que pendant
 * un tirage ; en Équilibré, trente fois par seconde ; en Splendide, à chaque
 * image. En mouvement réduit, elle est immobile, tirage compris.
 */

export const PASTELS = ['#e9a2a0', '#9fc3e6', '#f3d27a', '#a9d6a2', '#d8b4e2', '#f2b38a'] as const;
const LETTRES = 'ABCDEFGHIJLMNOPRSTUVE';
export const POLICE_BOULE = '"Big Shoulders Stencil Display"';

function assombrir(hex: string, k = 0.55): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
}

/** Le lutin d'une boule : peint une fois, posé ensuite d'un seul geste. */
function lutin(couleur: string, lettre: string, taille = 96): HTMLCanvasElement | null {
  const c = document.createElement('canvas');
  c.width = taille;
  c.height = taille;
  const x = c.getContext('2d');
  if (x === null) return null;
  const r = taille / 2 - 1;
  const g = x.createRadialGradient(r * 0.65, r * 0.6, r * 0.05, r, r, r);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.3, couleur);
  g.addColorStop(1, assombrir(couleur));
  x.fillStyle = g;
  x.beginPath();
  x.arc(r + 1, r + 1, r, 0, 7);
  x.fill();
  x.fillStyle = 'rgba(251,248,239,.95)';
  x.beginPath();
  x.arc(r + 1 + r * 0.05, r + 1 + r * 0.05, r * 0.52, 0, 7);
  x.fill();
  x.fillStyle = '#1d1f22';
  x.font = `800 ${String(Math.round(r * 0.8))}px ${POLICE_BOULE}, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(lettre, r + 1 + r * 0.05, r + 1 + r * 0.1);
  return c;
}

interface Boule {
  x: number;
  r: number;
  ph: number;
  f: number;
  image: HTMLCanvasElement | null;
}

export interface Boulier {
  /** Dessine une image ; `dt` en secondes depuis la précédente. */
  image: (t: number, dt: number) => void;
  /** Vitesse visée de la cage, en radians par seconde. */
  lancer: (vitesse: number) => void;
  readonly vitesse: number;
}

export function creerBoulier(canvas: HTMLCanvasElement, n: number, graine = 11): Boulier | null {
  const ctx = canvas.getContext('2d');
  if (ctx === null) return null;
  const W = canvas.width;
  const H = canvas.height;
  const R = Math.min(W, H) * 0.37;
  const cx = W / 2;
  const cy = H * 0.44;

  let s = graine;
  const alea = (): number => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const boules: Boule[] = [];
  for (let i = 0; i < n; i += 1) {
    boules.push({
      x: (alea() * 2 - 1) * 0.55,
      r: 0.55 + alea() * 0.3,
      ph: alea() * 6.28,
      f: 0.7 + alea() * 0.8,
      image: lutin(PASTELS[i % PASTELS.length] ?? '#e9a2a0', LETTRES[i % LETTRES.length] ?? 'A'),
    });
  }

  let angle = 0;
  let vitesse = 0.25;
  let visee = 0.25;
  const B = 0.5;
  const G = 0.22;
  const cB = Math.cos(B);
  const sB = Math.sin(B);
  const cG = Math.cos(G);
  const sG = Math.sin(G);
  const proj = (x: number, y: number, z: number): [number, number, number] => {
    const x1 = x * cB + z * sB;
    const z1 = -x * sB + z * cB;
    const y2 = y * cG - z1 * sG;
    const z2 = y * sG + z1 * cG;
    return [cx + x1, cy + y2, z2];
  };

  const M = 10;
  const P = 5;
  const S = 24;
  function fils(): { derriere: Path2D; devant: Path2D } {
    const arriere = new Path2D();
    const avant = new Path2D();
    const segment = (a: [number, number, number], b: [number, number, number]): void => {
      const chemin = (a[2] + b[2]) / 2 > 0 ? avant : arriere;
      chemin.moveTo(a[0], a[1]);
      chemin.lineTo(b[0], b[1]);
    };
    for (let m = 0; m < M; m += 1) {
      const ph = angle + (m * Math.PI * 2) / M;
      const cp = Math.cos(ph);
      const sp = Math.sin(ph);
      let a = proj(R, 0, 0);
      for (let k = 1; k <= S; k += 1) {
        const t = (k / S) * Math.PI;
        const b = proj(R * Math.cos(t), R * Math.sin(t) * cp, R * Math.sin(t) * sp);
        segment(a, b);
        a = b;
      }
    }
    for (let p = 1; p < P; p += 1) {
      const xx = R * Math.cos((p / P) * Math.PI);
      const rr = R * Math.sin((p / P) * Math.PI);
      let a = proj(xx, rr * Math.cos(angle), rr * Math.sin(angle));
      for (let k = 1; k <= S; k += 1) {
        const u = (k / S) * 6.283 + angle;
        const b = proj(xx, rr * Math.cos(u), rr * Math.sin(u));
        segment(a, b);
        a = b;
      }
    }
    return { derriere: arriere, devant: avant };
  }

  // Le pied ne bouge jamais : il est peint une fois, à part.
  const pied = new Path2D();
  for (const sx of [-1, 1]) {
    const p0 = proj(sx * R * 1.05, 0, 0);
    pied.moveTo(p0[0], p0[1]);
    pied.lineTo(p0[0] - 60, H - 30);
    pied.moveTo(p0[0], p0[1]);
    pied.lineTo(p0[0] + 50, H - 26);
  }
  const moyeuG = proj(-R * 1.08, 0, 0);
  const moyeuD = proj(R * 1.08, 0, 0);

  function image(t: number, dt: number): void {
    if (ctx === null) return;
    vitesse += (visee - vitesse) * Math.min(1, dt * 2.5);
    angle += vitesse * dt;
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = '#4b4f53';
    ctx.lineWidth = 9;
    ctx.stroke(pied);
    ctx.strokeStyle = '#9ea3a8';
    ctx.lineWidth = 3;
    ctx.stroke(pied);

    const chemins = fils();
    ctx.strokeStyle = 'rgba(60,70,66,.35)';
    ctx.lineWidth = 2;
    ctx.stroke(chemins.derriere);

    // Les boules montent avec la cage puis retombent ; plus elle tourne vite,
    // plus elles volent.
    const amplitude = Math.min(1.25, 0.25 + vitesse * 0.9);
    const poses = boules
      .map((b) => {
        const balance = Math.sin(t * 0.0016 * b.f * (1 + vitesse) + b.ph);
        const al =
          Math.PI / 2 + balance * amplitude + (vitesse > 1.2 ? Math.sin(t * 0.004 + b.ph) * 1.4 : 0);
        const rr = R * b.r;
        return { p: proj(b.x * R, rr * Math.sin(al), rr * Math.cos(al)), b };
      })
      .sort((u, v) => u.p[2] - v.p[2]);
    for (const { p, b } of poses) {
      if (b.image === null) continue;
      const br = R * 0.13 * (1 + (p[2] / R) * 0.12);
      ctx.drawImage(b.image, p[0] - br, p[1] - br, br * 2, br * 2);
    }

    ctx.strokeStyle = 'rgba(40,42,45,.9)';
    ctx.lineWidth = 4;
    ctx.stroke(chemins.devant);
    ctx.strokeStyle = 'rgba(220,226,230,.85)';
    ctx.lineWidth = 1.6;
    ctx.stroke(chemins.devant);

    // L'axe, les moyeux, la manivelle qui tourne avec la cage.
    ctx.strokeStyle = '#2f3134';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(moyeuG[0], moyeuG[1]);
    ctx.lineTo(moyeuD[0], moyeuD[1]);
    ctx.stroke();
    for (const h of [moyeuG, moyeuD]) {
      const g = ctx.createRadialGradient(h[0] - 4, h[1] - 4, 1, h[0], h[1], 16);
      g.addColorStop(0, '#e2e5e8');
      g.addColorStop(1, '#55595d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(h[0], h[1], 15, 0, 7);
      ctx.fill();
    }
    const ex = moyeuD[0] + Math.cos(angle) * 46;
    const ey = moyeuD[1] + Math.sin(angle) * 46;
    ctx.strokeStyle = '#3a3d40';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(moyeuD[0], moyeuD[1]);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.fillStyle = '#b8261c';
    ctx.beginPath();
    ctx.ellipse(ex + 8, ey, 13, 11, 0, 0, 7);
    ctx.fill();
  }

  return {
    image,
    lancer(v: number) {
      visee = v;
    },
    get vitesse() {
      return vitesse;
    },
  };
}

/** Vitesse de repos de la cage, et vitesse d'un tirage. */
export const REPOS = 0.25;
export const EMBALLE = 3.3;

/**
 * Le moteur d'images du boulier : une seule boucle pour la page.
 *
 * Elle ne dessine que si le boulier est visible (il n'existe pas au
 * téléphone), et s'arrête d'elle-même quand l'onglet est caché, puisque
 * `requestAnimationFrame` ne bat plus.
 */
export function animerBoulier(
  boulier: Boulier,
  canvas: HTMLCanvasElement,
  lire: () => { palier: 'bas' | 'moyen' | 'haut'; reduit: boolean },
): () => void {
  let id = 0;
  let precedent = 0;
  let cumul = 0;
  let fige = false;
  const pas = (t: number): void => {
    id = requestAnimationFrame(pas);
    const dt = precedent === 0 ? 0 : Math.min(0.05, (t - precedent) / 1000);
    precedent = t;
    if (canvas.offsetParent === null) return;
    const { palier, reduit } = lire();
    const occupe = boulier.vitesse > 0.6;
    if ((reduit || palier === 'bas') && !occupe) {
      if (!fige) {
        boulier.image(t, 0);
        fige = true;
      }
      return;
    }
    fige = false;
    cumul += dt;
    if (palier === 'moyen' && cumul < 1 / 30) return;
    boulier.image(t, cumul);
    cumul = 0;
  };
  id = requestAnimationFrame(pas);
  return () => cancelAnimationFrame(id);
}
