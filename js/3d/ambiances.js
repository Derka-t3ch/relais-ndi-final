/* =========================================================
   RELAIS — ambiances
   Chaque lieu a sa lumière (interpolée au passage des portes) et son décor :
   Vivant : serre à nervures et hélice suspendue.
   Cosmos : nuit étoilée et planétaire.
   Planète : murs de strates, ailettes de bois, courbes de niveau suspendues.
   Savoirs : bibliothèques sur toute la hauteur.
   Dignité : arcades et constellation de petites lumières (une par personne).
   Ensemble : réseau de câbles et de nœuds.
   Agora : oculus, faisceau, bandeau de la question.
   Hall : message du Voyageur, plan, emblème au sol.
   Nef : piliers, frise des années, arche du seuil 2026 | 2027, bannières.
   ========================================================= */

import * as THREE from 'three';
import { ZONES, PORTES, VESTIBULE, PILIERS_NEF, BANQUE, EPAISSEUR_MUR, repere, zAnnee, centreZone, dessinerPlan } from '../plan-musee.js';
import { fusion, boite, cylindre, tube, alea, angleVers, uvMonde } from './outils3d.js';
import { MAT, enduit, lueur, faisceau, ombre } from './materiaux.js';
import { animerNature } from './nature.js';
import { texture, texteTexture, textureTitreSalle, textureSigne, anisotropie } from './textures.js';
import { APPARENCE, BORNES, BASSINS, FACADE } from './architecture.js';
import { POLICES } from '../visuels.js';
import { RECUL_PROJ } from './oeuvres3d.js';
import { construirePortails } from './portails.js';

/* V5 : mobilier du hall (méridienne face au message, totem d'orientation près de l'entrée) */
const BANC_HALL = { cx: ZONES.hall.x0 - 0.6, cz: (ZONES.hall.z0 + ZONES.hall.z1) / 2, r: 3.6, a0: -0.55, a1: 0.55 };
const TOTEM_HALL = { x: -3.7, z: ZONES.hall.z1 - 2.5, angle: 0.4 };

/* V5 : lumières du hall, prises par le jeu de projecteurs quand on y est : l'installation
   centrale (quatre projecteurs croisés, dont les deux qui portent ombre), la banque, le message,
   le plan et le totem */
const VH = (x, y, z) => new THREE.Vector3(x, y, z);
const ZCH = (ZONES.hall.z0 + ZONES.hall.z1) / 2;
export const LUMIERES_HALL = [
  { id: 'instal1', pos: VH(-4.5, 8.4, ZCH + 3.2), vise: VH(0, 4.8, ZCH), angle: 0.42, force: 1.3 },
  { id: 'instal2', pos: VH(4.5, 8.4, ZCH - 3.2), vise: VH(0, 4.8, ZCH), angle: 0.42, force: 1.3 },
  { id: 'banque', pos: VH(5.9, 8.5, ZCH + 3.6), vise: VH(5.9, 0.9, ZCH + 0.8), angle: 0.32, force: 1.0 },
  { id: 'message', pos: VH(-6.2, 8.5, ZCH), vise: VH(-10.8, 4.4, ZCH), angle: 0.55, force: 1.1 },
  { id: 'plan', pos: VH(7.4, 8.5, ZCH - 2.0), vise: VH(10.8, 4.1, ZCH - 2.0), angle: 0.5, force: 1.0 },
  { id: 'totem', pos: VH(-2.0, 8.5, ZCH + 4.6), vise: VH(-3.7, 1.3, ZCH + 2.5), angle: 0.3, force: 0.9 },
  { id: 'instal3', pos: VH(-4.5, 8.4, ZCH - 3.2), vise: VH(0, 4.2, ZCH), angle: 0.42, force: 0.9 },
  { id: 'instal4', pos: VH(4.5, 8.4, ZCH + 3.2), vise: VH(0, 4.2, ZCH), angle: 0.42, force: 0.9 },
].map((l) => ({ ...l, salle: 'hall', cle: false, couleur: '#ffe2bc', lumiere: { pos: l.pos, vise: l.vise, x: l.pos.x, z: l.pos.z } }));

/* Totem d'accueil du parvis */
const TOTEM = { x: 12.75, z: ZONES.parvis.z0 + 8.6, angle: -1.25 };

/* Poussière dans la lumière : quelques centaines de grains qui dérivent lentement
   dans un volume (cylindre vertical). Un seul appel de dessin, mise à jour légère. */
function poussiere({ n = 140, cx, cz, rayon, y0, y1, couleur = '#fff4dc', taille = 2.2, graine = 5 }) {
  const a = alea(graine);
  const pos = new Float32Array(n * 3), base = [];
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(a()) * rayon, t = a() * Math.PI * 2;
    base.push({ x: cx + Math.cos(t) * r, z: cz + Math.sin(t) * r, y: y0 + a() * (y1 - y0), p: a() * 6.28, v: 0.04 + a() * 0.08 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: couleur, size: taille, sizeAttenuation: false, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const maj = (t) => {
    for (let i = 0; i < n; i++) {
      const b = base[i];
      let y = b.y + t * b.v;
      y = y0 + ((y - y0) % (y1 - y0) + (y1 - y0)) % (y1 - y0);
      pos[i * 3] = b.x + Math.sin(t * 0.23 + b.p) * 0.25;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = b.z + Math.cos(t * 0.19 + b.p * 1.3) * 0.25;
    }
    geo.attributes.position.needsUpdate = true;
  };
  maj(0);
  return { objet: pts, maj };
}

const DEMI = EPAISSEUR_MUR / 2;
/** Une cimaise de la salle est-elle à moins de d mètres (le long du mur) ? */
function prochePanneau(dispo, salle, x, z, d) {
  if (!dispo) return false;
  return Object.values(dispo.oeuvres).some((p) => p.salle === salle && Math.hypot(p.panneau.x - x, p.panneau.z - z) < d);
}

/* ---------- Lumière de chaque lieu ----------
   V4 : dans les salles, la lumière générale est retenue de moitié ; ce sont les projecteurs
   (un jeu de huit, réattribué aux œuvres proches) et les gorges lumineuses qui font la lumière. */
export const AMBIANCES = {
  parvis:   { ciel: '#a6b6dc', sol: '#3d3833', hemi: 1.05, soleil: '#c9d5ff', soleilI: 0.5, env: 0.42, fond: '#2f3750', brume: [40, 160], expo: 1.08 },
  hall:     { ciel: '#fff3e2', sol: '#a8957a', hemi: 0.9, soleil: '#ffe9cc', soleilI: 0.7, env: 0.7, fond: '#d9d0c0', brume: [60, 220], expo: 0.95 },
  nef:      { ciel: '#f2f2f0', sol: '#9a9182', hemi: 1.05, soleil: '#f1f3ff', soleilI: 0.8, env: 0.75, fond: '#d3cec4', brume: [35, 120], expo: 0.95 },
  vivant:   { ciel: '#f3fbef', sol: '#93a892', hemi: 0.6, soleil: '#f6fff0', soleilI: 0.3, env: 0.55, fond: '#dfe8db', brume: [25, 90], expo: 1.05 },
  cosmos:   { ciel: '#5b66a8', sol: '#121320', hemi: 0.42, soleil: '#c4ccff', soleilI: 0.3, env: 0.35, fond: '#0e1020', brume: [10, 45], expo: 1.15 },
  planete:  { ciel: '#fff1e0', sol: '#8f6d52', hemi: 0.58, soleil: '#ffe6c8', soleilI: 0.3, env: 0.52, fond: '#e7d5c2', brume: [25, 90], expo: 1.05 },
  savoirs:  { ciel: '#fff0d9', sol: '#7d5c3e', hemi: 0.55, soleil: '#ffe1b8', soleilI: 0.28, env: 0.5, fond: '#e2d2bd', brume: [22, 80], expo: 1.05 },
  dignite:  { ciel: '#fff4f0', sol: '#b39b94', hemi: 0.6, soleil: '#fff0ea', soleilI: 0.3, env: 0.55, fond: '#ecdcd6', brume: [22, 80], expo: 1.05 },
  ensemble: { ciel: '#fff6e2', sol: '#a8916a', hemi: 0.6, soleil: '#ffeccc', soleilI: 0.3, env: 0.55, fond: '#ebdcbf', brume: [22, 80], expo: 1.05 },
  agora:    { ciel: '#dcd8f0', sol: '#3e3752', hemi: 0.95, soleil: '#f4f0ff', soleilI: 1.35, env: 0.6, fond: '#2c2838', brume: [14, 60], expo: 1.06 },
};

/* V5 : appliques de la nef. Quand on est dans la nef, le jeu de projecteurs du musée (musee.js)
   prend ces postes : chaque applique pose une flaque de lumière chaude au pied de son pilier. */
export const LUMIERES_NEF = PILIERS_NEF.flatMap((z) => [-1, 1].map((s) => {
  const pos = new THREE.Vector3(s * 4.0, 3.25, z), vise = new THREE.Vector3(s * 2.2, 0, z);
  return { id: `applique${s}${z}`, salle: 'nef', cle: false, angle: 0.62, force: 0.55, couleur: '#ffd9a8', pos, vise, lumiere: { pos, vise, x: pos.x, z: pos.z } };
}));

/* ---------- Petits outils de pose ---------- */
function pancarte(tex, w, h, x, y, z, nx, nz, transparent = true) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1 }));
  m.position.set(x, y, z);
  m.rotation.y = angleVers(nx, nz);
  return m;
}
function decalSol(tex, w, h, x, z, haut, opacite = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: opacite, roughness: 0.6, metalness: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.set(x, 0.006, z);
  m.rotation.y = Math.atan2(-haut[0], -haut[1]);
  return m;
}
const nomCourt = (D, id) => {
  if (id === 'nef') return 'NEF DU TEMPS';
  if (id === 'hall') return 'HALL';
  if (id === 'parvis') return 'SORTIE';
  const s = D.salleParId.get(id);
  return `${s.numero} · ${s.nom.toUpperCase()}`;
};
const sousTitre = (D, id) => {
  if (id === 'nef') return '2006 → 2046';
  if (id === 'hall') return 'ACCUEIL · PLAN';
  if (id === 'parvis') return 'PARVIS';
  const s = D.salleParId.get(id);
  return D.musee.poles.find((p) => p.id === s.pole).nom.toUpperCase();
};

