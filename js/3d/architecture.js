/* =========================================================
   RELAIS — architecture
   Murs (deux peaux par cloison, chacune à la hauteur et dans l'enduit
   de sa salle), linteaux, encadrements, seuils de laiton, sols, plafonds,
   occlusion le long des arêtes, rotonde de l'Agora, façade et parvis.
   V4 : plinthes à joint creux, corniches à gorge lumineuse, baies du hall,
   façade appareillée à refends avec portail en niche, parvis à bassins miroirs,
   emmarchement et rampes, jardins, esplanade basse et ciel de l'heure bleue.
   ========================================================= */

import * as THREE from 'three';
import { ZONES, PORTES, PORTE_ENTREE, VESTIBULE, EPAISSEUR_MUR, FIL, murs, centreZone } from '../plan-musee.js';
import { POLICES } from '../visuels.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { fusion, uvMonde, panMur, rectH, bandeSol, bandeMur, boite, cylindre, alea } from './outils3d.js';
import { enduit, sol, MAT, occlusion, lueur, pierreAppareillee } from './materiaux.js';
import { texture, relief } from './textures.js';
import { foret, cielPeint } from './nature.js';

const DEMI = EPAISSEUR_MUR / 2;
/* Façade épaisse (V4) : le nu de la façade avance de 1,5 m devant le mur du hall ; la porte
   est au fond d'un portail en niche. Bornes lumineuses de l'allée, bassins du parvis. */
export const FACADE = { z: ZONES.hall.z1 + EPAISSEUR_MUR / 2 + 1.5, niche: 3.7, hNiche: 8.6 };
export const BORNES = [ZONES.parvis.z0 + 5.0, ZONES.parvis.z0 + 7.6, ZONES.parvis.z0 + 10.2].flatMap((z) => [[-2.45, z], [2.45, z]]);
/* Éclairage architectural du parvis : quand on est dehors, les projecteurs du musée (musee.js)
   quittent les œuvres et prennent ces postes : la niche, l'enseigne, six rasants sur les pilastres. */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const LUMIERES_DEHORS = [
  { id: 'niche', pos: V(0, 8.3, 27.5), vise: V(0, 2.0, 26.15), angle: 0.52, force: 2.0, couleur: '#ffdcb0' },
  { id: 'enseigne', pos: V(0, 0.25, 30.1), vise: V(0, 6.8, 26.2), angle: 0.36, force: 2.6, couleur: '#ffe2bc' },
  ...[-1, 1].flatMap((s) => [4.12, 7.525, 10.75].map((x) => ({ id: `rasant${s}${x}`, pos: V(s * x, 0.12, FACADE.z + 0.55), vise: V(s * x, 8.6, FACADE.z + 0.15), angle: 0.17, force: 2.4, couleur: '#ffd49c' }))),
].map((l) => ({ ...l, salle: 'parvis', cle: false, lumiere: { pos: l.pos, vise: l.vise, x: l.pos.x, z: l.pos.z } }));
export const BASSINS = [-1, 1].map((s) => ({ x0: s < 0 ? -11.6 : 2.9, x1: s < 0 ? -2.9 : 11.6, z0: ZONES.parvis.z0 + 4.4, z1: ZONES.parvis.z0 + 9.6 }));

/* Apparence de chaque lieu : sol, enduit des murs, plafond */
export const APPARENCE = {
  parvis:   { sol: ['paves', '#ffffff'] },
  hall:     { sol: ['dalles', '#ffffff', [[206, 196, 178]]], mur: '#e9e4da', plafond: '#f1ede6' },
  nef:      { sol: ['beton', '#e9e4da'], mur: '#e4dfd5', plafond: '#ece8e0' },
  vivant:   { sol: ['terrazzo', '#ffffff', ['#e4e9df', ['#a3b8a3', '#5f7f68', '#cbd6c4', '#3f5a49']]], mur: '#dde6d9', plafond: '#edf1e8' },
  cosmos:   { sol: ['nuit', '#ffffff'], mur: '#22263a', plafond: 'etoiles', sombre: true },
  planete:  { sol: ['parquet', '#ffffff', [[172, 144, 114]]], mur: 'strates', plafond: '#efe5d8' },
  savoirs:  { sol: ['parquet', '#ffffff', [[146, 98, 60]]], mur: '#e8dbc9', plafond: '#eee4d6' },
  dignite:  { sol: ['terrazzo', '#ffffff', ['#efe3dd', ['#cda197', '#a9766d', '#e3cbc3', '#7d5a53']]], mur: '#eedad3', plafond: '#f5ece7' },
  ensemble: { sol: ['dalles', '#ffffff', [[228, 210, 174]]], mur: '#eddbb4', plafond: '#f3e9d3' },
  agora:    { sol: ['dalles', '#ffffff', [[188, 183, 198]]], mur: '#47415c', plafond: '#5b5572', sombre: true },
};

export function materiauMur(id) {
  const a = APPARENCE[id];
  if (a.mur === 'strates') return memoStrates();
  return enduit(a.mur, a.sombre ? 0.85 : 0.92);
}
let strates = null;
function memoStrates() {
  if (!strates) strates = new THREE.MeshStandardMaterial({ color: '#ffffff', map: texture('strates'), normalMap: relief('strates'), roughness: 0.95 });
  return strates;
}
function materiauSol(id) { const [type, c, p] = APPARENCE[id].sol; return sol(type, c, p || []); }
function materiauPlafond(id) {
  const p = APPARENCE[id].plafond;
  if (p === 'etoiles') return new THREE.MeshBasicMaterial({ map: texture('etoiles'), color: '#cfd6ff' });
  return enduit(p, 0.95);
}

/* Gorges lumineuses : couleur de la lumière cachée, intensité du lavage */
const GORGES = {
  hall: { couleur: '#ffe7c4', opacite: 0.34 },
  nef: { couleur: '#fff0da', opacite: 0.3 },   // V5 : bandeau lumineux en haut des murs de la nef
  vivant: { couleur: '#f4ffe8', opacite: 0.3 },
  cosmos: { couleur: '#8fa2ff', opacite: 0.32 },
  planete: { couleur: '#ffe0b8', opacite: 0.3 },
  savoirs: { couleur: '#ffdcae', opacite: 0.32 },
  dignite: { couleur: '#ffe6dc', opacite: 0.3 },
  ensemble: { couleur: '#ffe4b0', opacite: 0.3 },
};
const teinteMur = (id, k) => {
  const a = APPARENCE[id];
  if (a.mur === 'strates') return new THREE.Color('#9c8169').multiplyScalar(k).getStyle();
  return new THREE.Color(a.mur).multiplyScalar(k).getStyle();
};
const plinthesMat = new Map();
function materiauPlinthe(id) {
  if (!plinthesMat.has(id)) plinthesMat.set(id, new THREE.MeshStandardMaterial({ color: teinteMur(id, APPARENCE[id].sombre ? 0.8 : 0.9), roughness: 0.55, metalness: 0 }));
  return plinthesMat.get(id);
}
function materiauCorniche(id) { return enduit(APPARENCE[id].mur === 'strates' ? '#d8c4ab' : APPARENCE[id].mur, 0.9); }
/** Lavage additif de la gorge : texture en dégradé (opaque contre la source) */
function gorge(couleur, opacite) {
  const m = lueur(couleur, opacite).clone();
  m.map = texture('gorge');
  m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1;
  return m;
}

