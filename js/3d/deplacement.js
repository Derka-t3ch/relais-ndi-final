/* =========================================================
   RELAIS — déplacement du visiteur
   Collisions en 2D (cercle du visiteur contre segments épais et cercles),
   glissement le long des murs, pas fractionnés : on ne traverse jamais un mur
   et on ne reste jamais coincé dans un angle.
   Le pilote automatique suit un chemin avec une « carotte » et ralentit
   en douceur à l'arrivée, puis s'oriente vers ce qu'il faut regarder.
   ========================================================= */

import { RAYON_VISITEUR, EPAISSEUR_MUR, murs } from '../plan-musee.js';

const R = RAYON_VISITEUR;

/* ---------- Primitives de collision et grille d'accélération ---------- */
export function construirePrimitives(obstacles) {
  const prims = [];
  for (const m of murs()) prims.push({ t: 's', ax: m.ax, az: m.az, bx: m.bx, bz: m.bz, e: EPAISSEUR_MUR / 2 });
  for (const o of obstacles) {
    if (o.type === 'cercle') prims.push({ t: 'c', x: o.x, z: o.z, r: o.r });
    else prims.push({ t: 's', ax: o.ax, az: o.az, bx: o.bx, bz: o.bz, e: o.e });
  }
  for (const p of prims) {
    if (p.t === 'c') { p.x0 = p.x - p.r; p.x1 = p.x + p.r; p.z0 = p.z - p.r; p.z1 = p.z + p.r; }
    else { p.x0 = Math.min(p.ax, p.bx) - p.e; p.x1 = Math.max(p.ax, p.bx) + p.e; p.z0 = Math.min(p.az, p.bz) - p.e; p.z1 = Math.max(p.az, p.bz) + p.e; }
  }
  return new Grille(prims);
}

const CELLULE = 4;
export class Grille {
  constructor(prims) {
    this.prims = prims;
    this.cases = new Map();
    prims.forEach((p, i) => {
      for (let cx = Math.floor(p.x0 / CELLULE); cx <= Math.floor(p.x1 / CELLULE); cx++)
        for (let cz = Math.floor(p.z0 / CELLULE); cz <= Math.floor(p.z1 / CELLULE); cz++) {
          const k = cx * 10007 + cz;
          if (!this.cases.has(k)) this.cases.set(k, []);
          this.cases.get(k).push(i);
        }
    });
    this.marque = new Uint32Array(prims.length);
    this.tour = 0;
  }
  /** Primitives dont la boîte touche le rectangle donné */
  autour(x0, z0, x1, z1) {
    this.tour++;
    const res = [];
    for (let cx = Math.floor(x0 / CELLULE); cx <= Math.floor(x1 / CELLULE); cx++)
      for (let cz = Math.floor(z0 / CELLULE); cz <= Math.floor(z1 / CELLULE); cz++) {
        const l = this.cases.get(cx * 10007 + cz);
        if (!l) continue;
        for (const i of l) {
          if (this.marque[i] === this.tour) continue;
          this.marque[i] = this.tour;
          const p = this.prims[i];
          if (p.x1 < x0 || p.x0 > x1 || p.z1 < z0 || p.z0 > z1) continue;
          res.push(p);
        }
      }
    return res;
  }
}

/* ---------- Géométrie ---------- */
export function pointSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = ax + dx * t, cz = az + dz * t;
  return [cx, cz, Math.hypot(px - cx, pz - cz)];
}

function seCoupent(ax, az, bx, bz, cx, cz, dx, dz) {
  const d1 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx);
  const d2 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx);
  const d3 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  const d4 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

export function segmentSegment(ax, az, bx, bz, cx, cz, dx, dz) {
  if (seCoupent(ax, az, bx, bz, cx, cz, dx, dz)) return 0;
  return Math.min(
    pointSegment(ax, az, cx, cz, dx, dz)[2], pointSegment(bx, bz, cx, cz, dx, dz)[2],
    pointSegment(cx, cz, ax, az, bx, bz)[2], pointSegment(dx, dz, ax, az, bx, bz)[2]);
}

