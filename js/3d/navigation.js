/* =========================================================
   RELAIS — pilote automatique : graphe de navigation et A*
   Nœuds sur une grille par zone (gardés s'ils sont assez dégagés),
   nœuds de part et d'autre de chaque porte, arêtes en ligne de vue.
   Le chemin trouvé est ensuite « tendu » (string pulling) pour une marche
   naturelle, sans zigzag.
   ========================================================= */

import { ZONES, PORTES, VESTIBULE, RAYON_VISITEUR, centreZone } from '../plan-musee.js';
import { libre, degagement, resoudre } from './deplacement.js';

const PAS = 1.15;
const MARGE = RAYON_VISITEUR + 0.12;
const RAYON_LDV = RAYON_VISITEUR + 0.06;

export class Navigation {
  constructor(grille) {
    this.grille = grille;
    this.noeuds = [];
    this.voisins = [];
    this.construire();
  }

  ajouter(x, z, porte = false) {
    this.noeuds.push({ x, z, porte });
    this.voisins.push([]);
    return this.noeuds.length - 1;
  }

  construire() {
    const g = this.grille;
    for (const [id, zo] of Object.entries(ZONES)) {
      if (zo.type === 'rect') {
        const x0 = id === 'parvis' ? -9 : zo.x0, x1 = id === 'parvis' ? 9 : zo.x1;
        for (let x = x0 + PAS / 2; x < x1; x += PAS)
          for (let z = zo.z0 + PAS / 2; z < zo.z1; z += PAS)
            if (degagement(g, x, z) >= MARGE) this.ajouter(x, z);
      } else {
        for (let x = zo.cx - zo.r; x < zo.cx + zo.r; x += PAS)
          for (let z = zo.cz - zo.r; z < zo.cz + zo.r; z += PAS)
            if ((x - zo.cx) ** 2 + (z - zo.cz) ** 2 < (zo.r - 0.6) ** 2 && degagement(g, x, z) >= MARGE) this.ajouter(x, z);
      }
    }
    // portes : centre et deux points de part et d'autre
    for (const p of PORTES) {
      const n = p.mur === 'x' ? [0, 1] : [1, 0];
      const ids = [this.ajouter(p.x, p.z, true)];
      for (const s of [-1, 1]) ids.push(this.ajouter(p.x + n[0] * s * 0.9, p.z + n[1] * s * 0.9, true));
      if (p.id === 'nef-agora') ids.push(this.ajouter(0, (VESTIBULE.z0 + VESTIBULE.z1) / 2, true), this.ajouter(0, VESTIBULE.z0 - 1.2, true));
    }
    // arêtes
    const N = this.noeuds;
    const cases = new Map();
    const cle = (x, z) => `${Math.floor(x / 2.5)},${Math.floor(z / 2.5)}`;
    N.forEach((n, i) => { const k = cle(n.x, n.z); if (!cases.has(k)) cases.set(k, []); cases.get(k).push(i); });
    N.forEach((n, i) => {
      const portee = n.porte ? 2.6 : 1.7;
      const cx = Math.floor(n.x / 2.5), cz = Math.floor(n.z / 2.5);
      for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) {
        for (const j of cases.get(`${a},${b}`) || []) {
          if (j <= i) continue;
          const m = N[j];
          const d = Math.hypot(m.x - n.x, m.z - n.z);
          if (d > Math.max(portee, m.porte ? 2.6 : 1.7)) continue;
          if (!libre(this.grille, n.x, n.z, m.x, m.z, RAYON_LDV)) continue;
          this.voisins[i].push([j, d]);
          this.voisins[j].push([i, d]);
        }
      }
    });
  }

  /** Nœuds visibles depuis un point, du plus proche au plus loin */
  accroches(x, z, max = 8) {
    const res = [];
    for (const rayon of [4, 8, 14]) {
      const cands = [];
      this.noeuds.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (d <= rayon) cands.push([i, d]); });
      cands.sort((a, b) => a[1] - b[1]);
      for (const [i, d] of cands) {
        if (res.length >= max) break;
        if (libre(this.grille, x, z, this.noeuds[i].x, this.noeuds[i].z, RAYON_VISITEUR)) res.push([i, d]);
      }
      if (res.length) return res;
    }
    return res;
  }

  /** Place un point dans un endroit praticable (hors des obstacles) */
  praticable(x, z) {
    const p = { x, z };
    resoudre(this.grille, p, RAYON_VISITEUR + 0.04);
    return p;
  }

  /**
   * Chemin de a vers b : { points: [[x,z]...], longueur } ou null
   */
  chemin(ax, az, bx, bz) {
    const fin = this.praticable(bx, bz);
    bx = fin.x; bz = fin.z;
    if (libre(this.grille, ax, az, bx, bz, RAYON_LDV)) {
      return { points: [[ax, az], [bx, bz]], longueur: Math.hypot(bx - ax, bz - az) };
    }
    const dep = this.accroches(ax, az), arr = this.accroches(bx, bz);
    if (!dep.length || !arr.length) return null;
    const N = this.noeuds, n = N.length;
    const cible = new Map(arr.map(([i, d]) => [i, d]));
    const g = new Float64Array(n).fill(Infinity), prec = new Int32Array(n).fill(-1), ferme = new Uint8Array(n);
    const tas = [];
    const pousser = (i, f) => { tas.push([f, i]); let k = tas.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (tas[p][0] <= tas[k][0]) break; [tas[p], tas[k]] = [tas[k], tas[p]]; k = p; } };
    const extraire = () => { const r = tas[0], d = tas.pop(); if (tas.length) { tas[0] = d; let k = 0; for (;;) { const l = 2 * k + 1, ri = l + 1; let m = k; if (l < tas.length && tas[l][0] < tas[m][0]) m = l; if (ri < tas.length && tas[ri][0] < tas[m][0]) m = ri; if (m === k) break; [tas[m], tas[k]] = [tas[k], tas[m]]; k = m; } } return r; };
    const h = (i) => Math.hypot(N[i].x - bx, N[i].z - bz);
    for (const [i, d] of dep) { g[i] = d; pousser(i, d + h(i)); }
    let meilleur = -1, coutMeilleur = Infinity;
    while (tas.length) {
      const [f, i] = extraire();
      if (ferme[i]) continue;
      if (f >= coutMeilleur) break;
      ferme[i] = 1;
      if (cible.has(i)) {
        const c = g[i] + cible.get(i);
        if (c < coutMeilleur) { coutMeilleur = c; meilleur = i; }
      }
      for (const [j, d] of this.voisins[i]) {
        if (ferme[j]) continue;
        const ng = g[i] + d;
        if (ng < g[j]) { g[j] = ng; prec[j] = i; pousser(j, ng + h(j)); }
      }
    }
    if (meilleur < 0) return null;
    const brut = [[bx, bz]];
    for (let i = meilleur; i >= 0; i = prec[i]) brut.push([N[i].x, N[i].z]);
    brut.push([ax, az]);
    brut.reverse();
    const points = this.tendre(brut);
    let longueur = 0;
    for (let i = 1; i < points.length; i++) longueur += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    return { points, longueur };
  }

  /** Supprime les détours : garde le point le plus lointain encore visible */
  tendre(pts) {
    const res = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !libre(this.grille, pts[i][0], pts[i][1], pts[j][0], pts[j][1], RAYON_LDV)) j--;
      res.push(pts[j]);
      i = j;
    }
    return res;
  }
}

export { centreZone };
