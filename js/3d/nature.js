/* =========================================================
   RELAIS — nature du parvis (V5)
   Arbres ramifiés : tronc et branches en tubes effilés (écorce en relief),
   houppier de rameaux détourés ; trois essences, chacune en deux appels
   de dessin (instanciation). Le vent est calculé par la carte graphique :
   les branches ploient avec la hauteur, les feuilles frémissent, les rafales
   traversent l'allée dans le sens du vent.
   Ciel peint : le ciel de l'heure bleue reçoit des nuages en touches de
   pinceau, éclairés par-dessous côté couchant, qui dérivent lentement.
   ========================================================= */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { texture, relief } from './textures.js';
import { alea } from './outils3d.js';

/* Uniformes partagés par tous les matériaux animés du dehors */
export const VENT = {
  uT: { value: 0 },
  uForce: { value: 1 },
  uDir: { value: new THREE.Vector3(0.82, 0, 0.57).normalize() },
};

/** Le temps du dehors (appelé par l'animation du parvis ; figé en mode calme) */
export function animerNature(t) { VENT.uT.value = t; }

/* ---------- Essences ---------- */
const ESSENCES = {
  // tilleul : houppier rond et dense, branches qui s'arquent
  tilleul: {
    tronc: 2.3, rTronc: 0.19, enfants: [5, 3, 3], ouverture: [0.82, 0.62, 0.55], ratioL: [1.15, 0.62, 0.55], ratioR: [0.62, 0.55, 0.6],
    monte: [0, 0.05, -0.02, -0.04], sinu: 0.22, prof: 3, radial: [8, 6, 4, 3], cartes: 6, carte: 1.2, dispersion: 0.55, bois: '#ffffff',
  },
  // platane : grand, tronc clair, charpentières écartées, houppier ample et aéré
  platane: {
    tronc: 3.1, rTronc: 0.24, enfants: [4, 3, 3], ouverture: [0.62, 0.68, 0.6], ratioL: [1.25, 0.6, 0.55], ratioR: [0.66, 0.55, 0.6],
    monte: [0, 0.07, 0.0, -0.03], sinu: 0.26, prof: 3, radial: [9, 6, 4, 3], cartes: 5, carte: 1.35, dispersion: 0.6, bois: '#ffffff',
  },
  // charme fastigié : colonne étroite, branches dressées
  charme: {
    tronc: 1.0, rTronc: 0.15, enfants: [7, 3, 2], ouverture: [0.3, 0.42, 0.5], ratioL: [4.6, 0.42, 0.45], ratioR: [0.55, 0.5, 0.6],
    monte: [0, 0.12, 0.08, 0.04], sinu: 0.16, prof: 3, radial: [7, 5, 4, 3], cartes: 4, carte: 0.95, dispersion: 0.45, bois: '#ffffff',
  },
};