/* ---------- Signalétique des portes (des deux côtés) ---------- */
function signesPortes(D, zones, decorees = new Set()) {
  for (const p of PORTES) {
    if (p.id === 'hall-nef') continue; // traité par le grand bandeau du hall
    for (const ici of p.zones) {
      const la = p.zones.find((z) => z !== ici);
      if (ici === 'parvis' || (ici === 'agora' && la === 'nef')) continue;
      if (ici === 'hall' && (p.id === 'hall-vivant' || p.id === 'ensemble-hall')) continue; // grands panneaux de pôle
      const [cx, cz] = centreZone(ici);
      const n = p.mur === 'x' ? [0, cz < p.z ? -1 : 1] : [cx < p.x ? -1 : 1, 0];
      const sombre = APPARENCE[ici]?.sombre;
      const tex = textureSigne(`→ ${nomCourt(D, la)}`, sousTitre(D, la), sombre ? { fond: '#efe9dc', encre: '#1c1a17', accent: '#7a5c2e' } : {});
      const w = 2.6, h = 0.4;
      const decoree = decorees.has(`${p.id}|${ici}`);
      if (decoree && (ici === 'nef' || ici === 'hall')) {
        // nef et hall : la hauteur ne manque pas, le panneau passe au-dessus du portail
        const y = p.h + (la === 'agora' ? 2.95 : 1.55);
        zones[ici].add(pancarte(tex, w, h, p.x + n[0] * (DEMI + 0.02), y, p.z + n[1] * (DEMI + 0.02), n[0], n[1], false));
        continue;
      }
      if (decoree) {
        /* V5 : la porte porte un portail thématique ; le panneau se pose à côté, à hauteur de
           regard, du côté où le mur offre le plus de place (au-dessus, il chevauchait l'arc
           du portail et le titre peint de la salle) */
        const zo = ZONES[ici], t = p.mur === 'x' ? [1, 0] : [0, 1];
        const pos0 = p.mur === 'x' ? p.x : p.z;
        const bornes = p.mur === 'x' ? [zo.x0, zo.x1] : [zo.z0, zo.z1];
        const obstacles = [bornes[0], bornes[1], ...PORTES.filter((q) => q !== p && q.mur === p.mur && Math.abs((p.mur === 'x' ? q.z : q.x) - (p.mur === 'x' ? p.z : p.x)) < 0.01 && q.zones.includes(ici)).flatMap((q) => { const c = p.mur === 'x' ? q.x : q.z; return [c - q.larg / 2, c + q.larg / 2]; })];
        const place = (sg) => Math.min(...obstacles.map((o) => (o - pos0) * sg).filter((d) => d > p.larg / 2));
        const sg = place(1) >= place(-1) ? 1 : -1;
        const dec = p.larg / 2 + 1.25;
        if (place(sg) < dec + 0.9) continue;
        const ws = 1.6, hs = 0.25;
        const m = pancarte(tex, ws, hs, p.x + t[0] * sg * dec + n[0] * (DEMI + 0.02), 2.15, p.z + t[1] * sg * dec + n[1] * (DEMI + 0.02), n[0], n[1], false);
        zones[ici].add(m);
        continue;
      }
      const y = p.h + 0.42;
      if (y + h / 2 > ZONES[ici].h - 0.1) continue;
      const m = pancarte(tex, w, h, p.x + n[0] * (DEMI + 0.02), y, p.z + n[1] * (DEMI + 0.02), n[0], n[1], false);
      zones[ici].add(m);
    }
  }
}

/* ---------- Titres des salles sur le mur du fond ---------- */
function titresSalles(D, dispo, zones) {
  for (const s of D.salles) {
    const t = dispo.titres[s.id];
    if (!t) continue;
    const zo = ZONES[s.id];
    const porteAuFond = PORTES.some((p) => p.zones.includes(s.id) && Math.hypot(p.x - t.x, p.z - t.z) < 3.2);
    const bas = porteAuFond ? 4.35 : 2.0;
    const H = Math.min(2.6, zo.h - 0.75 - bas), W = H * (1024 / 560);
    const pole = D.musee.poles.find((p) => p.id === s.pole);
    const tex = textureTitreSalle(s, pole, !!APPARENCE[s.id].sombre);
    const fx = Math.sin(t.angle), fz = Math.cos(t.angle);
    zones[s.id].add(pancarte(tex, W, H, t.x + fx * 0.02, bas + H / 2, t.z + fz * 0.02, fx, fz));
    // lavage de lumière sur le titre
    const l = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, H * 1.8), lueur(APPARENCE[s.id].sombre ? '#aab4ff' : '#fff2d8', APPARENCE[s.id].sombre ? 0.1 : 0.08));
    l.position.set(t.x + fx * 0.03, bas + H / 2, t.z + fz * 0.03);
    l.rotation.y = t.angle;
    zones[s.id].add(l);
  }
}

/* ---------- Seuil 2026 | 2027 dans chaque salle ---------- */
function seuilsSalles(D, zones) {
  const texSeuil = texteTexture({ w: 512, h: 96, aligne: 'center', vertical: 'centre', lignes: [{ t: '2026  │  2027', taille: 54, police: 'mono', poids: 700, espace: 6, couleur: '#8a6a3a' }] });
  for (const s of D.salles) {
    const R = repere(s.id);
    if (!R) continue;
    const [ax, az] = R.versMonde(0, -R.hw + DEMI), [bx, bz] = R.versMonde(0, R.hw - DEMI);
    const L = Math.hypot(bx - ax, bz - az);
    const g = new THREE.PlaneGeometry(0.07, L).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, MAT.laiton);
    m.position.set((ax + bx) / 2, 0.005, (az + bz) / 2);
    m.rotation.y = angleVers(bx - ax, bz - az);
    zones[s.id].add(m);
    for (const v of [-2.2, 2.2]) {
      const [x, z] = R.versMonde(-0.45, v);
      zones[s.id].add(decalSol(texSeuil, 1.8, 0.34, x, z, R.d, 0.9));
    }
  }
}

/* ---------- Rails d'éclairage : chaque projecteur d'œuvre pend d'un rail ----------
   (en V2, les projecteurs flottaient seuls sous le plafond : des taches noires sans attache) */
function railsSalles(D, dispo, zones) {
  const parSalle = {};
  for (const p of Object.values(dispo.oeuvres)) (parSalle[p.salle] ||= []).push(p);
  for (const [salle, liste] of Object.entries(parSalle)) {
    const sombre = !!APPARENCE[salle]?.sombre;
    const mat = sombre ? MAT.bronzeSombre : MAT.charbon;
    const geos = [];
    if (salle === 'agora') {
      const A = ZONES.agora, r = Math.hypot(liste[0].x - A.cx, liste[0].z - A.cz) - RECUL_PROJ, y = 7.4 - 0.06;
      geos.push(new THREE.TorusGeometry(r, 0.03, 6, 96).rotateX(Math.PI / 2).translate(A.cx, y, A.cz));
      for (let i = 0; i < 6; i++) {
        const t = (i / 6) * Math.PI * 2 + 0.3;
        geos.push(new THREE.CylinderGeometry(0.006, 0.006, 2.6, 4).translate(A.cx + Math.cos(t) * r, y + 1.3, A.cz + Math.sin(t) * r));
      }
    } else {
      const R = repere(salle), h = ZONES[salle].h;
      for (const cote of [-1, 1]) {
        const us = liste.filter((p) => p.cote === cote).map((p) => p.u);
        if (!us.length) continue;
        const u0 = Math.min(...us) - 0.6, u1 = Math.max(...us) + 0.6;
        const v = cote * (Math.abs(liste.find((p) => p.cote === cote).v) - RECUL_PROJ);   // le rail court au-dessus de l'allée, les projecteurs visent les socles en biais
        const [ax, az] = R.versMonde(u0, v), [bx, bz] = R.versMonde(u1, v);
        const L = Math.hypot(bx - ax, bz - az);
        geos.push(boite(0.06, 0.045, L, (ax + bx) / 2, h - 0.065, (az + bz) / 2, angleVers(bx - ax, bz - az)));
      }
    }
    zones[salle].add(new THREE.Mesh(fusion(geos), mat));
  }
}

/* =========================================================
   Décors par lieu
   ========================================================= */
/* V5 (Savoirs) : lettres de laiton qui montent des rayonnages et s'effacent sous le plafond.
   Seize signes de plusieurs écritures et des mathématiques, dans un atlas 4 × 4 ;
   un seul appel de dessin (instanciation, case de l'atlas lue par instance). */
