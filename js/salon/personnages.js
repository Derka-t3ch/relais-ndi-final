/* =========================================================
   RELAIS — Le Salon Souterrain : le croupier automate et les adversaires
   Bustes 3D stylisés en primitives (aucun modèle à télécharger), matériaux
   PBR et liseré de lumière dorée (rim light) calculé dans le shader :
   la silhouette se détache du fond sans lumière ni ombre supplémentaire.
   Personnages originaux.
   ========================================================= */

import * as THREE from 'three';
import { texture, hdr, avecRim } from './decor.js';

export { avecRim };

/** Un membre (capsule) tendu du point a au point b, dans le repère du parent */
function membre(a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const long = A.distanceTo(B);
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, long - r * 2), 4, 10), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return m;
}

const profil = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));

/* =========================================================
   Le croupier automate : AURUM-7
   ========================================================= */

export function creerCroupier() {
  const rim = 0xffb347;
  const laque = avecRim(new THREE.MeshPhysicalMaterial({ color: 0x07070a, metalness: 0.85, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }), rim, 1.3);
  const or = avecRim(new THREE.MeshPhysicalMaterial({ color: 0xd9a84e, metalness: 1, roughness: 0.22, anisotropy: 0.5 }), 0xffe0a0, 0.6);
  const visiereMat = new THREE.MeshBasicMaterial({ color: hdr(0xffa22a, 3.2) });

  const g = new THREE.Group();
  g.name = 'croupier';

  // colonne et torse à gradins (aplati en profondeur)
  const colonne = new THREE.Mesh(new THREE.LatheGeometry(profil([[0, 0], [0.24, 0], [0.24, 0.05], [0.12, 0.1], [0.1, 0.9], [0, 0.9]]), 24), laque);
  const torse = new THREE.Mesh(new THREE.LatheGeometry(profil([[0, 0.88], [0.15, 0.9], [0.2, 1.05], [0.25, 1.32], [0.27, 1.45], [0.22, 1.52], [0.09, 1.58], [0, 1.6]]), 32), laque);
  torse.scale.set(1.1, 1, 0.68);
  g.add(colonne, torse);
  // plastron : chevrons dorés
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.11 - i * 0.018, 0.009, 6, 24, Math.PI), or);
    c.rotation.z = Math.PI;
    c.position.set(0, 1.42 - i * 0.07, 0.175);
    g.add(c);
  }
  const noeud = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), or);
  noeud.scale.set(1.8, 0.8, 0.5);
  noeud.position.set(0, 1.5, 0.15);
  g.add(noeud);

  // cou : bagues empilées
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05 - i * 0.004, 0.055 - i * 0.004, 0.025, 20), or);
    b.position.y = 1.6 + i * 0.033;
    g.add(b);
  }

  // tête : œuf de laque, visière lumineuse, grille buccale, crête en éventail
  const tete = new THREE.Group();
  tete.position.y = 1.74;
  const crane = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 24), laque);
  crane.scale.set(0.92, 1.25, 1);
  crane.position.y = 0.1;
  tete.add(crane);
  const visiere = new THREE.Mesh(new THREE.CylinderGeometry(0.124, 0.124, 0.026, 32, 1, true, -0.95, 1.9), visiereMat);
  visiere.scale.set(0.93, 1, 1.01);
  visiere.position.y = 0.13;
  tete.add(visiere);
  for (let i = -2; i <= 2; i++) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.07 - Math.abs(i) * 0.012, 0.006), or);
    l.position.set(i * 0.022, 0.02, 0.122 - Math.abs(i) * 0.006);
    tete.add(l);
  }
  const lame = new THREE.BoxGeometry(0.008, 0.2, 0.01);
  lame.translate(0, 0.1, 0);
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(lame, or);
    m.position.set(0, 0.2, -0.03);
    m.rotation.z = (i / 8 - 0.5) * 1.6;
    m.scale.y = 1 - Math.abs(i / 8 - 0.5) * 0.7;
    tete.add(m);
  }
  g.add(tete);

  // bras : épaule dorée, bras, coude, avant-bras, main (articulés pour la donne)
  const bras = [];
  for (const s of [-1, 1]) {
    const epaule = new THREE.Group();
    epaule.position.set(s * 0.29, 1.45, 0);
    epaule.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), or));
    epaule.add(membre([0, 0, 0], [s * 0.04, -0.28, 0.08], 0.034, laque));
    const coude = new THREE.Group();
    coude.position.set(s * 0.04, -0.28, 0.08);
    coude.add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), or));
    coude.add(membre([0, 0, 0], [-s * 0.08, -0.06, 0.3], 0.028, laque));
    const main = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.022, 0.1), or);
    main.position.set(-s * 0.09, -0.065, 0.36);
    coude.add(main);
    epaule.add(coude);
    g.add(epaule);
    bras.push({ epaule, coude, s });
  }

  let geste = 0;
  let cap = 0, capCible = 0;
  return {
    groupe: g,
    tete,
    hauteurTete: 2.0,
    /** Tourne la tête vers un point du monde (angle dans le plan horizontal) */
    regarder(point) {
      const p = g.worldToLocal(point.clone());
      capCible = THREE.MathUtils.clamp(Math.atan2(p.x, p.z), -0.9, 0.9);
    },
    gesteDonne() { geste = 1; },
    maj(dt, t, calme, parle) {
      cap += (capCible - cap) * Math.min(1, dt * 4);
      tete.rotation.y = cap;
      if (!calme) {
        tete.rotation.z = Math.sin(t * 0.7) * 0.03;
        g.position.y = Math.sin(t * 1.3) * 0.004;
        visiereMat.color.copy(hdr(0xffa22a, 2.6 + Math.sin(t * 3) * 0.5 + (parle ? 1 : 0)));
      }
      geste = Math.max(0, geste - dt * 0.9);
      const k = calme ? 0 : Math.sin(geste * Math.PI);
      const [gauche, droite] = bras;
      droite.epaule.rotation.x = -0.25 - k * 0.7;
      droite.coude.rotation.y = -k * 0.5;
      gauche.epaule.rotation.x = -0.25;
    },
  };
}