/* Tube effilé le long d'une polyligne (repères à transport parallèle : pas de vrille) */
function tube(points, r0, r1, radial) {
  const n = points.length, pos = [], nor = [], uv = [], idx = [];
  const T = [], N = [], B = [];
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
    T.push(new THREE.Vector3().subVectors(b, a).normalize());
  }
  const ref = Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  N.push(new THREE.Vector3().crossVectors(T[0], ref).normalize());
  for (let i = 1; i < n; i++) {
    const v = new THREE.Vector3().crossVectors(T[i - 1], T[i]);
    const nn = N[i - 1].clone();
    if (v.lengthSq() > 1e-10) { const ang = Math.acos(THREE.MathUtils.clamp(T[i - 1].dot(T[i]), -1, 1)); nn.applyAxisAngle(v.normalize(), ang); }
    N.push(nn);
  }
  for (let i = 0; i < n; i++) B.push(new THREE.Vector3().crossVectors(T[i], N[i]));
  let long = 0;
  for (let i = 0; i < n; i++) {
    if (i) long += points[i].distanceTo(points[i - 1]);
    const t = i / (n - 1), r = r0 + (r1 - r0) * t;
    for (let j = 0; j <= radial; j++) {
      const ang = (j / radial) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
      const dx = N[i].x * c + B[i].x * s, dy = N[i].y * c + B[i].y * s, dz = N[i].z * c + B[i].z * s;
      pos.push(points[i].x + dx * r, points[i].y + dy * r, points[i].z + dz * r);
      nor.push(dx, dy, dz);
      uv.push(j / radial, long / 1.6);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/* Point et direction à l'abscisse relative t d'une polyligne */
function surPolyligne(pts, t) {
  const k = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
  const f = t * (pts.length - 1) - k;
  const p = pts[k].clone().lerp(pts[k + 1], f);
  const d = new THREE.Vector3().subVectors(pts[k + 1], pts[k]).normalize();
  return [p, d];
}

/** Un arbre d'une essence : { bois, feuilles } (géométries, origine au pied) */
function construireArbre(nom, graineN) {
  const sp = ESSENCES[nom], a = alea(graineN);
  const tubes = [], cartes = [];
  const alea3 = () => new THREE.Vector3(a() - 0.5, a() - 0.5, a() - 0.5);

  const pousser = (o, d, L, r, niv) => {
    const n = niv === 0 ? 5 : niv === 1 ? 4 : niv === 2 ? 3 : 2;
    const pts = [o.clone()], dd = d.clone(), p = o.clone();
    for (let k = 0; k < n; k++) {
      dd.x += (a() - 0.5) * sp.sinu; dd.z += (a() - 0.5) * sp.sinu;
      dd.y += (a() - 0.5) * sp.sinu * 0.4 + sp.monte[niv];
      dd.normalize();
      p.addScaledVector(dd, L / n);
      pts.push(p.clone());
    }
    const rFin = niv === sp.prof ? r * 0.3 : r * 0.62;
    tubes.push(tube(pts, r, rFin, sp.radial[niv]));
    if (niv === sp.prof) {
      // rameaux feuillus le long de la dernière moitié et en bout de branche
      for (let c = 0; c < sp.cartes; c++) {
        const [q, dq] = surPolyligne(pts, c === 0 ? 1 : 0.3 + 0.7 * a());
        const pos = q.add(alea3().multiplyScalar(sp.dispersion));
        const dir = dq.clone().add(alea3().multiplyScalar(1.6)).add(new THREE.Vector3(0, 0.25, 0)).normalize();
        cartes.push({ pos, dir, roll: a() * Math.PI * 2, s: sp.carte * (0.75 + a() * 0.5) });
      }
      return;
    }
    const nE = sp.enfants[niv];
    // repère perpendiculaire à la branche, pour répartir les enfants en phyllotaxie
    const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
    const w = new THREE.Vector3().crossVectors(d, u);
    const phi0 = a() * Math.PI * 2;
    for (let i = 0; i < nE; i++) {
      const t = niv === 0 ? 0.72 + 0.28 * (i / Math.max(1, nE - 1)) : 0.3 + 0.7 * ((i + 0.3 + a() * 0.5) / nE);
      const [q, dq] = surPolyligne(pts, Math.min(1, t));
      const ang = sp.ouverture[niv] * (0.8 + a() * 0.4), phi = phi0 + i * 2.39996 + (a() - 0.5) * 0.5;
      const dir = dq.clone().multiplyScalar(Math.cos(ang))
        .addScaledVector(u, Math.cos(phi) * Math.sin(ang)).addScaledVector(w, Math.sin(phi) * Math.sin(ang)).normalize();
      const rIci = r + (rFin - r) * t;
      const Lf = L * sp.ratioL[niv] * (niv === 0 ? 0.85 + a() * 0.3 : 1.15 - 0.45 * t);
      pousser(q, dir, Lf, Math.min(rIci * 0.92, (niv === 0 ? r : rIci) * sp.ratioR[niv]), niv + 1);
    }
    // la flèche continue pour les essences dressées
    if (niv === 0 && nom !== 'tilleul') pousser(pts[pts.length - 1], dd.clone().setY(dd.y + 2).normalize(), L * sp.ratioL[0] * 0.9, rFin * 0.9, 1);
  };
  pousser(new THREE.Vector3(0, -0.15, 0), new THREE.Vector3(0, 1, 0), sp.tronc, sp.rTronc, 0);

  // évasement du pied (contreforts) : un court tube plus large, enfoncé dans le sol
  tubes.push(tube([new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, 0.35, 0)], sp.rTronc * 1.55, sp.rTronc * 1.02, sp.radial[0]));
  const bois = mergeGeometries(tubes);

  // cartes feuillues : normales « de houppier » (sphère) pour un modelé doux et sans facettes
  const centre = new THREE.Vector3();
  for (const c of cartes) centre.add(c.pos);
  centre.divideScalar(Math.max(1, cartes.length));
  const pos = [], nor = [], uv = [], idx = [];
  const X = new THREE.Vector3(), Z = new THREE.Vector3(), m = new THREE.Vector3(), nH = new THREE.Vector3();
  cartes.forEach((c, i) => {
    const Y = c.dir;
    X.crossVectors(Y, Math.abs(Y.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
    Z.crossVectors(X, Y);
    X.multiplyScalar(Math.cos(c.roll)).addScaledVector(Z, Math.sin(c.roll)).normalize();
    const w = c.s, h = c.s;
    const base = c.pos.clone().addScaledVector(Y, -0.12 * h);
    const coins = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]];
    for (const [sx, sy] of coins) {
      m.copy(base).addScaledVector(X, sx * w).addScaledVector(Y, sy * h);
      pos.push(m.x, m.y, m.z);
      nH.subVectors(m, centre); nH.y *= 0.8; nH.normalize(); nH.y += 0.35; nH.normalize();
      nor.push(nH.x, nH.y, nH.z);
      uv.push(sx + 0.5, sy);
    }
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const feuilles = new THREE.BufferGeometry();
  feuilles.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  feuilles.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  feuilles.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  feuilles.setIndex(idx);
  return { bois, feuilles };
}

/* ---------- Vent : déformation dans le vertex shader ---------- */
const DECL_VENT = 'uniform float uT;\nuniform float uForce;\nuniform vec3 uDir;\n';
function codeVent(feuilles) {
  return `#include <begin_vertex>
  {
    #ifdef USE_INSTANCING
      vec3 ventL = normalize((vec4(uDir, 0.0) * instanceMatrix).xyz);
      float ph = dot(instanceMatrix[3].xz, uDir.xz) * 0.11 + instanceMatrix[3].x * 0.37;
    #else
      vec3 ventL = uDir; float ph = 0.0;
    #endif
    // rafales qui traversent l'allée dans le sens du vent, balancement propre à chaque arbre
    float rafale = 0.55 + 0.45 * sin(uT * 0.42 - ph * 0.6) * sin(uT * 0.21 - ph * 0.35 + 1.3);
    float hb = max(0.0, transformed.y - 1.1);
    float flex = hb * hb * 0.0042 * uForce;
    float bal = rafale * (0.75 + 0.25 * sin(uT * 1.35 + ph * 2.1 + transformed.y * 0.12));
    transformed += ventL * flex * bal;
    transformed += cross(ventL, vec3(0.0, 1.0, 0.0)) * flex * 0.22 * sin(uT * 1.9 + ph * 3.0);
    transformed.y -= flex * bal * 0.12;
    ${feuilles ? `// frémissement des feuilles : rapide, petit, décorrélé d'un rameau à l'autre
    float fr = sin(uT * 5.3 + dot(position, vec3(2.7, 1.9, 2.3)) + ph) * 0.5 + sin(uT * 8.1 + dot(position, vec3(-1.3, 3.1, 0.7))) * 0.25;
    transformed += normal * fr * 0.045 * (0.35 + rafale) * uForce;` : ''}
  }`;
}

function avecVent(mat, feuilles) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = VENT.uT; sh.uniforms.uForce = VENT.uForce; sh.uniforms.uDir = VENT.uDir;
    sh.vertexShader = DECL_VENT + sh.vertexShader.replace('#include <begin_vertex>', codeVent(feuilles));
    if (feuilles) {
      // feuilles vues de dos : même normale de houppier (pas d'envers noir)
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );')
        // découpe stable avec la distance : l'alpha est relevé quand la texture est lue dans ses petits niveaux de mip
        .replace('#include <alphatest_fragment>', `#ifdef USE_MAP
  { vec2 tc = vMapUv * vec2(textureSize(map, 0)); vec2 ddx = dFdx(tc), ddy = dFdy(tc);
    float lod = max(0.0, 0.5 * log2(max(dot(ddx, ddx), dot(ddy, ddy))));
    diffuseColor.a *= 1.0 + lod * 0.24; }
  #endif
  #include <alphatest_fragment>`);
    }
  };
  mat.customProgramCacheKey = () => (feuilles ? 'vent-feuilles' : 'vent-bois');
  return mat;
}