/** Quatre baies de façade (x = ±5.9, ±9.15) ; vues du parvis (allumées) ou du hall (dépolies, ciel du soir) */
function baiesHall(dehors) {
  const g = new THREE.Group();
  const verres = [], cadres = [];
  const zi = ZONES.hall.z1 - DEMI - 0.012, ze = FACADE.z - 0.28;
  const y0 = 0.9, y1 = 7.4, w = 1.7;
  for (const x of [-9.15, -5.9, 5.9, 9.15]) {
    const z = dehors ? ze : zi, n = dehors ? 1 : -1;
    verres.push(new THREE.PlaneGeometry(w, y1 - y0).rotateY(dehors ? 0 : Math.PI).translate(x, (y0 + y1) / 2, z));
    const p = 0.07, d = dehors ? 0.08 : 0.05, zc = z + n * d / 2;
    cadres.push(boite(w + 2 * p, p, d, x, y0 - p, zc), boite(w + 2 * p, p, d, x, y1, zc));
    for (const s of [-1, 1]) cadres.push(boite(p, y1 - y0, d, x + s * (w / 2 + p / 2), y0, zc));
    // meneaux et traverses de bronze
    cadres.push(boite(0.035, y1 - y0, d * 0.7, x, y0, zc));
    for (let k = 1; k < 4; k++) cadres.push(boite(w, 0.035, d * 0.7, x, y0 + ((y1 - y0) * k) / 4, zc));
  }
  const verre = dehors
    ? new THREE.MeshBasicMaterial({ map: texture('baie'), color: '#ffd9a6', toneMapped: false })
    : new THREE.MeshBasicMaterial({ map: texture('baie'), color: '#7f8fae' });
  g.add(new THREE.Mesh(fusion(verres), verre));
  g.add(new THREE.Mesh(fusion(cadres), MAT.bronzeSombre));
  return g;
}

/* Normale d'une porte vers l'intérieur d'une zone */
function normalePorte(p, zone) {
  const [cx, cz] = centreZone(zone);
  return p.mur === 'x' ? [0, cz < p.z ? -1 : 1] : [cx < p.x ? -1 : 1, 0];
}

/**
 * Construit l'architecture.
 * Renvoie { zones: {id: Group}, commun: Group (toujours visible), sols: [Mesh], murs: [Mesh] }
 */