/** Le segment a→b est-il praticable pour un disque de rayon r ? */
export function libre(grille, ax, az, bx, bz, r = R + 0.05) {
  const m = r + 0.5;
  const liste = grille.autour(Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m);
  for (const p of liste) {
    if (p.t === 'c') { if (pointSegment(p.x, p.z, ax, az, bx, bz)[2] < p.r + r) return false; }
    else if (segmentSegment(ax, az, bx, bz, p.ax, p.az, p.bx, p.bz) < p.e + r) return false;
  }
  return true;
}

/** Distance libre autour d'un point */
export function degagement(grille, x, z, rayonRecherche = 3) {
  let min = rayonRecherche;
  for (const p of grille.autour(x - rayonRecherche, z - rayonRecherche, x + rayonRecherche, z + rayonRecherche)) {
    const d = p.t === 'c' ? Math.hypot(x - p.x, z - p.z) - p.r : pointSegment(x, z, p.ax, p.az, p.bx, p.bz)[2] - p.e;
    if (d < min) min = d;
  }
  return min;
}

/** Repousse un point hors des obstacles (glissement) */
export function resoudre(grille, pos, r = R) {
  for (let it = 0; it < 4; it++) {
    let bouge = false;
    for (const p of grille.autour(pos.x - r - 0.4, pos.z - r - 0.4, pos.x + r + 0.4, pos.z + r + 0.4)) {
      let cx, cz, d, min;
      if (p.t === 'c') { cx = p.x; cz = p.z; d = Math.hypot(pos.x - cx, pos.z - cz); min = p.r + r; }
      else { [cx, cz, d] = pointSegment(pos.x, pos.z, p.ax, p.az, p.bx, p.bz); min = p.e + r; }
      if (d < min) {
        if (d < 1e-6) continue;
        const k = (min - d) / d;
        pos.x += (pos.x - cx) * k;
        pos.z += (pos.z - cz) * k;
        bouge = true;
      }
    }
    if (!bouge) break;
  }
  return pos;
}

/* =========================================================
   Le marcheur : position, regard, vitesse, pilote automatique
   ========================================================= */
const normAngle = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export const yawVers = (dx, dz) => Math.atan2(-dx, -dz);

export class Marcheur {
  constructor(grille) {
    this.grille = grille;
    this.pos = { x: 0, z: 40 };
    this.yaw = 0;
    this.pitch = 0;
    this.v = { x: 0, z: 0 };
    this.vitesseMax = 2.7;
    this.auto = null;
    this.pas = 0;
    this.dernierBouge = 0;
    this.visee = { y: 0, p: 0 };   // V5 : regard à la souris, amorti sur quelques images
    this.vTourne = 0;              // V5 : rotation au clavier avec inertie
  }

  placer(x, z, yaw = this.yaw, pitch = 0) {
    this.pos.x = x; this.pos.z = z;
    resoudre(this.grille, this.pos);
    this.yaw = yaw; this.pitch = pitch;
    this.v.x = this.v.z = 0;
    this.visee.y = this.visee.p = 0; this.vTourne = 0;
  }

  /** Regard à la souris ou au doigt : le mouvement est rendu sur ~60 ms, sans à-coup ni retard sensible */
  viser(dyaw, dpitch) {
    this.visee.y += dyaw; this.visee.p += dpitch;
    if (this.auto) this.auto.regardLibre = true;
  }

  regarder(dyaw, dpitch) {
    this.yaw = normAngle(this.yaw + dyaw);
    this.pitch = Math.max(-1.1, Math.min(0.9, this.pitch + dpitch));
    if (this.auto) this.auto.regardLibre = true;
  }

