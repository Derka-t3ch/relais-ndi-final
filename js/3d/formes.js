/* =========================================================
   RELAIS — sculptures
   Chaque réussite a sa forme, modélisée dans le code (aucun fichier 3D).
   Chaque forme est fusionnée en une seule géométrie : un seul appel de
   dessin par sculpture. Elle est ensuite ramenée à la taille d'un socle.
   ========================================================= */

import * as THREE from 'three';
import { fusion, tube, surface, alea } from './outils3d.js';

const V = THREE.Vector3;
const PI = Math.PI, TAU = Math.PI * 2;

/* ---------- Briques ---------- */
function barre(a, b, r, seg = 8) {
  const A = new V(...a), B = new V(...b);
  const d = B.clone().sub(A);
  const L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg, 1);
  g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize()));
  g.translate(A.x, A.y, A.z);
  return g;
}
function sphere(r, x = 0, y = 0, z = 0, w = 20, h = 14) {
  const g = new THREE.SphereGeometry(r, w, h);
  g.translate(x, y, z);
  return g;
}
function tore(R, r, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, arc = TAU, seg = 48) {
  const g = new THREE.TorusGeometry(R, r, 10, seg, arc);
  g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}
function cyl(r1, r2, h, x = 0, y = 0, z = 0, seg = 24) {
  const g = new THREE.CylinderGeometry(r1, r2, h, seg);
  g.translate(x, y + h / 2, z);
  return g;
}
function bloc(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}
function tour(profil, seg = 40) {
  return new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}
const pied = (h = 0.25, r = 0.012) => barre([0, 0, 0], [0, h, 0], r);
const embase = (r = 0.16, h = 0.03) => cyl(r, r * 1.08, h);

