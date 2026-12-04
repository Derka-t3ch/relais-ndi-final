/* =========================================================
   RELAIS — Le Salon Souterrain : la scène 3D
   Rendu, caméra assise, descente en ascenseur, hologrammes, animation
   et nettoyage. La scène ne connaît pas les règles : le contrôleur
   (salon.js) lui dit quoi montrer.

   Pipeline : RenderPass (HDR, MSAA) → UnrealBloomPass (seuil à 1 : seuls
   les néons et hologrammes, plus brillants que blanc, s'illuminent) →
   OutputPass (ACES Filmic + sRGB). En qualité « économe », pas de
   post-traitement : rendu direct, tone mapping identique.
   ========================================================= */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  M, materiaux, construireSalle, construireLustres, construireTable, construireRoue, construireAmbiance,
  construireJetons, construirePuits, sceneEnvironnement, liberer, angleRoue, positionPari,
} from './decor.js';
import { creerCroupier, creerAdversaire } from './personnages.js';
import {
  creerHologramme, dessinerConsigne, dessinerReplique, dessinerPile, dessinerRegles, cadreHolo, envelopper, POLICE_MONO, POLICE_SANS, CROIX,
} from './hologramme.js';
import { ADVERSAIRES, CROUPIER, ENSEIGNES, NOMS_ENSEIGNES, parId as personnage } from './bots.js';

/* ---------- Placement ---------- */

const V = (x, y, z) => new THREE.Vector3(x, y, z);

const PLACES = {
  calculatrice: { pos: V(-1.62, 0, 0.42), pile: [-0.82, 0.62], mise: [-0.52, 0.32], replique: V(-1.0, 1.66, 0.42) },
  flambeur: { pos: V(-1.58, 0, -0.82), pile: [-0.82, -0.6], mise: [-0.5, -0.52], replique: V(-0.95, 1.74, -0.82) },
  miroir: { pos: V(1.62, 0, -0.22), pile: [0.82, -0.02], mise: [0.52, -0.3], replique: V(0.98, 1.66, -0.22) },
  croupier: { pos: V(0.66, 0, -2.42), replique: V(0.34, 2.22, -2.15) },
  joueur: { pile: [0.6, 1.3], mise: [0.78, 1.0] },
};

/** Les quatre angles de caméra (le joueur reste assis : seule la tête bouge) */
export const VUES = Object.freeze({
  ensemble: { nom: 'Vue d\'ensemble', pos: V(0, 1.62, 2.5), cible: V(0, 0.95, -0.55), fov: 55 },
  cartes: { nom: 'Vos cartes et mises', pos: V(0, 1.44, 1.98), cible: V(0, 1.13, 0.86), fov: 44 },
  croupier: { nom: 'Le croupier', pos: V(0.08, 1.36, 2.1), cible: V(0.58, 1.72, -2.42), fov: 40 },
  adversaires: { nom: 'Les adversaires', pos: V(0, 1.38, 2.1), cible: null, fov: 46 },
});

const CARTES_X = [-0.43, 0, 0.43];

/**
 * La rotation sur place : le joueur reste assis et tourne la tête (lacet, en radians).
 * 0 = la table ; +π/2 = à gauche ; −π/2 = à droite ; π = derrière (l'ascenseur).
 */
export const CAPS = Object.freeze({
  table: { nom: 'La table', lacet: 0 },
  gauche: { nom: 'Les tables voisines', lacet: Math.PI / 2 },
  droite: { nom: 'Le bar', lacet: -Math.PI / 2 },
  arriere: { nom: 'L\'ascenseur et la Veilleuse', lacet: Math.PI },
});

/** Lacet ramené entre −π et π */
const normaliser = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Le repère le plus proche d'un lacet */
export function capPour(lacet) {
  const a = normaliser(lacet);
  if (Math.abs(a) < 0.62) return 'table';
  if (Math.abs(a) > 2.5) return 'arriere';
  return a > 0 ? 'gauche' : 'droite';
}

/**
 * Crée le salon dans un canevas.
 * options : { canvas, conteneur, reglages: { calme, qualite }, voile (élément de fondu), surCarte(i), surVue(nom) }
 */
