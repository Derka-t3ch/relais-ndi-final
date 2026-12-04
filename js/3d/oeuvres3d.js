/* =========================================================
   RELAIS — œuvres en 3D
   Socle + sculpture (plâtre tant que le savoir n'est pas reçu) + stèle
   (planche ou image, année, titre) + lumière scénographique.
   ========================================================= */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { creerForme } from './formes.js';
import { texturePanneau, texteTexture } from './textures.js';
import { MAT, lueur, ombre, faisceau, materiauSculpture, cibleMatiere, melanger } from './materiaux.js';
import { fusion, boite } from './outils3d.js';
import { POLICES } from '../visuels.js';

const HAUT_SOCLE = 0.92;
const JOINT = 0.04;          // retrait d'ombre au pied du socle : il semble posé sur un fil d'ombre
/* Projecteurs (V4) : ils pendent d'un rail tiré au-dessus de l'allée, à RECUL_PROJ mètres devant
   la rangée de socles, et visent la sculpture en biais. Une vraie lumière (le jeu de projecteurs
   de musee.js) prend leur place à l'approche ; de loin, le faisceau dessiné suffit. */
export const RECUL_PROJ = 1.9;
/* Cimaise mobile : le centre de la planche est à 1,52 m, comme on accroche dans les musées */
const Y_PLANCHE = 1.52, W_PLANCHE = 0.98, H_PLANCHE = 1.01;

/* Géométries partagées (créées une fois) */
let G = null;
function geos() {
  if (G) return G;
  const cadre = (w, h, e, p, y) => fusion([
    boite(w + 2 * e, e, p, 0, y - h / 2 - e, 0), boite(w + 2 * e, e, p, 0, y + h / 2, 0),
    boite(e, h, p, -w / 2 - e / 2, y - h / 2, 0), boite(e, h, p, w / 2 + e / 2, y - h / 2, 0),
  ]);
  G = {
    socle: (() => { const g = new RoundedBoxGeometry(0.62, HAUT_SOCLE - JOINT, 0.62, 2, 0.012); g.translate(0, JOINT + (HAUT_SOCLE - JOINT) / 2, 0); return g; })(),
    jointSocle: boite(0.54, JOINT, 0.54, 0, 0, 0),
    socleCle: (() => { const g = new THREE.CylinderGeometry(0.64, 0.64, HAUT_SOCLE - JOINT, 64); g.translate(0, JOINT + (HAUT_SOCLE - JOINT) / 2, 0); return g; })(),
    jointCle: (() => { const g = new THREE.CylinderGeometry(0.58, 0.58, JOINT, 48); g.translate(0, JOINT / 2, 0); return g; })(),
    bagueCle: (() => { const g = new THREE.CylinderGeometry(0.645, 0.645, 0.035, 64, 1, true); g.translate(0, HAUT_SOCLE - 0.05, 0); return g; })(),
    // vitrine des pièces maîtresses : cylindre de verre, couvercle, bagues de laiton
    vitrine: fusion([new THREE.CylinderGeometry(0.6, 0.6, 1.36, 64, 1, true).translate(0, HAUT_SOCLE + 0.68, 0), new THREE.CircleGeometry(0.6, 64).rotateX(-Math.PI / 2).translate(0, HAUT_SOCLE + 1.36, 0)]),
    baguesVitrine: fusion([new THREE.TorusGeometry(0.605, 0.012, 6, 64).rotateX(Math.PI / 2).translate(0, HAUT_SOCLE + 0.006, 0), new THREE.TorusGeometry(0.605, 0.016, 6, 64).rotateX(Math.PI / 2).translate(0, HAUT_SOCLE + 1.36, 0)]),
    anneauSol: (() => { const g = new THREE.RingGeometry(0.98, 1.02, 64); g.rotateX(-Math.PI / 2); g.translate(0, 0.004, 0); return g; })(),
    // ligne de distance : un carré de laiton incrusté au sol, à 40 cm du socle
    distance: (() => { const L = 1.42, e = 0.022, h = 0.006; return fusion([boite(L, h, e, 0, 0, -L / 2), boite(L, h, e, 0, 0, L / 2), boite(e, h, L, -L / 2, 0, 0), boite(e, h, L, L / 2, 0, 0)]); })(),
    flaque: (() => { const g = new THREE.PlaneGeometry(3.0, 3.0); g.rotateX(-Math.PI / 2); g.translate(0, 0.006, 0); return g; })(),
    ombre: (() => { const g = new THREE.PlaneGeometry(1.35, 1.35); g.rotateX(-Math.PI / 2); g.translate(0, 0.007, 0); return g; })(),
    // cimaise : panneau de 1,5 × 2,4 m sur joint d'ombre, filet de laiton en tête
    corpsStele: fusion([boite(1.5, 2.36, 0.1, 0, JOINT, 0)]),
    jointStele: boite(1.4, JOINT, 0.07, 0, 0, 0),
    filetStele: boite(1.5, 0.014, 0.104, 0, JOINT + 2.36, 0),
    cadre: cadre(W_PLANCHE, H_PLANCHE, 0.05, 0.05, Y_PLANCHE).translate(0, 0, 0.075),
    filetCadre: cadre(W_PLANCHE, H_PLANCHE, 0.008, 0.054, Y_PLANCHE).translate(0, 0, 0.076),
    planche: new THREE.PlaneGeometry(W_PLANCHE, H_PLANCHE).translate(0, Y_PLANCHE, 0.0505 + 0.03),
    plaque: (() => { const g = new THREE.PlaneGeometry(0.34, 0.085); g.rotateX(-0.35); g.translate(0, HAUT_SOCLE - 0.1, 0.316); return g; })(),
    impact: (() => { const g = new THREE.CylinderGeometry(0.6, 0.6, 2.1, 12); g.translate(0, 1.05, 0); return g; })(),
    impactStele: (() => { const g = new THREE.BoxGeometry(1.5, 2.5, 0.3); g.translate(0, 1.25, 0); return g; })(),
    // projecteur : corps cylindrique (axe -y = sens du faisceau), lentille, étrier
    projecteur: fusion([new THREE.CylinderGeometry(0.07, 0.085, 0.26, 20), new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20).translate(0, 0.13, 0)]),
    lentille: new THREE.CircleGeometry(0.066, 20).rotateX(Math.PI / 2).translate(0, -0.131, 0),
  };
  return G;
}