  /** Déplacement avec collisions, fractionné en petits pas */
  deplacer(dx, dz) {
    const L = Math.hypot(dx, dz);
    const n = Math.max(1, Math.ceil(L / 0.1));
    for (let i = 0; i < n; i++) {
      this.pos.x += dx / n; this.pos.z += dz / n;
      resoudre(this.grille, this.pos);
    }
  }

  /** Un pas (molette) : avance ou recule d'environ 1 m, en douceur */
  pasEnAvant(sens) {
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    this.arreter();
    this.impulsion = { x: fx * sens * 1.0, z: fz * sens * 1.0, reste: 1 };
  }

  suivre(points, { yawFinal = null, pitchFinal = 0, surArrivee = null, vitesse = 3.0 } = {}) {
    if (!points || points.length < 2) { surArrivee?.(); return; }
    const cumul = [0];
    for (let i = 1; i < points.length; i++) cumul.push(cumul[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    this.auto = { points, cumul, total: cumul[cumul.length - 1], s: 0, yawFinal, pitchFinal, surArrivee, vitesse, vit: Math.hypot(this.v.x, this.v.z), arrive: false, immobile: 0, regardLibre: false };
    this.impulsion = null;
  }

  arreter() {
    this.auto = null;
  }

  get enMouvement() { return !!this.auto || !!this.impulsion || Math.hypot(this.v.x, this.v.z) > 0.02; }

  pointSur(s) {
    const a = this.auto, P = a.points, C = a.cumul;
    if (s >= a.total) return P[P.length - 1];
    let i = 1;
    while (i < C.length - 1 && C[i] < s) i++;
    const t = (s - C[i - 1]) / Math.max(1e-6, C[i] - C[i - 1]);
    return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t];
  }

  /** Projette la position sur le chemin (abscisse curviligne la plus proche, sans reculer) */
  projeter() {
    const a = this.auto, P = a.points, C = a.cumul;
    let meilleur = a.s, dmin = Infinity;
    for (let i = 1; i < P.length; i++) {
      if (C[i] < a.s - 0.01) continue;
      const [cx, cz, d] = pointSegment(this.pos.x, this.pos.z, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]);
      if (d < dmin) { dmin = d; meilleur = C[i - 1] + Math.hypot(cx - P[i - 1][0], cz - P[i - 1][1]); }
      if (C[i - 1] > a.s + 6) break;
    }
    a.s = Math.max(a.s, meilleur);
  }

  /**
   * Avance d'un pas de temps.
   * entrees : { avant, lateral, tourne } dans [-1, 1]
   */
  maj(dt, entrees, calme = false) {
    const manuel = entrees.avant || entrees.lateral;
    if (manuel && this.auto) this.arreter();
    // rotation au clavier : accélère et freine en douceur (V4 : démarrait et s'arrêtait sec)
    const vCible = -entrees.tourne * 1.9;
    this.vTourne += (vCible - this.vTourne) * (calme ? 1 : 1 - Math.exp(-dt * 9));
    if (Math.abs(this.vTourne) < 0.002) this.vTourne = 0;
    if (this.vTourne) this.regarder(this.vTourne * dt, 0);
    if (this.visee.y || this.visee.p) {
      const k = calme ? 1 : 1 - Math.exp(-dt * 32);
      const ay = this.visee.y * k, ap = this.visee.p * k;
      this.visee.y -= ay; this.visee.p -= ap;
      if (Math.abs(this.visee.y) < 1e-5 && Math.abs(this.visee.p) < 1e-5) { this.visee.y = this.visee.p = 0; }
      this.regarder(ay, ap);
    }
    const ax0 = this.pos.x, az0 = this.pos.z;

    if (this.auto) this.majAuto(dt, calme);
    else if (this.impulsion) {
      const k = Math.min(1, dt * 7);
      const dx = this.impulsion.x * k, dz = this.impulsion.z * k;
      this.impulsion.x -= dx; this.impulsion.z -= dz;
      this.deplacer(dx, dz);
      if (Math.hypot(this.impulsion.x, this.impulsion.z) < 0.01) this.impulsion = null;
    } else {
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      let cx = fx * entrees.avant + rx * entrees.lateral, cz = fz * entrees.avant + rz * entrees.lateral;
      const n = Math.hypot(cx, cz);
      if (n > 1) { cx /= n; cz /= n; }
      const k = 1 - Math.exp(-dt * (n ? 9 : 12));
      this.v.x += (cx * this.vitesseMax - this.v.x) * k;
      this.v.z += (cz * this.vitesseMax - this.v.z) * k;
      if (Math.hypot(this.v.x, this.v.z) > 0.005) this.deplacer(this.v.x * dt, this.v.z * dt);
      else this.v.x = this.v.z = 0;
    }
    const d = Math.hypot(this.pos.x - ax0, this.pos.z - az0);
    if (d > 0.0005 && !calme) this.pas += d * 3.9;
    return d;
  }

