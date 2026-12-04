/* =========================================================
   RELAIS — outils de géométrie
   Toute l'architecture est fusionnée en quelques maillages par matériau,
   avec des UV « au mètre » pour que les textures gardent la même échelle
   sur un mur de 2 m comme sur un mur de 40 m.
   ========================================================= */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Ne garde que position / normal / uv, sans index : compatible avec la fusion */
export function preparer(g) {
  const r = g.index ? g.toNonIndexed() : g;
  for (const nom of Object.keys(r.attributes)) if (!['position', 'normal', 'uv'].includes(nom)) r.deleteAttribute(nom);
  if (!r.attributes.normal) r.computeVertexNormals();
  if (!r.attributes.uv) r.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(r.attributes.position.count * 2), 2));
  r.groups = [];
  return r;
}

export function fusion(liste) {
  const g = liste.filter(Boolean).map(preparer);
  if (!g.length) return null;
  return g.length === 1 ? g[0] : mergeGeometries(g, false);
}

/** UV projetées selon la normale dominante (projection « triplanaire » figée) */
export function uvMonde(g, echelle = 1, decalage = [0, 0]) {
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = g.attributes.uv || new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = x; v = -z; }
    else if (ax >= az) { u = n.getX(i) > 0 ? -z : z; v = y; }
    else { u = n.getZ(i) > 0 ? x : -x; v = y; }
    uv.setXY(i, u / echelle + decalage[0], v / echelle + decalage[1]);
  }
  g.setAttribute('uv', uv);
  return g;
}

/** Boîte posée : (largeur x, hauteur y, profondeur z), centre bas en (x, y, z), rotation ry */
export function boite(w, h, d, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

/** Cylindre posé, centre bas en (x, y, z) */
export function cylindre(rHaut, rBas, h, x = 0, y = 0, z = 0, segments = 24, ouvert = false) {
  const g = new THREE.CylinderGeometry(rHaut, rBas, h, segments, 1, ouvert);
  g.translate(x, y + h / 2, z);
  return g;
}

/**
 * Quadrilatère vertical le long d'un segment (a → b), de y0 à y1,
 * tourné vers la normale (nx, nz) et décalé de « recul » le long de celle-ci.
 */
export function panMur(ax, az, bx, bz, y0, y1, nx, nz, recul = 0) {
  const ox = nx * recul, oz = nz * recul;
  const A = [ax + ox, az + oz], B = [bx + ox, bz + oz];
  // orientation : la face doit regarder vers (nx, nz)
  const tx = B[0] - A[0], tz = B[1] - A[1];
  const croix = tx * nz - tz * nx; // > 0 : l'ordre A→B donne une face tournée vers n
  const [P, Q] = croix > 0 ? [A, B] : [B, A];
  const pos = new Float32Array([
    P[0], y0, P[1], Q[0], y0, Q[1], Q[0], y1, Q[1],
    P[0], y0, P[1], Q[0], y1, Q[1], P[0], y1, P[1],
  ]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const nor = new Float32Array(18);
  for (let i = 0; i < 6; i++) { nor[i * 3] = nx; nor[i * 3 + 2] = nz; }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2));
  return g;
}

/** Rectangle horizontal (sol si haut = true, plafond sinon) */
export function rectH(x0, z0, x1, z1, y, haut = true) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  g.rotateX(haut ? -Math.PI / 2 : Math.PI / 2);
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  return g;
}

/** Bande au sol le long d'un mur, UV.v = 0 contre le mur → 1 vers l'intérieur (ombre de contact) */
export function bandeSol(ax, az, bx, bz, nx, nz, largeur, y = 0.003, recul = 0) {
  const ox = nx * recul, oz = nz * recul, lx = nx * largeur, lz = nz * largeur;
  const A = [ax + ox, az + oz], B = [bx + ox, bz + oz];
  const pts = [[A[0], A[1], 0], [B[0], B[1], 0], [B[0] + lx, B[1] + lz, 1], [A[0] + lx, A[1] + lz, 1]];
  // orienter vers le haut
  const ex = pts[1][0] - pts[0][0], ez = pts[1][1] - pts[0][1], fx = pts[3][0] - pts[0][0], fz = pts[3][1] - pts[0][1];
  const ny = ez * fx - ex * fz; // composante y du produit vectoriel (e × f)
  const ordre = ny > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  const pos = [], uv = [], nor = [];
  for (const i of ordre) { pos.push(pts[i][0], y, pts[i][1]); uv.push(0.5, pts[i][2]); nor.push(0, 1, 0); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Bande verticale sur un mur (dégradé de bas en haut ou de haut en bas) */
export function bandeMur(ax, az, bx, bz, nx, nz, y0, y1, recul = 0.004, inverse = false) {
  const g = panMur(ax, az, bx, bz, y0, y1, nx, nz, recul);
  const uv = g.attributes.uv;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - y0) / (y1 - y0);
    uv.setXY(i, 0.5, inverse ? 1 - t : t);
  }
  return g;
}