const matStele = new Map();
function materiauxStele(accent, sombre) {
  const cle = accent + sombre;
  if (!matStele.has(cle)) {
    const c = new THREE.Color(accent);
    if (sombre) c.multiplyScalar(0.36); else c.lerp(new THREE.Color('#1e1d1b'), 0.18);
    matStele.set(cle, new THREE.MeshStandardMaterial({ color: c, roughness: 0.86, metalness: 0 }));
  }
  return matStele.get(cle);
}

function texturePlaque(o, salle) {
  return texteTexture({
    w: 512, h: 128, fond: '#b39465', aligne: 'center', vertical: 'centre', marge: 10,
    lignes: [{ t: `${salle.numero}.${o.rang}  ·  ${o.annee}`, taille: 54, police: 'monument', poids: 600, espace: 4, couleur: '#2a2116' }],
  });
}

const _y = new THREE.Vector3(0, -1, 0);
/** Oriente une géométrie (axe -y) de a vers b */
function orienter(mesh, a, b) {
  const d = b.clone().sub(a).normalize();
  mesh.quaternion.setFromUnitVectors(_y, d);
  mesh.position.copy(a);
}

/**
 * Construit une œuvre complète.
 * place : { x, z, angle, panneau:{x,z,angle} } ; options : { plafond, sombre }
 */