  majAuto(dt, calme) {
    const a = this.auto;
    if (!a.arrive) {
      this.projeter();
      const reste = a.total - a.s;
      const carotte = this.pointSur(a.s + Math.min(1.0, reste));
      let dx = carotte[0] - this.pos.x, dz = carotte[1] - this.pos.z;
      const dist = Math.hypot(dx, dz);
      const restePos = Math.hypot(a.points[a.points.length - 1][0] - this.pos.x, a.points[a.points.length - 1][1] - this.pos.z);
      const cible = Math.min(a.vitesse, Math.sqrt(2 * 2.6 * Math.max(0, restePos)) + 0.15);
      a.vit += (cible - a.vit) * (1 - Math.exp(-dt * 5));
      if (dist > 1e-4) { dx /= dist; dz /= dist; }
      const pasMax = Math.min(a.vit * dt, restePos);
      this.v.x = dx * a.vit; this.v.z = dz * a.vit;
      const ax = this.pos.x, az = this.pos.z;
      this.deplacer(dx * pasMax, dz * pasMax);
      const bouge = Math.hypot(this.pos.x - ax, this.pos.z - az);
      a.immobile = bouge < 0.2 * pasMax && pasMax > 0.004 ? a.immobile + dt : 0;
      // orientation : regarder où l'on va, puis vers la cible finale
      if (!a.regardLibre) {
        let yCible = dist > 0.05 ? yawVers(dx, dz) : this.yaw;
        if (a.yawFinal !== null && restePos < 2.2) {
          const t = 1 - restePos / 2.2;
          yCible = yCible + normAngle(a.yawFinal - yCible) * t;
        }
        this.yaw = normAngle(this.yaw + normAngle(yCible - this.yaw) * (1 - Math.exp(-dt * 4.5)));
        const pCible = restePos < 2.2 ? a.pitchFinal * (1 - restePos / 2.2) : 0;
        this.pitch += (pCible - this.pitch) * (1 - Math.exp(-dt * 3));
      }
      if (restePos < 0.04 || a.immobile > 0.7) { a.arrive = true; this.v.x = this.v.z = 0; }
    } else {
      // fin de rotation sur place
      let fini = true;
      if (!a.regardLibre && a.yawFinal !== null) {
        const e = normAngle(a.yawFinal - this.yaw);
        this.yaw = normAngle(this.yaw + e * (1 - Math.exp(-dt * 6)));
        if (Math.abs(e) > 0.02) fini = false;
      }
      if (!a.regardLibre) {
        const e = a.pitchFinal - this.pitch;
        this.pitch += e * (1 - Math.exp(-dt * 6));
        if (Math.abs(e) > 0.01) fini = false;
      }
      if (fini) {
        const f = a.surArrivee;
        this.auto = null;
        f?.();
      }
    }
  }

  /** Hauteur des yeux, avec un très léger balancement de la marche */
  hauteur(base, calme) {
    if (calme) return base;
    const v = Math.min(1, Math.hypot(this.v.x, this.v.z) / this.vitesseMax);
    return base + Math.sin(this.pas) * 0.016 * v;
  }
}