/**
 * Arbres du domaine. pieds : [x, z, y, échelle, essence].
 * Deux InstancedMesh par essence (bois, feuillage) : six appels de dessin en tout.
 */
export function foret(pieds) {
  const g = new THREE.Group();
  g.name = 'foret';
  g.userData.dynamique = true;
  const a = alea(31);
  const parEssence = {};
  for (const p of pieds) (parEssence[p[4] || 'tilleul'] ||= []).push(p);
  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
  for (const [nom, liste] of Object.entries(parEssence)) {
    const { bois, feuilles } = construireArbre(nom, nom.length * 97 + 13);
    const mBois = avecVent(new THREE.MeshStandardMaterial({
      color: ESSENCES[nom].bois, map: texture('ecorce', nom === 'platane' ? 'platane' : 'tilleul'),
      normalMap: relief('ecorce', nom === 'platane' ? 'platane' : 'tilleul'), roughness: 0.95,
    }), false);
    const mFeuilles = avecVent(new THREE.MeshStandardMaterial({
      map: texture('feuillage', nom), alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.78, metalness: 0,
    }), true);
    const iB = new THREE.InstancedMesh(bois, mBois, liste.length), iF = new THREE.InstancedMesh(feuilles, mFeuilles, liste.length);
    liste.forEach(([x, z, y, s], i) => {
      q.setFromEuler(e.set(0, a() * Math.PI * 2, 0));
      sc.set(s, s * (0.92 + a() * 0.18), s);
      mat.compose(v.set(x, y, z), q, sc);
      iB.setMatrixAt(i, mat); iF.setMatrixAt(i, mat);
      // feuillages tous un peu différents (saison qui avance d'un arbre à l'autre)
      iF.setColorAt(i, c.setHSL(0.22 + a() * 0.06, 0.25 + a() * 0.15, 0.78 + a() * 0.22));
    });
    iB.computeBoundingSphere(); iF.computeBoundingSphere();
    // marge pour le vent
    iB.boundingSphere.radius += 1; iF.boundingSphere.radius += 1;
    iB.name = `arbres-${nom}`; iF.name = `feuillage-${nom}`;
    g.add(iB, iF);
  }
  return g;
}