export function construireOeuvre(o, place, salle, { plafond = 6, sombre = false, transmis = false } = {}) {
  const g = geos();
  const groupe = new THREE.Group();
  groupe.name = `oeuvre-${o.id}`;

  // --- socle et sculpture (repère local : face vers +z)
  const pied = new THREE.Group();
  pied.position.set(place.x, 0, place.z);
  pied.rotation.y = place.angle;
  groupe.add(pied);

  const matSocle = sombre ? MAT.socleSombre : MAT.socle;
  const socle = new THREE.Mesh(o.cle ? g.socleCle : g.socle, matSocle);
  socle.castShadow = socle.receiveShadow = true;
  pied.add(socle);
  pied.add(new THREE.Mesh(o.cle ? g.jointCle : g.jointSocle, MAT.jointCreux));
  if (o.cle) {
    pied.add(new THREE.Mesh(g.bagueCle, MAT.laiton));
    const v = new THREE.Mesh(g.vitrine, MAT.vitrine);
    v.renderOrder = 2;
    pied.add(v);
    pied.add(new THREE.Mesh(g.baguesVitrine, MAT.laiton));
  }

  const materiau = materiauSculpture(o.matiere);
  const cible = cibleMatiere(o.matiere, o.teinte);
  const geo = creerForme(o.forme, o.cle ? { h: 1.08, l: 0.98 } : { h: 0.9, l: 0.82 });
  const sculpture = new THREE.Mesh(geo, materiau);
  sculpture.position.y = HAUT_SOCLE;
  sculpture.castShadow = true;
  sculpture.userData.dynamique = true;   // matière qui change, rotation des pièces maîtresses
  sculpture.receiveShadow = true;
  pied.add(sculpture);

  const plaque = new THREE.Mesh(g.plaque, new THREE.MeshStandardMaterial({ map: texturePlaque(o, salle), metalness: 0.6, roughness: 0.35 }));
  if (o.cle) plaque.position.set(0, 0, 0.33);   // socle rond, plus profond
  pied.add(plaque);

  // --- au sol : flaque de lumière, ombre de contact, ligne de distance (ou anneau des pièces maîtresses)
  const flaque = new THREE.Mesh(g.flaque, lueur(sombre ? '#b9c4ff' : '#ffe2b0', sombre ? 0.16 : 0.1));
  flaque.position.set(place.x, 0, place.z);
  groupe.add(flaque);
  const om = new THREE.Mesh(g.ombre, ombre(0.8));
  om.position.set(place.x, 0, place.z);
  om.scale.setScalar(o.cle ? 1.25 : 1);
  groupe.add(om);
  const borne = new THREE.Mesh(o.cle ? g.anneauSol : g.distance, MAT.laitonBrosse);
  borne.position.set(place.x, 0, place.z);
  borne.rotation.y = place.angle;
  groupe.add(borne);

  // --- projecteur : pend du rail au-dessus de l'allée et vise la sculpture
  const fx = Math.sin(place.angle), fz = Math.cos(place.angle);
  const yRail = plafond - 0.065;
  const pos = new THREE.Vector3(place.x + fx * RECUL_PROJ, plafond - 0.42, place.z + fz * RECUL_PROJ);
  // visée au pied de la sculpture, un peu en avant : la tache couvre l'œuvre, le socle et le sol devant
  const vise = new THREE.Vector3(place.x + fx * 0.25, HAUT_SOCLE * 0.55, place.z + fz * 0.25);
  const proj = new THREE.Mesh(g.projecteur, sombre ? MAT.bronzeSombre : MAT.charbon);
  orienter(proj, pos, vise);
  groupe.add(proj);
  const lentille = new THREE.Mesh(g.lentille, MAT.lumiereChaude);
  orienter(lentille, pos, vise);
  groupe.add(lentille);
  const tige = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, yRail - pos.y, 6).translate(0, (yRail + pos.y) / 2, 0), MAT.charbon);
  tige.position.set(pos.x, 0, pos.z);
  groupe.add(tige);
  // faisceau dessiné (discret : la vraie lumière le relaie de près)
  const L = pos.distanceTo(vise) + 0.6;
  const coneGeo = new THREE.CylinderGeometry(0.07, o.cle ? 0.8 : 0.6, L, 32, 1, true).translate(0, -L / 2 - 0.14, 0);
  const cone = new THREE.Mesh(coneGeo, faisceau(sombre ? '#cfd8ff' : '#fff1d6', o.cle ? 0.06 : 0.035));
  orienter(cone, pos, vise);
  groupe.add(cone);

  // --- cimaise : panneau, joint d'ombre, filet de laiton, planche encadrée à hauteur d'œil
  const stele = new THREE.Group();
  stele.position.set(place.panneau.x, 0, place.panneau.z);
  stele.rotation.y = place.panneau.angle;
  const mCorps = materiauxStele(salle.accent, sombre);
  const corps = new THREE.Mesh(g.corpsStele, mCorps);
  corps.receiveShadow = true;
  stele.add(corps);
  stele.add(new THREE.Mesh(g.jointStele, MAT.jointCreux));
  stele.add(new THREE.Mesh(g.filetStele, MAT.laiton));
  stele.add(new THREE.Mesh(g.cadre, o.cle ? MAT.laiton : (sombre ? MAT.bronzeSombre : MAT.noyer)));
  stele.add(new THREE.Mesh(g.filetCadre, MAT.laitonBrosse));
  const tex = texturePanneau(o, salle);
  stele.add(new THREE.Mesh(g.planche, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0 })));
  // lavage de lumière sur la planche
  const lavage = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), lueur(sombre ? '#aab8ff' : '#fff0d0', sombre ? 0.12 : 0.08));
  lavage.position.set(0, Y_PLANCHE, 0.083);
  stele.add(lavage);
  groupe.add(stele);

  // --- volumes de sélection (invisibles)
  const cibles = [];
  const i1 = new THREE.Mesh(g.impact, MAT.invisible);
  i1.position.set(place.x, 0, place.z);
  const i2 = new THREE.Mesh(g.impactStele, MAT.invisible);
  i2.position.set(place.panneau.x, 0, place.panneau.z);
  i2.rotation.y = place.panneau.angle;
  for (const m of [i1, i2]) { m.userData = { oeuvre: o.id }; groupe.add(m); cibles.push(m); }

  const res = {
    id: o.id, groupe, sculpture, materiau, cible, cibles, flaque, cone, cle: !!o.cle, salle: salle.id,
    lumiere: { pos, vise, x: place.x, z: place.z },
    t: transmis ? 1 : 0, tCible: transmis ? 1 : 0, pulse: 0,
    accent: new THREE.Color(salle.accent),
    maj() { melanger(materiau, cible, this.t); },
  };
  melanger(materiau, cible, res.t);
  return res;
}