/** Tube le long d'une courbe (fusionnable) */
export function tube(points, rayon, segments = 64, radial = 8, ferme = false) {
  const courbe = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), ferme, 'centripetal');
  return new THREE.TubeGeometry(courbe, segments, rayon, radial, ferme);
}

/** Surface paramétrique simple : f(u, v, cible:Vector3) */
export function surface(f, nu = 32, nv = 32) {
  const pos = [], uv = [], idx = [];
  const v3 = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    f(i / nu, j / nv, v3);
    pos.push(v3.x, v3.y, v3.z);
    uv.push(i / nu, j / nv);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Applique une matrice de placement (position, rotation y, échelle) à une géométrie */
export function placer(g, x = 0, y = 0, z = 0, ry = 0, s = 1) {
  if (s !== 1) g.scale(s, s, s);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

/** Hasard reproductible */
export function alea(graine = 1) {
  let s = graine >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}

export const angleVers = (fx, fz) => Math.atan2(fx, fz);

/** Libère géométries, matériaux et textures d'un objet */
export function liberer(obj) {
  obj.traverse((o) => {
    o.geometry?.dispose();
    const m = o.material;
    if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.map?.dispose(); x.dispose(); });
  });
}

/* ---------- V5 : fusion statique par matériau ----------
   Une salle comptait jusqu'à 250 appels de dessin : chaque socle, cadre, projecteur, filet
   était un objet. Une fois la salle construite, tout ce qui ne bouge plus est regroupé par
   matériau (même programme, mêmes textures) en un seul maillage. Les matériaux sont conservés
   tels quels : leurs réglages animés (allumage, sceaux, survol) continuent de s'appliquer.
   Restent à part : ce qui bouge (userData.dynamique), ce qui se clique (userData non vide),
   les points, sprites, instances, et les géométries en miroir. */
const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();
export function fusionnerStatique(racines, parent, garder = new Set()) {
  parent.updateMatrixWorld(true);
  _inv.copy(parent.matrixWorld).invert();
  const lots = new Map();
  const visiter = (o) => {
    if (o.userData?.dynamique || (o.visible === false && !racines.includes(o))) return;   // un lieu encore masqué se fusionne aussi
    if (garder.has(o)) { for (const c of o.children) visiter(c); return; }
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.material.visible !== false
      && !Object.keys(o.userData).length && !o.morphTargetInfluences && o.geometry?.attributes.position && o.matrixWorld.determinant() > 0) {
      const m = o.material;
      const cle = `${m.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${o.renderOrder}`;
      (lots.get(cle) || lots.set(cle, []).get(cle)).push(o);
    }
    for (const c of o.children) visiter(c);
  };
  for (const r of racines) visiter(r);
  let avant = 0, apres = 0;
  for (const liste of lots.values()) {
    avant += liste.length;
    if (liste.length < 2) { apres += liste.length; continue; }
    const geos = liste.map((o) => preparer(o.geometry.clone()).applyMatrix4(_m.multiplyMatrices(_inv, o.matrixWorld)));
    const g = mergeGeometries(geos, false);
    if (!g) { apres += liste.length; continue; }
    g.computeBoundingSphere();
    const ref = liste[0];
    const m = new THREE.Mesh(g, ref.material);
    m.castShadow = ref.castShadow; m.receiveShadow = ref.receiveShadow; m.renderOrder = ref.renderOrder;
    m.name = 'fusion';
    for (const o of liste) o.parent?.remove(o);
    parent.add(m);
    apres++;
  }
  return { avant, apres };
}