export function construireArchitecture() {
  const zones = {};
  for (const id of Object.keys(ZONES)) { zones[id] = new THREE.Group(); zones[id].name = `zone-${id}`; }
  const commun = new THREE.Group();
  commun.name = 'commun';
  const solsPick = [], mursPick = [];

  const parZone = {};          // id → { murs: [], occ: [], sol: [], plafond: [] }
  const z = (id) => (parZone[id] ||= { murs: [], occ: [], vestibule: [], joints: [], plinthes: [], corniches: [], gorges: [] });

  /* ---- Peaux des murs ---- */
  for (const m of murs()) {
    if (m.invisible || m.courbe) continue;
    const zo = ZONES[m.zone];
    const h = m.vestibule ? VESTIBULE.h : zo.h;
    const peau = panMur(m.ax, m.az, m.bx, m.bz, 0, h, m.nx, m.nz, DEMI);
    if (m.vestibule) {
      z('agora').vestibule.push(peau);
      // face arrière, vue depuis la rotonde : sans elle, la joue est invisible de ce côté
      z('agora').murs.push(panMur(m.ax, m.az, m.bx, m.bz, 0, h, -m.nx, -m.nz, DEMI));
      // V5 : chant de la joue, côté rotonde (une fente de 30 cm s'ouvrait au ras du sol)
      z('agora').murs.push(panMur(m.ax - DEMI - 0.02, m.bz, m.ax + DEMI + 0.02, m.bz, 0, h, 0, -1, 0));
    } else z(m.zone).murs.push(peau);
    const cible = m.vestibule ? z('agora') : z(m.zone);
    cible.occ.push(bandeSol(m.ax, m.az, m.bx, m.bz, m.nx, m.nz, 0.7, 0.004, DEMI));
    cible.occ.push(bandeMur(m.ax, m.az, m.bx, m.bz, m.nx, m.nz, 0, 0.55, DEMI + 0.004));
    if (!GORGES[m.vestibule ? 'agora' : m.zone]) cible.occ.push(bandeMur(m.ax, m.az, m.bx, m.bz, m.nx, m.nz, h - 0.9, h, DEMI + 0.004, true));
    // plinthe à joint creux : un filet d'ombre de 3 cm au sol, puis une plinthe peinte de 9 cm, en saillie de 1,4 cm
    plinthe(cible, m.ax, m.az, m.bx, m.bz, m.nx, m.nz);
    if (m.vestibule) plinthe(z('agora'), m.ax, m.az, m.bx, m.bz, -m.nx, -m.nz);
  }
  function plinthe(cible, ax, az, bx, bz, nx, nz) {
    cible.joints.push(panMur(ax, az, bx, bz, 0, 0.032, nx, nz, DEMI + 0.003));
    const L = Math.hypot(bx - ax, bz - az), cx = (ax + bx) / 2 + nx * (DEMI + 0.007), cz = (az + bz) / 2 + nz * (DEMI + 0.007);
    cible.plinthes.push(boite(L, 0.092, 0.014, cx, 0.032, cz, Math.atan2(bx - ax, bz - az) + Math.PI / 2));
  }

  /* ---- Corniches à gorge lumineuse (salles et hall) ----
     Un bandeau creux court sous le plafond, à 42 cm ; une lumière cachée lave le haut du mur
     et le plafond. Calculée sur chaque côté entier du lieu (elle passe au-dessus des portes). */
  for (const [id, zo] of Object.entries(ZONES)) {
    if (zo.type !== 'rect' || !GORGES[id]) continue;
    const cotes = [[zo.x0, zo.z0, zo.x1, zo.z0, 0, 1], [zo.x0, zo.z1, zo.x1, zo.z1, 0, -1], [zo.x0, zo.z0, zo.x0, zo.z1, 1, 0], [zo.x1, zo.z0, zo.x1, zo.z1, -1, 0]];
    const d = z(id), { couleur, opacite } = GORGES[id];
    for (const [ax, az, bx, bz, nx, nz] of cotes) {
      const L = Math.hypot(bx - ax, bz - az) - 2 * DEMI, dec = nz ? 0 : 0.002;   // décalage : pas de faces confondues aux angles
      const cx = (ax + bx) / 2 + nx * (DEMI + 0.1), cz = (az + bz) / 2 + nz * (DEMI + 0.1);
      d.corniches.push(boite(L, 0.1, 0.2, cx, zo.h - 0.42 - dec, cz, Math.atan2(bx - ax, bz - az) + Math.PI / 2));
      const ax2 = ax + (nz ? DEMI : 0) * Math.sign(bx - ax || 1), bx2 = bx - (nz ? DEMI : 0) * Math.sign(bx - ax || 1);
      const az2 = az + (nx ? DEMI : 0) * Math.sign(bz - az || 1), bz2 = bz - (nx ? DEMI : 0) * Math.sign(bz - az || 1);
      d.gorges.push(bandeMur(ax2, az2, bx2, bz2, nx, nz, zo.h - 0.32, zo.h, DEMI + 0.006));
      d.gorges.push(bandeSol(ax2, az2, bx2, bz2, nx, nz, 0.9, 0, DEMI).rotateX(0));
      // le bandeau au plafond : la bande au sol, remontée et retournée
      const bp = d.gorges.pop();
      const pos = bp.attributes.position, nor = bp.attributes.normal;
      for (let i = 0; i < pos.count; i++) { pos.setY(i, zo.h - 0.004); nor.setY(i, -1); }
      const idx = [];
      for (let i = 0; i < pos.count; i += 3) idx.push(i, i + 2, i + 1);
      const inv = bp.clone(); for (const nom of ['position', 'normal', 'uv']) { const a = bp.attributes[nom], b = inv.attributes[nom]; idx.forEach((k, j) => { for (let c = 0; c < a.itemSize; c++) b.array[j * a.itemSize + c] = a.array[k * a.itemSize + c]; }); }
      d.gorges.push(inv);
    }
    d.gorgeCouleur = couleur; d.gorgeOpacite = opacite;
  }

  /* ---- Linteaux au-dessus des portes ---- */
  for (const p of PORTES) {
    for (const id of p.zones) {
      if (id === 'parvis' || (p.id === 'nef-agora' && id === 'agora')) continue;
      const h = ZONES[id].h;
      if (h <= p.h + 0.01) continue;
      const [nx, nz] = normalePorte(p, id);
      const g = p.mur === 'x'
        ? panMur(p.x - p.larg / 2, p.z, p.x + p.larg / 2, p.z, p.h, h, nx, nz, DEMI)
        : panMur(p.x, p.z - p.larg / 2, p.x, p.z + p.larg / 2, p.h, h, nx, nz, DEMI);
      z(id).murs.push(g);
    }
  }

  /* ---- Encadrements, embrasures et seuils (communs à deux salles) ---- */
  const cadres = [], cadresAxe = [], seuils = [], embrasures = [];
  for (const p of PORTES) {
    const lot = p.larg >= 4 ? cadresAxe : cadres;   // l'axe principal (entrée → nef → Agora) est cerclé de laiton
    const ep = EPAISSEUR_MUR + 0.08, ec = 0.12;
    const le = p.mur === 'x';
    const pose = (w, h, d, dx, y) => (le ? boite(w, h, d, p.x + dx, y, p.z) : boite(d, h, w, p.x, y, p.z + dx));
    for (const s of [-1, 1]) lot.push(pose(ec, p.h, ep, s * (p.larg / 2 + ec / 2 - 0.02), 0));
    lot.push(pose(p.larg + 2 * ec - 0.04, ec, ep, 0, p.h - 0.02));
    seuils.push(pose(p.larg, 0.012, EPAISSEUR_MUR + 0.04, 0, 0));
    // sol dans l'épaisseur du mur (évite une fente entre deux sols)
    embrasures.push(le ? rectH(p.x - p.larg / 2, p.z - DEMI, p.x + p.larg / 2, p.z + DEMI, 0.001) : rectH(p.x - DEMI, p.z - p.larg / 2, p.x + DEMI, p.z + p.larg / 2, 0.001));
  }
  /* V5 : tableaux et sous-face de chaque baie, sur toute l'épaisseur du mur et toute la hauteur
     des deux lieux. En V4, au-dessus de l'encadrement de la grande baie hall → nef, une fente de
     15 cm laissait voir le vide entre la peau de la nef et le linteau du hall. */
  const tableaux = [];
  for (const p of PORTES) {
    if (p === PORTE_ENTREE) continue;
    const hMax = Math.max(...p.zones.map((id) => (id === 'agora' ? VESTIBULE.h : ZONES[id].h)));
    const e = DEMI + 0.02;
    for (const s of [-1, 1]) {
      const c = s * (p.larg / 2);
      // face tournée vers l'ouverture (normale -s le long du mur)
      tableaux.push(p.mur === 'x'
        ? panMur(p.x + c, p.z - e, p.x + c, p.z + e, 0, hMax, -s, 0, 0)
        : panMur(p.x - e, p.z + c, p.x + e, p.z + c, 0, hMax, 0, -s, 0));
    }
    tableaux.push(p.mur === 'x'
      ? rectH(p.x - p.larg / 2, p.z - e, p.x + p.larg / 2, p.z + e, p.h, false)
      : rectH(p.x - e, p.z - p.larg / 2, p.x + e, p.z + p.larg / 2, p.h, false));
  }
  commun.add(new THREE.Mesh(uvMonde(fusion(tableaux)), enduit('#e4dfd4', 0.9)));
  commun.add(new THREE.Mesh(fusion(cadres), MAT.bronzeSombre));
  commun.add(new THREE.Mesh(fusion(cadresAxe), MAT.laiton));
  commun.add(new THREE.Mesh(fusion(seuils), MAT.laiton));
  const emb = new THREE.Mesh(uvMonde(fusion(embrasures)), sol('dalles', '#ffffff', [[214, 206, 192]]));
  commun.add(emb);
  solsPick.push(emb);

  /* ---- Le fil de laiton ---- */
  const fil = [];
  for (let i = 0; i < FIL.length - 1; i++) {
    const [ax, az] = FIL[i], [bx, bz] = FIL[i + 1];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    const g = new THREE.PlaneGeometry(0.05, L + 0.05);
    g.rotateX(-Math.PI / 2);
    g.rotateY(Math.atan2(dx, dz));
    g.translate((ax + bx) / 2, 0.005, (az + bz) / 2);
    fil.push(g);
  }
  const filMesh = new THREE.Mesh(fusion(fil), new THREE.MeshStandardMaterial({ color: '#caa264', metalness: 1, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  filMesh.name = 'fil';
  commun.add(filMesh);

  /* ---- Sols et plafonds (zones rectangulaires) ---- */
  for (const [id, zo] of Object.entries(ZONES)) {
    if (zo.type !== 'rect') continue;
    const sMesh = new THREE.Mesh(uvMonde(rectH(zo.x0, zo.z0, zo.x1, zo.z1, 0)), materiauSol(id));
    sMesh.userData.sol = id;
    zones[id].add(sMesh);
    solsPick.push(sMesh);
    if (zo.exterieur) continue;
    const pl = new THREE.Mesh(uvMonde(rectH(zo.x0, zo.z0, zo.x1, zo.z1, zo.h, false)), materiauPlafond(id));
    zones[id].add(pl);
  }

  /* ---- Fusion des murs et de l'occlusion par zone ---- */
  for (const [id, d] of Object.entries(parZone)) {
    if (d.murs.length) {
      const m = new THREE.Mesh(uvMonde(fusion(d.murs)), materiauMur(id));
      m.userData.mur = id;
      zones[id].add(m);
      mursPick.push(m);
    }
    if (d.vestibule.length) {
      const m = new THREE.Mesh(uvMonde(fusion(d.vestibule)), materiauMur('nef'));
      zones[id].add(m);
      mursPick.push(m);
    }
    if (d.occ.length) {
      const o = new THREE.Mesh(fusion(d.occ), occlusion(APPARENCE[id].sombre ? 0.6 : 1));
      o.renderOrder = 1;
      zones[id].add(o);
    }
    if (d.joints.length) zones[id].add(new THREE.Mesh(fusion(d.joints), MAT.jointCreux));
    if (d.plinthes.length) zones[id].add(new THREE.Mesh(uvMonde(fusion(d.plinthes)), materiauPlinthe(id)));
    if (d.corniches.length) zones[id].add(new THREE.Mesh(uvMonde(fusion(d.corniches)), materiauCorniche(id)));
    if (d.gorges.length) zones[id].add(new THREE.Mesh(fusion(d.gorges), gorge(d.gorgeCouleur, d.gorgeOpacite)));
  }

  /* ---- Baies du hall, vues de l'intérieur : verre dépoli où l'on devine le ciel du soir ---- */
  zones.hall.add(baiesHall(false));

  /* ---- Rotonde de l'Agora ---- */
  construireRotonde(zones.agora, solsPick, mursPick);

  /* ---- Façade et parvis ---- */
  construireExterieur(zones.parvis, zones.hall);

  /* ---- La grande porte (toujours visible : on la voit du parvis comme du hall) ---- */
  const porte = construirePorte();
  commun.add(porte.groupe);

  return { zones, commun, sols: solsPick, murs: mursPick, fil: filMesh, porte };
}

/* =========================================================
   La grande porte d'entrée : deux vantaux de bronze patiné,
   panneaux en relief, poignées de laiton. ouvrir(t), t ∈ [0, 1].
   ========================================================= */
function construirePorte() {
  const E = PORTE_ENTREE, demi = E.larg / 2, h = E.h - 0.03, ep = 0.09;
  const groupe = new THREE.Group();
  groupe.name = 'grande-porte';
  const bronze = new THREE.MeshStandardMaterial({ color: '#3f3226', metalness: 0.75, roughness: 0.48, map: texture('enduit') });
  const relief = new THREE.MeshStandardMaterial({ color: '#4d3d2c', metalness: 0.8, roughness: 0.38 });
  const vantaux = [];
  for (const s of [-1, 1]) {
    // repère du vantail : gond en (s·demi, E.z), le battant s'étend vers l'axe de la porte
    const pivot = new THREE.Group();
    pivot.position.set(s * (demi - 0.01), 0, E.z);
    const w = demi - 0.03, cx = -s * (w / 2 + 0.01);
    const corps = [boite(w, h, ep, cx, 0.015, 0)];
    const panneaux = [], laiton = [];
    // panneaux en relief, deux colonnes, quatre rangs (le premier plus haut : le linteau intérieur)
    const rangs = [[0.35, 1.25], [1.45, 2.35], [2.55, 3.45], [3.65, h - 0.3]];
    for (const [y0, y1] of rangs) {
      for (const k of [0, 1]) {
        const pw = (w - 0.42) / 2, px = -s * (0.17 + pw / 2 + k * (pw + 0.08));
        for (const f of [-1, 1]) {
          panneaux.push(boite(pw, y1 - y0, 0.03, px, y0, f * (ep / 2 + 0.012)));
          laiton.push(boite(pw + 0.04, 0.018, 0.012, px, y1 - 0.005, f * (ep / 2 + 0.03)));
        }
      }
    }
    // poignée verticale côté battement, des deux côtés ; plinthe de laiton
    for (const f of [-1, 1]) {
      laiton.push(cylindre(0.022, 0.022, 1.1, -s * (w - 0.16), 0.95, f * (ep / 2 + 0.07), 12));
      for (const y of [1.0, 1.95]) laiton.push(boite(0.03, 0.03, 0.07, -s * (w - 0.16), y, f * (ep / 2 + 0.035)));
      laiton.push(boite(w - 0.02, 0.16, 0.012, cx, 0.02, f * (ep / 2 + 0.004)));
    }
    pivot.add(new THREE.Mesh(uvMonde(fusion(corps)), bronze));
    pivot.add(new THREE.Mesh(fusion(panneaux), relief));
    pivot.add(new THREE.Mesh(fusion(laiton), MAT.laiton));
    groupe.add(pivot);
    vantaux.push({ pivot, s });
  }
  // lumière du hall qui se répand sur le parvis quand la porte s'ouvre
  const flaque = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 7).rotateX(-Math.PI / 2).translate(0, 0.011, E.z + 3.1), lueur('#ffd9a0', 0.5).clone());
  flaque.material.opacity = 0;
  groupe.add(flaque);
  const ouvrir = (t) => {
    const a = t * (Math.PI / 2) * 0.97;
    for (const v of vantaux) v.pivot.rotation.y = v.s < 0 ? a : -a;
    flaque.material.opacity = 0.42 * Math.min(1, t * 1.6);
    flaque.visible = t > 0.001;
  };
  ouvrir(0);
  return { groupe, ouvrir };
}

function construireRotonde(groupe, solsPick, mursPick) {
  const A = ZONES.agora, r = A.r - DEMI, hMur = 7.6;
  const ecart = Math.asin(VESTIBULE.x1 / A.r);
  const mat = materiauMur('agora');
  const mur = new THREE.CylinderGeometry(r, r, hMur, 128, 1, true, ecart, Math.PI * 2 - 2 * ecart);
  mur.translate(A.cx, hMur / 2, A.cz);
  const linteau = new THREE.CylinderGeometry(r, r, hMur - VESTIBULE.h, 16, 1, true, -ecart, 2 * ecart);
  linteau.translate(A.cx, VESTIBULE.h + (hMur - VESTIBULE.h) / 2, A.cz);
  const murMesh = new THREE.Mesh(uvMonde(fusion([mur, linteau])), mat.clone());
  murMesh.material.side = THREE.BackSide;
  groupe.add(murMesh);
  mursPick.push(murMesh);
  // dôme à oculus
  const dome = new THREE.SphereGeometry(r, 96, 20, 0, Math.PI * 2, 0.2, Math.PI / 2 - 0.2);
  dome.scale(1, (A.h - hMur) / r, 1);
  dome.translate(A.cx, hMur, A.cz);
  const domeMat = enduit(APPARENCE.agora.plafond, 0.9).clone();
  domeMat.side = THREE.BackSide;
  groupe.add(new THREE.Mesh(uvMonde(fusion([dome]), 2), domeMat));
  const rOculus = Math.sin(0.2) * r;
  // V5 : un puits de 0,9 m relie le bord du dôme au disque lumineux (en V4, un liseré de vide
  // apparaissait entre les deux, vu en biais depuis la nef)
  const yBord = hMur + (A.h - hMur) * Math.cos(0.2);
  const puits = new THREE.CylinderGeometry(rOculus * 1.01, rOculus * 1.01, 0.95, 48, 1, true).translate(A.cx, yBord + 0.45, A.cz);
  const puitsMat = enduit(APPARENCE.agora.plafond, 0.9).clone();
  puitsMat.side = THREE.BackSide;
  groupe.add(new THREE.Mesh(uvMonde(fusion([puits]), 2), puitsMat));
  const oculus = new THREE.Mesh(new THREE.CircleGeometry(rOculus * 1.05, 48).rotateX(Math.PI / 2).translate(A.cx, yBord + 0.9, A.cz), MAT.lumiereFroide);
  groupe.add(oculus);
  // corniche de laiton à la naissance du dôme
  groupe.add(new THREE.Mesh(new THREE.TorusGeometry(r - 0.06, 0.07, 8, 128).rotateX(Math.PI / 2).translate(A.cx, hMur, A.cz), MAT.laiton));
  // sol, occlusion
  const solA = new THREE.Mesh(uvMonde(new THREE.CircleGeometry(A.r, 96).rotateX(-Math.PI / 2).translate(A.cx, 0, A.cz)), materiauSol('agora'));
  solA.userData.sol = 'agora';
  groupe.add(solA);
  solsPick.push(solA);
  const vest = new THREE.Mesh(uvMonde(rectH(VESTIBULE.x0, VESTIBULE.z0, VESTIBULE.x1, VESTIBULE.z1, 0.0008)), materiauSol('agora'));
  vest.userData.sol = 'agora';
  groupe.add(vest);
  solsPick.push(vest);
  groupe.add(new THREE.Mesh(uvMonde(rectH(VESTIBULE.x0, VESTIBULE.z0 - 0.3, VESTIBULE.x1, VESTIBULE.z1, VESTIBULE.h, false)), enduit(APPARENCE.nef.plafond)));
  const occ = new THREE.RingGeometry(r - 0.8, r, 128, 1, ecart, Math.PI * 2 - 2 * ecart);
  // UV radiales : v = 0 contre le mur
  const p = occ.attributes.position, uv = occ.attributes.uv;
  for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getY(i)); uv.setXY(i, 0.5, (r - d) / 0.8); }
  occ.rotateX(-Math.PI / 2);
  occ.rotateY(-Math.PI / 2);   // l'ouverture de l'anneau regarde le sud (le vestibule)
  occ.translate(A.cx, 0.004, A.cz);
  const occMesh = new THREE.Mesh(occ, occlusion(0.8));
  occMesh.renderOrder = 1;
  groupe.add(occMesh);
}