/* ---------- Pupitre de la question ---------- */
export function construirePupitre(salle, place, { sombre = false, scelle = false } = {}) {
  const groupe = new THREE.Group();
  groupe.position.set(place.x, 0, place.z);
  groupe.rotation.y = place.angle;
  const mat = sombre ? MAT.socleSombre : MAT.noyer;
  groupe.add(new THREE.Mesh(fusion([boite(0.16, 0.98, 0.16, 0, 0, 0), boite(0.5, 0.04, 0.4, 0, 0, 0)]), mat));
  const tablette = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.035, 0.46), mat);
  tablette.position.set(0, 1.02, 0.02);
  tablette.rotation.x = 0.42;
  groupe.add(tablette);
  const tex = texteTexture({
    w: 512, h: 340, fond: '#f1ede4', marge: 30, vertical: 'centre', aligne: 'center',
    lignes: [
      { t: 'LA QUESTION DU VOYAGEUR', taille: 22, police: 'mono', poids: 700, espace: 4, couleur: salle.accent },
      { t: salle.question, taille: 40, police: 'serif', style: 'italic', poids: 500, couleur: '#1c1a17', avant: 18, couper: true },
      { t: 'Répondre pour sceller la salle', taille: 20, police: 'sans', poids: 600, couleur: '#57534c', avant: 16 },
    ],
  });
  const feuille = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.385), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  feuille.position.set(0, 1.042, 0.024);
  feuille.rotation.x = -Math.PI / 2 + 0.42;
  groupe.add(feuille);
  // sceau de laiton : s'illumine quand la salle est scellée
  const sceauMat = new THREE.MeshStandardMaterial({ color: '#8c7a5c', metalness: 1, roughness: 0.4, emissive: new THREE.Color(salle.accent), emissiveIntensity: 0 });
  const sceau = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 32), sceauMat);
  sceau.position.set(0.24, 1.05, -0.12);
  sceau.rotation.x = 0.42;
  groupe.add(sceau);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), lueur(salle.accent, 0.0));
  halo.material = halo.material.clone();
  halo.position.y = 0.008;
  groupe.add(halo);
  const omb = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), ombre(0.7));
  omb.position.y = 0.007;
  groupe.add(omb);
  const impact = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.6, 10).translate(0, 0.8, 0), MAT.invisible);
  impact.userData = { pupitre: salle.id };
  groupe.add(impact);
  const res = {
    groupe, cibles: [impact],
    sceller(oui) {
      sceauMat.color.set(oui ? '#d9b46a' : '#8c7a5c');
      sceauMat.emissiveIntensity = oui ? 0.55 : 0;
      halo.material.opacity = oui ? 0.35 : 0;
    },
  };
  res.sceller(scelle);
  return res;
}

