/* =========================================================
   RELAIS — matériaux
   Peu de programmes de shader, toujours les mêmes : on évite les
   recompilations en cours de visite (saccades).
   - Architecture : MeshStandardMaterial
   - Sculptures : MeshPhysicalMaterial avec un léger vernis partout,
     pour que le passage plâtre → matière ne change jamais de shader.
   ========================================================= */

import * as THREE from 'three';
import { texture, relief } from './textures.js';

const cache = new Map();
const memo = (cle, f) => { if (!cache.has(cle)) cache.set(cle, f()); return cache.get(cle); };

/* ---------- Architecture ----------
   V4 : chaque matière de construction a sa normal map (textures.js, relief()) ;
   l'ancien « bumpMap = carte de couleur » faisait des faux creux partout où la couleur variait. */
export function enduit(couleur, rugosite = 0.92) {
  return memo(`enduit${couleur}${rugosite}`, () => new THREE.MeshStandardMaterial({
    color: couleur, map: texture('enduit'), normalMap: relief('enduit'), normalScale: new THREE.Vector2(0.55, 0.55), roughness: rugosite, metalness: 0,
  }));
}

const RUGOSITE_SOL = { nuit: 0.3, terrazzo: 0.32, beton: 0.48, paves: 0.82, parquet: 0.5, dalles: 0.52 };
export function sol(type, couleur = '#ffffff', params = []) {
  return memo(`sol${type}${couleur}${JSON.stringify(params)}`, () => {
    const m = new THREE.MeshStandardMaterial({ color: couleur, map: texture(type, ...params), roughness: RUGOSITE_SOL[type] ?? 0.55, metalness: 0 });
    const n = relief(type, ...params);
    if (n) { m.normalMap = n; m.normalScale.set(0.8, 0.8); }
    return m;
  });
}

/** Pierre de façade appareillée à refends */
export function pierreAppareillee(base = [206, 194, 172], couleur = '#ffffff') {
  return memo(`appareil${base}${couleur}`, () => new THREE.MeshStandardMaterial({
    color: couleur, map: texture('appareil', base), normalMap: relief('appareil', base), normalScale: new THREE.Vector2(1, 1), roughness: 0.82, metalness: 0,
  }));
}

export const MAT = {
  get laiton() { return memo('laiton', () => new THREE.MeshStandardMaterial({ color: '#c09a5b', metalness: 1, roughness: 0.32 })); },
  get laitonBrosse() { return memo('laitonBrosse', () => new THREE.MeshStandardMaterial({ color: '#b08d57', metalness: 1, roughness: 0.42 })); },
  get bronzeSombre() { return memo('bronzeSombre', () => new THREE.MeshStandardMaterial({ color: '#3b3128', metalness: 0.85, roughness: 0.45 })); },
  get graphite() { return memo('graphite', () => new THREE.MeshStandardMaterial({ color: '#2a2926', metalness: 0.2, roughness: 0.6 })); },
  get charbon() { return memo('charbon', () => new THREE.MeshStandardMaterial({ color: '#1e1d1b', metalness: 0.1, roughness: 0.7 })); },
  /* joint creux : l'ombre au pied des murs et des socles (un noir mat qui ne reçoit presque rien) */
  get jointCreux() { return memo('jointCreux', () => new THREE.MeshBasicMaterial({ color: '#0d0c0b' })); },
  get chene() { return memo('chene', () => new THREE.MeshStandardMaterial({ color: '#a87c50', map: texture('parquet', [200, 160, 115]), normalMap: relief('parquet', [200, 160, 115]), roughness: 0.55 })); },
  get noyer() { return memo('noyer', () => new THREE.MeshStandardMaterial({ color: '#5a3d27', roughness: 0.48 })); },
  get pierreClaire() { return memo('pierreClaire', () => new THREE.MeshStandardMaterial({ color: '#e7e1d5', map: texture('dalles', [222, 214, 200]), normalMap: relief('dalles', [222, 214, 200]), roughness: 0.7 })); },
  get socle() { return memo('socle', () => new THREE.MeshStandardMaterial({ color: '#efebe3', map: texture('enduit'), normalMap: relief('enduit'), normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.62 })); },
  get socleSombre() { return memo('socleSombre', () => new THREE.MeshStandardMaterial({ color: '#262935', roughness: 0.45, metalness: 0.1 })); },
  get verreClair() { return memo('verreClair', () => new THREE.MeshStandardMaterial({ color: '#dfe9ec', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false })); },
  /* verre de vitrine : presque invisible de face, des reflets francs en incidence rasante */
  get vitrine() { return memo('vitrine', () => new THREE.MeshPhysicalMaterial({ color: '#f4f8f8', roughness: 0.02, metalness: 0, transparent: true, opacity: 0.1, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false, side: THREE.DoubleSide })); },
  get passePartout() { return memo('passePartout', () => new THREE.MeshStandardMaterial({ color: '#f6f3ee', roughness: 0.95 })); },
  get lumiere() { return memo('lumiere', () => new THREE.MeshBasicMaterial({ color: '#fff6e6' })); },
  get lumiereChaude() { return memo('lumiereChaude', () => new THREE.MeshBasicMaterial({ color: '#ffe2b8', toneMapped: false })); },
  get lumiereFroide() { return memo('lumiereFroide', () => new THREE.MeshBasicMaterial({ color: '#eef4ff' })); },
  get invisible() { return memo('invisible', () => new THREE.MeshBasicMaterial({ visible: false })); },
};