/* ---------- Les formes ---------- */
const FORMES = {
  helice() {
    const g = [], R = 0.22, H = 1.1, tours = 2.2, coupe = [0.47, 0.53];
    const brin = (phase, t0, t1, decal) => {
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const t = t0 + ((t1 - t0) * i) / 40, a = t * tours * TAU + phase;
        pts.push(new V(Math.cos(a) * R + decal, t * H, Math.sin(a) * R));
      }
      return tube(pts, 0.032, 80, 8);
    };
    for (const ph of [0, PI]) {
      g.push(brin(ph, 0, coupe[0], 0));
      g.push(brin(ph, coupe[1], 1, 0.05));
    }
    for (let i = 1; i < 22; i++) {
      const t = i / 22;
      if (t > coupe[0] - 0.02 && t < coupe[1] + 0.02) continue;
      const a = t * tours * TAU, d = t > coupe[1] ? 0.05 : 0;
      g.push(barre([Math.cos(a) * R + d, t * H, Math.sin(a) * R], [Math.cos(a + PI) * R + d, t * H, Math.sin(a + PI) * R], 0.013, 6));
    }
    g.push(embase(0.2));
    return g;
  },

  arn() {
    const g = [];
    const coque = new THREE.SphereGeometry(0.36, 40, 24, 0.4, TAU - 1.6, 0, PI);
    coque.translate(0, 0.62, 0);
    g.push(coque);
    const c2 = new THREE.SphereGeometry(0.33, 40, 24, 0.4, TAU - 1.6, 0, PI);
    c2.translate(0, 0.62, 0);
    g.push(c2);
    const pts = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * 5 * TAU; pts.push(new V(Math.cos(a) * 0.14 * (1 - t * 0.4), 0.42 + t * 0.4, Math.sin(a) * 0.14)); }
    g.push(tube(pts, 0.022, 160, 8));
    for (let i = 0; i < 60; i += 3) { const p = pts[i]; g.push(sphere(0.025, p.x * 1.35, p.y, p.z * 1.35, 8, 6)); }
    g.push(pied(0.28, 0.02), embase(0.18));
    return g;
  },

  proteine() {
    const a = alea(42), pts = [], centre = new V(0, 0.62, 0);
    let p = centre.clone();
    for (let i = 0; i < 26; i++) {
      p = p.clone().add(new V(a() - 0.5, a() - 0.5, a() - 0.5).multiplyScalar(0.26));
      p = centre.clone().add(p.clone().sub(centre).clampLength(0, 0.32));
      pts.push(p.clone());
    }
    const g = [tube(pts, 0.03, 260, 8)];
    // deux hélices alpha
    for (const [i, s] of [[6, 1], [17, -1]]) {
      const o = pts[i], hp = [];
      for (let k = 0; k <= 40; k++) { const t = k / 40, an = t * 4 * TAU; hp.push(new V(o.x + Math.cos(an) * 0.06, o.y + s * (t - 0.5) * 0.25, o.z + Math.sin(an) * 0.06)); }
      g.push(tube(hp, 0.02, 120, 6));
    }
    g.push(pied(0.3, 0.015), embase(0.16));
    return g;
  },

  ruban() {
    const pts = [[-0.24, 0.02], [-0.12, 0.3], [0.06, 0.62], [0.14, 0.86], [0.06, 1.0], [-0.06, 1.0], [-0.14, 0.86], [-0.06, 0.62], [0.12, 0.3], [0.24, 0.02]]
      .map(([x, y], i) => new V(x, y, (i < 5 ? 1 : -1) * 0.04 * Math.sin((i / 9) * PI)));
    const t = tube(pts, 0.07, 160, 12);
    t.scale(1, 1, 0.32);
    return [t, bloc(0.6, 0.03, 0.2, 0, 0.015, 0)];
  },

  immunite() {
    const g = [], c = new THREE.IcosahedronGeometry(0.22, 3);
    c.translate(0, 0.6, 0); g.push(c);
    const a = alea(7);
    for (let i = 0; i < 30; i++) {
      const d = new V(a() - 0.5, a() - 0.5, a() - 0.5).normalize();
      const p0 = d.clone().multiplyScalar(0.21).add(new V(0, 0.6, 0)), p1 = d.clone().multiplyScalar(0.3).add(new V(0, 0.6, 0));
      g.push(barre(p0.toArray(), p1.toArray(), 0.012, 5), sphere(0.022, p1.x, p1.y, p1.z, 8, 6));
    }
    // anticorps en Y
    for (let i = 0; i < 5; i++) {
      const an = (i / 5) * TAU, r = 0.38, y = 0.4 + (i % 2) * 0.35;
      const base = new V(Math.cos(an) * r, y, Math.sin(an) * r), dir = new V(Math.cos(an), 0, Math.sin(an));
      const coude = base.clone().addScaledVector(dir, -0.08);
      g.push(barre(base.toArray(), coude.toArray(), 0.014, 6));
      const perp = new V(-dir.z, 0, dir.x);
      g.push(barre(coude.toArray(), coude.clone().addScaledVector(dir, -0.06).addScaledVector(perp, 0.05).add(new V(0, 0.03, 0)).toArray(), 0.012, 6));
      g.push(barre(coude.toArray(), coude.clone().addScaledVector(dir, -0.06).addScaledVector(perp, -0.05).add(new V(0, -0.03, 0)).toArray(), 0.012, 6));
      g.push(barre(base.toArray(), [base.x * 0.5, 0.6, base.z * 0.5], 0.004, 4));
    }
    g.push(pied(0.4, 0.02), embase(0.17));
    return g;
  },

  rein() {
    const s = new THREE.SphereGeometry(0.3, 48, 32);
    const p = s.attributes.position, v = new V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const creux = Math.exp(-(v.y * v.y) / 0.02) * Math.max(0, -v.x / 0.3);
      v.x = v.x * 0.62 + creux * 0.13;
      v.z *= 0.42;
      v.y *= 1.05;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    s.computeVertexNormals();
    s.translate(0.04, 0.62, 0);
    const vaisseau = tube([[-0.1, 0.62, 0], [-0.22, 0.55, 0.04], [-0.26, 0.38, 0.02], [-0.18, 0.2, 0]], 0.028, 40, 8);
    const veine = tube([[-0.1, 0.66, 0], [-0.24, 0.75, -0.02], [-0.32, 0.9, 0]], 0.022, 30, 8);
    return [s, vaisseau, veine, pied(0.32, 0.02), embase(0.16)];
  },

  ondes() {
    const g = [];
    const nappe = surface((u, v, t) => {
      const an = u * TAU, r = 0.05 + v * 0.42;
      const creux = -0.16 / (1 + 9 * r) + 0.02 * Math.cos(r * 38 - an * 2) * (1 - v);
      t.set(Math.cos(an) * r, creux, Math.sin(an) * r);
    }, 72, 24);
    nappe.translate(0, 0.55, 0);
    g.push(nappe);
    g.push(sphere(0.06, -0.08, 0.6, 0), sphere(0.05, 0.09, 0.6, 0.02));
    g.push(barre([0, 0, 0], [0, 0.42, 0], 0.025), embase(0.2));
    return g;
  },

  miroir() {
    const g = [], r = 0.085, w = Math.sqrt(3) * r;
    for (let q = -2; q <= 2; q++) for (let k = -2; k <= 2; k++) {
      const d = Math.max(Math.abs(q), Math.abs(k), Math.abs(-q - k));
      if (d === 0 || d > 2) continue;
      const x = w * (q + k / 2), y = r * 1.5 * k;
      const h = new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.03, 6);
      h.rotateX(PI / 2); h.rotateZ(PI / 6);
      h.translate(x, y, -(x * x + y * y) * 0.5);
      g.push(h);
    }
    const miroirs = fusion(g);
    miroirs.rotateX(-0.25);
    miroirs.translate(0, 0.72, 0);
    const res = [miroirs];
    // miroir secondaire et trépied
    const sec = new V(0, 0.82, 0.42);
    for (const a of [PI / 2, PI / 2 + (2 * PI) / 3, PI / 2 + (4 * PI) / 3]) {
      res.push(barre([Math.cos(a) * 0.36, 0.72 + Math.sin(a) * 0.36 * 0.97, 0.06 - Math.sin(a) * 0.09], sec.toArray(), 0.008, 5));
    }
    res.push(cyl(0.05, 0.05, 0.015, sec.x, sec.y - 0.0075, sec.z));
    res.push(bloc(0.5, 0.06, 0.3, 0, 0.32, -0.05), barre([0, 0, -0.05], [0, 0.3, -0.05], 0.03), embase(0.2));
    return res;
  },

  huit() {
    const g = [sphere(0.15, -0.22, 0.6, 0, 32, 20), sphere(0.055, 0.34, 0.66, 0, 20, 14)];
    const pts = [];
    for (let i = 0; i < 64; i++) {
      const t = (i / 64) * TAU;
      pts.push(new V(0.06 + Math.sin(t) * 0.38, 0.62 + Math.sin(2 * t) * 0.11 * 0.4, Math.sin(2 * t) * 0.11));
    }
    const traj = tube(pts, 0.009, 200, 6, true);
    g.push(traj, barre([-0.22, 0, 0], [-0.22, 0.46, 0], 0.02), barre([0.34, 0.25, 0], [0.34, 0.61, 0], 0.008), bloc(0.7, 0.03, 0.12, 0.06, 0.25, 0), embase(0.18));
    g[g.length - 1].translate(-0.22, 0, 0);
    return g;
  },

  coupole() {
    const base = cyl(0.34, 0.36, 0.34, 0, 0, 0, 48);
    const dome = new THREE.SphereGeometry(0.34, 48, 18, PI / 2 + 0.12, TAU - 0.24, 0, PI / 2);
    dome.translate(0, 0.34, 0);
    const rebord = tore(0.345, 0.012, 0, 0.34, 0, PI / 2);
    const miroir = cyl(0.12, 0.12, 0.02, 0, 0.42, 0.05, 32);
    const g = [base, dome, rebord, miroir];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.push(bloc(0.03, 0.34, 0.02, Math.cos(a) * 0.355, 0.17, Math.sin(a) * 0.355, 0, -a)); }
    return g;
  },

  octocoptere() {
    const g = [];
    const corps = new THREE.CapsuleGeometry(0.11, 0.32, 6, 16);
    corps.rotateZ(PI / 2); corps.scale(1, 0.9, 1.25); corps.translate(0, 0.42, 0);
    g.push(corps);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const bout = [sx * 0.36, 0.5, sz * 0.3];
      g.push(barre([sx * 0.12, 0.44, sz * 0.08], bout, 0.016, 6));
      for (const dy of [0.04, -0.04]) g.push(cyl(0.13, 0.13, 0.008, bout[0], bout[1] + dy, bout[2], 28));
      g.push(cyl(0.02, 0.02, 0.1, bout[0], bout[1] - 0.05, bout[2], 8));
    }
    for (const sz of [-0.12, 0.12]) {
      g.push(bloc(0.5, 0.02, 0.02, 0, 0.18, sz));
      g.push(barre([-0.12, 0.19, sz], [-0.08, 0.36, sz * 0.6], 0.01, 5), barre([0.12, 0.19, sz], [0.08, 0.36, sz * 0.6], 0.01, 5));
    }
    g.push(sphere(0.05, 0.22, 0.47, 0, 12, 8), barre([0, 0, 0], [0, 0.18, 0], 0.02), embase(0.18));
    return g;
  },

  triangle() {
    const g = [], R = 0.36, pts = [];
    for (let i = 0; i < 3; i++) { const a = -PI / 2 + (i * TAU) / 3; pts.push(new V(Math.cos(a) * R, Math.sin(a) * R, 0)); }
    const groupe = [];
    pts.forEach((p, i) => {
      const s = cyl(0.06, 0.06, 0.05, p.x, p.y - 0.025, p.z, 16); s.rotateX(0); groupe.push(s);
      const q = pts[(i + 1) % 3];
      for (const d of [-0.012, 0.012]) groupe.push(barre([p.x, p.y + d, p.z + d], [q.x, q.y + d, q.z + d], 0.004, 4));
    });
    const tri = fusion(groupe);
    tri.rotateX(-PI / 3);
    tri.translate(0, 0.68, 0);
    g.push(tri, barre([0, 0, 0], [0, 0.5, 0], 0.016), sphere(0.03, 0, 0.5, 0, 10, 8), embase(0.17));
    return g;
  },

  globe() {
    const g = [sphere(0.3, 0, 0.62, 0, 48, 32)];
    for (let i = 0; i < 3; i++) g.push(tore(0.305, 0.008, 0, 0.62, 0, 0, (i * PI) / 3, 0));
    g.push(tore(0.305, 0.01, 0, 0.62, 0, PI / 2));
    for (const y of [-0.16, 0.16]) { const r = Math.sqrt(0.305 ** 2 - y * y); g.push(tore(r, 0.007, 0, 0.62 + y, 0, PI / 2)); }
    g.push(tore(0.36, 0.014, 0, 0.62, 0, 0, PI / 2, 0.41, PI * 1.25, 40));
    g.push(barre([0, 0, 0], [0, 0.3, 0], 0.025), embase(0.17));
    return g;
  },

  panneau() {
    const cellules = [];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) cellules.push(bloc(0.14, 0.012, 0.15, -0.31 + i * 0.155, 0, -0.16 + j * 0.16));
    const pan = fusion([...cellules, bloc(0.8, 0.02, 0.5, 0, -0.012, 0)]);
    pan.rotateX(0.55);
    pan.translate(0, 0.62, 0);
    return [pan, barre([0, 0, 0], [0, 0.6, 0], 0.03), barre([0, 0.4, 0], [0, 0.6, -0.12], 0.015), sphere(0.07, 0.32, 0.98, -0.15, 20, 14), embase(0.2)];
  },

  vague() {
    const prof = new THREE.CatmullRomCurve3([[0.0, 0.0], [0.22, 0.02], [0.45, 0.12], [0.6, 0.4], [0.58, 0.68], [0.45, 0.82], [0.3, 0.76], [0.28, 0.62], [0.36, 0.56]].map(([z, y]) => new V(0, y, z)));
    const s = surface((u, v, t) => {
      const p = prof.getPoint(v);
      const x = (u - 0.5) * 0.85;
      const k = 1 - 0.25 * Math.cos(u * PI * 2);
      t.set(x, p.y * k, p.z * k - 0.3 + Math.sin(u * 5) * 0.02);
    }, 40, 60);
    s.translate(0, 0.06, 0);
    return [s, bloc(0.9, 0.06, 0.62, 0, 0.03, 0)];
  },

  archipel() {
    const g = [cyl(0.44, 0.46, 0.05, 0, 0, 0, 48)];
    const a = alea(30);
    for (let i = 0; i < 10; i++) {
      const an = a() * TAU, r = Math.sqrt(a()) * 0.32, h = i < 3 ? 0.22 + a() * 0.18 : 0.05 + a() * 0.08;
      const s = new THREE.SphereGeometry(0.06 + a() * 0.06, 18, 10, 0, TAU, 0, PI / 2);
      s.scale(1, h / 0.09, 1 + a() * 0.4);
      s.translate(Math.cos(an) * r, 0.05, Math.sin(an) * r);
      g.push(s);
    }
    return g;
  },

  tokamak() {
    const g = [tore(0.3, 0.11, 0, 0.55, 0, PI / 2, 0, 0, TAU, 64)];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU, c = tore(0.15, 0.014, 0, 0, 0, 0, 0, 0, TAU, 24);
      c.scale(1, 1.25, 1);
      c.rotateY(-a + PI / 2);
      c.translate(Math.cos(a) * 0.3, 0.55, Math.sin(a) * 0.3);
      g.push(c);
    }
    g.push(cyl(0.07, 0.07, 0.5, 0, 0.3, 0, 24), cyl(0.36, 0.38, 0.06, 0, 0.24, 0, 48), barre([0, 0, 0], [0, 0.24, 0], 0.05), embase(0.22));
    return g;
  },

  ozone() {
    const terre = sphere(0.26, 0, 0.62, 0, 40, 28);
    const coque = new THREE.SphereGeometry(0.34, 48, 32, 0, TAU, 0.3, PI - 0.3);
    coque.rotateX(-1.15);
    coque.translate(0, 0.62, 0);
    const g = [terre, coque];
    for (let i = 0; i < 3; i++) g.push(tore(0.27, 0.006, 0, 0.62, 0, PI / 2 + i * 0.6, i * 0.9, 0));
    g.push(barre([0, 0, 0], [0, 0.36, 0], 0.025), embase(0.17));
    return g;
  },

  livre() {
    const g = [];
    for (const s of [-1, 1]) {
      const page = surface((u, v, t) => {
        const x = s * u * 0.32, courbe = Math.sin(u * PI) * 0.05 + u * 0.02;
        t.set(x, courbe, (v - 0.5) * 0.42);
      }, 20, 4);
      g.push(page);
      const bloc2 = surface((u, v, t) => {
        const x = s * u * 0.31, courbe = Math.sin(u * PI) * 0.05 + u * 0.02 - 0.04;
        t.set(x, courbe, (v - 0.5) * 0.4);
      }, 20, 4);
      g.push(bloc2);
    }
    const lignes = [[1, 2, 3, 5], [1, 5], [1, 2, 3], [1], [2, 4], [2, 3, 4]];
    lignes.forEach((pts, i) => {
      for (const p of pts) {
        const col = p <= 3 ? 0 : 1, lig = (p - 1) % 3;
        const x = 0.06 + i * 0.042 + col * 0.016, z = -0.08 + lig * 0.018;
        const u = x / 0.32;
        g.push(sphere(0.006, x, Math.sin(u * PI) * 0.05 + u * 0.02 + 0.002, z, 8, 6));
      }
    });
    const livre = fusion(g);
    livre.rotateX(0.45);
    livre.translate(0, 0.62, 0);
    return [livre, bloc(0.12, 0.5, 0.12, 0, 0.25, 0.02, 0.45 * 0.2), embase(0.17)];
  },

  crayon() {
    const corps = new THREE.CylinderGeometry(0.05, 0.05, 0.78, 6);
    const pointe = new THREE.ConeGeometry(0.05, 0.13, 6); pointe.rotateX(PI); pointe.translate(0, -0.455, 0);
    const mine = new THREE.ConeGeometry(0.015, 0.04, 12); mine.rotateX(PI); mine.translate(0, -0.5, 0);
    const virole = new THREE.CylinderGeometry(0.052, 0.052, 0.06, 16); virole.translate(0, 0.42, 0);
    const gomme = new THREE.CylinderGeometry(0.048, 0.048, 0.06, 16); gomme.translate(0, 0.48, 0);
    const c = fusion([corps, pointe, mine, virole, gomme]);
    c.rotateZ(-0.38);
    c.translate(0.05, 0.6, 0);
    const livres = [bloc(0.5, 0.07, 0.34, 0, 0.035, 0), bloc(0.46, 0.06, 0.3, 0.02, 0.1, 0, 0, 0.1)];
    return [c, ...livres];
  },

  cathedrale() {
    const g = [];
    for (const s of [-1, 1]) {
      g.push(bloc(0.2, 0.72, 0.22, s * 0.21, 0.36, 0));
      for (const y of [0.55, 0.66]) g.push(bloc(0.05, 0.08, 0.02, s * 0.21, y, 0.115));
    }
    g.push(bloc(0.22, 0.52, 0.2, 0, 0.26, 0));
    g.push(tore(0.075, 0.012, 0, 0.38, 0.105, 0, 0, 0, TAU, 32));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI; g.push(bloc(0.15, 0.008, 0.01, 0, 0.38, 0.106, 0, 0, a)); }
    for (const x of [-0.21, 0, 0.21]) g.push(tore(0.045, 0.01, x, 0.1, 0.112, 0, 0, 0, PI, 16));
    g.push(bloc(0.62, 0.02, 0.24, 0, 0.12 + 0.02, 0));
    // toit et flèche derrière
    const toit = new THREE.CylinderGeometry(0.001, 0.14, 0.6, 3, 1); toit.rotateX(PI / 2); toit.rotateZ(PI); toit.scale(1, 0.8, 1); toit.translate(0, 0.52, -0.4);
    g.push(bloc(0.24, 0.48, 0.6, 0, 0.24, -0.4), toit);
    const fleche = new THREE.ConeGeometry(0.04, 0.5, 8); fleche.translate(0, 0.85, -0.45);
    g.push(fleche, bloc(0.66, 0.03, 1.0, 0, 0.0, -0.3));
    return g;
  },

  cadenas() {
    const corps = new THREE.BoxGeometry(0.36, 0.3, 0.14, 1, 1, 1);
    corps.translate(0, 0.4, 0);
    const anse = tore(0.11, 0.028, 0, 0, 0, 0, 0, 0, PI, 24);
    anse.translate(0, 0.07, 0);
    const jambes = [barre([0.11, 0, 0], [0.11, 0.07, 0], 0.028), barre([-0.11, -0.12, 0], [-0.11, 0.07, 0], 0.028)];
    const a = fusion([anse, ...jambes]);
    a.translate(0.11, 0, 0);
    a.rotateY(-0.9);
    a.translate(-0.11, 0.62, 0);
    const serrure = cyl(0.03, 0.03, 0.02, 0, 0, 0, 16);
    serrure.rotateX(PI / 2); serrure.translate(0, 0.38, 0.075);
    return [corps, a, serrure, bloc(0.4, 0.25, 0.18, 0, 0.125, 0)];
  },

  bulles() {
    const g = [];
    const B = [[-0.14, 0.62, 0.18, 0.05], [0.18, 0.78, 0.13, -0.06], [0.16, 0.42, 0.15, 0.04], [-0.2, 0.32, 0.1, -0.04]];
    B.forEach(([x, y, r, z]) => {
      const b = new THREE.SphereGeometry(r, 32, 16); b.scale(1, 0.72, 0.32); b.translate(x, y, z);
      const q = new THREE.ConeGeometry(r * 0.22, r * 0.5, 10); q.rotateZ(-0.6); q.translate(x - r * 0.45, y - r * 0.68, z);
      g.push(b, q, barre([x, 0, z], [x, y - r * 0.6, z], 0.008, 5));
    });
    g.push(bloc(0.56, 0.04, 0.22, 0, 0.02, 0));
    return g;
  },

  arbre() {
    const g = [];
    const a = alea(11);
    const branche = (p, dir, l, r, n) => {
      const q = p.clone().addScaledVector(dir, l);
      g.push(barre(p.toArray(), q.toArray(), r, 7));
      if (n === 0) { g.push(new THREE.IcosahedronGeometry(0.035 + a() * 0.02, 0).translate(q.x, q.y, q.z)); return; }
      const k = n === 4 ? 3 : 2 + Math.round(a());
      for (let i = 0; i < k; i++) {
        const an = (i / k) * TAU + a() * 0.8;
        const d = dir.clone().add(new V(Math.cos(an) * 0.75, 0.1, Math.sin(an) * 0.75)).normalize();
        branche(q, d, l * (0.68 + a() * 0.12), r * 0.66, n - 1);
      }
    };
    branche(new V(0, 0, 0), new V(0, 1, 0), 0.34, 0.045, 4);
    // racines
    for (let i = 0; i < 5; i++) { const an = (i / 5) * TAU; g.push(barre([0, 0.06, 0], [Math.cos(an) * 0.16, 0, Math.sin(an) * 0.16], 0.02, 6)); }
    g.push(embase(0.2, 0.02));
    return g;
  },

  roue() {
    const g = [tore(0.36, 0.032, 0, 0, 0, 0, 0, 0, TAU, 64), tore(0.41, 0.01, 0, 0, 0.05, 0, 0, 0, TAU, 64)];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU, b = a + 0.38 * (i % 2 ? 1 : -1);
      g.push(barre([Math.cos(a) * 0.05, Math.sin(a) * 0.05, (i % 2 ? 0.02 : -0.02)], [Math.cos(b) * 0.34, Math.sin(b) * 0.34, 0], 0.004, 4));
    }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.push(barre([Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.01], [Math.cos(a) * 0.41, Math.sin(a) * 0.41, 0.05], 0.006, 4)); }
    const moyeu = cyl(0.05, 0.05, 0.08, 0, -0.04, 0, 20); moyeu.rotateX(PI / 2);
    g.push(moyeu);
    const r = fusion(g);
    r.translate(0, 0.49, 0);
    return [r, bloc(0.12, 0.13, 0.1, 0, 0.0, 0), embase(0.15)];
  },

  goutte() {
    const prof = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, y = t * 0.7;
      const r = t < 0.42 ? Math.sin(Math.acos(1 - t / 0.42)) * 0.2 : 0.2 * Math.pow(Math.max(0, Math.cos(Math.min(1, (t - 0.42) / 0.58) * PI / 2)), 1.4);
      prof.push([Math.max(0.0005, r), y]);
    }
    const g = tour(prof, 48); g.translate(0, 0.16, 0);
    return [g, tore(0.26, 0.008, 0, 0.04, 0, PI / 2), tore(0.36, 0.006, 0, 0.03, 0, PI / 2), cyl(0.06, 0.12, 0.16, 0, 0, 0, 32), cyl(0.42, 0.44, 0.02, 0, 0, 0, 48)];
  },

  pousse() {
    const tige = tube([[0, 0.12, 0], [0.02, 0.35, 0], [-0.03, 0.6, 0.02], [0.01, 0.82, 0]], 0.018, 40, 8);
    const feuille = (s, y, rot) => {
      const f = new THREE.SphereGeometry(0.14, 24, 12); f.scale(1, 0.12, 0.42); f.translate(s * 0.13, 0, 0); f.rotateZ(s * rot); f.translate(0, y, 0);
      return f;
    };
    const motte = new THREE.SphereGeometry(0.24, 32, 12, 0, TAU, 0, PI / 2); motte.scale(1, 0.5, 1);
    return [tige, feuille(1, 0.84, 0.35), feuille(-1, 0.8, 0.45), feuille(1, 0.5, 0.25), sphere(0.03, 0.01, 0.92, 0, 12, 8), motte];
  },

  braille() {
    const g = [bloc(0.62, 0.04, 0.4, 0, 0, 0)];
    const lignes = [[1, 2, 3, 5], [1, 5], [1, 2, 3], [1], [2, 4], [2, 3, 4]];
    lignes.forEach((pts, i) => {
      for (let p = 1; p <= 6; p++) {
        const col = p <= 3 ? 0 : 1, lig = (p - 1) % 3;
        const x = -0.25 + i * 0.1 + col * 0.035, z = -0.05 + lig * 0.035;
        if (pts.includes(p)) { const d = new THREE.SphereGeometry(0.014, 12, 6, 0, TAU, 0, PI / 2); d.translate(x, 0.02, z); g.push(d); }
      }
    });
    const plaque = fusion(g);
    plaque.rotateX(0.75);
    plaque.translate(0, 0.62, 0);
    return [plaque, bloc(0.5, 0.5, 0.1, 0, 0.25, -0.05), bloc(0.6, 0.04, 0.3, 0, 0, -0.02)];
  },

  empreinte() {
    const g = [];
    for (let i = 1; i <= 11; i++) {
      const arc = i > 8 ? PI * 1.2 : TAU;
      const t = tore(i * 0.03, 0.007, 0, 0, 0, 0, 0, i > 8 ? -0.1 : 0, arc, 64);
      t.scale(1, 1.32, 1);
      t.translate(Math.sin(i * 0.7) * 0.008, i * 0.003, 0);
      g.push(t);
    }
    const e = fusion(g);
    e.translate(0, 0.55, 0);
    return [e, cyl(0.38, 0.38, 0.015, 0, 0.55, -0.02, 48).rotateX(0), barre([0, 0, -0.02], [0, 0.1, -0.02], 0.02), embase(0.14)].map((x, i) => {
      if (i === 1) { const d = new THREE.CylinderGeometry(0.4, 0.4, 0.012, 48); d.rotateX(PI / 2); d.translate(0, 0.55, -0.02); return d; }
      return x;
    });
  },

  cellule() {
    const prof = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30, r = 0.2 * t;
      const ep = 0.05 + 0.06 * Math.pow(t, 2) * (1 - Math.pow(t, 6)) + 0.002;
      prof.push([Math.max(0.0005, r), ep]);
    }
    for (let i = 30; i >= 0; i--) { const [r, y] = prof[i]; prof.push([Math.max(0.0005, r), -y]); }
    const disque = tour(prof.reverse(), 40);
    disque.rotateX(PI / 2.3);
    disque.translate(-0.15, 0.6, 0);
    const faucille = tore(0.16, 0.05, 0.2, 0.55, 0, 0, 0, 0.8, PI * 1.1, 32);
    faucille.scale(1, 1, 0.5);
    return [disque, faucille, barre([-0.15, 0, 0], [-0.15, 0.48, 0], 0.012), barre([0.12, 0, 0], [0.12, 0.42, 0], 0.012), bloc(0.6, 0.04, 0.2, 0, 0.02, 0)];
  },

  capsule() {
    const g = [];
    const c = new THREE.CapsuleGeometry(0.1, 0.46, 6, 20); c.translate(0, 0.42, 0);
    g.push(c);
    for (let i = 0; i < 5; i++) g.push(tore(0.12, 0.008, 0, 0.2 + i * 0.11, 0, PI / 2));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.push(barre([Math.cos(a) * 0.12, 0.18, Math.sin(a) * 0.12], [Math.cos(a) * 0.12, 0.66, Math.sin(a) * 0.12], 0.006, 4)); }
    g.push(barre([0, 0.76, 0], [0, 1.05, 0], 0.006, 4));
    for (const s of [-1, 1]) g.push(barre([s * 0.3, 0, 0], [0, 1.08, 0], 0.015, 6));
    g.push(barre([0, 0, 0.3], [0, 1.08, 0], 0.015, 6), cyl(0.04, 0.04, 0.05, 0, 1.06, 0, 12), cyl(0.18, 0.2, 0.05, 0, 0, 0, 32));
    return g;
  },

  grotte() {
    const g = [bloc(0.7, 0.04, 0.6, 0, 0.02, 0)];
    for (let i = 0; i < 5; i++) {
      const R = 0.3 - i * 0.04, z = 0.22 - i * 0.11;
      const a = tore(R, 0.03 + i * 0.004, 0, 0.04, z, 0, 0, 0, PI, 24);
      a.scale(1, 1.2, 1);
      g.push(a);
    }
    g.push(tube([[-0.25, 0.08, 0.3], [-0.1, 0.12, 0.15], [0.05, 0.08, 0], [0.02, 0.1, -0.2], [0.1, 0.06, -0.3]], 0.008, 40, 6));
    g.push(sphere(0.03, 0.08, 0.07, -0.25, 12, 8));
    return g;
  },

  reseau() {
    const pts = [], N = 30;
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      pts.push(new V(Math.cos(a) * r * 0.32, 0.6 + y * 0.32, Math.sin(a) * r * 0.32));
    }
    const g = [];
    pts.forEach((p, i) => {
      g.push(sphere(i % 7 === 0 ? 0.04 : 0.022, p.x, p.y, p.z, 10, 8));
      pts.map((q, j) => [j, p.distanceTo(q)]).filter(([j]) => j > i).sort((a, b) => a[1] - b[1]).slice(0, 3)
        .forEach(([j]) => g.push(barre(p.toArray(), pts[j].toArray(), 0.006, 4)));
    });
    g.push(sphere(0.06, 0, 0.6, 0, 16, 12));
    g.push(barre([0, 0, 0], [0, 0.28, 0], 0.02), embase(0.16));
    return g;
  },

  signal() {
    const g = [barre([0, 0, 0], [0, 0.9, 0], 0.018), sphere(0.04, 0, 0.92, 0, 14, 10)];
    for (let i = 1; i <= 3; i++) {
      for (const s of [0, PI]) {
        const a = tore(i * 0.11, 0.012, 0, 0.82, 0, 0, s + PI / 2, 0, PI * 0.5, 24);
        a.rotateZ(-PI / 4);
        a.translate(0, 0, 0);
        g.push(a);
      }
    }
    for (const s of [-1, 1]) g.push(barre([0, 0.25, 0], [s * 0.18, 0, 0.0], 0.012), barre([0, 0.25, 0], [0, 0, s * 0.18], 0.012));
    g.push(embase(0.2, 0.02));
    return g;
  },

  station() {
    const g = [bloc(0.9, 0.035, 0.035, 0, 0.66, 0)];
    for (const x of [-0.4, -0.28, 0.28, 0.4]) for (const s of [-1, 1]) {
      g.push(bloc(0.07, 0.005, 0.34, x, 0.66, s * 0.2), barre([x, 0.66, 0], [x, 0.66, s * 0.04], 0.005, 4));
    }
    const m1 = cyl(0.04, 0.04, 0.34, 0, 0, 0, 16); m1.rotateX(PI / 2); m1.translate(0, 0.62, 0.02);
    const m2 = cyl(0.035, 0.035, 0.2, 0, 0, 0, 16); m2.rotateZ(PI / 2); m2.translate(0.1, 0.6, 0.12);
    g.push(m1, m2, bloc(0.12, 0.004, 0.08, -0.08, 0.6, -0.05));
    g.push(barre([0, 0, 0], [0, 0.62, 0], 0.016), embase(0.17));
    return g;
  },

  anneaux() {
    const g = [], n = 8, R = 0.3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const t = tore(0.085, 0.017, 0, 0, 0, 0, 0, 0, TAU, 32);
      if (i % 2) t.rotateX(PI / 2);
      t.rotateZ(-a);
      t.translate(Math.sin(a) * R, 0.55 + Math.cos(a) * R, 0);
      g.push(t);
    }
    g.push(barre([0, 0, 0], [0, 0.17, 0], 0.03), embase(0.18));
    return g;
  },

  riviere() {
    const pts = [];
    for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(new V(Math.sin(t * PI * 2.6) * 0.18 * (0.6 + t * 0.5), 0.5, -0.4 + t * 0.8)); }
    const r = tube(pts, 0.05, 120, 10);
    r.scale(1, 0.25, 1); r.translate(0, 0.5 * 0.75, 0);
    const lit = bloc(0.6, 0.06, 0.86, 0, 0.32, 0);
    return [r, lit, bloc(0.4, 0.3, 0.5, 0, 0.15, 0)];
  },

  sablier() {
    const prof = [];
    for (let i = 0; i <= 30; i++) { const t = i / 30, y = t * 0.62; const r = 0.03 + 0.17 * Math.pow(Math.abs(t - 0.5) * 2, 0.9); prof.push([r, y]); }
    const verre = tour(prof, 40); verre.translate(0, 0.07, 0);
    const sable = tour([[0.0005, 0], [0.14, 0.0], [0.1, 0.1], [0.0005, 0.16]], 32); sable.translate(0, 0.08, 0);
    const g = [verre, sable, cyl(0.24, 0.24, 0.04, 0, 0.03, 0, 6), cyl(0.24, 0.24, 0.04, 0, 0.69, 0, 6)];
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + PI / 6; g.push(barre([Math.cos(a) * 0.21, 0.05, Math.sin(a) * 0.21], [Math.cos(a) * 0.21, 0.71, Math.sin(a) * 0.21], 0.012)); }
    g.push(cyl(0.2, 0.22, 0.03, 0, 0, 0, 6));
    return g;
  },

  balance() {
    const g = [barre([0, 0, 0], [0, 0.86, 0], 0.02), bloc(0.82, 0.02, 0.03, 0, 0.84, 0), sphere(0.03, 0, 0.9, 0, 12, 8)];
    for (const s of [-1, 1]) {
      const x = s * 0.38;
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; g.push(barre([x, 0.84, 0], [x + Math.cos(a) * 0.1, 0.48, Math.sin(a) * 0.1], 0.003, 4)); }
      const plat = tour([[0.0005, 0], [0.12, 0.0], [0.13, 0.03]], 32); plat.translate(x, 0.47, 0);
      g.push(plat);
    }
    g.push(cyl(0.16, 0.18, 0.04, 0, 0, 0, 32));
    return g;
  },

  tete() {
    const s = new THREE.Shape();
    s.moveTo(0.0, 0.0);
    s.bezierCurveTo(0.02, 0.1, 0.0, 0.16, -0.04, 0.2);
    s.bezierCurveTo(-0.08, 0.24, -0.12, 0.3, -0.12, 0.38);
    s.bezierCurveTo(-0.12, 0.42, -0.16, 0.45, -0.17, 0.48);
    s.bezierCurveTo(-0.18, 0.5, -0.15, 0.52, -0.13, 0.53);
    s.bezierCurveTo(-0.14, 0.6, -0.12, 0.66, -0.13, 0.7);
    s.bezierCurveTo(-0.1, 0.85, 0.05, 0.92, 0.18, 0.86);
    s.bezierCurveTo(0.3, 0.8, 0.33, 0.62, 0.27, 0.48);
    s.bezierCurveTo(0.24, 0.4, 0.2, 0.34, 0.2, 0.2);
    s.bezierCurveTo(0.2, 0.1, 0.22, 0.04, 0.24, 0.0);
    s.lineTo(0.0, 0.0);
    const trou = new THREE.Path();
    trou.absarc(0.08, 0.64, 0.085, 0, TAU, true);
    s.holes.push(trou);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 3, curveSegments: 32 });
    g.translate(-0.05, 0.08, -0.05);
    g.rotateY(PI / 2);
    return [g, sphere(0.03, 0, 0.72, 0, 14, 10), bloc(0.36, 0.08, 0.26, 0, 0.04, 0)];
  },

  lune() {
    const s = new THREE.SphereGeometry(0.3, 64, 48);
    const p = s.attributes.position, v = new V(), a = alea(5);
    const crateres = Array.from({ length: 16 }, () => ({ c: new V(a() - 0.5, a() - 0.5, a() - 0.5).normalize(), r: 0.08 + a() * 0.2, h: 0.01 + a() * 0.02 }));
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = v.clone().normalize();
      let d = 0;
      for (const c of crateres) {
        const ang = n.angleTo(c.c) / c.r;
        if (ang < 1.3) d += ang < 1 ? -c.h * (1 - ang * ang) : c.h * 0.6 * (1 - (ang - 1) / 0.3);
      }
      v.setLength(0.3 + d);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    s.computeVertexNormals();
    s.translate(0, 0.66, 0);
    return [s, tore(0.44, 0.006, 0, 0.66, 0, PI / 2 - 0.35, 0, 0.2, TAU, 96), barre([0, 0, 0], [0, 0.36, 0], 0.022), embase(0.17)];
  },
};

export const FORMES_CONNUES = Object.keys(FORMES);

/**
 * Géométrie fusionnée et normalisée : base en y = 0, centrée, hauteur ≤ h, emprise ≤ l.
 */
export function creerForme(forme, { h = 0.95, l = 0.86 } = {}) {
  const f = FORMES[forme] || FORMES.reseau;
  const g = fusion(f());
  g.computeBoundingBox();
  const b = g.boundingBox;
  const dx = b.max.x - b.min.x, dy = b.max.y - b.min.y, dz = b.max.z - b.min.z;
  const s = Math.min(h / dy, l / Math.max(dx, dz));
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  g.scale(s, s, s);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