/* =========================================================
   Les adversaires : bustes paramétrés
   ========================================================= */

/** Motifs dorés du blouson du Flambeur */
function texBlouson() {
  return texture(256, 256, (g, w) => {
    g.fillStyle = '#12141c'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#d6a24a'; g.lineWidth = 3;
    for (let y = 16; y < w; y += 42) {
      for (let x = (y / 42) % 2 ? 4 : 25; x < w; x += 42) {
        g.beginPath(); g.moveTo(x, y + 14); g.lineTo(x + 9, y - 2); g.lineTo(x + 18, y + 14); g.closePath(); g.stroke();
      }
    }
  }, { repeat: [3, 3] });
}

/** Robe dorée de la Calculatrice : écailles de sequins et chevrons Art Déco */
function texRobeOr() {
  return texture(256, 256, (g, w) => {
    g.fillStyle = '#c9963a'; g.fillRect(0, 0, w, w);
    for (let y = 0; y < w + 16; y += 16) {
      for (let x = (y / 16) % 2 ? 0 : 8; x < w + 16; x += 16) {
        const d = g.createRadialGradient(x, y - 4, 1, x, y, 10);
        d.addColorStop(0, '#fff2c0'); d.addColorStop(0.5, '#d9a84e'); d.addColorStop(1, '#7a5218');
        g.fillStyle = d;
        g.beginPath(); g.arc(x, y, 8, 0, Math.PI); g.fill();
      }
    }
    g.strokeStyle = '#4a300c'; g.lineWidth = 3;
    for (let y = 40; y < w; y += 86) { g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + ((x / 32) % 2 ? 14 : 0)); g.stroke(); }
  }, { repeat: [2, 2] });
}

/** Veste sombre du Miroir : laine noire, filets dorés et petits losanges */
function texVesteNoire() {
  return texture(256, 256, (g, w) => {
    g.fillStyle = '#111317'; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(217,174,92,.55)'; g.lineWidth = 1.5;
    for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, w); g.stroke(); }
    g.fillStyle = '#d9ae5c';
    for (let y = 16; y < w; y += 32) for (let x = 16; x < w; x += 32) { g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 4, y); g.lineTo(x, y + 5); g.lineTo(x - 4, y); g.fill(); }
  }, { repeat: [3, 3] });
}

