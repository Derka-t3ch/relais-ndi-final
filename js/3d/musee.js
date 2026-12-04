/* =========================================================
   RELAIS — la scène 3D
   Rendu, lumière par lieu, construction progressive des salles,
   visibilité par voisinage de portes, contrôles (souris, toucher, clavier),
   pilote automatique, fondu pour les longs trajets, résolution adaptative.
   ========================================================= */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ZONES, PORTES, PORTE_ENTREE, HAUTEUR_OEIL, zoneEn, pointArrivee } from '../plan-musee.js';
import { initTextures, texture } from './textures.js';
import { materiauSculpture, lueur } from './materiaux.js';
import { construireArchitecture, APPARENCE, LUMIERES_DEHORS } from './architecture.js';
import { AMBIANCES, LUMIERES_NEF, LUMIERES_HALL, construireDecor, construireSignaletique, obstaclesDecor } from './ambiances.js';
import { construireOeuvre, construirePupitre, construireSocleFinal } from './oeuvres3d.js';
import { construirePrimitives, Marcheur, yawVers } from './deplacement.js';
import { Navigation } from './navigation.js';
import { creerPoussiereFaisceaux } from './poussiere.js';
import { fusionnerStatique } from './outils3d.js';
import { atlasLieu } from './atlas.js';