/* ---------- Enseigne : lettres de laiton découpées, posées sur la pierre ----------
   En V2, les lettres étaient faites de baguettes qui se chevauchaient (rendu bricolé).
   Ici, le mot est composé dans la police du musée, puis découpé (alphaTest) dans une
   plaque de laiton ; une seconde découpe, sombre et décalée, fait l'ombre portée. */
function enseigne(texte, hauteur, sous) {
  const W = 2048, H = 420;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `500 300px ${POLICES.monument}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '58px';
  ctx.fillText(texte, W / 2 + 29, 300);
  // les déliés du Bodoni disparaîtraient au filtrage : un léger contour les épaissit
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.strokeText(texte, W / 2 + 29, 300);
  if (sous) {
    ctx.font = `600 54px ${POLICES.signe}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '30px';
    ctx.fillText(sous, W / 2 + 15, 398);
  }
  const alpha = new THREE.CanvasTexture(c);
  alpha.anisotropy = 8;
  const larg = hauteur * (W / H);
  const geo = new THREE.PlaneGeometry(larg, hauteur);
  const g = new THREE.Group();
  const laiton = new THREE.MeshStandardMaterial({ color: '#c8a464', metalness: 0.7, roughness: 0.34, alphaMap: alpha, alphaTest: 0.5, emissive: '#6a4a1c', emissiveIntensity: 0.55 });
  const ombreLettres = new THREE.MeshBasicMaterial({ color: '#000', alphaMap: alpha, transparent: true, opacity: 0.26, depthWrite: false });
  const face = new THREE.Mesh(geo, laiton);
  face.position.z = 0.06;
  const om = new THREE.Mesh(geo, ombreLettres);
  om.position.set(0.022, -0.032, 0.004);   // ombre portée courte : lettres montées à 6 cm du mur
  g.add(om, face);
  return g;
}

