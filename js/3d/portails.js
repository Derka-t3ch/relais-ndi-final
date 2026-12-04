/* =========================================================
   RELAIS — portails thématiques (V5)
   Chaque porte annonce la salle où elle mène : on lit l'univers de la salle
   avant d'y entrer, depuis la nef, le hall ou la salle voisine.
   Vivant : nervures de serre et imposte de verre vert.
   Cosmos : cadre de nuit, arc d'orbite en laiton semé d'étoiles.
   Planète : chambranle de strates, comme une coupe géologique.
   Savoirs : portique de noyer, rayonnages de livres sur les jambages.
   Dignité : arcade de pierre rose sur pilastres, clé de voûte.
   Ensemble : deux câbles tressés autour de la baie, nœuds de laiton.
   Agora : cadre violet, oculus de laiton lumineux au-dessus de la baie.
   Tout est statique : la fusion par matériau les réduit à quelques appels de dessin.
   ========================================================= */

import * as THREE from 'three';
import { ZONES, PORTES, EPAISSEUR_MUR, centreZone } from '../plan-musee.js';
import { fusion, boite, tube, alea } from './outils3d.js';
import { MAT } from './materiaux.js';

const DEMI = EPAISSEUR_MUR / 2;
const memo = new Map();
const mat = (cle, f) => memo.get(cle) || memo.set(cle, f()).get(cle);
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

/** Arc (demi-ellipse) au-dessus de la baie, de x = -a à +a, flèche f, à la hauteur y0 */
function arc(a, f, y0, z = 0, n = 40) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI; pts.push(V(-Math.cos(t) * a, y0 + Math.sin(t) * f, z)); }
  return pts;
}
/** Contour d'une baie : jambage gauche, arc, jambage droit */
function contour(a, h, f, z) {
  return [V(-a, 0, z), ...arc(a, f, h, z), V(a, 0, z)];
}