/* ---------- Ciel peint ---------- */
/**
 * Dôme du ciel : le dégradé de l'heure bleue (étoiles, couchant, lune) reste une texture ;
 * les nuages sont peints par la carte graphique : bruit fractal déformé (touches de pinceau
 * étirées), ombre au sommet, liseré rose-orangé du côté où le soleil vient de se coucher.
 * Ils dérivent avec le vent du parvis.
 */
export function cielPeint(rayon = 170) {
  const mat = new THREE.MeshBasicMaterial({ map: texture('ciel', false), side: THREE.BackSide, fog: false, depthWrite: false });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = VENT.uT;
    sh.vertexShader = 'varying vec3 vDirCiel;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDirCiel = normalize(position);');
    sh.fragmentShader = 'uniform float uT;\nvarying vec3 vDirCiel;\n' + `
float hCiel(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bruitCiel(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hCiel(i), hCiel(i + vec2(1, 0)), u.x), mix(hCiel(i + vec2(0, 1)), hCiel(i + vec2(1, 1)), u.x), u.y);
}
float fbmCiel(vec2 p) {
  float s = 0.0, a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int k = 0; k < 5; k++) { s += a * bruitCiel(p); p = r * p * 2.03 + 11.7; a *= 0.5; }
  return s;
}
` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 dc = normalize(vDirCiel);
    float hh = dc.y;
    if (hh > -0.01) {
      // projection sur un plafond de nuages ; étirement le long de l'horizon (touches horizontales)
      vec2 p = dc.xz / (hh + 0.16);
      p = vec2(p.x * 0.55 + p.y * 0.2, p.y * 1.5 - p.x * 0.1) * 0.9;
      vec2 derive = vec2(0.010, 0.0045) * uT;
      vec2 q = vec2(fbmCiel(p * 0.7 + derive), fbmCiel(p * 0.7 + vec2(5.2, 1.3) - derive * 0.6));
      vec2 pp = p * 1.4 + q * 1.6 + derive * 2.2;
      float n = fbmCiel(pp);
      float n2 = fbmCiel(pp + vec2(0.0, -0.09));
      // couverture, puis légère postérisation : des aplats de peinture plutôt qu'une fumée
      float couv = smoothstep(0.5, 0.74, n);
      couv = mix(couv, floor(couv * 4.0 + 0.5) / 4.0, 0.3);
      // côté couchant (même azimut que la lueur peinte dans la texture)
      float az = abs(fract(vMapUv.x - 0.72 + 0.5) - 0.5);
      float soleil = exp(-pow(az / 0.17, 2.0));
      float eclaire = clamp(0.3 + (n - n2) * 3.2 + soleil * 0.35 - hh * 0.9, 0.0, 1.0);
      eclaire = mix(eclaire, floor(eclaire * 3.0 + 0.5) / 3.0, 0.35);
      vec3 cOmbre = mix(vec3(0.10, 0.12, 0.22), vec3(0.22, 0.20, 0.30), soleil);
      vec3 cLum = mix(vec3(0.42, 0.40, 0.56), vec3(0.98, 0.58, 0.42), soleil);
      vec3 cn = mix(cOmbre, cLum, eclaire);
      float masque = smoothstep(0.0, 0.06, hh) * (1.0 - 0.55 * smoothstep(0.35, 0.9, hh));
      diffuseColor.rgb = mix(diffuseColor.rgb, cn, couv * masque * 0.88);
    }
  }`);
  };
  mat.customProgramCacheKey = () => 'ciel-peint';
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(rayon, 64, 32), mat);
  ciel.name = 'ciel';
  ciel.renderOrder = -2;
  ciel.userData.dynamique = true;
  return ciel;
}