/** Décalque additif (lueur au sol, sur les murs) */
export function lueur(couleur = '#ffe9c4', opacite = 0.5) {
  return memo(`lueur${couleur}${opacite}`, () => new THREE.MeshBasicMaterial({
    map: texture('halo'), color: couleur, transparent: true, opacity: opacite,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
}

/** Ombre de contact (assombrit le sol sous les objets) */
export function ombre(opacite = 0.75) {
  return memo(`ombre${opacite}`, () => new THREE.MeshBasicMaterial({
    map: texture('ombre'), color: '#000', transparent: true, opacity: opacite, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
}

/** Occlusion le long des arêtes mur / sol / plafond */
export function occlusion(opacite = 1) {
  return memo(`occ${opacite}`, () => new THREE.MeshBasicMaterial({
    map: texture('occlusion'), color: '#000', transparent: true, opacity: opacite, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  }));
}

export function faisceau(couleur = '#fff4dc', opacite = 0.08) {
  return memo(`fais${couleur}${opacite}`, () => new THREE.MeshBasicMaterial({
    map: texture('faisceau'), color: couleur, transparent: true, opacity: opacite,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }));
}

/* ---------- Sculptures : plâtre → matière ---------- */
export const MATIERES = {
  platre:    { couleur: '#e2dcd0', metal: 0, rugosite: 0.9, vernis: 0.02, opacite: 1 },
  bronze:    { couleur: '#a77d4b', metal: 1, rugosite: 0.36, vernis: 0.02, opacite: 1 },
  cuivre:    { couleur: '#c47b52', metal: 1, rugosite: 0.3, vernis: 0.02, opacite: 1 },
  or:        { couleur: '#e0b354', metal: 1, rugosite: 0.22, vernis: 0.02, opacite: 1 },
  laiton:    { couleur: '#c9a663', metal: 1, rugosite: 0.28, vernis: 0.02, opacite: 1 },
  acier:     { couleur: '#c3c7cc', metal: 1, rugosite: 0.26, vernis: 0.02, opacite: 1 },
  ceramique: { couleur: '#f3f0ea', metal: 0, rugosite: 0.22, vernis: 0.7, opacite: 1 },
  verre:     { couleur: '#9cc3d2', metal: 0, rugosite: 0.04, vernis: 1, opacite: 0.5 },
  laque:     { couleur: '#b3261e', metal: 0, rugosite: 0.25, vernis: 1, opacite: 1 },
  pierre:    { couleur: '#d8d2c6', metal: 0, rugosite: 0.8, vernis: 0.02, opacite: 1 },
};

export function cibleMatiere(matiere, teinte) {
  const base = MATIERES[matiere] || MATIERES.bronze;
  return { ...base, couleur: teinte || base.couleur };
}

/** Matériau de sculpture, transparent dès le départ si la cible est le verre (pas de recompilation) */
export function materiauSculpture(matiere) {
  const p = MATIERES.platre;
  const m = new THREE.MeshPhysicalMaterial({
    color: p.couleur, metalness: p.metal, roughness: p.rugosite,
    clearcoat: p.vernis, clearcoatRoughness: 0.2,
    transparent: matiere === 'verre', opacity: 1,
    emissive: '#000000', side: THREE.FrontSide,
    // V4 : la sculpture prend peu de lumière ambiante ; c'est le projecteur qui la modèle
    envMapIntensity: 0.4,
  });
  return m;
}

const cA = new THREE.Color(), cB = new THREE.Color();
/** Interpole un matériau de sculpture entre le plâtre (t = 0) et sa matière (t = 1) */
export function melanger(m, cible, t) {
  const p = MATIERES.platre;
  cA.set(p.couleur); cB.set(cible.couleur);
  m.color.copy(cA).lerp(cB, t);
  m.metalness = p.metal + (cible.metal - p.metal) * t;
  m.roughness = p.rugosite + (cible.rugosite - p.rugosite) * t;
  m.clearcoat = p.vernis + (cible.vernis - p.vernis) * t;
  m.opacity = 1 + (cible.opacite - 1) * t;
}