const THEMES = {
  vivant(W, H) {
    const g = new THREE.Group(), ribs = [];
    const metal = mat('serre', () => new THREE.MeshStandardMaterial({ color: '#cfdcca', metalness: 0.55, roughness: 0.35 }));
    [0.14, 0.34, 0.56].forEach((o, i) => ribs.push(tube(contour(W / 2 + o, H, 0.55 + o * 0.9, 0.03 + i * 0.03), 0.028, 90, 6)));
    // montants rayonnants de l'imposte
    for (let k = 1; k < 6; k++) { const t = (k / 6) * Math.PI; ribs.push(tube([V(0, H, 0.03), V(-Math.cos(t) * (W / 2 + 0.14), H + Math.sin(t) * 0.67, 0.03)], 0.014, 2, 4)); }
    g.add(new THREE.Mesh(fusion(ribs), metal));
    const verre = mat('serreVerre', () => new THREE.MeshStandardMaterial({ color: '#9fc4a3', metalness: 0, roughness: 0.15, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }));
    const imposte = new THREE.ShapeGeometry(new THREE.Shape(arc(W / 2 + 0.14, 0.67, H).map((p) => new THREE.Vector2(p.x, p.y))), 24);
    g.add(new THREE.Mesh(imposte.translate(0, 0, 0.02), verre));
    // feuilles de laiton patiné qui grimpent le long des jambages
    const a = alea(4), feuilles = [];
    for (const s of [-1, 1]) for (let y = 0.4; y < H + 0.4; y += 0.32) {
      const f = new THREE.CircleGeometry(0.09, 6).scale(0.55, 1, 1).rotateZ(s * (0.6 + a() * 0.5)).translate(s * (W / 2 + 0.34 + (a() - 0.5) * 0.1), y, 0.06 + a() * 0.03);
      feuilles.push(f);
    }
    g.add(new THREE.Mesh(fusion(feuilles), mat('feuille', () => new THREE.MeshStandardMaterial({ color: '#5f7e58', metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }))));
    return g;
  },

  cosmos(W, H) {
    const g = new THREE.Group();
    const nuit = mat('nuitCadre', () => new THREE.MeshStandardMaterial({ color: '#1b2243', metalness: 0.2, roughness: 0.55 }));
    const L = 0.34, e = 0.07;
    g.add(new THREE.Mesh(fusion([
      boite(L, H + L, e, -W / 2 - L / 2, 0, e / 2), boite(L, H + L, e, W / 2 + L / 2, 0, e / 2), boite(W, L, e, 0, H, e / 2),
    ]), nuit));
    const filet = [boite(0.03, H, 0.02, -W / 2 - 0.015, 0, e + 0.01), boite(0.03, H, 0.02, W / 2 + 0.015, 0, e + 0.01), boite(W + 0.06, 0.03, 0.02, 0, H, e + 0.01)];
    g.add(new THREE.Mesh(fusion(filet), MAT.laiton));
    // orbite : un arc de laiton qui déborde la baie, et ses étoiles
    const R = W / 2 + 0.75;
    g.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.022, 8, 96, Math.PI).translate(0, H - 0.35, e + 0.02), MAT.laiton));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14).translate(Math.cos(0.7) * R, H - 0.35 + Math.sin(0.7) * R, e + 0.02), MAT.laiton));
    const a = alea(12), etoiles = [];
    for (let i = 0; i < 34; i++) {
      const s = a() < 0.5 ? -1 : 1, x = s * (W / 2 + 0.04 + a() * (L - 0.08)), y = 0.3 + a() * (H + 0.2);
      etoiles.push(new THREE.SphereGeometry(0.008 + a() * 0.014, 6, 4).translate(x, y, e + 0.004));
    }
    for (let i = 0; i < 12; i++) etoiles.push(new THREE.SphereGeometry(0.01 + a() * 0.012, 6, 4).translate((a() - 0.5) * W, H + 0.06 + a() * 0.2, e + 0.004));
    g.add(new THREE.Mesh(fusion(etoiles), mat('etoilePortail', () => new THREE.MeshBasicMaterial({ color: '#e8ecff', toneMapped: false }))));
    return g;
  },

  planete(W, H) {
    const g = new THREE.Group();
    const teintes = ['#8e6a4c', '#a8865f', '#6f5541', '#c2a27a', '#7d6248'];
    const lots = teintes.map(() => []);
    const a = alea(6);
    let y = 0, k = 0;
    while (y < H + 0.55) {
      const h = 0.12 + a() * 0.22, saillie = 0.05 + a() * 0.13, larg = 0.42 + a() * 0.16;
      const c = k++ % teintes.length;
      if (y < H) for (const s of [-1, 1]) lots[c].push(boite(larg, h - 0.012, saillie, s * (W / 2 + larg / 2), y, saillie / 2));
      else lots[c].push(boite(W + 2 * larg, h - 0.012, saillie, 0, y, saillie / 2));
      y += h;
    }
    lots.forEach((l, i) => { if (l.length) g.add(new THREE.Mesh(fusion(l), mat(`strate${i}`, () => new THREE.MeshStandardMaterial({ color: teintes[i], roughness: 0.85 })))); });
    return g;
  },

  savoirs(W, H) {
    const g = new THREE.Group();
    const L = 0.62, P = 0.28;
    const bois = [];
    for (const s of [-1, 1]) {
      const cx = s * (W / 2 + L / 2);
      bois.push(boite(0.04, H, P, cx - L / 2 + 0.02, 0, P / 2), boite(0.04, H, P, cx + L / 2 - 0.02, 0, P / 2), boite(L, H, 0.02, cx, 0, 0.01));
      for (let y = 0; y <= H; y += 0.5) bois.push(boite(L, 0.03, P, cx, y, P / 2));
    }
    bois.push(boite(W + 2 * L + 0.24, 0.22, P + 0.08, 0, H, (P + 0.08) / 2), boite(W + 2 * L + 0.4, 0.06, P + 0.14, 0, H + 0.22, (P + 0.14) / 2));
    g.add(new THREE.Mesh(fusion(bois), MAT.noyer));
    // livres
    const a = alea(17), livres = [];
    const teintes = ['#6b2a22', '#2f4a3a', '#2a3550', '#8a6a3a', '#5a4632', '#a4884f', '#7a3b2e', '#d8cbb0'];
    const parTeinte = teintes.map(() => []);
    for (const s of [-1, 1]) {
      const cx = s * (W / 2 + L / 2);
      for (let y = 0.03; y < H - 0.3; y += 0.5) {
        let x = -L / 2 + 0.05;
        while (x < L / 2 - 0.07) {
          const ep = 0.025 + a() * 0.03, h = 0.28 + a() * 0.14;
          parTeinte[Math.floor(a() * teintes.length)].push(boite(ep, h, 0.2, cx + x + ep / 2, y, 0.13));
          x += ep + 0.004;
        }
      }
    }
    parTeinte.forEach((l, i) => { if (l.length) g.add(new THREE.Mesh(fusion(l), mat(`livre${i}`, () => new THREE.MeshStandardMaterial({ color: teintes[i], roughness: 0.75 })))); });
    g.add(new THREE.Mesh(boite(0.7, 0.12, 0.02, 0, H + 0.05, P + 0.09), MAT.laiton));
    return g;
  },

  dignite(W, H) {
    const g = new THREE.Group();
    const pierre = mat('pierreRose', () => new THREE.MeshStandardMaterial({ color: '#dcbcb2', roughness: 0.8 }));
    const R = W / 2 + 0.22;
    const pieces = [
      boite(0.32, H, 0.16, -R - 0.02, 0, 0.08), boite(0.32, H, 0.16, R + 0.02, 0, 0.08),
      boite(0.42, 0.12, 0.2, -R - 0.02, H - 0.06, 0.1), boite(0.42, 0.12, 0.2, R + 0.02, H - 0.06, 0.1),
      new THREE.TorusGeometry(R, 0.12, 10, 48, Math.PI).translate(0, H, 0.1),
      boite(0.24, 0.36, 0.24, 0, H + R - 0.08, 0.1),
    ];
    g.add(new THREE.Mesh(fusion(pieces), pierre));
    const tympan = new THREE.CircleGeometry(R - 0.1, 40, 0, Math.PI).translate(0, H, 0.012);
    g.add(new THREE.Mesh(tympan, mat('tympan', () => new THREE.MeshStandardMaterial({ color: '#94504A', roughness: 0.7 }))));
    // une petite lumière par personne, comme dans la salle
    const a = alea(3), lum = [];
    for (let i = 0; i < 9; i++) { const t = 0.2 + (i / 8) * (Math.PI - 0.4); lum.push(new THREE.SphereGeometry(0.022, 8, 6).translate(-Math.cos(t) * (R - 0.36), H + Math.sin(t) * (R - 0.36) * (0.7 + a() * 0.2), 0.04)); }
    g.add(new THREE.Mesh(fusion(lum), MAT.lumiereChaude));
    return g;
  },

  ensemble(W, H) {
    const g = new THREE.Group();
    const chemin = (z, phase) => {
      const base = contour(W / 2 + 0.22, H, 0.45, 0);
      const courbe = new THREE.CatmullRomCurve3(base);
      const pts = [];
      for (let i = 0; i <= 260; i++) {
        const t = i / 260, p = courbe.getPointAt(t), tg = courbe.getTangentAt(t);
        const nrm = V(-tg.y, tg.x, 0).normalize();
        const w = Math.sin(t * 46 + phase) * 0.06;
        pts.push(p.add(nrm.multiplyScalar(w)).setZ(z + Math.cos(t * 46 + phase) * 0.035));
      }
      return pts;
    };
    const corde = mat('corde', () => new THREE.MeshStandardMaterial({ color: '#7a6247', roughness: 0.6, metalness: 0.25 }));
    g.add(new THREE.Mesh(fusion([tube(chemin(0.07, 0), 0.022, 400, 6), tube(chemin(0.07, Math.PI), 0.022, 400, 6)]), corde));
    const noeuds = [V(-W / 2 - 0.22, 0.9), V(-W / 2 - 0.22, H * 0.6), V(0, H + 0.45), V(W / 2 + 0.22, H * 0.6), V(W / 2 + 0.22, 0.9)];
    g.add(new THREE.Mesh(fusion(noeuds.map((p) => new THREE.SphereGeometry(0.075, 18, 12).translate(p.x, p.y, 0.08))), MAT.laiton));
    return g;
  },

  agora(W, H) {
    const g = new THREE.Group();
    const violet = mat('violetCadre', () => new THREE.MeshStandardMaterial({ color: '#3D3552', metalness: 0.3, roughness: 0.5 }));
    const L = 0.3;
    g.add(new THREE.Mesh(fusion([boite(L, H + L, 0.08, -W / 2 - L / 2, 0, 0.04), boite(L, H + L, 0.08, W / 2 + L / 2, 0, 0.04), boite(W, L, 0.08, 0, H, 0.04)]), violet));
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 10, 64).translate(0, H + L + 0.75, 0.06), MAT.laiton));
    g.add(new THREE.Mesh(new THREE.CircleGeometry(0.46, 48).translate(0, H + L + 0.75, 0.04), mat('oculusPortail', () => new THREE.MeshBasicMaterial({ color: '#efeaff', toneMapped: false }))));
    return g;
  },
};

/**
 * Pose les portails : pour chaque porte et chaque côté, le thème de la salle où elle mène.
 * Renvoie l'ensemble des « (porte, lieu) » décorés, pour remonter la signalétique au-dessus.
 */
export function construirePortails(zones) {
  const decorees = new Set();
  for (const p of PORTES) {
    if (p.id === 'entree' || p.id === 'hall-nef') continue;
    for (const ici of p.zones) {
      if (ici === 'parvis' || ici === 'agora') continue;
      const la = p.zones.find((z) => z !== ici);
      const theme = THEMES[la];
      if (!theme) continue;
      const [cx, cz] = centreZone(ici);
      const n = p.mur === 'x' ? [0, cz < p.z ? -1 : 1] : [cx < p.x ? -1 : 1, 0];
      const g = theme(p.larg, p.h);
      g.position.set(p.x + n[0] * (DEMI + 0.012), 0, p.z + n[1] * (DEMI + 0.012));
      g.rotation.y = Math.atan2(n[0], n[1]);
      g.name = `portail-${la}`;
      zones[ici].add(g);
      decorees.add(`${p.id}|${ici}`);
    }
  }
  return decorees;
}