const DEFS = {
  calculatrice: {
    rim: 0xffc060,
    veste: () => new THREE.MeshPhysicalMaterial({ map: texRobeOr(), metalness: 0.75, roughness: 0.3, sheen: 0.6, sheenColor: new THREE.Color(0xfff0c0) }),
    dessous: 0xeee8dc, peau: 0xf0cdb6, cheveux: 0x8a2a10, coiffure: 'carre', epaulettes: 'pointues', accessoire: 'collier',
  },
  flambeur: {
    rim: 0xff7a40,
    veste: () => new THREE.MeshPhysicalMaterial({ map: texBlouson(), metalness: 0.35, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
    dessous: 0xe6dfd2, peau: 0xe2b897, cheveux: 0x9a4a1c, coiffure: 'meche', epaulettes: 'rondes', accessoire: 'bagues',
  },
  miroir: {
    rim: 0x5ee7ff,
    veste: () => new THREE.MeshPhysicalMaterial({ map: texVesteNoire(), metalness: 0.3, roughness: 0.45, sheen: 0.4, sheenColor: new THREE.Color(0x2a6a78) }),
    dessous: 0x15181c, peau: 0xcdb09c, cheveux: 0x0b0c0e, coiffure: 'plaquee', epaulettes: 'rondes', accessoire: 'visiere',
  },
};

/**
 * Un adversaire assis. `cote` : -1 à gauche du joueur, +1 à droite.
 * Le groupe est placé et orienté vers la table par l'appelant.
 */
export function creerAdversaire(id) {
  const d = DEFS[id];
  const veste = avecRim(d.veste(), d.rim, 0.75);
  const peau = avecRim(new THREE.MeshPhysicalMaterial({ color: d.peau, roughness: 0.5, sheen: 0.3, sheenColor: new THREE.Color(0xffd0b0) }), d.rim, 0.45);
  const cheveux = avecRim(new THREE.MeshPhysicalMaterial({ color: d.cheveux, roughness: 0.42, sheen: 1, sheenColor: new THREE.Color(d.cheveux).lerp(new THREE.Color(0xffffff), 0.4) }), d.rim, 0.7);
  const dessous = new THREE.MeshStandardMaterial({ color: d.dessous, roughness: 0.6 });
  const or = new THREE.MeshPhysicalMaterial({ color: 0xe0b050, metalness: 1, roughness: 0.2 });
  const yeux = new THREE.MeshPhysicalMaterial({ color: 0x0a0806, roughness: 0.1, clearcoat: 1 });

  const g = new THREE.Group();
  g.name = id;
  const buste = new THREE.Group();
  g.add(buste);

  // torse : tour de potier élargi aux épaules
  const torse = new THREE.Mesh(new THREE.LatheGeometry(profil([[0, 0.7], [0.17, 0.72], [0.2, 0.95], [0.215, 1.15], [0.235, 1.3], [0.2, 1.36], [0.07, 1.4], [0, 1.41]]), 32), veste);
  torse.scale.set(1.3, 1, 0.72);
  buste.add(torse);
  // plastron (chemise, top) en V
  const v = new THREE.Shape();
  v.moveTo(-0.085, 0.13); v.lineTo(0.085, 0.13); v.lineTo(0, -0.12); v.closePath();
  const plastron = new THREE.Mesh(new THREE.ShapeGeometry(v), dessous);
  plastron.position.set(0, 1.24, 0.158);
  plastron.rotation.x = -0.12;
  buste.add(plastron);
  // revers
  for (const s of [-1, 1]) {
    const revers = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.012), veste);
    revers.position.set(s * 0.06, 1.24, 0.163);
    revers.rotation.set(-0.12, 0, s * 0.33);
    buste.add(revers);
  }
  // épaules
  for (const s of [-1, 1]) {
    const e = d.epaulettes === 'pointues'
      ? new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 4), veste)
      : new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 14), veste);
    e.position.set(s * 0.27, 1.3, 0);
    if (d.epaulettes === 'pointues') { e.rotation.set(0, Math.PI / 4, -s * 1.25); e.scale.set(1, 1.3, 0.8); }
    else e.scale.set(1, 0.85, 0.9);
    buste.add(e);
  }
  // bras posés sur la table, mains vers le tapis
  for (const s of [-1, 1]) {
    buste.add(membre([s * 0.29, 1.28, 0], [s * 0.3, 1.0, 0.2], 0.046, veste));
    buste.add(membre([s * 0.3, 1.0, 0.2], [s * 0.13, 0.97, 0.52], 0.038, veste));
    const main = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 12), peau);
    main.scale.set(1, 0.5, 1.45);
    main.position.set(s * 0.1, 0.955, 0.58);
    buste.add(main);
    if (d.accessoire === 'bagues') {
      const bague = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 16), or);
      bague.rotation.x = Math.PI / 2;
      bague.position.set(s * 0.1, 0.965, 0.61);
      buste.add(bague);
    }
  }

  // cou et tête
  const cou = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.14, 16), peau);
  cou.position.y = 1.43;
  buste.add(cou);
  const tete = new THREE.Group();
  tete.position.y = 1.6;
  const visage = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 24), peau);
  visage.scale.set(0.86, 1.12, 0.95);
  tete.add(visage);
  const menton = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), peau);
  menton.scale.set(1, 0.8, 1);
  menton.position.set(0, -0.065, 0.035);
  tete.add(menton);
  const nez = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.04, 8), peau);
  nez.rotation.x = Math.PI / 2.4;
  nez.position.set(0, -0.005, 0.098);
  tete.add(nez);
  if (d.accessoire !== 'visiere') {
    for (const s of [-1, 1]) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 8), yeux);
      o.scale.set(1.3, 0.8, 0.6);
      o.position.set(s * 0.033, 0.02, 0.087);
      tete.add(o);
      const sourcil = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.005, 0.006), cheveux);
      sourcil.position.set(s * 0.034, 0.044, 0.088);
      sourcil.rotation.z = s * -0.12;
      tete.add(sourcil);
    }
  }
  const levres = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.026, 3, 8), new THREE.MeshPhysicalMaterial({ color: id === 'calculatrice' ? 0x2a0a0c : 0x9a5a4c, roughness: 0.3, clearcoat: 0.6 }));
  levres.rotation.z = Math.PI / 2;
  levres.position.set(0, -0.052, 0.086);
  tete.add(levres);

  // coiffures
  if (d.coiffure === 'carre') {
    const carre = new THREE.Mesh(new THREE.SphereGeometry(0.115, 32, 20, Math.PI * 0.62, Math.PI * 1.76, 0, Math.PI * 0.68), cheveux);
    carre.scale.set(0.95, 1.12, 1.02);
    carre.position.y = 0.012;
    tete.add(carre);
    const frange = new THREE.Mesh(new THREE.SphereGeometry(0.108, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.3), cheveux);
    frange.position.y = 0.02;
    frange.rotation.x = -0.25;
    tete.add(frange);
  } else if (d.coiffure === 'meche') {
    const calotte = new THREE.Mesh(new THREE.SphereGeometry(0.106, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), cheveux);
    calotte.position.set(0, 0.018, -0.01);
    calotte.rotation.x = -0.35;
    tete.add(calotte);
    const meche = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), cheveux);
    meche.scale.set(1.4, 0.7, 1.2);
    meche.position.set(0.02, 0.105, 0.04);
    meche.rotation.z = -0.3;
    tete.add(meche);
  } else {
    const calotte = new THREE.Mesh(new THREE.SphereGeometry(0.105, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), cheveux);
    calotte.position.y = 0.015;
    calotte.rotation.x = -0.18;
    tete.add(calotte);
  }

  // accessoires
  if (d.accessoire === 'collier') {
    const ras = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 8, 32), new THREE.MeshPhysicalMaterial({ color: 0x0b0b0b, roughness: 0.3 }));
    ras.rotation.x = Math.PI / 2;
    ras.position.y = 1.43;
    buste.add(ras);
    for (const [r, y] of [[0.085, 1.33], [0.11, 1.29]]) {
      const c = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0045, 6, 40, Math.PI), or);
      c.rotation.set(Math.PI / 2 + 0.3, 0, Math.PI);
      c.position.set(0, y, 0.05);
      buste.add(c);
    }
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 16), or);
      b.position.set(s * 0.088, -0.04, 0);
      b.rotation.y = Math.PI / 2;
      tete.add(b);
    }
  }
  if (d.accessoire === 'visiere') {
    const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 32, 1, true, -1.25, 2.5), new THREE.MeshPhysicalMaterial({ color: 0xcfe8f5, metalness: 1, roughness: 0.04, side: THREE.DoubleSide, envMapIntensity: 2 }));
    vis.scale.set(0.95, 1, 1.03);
    vis.position.y = 0.022;
    tete.add(vis);
    const liseret = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.0025, 4, 40, 2.5), new THREE.MeshBasicMaterial({ color: hdr(0x5ee7ff, 3) }));
    liseret.rotation.x = Math.PI / 2;           // l'anneau se couche à l'horizontale…
    const pivot = new THREE.Group();
    pivot.rotation.y = 1.25 - Math.PI / 2;       // …et son arc se centre sur le visage
    pivot.scale.set(0.97, 1, 1.05);
    pivot.position.y = 0.002;
    pivot.add(liseret);
    tete.add(pivot);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 20, 1, true), veste);
    col.position.y = 1.43;
    buste.add(col);
  }
  buste.add(tete);

  let cap = 0, capCible = 0, penche = 0, pencheCible = 0, anime = 0;
  const phase = id.length * 1.7;
  return {
    id,
    groupe: g,
    tete,
    hauteurTete: 1.62,
    regarder(point) {
      const p = g.worldToLocal(point.clone());
      capCible = THREE.MathUtils.clamp(Math.atan2(p.x, p.z), -1.0, 1.0);
    },
    /** Petit geste quand il mise ou parle : se penche vers le tapis */
    geste(intensite = 1) { anime = intensite; },
    maj(dt, t, calme) {
      cap += (capCible - cap) * Math.min(1, dt * 3.2);
      tete.rotation.y = cap;
      anime = Math.max(0, anime - dt * 0.8);
      pencheCible = Math.sin(Math.min(1, anime) * Math.PI) * 0.12;
      penche += (pencheCible - penche) * Math.min(1, dt * 5);
      buste.rotation.x = calme ? 0 : penche;
      if (!calme) {
        torse.scale.y = 1 + Math.sin(t * 1.6 + phase) * 0.008;
        tete.rotation.z = Math.sin(t * 0.5 + phase) * 0.04;
        tete.rotation.x = Math.sin(t * 0.37 + phase) * 0.03 - penche * 0.6;
      }
    },
  };
}