const DIST_FONDU = 22;     // au-delà, on traverse le musée en fondu plutôt qu'en marchant 20 secondes
const OEIL_ASSIS = 1.24;   // réglage « point de vue assis » (fauteuil roulant, petite taille, enfant)
const DUREE_PORTE = 2.6;   // secondes : ouverture de la grande porte
const lisse = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export async function creerMusee({ canvas, conteneur, D, dispo, transmis, sceaux, final, reglages, rappels }) {
  let R = { ...reglages };

  /* ---------- Rendu ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  initTextures(renderer);

  renderer.shadowMap.enabled = R.qualite !== 'econome';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  /* Reflets : une pièce neutre à l'intérieur ; dehors, le ciel de l'heure bleue (bassins, laiton, verre) */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envInterieur = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const sceneCiel = new THREE.Scene();
  sceneCiel.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.MeshBasicMaterial({ map: texture('ciel'), side: THREE.BackSide })));
  sceneCiel.add(new THREE.Mesh(new THREE.CircleGeometry(49, 32).rotateX(-Math.PI / 2).translate(0, -2, 0), new THREE.MeshBasicMaterial({ color: '#1b1f1c' })));
  const facadeLumineuse = new THREE.Mesh(new THREE.PlaneGeometry(26, 9).translate(0, 3, -12), new THREE.MeshBasicMaterial({ color: '#8a7055' }));
  sceneCiel.add(facadeLumineuse);
  const envDehors = pmrem.fromScene(sceneCiel, 0.01).texture;
  pmrem.dispose();
  scene.environment = envInterieur;
  scene.environmentIntensity = 0.8;
  scene.background = new THREE.Color('#e6dfd2');
  scene.fog = new THREE.Fog('#e6dfd2', 30, 110);

  const hemi = new THREE.HemisphereLight('#fff6ea', '#b7a993', 1.3);
  const soleil = new THREE.DirectionalLight('#fff0da', 1.0);
  soleil.position.set(0.35, 1, 0.25);
  scene.add(hemi, soleil);

  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 420);
  camera.rotation.order = 'YXZ';

  /* ---------- Projecteurs réels (V4) ----------
     Un jeu fixe de projecteurs (le nombre de lumières ne change jamais : aucune recompilation
     de shader en cours de visite) est réattribué aux œuvres les plus proches du visiteur.
     Les deux plus proches portent des ombres réelles ; les autres, la lumière seule. Un projecteur
     libéré s'éteint en fondu avant de changer d'œuvre. De loin, les faisceaux dessinés suffisent. */
  const N_OMBRES = R.qualite === 'econome' ? 0 : 2, N_SIMPLES = R.qualite === 'econome' ? 3 : 6;
  const INTENSITE = 130;   // candelas : à 6 m, environ trois fois la lumière générale (retenue) de la salle
  const spots = [];
  for (let k = 0; k < N_OMBRES + N_SIMPLES; k++) {
    const ombrant = k < N_OMBRES;
    const s = new THREE.SpotLight('#ffdcb4', 0, 0, 0.26, 0.5, 2);
    s.position.set(0, -20, 0);
    if (ombrant) {
      s.castShadow = true;
      s.shadow.mapSize.set(1024, 1024);
      s.shadow.camera.near = 0.6; s.shadow.camera.far = 11;
      s.shadow.bias = -0.0005; s.shadow.normalBias = 0.025; s.shadow.radius = 3;
    }
    scene.add(s, s.target);
    spots.push({ s, ombrant, j: k, e: null, garde: false, suivant: undefined, i: 0, change: false });
  }
  // V5 : poussière dorée qui flotte dans les faisceaux de ces projecteurs (coupée en mode calme)
  const poussiereF = creerPoussiereFaisceaux(spots.length);
  scene.add(poussiereF.objet);

  /* ---------- Architecture et signalétique ---------- */
  const archi = construireArchitecture();
  for (const m of archi.sols) m.receiveShadow = true;
  scene.add(archi.commun);
  for (const g of Object.values(archi.zones)) scene.add(g);
  construireSignaletique(D, dispo, archi.zones);

  // Matériaux de sculpture compilés dès le départ (aucune saccade à la première salle)
  const temoins = new THREE.Group();
  for (const m of ['bronze', 'verre']) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), materiauSculpture(m));
    t.position.set(0, -5, 24);
    temoins.add(t);
  }
  archi.zones.hall.add(temoins);

  /* ---------- Collisions et navigation ---------- */
  const grille = construirePrimitives([...dispo.obstacles, ...obstaclesDecor()]);
  const nav = new Navigation(grille);
  const marcheur = new Marcheur(grille);

  /* ---------- Contenus par lieu (construits à la demande) ---------- */
  const construits = new Set();
  const crochetsTransmis = [];   // V5 : décors qui réagissent aux savoirs reçus (installation du hall)
  const gardes = new Set([...archi.murs, ...archi.sols]);   // maillages de sélection : jamais fusionnés
  const statsFusion = {};
  const oeuvres3d = new Map();
  const pupitres3d = new Map();
  const ciblesZone = {};
  const animations = {};
  let socle = null;
  let perles = null;
  let transmisCourant = new Set(transmis);
  let sceauxCourants = { ...sceaux };

  /* Allumage : à la première entrée dans un lieu, ses halos (cônes, flaques, lavages)
     montent en 1,4 s, comme une salle qu'on éclaire pour vous. Matériaux propres au lieu
     (clones : même programme de shader, aucune recompilation). */
  const allumages = {};   // id → { mats: [[materiau, opaciteBase]], t, cible }
  function preparerAllumage(id, groupe) {
    const vus = new Map();
    groupe.traverse((o) => {
      const m = o.material;
      if (!m || Array.isArray(m) || m.blending !== THREE.AdditiveBlending || o.isSprite || o.isPoints || m.opacity === 0) return;
      if (!vus.has(m)) {
        const c = m.clone();
        // le clone garde les retouches de shader (V5 : lettres de Savoirs, atlas lu par instance)
        if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) { c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; }
        vus.set(m, c);
      }
      o.material = vus.get(m);
    });
    allumages[id] = { mats: [...vus.values()].map((m) => [m, m.opacity]), t: 0, cible: 0 };
    regleAllumage(id, 0);
  }
  function regleAllumage(id, t) {
    const a = allumages[id];
    if (!a) return;
    a.t = t;
    for (const [m, base] of a.mats) m.opacity = base * t;
  }

  function construireZone(id) {
    if (construits.has(id)) return;
    construits.add(id);
    const groupe = archi.zones[id];
    const decor = construireDecor(id, D, dispo);
    groupe.add(decor.groupe);
    if (decor.animer) animations[id] = decor.animer;
    if (decor.majTransmis) { crochetsTransmis.push(decor.majTransmis); decor.majTransmis(transmisCourant, true); }
    ciblesZone[id] = [];
    const salle = D.salleParId.get(id);
    if (salle) {
      const sombre = !!APPARENCE[id].sombre;
      for (const o of D.oeuvres.filter((x) => x.salle === id)) {
        const place = dispo.oeuvres[o.id];
        const plafond = id === 'agora' ? 7.4 : ZONES[id].h;
        const e = construireOeuvre(o, place, salle, { plafond, sombre, transmis: transmisCourant.has(o.id) });
        groupe.add(e.groupe);
        oeuvres3d.set(o.id, e);
        ciblesZone[id].push(...e.cibles);
      }
      const pu = dispo.pupitres[id];
      if (pu) {
        const p = construirePupitre(salle, pu, { sombre, scelle: !!sceauxCourants[id] });
        groupe.add(p.groupe);
        pupitres3d.set(id, p);
        ciblesZone[id].push(...p.cibles);
      }
      if (id === 'agora') {
        socle = construireSocleFinal(dispo.socleFinal, final);
        groupe.add(socle.groupe);
        ciblesZone[id].push(...socle.cibles);
      }
    }
    if (id === 'nef') construirePerles(groupe);
    if (id !== 'parvis' && id !== 'hall') preparerAllumage(id, groupe);
    // V5 : ce qui ne bouge plus est regroupé par matériau (des centaines d'appels de dessin en moins)
    const economie = atlasLieu(groupe, { anisotropie: renderer.capabilities.getMaxAnisotropy() >= 16 ? 16 : 8, garder: gardes });
    const f = fusionnerStatique([groupe], groupe, gardes);
    f.atlas = economie;
    statsFusion[id] = f;
    delete unites[id];
    sale = true;
  }

  /* Perles de la frise : une par œuvre, allumées quand le savoir est reçu */
  function construirePerles(groupe) {
    const ids = D.oeuvres.map((o) => o.id);
    const disque = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.085, 0.095, 0.02, 20).translate(0, 0.01, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), ids.length);
    const halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2).translate(0, 0.012, 0), lueur('#ffcf7a', 0.55), ids.length);
    perles = { ids, disque, halo };
    groupe.add(disque, halo);
    majPerles();
  }
  function majPerles() {
    if (!perles) return;
    const m = new THREE.Matrix4(), c = new THREE.Color();
    perles.ids.forEach((id, i) => {
      const p = dispo.frise[id], ok = transmisCourant.has(id);
      m.makeTranslation(p.x, 0, p.z);
      perles.disque.setMatrixAt(i, m);
      perles.disque.setColorAt(i, c.set(ok ? '#ffd88c' : '#6c604e'));
      m.makeScale(ok ? 1 : 0.0001, 1, ok ? 1 : 0.0001).setPosition(p.x, 0, p.z);
      perles.halo.setMatrixAt(i, m);
    });
    perles.disque.instanceMatrix.needsUpdate = true;
    perles.disque.instanceColor.needsUpdate = true;
    perles.halo.instanceMatrix.needsUpdate = true;
    sale = true;
  }

  /* ---------- Voisinage des lieux (par les portes) ---------- */
  const voisins = {};
  for (const id of Object.keys(ZONES)) voisins[id] = new Set();
  for (const p of PORTES) { voisins[p.zones[0]].add(p.zones[1]); voisins[p.zones[1]].add(p.zones[0]); }
  function profondeurs(depart) {
    const d = { [depart]: 0 }, file = [depart];
    while (file.length) {
      const z = file.shift();
      for (const v of voisins[z]) if (d[v] === undefined) { d[v] = d[z] + 1; file.push(v); }
    }
    return d;
  }

  let zoneCourante = null;
  const fileConstruction = [];
  function majVisibilite(zone) {
    const d = profondeurs(zone);
    for (const [id, g] of Object.entries(archi.zones)) g.visible = d[id] !== undefined && d[id] <= 2;
    construireZone(zone);
    for (const [id, p] of Object.entries(d)) if (p === 1) construireZone(id);
    // le reste se construit pendant les temps morts, du plus proche au plus loin
    fileConstruction.length = 0;
    Object.entries(d).filter(([id]) => !construits.has(id)).sort((a, b) => a[1] - b[1]).forEach(([id]) => fileConstruction.push(id));
    sale = true;
  }

  /* ---------- Portails : on ne dessine que ce que les portes laissent voir ----------
     Depuis le lieu où l'on se tient, une salle voisine n'est dessinée que si sa porte entre dans
     le champ ; à l'intérieur, seuls les objets dont l'image recoupe le rectangle de la porte à
     l'écran sont envoyés à la carte graphique (et ainsi de suite, jusqu'à deux portes).
     Prudent : un objet douteux (à cheval sur la caméra) est toujours dessiné. Coût : quelques
     centaines de projections de boîtes par image, contre des centaines d'appels de dessin épargnés. */
  const frustum = new THREE.Frustum(), mVue = new THREE.Matrix4(), _v4 = new THREE.Vector4();
  const PLEIN = [-1, -1, 1, 1];
  const portesDe = {};
  for (const id of Object.keys(ZONES)) portesDe[id] = [];
  for (const p of PORTES) {
    const demi = p.larg / 2 + 0.3, ep = 0.7;   // marge : chambranle, épaisseur du mur
    const boite = p.mur === 'x'
      ? new THREE.Box3(new THREE.Vector3(p.x - demi, 0, p.z - ep), new THREE.Vector3(p.x + demi, p.h + 0.4, p.z + ep))
      : new THREE.Box3(new THREE.Vector3(p.x - ep, 0, p.z - demi), new THREE.Vector3(p.x + ep, p.h + 0.4, p.z + demi));
    const q = { p, boite };
    portesDe[p.zones[0]].push(q); portesDe[p.zones[1]].push(q);
  }
  // unités de tri par lieu : œuvres, pupitres, pièces du décor (calculées une fois, le musée est statique)
  const unites = {};
  function unitesDe(id) {
    if (unites[id]) return unites[id];
    const liste = [];
    const tmp = new THREE.Box3();
    const parcourir = (obj) => {
      for (const c of obj.children) {
        tmp.setFromObject(c);
        if (tmp.isEmpty()) continue;
        const grand = tmp.getSize(new THREE.Vector3()).length() > 7;
        if (c.isGroup && grand && c.children.length > 1) { parcourir(c); continue; }
        liste.push({ obj: c, base: c.visible, boite: tmp.clone().expandByScalar(0.3) });
      }
    };
    archi.zones[id].updateMatrixWorld(true);
    parcourir(archi.zones[id]);
    return (unites[id] = liste);
  }
  // rectangle occupé à l'écran (coordonnées normalisées) ; plein écran si la boîte passe derrière l'œil
  function rectEcran(b) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      _v4.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z, 1).applyMatrix4(mVue);
      if (_v4.w <= 0.05) return PLEIN;
      const x = _v4.x / _v4.w, y = _v4.y / _v4.w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return [x0, y0, x1, y1];
  }
  const inter = (a, b) => {
    const r = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
    return r[0] < r[2] && r[1] < r[3] ? r : null;
  };
  function majPortails(cam) {
    if (!zoneCourante) return;
    cam.updateMatrixWorld();
    mVue.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(mVue);
    const rects = new Map([[zoneCourante, PLEIN]]);
    let front = [zoneCourante];
    // V5 : trois portes de profondeur (deux en V4 : au bout d'une enfilade de trois salles, la dernière
    // n'était pas dessinée et l'on voyait le fond vide à travers la porte)
    for (let k = 0; k < 3 && front.length; k++) {
      const suivant = [];
      for (const z of front) {
        const rz = rects.get(z);
        for (const { p, boite } of portesDe[z]) {
          const autre = p.zones[0] === z ? p.zones[1] : p.zones[0];
          if (autre === zoneCourante) continue;
          if (p === PORTE_ENTREE && porte.t < 0.01) continue;   // la grande porte close ne laisse rien voir
          if (!frustum.intersectsBox(boite)) continue;
          const r = inter(rectEcran(boite), rz);
          if (!r) continue;
          const avant = rects.get(autre);
          rects.set(autre, avant ? [Math.min(avant[0], r[0]), Math.min(avant[1], r[1]), Math.max(avant[2], r[2]), Math.max(avant[3], r[3])] : r);
          if (!avant) suivant.push(autre);
        }
      }
      front = suivant;
    }
    for (const [id, g] of Object.entries(archi.zones)) {
      const r = rects.get(id);
      g.visible = !!r;
      if (!r || !construits.has(id)) continue;
      const tout = r === PLEIN;
      for (const u of unitesDe(id)) u.obj.visible = u.base && (tout || (frustum.intersectsBox(u.boite) && !!inter(rectEcran(u.boite), r)));
    }
  }

  /* ---------- Lumière : ambiances mêlées selon la position (V5) ----------
     En V4, l'ambiance basculait d'un bloc quand on franchissait la ligne d'une porte, puis
     s'interpolait en une seconde : toute la scène (y compris la salle qu'on quittait) changeait
     de teinte d'un coup. Désormais, l'ambiance est une fonction continue de la position : sur une
     bande de BANDE mètres de part et d'autre de chaque porte, les deux lieux se mélangent (moitié
     moitié sur le seuil). Par-dessus, l'exposition s'adapte lentement, comme l'œil qui passe du
     soir à une salle éclairée ; et les reflets (environnement) passent en fondu, jamais d'un coup. */
  const BANDE = 2.6;
  const CANAUX = ['hemi', 'soleilI', 'env', 'near', 'far', 'expo'];
  const COULEURS = ['ciel', 'sol', 'soleil', 'fond'];
  const nouvelleAmb = () => ({ ciel: new THREE.Color(), sol: new THREE.Color(), soleil: new THREE.Color(), fond: new THREE.Color(), hemi: 1, soleilI: 1, env: 0.8, near: 30, far: 110, expo: 1, dehors: 0 });
  const AMB = {};
  for (const [id, a] of Object.entries(AMBIANCES)) {
    const o = nouvelleAmb();
    o.ciel.set(a.ciel); o.sol.set(a.sol); o.soleil.set(a.soleil); o.fond.set(a.fond);
    o.hemi = a.hemi; o.soleilI = a.soleilI; o.env = a.env; o.near = a.brume[0]; o.far = a.brume[1]; o.expo = a.expo;
    o.dehors = id === 'parvis' ? 1 : 0;
    AMB[id] = o;
  }
  const amb = nouvelleAmb(), ambCible = nouvelleAmb();
  const lissage = (t) => t * t * (3 - 2 * t);
  /** Mélange des ambiances au point (x, z) : lieu courant et, près d'une porte, son voisin */
  function ambianceEn(x, z, sortie) {
    const za = zoneEn(x, z) || zoneCourante || 'hall';
    let autre = null, w = 0;
    for (const { p } of portesDe[za] || []) {
      const le = p.mur === 'x';
      const lat = Math.abs(le ? x - p.x : z - p.z) - p.larg / 2;
      const prof = Math.abs(le ? z - p.z : x - p.x);
      if (prof >= BANDE || lat > 1.6) continue;
      let k = 0.5 * (1 - lissage(prof / BANDE));
      if (lat > 0) k *= 1 - lat / 1.6;
      if (p === PORTE_ENTREE) k *= lisse(porte.t);   // porte close : rien ne passe
      if (k > w) { w = k; autre = p.zones[0] === za ? p.zones[1] : p.zones[0]; }
    }
    const A = AMB[za] || AMB.hall, B = autre ? AMB[autre] || A : A;
    for (const c of COULEURS) sortie[c].copy(A[c]).lerp(B[c], w);
    for (const n of CANAUX) sortie[n] = A[n] + (B[n] - A[n]) * w;
    sortie.dehors = A.dehors + (B.dehors - A.dehors) * w;
    return sortie;
  }
  let envActuel = null;
  function appliquerAmbiance() {
    hemi.color.copy(amb.ciel); hemi.groundColor.copy(amb.sol); hemi.intensity = amb.hemi;
    soleil.color.copy(amb.soleil); soleil.intensity = amb.soleilI;
    // reflets : on change d'environnement là où son intensité passe par zéro (au seuil de la grande porte)
    const d = amb.dehors, env = d >= 0.5 ? envDehors : envInterieur;
    if (env !== envActuel) { scene.environment = env; envActuel = env; }
    scene.environmentIntensity = amb.env * lissage(Math.min(1, Math.abs(d - 0.5) / 0.22));
    scene.fog.color.copy(amb.fond); scene.background.copy(amb.fond);
    scene.fog.near = amb.near; scene.fog.far = amb.far;
    renderer.toneMappingExposure = amb.expo;
  }
  function interpolerAmbiance(dt, immediat = false) {
    ambianceEn(marcheur.pos.x, marcheur.pos.z, ambCible);
    if (immediat) {
      for (const c of COULEURS) amb[c].copy(ambCible[c]);
      for (const n of CANAUX) amb[n] = ambCible[n];
      amb.dehors = ambCible.dehors;
      appliquerAmbiance();
      return true;
    }
    // l'espace fait l'essentiel ; le temps ne fait que lisser (et l'œil s'adapte plus lentement)
    const k = R.calme ? 1 : 1 - Math.exp(-dt * 5), kOeil = R.calme ? 1 : 1 - Math.exp(-dt * 1.4);
    let ecart = 0;
    for (const c of COULEURS) {
      const a = amb[c], b = ambCible[c];
      const e = Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);
      if (e > 1e-4) { a.lerp(b, k); ecart++; } else a.copy(b);
    }
    for (const n of CANAUX) {
      const e = ambCible[n] - amb[n];
      if (Math.abs(e) > 1e-4) { amb[n] += e * (n === 'expo' ? kOeil : k); ecart++; } else amb[n] = ambCible[n];
    }
    const e = ambCible.dehors - amb.dehors;
    if (Math.abs(e) > 1e-4) { amb.dehors += e * k; ecart++; } else amb.dehors = ambCible.dehors;
    if (ecart) appliquerAmbiance();
    return ecart > 0;
  }

  function changerZone(id, { initial = false, immediat = false } = {}) {
    if (!id || id === zoneCourante) return;
    zoneCourante = id;
    majVisibilite(id);
    const al = allumages[id];
    if (al && al.cible === 0) { al.cible = 1; if (R.calme || immediat) regleAllumage(id, 1); }
    if (immediat || initial) interpolerAmbiance(0, true);
    rappels.surZone?.(id, { initial });
  }

  /* ---------- Taille, résolution adaptative ---------- */
  /* V5 : netteté. En V4, la qualité « auto » plafonnait à 1,5 et pouvait descendre à 0,6 (image floue),
     en retaillant le canevas toutes les 1,5 s (un à-coup à chaque palier). Désormais : écran Retina
     plafonné à 2 (au-delà, le coût explose pour un gain invisible), et la dégradation se fait par
     niveaux, rarement, en commençant par ce qui ne se voit pas : niveau 1, les ombres ne sont plus
     recalculées qu'au changement de projecteur ; niveau 2, 80 % de la définition ; niveau 3, 65 %
     (jamais moins de 0,85 pixel réel par pixel CSS). */
  let largeur = 1, hauteur = 1, ratio = 1, decalage = 0, decalageCible = 0, niveau = 0;
  const dpr = () => Math.max(1, devicePixelRatio || 1);
  const ratioMax = () => (R.qualite === 'econome' ? Math.min(1, dpr()) : Math.min(2, dpr()));
  const ratioNiveau = () => (R.qualite !== 'auto' ? ratioMax() : Math.max(Math.min(0.85, ratioMax()), ratioMax() * [1, 1, 0.8, 0.65][niveau]));
  ratio = ratioMax();
  /* Décalage du centre de vue : > 0 vers la gauche (panneau à droite), < 0 vers la droite (accueil à gauche) */
  function appliquerVue() {
    const a = Math.abs(decalage);
    camera.aspect = (largeur + a) / hauteur;
    if (a > 0.5) camera.setViewOffset(largeur + a, hauteur, decalage > 0 ? a : 0, 0, largeur, hauteur);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function redimensionner() {
    largeur = Math.max(1, conteneur.clientWidth); hauteur = Math.max(1, conteneur.clientHeight);
    renderer.setPixelRatio(ratio);
    renderer.setSize(largeur, hauteur, false);
    appliquerVue();
    sale = true;
  }
  new ResizeObserver(redimensionner).observe(conteneur);

  /* ---------- Entrées ---------- */
  const touches = new Set();
  const pointeur = { bas: false, x: 0, y: 0, x0: 0, y0: 0, t0: 0, glisse: false, type: 'mouse', survolX: -1, survolY: -1, survolSale: false };
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let interaction = false;
  let derniereActivite = performance.now();
  const bulle = conteneur.querySelector('#bulle');

  const activite = () => {
    derniereActivite = performance.now();
    if (!interaction) { interaction = true; rappels.surInteraction?.(); }
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointeur.bas = true; pointeur.glisse = false; pointeur.type = e.pointerType;
    pointeur.x = pointeur.x0 = e.clientX; pointeur.y = pointeur.y0 = e.clientY; pointeur.t0 = performance.now();
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({ preventScroll: true });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointeur.bas) {
      const dx = e.clientX - pointeur.x, dy = e.clientY - pointeur.y;
      pointeur.x = e.clientX; pointeur.y = e.clientY;
      if (!pointeur.glisse && Math.hypot(e.clientX - pointeur.x0, e.clientY - pointeur.y0) > 6) { pointeur.glisse = true; canvas.classList.add('glisse'); masquerBulle(); }
      if (pointeur.glisse) {
        const k = (pointeur.type === 'touch' ? 0.0065 : 0.0042) * (R.sensibilite || 1);
        marcheur.viser(dx * k, dy * k * 0.9);
        activite(); sale = true;
      }
    } else if (e.pointerType === 'mouse') {
      pointeur.survolX = e.clientX; pointeur.survolY = e.clientY; pointeur.survolSale = true;
    }
  });
  const finPointeur = (e) => {
    if (!pointeur.bas) return;
    pointeur.bas = false;
    canvas.classList.remove('glisse');
    if (!pointeur.glisse && performance.now() - pointeur.t0 < 650 && e.type === 'pointerup') clic(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', finPointeur);
  canvas.addEventListener('pointercancel', finPointeur);
  canvas.addEventListener('pointerleave', () => { if (!pointeur.bas) masquerBulle(); });
  let derniereMolette = 0;
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const t = performance.now();
    if (t - derniereMolette < 220) return;
    derniereMolette = t;
    marcheur.pasEnAvant(e.deltaY < 0 ? 1 : -1);
    activite(); sale = true;
  }, { passive: false });

  const CODES = { KeyW: 'avant', ArrowUp: 'avant', KeyS: 'arriere', ArrowDown: 'arriere', KeyA: 'gauche', KeyD: 'droite', ArrowLeft: 'tg', ArrowRight: 'td', ShiftLeft: 'vite', ShiftRight: 'vite' };
  const cibleClavierOk = (e) => {
    const t = e.target;
    return t === document.body || t === canvas || t === document.documentElement;
  };
  window.addEventListener('keydown', (e) => {
    const c = CODES[e.code];
    if (!c || e.ctrlKey || e.metaKey || e.altKey || !cibleClavierOk(e) || pause) return;
    touches.add(c);
    if (c !== 'vite') e.preventDefault();
    activite(); sale = true;
  });
  window.addEventListener('keyup', (e) => { const c = CODES[e.code]; if (c) touches.delete(c); });
  window.addEventListener('blur', () => touches.clear());

  function entrees() {
    const v = touches.has('vite') ? 1.6 : 1;
    return {
      avant: ((touches.has('avant') ? 1 : 0) - (touches.has('arriere') ? 1 : 0)) * v,
      lateral: (touches.has('droite') ? 1 : 0) - (touches.has('gauche') ? 1 : 0),
      tourne: (touches.has('td') ? 1 : 0) - (touches.has('tg') ? 1 : 0),
    };
  }

  /* ---------- Sélection ---------- */
  function listePick(avecArchi = true) {
    const l = [];
    for (const [id, g] of Object.entries(archi.zones)) if (g.visible && ciblesZone[id]) for (const c of ciblesZone[id]) if (!c.userData.porte || porte.cible === 0) l.push(c);
    if (avecArchi) {
      for (const m of archi.sols) if (m.parent?.visible !== false) l.push(m);
      for (const m of archi.murs) if (m.parent?.visible !== false) l.push(m);
    }
    return l;
  }
  function lancer(x, y, avecArchi = true) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    raycaster.far = 60;
    const hits = raycaster.intersectObjects(listePick(avecArchi), false);
    return hits[0] || null;
  }

  let survol = null, dernierSurvol = 0;
  function majSurvol() {
    if (!pointeur.survolSale) return;
    const t = performance.now();
    if (t - dernierSurvol < 66) return;   // V5 : 15 lancers de rayon par seconde suffisent à l'œil
    dernierSurvol = t;
    pointeur.survolSale = false;
    const h = lancer(pointeur.survolX, pointeur.survolY);
    const u = h?.object.userData || {};
    const c = u.oeuvre ? { oeuvre: u.oeuvre } : u.pupitre ? { pupitre: u.pupitre } : u.socle ? { socle: true } : u.porte && porte.t < 1 ? { porte: true } : null;
    const cle = c ? JSON.stringify(c) : null;
    if (cle !== (survol && JSON.stringify(survol))) {
      if (survol?.oeuvre) surligner(survol.oeuvre, false);
      survol = c;
      if (c?.oeuvre) surligner(c.oeuvre, true);
      canvas.classList.toggle('cible', !!c);
      sale = true;
    }
    if (c) montrerBulle(c, pointeur.survolX, pointeur.survolY);
    else masquerBulle();
  }
  function montrerBulle(c, x, y) {
    const info = rappels.infoSurvol?.(c);
    if (!info) { masquerBulle(); return; }
    if (bulle.dataset.cle !== JSON.stringify(c)) {
      bulle.dataset.cle = JSON.stringify(c);
      bulle.replaceChildren();
      const e = document.createElement('span'); e.className = 'etiquette'; e.textContent = info.etiquette;
      const t = document.createElement('span'); t.className = 'bulle-titre'; t.textContent = info.titre;
      const s = document.createElement('span'); s.className = 'bulle-etat'; s.textContent = info.etat;
      bulle.append(e, t, s);
      bulle.style.setProperty('--accent', info.accent || '#b83a1b');
    }
    const r = conteneur.getBoundingClientRect();
    const bx = Math.min(x - r.left, r.width - 290), by = Math.min(y - r.top, r.height - 90);
    bulle.style.left = `${bx}px`; bulle.style.top = `${by}px`;
    bulle.hidden = false;
  }
  function masquerBulle() { if (!bulle.hidden) { bulle.hidden = true; bulle.dataset.cle = ''; } }
  function surligner(id, oui) { const e = oeuvres3d.get(id); if (e) e.survol = oui; }

  /* Repère de destination au sol */
  const repereSol = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#b83a1b', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  repereSol.position.y = 0.012;
  scene.add(repereSol);
  let repereVie = 0;

  function clic(x, y) {
    activite();
    const h = lancer(x, y);
    if (!h) return;
    const u = h.object.userData;
    if (u.oeuvre) { rappels.surOeuvre?.(u.oeuvre); return; }
    if (u.pupitre) { rappels.surPupitre?.(u.pupitre); return; }
    if (u.socle) { rappels.surSocleFinal?.(); return; }
    if (u.porte) { porte.cible = 1; porte.apres = () => aller({ lieu: 'hall' }); return; }
    let px = h.point.x, pz = h.point.z;
    if (u.mur || h.object.material?.side === THREE.BackSide || Math.abs(h.face?.normal?.y ?? 1) < 0.5) {
      const dx = camera.position.x - px, dz = camera.position.z - pz, d = Math.hypot(dx, dz) || 1;
      px += (dx / d) * 0.8; pz += (dz / d) * 0.8;
    }
    if (!zoneEn(px, pz)) return;
    repereSol.position.x = px; repereSol.position.z = pz; repereVie = 1;
    aller({ x: px, z: pz });
  }

  /* ---------- Déplacements programmés ---------- */
  const voile = conteneur.querySelector('#voile');
  let fonduEnCours = false;

  function destination(c) {
    if (c.oeuvre && dispo.oeuvres[c.oeuvre]) { const v = dispo.oeuvres[c.oeuvre].vue; return { x: v.x, z: v.z, yaw: v.yaw, pitch: -0.07 }; }
    if (c.pupitre && dispo.pupitres[c.pupitre]) { const v = dispo.pupitres[c.pupitre].vue; return { x: v.x, z: v.z, yaw: v.yaw, pitch: -0.3 }; }
    if (c.lieu === 'agora-centre') { const v = dispo.socleFinal.vue; return { x: v.x, z: v.z, yaw: v.yaw, pitch: -0.14 }; }
    if (c.lieu) { const p = pointArrivee(c.lieu); return { x: p.x, z: p.z, yaw: p.yaw, pitch: c.lieu === 'parvis' ? 0.1 : 0 }; }
    if (typeof c.x === 'number') return { x: c.x, z: c.z, yaw: typeof c.yaw === 'number' ? c.yaw : null, pitch: typeof c.pitch === 'number' ? c.pitch : null };
    return null;
  }

  /* ---------- La grande porte ---------- */
  // apres : action à lancer quand la porte est assez ouverte pour passer (synchronisée sur l'animation,
  // pas sur une minuterie : sur un appareil lent, on n'avance jamais vers une porte encore close)
  const porte = { t: 0, cible: 0, duree: DUREE_PORTE, apres: null };
  function majPorte(dt) {
    // elle s'ouvre d'elle-même quand on s'en approche depuis le parvis (clavier, clic au sol)
    if (porte.cible === 0 && zoneCourante === 'parvis' && Math.abs(marcheur.pos.x - PORTE_ENTREE.x) < 4 && marcheur.pos.z - PORTE_ENTREE.z < 7 && marcheur.enMouvement) porte.cible = 1;
    // V4 : elle se referme doucement derrière le visiteur et se rouvre quand il revient vers elle.
    // Porte close, le parvis n'est plus dessiné depuis l'intérieur (tri par portes).
    if (!porte.apres && zoneCourante && zoneCourante !== 'parvis') {
      const dedans = PORTE_ENTREE.z - marcheur.pos.z;
      if (porte.cible === 1 && (zoneCourante !== 'hall' || dedans > PORTE_FERME)) porte.cible = 0;
      else if (porte.cible === 0 && zoneCourante === 'hall' && dedans < PORTE_ROUVRE && Math.abs(marcheur.pos.x - PORTE_ENTREE.x) < 5) porte.cible = 1;
    }
    if (porte.t === porte.cible) return false;
    const pas = dt / (R.calme ? 0.4 : porte.duree);
    porte.t = porte.cible > porte.t ? Math.min(porte.cible, porte.t + pas) : Math.max(porte.cible, porte.t - pas);
    archi.porte.ouvrir(lisse(porte.t));
    if (porte.apres && porte.t >= 0.42) { const f = porte.apres; porte.apres = null; f(); }
    return true;
  }
  const PORTE_FERME = 7.5, PORTE_ROUVRE = 6;
  function placerPorte(ouverte) { porte.t = porte.cible = ouverte ? 1 : 0; porte.apres = null; archi.porte.ouvrir(porte.t); }

  function fondu(milieu) {
    if (fonduEnCours) { milieu(); return; }
    fonduEnCours = true;
    voile.classList.add('actif');
    setTimeout(() => {
      milieu();
      majZoneDepuisPosition(true);
      sale = true;
      requestAnimationFrame(() => requestAnimationFrame(() => { voile.classList.remove('actif'); fonduEnCours = false; }));
    }, 400);
  }

  function aller(c, { surArrivee = null } = {}) {
    const d = destination(c);
    if (!d) return;
    const p = marcheur.pos;
    const ch = nav.chemin(p.x, p.z, d.x, d.z);
    const options = { yawFinal: d.yaw, pitchFinal: d.pitch ?? 0, surArrivee, vitesse: c.lieu === 'hall' && zoneCourante === 'parvis' ? 2.4 : 3.1 };
    if (d.yaw === null) { options.yawFinal = null; options.pitchFinal = marcheur.pitch; }
    activite();
    if (!ch) {
      fondu(() => { marcheur.placer(d.x, d.z, d.yaw ?? marcheur.yaw, d.pitch ?? 0); surArrivee?.(); });
      return;
    }
    const calme = R.calme;
    if ((calme && ch.longueur > 3) || ch.longueur > DIST_FONDU) {
      // fondu jusqu'à quelques mètres de la cible, puis on finit à pied (on garde ses repères)
      const reste = calme ? 0 : 6;
      const pts = ch.points;
      const s = ch.longueur - reste;
      let i = 1, acc = 0;
      while (i < pts.length) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + l >= s) break; acc += l; i++; }
      i = Math.min(i, pts.length - 1);
      const t = Math.max(0, Math.min(1, (s - acc) / Math.max(1e-6, Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))));
      const sx = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, sz = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
      const suite = [[sx, sz], ...pts.slice(i)];
      fondu(() => {
        const dirx = suite[1] ? suite[1][0] - sx : 0, dirz = suite[1] ? suite[1][1] - sz : -1;
        const yaw = reste ? yawVers(dirx, dirz) : (d.yaw ?? marcheur.yaw);
        marcheur.placer(sx, sz, yaw, 0);
        construireZone(zoneEn(d.x, d.z) || zoneCourante);
        if (reste) marcheur.suivre(suite, options);
        else { marcheur.placer(d.x, d.z, d.yaw ?? marcheur.yaw, d.pitch ?? 0); surArrivee?.(); }
      });
      return;
    }
    marcheur.suivre(ch.points, options);
    sale = true;
  }

  function positionner(c) {
    const d = destination(c);
    if (!d) return;
    marcheur.arreter();
    marcheur.placer(d.x, d.z, d.yaw ?? marcheur.yaw, d.pitch ?? 0);
    // revenu sur le parvis : la porte est refermée ; près de l'entrée, côté hall : ouverte
    placerPorte(zoneEn(d.x, d.z) === 'hall' && PORTE_ENTREE.z - d.z < PORTE_FERME);
    majZoneDepuisPosition(true);
    sale = true;
  }

  function majZoneDepuisPosition(immediat = false) {
    const z = zoneEn(marcheur.pos.x, marcheur.pos.z);
    if (z && z !== zoneCourante) changerZone(z, { immediat, initial: zoneCourante === null });
  }

  /* ---------- Matériaux : passage du plâtre à la matière ---------- */
  function majMateriaux(dt) {
    let actif = false;
    for (const e of oeuvres3d.values()) {
      const cible = transmisCourant.has(e.id) ? 1 : 0;
      if (e.t !== cible) {
        e.t = R.calme ? cible : e.t + Math.sign(cible - e.t) * Math.min(Math.abs(cible - e.t), dt * 0.75);
        e.maj();
        actif = true;
      }
      const lueurCible = Math.max(e.pulse, e.survol ? 0.16 : 0);
      if (e.pulse > 0) { e.pulse = Math.max(0, e.pulse - dt * 0.45); actif = true; }
      const m = e.materiau;
      if (Math.abs(m.emissiveIntensity - lueurCible) > 0.002 || (lueurCible > 0 && !m.emissive.equals(e.accent))) {
        m.emissive.copy(e.accent);
        m.emissiveIntensity += (lueurCible - m.emissiveIntensity) * Math.min(1, dt * 10);
        actif = true;
      }
    }
    return actif;
  }

  /* ---------- Projecteurs : attribution et fondus ---------- */
  let prochainTri = 0, tourOmbre = 0;
  function placerSpot(sp, e) {
    sp.e = e;
    if (!e) return;
    const L = e.lumiere, froid = e.salle === 'cosmos' || e.salle === 'agora';
    sp.s.position.copy(L.pos);
    sp.s.target.position.copy(L.vise);
    sp.s.target.updateMatrixWorld();
    sp.change = true;
    sp.s.angle = e.angle ?? (e.cle ? 0.3 : 0.24);
    sp.s.color.set(e.couleur ?? (froid ? '#e4e9ff' : '#ffdcb4'));
  }
  function attribuer(pool, voulus) {
    const ids = new Set(voulus.map((e) => e.id));
    for (const sp of pool) sp.garde = !!sp.e && ids.has(sp.e.id);
    const tenus = new Set(pool.filter((sp) => sp.garde).map((sp) => sp.e.id));
    const manquants = voulus.filter((e) => !tenus.has(e.id) && !pool.some((sp) => sp.suivant === e));
    for (const sp of pool) if (!sp.garde && sp.suivant === undefined) sp.suivant = manquants.shift() ?? null;
  }
  function majSpots(dt, t) {
    if (!spots.length) return false;
    if (t >= prochainTri) {
      prochainTri = t + 0.25;
      const px = marcheur.pos.x, pz = marcheur.pos.z;
      const cands = [];
      if (zoneCourante === 'parvis') LUMIERES_DEHORS.forEach((e, i) => cands.push([i, e]));   // dehors : l'éclairage de la façade
      else {
        for (const e of oeuvres3d.values()) {
          if (!archi.zones[e.salle]?.visible) continue;
          const d = Math.hypot(e.lumiere.x - px, e.lumiere.z - pz) + (zoneCourante === 'nef' ? 3 : 0);
          if (d < 15) cands.push([d, e]);
        }
        // V5 : dans le hall, sa mise en lumière ; dans la nef, les appliques des piliers les plus proches
        if (zoneCourante === 'hall') LUMIERES_HALL.forEach((e, i) => cands.push([i * 0.01, e]));
        if (zoneCourante === 'nef' || zoneCourante === 'hall') for (const e of LUMIERES_NEF) {
          const d = Math.hypot(e.lumiere.x - px, e.lumiere.z - pz) + (zoneCourante === 'hall' ? 40 : 0);
          if (d < 14) cands.push([d, e]);
        }
        cands.sort((a, b) => a[0] - b[0]);
      }
      attribuer(spots.slice(0, N_OMBRES), cands.slice(0, N_OMBRES).map((c) => c[1]));
      attribuer(spots.slice(N_OMBRES), cands.slice(N_OMBRES, N_OMBRES + N_SIMPLES).map((c) => c[1]));
    }
    let actif = false;
    tourOmbre++;
    for (const sp of spots) {
      const voulu = sp.e && sp.garde;
      if (!voulu && sp.i <= 0.001 && sp.suivant !== undefined) { placerSpot(sp, sp.suivant); sp.suivant = undefined; sp.garde = !!sp.e; }
      const cible = sp.e && sp.garde ? (sp.e.force ?? (sp.e.cle ? 1.35 : 1)) : 0;
      if (sp.i !== cible) {
        const pas = R.calme ? 1 : dt * 2.2;
        sp.i = Math.abs(cible - sp.i) <= pas ? cible : sp.i + Math.sign(cible - sp.i) * pas;
        sp.s.intensity = sp.i * INTENSITE;
        sp.change = true;
        actif = true;
      }
      if (sp.ombrant) {
        // V5 : les ombres ne sont plus recalculées à chaque image. Niveau 0 : chaque projecteur
        // ombrant à tour de rôle (30 Hz chacun, invisible sur des sculptures qui tournent lentement) ;
        // niveau ≥ 1 : seulement quand le projecteur change d'œuvre ou d'intensité.
        sp.s.shadow.autoUpdate = false;
        const allume = sp.i > 0.001;
        if (allume && (sp.change || (niveau === 0 && !R.calme && sp.j === tourOmbre % N_OMBRES))) sp.s.shadow.needsUpdate = true;
        sp.change = false;
      }
    }
    return actif;
  }

  /* ---------- Boucle ---------- */
  let sale = true;
  let pause = false;
  let raf = 0;
  let tPrec = performance.now();
  let horloge = 0;
  let moyenne = 1 / 60, dernierReglage = performance.now(), rapides = 0;
  let dernierEnvoi = 0;
  const avant = { x: 0, z: 0, yaw: 0, pitch: 0 };   // réutilisé : aucune allocation par image

  /* Compteur d'images (touche F) : pour vérifier les 60 images/s sur sa propre machine */
  const compteur = document.createElement('div');
  compteur.className = 'compteur-ips';
  compteur.hidden = true;
  compteur.setAttribute('aria-hidden', 'true');
  conteneur.appendChild(compteur);
  let ipsN = 0, ipsT = performance.now(), ipsPire = 0;
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyF' || e.ctrlKey || e.metaKey || e.altKey || !cibleClavierOk(e)) return;
    compteur.hidden = !compteur.hidden;
  });
  function majCompteur(t, dtBrut) {
    ipsN++;
    ipsPire = Math.max(ipsPire, dtBrut);
    if (t - ipsT < 500) return;
    if (!compteur.hidden) {
      const ips = (ipsN * 1000) / (t - ipsT), r = renderer.info.render;
      compteur.textContent = `${ips.toFixed(0)} i/s · pire ${(ipsPire * 1000).toFixed(0)} ms · ${r.calls} appels · ${Math.round(r.triangles / 1000)}k tri · ×${ratio.toFixed(2)} · niv. ${niveau}`;
    }
    ipsN = 0; ipsT = t; ipsPire = 0;
  }

  function regleNiveau(n) {
    if (n === niveau) return;
    niveau = n;
    const r = ratioNiveau();
    if (Math.abs(r - ratio) > 0.01) { ratio = r; redimensionner(); }
    for (const sp of spots) if (sp.ombrant) sp.change = true;
  }

  function boucle(t) {
    raf = requestAnimationFrame(boucle);
    const dtBrut = Math.max(0, (t - tPrec) / 1000);
    const dt = Math.min(0.05, dtBrut);
    tPrec = t;
    if (pause) return;
    horloge += dt;

    const e = entrees();
    avant.x = marcheur.pos.x; avant.z = marcheur.pos.z; avant.yaw = marcheur.yaw; avant.pitch = marcheur.pitch;
    marcheur.maj(dt, e, R.calme);
    const bouge = avant.x !== marcheur.pos.x || avant.z !== marcheur.pos.z || avant.yaw !== marcheur.yaw || avant.pitch !== marcheur.pitch;
    if (bouge) {
      sale = true;
      majZoneDepuisPosition();
      if (t - dernierEnvoi > 100) { dernierEnvoi = t; rappels.surDeplacement?.({ x: marcheur.pos.x, z: marcheur.pos.z, yaw: marcheur.yaw }); }
      if (marcheur.auto || e.avant || e.lateral) masquerBulle();
    }
    if (fileConstruction.length && !bouge) construireZone(fileConstruction.shift());

    if (majPorte(dt)) sale = true;
    for (const id in allumages) {
      const a = allumages[id];
      if (a.t !== a.cible) { regleAllumage(id, Math.min(a.cible, a.t + dt / 1.4)); sale = true; }
    }
    if (interpolerAmbiance(dt)) sale = true;
    if (majMateriaux(dt)) sale = true;
    if (majSpots(dt, horloge)) sale = true;
    if (Math.abs(decalage - decalageCible) > 0.5) { decalage += (decalageCible - decalage) * (1 - Math.exp(-dt * 8)); if (Math.abs(decalage - decalageCible) <= 0.5) decalage = decalageCible; appliquerVue(); sale = true; }
    if (repereVie > 0) { repereVie = Math.max(0, repereVie - dt * 1.2); repereSol.material.opacity = repereVie * 0.9; repereSol.scale.setScalar(1 + (1 - repereVie) * 0.6); sale = true; }
    if (!pointeur.bas && !marcheur.auto) majSurvol();

    // animations du décor (coupées en mode calme) ; elles reçoivent la position du visiteur (V5 : nef réactive)
    poussiereF.objet.visible = !R.calme && zoneCourante !== 'parvis';
    if (!R.calme) {
      for (const id in animations) if (archi.zones[id].visible) animations[id](horloge, dt, marcheur.pos);
      poussiereF.maj(horloge, spots, { dehors: zoneCourante === 'parvis', hauteurPx: renderer.domElement.height, fov: camera.fov });
      if (socle?.temoin.visible) { socle.temoin.rotation.y = horloge * 0.5; socle.temoin.position.y = 1.55 + Math.sin(horloge * 1.2) * 0.05; }
      for (const o of oeuvres3d.values()) if (o.cle && o.groupe.parent?.visible) o.sculpture.rotation.y = Math.sin(horloge * 0.15) * 0.5;
      sale = true;
    }
    if (!sale) return;
    // V5 : plus d'« une image sur deux » au repos : elle faisait saccader les animations à 30 i/s.

    camera.position.set(marcheur.pos.x, marcheur.hauteur(R.vueAssise ? OEIL_ASSIS : HAUTEUR_OEIL, R.calme), marcheur.pos.z);
    camera.rotation.set(marcheur.pitch, marcheur.yaw, 0);
    majPortails(camera);
    renderer.render(scene, camera);
    sale = false;
    majCompteur(t, dtBrut);

    // qualité adaptative, par niveaux (voir ratioNiveau) : on ne descend que si la lenteur dure,
    // on ne remonte qu'après 6 s de marge confortable
    moyenne += (dt - moyenne) * 0.05;
    if (R.qualite === 'auto' && t - dernierReglage > 2000) {
      dernierReglage = t;
      if (moyenne > 1 / 48 && niveau < 3) { regleNiveau(niveau + 1); rapides = 0; }
      else if (moyenne < 1 / 58) { if (++rapides >= 3 && niveau > 0) { regleNiveau(niveau - 1); rapides = 0; } }
      else rapides = 0;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; touches.clear(); }
    else if (!raf) { tPrec = performance.now(); raf = requestAnimationFrame(boucle); }
  });

  /* ---------- Démarrage (V5 : progressif) ----------
     Le musée est construit lieu par lieu en rendant la main au navigateur entre chaque étape :
     le rideau (le plan qui se trace) reste fluide et annonce l'avancement. Les shaders sont
     compilés en parallèle quand la carte le permet, puis chaque texture est envoyée à la carte
     graphique d'avance : plus aucun à-coup à la première entrée dans une salle. */
  const souffle = () => new Promise((r) => setTimeout(r, 0));
  const progres = (f) => rappels.progres?.(f);
  redimensionner();
  const depart = pointArrivee('parvis');
  marcheur.placer(depart.x, depart.z, 0, 0.1);
  changerZone('parvis', { initial: true });
  progres(0.3);
  const ordre = Object.keys(ZONES).sort((a, b) => (a === 'parvis' || a === 'hall' ? -1 : 0) - (b === 'parvis' || b === 'hall' ? -1 : 0));
  for (const [i, id] of ordre.entries()) {
    construireZone(id);
    progres(0.3 + 0.45 * ((i + 1) / ordre.length));
    await souffle();
  }
  fileConstruction.length = 0;
  // la grande porte se clique depuis le parvis
  const impactPorte = new THREE.Mesh(new THREE.BoxGeometry(PORTE_ENTREE.larg, PORTE_ENTREE.h, 0.4).translate(PORTE_ENTREE.x, PORTE_ENTREE.h / 2, PORTE_ENTREE.z + 0.1), new THREE.MeshBasicMaterial({ visible: false }));
  impactPorte.userData = { porte: true };
  archi.zones.parvis.add(impactPorte);
  ciblesZone.parvis.push(impactPorte);
  interpolerAmbiance(0, true);
  camera.position.set(depart.x, HAUTEUR_OEIL, depart.z);
  const visibles = Object.values(archi.zones).map((g) => g.visible);
  for (const g of Object.values(archi.zones)) g.visible = true;   // compiler aussi ce qui est caché
  try { await renderer.compileAsync(scene, camera); } catch { renderer.compile(scene, camera); }
  progres(0.85);
  // textures envoyées d'avance, par paquets
  const textures = new Set();
  scene.traverse((o) => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap']) if (m[k]?.isTexture) textures.add(m[k]);
  });
  let n = 0;
  for (const tx of textures) {
    renderer.initTexture(tx);
    if (++n % 12 === 0) { progres(0.85 + 0.15 * (n / textures.size)); await souffle(); }
  }
  Object.values(archi.zones).forEach((g, i) => { g.visible = visibles[i]; });
  progres(1);
  raf = requestAnimationFrame(boucle);

  /* ---------- API ---------- */
  return {
    aller,
    positionner,
    /* Entrée solennelle : la grande porte s'ouvre d'abord, la lumière du hall se répand
       sur le parvis, puis le visiteur s'avance. Sans animation (réglage calme) : presque immédiat. */
    entrer() {
      activite();
      if (zoneCourante !== 'parvis' || porte.t >= 1) { aller({ lieu: 'hall' }); return; }
      porte.cible = 1;
      porte.apres = () => aller({ lieu: 'hall' });
    },
    majTransmis(ensemble, idNouveau) {
      transmisCourant = new Set(ensemble);
      if (idNouveau && oeuvres3d.has(idNouveau) && !R.calme) oeuvres3d.get(idNouveau).pulse = 0.9;
      majPerles();
      for (const f of crochetsTransmis) f(transmisCourant, R.calme);
      sale = true;
    },
    /* mesure (débogage, tests de performance) : coût de la dernière image */
    infoRendu() {
      const r = renderer.info.render;
      return { appels: r.calls, triangles: r.triangles, zones: Object.entries(archi.zones).filter(([, g]) => g.visible).map(([id]) => id), ratio, niveau, fusion: statsFusion };
    },
    majSceaux(s) { sceauxCourants = { ...s }; for (const [id, p] of pupitres3d) p.sceller(!!s[id]); sale = true; },
    majFinal(f) { socle?.graver(f); sale = true; },
    reglages(r) {
      const qualiteAvant = R.qualite;
      R = { ...R, ...r };
      if (R.qualite !== qualiteAvant) { niveau = 0; ratio = ratioNiveau(); redimensionner(); }
      sale = true;
    },
    pause() { pause = true; touches.clear(); marcheur.v.x = marcheur.v.z = 0; masquerBulle(); },
    reprendre() { pause = false; tPrec = performance.now(); sale = true; },
    decalerVue(px) { decalageCible = px; if (R.calme) { decalage = decalageCible; appliquerVue(); } sale = true; },
    cibleVisee() {
      const fx = -Math.sin(marcheur.yaw), fz = -Math.cos(marcheur.yaw);
      let meilleur = null, score = Infinity;
      const tester = (c, x, z) => {
        const dx = x - marcheur.pos.x, dz = z - marcheur.pos.z, d = Math.hypot(dx, dz);
        if (d > 7 || d < 0.01) return;
        const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d)));
        if (ang > 0.45) return;
        const s = d * (1 + ang * 3);
        if (s < score) { score = s; meilleur = c; }
      };
      for (const [id, p] of Object.entries(dispo.oeuvres)) if (p.salle === zoneCourante) tester({ oeuvre: id }, p.x, p.z);
      const pu = dispo.pupitres[zoneCourante];
      if (pu) tester({ pupitre: zoneCourante }, pu.x, pu.z);
      if (zoneCourante === 'agora') tester({ socle: true }, dispo.socleFinal.x, dispo.socleFinal.z);
      return meilleur;
    },
    oeuvreProche() {
      let meilleur = null, dmin = Infinity;
      for (const [id, p] of Object.entries(dispo.oeuvres)) {
        const d = Math.hypot(p.x - marcheur.pos.x, p.z - marcheur.pos.z) + (p.salle === zoneCourante ? 0 : 100);
        if (d < dmin) { dmin = d; meilleur = id; }
      }
      return dmin < 100 ? meilleur : null;
    },
    joueur: () => ({ x: marcheur.pos.x, z: marcheur.pos.z, yaw: marcheur.yaw }),
    zone: () => zoneCourante,
    focus: () => canvas.focus({ preventScroll: true }),
    _interne: { renderer, scene, camera, marcheur, nav, construits, oeuvres3d, texture, majPortails, spots },
  };
}