function lettresMontantes(R, hRayons, a, n = 64) {
  const signes = Array.from('AΩπΣ∞√λφψαβ§¶&?ℵ');
  const T = 512, C = T / 4;
  const c = document.createElement('canvas'); c.width = c.height = T;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  signes.forEach((g, i) => {
    ctx.font = `${i % 3 ? 'italic ' : ''}400 ${C * 0.72}px ${POLICES.titre}`;
    ctx.fillText(g, (i % 4 + 0.5) * C, (Math.floor(i / 4) + 0.54) * C);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = anisotropie();
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: '#e2bf7e', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float aCase;\n' + sh.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n  vMapUv = vec2((uv.x + mod(aCase, 4.0)) / 4.0, (uv.y + 3.0 - floor(aCase / 4.0)) / 4.0);');
  };
  mat.customProgramCacheKey = () => 'lettres-atlas';
  const geo = new THREE.PlaneGeometry(0.2, 0.2);
  const cases = new Float32Array(n);
  const etats = [];
  for (let i = 0; i < n; i++) {
    cases[i] = Math.floor(a() * signes.length);
    const s = a() < 0.5 ? -1 : 1;
    etats.push({ u: (a() * 2 - 1) * (R.hl - 1.2), v: s * (R.hw - 0.9 - a() * 1.4), p: a(), vit: 0.05 + a() * 0.05, r: a() * 6.283, taille: 0.6 + a() * 0.7 });
  }
  geo.setAttribute('aCase', new THREE.InstancedBufferAttribute(cases, 1));
  const inst = new THREE.InstancedMesh(geo, mat, n);
  inst.frustumCulled = false;
  inst.userData.dynamique = true;
  const y0 = 1.2, y1 = hRayons + 1.9, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const maj = (t) => {
    for (let i = 0; i < n; i++) {
      const E = etats[i];
      const f = (E.p + t * E.vit / (y1 - y0)) % 1;
      const [x, z] = R.versMonde(E.u + Math.sin(t * 0.21 + E.r) * 0.25, E.v + Math.cos(t * 0.17 + E.r * 1.3) * 0.2);
      q.setFromEuler(e.set(Math.sin(t * 0.4 + E.r) * 0.25, E.r + t * 0.25, 0));
      const k = Math.sin(Math.PI * f);
      m4.compose(v.set(x, y0 + f * (y1 - y0), z), q, sc.setScalar(E.taille * (0.6 + 0.4 * k)));
      inst.setMatrixAt(i, m4);
      inst.setColorAt(i, col.setScalar(0.85 * k * k));
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.instanceColor.needsUpdate = true;
  };
  maj(0);
  return { objet: inst, maj };
}

const DECORS = {
  hall(D, dispo) {
    const g = new THREE.Group();
    const H = ZONES.hall, zc = (H.z0 + H.z1) / 2;
    // plafond à caissons et oculus lumineux
    const poutres = [];
    for (let x = H.x0 + 2.75; x < H.x1 - 0.5; x += 2.75) poutres.push(boite(0.22, 0.5, H.z1 - H.z0, x, H.h - 0.5, zc));
    for (let z = H.z0 + 2.5; z < H.z1 - 0.5; z += 2.5) poutres.push(boite(H.x1 - H.x0, 0.5, 0.22, 0, H.h - 0.5, z));
    g.add(new THREE.Mesh(fusion(poutres), enduit('#e9e3d7')));
    g.add(new THREE.Mesh(new THREE.CircleGeometry(2.4, 64).rotateX(Math.PI / 2).translate(0, H.h - 0.52, zc), MAT.lumiere));
    g.add(new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.05, 8, 96).rotateX(Math.PI / 2).translate(0, H.h - 0.52, zc), MAT.laiton));
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2).translate(0, 0.006, zc), lueur('#fff4dc', 0.22)));
    const grains = poussiere({ n: 110, cx: 0, cz: zc, rayon: 2.3, y0: 0.6, y1: H.h - 0.8, couleur: '#fff1d6', taille: 1.8, graine: 11 });
    g.add(grains.objet);
    /* V5 : rose des salles, incrustée de laiton : sept rayons vers les sept salles, chacun
       terminé par le pigment de sa salle ; au centre, l'emblème du musée */
    const t = document.createElement('canvas'); t.width = t.height = 1024;
    const c = t.getContext('2d');
    const C = 512, ech = 512 / 3.0;
    c.strokeStyle = '#8a6a3a'; c.lineWidth = 10;
    for (const r of [2.55, 2.75]) { c.beginPath(); c.arc(C, C, r * ech, 0, Math.PI * 2); c.stroke(); }
    c.lineWidth = 4;
    for (let k = 0; k < 72; k++) { const a = (k / 72) * Math.PI * 2, r0 = k % 6 ? 2.6 : 2.45; c.beginPath(); c.moveTo(C + Math.cos(a) * r0 * ech, C + Math.sin(a) * r0 * ech); c.lineTo(C + Math.cos(a) * 2.7 * ech, C + Math.sin(a) * 2.7 * ech); c.stroke(); }
    for (const sl of D.salles) {
      const [sx, sz] = centreZone(sl.id);
      const a = Math.atan2(sz - zc, sx - 0);   // repère canvas : x vers l'est, y vers le sud (décal orienté « haut » = nord)
      c.strokeStyle = '#8a6a3a'; c.lineWidth = 7;
      c.beginPath(); c.moveTo(C + Math.cos(a) * 1.0 * ech, C + Math.sin(a) * 1.0 * ech); c.lineTo(C + Math.cos(a) * 2.3 * ech, C + Math.sin(a) * 2.3 * ech); c.stroke();
      c.fillStyle = sl.accent; c.beginPath(); c.arc(C + Math.cos(a) * 2.3 * ech, C + Math.sin(a) * 2.3 * ech, 22, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#f3ede2'; c.font = `600 26px ${POLICES.signe}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(sl.numero), C + Math.cos(a) * 2.3 * ech, C + Math.sin(a) * 2.3 * ech + 1);
    }
    c.strokeStyle = '#8a6a3a'; c.lineWidth = 16; c.beginPath(); c.arc(C, C, 150, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#8a6a3a'; c.beginPath(); c.arc(C, C, 142, Math.PI / 2, Math.PI * 1.5); c.fill();
    c.fillStyle = '#a2381c'; c.fillRect(C - 6, C - 180, 12, 360);
    const tex = new THREE.CanvasTexture(t); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = anisotropie();
    g.add(decalSol(tex, 6.0, 6.0, 0, zc, [0, -1], 0.95));

    /* V5 : « Le Relais », installation suspendue sous l'oculus. Quarante et un témoins de laiton,
       un par savoir du musée, enroulés en spirale ; chacun s'embrase quand son savoir est reçu.
       Elle tourne très lentement ; la lumière de l'oculus tombe au travers. */
    const ids = D.oeuvres.map((o) => o.id);
    const instal = new THREE.Group();
    instal.position.set(0, 0, zc);
    instal.userData.dynamique = true;
    const corpsT = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.028, 0.028, 1.05, 14), new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: 0.3 }), ids.length);
    const halo = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 1.16, 10, 1, true), new THREE.MeshBasicMaterial({ map: texture('halo'), color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), ids.length);
    const fils = [];
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v1 = new THREE.Vector3(), un = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
    const places = ids.map((id, i) => {
      const f = i / (ids.length - 1), a = i * 2.39996;
      const r = 0.45 + 1.75 * Math.sqrt(f), y = 7.45 - 3.1 * f + 0.18 * Math.sin(i * 1.7);
      return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, a };
    });
    places.forEach((p, i) => {
      e4.set(0.5, -p.a, 0.32, 'YXZ');
      q4.setFromEuler(e4);
      m4.compose(v1.set(p.x, p.y, p.z), q4, un);
      corpsT.setMatrixAt(i, m4); halo.setMatrixAt(i, m4);
      corpsT.setColorAt(i, col.set('#8a7150')); halo.setColorAt(i, col.setRGB(0, 0, 0));
      fils.push(p.x, p.y + 0.45, p.z, p.x, H.h - 0.55, p.z);
    });
    corpsT.castShadow = true;
    instal.add(corpsT, halo);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(fils, 3));
    instal.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#7d7466', transparent: true, opacity: 0.5 })));
    // couronne d'accroche sous l'oculus
    instal.add(new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.035, 8, 96).rotateX(Math.PI / 2).translate(0, H.h - 0.6, 0), MAT.laiton));
    g.add(instal);
    const etat = new Float32Array(ids.length), cible = new Float32Array(ids.length);
    const cOr = new THREE.Color('#ffd58e'), cTerne = new THREE.Color('#8a7150'), cHalo = new THREE.Color('#ffb75a');
    const peindre = () => {
      for (let i = 0; i < ids.length; i++) {
        corpsT.setColorAt(i, col.copy(cTerne).lerp(cOr, etat[i]));
        halo.setColorAt(i, col.copy(cHalo).multiplyScalar(etat[i] * 0.7));
      }
      corpsT.instanceColor.needsUpdate = true; halo.instanceColor.needsUpdate = true;
    };
    const majTransmisHall = (ensemble, immediat = false) => {
      ids.forEach((id, i) => { cible[i] = ensemble.has(id) ? 1 : 0; if (immediat) etat[i] = cible[i]; });
      peindre();
    };
    // faisceau de l'oculus jusqu'au sol
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.1, H.h - 0.6, 48, 1, true).translate(0, (H.h - 0.6) / 2, zc), faisceau('#fff3dc', 0.05)));
    // message du Voyageur, mur ouest
    const I = D.musee.identite;
    const texMsg = texteTexture({
      w: 1024, h: 560, marge: 20, lignes: [
        { t: `${I.voyageur.toUpperCase()}  ·  2046`, taille: 24, police: 'signe', poids: 640, espace: 8, couleur: '#a2381c' },
        ...I.accueil.map((l, i) => ({ t: l, taille: 40, police: 'titre', poids: 420, couleur: '#1c1a17', avant: i ? 14 : 26, couper: true, interligne: 1.3 })),
        { t: I.devise, taille: 34, police: 'titre', style: 'italic', poids: 400, couleur: '#57534c', avant: 26 },
      ],
    });
    g.add(pancarte(texMsg, 7.4, 4.05, H.x0 + DEMI + 0.02, 4.4, zc, 1, 0));
    const lavage = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), lueur('#fff1d6', 0.08));
    lavage.position.set(H.x0 + DEMI + 0.03, 4.4, zc);
    lavage.rotation.y = Math.PI / 2;
    g.add(lavage);
    // V5 : méridienne en arc face au message (noyer et cuir), lambris de noyer sur les murs latéraux
    const banc = [], assise = [];
    const CB = BANC_HALL, nB = 14;
    for (let i = 0; i < nB; i++) {
      const a0 = CB.a0 + (i / nB) * (CB.a1 - CB.a0), a1 = CB.a0 + ((i + 1) / nB) * (CB.a1 - CB.a0), am = (a0 + a1) / 2;
      const L = CB.r * (a1 - a0) + 0.01;
      const x = CB.cx + Math.cos(am) * CB.r, z = CB.cz + Math.sin(am) * CB.r, rot = -am;
      banc.push(boite(L, 0.36, 0.5, x, 0.04, z, rot + Math.PI / 2));
      assise.push(boite(L, 0.08, 0.56, x, 0.4, z, rot + Math.PI / 2));
    }
    g.add(new THREE.Mesh(fusion(banc), MAT.noyer));
    g.add(new THREE.Mesh(fusion(assise), new THREE.MeshStandardMaterial({ color: '#7a3b2e', roughness: 0.55, metalness: 0.05 })));
    const lambris = [], cimaise = [];
    for (const xw of [H.x0 + DEMI + 0.015, H.x1 - DEMI - 0.015]) {
      lambris.push(boite(0.03, 1.12, H.z1 - H.z0 - 0.6, xw, 0, zc));
      for (let z = H.z0 + 0.9; z < H.z1 - 0.6; z += 1.2) lambris.push(boite(0.045, 0.9, 0.012, xw, 0.11, z));
      cimaise.push(boite(0.06, 0.04, H.z1 - H.z0 - 0.6, xw, 1.12, zc));
    }
    g.add(new THREE.Mesh(fusion(lambris), MAT.noyer));
    g.add(new THREE.Mesh(fusion(cimaise), MAT.laiton));
    // totem d'orientation : la liste des salles, en pierre et laiton, face à l'entrée
    const lignesTotem = [
      { t: 'RELAIS · LE PARCOURS', taille: 30, police: 'signe', poids: 640, espace: 8, couleur: '#d8c39a', avant: 40 },
      { t: '2006 → 2046', taille: 52, police: 'monument', poids: 500, couleur: '#f1ead9', avant: 30 },
      ...D.salles.map((sl) => ({ t: `${sl.numero}   ${sl.nom}`, taille: 38, police: 'serif', poids: 500, couleur: '#efe6d2', avant: 34 })),
      { t: 'NEF DU TEMPS  ↑  AGORA', taille: 26, police: 'signe', poids: 640, espace: 6, couleur: '#d8c39a', avant: 50 },
    ];
    const texTotem = texteTexture({ w: 512, h: 1100, fond: '#23211e', aligne: 'center', marge: 30, lignes: lignesTotem });
    const tot = new THREE.Group();
    tot.position.set(TOTEM_HALL.x, 0, TOTEM_HALL.z); tot.rotation.y = TOTEM_HALL.angle;
    tot.add(new THREE.Mesh(boite(0.86, 2.32, 0.16, 0, 0, 0), new THREE.MeshStandardMaterial({ color: '#d9cfbe', roughness: 0.7 })));
    tot.add(new THREE.Mesh(boite(0.92, 0.05, 0.2, 0, 2.32, 0), MAT.laiton));
    tot.add(pancarte(texTotem, 0.7, 1.5, 0, 1.4, 0.082, 0, 1, false));
    g.add(tot);
    // plan du musée, mur est
    const tp = document.createElement('canvas'); tp.width = 760; tp.height = 1000;
    const cp = tp.getContext('2d');
    cp.fillStyle = '#f1ede4'; cp.fillRect(0, 0, 760, 1000);
    cp.fillStyle = '#1c1a17'; cp.font = `640 30px ${POLICES.signe}`;
    if ('letterSpacing' in cp) cp.letterSpacing = '8px';
    cp.fillText('PLAN DU MUSÉE', 40, 62);
    if ('letterSpacing' in cp) cp.letterSpacing = '0px';
    const libelles = { hall: 'Hall', nef: 'Nef' };
    for (const s of D.salles) libelles[s.id] = `${s.numero}`;
    dessinerPlan(cp, { w: 760, h: 900, marge: 30, dispo, joueur: null, libelles, cadrage: 'tout' });
    cp.fillStyle = '#a2381c'; cp.font = `640 22px ${POLICES.signe}`;
    if ('letterSpacing' in cp) cp.letterSpacing = '4px';
    cp.fillText('●  VOUS ÊTES ICI : LE HALL', 40, 962);
    const texPlan = new THREE.CanvasTexture(tp); texPlan.colorSpace = THREE.SRGBColorSpace; texPlan.anisotropy = anisotropie();
    const cadre = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5.1, 3.95), MAT.graphite);
    cadre.position.set(H.x1 - DEMI - 0.03, 4.1, zc - 2.0);
    g.add(cadre);
    g.add(pancarte(texPlan, 3.8, 5.0, H.x1 - DEMI - 0.065, 4.1, zc - 2.0, -1, 0, false));
    /* V5 : banque d'accueil sculptée. Un arc de travertin cannelé (la façade est taillée de
       quarante-huit cannelures), un bandeau de laiton, un plateau débordant ; posée sur un joint d'ombre. */
    const bx = (BANQUE.x0 + BANQUE.x1) / 2, demiC = (BANQUE.x1 - BANQUE.x0) / 2, fleche = 0.5;
    const RB = (demiC * demiC + fleche * fleche) / (2 * fleche), czB = BANQUE.z + fleche - RB;
    const aB = Math.asin(demiC / RB);
    const secteur = (r0, r1, y0, y1) => {
      const sh = new THREE.Shape();
      const n = 32;
      for (let i = 0; i <= n; i++) { const a = -aB + (2 * aB * i) / n; const x = bx + Math.sin(a) * r1, z = czB + Math.cos(a) * r1; i ? sh.lineTo(x, -z) : sh.moveTo(x, -z); }
      for (let i = n; i >= 0; i--) { const a = -aB + (2 * aB * i) / n; sh.lineTo(bx + Math.sin(a) * r0, -(czB + Math.cos(a) * r0)); }
      return new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, y0, 0);
    };
    const travertin = new THREE.MeshStandardMaterial({ color: '#e3d7c3', map: texture('dalles', [228, 216, 196]), roughness: 0.62 });
    g.add(new THREE.Mesh(uvMonde(fusion([secteur(RB - 0.7, RB, 0.04, 0.98)])), travertin));
    g.add(new THREE.Mesh(fusion([secteur(RB - 0.72, RB + 0.04, 0.98, 1.02)]), MAT.laiton));
    g.add(new THREE.Mesh(uvMonde(fusion([secteur(RB - 0.78, RB + 0.08, 1.02, 1.07)])), travertin));
    g.add(new THREE.Mesh(fusion([secteur(RB - 0.66, RB - 0.04, 0, 0.04)]), MAT.jointCreux));
    const cannelures = [];
    for (let i = 0; i < 48; i++) { const a = -aB + (2 * aB * (i + 0.5)) / 48; cannelures.push(new THREE.CylinderGeometry(0.032, 0.032, 0.86, 10).translate(bx + Math.sin(a) * (RB + 0.005), 0.5, czB + Math.cos(a) * (RB + 0.005))); }
    g.add(new THREE.Mesh(fusion(cannelures), travertin));
    const texAccueil = texteTexture({ w: 512, h: 96, fond: '#b39465', aligne: 'center', vertical: 'centre', lignes: [{ t: 'ACCUEIL · INFORMATION', taille: 34, police: 'signe', poids: 640, espace: 6, couleur: '#2a2116' }] });
    const plaqueA = pancarte(texAccueil, 0.9, 0.17, bx, 1.2, BANQUE.z + fleche - 0.25, 0, 1, false);
    plaqueA.rotation.x = -0.25;
    g.add(plaqueA);
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(2 * demiC + 1.2, 2.0).rotateX(-Math.PI / 2).translate(bx, 0.007, BANQUE.z), ombre(0.5)));
    // grand bandeau au-dessus de la nef, et pôles au-dessus des portes latérales
    const texNef = texteTexture({ w: 1536, h: 150, fond: '#1c1a17', aligne: 'center', vertical: 'centre', lignes: [{ t: 'NEF DU TEMPS   ·   2006 → 2046   ·   L\'AGORA AU BOUT', taille: 58, police: 'signe', poids: 620, espace: 12, couleur: '#efe6d2' }] });
    g.add(pancarte(texNef, 9.6, 0.94, 0, 8.5, H.z0 + DEMI + 0.02, 0, 1, false));
    const pole = (txt, sous, x) => g.add(pancarte(textureSigne(txt, sous), 3.6, 0.56, x, 5.85, H.z0 + DEMI + 0.02, 0, 1, false));   // V5 : au-dessus des portails
    const xV = PORTES.find((p) => p.id === 'hall-vivant').x, xE = PORTES.find((p) => p.id === 'ensemble-hall').x;
    pole('← SCIENCES', 'SALLES 1 · 2 · 3 — LE PARCOURS COMMENCE ICI', xV);
    pole('HUMAIN →', 'SALLES 6 · 5 · 4', xE);
    return {
      groupe: g,
      majTransmis: majTransmisHall,
      animer: (t, dt) => {
        grains.maj(t);
        instal.rotation.y = t * 0.025;
        let change = false;
        for (let i = 0; i < etat.length; i++) if (etat[i] !== cible[i]) { etat[i] = Math.abs(cible[i] - etat[i]) < dt * 0.6 ? cible[i] : etat[i] + Math.sign(cible[i] - etat[i]) * dt * 0.6; change = true; }
        if (change) peindre();
      },
    };
  },

  /* V5 : la Nef du Temps devient une galerie de lumière.
     - Plafond à caissons : deux travées centrales de verrière (lumière du jour, froide) encadrées
       de caissons lumineux chauds ; les caissons au-dessus du visiteur s'éclairent à son passage,
       et une respiration très lente parcourt la voûte de l'Agora vers le hall.
     - Appliques de laiton sur chaque pilier : de vraies lumières (le jeu de projecteurs du musée
       les prend en charge quand on est dans la nef) qui posent des flaques au sol.
     - Bandeaux lumineux : gorge en haut des murs (architecture.js) et filet au pied des murs.
     - Fresque cinétique : des baguettes de lumière sur le haut des murs, parcourues d'une
       impulsion lente, le temps qui coule vers 2046.
     - La frise s'allume sous les pas ; des repères au sol mènent à chaque salle.
     - L'arche du seuil 2026 | 2027 ne pose plus ses pieds devant les portes : un anneau de laiton
       suspendu, un voile de lumière, le filet au sol. */
  nef(D) {
    const g = new THREE.Group();
    const N = ZONES.nef, longueur = N.z1 - N.z0;
    const anims = [];
    // piliers
    const fut = [], bases = [], chap = [], bagues = [];
    for (const z of PILIERS_NEF) for (const s of [-1, 1]) {
      fut.push(cylindre(0.3, 0.3, N.h - 0.6, s * 4.45, 0, z, 24));
      bases.push(cylindre(0.36, 0.38, 0.22, s * 4.45, 0, z, 24));
      chap.push(boite(0.8, 0.5, 0.8, s * 4.45, N.h - 0.6, z));
      bagues.push(cylindre(0.315, 0.315, 0.05, s * 4.45, 3.06, z, 24));
    }
    g.add(new THREE.Mesh(fusion(fut), enduit('#e4dfd4', 0.8)));
    g.add(new THREE.Mesh(fusion([...bases, ...bagues]), MAT.laiton));
    g.add(new THREE.Mesh(fusion(chap), enduit('#dcd6ca')));

    // --- appliques : un corps de laiton tourné vers l'allée, une fente lumineuse, un lavis sur le fût
    const corps = [], fentes = [], lavis = [];
    for (const l of LUMIERES_NEF) {
      const s = Math.sign(l.pos.x), x = s * (4.45 - 0.31);
      corps.push(boite(0.16, 0.42, 0.1, x - s * 0.04, 3.1, l.pos.z, Math.PI / 2));
      fentes.push(new THREE.PlaneGeometry(0.1, 0.32).rotateY(-s * Math.PI / 2).translate(x - s * 0.095, 3.31, l.pos.z));
      lavis.push(new THREE.PlaneGeometry(0.62, 3.4).rotateY(-s * Math.PI / 2).translate(x - s * 0.02, 3.3 + 1.6, l.pos.z));
    }
    g.add(new THREE.Mesh(fusion(corps), MAT.laitonBrosse));
    g.add(new THREE.Mesh(fusion(fentes), MAT.lumiereChaude));
    const matLavis = new THREE.MeshBasicMaterial({ map: texture('faisceau'), color: '#ffe0b0', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    g.add(new THREE.Mesh(fusion(lavis), matLavis));

    // --- plafond à caissons et verrière
    const yP = N.h - 0.02, pasZ = 2.5;
    const colonnes = [-3.75, -1.25, 1.25, 3.75];
    const rangs = [];
    for (let z = N.z1 - pasZ / 2; z > N.z0; z -= pasZ) rangs.push(z);
    const nervures = [];
    for (const x of [-2.5, 0, 2.5]) nervures.push(boite(0.18, 0.6, longueur, x, N.h - 0.6, (N.z0 + N.z1) / 2));
    for (let z = N.z1; z >= N.z0 - 0.01; z -= pasZ) nervures.push(boite(N.x1 - N.x0, 0.6, 0.18, 0, N.h - 0.6, z));
    // meneaux fins dans la verrière
    for (const x of [-1.25, 1.25]) for (const z of rangs) nervures.push(boite(0.04, 0.05, pasZ - 0.18, x, N.h - 0.08, z), boite(2.32, 0.05, 0.04, x, N.h - 0.08, z));
    g.add(new THREE.Mesh(fusion(nervures), enduit('#e6e1d6', 0.85)));
    const caisson = new THREE.PlaneGeometry(2.32, pasZ - 0.18).rotateX(Math.PI / 2);
    const caissons = new THREE.InstancedMesh(caisson, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), colonnes.length * rangs.length);
    const infos = [];
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    let k = 0;
    for (const x of colonnes) for (const z of rangs) {
      m4.makeTranslation(x, yP, z);
      caissons.setMatrixAt(k, m4);
      const verre = Math.abs(x) < 2;
      infos.push({ x, z, base: new THREE.Color(verre ? '#dfe9f6' : '#f3e2c4'), b0: verre ? 0.92 : 0.62 });
      caissons.setColorAt(k, col.copy(infos[k].base).multiplyScalar(infos[k].b0));
      k++;
    }
    caissons.instanceMatrix.needsUpdate = true;
    g.add(caissons);
    anims.push((t, dt, pos) => {
      const zv = pos ? pos.z : 99;
      for (let i = 0; i < infos.length; i++) {
        const c = infos[i];
        const pres = pos ? Math.exp(-((c.z - zv) ** 2) / 10 - ((c.x - pos.x) ** 2) / 30) : 0;
        const vague = 0.05 * Math.sin(t * 0.35 - c.z * 0.22);
        caissons.setColorAt(i, col.copy(c.base).multiplyScalar(c.b0 + vague + pres * (c.b0 < 0.8 ? 0.42 : 0.12)));
      }
      caissons.instanceColor.needsUpdate = true;
    });

    // --- filet lumineux au pied des murs (interrompu aux portes)
    const filets = [], lavisBas = [];
    for (const s of [-1, 1]) {
      const x = s * (N.x1 - DEMI - 0.012);
      let morceaux = [[N.z0 + 0.2, N.z1 - 0.2]];
      for (const p of PORTES) if (p.mur === 'z' && Math.abs(p.x - s * N.x1) < 0.01) morceaux = morceaux.flatMap(([a, b]) => (p.z + p.larg / 2 + 0.5 <= a || p.z - p.larg / 2 - 0.5 >= b ? [[a, b]] : [[a, p.z - p.larg / 2 - 0.5], [p.z + p.larg / 2 + 0.5, b]].filter(([u, v]) => v - u > 0.3)));
      for (const [a, b] of morceaux) {
        filets.push(boite(0.012, 0.012, b - a, x, 0.135, (a + b) / 2));
        lavisBas.push(new THREE.PlaneGeometry(b - a, 0.9).rotateY(-s * Math.PI / 2).translate(x - s * 0.006, 0.135 + 0.45, (a + b) / 2));
      }
    }
    g.add(new THREE.Mesh(fusion(filets), MAT.lumiereChaude));
    const matBas = new THREE.MeshBasicMaterial({ map: texture('gorge'), color: '#ffdcae', transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    // la gorge éclaire vers le bas ; ici on la retourne pour qu'elle monte depuis le sol
    const gBas = fusion(lavisBas);
    const uvB = gBas.attributes.uv;
    for (let i = 0; i < uvB.count; i++) uvB.setY(i, 1 - uvB.getY(i));
    g.add(new THREE.Mesh(gBas, matBas));

    // --- fresque cinétique : baguettes de lumière sur le haut des murs
    const zB1 = (PILIERS_NEF[0] + PILIERS_NEF[1]) / 2, zB2 = (PILIERS_NEF[5] + PILIERS_NEF[6]) / 2;
    const baguettes = [];
    const al = alea(31);
    for (const s of [-1, 1]) for (let z = N.z1 - 1.0; z > N.z0 + 0.8; z -= 0.42) {
      if (Math.abs(z - zB1) < 1.2 || Math.abs(z - zB2) < 1.2) continue;   // bannières
      if (PORTES.some((p) => p.mur === 'z' && Math.abs(p.x - s * N.x1) < 0.01 && Math.abs(p.z - z) < p.larg / 2 + 0.6)) continue;
      const h = 0.9 + al() * 1.6;
      baguettes.push({ x: s * (N.x1 - DEMI - 0.03), z, y: 7.3 + al() * (9.6 - 7.3 - h) + h / 2, h });
    }
    const bag = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 1, 0.035), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), baguettes.length);
    baguettes.forEach((b, i) => { m4.makeScale(1, b.h, 1).setPosition(b.x, b.y, b.z); bag.setMatrixAt(i, m4); bag.setColorAt(i, col.set('#7d6a4c')); });
    bag.instanceMatrix.needsUpdate = true;
    g.add(bag);
    const cBag = new THREE.Color('#ffd79a'), cRepos = new THREE.Color('#7d6a4c');
    anims.push((t) => {
      for (let i = 0; i < baguettes.length; i++) {
        const b = baguettes[i];
        // une impulsion part du hall et court vers l'Agora (z décroissant), toutes les 9 secondes
        const phase = ((t / 9 - (N.z1 - b.z) / longueur) % 1 + 1) % 1;
        const f = Math.exp(-((phase - 0.5) ** 2) / 0.0035) + 0.25 * Math.exp(-((phase - 0.44) ** 2) / 0.02);
        bag.setColorAt(i, col.copy(cRepos).lerp(cBag, Math.min(1, f)));
      }
      bag.instanceColor.needsUpdate = true;
    });

    // --- frise des années : traits de laiton, et leur double lumineux qui s'éveille sous les pas
    const traits = [], annees = [];
    for (let a = 2006; a <= 2046; a++) {
      const z = zAnnee(a), long = a % 5 === 0 || a === 2006 || a === 2046;
      const w = long ? 3.4 : 2.1;
      traits.push(new THREE.PlaneGeometry(w, long ? 0.045 : 0.025).rotateX(-Math.PI / 2).translate(0, 0.0045, z));
      annees.push({ z, w });
    }
    g.add(new THREE.Mesh(fusion(traits), new THREE.MeshStandardMaterial({ color: '#b8925a', metalness: 1, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    const eveil = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.55).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: texture('halo'), color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), annees.length);
    annees.forEach((a, i) => { m4.makeScale(a.w * 1.15, 1, 1).setPosition(0, 0.006, a.z); eveil.setMatrixAt(i, m4); eveil.setColorAt(i, col.setRGB(0, 0, 0)); });
    eveil.instanceMatrix.needsUpdate = true;
    g.add(eveil);
    const cEveil = new THREE.Color('#ffcf86');
    const niveaux = new Float32Array(annees.length);
    anims.push((t, dt, pos) => {
      const dedans = pos && Math.abs(pos.x) < N.x1 && pos.z < N.z1 && pos.z > N.z0;
      for (let i = 0; i < annees.length; i++) {
        const cible = dedans ? Math.exp(-((annees[i].z - pos.z) ** 2) / 2.2) : 0;
        niveaux[i] += (cible - niveaux[i]) * (1 - Math.exp(-dt * (cible > niveaux[i] ? 6 : 1.2)));   // s'allume vite, s'éteint lentement
        eveil.setColorAt(i, col.copy(cEveil).multiplyScalar(niveaux[i] * 0.55));
      }
      eveil.instanceColor.needsUpdate = true;
    });
    for (const a of [2006, 2010, 2015, 2020, 2025, 2030, 2035, 2040, 2045, 2046]) {
      const tex = texteTexture({ w: 256, h: 96, aligne: 'center', vertical: 'centre', lignes: [{ t: String(a), taille: 64, police: 'mono', poids: 700, espace: 4, couleur: '#6f5530' }] });
      const z = zAnnee(a) + (a === 2046 ? -0.28 : a === 2045 ? 0.28 : 0);
      g.add(decalSol(tex, 1.1, 0.42, -2.45, z, [0, -1], 0.92));
    }

    // --- le seuil 2026 | 2027 : anneau suspendu, voile de lumière, filet au sol
    const zs = zAnnee(2026.5);
    const anneau = new THREE.Group();
    anneau.position.set(0, 7.4, zs);
    anneau.add(new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.07, 12, 160), MAT.laiton));
    anneau.add(new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.022, 8, 160).translate(0, 0, 0.075), MAT.lumiereChaude));
    anneau.add(new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.022, 8, 160).translate(0, 0, -0.075), MAT.lumiereChaude));
    anneau.userData.dynamique = true;
    g.add(anneau);
    const suspentes = [];
    for (const a of [Math.PI * 0.25, Math.PI * 0.75]) suspentes.push(new THREE.CylinderGeometry(0.006, 0.006, N.h - 0.6 - 7.4 - Math.sin(a) * 3.3, 4).translate(Math.cos(a) * 3.3, (N.h - 0.6 + 7.4 + Math.sin(a) * 3.3) / 2, zs));
    g.add(new THREE.Mesh(fusion(suspentes), MAT.graphite));
    const voile = new THREE.Mesh(new THREE.PlaneGeometry(N.x1 - N.x0 - 0.4, 7.4), new THREE.MeshBasicMaterial({ map: texture('faisceau'), color: '#ffe3b0', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    voile.position.set(0, 3.7, zs);
    voile.rotation.z = Math.PI;   // le faisceau naît en haut (sous l'anneau) et s'évase vers le sol
    g.add(voile);
    anims.push((t) => { anneau.rotation.z = Math.sin(t * 0.12) * 0.04; voile.material.opacity = 0.06 + 0.02 * Math.sin(t * 0.7); });
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(N.x1 - N.x0 - 0.3, 0.14).rotateX(-Math.PI / 2).translate(0, 0.005, zs), MAT.laiton));
    const texSeuil = texteTexture({ w: 1024, h: 120, aligne: 'center', vertical: 'centre', lignes: [{ t: 'HORIZON I   2026  │  2027   HORIZON II', taille: 58, police: 'mono', poids: 700, espace: 6, couleur: '#8a6a3a' }] });
    g.add(decalSol(texSeuil, 5.2, 0.6, 0, zs + 0.62, [0, -1], 0.95));
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(9.2, 5).rotateX(-Math.PI / 2).translate(0, 0.006, zs), lueur('#ffe0a8', 0.18)));

    // --- repères au sol : vers chaque salle, au droit de sa porte
    for (const p of PORTES) {
      if (!p.zones.includes('nef') || p.mur !== 'z') continue;
      const salle = D.salleParId.get(p.zones.find((z) => z !== 'nef'));
      if (!salle) continue;
      const s = Math.sign(p.x);
      const tex = texteTexture({ w: 768, h: 128, aligne: s < 0 ? 'left' : 'right', vertical: 'centre', marge: 16, lignes: [{ t: s < 0 ? `←  ${salle.numero} · ${salle.nom.toUpperCase()}` : `${salle.numero} · ${salle.nom.toUpperCase()}  →`, taille: 50, police: 'signe', poids: 640, espace: 8, couleur: salle.accent }] });
      g.add(decalSol(tex, 1.75, 0.3, s * 3.72, p.z + (p.z > -10 ? 1.9 : 1.6), [0, -1], 0.95));
      // pastille de pigment au seuil de la porte
      g.add(new THREE.Mesh(new THREE.CircleGeometry(0.16, 32).rotateX(-Math.PI / 2).translate(s * 4.2, 0.006, p.z), new THREE.MeshStandardMaterial({ color: salle.accent, roughness: 0.4, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    }

    // --- bannières des deux horizons
    const banniere = (h) => texteTexture({
      w: 384, h: 1200, fond: h === 1 ? '#1c1a17' : '#efe9dc', aligne: 'center', marge: 40,
      lignes: [
        { t: h === 1 ? 'HORIZON I' : 'HORIZON II', taille: 54, police: 'mono', poids: 700, espace: 6, couleur: h === 1 ? '#d8c39a' : '#a2381c', avant: 60 },
        { t: h === 1 ? '2006' : '2027', taille: 120, police: 'serif', poids: 600, couleur: h === 1 ? '#efe9dc' : '#1c1a17', avant: 120 },
        { t: '—', taille: 60, police: 'serif', couleur: h === 1 ? '#d8c39a' : '#a2381c', avant: 10 },
        { t: h === 1 ? '2026' : '2046', taille: 120, police: 'serif', poids: 600, couleur: h === 1 ? '#efe9dc' : '#1c1a17', avant: 10 },
        { t: h === 1 ? 'LES FONDATIONS' : 'LES PROLONGEMENTS', taille: 30, police: 'mono', poids: 700, espace: 4, couleur: h === 1 ? '#d8c39a' : '#57534c', avant: 140 },
        { t: h === 1 ? '21 réussites' : '20 réussites', taille: 36, police: 'serif', style: 'italic', couleur: h === 1 ? '#efe9dc' : '#1c1a17', avant: 40 },
      ],
    });
    const b1 = banniere(1), b2 = banniere(2);
    for (const s of [-1, 1]) {
      g.add(pancarte(b1, 1.7, 5.3, s * (N.x1 - DEMI - 0.03), 6.4, zB1, -s, 0, false));
      g.add(pancarte(b2, 1.7, 5.3, s * (N.x1 - DEMI - 0.03), 6.4, zB2, -s, 0, false));
    }
    return { groupe: g, animer: (t, dt, pos) => { for (const f of anims) f(t, dt, pos); } };
  },

  vivant() {
    const g = new THREE.Group();
    const R = repere('vivant'), zo = ZONES.vivant;
    const [cx, cz] = R.versMonde(0, 0);
    // velum lumineux et résille
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(R.hw * 2 - 4, R.hl * 2 - 2.4).rotateX(Math.PI / 2).translate(cx, zo.h - 0.03, cz), MAT.lumiere));
    const res = [];
    for (let i = -5; i <= 5; i++) res.push(boite(0.05, 0.08, R.hl * 2 - 2.4, cx + i * 1.2, zo.h - 0.12, cz));
    for (let j = -5; j <= 5; j++) res.push(boite(R.hw * 2 - 4, 0.08, 0.05, cx, zo.h - 0.12, cz + j * 1.1));
    // nervures de serre
    const metal = new THREE.MeshStandardMaterial({ color: '#d5ddd1', metalness: 0.5, roughness: 0.4 });
    const ner = [];
    for (const u of [-5.4, -2.7, 0, 2.7, 5.4]) {
      const pts = [];
      for (let i = 0; i <= 30; i++) { const t = (i / 30) * Math.PI, v = -Math.cos(t) * (R.hw - DEMI - 0.05); const [x, z] = R.versMonde(u, v); pts.push(new THREE.Vector3(x, 2.6 + Math.sin(t) * (zo.h - 2.75), z)); }
      ner.push(tube(pts, 0.05, 60, 6));
    }
    g.add(new THREE.Mesh(fusion([...res, ...ner]), metal));
    // hélice suspendue au centre
    const helice = new THREE.Group();
    const pts = [[], []];
    const perles = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      for (const k of [0, 1]) {
        const a = t * 4 * Math.PI + k * Math.PI;
        pts[k].push(new THREE.Vector3(Math.cos(a) * 0.55, t * 3.2, Math.sin(a) * 0.55));
      }
      if (i % 4 === 0) {
        const a = t * 4 * Math.PI;
        perles.push(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 6).rotateZ(Math.PI / 2).rotateY(-a).translate(0, t * 3.2, 0));
      }
    }
    const verre = new THREE.MeshStandardMaterial({ color: '#cfe6d2', metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.85 });
    helice.add(new THREE.Mesh(fusion([tube(pts[0], 0.05, 160, 8), tube(pts[1], 0.05, 160, 8), ...perles]), verre));
    helice.position.set(cx, 3.4, cz);
    helice.userData.dynamique = true;
    g.add(helice);
    g.add(new THREE.Mesh(fusion([new THREE.CylinderGeometry(0.006, 0.006, zo.h - 6.6, 4).translate(cx, (zo.h + 6.6) / 2, cz)]), MAT.graphite));
    return { groupe: g, animer: (t) => { helice.rotation.y = t * 0.12; } };
  },

  cosmos() {
    const g = new THREE.Group();
    const R = repere('cosmos'), zo = ZONES.cosmos;
    const [cx, cz] = R.versMonde(0, 0);
    // étoiles sur le haut des murs
    const a = alea(9), pos = [];
    for (let i = 0; i < 900; i++) {
      const cote = Math.floor(a() * 4), y = 4.5 + a() * (zo.h - 4.6);
      let x, z;
      if (cote === 0) { x = zo.x0 + DEMI + 0.03; z = zo.z0 + a() * (zo.z1 - zo.z0); }
      else if (cote === 1) { x = zo.x1 - DEMI - 0.03; z = zo.z0 + a() * (zo.z1 - zo.z0); }
      else if (cote === 2) { z = zo.z0 + DEMI + 0.03; x = zo.x0 + a() * (zo.x1 - zo.x0); }
      else { z = zo.z1 - DEMI - 0.03; x = zo.x0 + a() * (zo.x1 - zo.x0); }
      pos.push(x, y, z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const etoiles = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#dfe4ff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
    g.add(etoiles);
    // planétaire suspendu
    const orrery = new THREE.Group();
    orrery.position.set(cx, 6.6, cz);
    orrery.userData.dynamique = true;
    const soleil = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 20), new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }));
    orrery.add(soleil);
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture('halo'), color: '#ffcf8a', blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
    aura.scale.set(2.6, 2.6, 1);
    orrery.add(aura);
    const orbites = [], planetes = [];
    const rayons = [0.9, 1.4, 2.0, 2.7, 3.4];
    const anneau = new THREE.MeshStandardMaterial({ color: '#c09a5b', metalness: 1, roughness: 0.35 });
    rayons.forEach((r, i) => {
      orrery.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 128).rotateX(Math.PI / 2), anneau));
      const bras = new THREE.Group();
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.07 + (i % 3) * 0.04, 20, 14), new THREE.MeshStandardMaterial({ color: ['#9fb0c8', '#c99a6b', '#7fa6c9', '#d6c4a0', '#b0a6c8'][i], roughness: 0.6 }));
      p.position.x = r;
      bras.add(p);
      bras.add(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, r, 4).rotateZ(Math.PI / 2).translate(r / 2, 0, 0), anneau));
      bras.rotation.y = i * 1.7;
      orrery.add(bras);
      planetes.push({ bras, v: 0.25 / Math.pow(r, 1.5) });
      orbites.push(r);
    });
    orrery.add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, zo.h - 6.6, 4).translate(0, (zo.h - 6.6) / 2, 0), anneau));
    g.add(orrery);
    return {
      groupe: g,
      animer: (t) => {
        for (const p of planetes) p.bras.rotation.y += p.v * 0.016;
        etoiles.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.1;
      },
    };
  },

  planete(D, dispo) {
    const g = new THREE.Group();
    const R = repere('planete'), zo = ZONES.planete;
    // ailettes de bois devant les longs murs
    const ail = [];
    for (const s of [-1, 1]) {
      for (let u = -R.hl + 0.8; u < R.hl - 0.6; u += 0.55) {
        const pres = PORTES.some((p) => { const [x, z] = R.versMonde(u, s * (R.hw - 0.4)); return p.zones.includes('planete') && Math.hypot(p.x - x, p.z - z) < 2.2; });
        if (pres) continue;
        const [x, z] = R.versMonde(u, s * (R.hw - DEMI - 0.2));
        if (prochePanneau(dispo, 'planete', x, z, 1.0)) continue;   // V5 : les ailettes s'écartent devant chaque cimaise
        ail.push(boite(0.06, zo.h - 0.9, 0.32, x, 0.45, z, angleVers(R.l[0], R.l[1])));
      }
    }
    g.add(new THREE.Mesh(fusion(ail), new THREE.MeshStandardMaterial({ color: '#8f7a66', map: texture('parquet', [200, 180, 160]), roughness: 0.7 })));
    // courbes de niveau suspendues : une montagne en anneaux
    const [cx, cz] = R.versMonde(0, 0);
    const anneaux = [], a = alea(3);
    for (let k = 0; k < 9; k++) {
      const r0 = 2.6 - k * 0.27, pts = [];
      for (let i = 0; i < 40; i++) { const t = (i / 40) * Math.PI * 2; const r = r0 * (1 + 0.12 * Math.sin(t * 3 + k) + 0.06 * Math.sin(t * 5 + a() * 3)); pts.push(new THREE.Vector3(Math.cos(t) * r, k * 0.2, Math.sin(t) * r)); }
      anneaux.push(tube(pts, 0.025, 120, 6, true));
    }
    const topo = new THREE.Mesh(fusion(anneaux), new THREE.MeshStandardMaterial({ color: '#a8875f', metalness: 0.75, roughness: 0.35 }));
    topo.position.set(cx, 4.7, cz);
    topo.userData.dynamique = true;
    g.add(topo);
    const fils = [];
    for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; fils.push(new THREE.CylinderGeometry(0.005, 0.005, zo.h - 4.7, 4).translate(cx + Math.cos(t) * 2.4, (zo.h + 4.7) / 2, cz + Math.sin(t) * 2.4)); }
    g.add(new THREE.Mesh(fusion(fils), MAT.graphite));
    // rampes lumineuses au plafond
    for (const v of [-3.2, 3.2]) {
      const [x, z] = R.versMonde(0, v);
      g.add(new THREE.Mesh(new THREE.PlaneGeometry(R.l[0] ? 0.18 : R.hl * 2 - 2, R.l[0] ? R.hl * 2 - 2 : 0.18).rotateX(Math.PI / 2).translate(x, zo.h - 0.02, z), MAT.lumiere));
    }
    return { groupe: g, animer: (t) => { topo.rotation.y = t * 0.04; } };
  },

  savoirs(D, dispo) {
    const g = new THREE.Group();
    const R = repere('savoirs'), zo = ZONES.savoirs;
    const cadres = [], livres = [];
    const a = alea(21);
    const hMax = 4.9, pas = 0.44, prof = 0.36;
    for (const s of [-1, 1]) {
      const vMur = s * (R.hw - DEMI - prof / 2 - 0.01);
      let u = -R.hl + 0.5;
      while (u < R.hl - 0.5) {
        const larg = 1.2;
        const [x, z] = R.versMonde(u + larg / 2, vMur);
        const bloquee = PORTES.some((p) => p.zones.includes('savoirs') && Math.hypot(p.x - x, p.z - z) < 2.4)
          || prochePanneau(dispo, 'savoirs', x, z, 1.45);   // V5 : la travée cède la place à la cimaise
        if (!bloquee) {
          const ang = angleVers(R.l[0], R.l[1]);
          cadres.push(boite(0.04, hMax, prof, ...R.versMonde(u, vMur).flatMap((c, i) => (i === 0 ? [c, 0] : [c])), ang));
          for (let k = 0; k <= 11; k++) {
            const y = 0.08 + k * pas;
            cadres.push(boite(larg, 0.03, prof, x, y, z, ang));
            if (k === 11) continue;
            let w = -larg / 2 + 0.03;
            while (w < larg / 2 - 0.05) {
              const ep = 0.025 + a() * 0.035, h = 0.25 + a() * 0.13;
              if (a() < 0.05) { w += 0.1; continue; }
              livres.push({ u: u + larg / 2 + w + ep / 2, v: vMur + s * (a() * 0.04), y: y + 0.015, ep, h, d: 0.22 + a() * 0.08, c: a() });
              w += ep + 0.003;
            }
          }
          const [x2, z2] = R.versMonde(u + larg, vMur);
          cadres.push(boite(0.04, hMax, prof, x2, 0, z2, ang));
        }
        u += larg;
      }
    }
    g.add(new THREE.Mesh(fusion(cadres), MAT.noyer));
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
    const inst = new THREE.InstancedMesh(geo, mat, livres.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    const teintes = ['#6b2a22', '#2f4a3a', '#2a3550', '#8a6a3a', '#5a4632', '#a4884f', '#3e3a34', '#7a3b2e', '#d8cbb0', '#46566b'];
    livres.forEach((l, i) => {
      const [x, z] = R.versMonde(l.u, l.v);
      e.set(0, angleVers(R.l[0], R.l[1]), 0);
      q.setFromEuler(e);
      m4.compose(new THREE.Vector3(x, l.y, z), q, new THREE.Vector3(l.ep, l.h, l.d));
      inst.setMatrixAt(i, m4);
      inst.setColorAt(i, col.set(teintes[Math.floor(l.c * teintes.length)]));
    });
    inst.instanceMatrix.needsUpdate = true;
    g.add(inst);
    // suspensions de part et d'autre de l'allée (l'axe reste dégagé vers le titre)
    const fils = [], abat = [], ampoules = [];
    for (let u = -R.hl + 2, k = 0; u <= R.hl - 2; u += 2.6, k++) {
      const [x, z] = R.versMonde(u, (k % 2 ? 1 : -1) * 2.3);
      fils.push(new THREE.CylinderGeometry(0.005, 0.005, zo.h - 4.4, 4).translate(x, (zo.h + 4.4) / 2, z));
      abat.push(new THREE.ConeGeometry(0.28, 0.24, 24, 1, true).translate(x, 4.4, z));
      ampoules.push(new THREE.SphereGeometry(0.07, 12, 8).translate(x, 4.3, z));
    }
    g.add(new THREE.Mesh(fusion(fils), MAT.graphite));
    const laitonDouble = MAT.laiton.clone(); laitonDouble.side = THREE.DoubleSide;
    g.add(new THREE.Mesh(fusion(abat), laitonDouble));
    g.add(new THREE.Mesh(fusion(ampoules), MAT.lumiere));
    // V5 : des lettres de laiton s'élèvent lentement des rayonnages (le savoir qui monte des livres)
    const lettres = lettresMontantes(R, 4.9, a);
    g.add(lettres.objet);
    return { groupe: g, animer: (t) => lettres.maj(t) };
  },

  dignite(D, dispo) {
    const g = new THREE.Group();
    const R = repere('dignite'), zo = ZONES.dignite;
    // arcades en relief sur les longs murs
    const arcs = [];
    for (const s of [-1, 1]) {
      for (let u = -R.hl + 1.6; u <= R.hl - 1.6; u += 2.4) {
        const [x, z] = R.versMonde(u, s * (R.hw - DEMI - 0.04));
        if (PORTES.some((p) => p.zones.includes('dignite') && Math.hypot(p.x - x, p.z - z) < 2.0)) continue;
        if (prochePanneau(dispo, 'dignite', x, z, 1.75)) continue;   // V5 : la cimaise prend la place de l'arcade
        const arc = new THREE.TorusGeometry(0.95, 0.07, 8, 32, Math.PI);
        arc.translate(0, 2.7, 0);
        arc.rotateY(angleVers(R.d[0], R.d[1]) + Math.PI / 2);
        arc.translate(x, 0, z);
        arcs.push(arc);
        for (const k of [-1, 1]) { const [px, pz] = R.versMonde(u + k * 0.95, s * (R.hw - DEMI - 0.06)); arcs.push(boite(0.16, 2.7, 0.12, px, 0, pz, angleVers(R.l[0], R.l[1]))); }
      }
    }
    g.add(new THREE.Mesh(fusion(arcs), enduit('#e6cec6', 0.85)));
    // constellation : une lumière par personne
    const a = alea(14), n = 180;
    const sph = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), n);
    const fils = [], etoiles = [];
    const m4 = new THREE.Matrix4(), teinte = new THREE.Color('#ffe6c2'), cI = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const u = (a() * 2 - 1) * (R.hl - 0.8), v = (a() * 2 - 1) * (R.hw - 0.8);
      const [x, z] = R.versMonde(u, v);
      const y = 3.7 + a() * 1.5, r = 0.025 + a() * 0.03;
      m4.makeScale(r, r, r).setPosition(x, y, z);
      sph.setMatrixAt(i, m4);
      sph.setColorAt(i, teinte);
      fils.push(x, y, z, x, zo.h, z);
      etoiles.push({ d: u + R.hl + Math.abs(v) * 0.35, p: a() * 6.283, w: 0.5 + a() * 1.3 });
    }
    g.add(sph);
    // V5 : chaque lumière respire à son rythme ; une vague plus vive traverse la salle de bout en bout,
    // de proche en proche, comme une flamme qu'on se passe (toutes les ~14 s)
    const L = 2 * R.hl + 2;
    const scintiller = (t) => {
      const front = (t * 1.5) % (L + 8) - 4;
      for (let i = 0; i < n; i++) {
        const e = etoiles[i], vague = Math.exp(-((e.d - front) ** 2) / 1.1);
        sph.setColorAt(i, cI.copy(teinte).multiplyScalar(0.6 + 0.24 * Math.sin(t * e.w + e.p) + 1.1 * vague));
      }
      sph.instanceColor.needsUpdate = true;
    };
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(fils, 3));
    g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#8f7d76', transparent: true, opacity: 0.45 })));
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(R.l[0] ? R.hw * 2 : R.hl * 2, R.l[0] ? R.hl * 2 : R.hw * 2).rotateX(Math.PI / 2).translate(...R.versMonde(0, 0).flatMap((c, i) => (i === 0 ? [c, zo.h - 0.05] : [c]))), lueur('#ffd9b0', 0.12)));
    return { groupe: g, animer: scintiller };
  },

  ensemble() {
    const g = new THREE.Group();
    const R = repere('ensemble'), zo = ZONES.ensemble;
    const a = alea(8), noeuds = [];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const [x, z] = R.versMonde(i * 2.6 + (a() - 0.5) * 0.8, j * 2.9 + (a() - 0.5) * 0.8);
      noeuds.push(new THREE.Vector3(x, 5.05 + a() * 0.9, z));
    }
    const cables = [], boules = [], lampes = [], liens = [];
    noeuds.forEach((p, i) => {
      noeuds.map((q, j) => [j, p.distanceTo(q)]).filter(([j]) => j > i).sort((x, y) => x[1] - y[1]).slice(0, 3)
        .forEach(([j]) => {
          const mid = p.clone().lerp(noeuds[j], 0.5); mid.y -= 0.22;
          cables.push(tube([p, mid, noeuds[j]], 0.008, 16, 4));
          liens.push(new THREE.CatmullRomCurve3([p, mid, noeuds[j]], false, 'centripetal'));
        });
      (i % 4 === 0 ? lampes : boules).push(new THREE.SphereGeometry(i % 4 === 0 ? 0.11 : 0.075, 16, 12).translate(p.x, p.y, p.z));
      cables.push(new THREE.CylinderGeometry(0.004, 0.004, zo.h - p.y, 4).translate(p.x, (zo.h + p.y) / 2, p.z));
    });
    // ancrages aux murs
    for (const s of [-1, 1]) for (const u of [-4, 0, 4]) {
      const [x, z] = R.versMonde(u, s * (R.hw - DEMI));
      const p = noeuds.reduce((m, q) => (q.distanceTo(new THREE.Vector3(x, q.y, z)) < m.distanceTo(new THREE.Vector3(x, m.y, z)) ? q : m));
      cables.push(tube([new THREE.Vector3(x, 5.7, z), p.clone().lerp(new THREE.Vector3(x, 5.7, z), 0.5).add(new THREE.Vector3(0, -0.25, 0)), p], 0.008, 16, 4));
    }
    g.add(new THREE.Mesh(fusion(cables), new THREE.MeshStandardMaterial({ color: '#6a5843', roughness: 0.55, metalness: 0.3 })));
    g.add(new THREE.Mesh(fusion(boules), MAT.laiton));
    g.add(new THREE.Mesh(fusion(lampes), MAT.lumiere));
    // V5 : des impulsions de lumière courent le long des câbles, d'un nœud à l'autre, dans les deux sens :
    // le réseau est vivant
    const perles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd394', toneMapped: false }), liens.length);
    perles.frustumCulled = false;
    const rythmes = liens.map(() => [a(), 0.11 + a() * 0.12, a() < 0.5]);
    const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3();
    const courir = (t) => {
      liens.forEach((c, i) => {
        const [p0, v, retour] = rythmes[i];
        let s = (p0 + t * v) % 1;
        if (retour) s = 1 - s;
        c.getPoint(s, v3);
        const r = 0.006 + 0.03 * Math.sin(Math.PI * s);
        perles.setMatrixAt(i, m4.makeScale(r, r, r).setPosition(v3));
      });
      perles.instanceMatrix.needsUpdate = true;
    };
    courir(0);
    g.add(perles);
    return { groupe: g, animer: courir };
  },

  agora(D) {
    const g = new THREE.Group();
    const A = ZONES.agora;
    // faisceau de l'oculus
    const rO = Math.sin(0.2) * (A.r - DEMI);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(rO * 0.95, rO * 1.5, A.h - 0.1, 48, 1, true).translate(A.cx, (A.h - 0.1) / 2, A.cz), faisceau('#f4f0ff', 0.1)));
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2).translate(A.cx, 0.006, A.cz), lueur('#efeaff', 0.3)));
    // cercles de laiton au sol
    const cercles = [];
    for (const r of [2.2, 4.2, A.r - 1.2]) cercles.push(new THREE.RingGeometry(r - 0.025, r + 0.025, 128).rotateX(-Math.PI / 2).translate(A.cx, 0.005, A.cz));
    g.add(new THREE.Mesh(fusion(cercles), new THREE.MeshStandardMaterial({ color: '#b8925a', metalness: 1, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    // bandeau de la question tout autour
    const q = D.salleParId.get('agora').question.toUpperCase();
    // une occurrence par tuile, sans débordement ; le nombre de tuiles suit la longueur
    // de l'arc pour garder les lettres à leurs proportions
    const tex = texteTexture({ w: 1536, h: 96, aligne: 'center', vertical: 'centre', lignes: [{ t: `${q}   ·   `, taille: 50, police: 'mono', poids: 600, espace: 12, couleur: '#e9e2f5' }] });
    tex.wrapS = THREE.RepeatWrapping;
    const ecart = Math.asin((VESTIBULE.x1 + 0.4) / A.r);
    const rBande = A.r - DEMI - 0.03, arc = rBande * (Math.PI * 2 - 2 * ecart);
    tex.repeat.set(-Math.max(1, Math.round(arc / (0.6 * 1536 / 96))), 1);   // vu de l'intérieur : texte retourné
    const bande = new THREE.Mesh(new THREE.CylinderGeometry(rBande, rBande, 0.6, 128, 1, true, ecart, Math.PI * 2 - 2 * ecart).translate(A.cx, 6.6, A.cz),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.BackSide, depthWrite: false }));
    g.add(bande);
    // poussière dans le faisceau de l'oculus
    const grains = poussiere({ n: 170, cx: A.cx, cz: A.cz, rayon: rO * 1.3, y0: 0.4, y1: A.h - 1.5, couleur: '#efeaff', taille: 2, graine: 7 });
    g.add(grains.objet);
    return { groupe: g, animer: (t) => grains.maj(t) };
  },

  parvis(D) {
    const g = new THREE.Group();
    const I = D.musee.identite;
    const tex = texteTexture({
      w: 512, h: 1100, fond: '#1c1a17', aligne: 'left', marge: 46, lignes: [
        { t: 'Relais', taille: 104, police: 'titre', poids: 500, couleur: '#efe9dc', avant: 60, espace: -1 },
        { t: '2006 → 2046', taille: 34, police: 'signe', poids: 600, espace: 6, couleur: '#d8c39a', avant: 24 },
        { t: 'Musée des réussites humaines', taille: 40, police: 'titre', style: 'italic', poids: 400, couleur: '#efe9dc', avant: 70, couper: true },
        { t: I.devise, taille: 34, police: 'titre', poids: 400, couleur: '#b9b3a6', avant: 60, couper: true, interligne: 1.35 },
        { t: 'SCIENCES · HUMAIN · PHILOSOPHIE', taille: 20, police: 'signe', poids: 620, espace: 4, couleur: '#d8c39a', avant: 120 },
        { t: 'ENTRÉE LIBRE ↑', taille: 28, police: 'signe', poids: 640, espace: 6, couleur: '#efe9dc', avant: 40 },
      ],
    });
    const totem = new THREE.Group();
    totem.add(new THREE.Mesh(boite(1.2, 2.6, 0.24, 0, 0, 0), MAT.graphite));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.36), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    face.position.set(0, 1.3, 0.125);
    totem.add(face);
    totem.position.set(TOTEM.x, 0, TOTEM.z);
    totem.rotation.y = TOTEM.angle;
    g.add(totem);
    // V5 : le vent dans les arbres, les nuages qui dérivent (nature.js) ; figés en mode calme
    return { groupe: g, animer: (t) => animerNature(t) };
  },
};