function construireExterieur(parvis, hall) {
  const P = ZONES.parvis, H = ZONES.hall, hFacade = 10.4, hAile = 9.4;
  const xAile = -ZONES.vivant.x0;            // bord extérieur des ailes
  const zf = H.z1 + DEMI, zF = FACADE.z;      // mur du hall / nu de la façade (1,5 m devant)
  const xN = FACADE.niche, hN = FACADE.hNiche, xH = H.x1 + DEMI;
  const pierre = pierreAppareillee([206, 194, 172]);
  const pierreNiche = pierreAppareillee([224, 216, 200], '#f4efe6');
  const soubassement = new THREE.MeshStandardMaterial({ color: '#6f6a62', map: texture('dalles', [170, 164, 154]), normalMap: relief('dalles', [170, 164, 154]), roughness: 0.75 });
  const margelle = MAT.pierreClaire;

  /* ---------- Façade : un mur de 1,5 m d'épaisseur, percé d'un portail en niche et de quatre baies ---------- */
  const faces = [], niche = [], soub = [], couronne = [];
  // baies : colonnes [x0, x1] des ouvertures (cadre compris)
  const B0 = 0.83, B1 = 7.47, demiB = 0.92;
  for (const s of [-1, 1]) {
    // colonnes pleines et allèges/linteaux des baies, de la niche au bord
    const bords = [xN, 5.9 - demiB, 5.9 + demiB, 9.15 - demiB, 9.15 + demiB, xH];
    for (let i = 0; i < bords.length - 1; i++) {
      const a = s * bords[i], b = s * bords[i + 1];
      if (i % 2 === 0) faces.push(panMur(a, zF, b, zF, 0, hFacade, 0, 1, 0));
      else {
        faces.push(panMur(a, zF, b, zF, 0, B0, 0, 1, 0), panMur(a, zF, b, zF, B1, hFacade, 0, 1, 0));
        // tableaux de la baie (épaisseur du mur jusqu'au vitrage, en retrait de 28 cm)
        const zv = zF - 0.28;
        faces.push(panMur(a, zv, a, zF, B0, B1, s, 0, 0), panMur(b, zv, b, zF, B0, B1, -s, 0, 0));
        faces.push(uvMonde(rectH(Math.min(a, b), zv, Math.max(a, b), zF, B0)), uvMonde(rectH(Math.min(a, b), zv, Math.max(a, b), zF, B1, false)));
      }
    }
    // joues extérieures du bloc de façade et murs latéraux du hall
    faces.push(panMur(s * xH, H.z0 + DEMI, s * xH, zF, 0, hFacade, s, 0, 0));
    // ailes en retrait : face avant et flanc
    faces.push(panMur(s * xH, H.z0 + DEMI, s * (xAile + DEMI), H.z0 + DEMI, 0, hAile, 0, 1, 0));
    faces.push(panMur(s * (xAile + DEMI), ZONES.nef.z0, s * (xAile + DEMI), H.z0 + DEMI, 0, hAile, s, 0, 0));
    // niche : joues
    niche.push(panMur(s * xN, zf, s * xN, zF, 0, hN, -s, 0, 0));
    // fond de niche, de part et d'autre de la porte
    niche.push(panMur(s * PORTE_ENTREE.larg / 2, zf, s * xN, zf, 0, hN, 0, 1, 0));
    // soubassement de pierre sombre, en léger débord
    soub.push(boite(xH - xN, 0.62, 0.08, s * (xN + xH) / 2, 0, zF + 0.04));
    soub.push(boite(xAile - H.x1, 0.62, 0.08, s * (xAile + H.x1 + 2 * DEMI) / 2, 0, H.z0 + DEMI + 0.04));
    // pilastres : encadrent la niche, séparent les baies, tiennent les angles
    for (const [x, w] of [[xN + 0.42, 0.84], [7.525, 0.62], [xH - 0.4, 0.8]]) faces.push(...boiteFaces(w, 9.35 - 0.62, 0.14, s * x, 0.62, zF + 0.07));
    // couronnement des ailes
    couronne.push(boite(xAile - H.x1 + 0.4, 0.34, 0.5, s * (xAile + H.x1 + 2 * DEMI) / 2, hAile, H.z0 + DEMI - 0.05));
  }
  faces.push(panMur(-xN, zF, xN, zF, hN, hFacade, 0, 1, 0));                       // au-dessus de la niche
  niche.push(panMur(-PORTE_ENTREE.larg / 2, zf, PORTE_ENTREE.larg / 2, zf, PORTE_ENTREE.h, hN, 0, 1, 0));
  niche.push(uvMonde(rectH(-xN, zf, xN, zF, hN, false)));                          // sous-face
  // frise et corniche
  faces.push(...boiteFaces(2 * xH + 0.1, 0.95, 0.12, 0, 9.35, zF + 0.06));
  couronne.push(boite(2 * xH + 0.5, 0.42, zF - zf + 0.6, 0, hFacade, (zf + zF) / 2 + 0.05));
  parvis.add(new THREE.Mesh(uvMonde(fusion(faces)), pierre));
  parvis.add(new THREE.Mesh(uvMonde(fusion(niche)), pierreNiche));
  parvis.add(new THREE.Mesh(uvMonde(fusion(soub)), soubassement));
  parvis.add(new THREE.Mesh(uvMonde(fusion(couronne)), soubassement));
  // sol de la niche : dalles de pierre claire, au ras des pavés
  parvis.add(new THREE.Mesh(uvMonde(rectH(-xN, P.z0, xN, zF, 0.003)), sol('dalles', '#ffffff', [[214, 206, 192]])));

  /* ---------- Baies allumées : le hall se devine avant que la porte s'ouvre ---------- */
  parvis.add(baiesHall(true));

  /* ---------- Enseigne au fond de la niche, emblème sur la frise ---------- */
  const mot = enseigne('RELAIS', 1.42, 'MUSÉE DES RÉUSSITES HUMAINES');
  mot.position.set(0, 6.72, zf + 0.02);
  parvis.add(mot);
  const disque = new THREE.Group();
  disque.add(new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 10, 64), MAT.laiton));
  disque.add(new THREE.Mesh(new THREE.CircleGeometry(0.66, 48, Math.PI / 2, Math.PI), MAT.laiton));
  disque.add(new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.9, 0.06), new THREE.MeshStandardMaterial({ color: '#a33b20', roughness: 0.5 })));
  disque.position.set(0, 9.82, zF + 0.16);
  disque.scale.setScalar(0.5);
  parvis.add(disque);
  // inscription gravée de part et d'autre de l'emblème
  for (const [s, mots] of [[-1, 'SCIENCES  ·  HUMAIN'], [1, 'PHILOSOPHIE  ·  2006 – 2046']]) {
    const g = inscription(mots, 6.6, 0.36);
    g.position.set(s * 4.6, 9.82, zF + 0.125);
    parvis.add(g);
  }

  /* ---------- Lumière : plafonniers de la niche, lavages de façade, kakémonos ---------- */
  const lampes = [], lavages = [];
  for (const x of [-2.2, 0, 2.2]) lampes.push(new THREE.CircleGeometry(0.11, 24).rotateX(Math.PI / 2).translate(x, hN - 0.006, (zf + zF) / 2));
  parvis.add(new THREE.Mesh(fusion(lampes), MAT.lumiereChaude));
  // lavage du fond de niche (de haut en bas) et de ses joues
  lavages.push(bandeMur(-xN + 0.05, zf, xN - 0.05, zf, 0, 1, hN - 4.2, hN, 0.03, true));
  for (const s of [-1, 1]) lavages.push(bandeMur(s * xN, zf + 0.05, s * xN, zF - 0.05, -s, 0, hN - 3.6, hN, 0.02, true));
  // projecteurs encastrés au pied de la façade : un faisceau rasant par pilastre
  for (const s of [-1, 1]) for (const x of [xN + 0.42, 7.525, xH - 0.4]) lavages.push(bandeMur(s * x - 0.75, zF + 0.15, s * x + 0.75, zF + 0.15, 0, 1, 0.62, 7.2, 0.0));
  const lav = new THREE.Mesh(fusion(lavages), gorge('#ffd49c', 0.42));
  parvis.add(lav);
  parvis.add(new THREE.Mesh(new THREE.PlaneGeometry(2 * xN, zF - P.z0 + 2.4).rotateX(-Math.PI / 2).translate(0, 0.008, (P.z0 + zF) / 2 + 1.1), lueur('#ffd9a0', 0.5)));
  // kakémonos sur les ailes
  for (const s of [-1, 1]) {
    const k = kakemono(s < 0 ? ['41', 'RÉUSSITES', 'HUMAINES'] : ['CE QUI', 'EST TRANSMIS', 'NE SE PERD PAS'], s < 0 ? '2006 → 2046' : 'LE VOYAGEUR');
    k.position.set(s * 15.15, 1.5, H.z0 + DEMI + 0.12);
    parvis.add(k);
    const l = new THREE.Mesh(bandeMur(s * 15.15 - 1.3, H.z0 + DEMI, s * 15.15 + 1.3, H.z0 + DEMI, 0, 1, 0.62, 8.6, 0.02), gorge('#ffd49c', 0.32));
    parvis.add(l);
  }

  /* ---------- Parvis : allée, bornes, bassins miroirs ---------- */
  const bornes = [], tetes = [];
  for (const [x, z] of BORNES) {
    bornes.push(cylindre(0.1, 0.11, 0.82, x, 0, z, 20));
    tetes.push(cylindre(0.101, 0.101, 0.05, x, 0.7, z, 20));
    const l = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2).translate(x, 0.009, z), lueur('#ffd59a', 0.42));
    parvis.add(l);
  }
  parvis.add(new THREE.Mesh(fusion(bornes), MAT.charbon));
  parvis.add(new THREE.Mesh(fusion(tetes), MAT.lumiereChaude));

  const marg = [], fonds = [];
  const hM = 0.46, eM = 0.36, yEau = 0.38;
  for (const b of BASSINS) {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, w = b.x1 - b.x0, d = b.z1 - b.z0;
    marg.push(boite(w, hM, eM, cx, 0, b.z0 + eM / 2), boite(w, hM, eM, cx, 0, b.z1 - eM / 2));
    marg.push(boite(eM, hM, d - 2 * eM, b.x0 + eM / 2, 0, cz), boite(eM, hM, d - 2 * eM, b.x1 - eM / 2, 0, cz));
    // nez de margelle, légèrement débordant
    marg.push(boite(w + 0.06, 0.05, eM + 0.06, cx, hM, b.z0 + eM / 2), boite(w + 0.06, 0.05, eM + 0.06, cx, hM, b.z1 - eM / 2));
    marg.push(boite(eM + 0.06, 0.05, d - 2 * eM - 0.06, b.x0 + eM / 2, hM, cz), boite(eM + 0.06, 0.05, d - 2 * eM - 0.06, b.x1 - eM / 2, hM, cz));
    fonds.push(new THREE.PlaneGeometry(w - 2 * eM, d - 2 * eM).translate(cx, -cz, 0));   // plan local XY (miroir)
  }
  parvis.add(new THREE.Mesh(uvMonde(fusion(marg)), margelle));
  const eau = new Reflector(fusion(fonds), { textureWidth: 1024, textureHeight: 1024, color: '#8a939b', clipBias: 0.002 });
  eau.rotation.x = -Math.PI / 2;
  eau.position.y = yEau;
  eau.name = 'bassins';
  parvis.add(eau);

  /* ---------- Bords du parvis : parapets, jardinières, emmarchement et rampes ---------- */
  const parapets = [];
  for (const s of [-1, 1]) {
    parapets.push(boite(0.32, 0.5, P.z1 + 0.4 - zF, s * (P.x1 + 0.16), 0, (zF + P.z1 + 0.4) / 2));
    // jardinière basse entre la façade et le parapet
    parapets.push(boite(P.x1 + 0.32 - xH, 0.55, 0.5, s * (xH + P.x1 + 0.32) / 2, 0, P.z0 - 0.25));
  }
  parvis.add(new THREE.Mesh(uvMonde(fusion(parapets)), margelle));
  const marches = [], nez = [];
  const nM = 5, hMa = 0.16, gM = 0.48, zM = P.z1, yBas = -nM * hMa;
  for (let k = 1; k < nM; k++) {
    marches.push(boite(14.4, (nM - k) * hMa, gM, 0, yBas, zM + gM * (k - 0.5)));
    nez.push(boite(14.4, 0.012, 0.03, 0, yBas + (nM - k) * hMa - 0.006, zM + gM * (k - 1) + 0.015));
  }
  parvis.add(new THREE.Mesh(uvMonde(fusion(marches)), margelle));
  parvis.add(new THREE.Mesh(fusion(nez), MAT.laitonBrosse));
  // rampes latérales à 5 % (accessibles), entre limons de pierre
  const rampes = [], limons = [];
  const L = -yBas / 0.05;
  for (const s of [-1, 1]) {
    rampes.push(prisme(s * 7.4, s * (P.x1 + 0.0), zM, zM + L, yBas, 0, yBas));
    limons.push(prisme(s * 7.2, s * 7.6, zM, zM + L, yBas, 0.9, yBas + 0.9));
    limons.push(prisme(s * P.x1, s * (P.x1 + 0.4), zM, zM + L, yBas, 0.9, yBas + 0.9));
  }
  parvis.add(new THREE.Mesh(uvMonde(fusion(rampes)), sol('paves', '#ffffff')));
  parvis.add(new THREE.Mesh(uvMonde(fusion(limons)), margelle));

  /* ---------- Jardins latéraux, esplanade basse, canal ---------- */
  const pelouse = new THREE.MeshStandardMaterial({ color: '#ffffff', map: texture('pelouse'), roughness: 1 });
  const jardins = [];
  for (const s of [-1, 1]) {
    jardins.push(rectH(s > 0 ? P.x1 + 0.32 : -90, -70, s > 0 ? 90 : -P.x1 - 0.32, P.z1 + 0.4, -0.004));
    jardins.push(rectH(s > 0 ? xH : -P.x1 - 0.32, -70, s > 0 ? P.x1 + 0.32 : -xH, P.z0 - 0.5, -0.004));
  }
  parvis.add(new THREE.Mesh(uvMonde(fusion(jardins)), pelouse));
  // allées de gravier qui longent les ailes
  const gravier = [];
  for (const s of [-1, 1]) gravier.push(rectH(s > 0 ? xAile + DEMI : -xAile - DEMI - 2.4, -40, s > 0 ? xAile + DEMI + 2.4 : -xAile - DEMI, P.z1 + 0.4, 0.002));
  parvis.add(new THREE.Mesh(uvMonde(fusion(gravier)), new THREE.MeshStandardMaterial({ color: '#ffffff', map: texture('gravier'), roughness: 0.95 })));
  // mur de soutènement entre les jardins et l'esplanade basse
  const soutien = [];
  for (const s of [-1, 1]) soutien.push(panMur(s * (P.x1 + 0.4), P.z1 + 0.4, s * 90, P.z1 + 0.4, yBas - 0.06, 0, 0, 1, 0));
  parvis.add(new THREE.Mesh(uvMonde(fusion(soutien)), margelle));
  // esplanade basse
  const esp = new THREE.Mesh(uvMonde(rectH(-90, P.z1, 90, 150, yBas)), sol('dalles', '#ffffff', [[150, 146, 138]]));
  parvis.add(esp);
  // canal dans l'axe, en contrebas
  const zC0 = P.z1 + 9, zC1 = P.z1 + 58;
  const canal = [boite(3.6, 0.32, 0.3, 0, yBas, zC0 + 0.15), boite(3.6, 0.32, 0.3, 0, yBas, zC1 - 0.15)];
  for (const s of [-1, 1]) canal.push(boite(0.3, 0.32, zC1 - zC0, s * 1.65, yBas, (zC0 + zC1) / 2));
  parvis.add(new THREE.Mesh(uvMonde(fusion(canal)), margelle));
  parvis.add(new THREE.Mesh(rectH(-1.5, zC0 + 0.3, 1.5, zC1 - 0.3, yBas + 0.24), new THREE.MeshStandardMaterial({ color: '#0e1316', roughness: 0.03, metalness: 0.3, envMapIntensity: 1.6 })));

  /* ---------- Arbres : deux appels de dessin pour tout le domaine ---------- */
  const pieds = [];
  const al = alea(77);
  for (const s of [-1, 1]) {
    // V5 : trois essences. Jardins : tilleuls ronds devant, charmes fastigiés derrière ;
    // charmes aussi le long des ailes ; allée de platanes sur l'esplanade.
    for (let z = -16; z <= 36; z += 6.5) for (const x of [24, 30.5]) pieds.push([s * (x + (al() - 0.5) * 2), z + (al() - 0.5) * 2, 0, 0.9 + al() * 0.3, x === 24 ? 'tilleul' : 'charme']);
    for (const z of [20.2, 24.4]) pieds.push([s * 18.4, z, 0, 0.72, 'charme']);
    for (let z = P.z1 + 18; z <= 140; z += 7) for (const x of [9, 14.5]) pieds.push([s * x, z, yBas, 0.85 + al() * 0.2, 'platane']);
  }
  parvis.add(foret(pieds));
  // lueurs au pied des arbres proches (projecteurs enterrés)
  const pieds2 = pieds.filter(([x, z]) => Math.abs(z - 30) < 22 && Math.abs(x) < 26);
  const flaques = pieds2.map(([x, z, y]) => new THREE.PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2).translate(x, y + 0.01, z));
  if (flaques.length) parvis.add(new THREE.Mesh(fusion(flaques), lueur('#ffcf8a', 0.3)));

  /* ---------- Sol lointain, ligne d'horizon, ciel ---------- */
  parvis.add(new THREE.Mesh(new THREE.CircleGeometry(400, 48).rotateX(-Math.PI / 2).translate(0, yBas - 0.08, 20), new THREE.MeshStandardMaterial({ color: '#20261f', roughness: 1 })));
  const horizon = new THREE.Mesh(new THREE.CylinderGeometry(160, 160, 26, 96, 1, true).translate(0, 9, 0), new THREE.MeshBasicMaterial({ map: texture('horizon'), transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  horizon.renderOrder = -1;
  parvis.add(horizon);
  // V5 : ciel peint, nuages mobiles (nature.js)
  parvis.add(cielPeint(170));
  return hall;
}

/** Les six faces d'une boîte posée, sans le dessous (pilastres, frises) */
function boiteFaces(w, h, d, x, y, z) {
  const g = boite(w, h, d, x, y, z);
  return [g];
}

/** Prisme en pente : largeur [xa, xb], longueur [z0, z1], dessus de y0 (en z0) à y1 (en z1), fond à yFond */
function prisme(xa, xb, z0, z1, yFond, y0, y1) {
  const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
  const g = new THREE.BoxGeometry(x1 - x0, 1, z1 - z0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) + (z0 + z1) / 2, t = (z - z0) / (z1 - z0);
    p.setX(i, p.getX(i) + (x0 + x1) / 2);
    p.setZ(i, z);
    p.setY(i, p.getY(i) > 0 ? y0 + (y1 - y0) * t : yFond);
  }
  g.computeVertexNormals();
  return g;
}

/** Inscription gravée dans la pierre (lettres plus sombres, sans relief) */
function inscription(texte, largeur, hauteur) {
  const W = 2048, Hh = Math.round(W * (hauteur / largeur));
  const c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `500 ${Math.round(Hh * 0.62)}px ${POLICES.monument}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(Hh * 0.28)}px`;
  ctx.fillText(texte, W / 2, Hh * 0.55);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Hh * 0.02; ctx.strokeText(texte, W / 2, Hh * 0.55);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(largeur, hauteur), new THREE.MeshStandardMaterial({ color: '#4a4035', alphaMap: t, transparent: true, opacity: 0.75, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  return m;
}

/** Kakémono d'exposition suspendu à une tringle de laiton */
function kakemono(lignes, pied) {
  const W = 512, Hh = 2048;
  const c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a33b20'; ctx.fillRect(0, 0, W, Hh);
  ctx.fillStyle = '#f6f3ee'; ctx.textAlign = 'left';
  ctx.font = `600 34px ${POLICES.signe}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '9px';
  ctx.fillText('RELAIS', 52, 110);
  ctx.fillRect(52, 136, 60, 3);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  let y = 900;
  const grand = lignes[0].length <= 3;
  lignes.forEach((l, i) => {
    const t = i === 0 && grand ? 400 : 92;
    ctx.font = `${i === 0 && grand ? 500 : 600} ${t}px ${POLICES.monument}`;
    let taille = t;
    while (ctx.measureText(l).width > W - 100 && taille > 30) { taille -= 4; ctx.font = `600 ${taille}px ${POLICES.monument}`; }
    ctx.fillText(l, 46, y);
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(2, taille * 0.025); ctx.strokeText(l, 46, y);
    y += i === 0 && grand ? 130 : taille * 1.1;
  });
  ctx.font = `600 30px ${POLICES.signe}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '8px';
  ctx.fillText(pied, 52, Hh - 110);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const g = new THREE.Group();
  const w = 1.8, h = 7.0;
  const toile = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide }));
  g.add(toile);
  const tringle = (y) => new THREE.CylinderGeometry(0.022, 0.022, w + 0.16, 10).rotateZ(Math.PI / 2).translate(0, y, 0.02);
  g.add(new THREE.Mesh(fusion([tringle(h + 0.02), tringle(-0.02)]), MAT.laiton));
  return g;
}