export async function creerSalon3D({ canvas, conteneur, reglages = {}, voile = null, surCarte = () => {}, surVue = () => {}, surCap = () => {}, surFermerRegles = () => {} }) {
  let R = { calme: false, qualite: 'auto', ...reglages };
  const econome = R.qualite === 'econome';

  /* ---------- Rendu ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: econome, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 1);

  const dprMax = () => Math.min(R.qualite === 'haute' ? 2 : R.qualite === 'econome' ? 1 : 1.75, Math.max(1, window.devicePixelRatio || 1));
  let ratio = dprMax();
  renderer.setPixelRatio(ratio);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x070503, 0.06);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 140);

  // Environnement réfléchi : petite scène procédurale passée au PMREM, puis jetée
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = sceneEnvironnement();
  const envRT = pmrem.fromScene(envScene, 0.035);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.85;
  liberer(envScene);
  pmrem.dispose();

  let composer = null, bloom = null;
  if (!econome && renderer.capabilities.isWebGL2) {
    const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: R.qualite === 'haute' ? 4 : 2 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 1.0);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  /* ---------- Lumières (aucune ombre temps réel) ---------- */
  scene.add(new THREE.HemisphereLight(0x9a8468, 0x0c0805, 0.3));
  // le lustre au-dessus du croupier : placé hors de l'axe du regard, il n'allume pas de tache sur le verre
  const lustreTable = new THREE.PointLight(0xffd29a, 5, 8, 2);
  lustreTable.position.set(0.4, 3.4, -2.9);
  const lustreG = new THREE.PointLight(0xffc27a, 9, 12, 2);
  lustreG.position.set(-3.4, 3.6, -3.6);
  const lustreD = new THREE.PointLight(0xffc27a, 9, 12, 2);
  lustreD.position.set(3.4, 3.6, -3.7);
  scene.add(lustreTable, lustreG, lustreD);
  // lumière de face, douce et presque blanche : les visages gardent leurs vraies couleurs
  // (un projecteur plutôt qu'une lumière directionnelle : elle n'éclaire que vers la table, et ne fait pas
  // de reflet aveuglant sur le marbre quand le joueur se retourne vers l'ascenseur)
  const face = new THREE.SpotLight(0xfff0dc, 0.9, 0, 0.8, 0.6, 0);
  face.position.set(0.6, 2.6, 4);
  face.target.position.set(0, 1.2, -0.8);
  scene.add(face, face.target);
  // Pas de contre-jour directionnel : sur le verre noir, son reflet rasant faisait une traînée aveuglante.
  // Le liseré doré des personnages vient du terme de Fresnel ajouté à leurs matériaux (avecRim).
  const spotSculpture = new THREE.SpotLight(0xffd08a, 6, 5, 0.3, 0.7, 2);
  spotSculpture.position.set(M.roue.x, 3.1, M.roue.z + 0.3);
  spotSculpture.target.position.set(M.roue.x, M.table.y + 0.4, M.roue.z);
  scene.add(spotSculpture, spotSculpture.target);
  // derrière le joueur : une lumière chaude pour l'ascenseur, la statue et les banquettes (hors du reflet du verre)
  const lumiereDos = new THREE.PointLight(0xffc27a, 6, 10, 2);
  lumiereDos.position.set(1.2, 5.4, 5.0);
  scene.add(lumiereDos);

  /* ---------- Décor ---------- */
  const mat = materiaux();
  const salle = construireSalle(mat);
  const lustres = construireLustres(mat);
  const table = construireTable(mat);
  const roue = construireRoue(mat);
  const jetons = construireJetons();
  const ambiance = construireAmbiance(mat);
  scene.add(salle, lustres, table, roue, ambiance, jetons.mesh);
  let puits = construirePuits(mat);
  scene.add(puits);

  /* ---------- Personnages ---------- */
  const croupier = creerCroupier();
  croupier.groupe.position.copy(PLACES.croupier.pos);
  croupier.groupe.lookAt(0, 0, 1.5);
  scene.add(croupier.groupe);

  const adversaires = new Map();
  for (const b of ADVERSAIRES) {
    const a = creerAdversaire(b.id);
    const p = PLACES[b.id].pos;
    a.groupe.position.copy(p);
    a.groupe.lookAt(0, 0, p.z * 0.4);
    scene.add(a.groupe);
    adversaires.set(b.id, a);
  }

  /* ---------- Hologrammes ---------- */
  const holos = [];
  const holo = (o) => { const h = creerHologramme(o); holos.push(h); scene.add(h.mesh); return h; };

  const hConsigne = holo({ largeur: 1.1, hauteur: 0.3, px: 1024, teinte: 'ambre', intensite: 1.15, fond: 0.5 });
  hConsigne.mesh.position.set(0, 1.27, 0.52);

  const hCartes = CARTES_X.map((x) => {
    const h = holo({ largeur: 0.37, hauteur: 0.44, px: 512, teinte: 'cyan', intensite: 1.0, lignes: 90, fond: 0.62 });
    h.mesh.position.set(x, 1.06, 1.0);
    h.mesh.userData.carte = true;
    return h;
  });

  const hRepliques = new Map();
  for (const id of [...ADVERSAIRES.map((b) => b.id), CROUPIER.id]) {
    const h = holo({ largeur: 0.78, hauteur: 0.27, px: 768, teinte: personnage.get(id).teinte, intensite: 1.05, fond: 0.4 });
    h.mesh.position.copy(PLACES[id].replique);
    hRepliques.set(id, h);
  }

  // Fiches holographiques des adversaires : portrait + nom + pile
  const hFiches = new Map();
  const portraits = new Map();
  for (const b of ADVERSAIRES) {
    const h = holo({ largeur: 0.5, hauteur: 0.24, px: 640, teinte: b.teinte, intensite: 1.0, lignes: 60, couleursTexture: 0.9, fond: 0.45 });
    const p = PLACES[b.id].pos;
    h.mesh.position.set(p.x * 1.02, 2.0, p.z);
    hFiches.set(b.id, h);
  }

  // Projection lumineuse de la pile du joueur (celles des adversaires sont sur leurs fiches)
  const hPiles = new Map();
  for (const id of ['joueur']) {
    const [x, z] = PLACES[id].pile;
    const h = holo({ largeur: 0.2, hauteur: 0.12, px: 256, teinte: 'ambre', intensite: 1.1, lignes: 30 });
    h.mesh.position.set(x, M.table.y + 0.24, z);
    hPiles.set(id, h);
  }

  // Les règles, en grand au-dessus de la table : masquables d'un clic sur la croix (ou H)
  // (placé dans le haut du champ de la vue d'ensemble, au-dessus de la consigne)
  const hRegles = holo({ largeur: 1.95, hauteur: 0.8, px: 1280, teinte: 'ambre', intensite: 1.0, lignes: 120, fond: 0.72 });
  hRegles.mesh.position.set(0, 1.78, 0.3);

  /* ---------- État de la mise en scène ---------- */
  const etatScene = {
    piles: { joueur: 0, calculatrice: 11, flambeur: 11, miroir: 11 },
    mises: { joueur: 0 },
    cartes: [],
    selection: null,
    survol: null,
    revelation: null,
    cartesActives: false,
    parle: new Map(),           // id → secondes de parole restantes
    vitesseRoue: 0.15,
    pari: null,                 // pari de la roue posé sur le tapis
    lancer: null,               // la roue qui tourne vers un numéro : { debut, duree, de, vers }
    rouleArretee: false,
    survolCroix: false,
  };

  function dessinerFiche(id) {
    const b = personnage.get(id);
    const h = hFiches.get(id);
    const img = portraits.get(id);
    h.dessiner((g, w, hh) => {
      cadreHolo(g, w, hh, { fond: 0.06 });
      const ph = hh - 28, pw = ph * 0.8;
      if (img) { g.globalAlpha = 0.95; g.drawImage(img, 14, 14, pw, ph); g.globalAlpha = 1; }
      g.fillStyle = '#fff';
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.font = `600 ${Math.round(hh * 0.13)}px ${POLICE_MONO}`;
      g.fillText(b.surnom.toUpperCase(), pw + 30, hh * 0.12);
      g.font = `400 ${Math.round(hh * 0.11)}px ${POLICE_SANS}`;
      g.globalAlpha = 0.85;
      g.fillText(b.nom, pw + 30, hh * 0.32);
      envelopper(g, b.style, w - pw - 50).slice(0, 2).forEach((l, i) => g.fillText(l, pw + 30, hh * 0.5 + i * hh * 0.13));
      g.globalAlpha = 1;
      g.font = `700 ${Math.round(hh * 0.13)}px ${POLICE_MONO}`;
      const m = etatScene.mises[id];
      g.fillText(`${etatScene.piles[id]} JETONS${m !== undefined && m !== null ? ` · MISE ${m}` : ''}`, pw + 30, hh * 0.79);
    });
  }

  function dessinerCarte(i) {
    const h = hCartes[i];
    const texte = etatScene.cartes[i] || '';
    const rev = etatScene.revelation;
    const estFaux = rev && rev.indexFaux === i;
    const choisie = etatScene.selection === i;
    h.teinte(rev ? (estFaux ? 'rouge' : 'cyan') : choisie ? 'ambre' : 'cyan');
    h.dessiner((g, w, hh) => {
      cadreHolo(g, w, hh, { fond: choisie || estFaux ? 0.16 : etatScene.survol === i ? 0.13 : 0.07 });
      g.fillStyle = '#fff';
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.font = `700 ${Math.round(hh * 0.1)}px Georgia, serif`;
      g.fillText(ENSEIGNES[i], 26, 28);
      g.font = `600 ${Math.round(hh * 0.045)}px ${POLICE_MONO}`;
      g.fillText(`CARTE ${i + 1} · ${NOMS_ENSEIGNES[i].toUpperCase()}`, 92, 46);
      if (rev) {
        g.textAlign = 'right';
        g.fillText(estFaux ? 'BLUFF' : 'VRAI', w - 26, 46);
        g.textAlign = 'left';
      } else if (choisie) {
        g.textAlign = 'right'; g.fillText('VOTRE CHOIX', w - 26, 46); g.textAlign = 'left';
      }
      g.fillRect(26, 104, w - 52, 2);
      const corps = estFaux && rev.verite ? rev.verite : texte;
      let taille = Math.round(hh * 0.05);
      g.font = `400 ${taille}px ${POLICE_SANS}`;
      let lignes = envelopper(g, corps, w - 52);
      while (lignes.length * taille * 1.3 > hh - 150 && taille > 16) { taille -= 1; g.font = `400 ${taille}px ${POLICE_SANS}`; lignes = envelopper(g, corps, w - 52); }
      if (estFaux && rev.verite) { g.globalAlpha = 0.75; g.font = `600 ${taille}px ${POLICE_SANS}`; g.fillText('En vérité :', 26, 118); g.globalAlpha = 1; g.font = `400 ${taille}px ${POLICE_SANS}`; }
      lignes.forEach((l, k) => g.fillText(l, 26, 118 + (estFaux && rev.verite ? taille * 1.35 : 0) + k * taille * 1.3));
      if (choisie && rev) {
        g.font = `700 ${Math.round(hh * 0.045)}px ${POLICE_MONO}`;
        g.textAlign = 'center';
        g.fillText(estFaux ? '✓ VOTRE CHOIX' : '✗ VOTRE CHOIX', w / 2, hh - 54);
      }
    });
  }

  function dessinerPiles() {
    for (const [id, h] of hPiles) {
      const m = etatScene.mises[id];
      h.dessiner((g, w, hh) => dessinerPile(g, w, hh, { n: etatScene.piles[id], mise: m ?? null, roue: etatScene.pari?.mise || 0 }));
      h.afficher({ instantane: R.calme });
    }
    const liste = [];
    for (const id of ['joueur', ...ADVERSAIRES.map((b) => b.id)]) {
      const [x, z] = PLACES[id].pile;
      const mise = etatScene.mises[id] || 0;
      liste.push({ x, z, n: Math.max(0, etatScene.piles[id] - (id === 'joueur' ? 0 : 0)) });
      if (mise > 0) { const [mx, mz] = PLACES[id].mise; liste.push({ x: mx, z: mz, n: mise, teinte: id === 'joueur' ? 0 : 1 }); }
    }
    const p = etatScene.pari;
    const pos = p && positionPari(p);
    if (pos && p.mise > 0) liste.push({ x: pos[0], z: pos[1], n: p.mise, teinte: 3 });
    jetons.poser(liste);
  }

  // Portraits : chargés en image (SVG local par défaut) puis dessinés dans les fiches
  async function chargerPortraits(source) {
    await Promise.all(ADVERSAIRES.map(async (b) => {
      try {
        const { url } = await source(b.id);
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        await img.decode();
        portraits.set(b.id, img);
      } catch { /* fiche sans portrait : le texte suffit */ }
      dessinerFiche(b.id);
    }));
  }

  /* ---------- Caméra assise ---------- */
  const rig = {
    pos: VUES.ensemble.pos.clone(), cible: VUES.ensemble.cible.clone(), fov: VUES.ensemble.fov,
    posVoulue: VUES.ensemble.pos.clone(), cibleVoulue: VUES.ensemble.cible.clone(), fovVoulu: VUES.ensemble.fov,
    vue: 'ensemble', adversaire: 0,
    pointeur: new THREE.Vector2(), pointeurLisse: new THREE.Vector2(),
    libre: true,                // false pendant la descente
    lacet: 0,                   // rotation de la tête sur place (radians)
    lacetVoulu: null,           // cible d'un bouton ou d'une flèche (null : glisser libre)
    vitesseLacet: 0,            // inertie après un glisser
    cap: 'table',
    degres: 0,
  };

  function vue(nom) {
    const v = VUES[nom];
    if (!v) return;
    let cible = v.cible;
    if (nom === 'adversaires') {
      // chaque appui passe à l'adversaire suivant
      if (rig.vue === 'adversaires') rig.adversaire = (rig.adversaire + 1) % ADVERSAIRES.length;
      const p = PLACES[ADVERSAIRES[rig.adversaire].id].pos;
      cible = V(p.x, 1.55, p.z);
    }
    rig.vue = nom;
    if (rig.cap !== 'table' || Math.abs(normaliser(rig.lacet)) > 0.05) orienter('table');   // un angle de table ramène le regard vers la table
    // en regardant le croupier ou les adversaires, les panneaux du tapis s'effacent pour ne pas les masquer
    const discret = nom === 'croupier' || nom === 'adversaires';
    hConsigne.opacite(discret ? 0.22 : 1);
    hRegles.opacite(discret ? 0.18 : 1);
    for (const h of hCartes) h.opacite(discret ? 0.25 : 1);
    rig.posVoulue.copy(v.pos);
    rig.cibleVoulue.copy(cible);
    rig.fovVoulu = v.fov;
    if (R.calme) { rig.pos.copy(rig.posVoulue); rig.cible.copy(rig.cibleVoulue); rig.fov = rig.fovVoulu; }
    surVue(nom, nom === 'adversaires' ? ADVERSAIRES[rig.adversaire].id : null);
  }

  const tmp = new THREE.Vector3();
  const axeY = new THREE.Vector3(0, 1, 0);
  const regardVers = new THREE.Vector3();   // où le joueur regarde (les automates suivent son regard)

  /** Tourne la tête vers un repère (table, gauche, droite, arriere) par le plus court chemin */
  function orienter(nom) {
    const c = CAPS[nom];
    if (!c) return;
    const depart = rig.lacetVoulu ?? rig.lacet;
    rig.lacetVoulu = depart + normaliser(c.lacet - depart);
    rig.vitesseLacet = 0;
    if (R.calme) rig.lacet = rig.lacetVoulu;
  }
  /** Tourne la tête d'un angle (flèches du clavier) */
  function tourner(angle) {
    rig.lacetVoulu = (rig.lacetVoulu ?? rig.lacet) + angle;
    rig.vitesseLacet = 0;
    if (R.calme) rig.lacet = rig.lacetVoulu;
  }

  function majCamera(dt) {
    if (!rig.libre) return;
    const k = R.calme ? 1 : 1 - Math.exp(-dt * 3.4);
    rig.pos.lerp(rig.posVoulue, k);
    rig.cible.lerp(rig.cibleVoulue, k);
    rig.fov += (rig.fovVoulu - rig.fov) * k;
    // la tête : vers une cible (bouton, flèche), ou sur l'élan d'un glisser
    if (rig.lacetVoulu !== null) {
      rig.lacet += (rig.lacetVoulu - rig.lacet) * (R.calme ? 1 : 1 - Math.exp(-dt * 4.2));
      if (Math.abs(rig.lacetVoulu - rig.lacet) < 0.001) { rig.lacet = rig.lacetVoulu; }
    } else if (!glisser.actif && rig.vitesseLacet) {
      rig.lacet += rig.vitesseLacet * dt;
      rig.vitesseLacet *= Math.exp(-dt * 3.2);
      if (Math.abs(rig.vitesseLacet) < 0.01) rig.vitesseLacet = 0;
    }
    // parallaxe douce à la souris (désactivée en mode calme et pendant un glisser)
    rig.pointeurLisse.lerp(R.calme || glisser.actif ? rig.pointeur.set(0, 0) : rig.pointeur, 1 - Math.exp(-dt * 5));
    const px = rig.pointeurLisse.x, py = rig.pointeurLisse.y;
    camera.position.set(rig.pos.x + px * 0.06, rig.pos.y + py * 0.035, rig.pos.z);
    tmp.set(rig.cible.x + px * 0.28, rig.cible.y + py * 0.14, rig.cible.z).sub(rig.pos).applyAxisAngle(axeY, rig.lacet).add(camera.position);
    camera.lookAt(tmp);
    regardVers.copy(tmp).sub(camera.position).setY(0).normalize().multiplyScalar(3).add(camera.position).setY(1.4);
    if (Math.abs(camera.fov - rig.fov) > 0.01) { camera.fov = rig.fov; camera.updateProjectionMatrix(); }
    // le repère courant et la boussole : annoncés seulement quand ils changent
    const cap = capPour(rig.lacet);
    const degres = Math.round(((-normaliser(rig.lacet) * 180) / Math.PI + 360) % 360);
    if (cap !== rig.cap || Math.abs(degres - rig.degres) >= 3) {
      const change = cap !== rig.cap;
      rig.cap = cap; rig.degres = degres;
      surCap({ cap, nom: CAPS[cap].nom, degres, change });
    }
  }

  /* ---------- Descente en ascenseur ---------- */
  const fondu = (opacite, ms) => new Promise((ok) => {
    if (!voile) { ok(); return; }
    voile.style.transitionDuration = `${ms}ms`;
    voile.style.opacity = String(opacite);
    setTimeout(ok, ms + 20);
  });

  let descente = null;   // { t, duree, ok }
  async function descendre() {
    const assis = () => {
      rig.libre = true;
      rig.pos.copy(VUES.ensemble.pos).add(V(0, R.calme ? 0 : 0.6, R.calme ? 0 : 0.5));
      rig.cible.copy(VUES.ensemble.cible).add(V(0, R.calme ? 0 : -0.5, 0));
      vue('ensemble');
    };
    if (R.calme || !puits) {
      if (voile) { voile.style.opacity = '1'; }
      assis();
      retirerPuits();
      await fondu(0, R.calme ? 300 : 500);
      return;
    }
    rig.libre = false;
    camera.fov = 68; camera.updateProjectionMatrix();
    camera.position.set(M.puits.x, M.puits.haut, 0.25);
    camera.lookAt(M.puits.x, M.puits.haut - 1.2, -1);
    await fondu(0, 350);
    await new Promise((ok) => { descente = { debut: performance.now(), duree: 2.5, ok }; });
    await fondu(1, 220);
    assis();
    retirerPuits();
    await fondu(0, 600);
  }

  function majDescente() {
    if (!descente) return;
    // temps réel (et non le pas d'image borné) : la descente dure 2,5 s même sur une machine lente
    const t = Math.min(1, (performance.now() - descente.debut) / 1000 / descente.duree);
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const y = M.puits.haut - (M.puits.haut - M.puits.bas) * e;
    const vitesse = Math.sin(t * Math.PI);
    camera.position.set(M.puits.x + Math.sin(t * 9) * 0.01 * vitesse, y, 0.25);
    camera.fov = 66 + vitesse * 12;
    camera.updateProjectionMatrix();
    camera.lookAt(M.puits.x, y - 1.2 - vitesse * 0.6, -1);
    if (t >= 1) { const ok = descente.ok; descente = null; ok(); }
  }

  function retirerPuits() {
    if (!puits) return;
    scene.remove(puits);
    // les matériaux néon sont partagés avec la salle : on ne libère que les géométries du puits
    puits.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material && !Object.values(mat).includes(o.material)) o.material.dispose(); });
    puits = null;
  }

  /* ---------- Interaction : survol et clic des cartes ---------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function carteSous(e) {
    if (!etatScene.cartesActives) return null;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(hCartes.filter((h) => h.visible).map((h) => h.mesh), false)[0];
    return hit ? hCartes.findIndex((h) => h.mesh === hit.object) : null;
  }
  /** La croix de l'hologramme des règles est-elle sous le pointeur ? */
  function croixSous(e) {
    if (!hRegles.visible) return false;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObject(hRegles.mesh, false)[0];
    return !!hit?.uv && hit.uv.x > CROIX.u0 && hit.uv.y > CROIX.v0;
  }

  // Glisser (souris ou doigt) pour tourner la tête, avec inertie au lâcher
  const glisser = { actif: false, x: 0, t: 0, parcouru: 0, id: null };
  const surAppui = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    glisser.actif = true; glisser.x = e.clientX; glisser.t = performance.now(); glisser.parcouru = 0; glisser.id = e.pointerId;
    rig.vitesseLacet = 0;
  };
  const surRelache = (e) => {
    if (!glisser.actif || (glisser.id !== null && e.pointerId !== glisser.id)) return;
    glisser.actif = false;
    if (R.calme) rig.vitesseLacet = 0;
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* déjà relâché */ }
  };
  const surMouvement = (e) => {
    const r = canvas.getBoundingClientRect();
    rig.pointeur.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    if (glisser.actif && e.pointerId === glisser.id) {
      const dx = e.clientX - glisser.x;
      const maintenant = performance.now();
      const dt = Math.max(1, maintenant - glisser.t) / 1000;
      glisser.parcouru += Math.abs(dx);
      glisser.x = e.clientX; glisser.t = maintenant;
      if (glisser.parcouru > 6) {
        if (glisser.parcouru - Math.abs(dx) <= 6) { try { canvas.setPointerCapture(e.pointerId); } catch { /* rien */ } }
        const angle = (dx / Math.max(320, r.width)) * Math.PI * 1.1;   // un écran de large ≈ 200°
        rig.lacetVoulu = null;
        rig.lacet += angle;
        rig.vitesseLacet = R.calme ? 0 : THREE.MathUtils.clamp(angle / dt, -6, 6);
        canvas.style.cursor = 'grabbing';
        return;
      }
    }
    const surCroix = croixSous(e);
    etatScene.survolCroix = surCroix;
    const i = carteSous(e);
    if (i !== etatScene.survol) {
      const avant = etatScene.survol;
      etatScene.survol = i;
      if (avant !== null) dessinerCarte(avant);
      if (i !== null) dessinerCarte(i);
    }
    canvas.style.cursor = i !== null || surCroix ? 'pointer' : 'grab';
  };
  const surClic = (e) => {
    if (glisser.parcouru > 6) return;   // c'était un glisser, pas un clic
    if (croixSous(e)) { surFermerRegles(); return; }
    const i = carteSous(e);
    if (i !== null) surCarte(i);
  };
  const surSortie = () => { rig.pointeur.set(0, 0); };
  canvas.addEventListener('pointerdown', surAppui);
  canvas.addEventListener('pointerup', surRelache);
  canvas.addEventListener('pointercancel', surRelache);
  canvas.addEventListener('pointermove', surMouvement);
  canvas.addEventListener('click', surClic);
  canvas.addEventListener('pointerleave', surSortie);

  /* ---------- Taille et qualité adaptative ---------- */
  function redimensionner() {
    const w = conteneur.clientWidth || window.innerWidth, h = conteneur.clientHeight || window.innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    if (composer) { composer.setPixelRatio(ratio); composer.setSize(w, h); }
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(redimensionner);
  ro.observe(conteneur);
  redimensionner();

  let cumul = 0, images = 0;
  function adapter(dt) {
    if (R.qualite !== 'auto') return;
    cumul += dt; images++;
    if (cumul < 1.5) return;
    const moyenne = cumul / images;
    cumul = 0; images = 0;
    if (moyenne > 1 / 45 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); redimensionner(); }
    else if (moyenne < 1 / 58 && ratio < dprMax()) { ratio = Math.min(dprMax(), ratio + 0.25); redimensionner(); }
  }

  /* ---------- Boucle ---------- */
  const horloge = new THREE.Clock();
  let temps = 0, raf = 0, enPause = false, detruit = false;
  const regardJoueur = V(0, 1.3, 2.2);
  const centre = V(0, 1.0, 0);

  function image() {
    raf = requestAnimationFrame(image);
    if (enPause || document.hidden) { horloge.getDelta(); return; }
    const dt = Math.min(0.05, horloge.getDelta());
    temps += dt;
    majDescente();
    majCamera(dt);

    // qui parle : têtes tournées vers lui, sinon vers le joueur
    let orateur = null;
    for (const [id, s] of etatScene.parle) { if (s > 0) { etatScene.parle.set(id, s - dt); orateur = id; } }
    // quand le joueur tourne la tête, les automates suivent son regard
    const distrait = rig.cap !== 'table';
    for (const [id, a] of adversaires) {
      const cible = orateur && orateur !== id ? (orateur === 'croupier' ? PLACES.croupier.pos.clone().setY(1.8) : PLACES[orateur].pos.clone().setY(1.6)) : distrait ? regardVers : regardJoueur;
      a.regarder(cible);
      a.maj(dt, temps, R.calme);
    }
    croupier.regarder(orateur && orateur !== 'croupier' ? PLACES[orateur].pos.clone().setY(1.6) : distrait ? regardVers : etatScene.cartesActives ? centre : regardJoueur);
    croupier.maj(dt, temps, R.calme, orateur === 'croupier');

    // le cylindre tourne, la sculpture veille
    const tournant = roue.userData.tournant;
    if (etatScene.lancer) {
      // la roue du Sablier : plusieurs tours, puis elle ralentit et s'arrête sur le numéro tiré
      const L = etatScene.lancer;
      const t = Math.min(1, (performance.now() - L.debut) / 1000 / L.duree);
      tournant.rotation.y = L.de + (L.vers - L.de) * (1 - Math.pow(1 - t, 3));
      if (t >= 1) { etatScene.lancer = null; etatScene.rouleArretee = true; etatScene.vitesseRoue = 0; }
    } else if (!etatScene.rouleArretee) {
      etatScene.vitesseRoue += ((R.calme ? 0 : 0.15) - etatScene.vitesseRoue) * Math.min(1, dt * 0.6);
      tournant.rotation.y += etatScene.vitesseRoue * dt;
    }
    if (!R.calme) roue.userData.soleil.rotation.y = Math.sin(temps * 0.4) * 0.3;

    for (const h of holos) h.maj(dt, temps, camera, R.calme);
    // les cartes sont un peu plus grandes au survol
    hCartes.forEach((h, i) => { const s = etatScene.survol === i && etatScene.cartesActives ? 1.06 : 1; h.mesh.scale.lerp(tmp.set(s, s, s), Math.min(1, dt * 10)); });

    if (composer) composer.render(dt); else renderer.render(scene, camera);
    adapter(dt);
  }
  raf = requestAnimationFrame(image);

  /* ---------- API pour le contrôleur ---------- */
  const api = {
    renderer,
    vues: Object.keys(VUES),
    vue,
    vueCourante: () => rig.vue,
    orienter,
    tourner,
    capCourant: () => rig.cap,
    descendre,

    /** Affiche ou masque l'hologramme des règles. points : [{ titre, texte }] */
    regles(visible, { points = null, pied = '' } = {}) {
      if (points) hRegles.dessiner((g, w, h) => dessinerRegles(g, w, h, { points, pied }));
      if (visible) hRegles.afficher({ instantane: R.calme }); else hRegles.cacher({ instantane: R.calme });
    },

    /** Le pari de la roue posé sur le tapis (jetons ivoire sur la case choisie) */
    pari(p) {
      etatScene.pari = p ? { ...p } : null;
      dessinerPiles();
    },

    /** Lance la roue : elle s'arrête sur `numero` sous l'index doré. Renvoie la durée en ms. */
    roue(numero) {
      const t = roue.userData.tournant;
      const de = t.rotation.y;
      const cible = angleRoue(numero);
      const reste = ((cible - de) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const tours = R.calme ? 0 : 3;
      etatScene.rouleArretee = false;
      if (R.calme) { t.rotation.y = de + reste; etatScene.rouleArretee = true; return 0; }
      etatScene.lancer = { debut: performance.now(), duree: 2.4, de, vers: de + reste + tours * Math.PI * 2 };
      return 2400;
    },
    chargerPortraits,

    consigne({ titre, sous = '', teinte = 'ambre' }) {
      hConsigne.teinte(teinte);
      hConsigne.dessiner((g, w, h) => dessinerConsigne(g, w, h, { titre, sous }));
      hConsigne.afficher({ instantane: R.calme });
    },

    replique(qui, texte) {
      const h = hRepliques.get(qui);
      if (!h) return;
      const p = personnage.get(qui);
      h.dessiner((g, w, hh) => dessinerReplique(g, w, hh, { nom: qui === 'croupier' ? p.nom : p.surnom, texte }));
      h.afficher({ duree: Math.min(6, 2.5 + texte.length / 22), instantane: R.calme });
      etatScene.parle.set(qui, Math.min(3, 1 + texte.length / 30));
      adversaires.get(qui)?.geste(0.8);
    },

    donne(cartes) {
      etatScene.cartes = cartes.map((c) => c.texte);
      etatScene.selection = null;
      etatScene.revelation = null;
      etatScene.vitesseRoue = R.calme ? 0 : 3.2;
      etatScene.rouleArretee = false;
      etatScene.lancer = null;
      croupier.gesteDonne();
      hCartes.forEach((h, i) => { dessinerCarte(i); setTimeout(() => !detruit && h.afficher({ instantane: R.calme }), R.calme ? 0 : i * 160); });
    },

    activerCartes(on) {
      etatScene.cartesActives = !!on;
      if (!on && etatScene.survol !== null) { const s = etatScene.survol; etatScene.survol = null; dessinerCarte(s); canvas.style.cursor = ''; }
    },

    selection(i) {
      etatScene.selection = i;
      hCartes.forEach((_, k) => dessinerCarte(k));
    },

    revelation({ indexFaux, choix, verite }) {
      etatScene.revelation = { indexFaux, choix, verite };
      etatScene.vitesseRoue = R.calme ? 0 : 2;
      hCartes.forEach((h, k) => { dessinerCarte(k); h.afficher({ instantane: R.calme }); });
    },

    /** Plan B : la carte écartée s'éteint */
    ecarter(i) {
      hCartes[i]?.cacher({ instantane: R.calme });
    },

    cacherCartes() {
      etatScene.cartes = [];
      hCartes.forEach((h) => h.cacher({ instantane: R.calme }));
    },

    mise(qui, n) {
      etatScene.mises[qui] = n;
      if (qui !== 'joueur') { dessinerFiche(qui); adversaires.get(qui)?.geste(1); }
      dessinerPiles();
    },

    piles(piles) {
      Object.assign(etatScene.piles, piles);
      for (const b of ADVERSAIRES) dessinerFiche(b.id);
      dessinerPiles();
    },

    viderMises() {
      etatScene.mises = { joueur: etatScene.mises.joueur ?? 0 };
      for (const b of ADVERSAIRES) dessinerFiche(b.id);
      dessinerPiles();
    },

    montrerFiches() { for (const h of hFiches.values()) h.afficher({ instantane: R.calme }); },

    reglages(r) { R = { ...R, ...r }; },
    pause() { enPause = true; },
    reprendre() { enPause = false; horloge.getDelta(); },

    /** Démontage complet : boucle, écouteurs, géométries, matériaux, textures, cibles de rendu, contexte */
    dispose() {
      if (detruit) return;
      detruit = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', surAppui);
      canvas.removeEventListener('pointerup', surRelache);
      canvas.removeEventListener('pointercancel', surRelache);
      canvas.removeEventListener('pointermove', surMouvement);
      canvas.removeEventListener('click', surClic);
      canvas.removeEventListener('pointerleave', surSortie);
      for (const h of holos) h.dispose();
      retirerPuits();
      liberer(scene);
      envRT.dispose();
      if (composer) { bloom.dispose(); composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); composer.dispose?.(); }
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };

  api.piles(etatScene.piles);
  return api;
}