/** Obstacles du décor pour les collisions et le pilote (en plus de ceux des œuvres) */
export function obstaclesDecor() {
  const res = [];
  for (const [x, z] of BORNES) res.push({ type: 'cercle', x, z, r: 0.16 });
  res.push({ type: 'cercle', x: TOTEM.x, z: TOTEM.z, r: 0.7 });
  res.push({ type: 'cercle', x: TOTEM_HALL.x, z: TOTEM_HALL.z, r: 0.55 });
  { const B = BANC_HALL; const pts = [-1, -0.5, 0, 0.5, 1].map((k) => { const a = (B.a0 + B.a1) / 2 + k * (B.a1 - B.a0) / 2; return [B.cx + Math.cos(a) * B.r, B.cz + Math.sin(a) * B.r]; });
    for (let i = 0; i < pts.length - 1; i++) res.push({ type: 'segment', ax: pts[i][0], az: pts[i][1], bx: pts[i + 1][0], bz: pts[i + 1][1], e: 0.34 }); }
  // bassins (margelles) et façade épaisse : le nu de la façade est 1,5 m devant le mur du hall
  for (const b of BASSINS) {
    const e = 0.06;
    res.push({ type: 'segment', ax: b.x0, az: b.z0, bx: b.x1, bz: b.z0, e }, { type: 'segment', ax: b.x0, az: b.z1, bx: b.x1, bz: b.z1, e });
    res.push({ type: 'segment', ax: b.x0, az: b.z0, bx: b.x0, bz: b.z1, e }, { type: 'segment', ax: b.x1, az: b.z0, bx: b.x1, bz: b.z1, e });
  }
  const zp = ZONES.parvis.z0;
  for (const s of [-1, 1]) {
    res.push({ type: 'segment', ax: s * FACADE.niche, az: FACADE.z + 0.15, bx: s * (ZONES.parvis.x1 + 0.5), bz: FACADE.z + 0.15, e: 0.05 });
    res.push({ type: 'segment', ax: s * FACADE.niche, az: zp - 0.2, bx: s * FACADE.niche, bz: FACADE.z + 0.15, e: 0.05 });
  }
  return res;
}

/** Construit le décor d'un lieu (et sa signalétique la première fois) */
export function construireDecor(id, D, dispo) {
  const f = DECORS[id];
  return f ? f(D, dispo) : { groupe: new THREE.Group() };
}

export function construireSignaletique(D, dispo, zones) {
  const decorees = construirePortails(zones);   // V5 : portails thématiques
  signesPortes(D, zones, decorees);
  titresSalles(D, dispo, zones);
  seuilsSalles(D, zones);
  railsSalles(D, dispo, zones);
}