/* ---------- Socle central de l'Agora : le témoin ---------- */
export function construireSocleFinal(place, final) {
  const groupe = new THREE.Group();
  groupe.userData.dynamique = true;
  groupe.position.set(place.x, 0, place.z);
  const pierre = new THREE.MeshStandardMaterial({ color: '#d9d4cb', roughness: 0.6 });
  groupe.add(new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.82, 1.0, 64).translate(0, 0.5, 0), pierre));
  groupe.add(new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.018, 8, 96).rotateX(Math.PI / 2).translate(0, 1.0, 0), MAT.laiton));
  // plateau gravé (texture du message)
  const toile = document.createElement('canvas');
  toile.width = toile.height = 512;
  const tex = new THREE.CanvasTexture(toile);
  tex.colorSpace = THREE.SRGBColorSpace;
  const plateau = new THREE.Mesh(new THREE.CircleGeometry(0.74, 64).rotateX(-Math.PI / 2).translate(0, 1.003, 0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.3 }));
  groupe.add(plateau);
  // le témoin : un bâton de relais en laiton, suspendu au-dessus du socle une fois la transmission gravée
  const temoinMat = new THREE.MeshStandardMaterial({ color: '#d8b468', metalness: 1, roughness: 0.22, emissive: '#5a3c10', emissiveIntensity: 0.5 });
  const temoin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.62, 32).rotateZ(Math.PI / 2.4), temoinMat);
  temoin.position.y = 1.55;
  groupe.add(temoin);
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: lueur().map, color: '#ffd99a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  aura.scale.set(2.2, 2.2, 1);
  aura.position.y = 1.55;
  groupe.add(aura);
  const flaque = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2).translate(0, 0.006, 0), lueur('#ffe2b0', 0.25));
  groupe.add(flaque);
  const impact = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.2, 12).translate(0, 1.1, 0), MAT.invisible);
  impact.userData = { socle: true };
  groupe.add(impact);

  const graver = (f) => {
    const c = toile.getContext('2d');
    c.fillStyle = '#c9c3b8'; c.fillRect(0, 0, 512, 512);
    c.strokeStyle = '#8c7a5c'; c.lineWidth = 3;
    c.beginPath(); c.arc(256, 256, 236, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(256, 256, 226, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#3a342c'; c.textAlign = 'center';
    if (!f) {
      c.font = `600 22px ${POLICES.mono}`;
      if ('letterSpacing' in c) c.letterSpacing = '4px';
      c.fillText('À VOTRE TOUR', 256, 250);
      c.font = `500 16px ${POLICES.mono}`;
      c.fillText('DE PASSER LE TÉMOIN', 256, 280);
    } else {
      if ('letterSpacing' in c) c.letterSpacing = '3px';
      c.font = `700 18px ${POLICES.mono}`;
      c.fillText('TRANSMIS · ' + new Date(f.date).getFullYear(), 256, 120);
      if ('letterSpacing' in c) c.letterSpacing = '0px';
      c.font = `italic 500 28px ${POLICES.serif}`;
      const mots = (f.message || 'Ce qui est transmis ne se perd pas.').split(/\s+/);
      let ligne = '', y = 190;
      for (const m of mots) {
        const essai = ligne ? `${ligne} ${m}` : m;
        if (c.measureText(essai).width > 360 && ligne) { c.fillText(ligne, 256, y); y += 36; ligne = m; } else ligne = essai;
      }
      if (ligne) c.fillText(ligne, 256, y);
    }
    tex.needsUpdate = true;
    temoin.visible = aura.visible = !!f;
  };
  graver(final);
  return { groupe, cibles: [impact], graver, temoin, aura };
}
