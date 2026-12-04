/* =========================================================
   RELAIS — Le Salon Souterrain : le décor
   Salle circulaire Art Déco (arches lumineuses, colonnes de laiton,
   lustres verticaux), table de jeu en verre noir à grille néon, cylindre
   central surmonté d'une sculpture dorée, jetons et puits d'ascenseur.

   Règles d'économie :
     · aucune ombre temps réel : sol et murs portent un éclairage « cuit »
       dans leurs textures (halo chaud, ombre de contact sous la table) ;
     · les détails répétés (arches, colonnes, tubes des lustres, jetons,
       néons du puits) sont des InstancedMesh : un appel de dessin chacun ;
     · tout est procédural (canevas 2D) : aucune image à télécharger.
   ========================================================= */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROUGES, CASES } from './roue.js';

/* ---------- Mesures (mètres) ---------- */
export const M = Object.freeze({
  table: { y: 0.9, demiX: 1.15, zMin: -2.0, zMax: 1.6, rayon: 0.6 },
  roue: { x: -0.08, z: -1.38 },
  salle: { rayon: 9, hauteur: 7 },
  puits: { x: 80, haut: 78, bas: 2 },
});

/** Couleur HDR (au-delà de 1 : seule cette lumière passe le seuil du bloom) */
export const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

/* ---------- Rim light : un terme de Fresnel ajouté à l'émission ---------- */

/** Ajoute au matériau une lueur de bord (couleur, puissance). Le matériau reste un MeshStandard/Physical normal. */
export function avecRim(materiau, couleur = 0xffb347, force = 1.2, puissance = 3) {
  const uRim = { value: new THREE.Color(couleur).multiplyScalar(force) };
  materiau.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = uRim;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fres = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), ${puissance.toFixed(1)});
        totalEmissiveRadiance += uRim * fres;`);
  };
  materiau.customProgramCacheKey = () => `rim${puissance}`;
  materiau.userData.rim = uRim;
  return materiau;
}

/* ---------- Textures procédurales ---------- */

export function texture(w, h, dessin, { repeat = null, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  dessin(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

/** Sol : marbre noir, marqueterie dorée, halo chaud et ombre de contact cuits dans la texture */
function texSol() {
  return texture(1024, 1024, (g, w, h) => {
    const cx = w / 2, cy = h / 2 + 18;
    g.fillStyle = '#0b0908';
    g.fillRect(0, 0, w, h);
    // veinage du marbre
    g.globalAlpha = 0.07;
    for (let i = 0; i < 140; i++) {
      g.strokeStyle = i % 3 ? '#6b5a48' : '#c9b08a';
      g.lineWidth = 0.6 + (i % 4) * 0.4;
      g.beginPath();
      let x = (i * 97) % w, y = (i * 61) % h;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += 40 + ((i * k) % 30); y += ((i + k) % 2 ? 1 : -1) * (14 + ((i * 7 + k) % 20)); g.lineTo(x, y); }
      g.stroke();
    }
    g.globalAlpha = 1;
    // halo chaud sous la table (lumière cuite)
    const halo = g.createRadialGradient(cx, cy, 20, cx, cy, w * 0.42);
    halo.addColorStop(0, 'rgba(150,92,30,.42)');
    halo.addColorStop(0.45, 'rgba(90,52,18,.18)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, w, h);
    // anneaux et soleil de laiton
    g.strokeStyle = 'rgba(214,170,92,.55)';
    for (const [r, l] of [[0.2, 3], [0.215, 1], [0.33, 2], [0.47, 4], [0.485, 1.2]]) { g.lineWidth = l; g.beginPath(); g.arc(cx, cy, r * w, 0, Math.PI * 2); g.stroke(); }
    g.lineWidth = 1.4;
    g.strokeStyle = 'rgba(214,170,92,.28)';
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * w * 0.215, cy + Math.sin(a) * w * 0.215);
      g.lineTo(cx + Math.cos(a) * w * (i % 2 ? 0.33 : 0.47), cy + Math.sin(a) * w * (i % 2 ? 0.33 : 0.47));
      g.stroke();
    }
    // chevrons sur la couronne extérieure
    g.fillStyle = 'rgba(214,170,92,.35)';
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      g.save(); g.translate(cx + Math.cos(a) * w * 0.4, cy + Math.sin(a) * w * 0.4); g.rotate(a + Math.PI / 2);
      g.beginPath(); g.moveTo(-9, 6); g.lineTo(0, -6); g.lineTo(9, 6); g.lineTo(5, 6); g.lineTo(0, -1); g.lineTo(-5, 6); g.fill();
      g.restore();
    }
    // ombre de contact de la table et du public (ombres simulées)
    g.save();
    g.filter = 'blur(18px)';
    g.fillStyle = 'rgba(0,0,0,.78)';
    const s = w / (2 * M.salle.rayon);
    g.beginPath();
    g.roundRect(cx - M.table.demiX * s * 1.05, cy + (M.table.zMin - 0.05) * s, M.table.demiX * 2 * s * 1.05, (M.table.zMax - M.table.zMin + 0.1) * s, M.table.rayon * s);
    g.fill();
    g.restore();
    // assombrissement vers les murs (occlusion cuite)
    const bord = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.5);
    bord.addColorStop(0, 'rgba(0,0,0,0)');
    bord.addColorStop(1, 'rgba(0,0,0,.85)');
    g.fillStyle = bord;
    g.fillRect(0, 0, w, h);
  });
}

/** Mur : laque vert-nuit cannelée, éventails et chevrons dorés, lumière qui monte du sol */
function texMur() {
  return texture(512, 512, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, '#020605');
    v.addColorStop(0.45, '#06140f');
    v.addColorStop(0.75, '#0b1f17');
    v.addColorStop(1, '#2a2410');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
    // cannelures
    for (let x = 0; x < w; x += 32) {
      g.fillStyle = 'rgba(160,255,210,.025)'; g.fillRect(x + 2, 0, 10, h);
      g.fillStyle = 'rgba(214,170,92,.16)'; g.fillRect(x, 0, 1.5, h);
    }
    // frise d'éventails Art Déco (soleils levants) à hauteur d'yeux
    const yE = h * 0.56;
    for (let x = 64; x < w; x += 128) {
      g.fillStyle = 'rgba(3,10,8,.92)';
      g.beginPath(); g.arc(x, yE, 54, Math.PI, 0); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(224,182,100,.75)';
      g.lineWidth = 2;
      for (const r of [54, 42, 18]) { g.beginPath(); g.arc(x, yE, r, Math.PI, 0); g.stroke(); }
      g.lineWidth = 1.3;
      for (let i = 1; i < 12; i++) {
        const a = Math.PI + (i / 12) * Math.PI;
        g.beginPath(); g.moveTo(x + Math.cos(a) * 18, yE + Math.sin(a) * 18); g.lineTo(x + Math.cos(a) * 42, yE + Math.sin(a) * 42); g.stroke();
      }
      g.fillStyle = 'rgba(224,182,100,.8)';
      g.fillRect(x - 58, yE, 116, 3);
    }
    // chevrons dorés au-dessus de la frise
    g.strokeStyle = 'rgba(214,170,92,.45)';
    g.lineWidth = 2;
    for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, h * 0.4); g.lineTo(x + 16, h * 0.37); g.lineTo(x + 32, h * 0.4); g.stroke(); }
    // plinthe et filets de laiton
    g.fillStyle = 'rgba(214,170,92,.55)';
    g.fillRect(0, h * 0.8, w, 3);
    g.fillRect(0, h * 0.82, w, 1);
    g.fillRect(0, h * 0.36, w, 1.5);
  }, { repeat: [18, 1] });
}

/** Plafond : caissons concentriques */
function texPlafond() {
  return texture(512, 512, (g, w, h) => {
    g.fillStyle = '#050403';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(214,170,92,.35)';
    for (let r = 30; r < w / 2; r += 34) { g.lineWidth = r % 68 ? 1 : 2.5; g.beginPath(); g.arc(w / 2, h / 2, r, 0, Math.PI * 2); g.stroke(); }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 30, h / 2 + Math.sin(a) * 30); g.lineTo(w / 2 + Math.cos(a) * w / 2, h / 2 + Math.sin(a) * w / 2); g.stroke();
    }
  });
}

/**
 * Le tapis : grille néon émissive (rouge, blanc, ambre) sur verre noir.
 * Le haut du canevas est le côté du croupier (z = zMin) : les inscriptions
 * se lisent à l'endroit depuis la place du joueur.
 */
function texTapis() {
  const T = M.table;
  const largeur = T.demiX * 2, longueur = T.zMax - T.zMin;
  const W = 1024, Hc = Math.round(W * (longueur / largeur));
  const px = (x) => ((x + T.demiX) / largeur) * W;
  const pz = (z) => ((z - T.zMin) / longueur) * Hc;
  const t = texture(W, Hc, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, Hc);
    const neon = (couleur, l) => { g.strokeStyle = couleur; g.lineWidth = l; };
    // liseré intérieur (le seul blanc pur : il passe le seuil du bloom)
    neon('#ffffff', 5);
    g.beginPath(); g.roundRect(24, 24, W - 48, Hc - 48, 120); g.stroke();
    neon('#ffb347', 2);
    g.beginPath(); g.roundRect(44, 44, W - 88, Hc - 88, 104); g.stroke();

    // zone du joueur : trois emplacements de carte
    const enseignes = ['♠', '♥', '♦'];
    const noms = ['PIQUE', 'CŒUR', 'CARREAU'];
    [-0.43, 0, 0.43].forEach((x, i) => {
      const x0 = px(x - 0.17), x1 = px(x + 0.17), z0 = pz(0.78), z1 = pz(1.3);
      g.fillStyle = 'rgba(255,179,71,.10)';
      g.fillRect(x0, z0, x1 - x0, z1 - z0);
      neon('rgba(255,210,140,.9)', 3);
      g.strokeRect(x0, z0, x1 - x0, z1 - z0);
      g.fillStyle = i === 1 ? '#ff4a3a' : '#f4e8d0';
      g.font = '700 64px Georgia, serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(enseignes[i], px(x), (z0 + z1) / 2 - 12);
      g.font = '600 20px monospace';
      g.fillStyle = 'rgba(255,220,170,.8)';
      g.fillText(noms[i], px(x), (z0 + z1) / 2 + 40);
    });
    // cercle de mise
    neon('#ffffff', 3);
    g.beginPath(); g.arc(px(0.78), pz(1.0), 46, 0, Math.PI * 2); g.stroke();
    g.font = '600 18px monospace'; g.fillStyle = 'rgba(255,220,170,.85)';
    g.fillText('MISE', px(0.78), pz(1.0) - 68);

    // grille numérotée
    const cols = 6, rangs = 6;
    const gx0 = px(-0.84), gx1 = px(0.84), gz0 = pz(-0.8), gz1 = pz(0.6);
    const cw = (gx1 - gx0) / cols, ch = (gz1 - gz0) / rangs;
    const rouges = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
    for (let r = 0; r < rangs; r++) {
      for (let c = 0; c < cols; c++) {
        const n = (rangs - 1 - r) * cols + c + 1;   // le 1 est du côté du joueur
        const x = gx0 + c * cw, y = gz0 + r * ch;
        g.fillStyle = rouges.has(n) ? 'rgba(255,30,30,.55)' : 'rgba(30,26,24,.9)';
        g.fillRect(x + 5, y + 5, cw - 10, ch - 10);
        neon('rgba(255,235,210,.55)', 2);
        g.strokeRect(x + 5, y + 5, cw - 10, ch - 10);
        g.fillStyle = 'rgba(255,240,225,.85)';
        g.font = '700 30px monospace';
        g.fillText(String(n), x + cw / 2, y + ch / 2);
      }
    }
    neon('#ffb347', 3);
    g.strokeRect(gx0, gz0, gx1 - gx0, gz1 - gz0);
    // bandes latérales : le vocabulaire de la Table de Casse
    const bande = (texte, x0, x1, z0, z1, rot) => {
      neon('rgba(255,179,71,.85)', 2);
      g.strokeRect(px(x0), pz(z1), px(x1) - px(x0), pz(z0) - pz(z1));
      g.save();
      g.translate((px(x0) + px(x1)) / 2, (pz(z0) + pz(z1)) / 2);
      g.rotate(rot);
      g.fillStyle = 'rgba(255,220,170,.9)';
      g.font = '600 24px monospace';
      g.fillText(texte, 0, 0);
      g.restore();
    };
    // les chances simples de la roue : rouge et noir à gauche, pair et impair à droite
    const caseSimple = (texte, x0, x1, z0, z1, rot, fond) => {
      g.fillStyle = fond;
      g.fillRect(px(x0), pz(z1), px(x1) - px(x0), pz(z0) - pz(z1));
      bande(texte, x0, x1, z0, z1, rot);
    };
    caseSimple('ROUGE', -1.06, -0.9, 0.6, -0.1, -Math.PI / 2, 'rgba(255,30,30,.42)');
    caseSimple('NOIR', -1.06, -0.9, -0.1, -0.8, -Math.PI / 2, 'rgba(30,26,24,.9)');
    caseSimple('PAIR', 0.9, 1.06, 0.6, -0.1, Math.PI / 2, 'rgba(255,179,71,.12)');
    caseSimple('IMPAIR', 0.9, 1.06, -0.1, -0.8, Math.PI / 2, 'rgba(255,179,71,.12)');
    // les trois zones (douzaines), entre la grille et les cartes
    ['1–12', '13–24', '25–36'].forEach((t, k) => {
      const x0 = -0.84 + k * 0.56;
      neon('rgba(255,179,71,.85)', 2);
      g.strokeRect(px(x0) + 3, pz(0.63), px(x0 + 0.56) - px(x0) - 6, pz(0.75) - pz(0.63));
      g.fillStyle = 'rgba(255,220,170,.9)';
      g.font = '600 22px monospace';
      g.fillText(`ZONE ${t}`, px(x0 + 0.28), (pz(0.63) + pz(0.75)) / 2);
    });
    // la mise principale : zéro = sécurité
    g.font = '600 15px monospace'; g.fillStyle = 'rgba(255,220,170,.7)';
    g.fillText('0 = SÉCURITÉ', px(0.78), pz(1.0) + 66);

    // emplacement du cylindre
    const rx = px(M.roue.x), rz = pz(M.roue.z);
    for (const [r, c, l] of [[150, '#ffffff', 3], [168, '#ffb347', 2], [190, 'rgba(255,60,40,.8)', 2]]) { neon(c, l); g.beginPath(); g.arc(rx, rz, r, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = 'rgba(255,220,170,.75)';
    g.font = '600 20px monospace';
    g.fillText('L\'OUBLI GAGNE TOUJOURS · SAUF SI ON A UN PLAN', W / 2, pz(-0.95));
  });
  return t;
}

/** Jeton : tranche striée et face à anneau (teintés ensuite par instanceColor) */
function texJetonTranche() {
  return texture(256, 32, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2a2a';
    for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 8, 0, 12, h);
  });
}
function texJetonFace() {
  return texture(128, 128, (g, w) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 10;
    g.setLineDash([12, 12]);
    g.beginPath(); g.arc(w / 2, w / 2, w * 0.43, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
    g.lineWidth = 3;
    g.beginPath(); g.arc(w / 2, w / 2, w * 0.27, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#c9a24a';
    g.beginPath(); g.arc(w / 2, w / 2, w * 0.1, 0, Math.PI * 2); g.fill();
  });
}

/* ---------- Matériaux ---------- */

export function materiaux() {
  return {
    or: new THREE.MeshPhysicalMaterial({ color: 0xb8924e, metalness: 1, roughness: 0.34, anisotropy: 0.6, envMapIntensity: 1.1 }),
    orPoli: new THREE.MeshPhysicalMaterial({ color: 0xe0b86a, metalness: 1, roughness: 0.16, clearcoat: 0.5, clearcoatRoughness: 0.1, envMapIntensity: 1.4 }),
    laque: new THREE.MeshPhysicalMaterial({ color: 0x050506, metalness: 0.3, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1 }),
    neonOr: new THREE.MeshBasicMaterial({ color: hdr(0xffb04a, 2.6) }),
    neonOrDoux: new THREE.MeshBasicMaterial({ color: hdr(0xffa040, 0.85) }),
    neonBlanc: new THREE.MeshBasicMaterial({ color: hdr(0xfff1dc, 2.4) }),
    neonRouge: new THREE.MeshBasicMaterial({ color: hdr(0xff2a20, 2.2) }),
    lustre: new THREE.MeshBasicMaterial({ color: hdr(0xffb85a, 2.4) }),
  };
}

/* ---------- La salle ---------- */

/** Une arche Art Déco : trois arcs concentriques, rayons en soleil, gradins (géométrie fusionnée) */
function geometrieArche({ vif }) {
  const geos = [];
  const arc = (rx, ry, rTube, y0 = 0) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) { const a = Math.PI * (i / 40); pts.push(new THREE.Vector3(Math.cos(a) * rx, y0 + Math.sin(a) * ry, 0)); }
    // pieds droits jusqu'au sol
    pts.unshift(new THREE.Vector3(rx, 0, 0));
    pts.push(new THREE.Vector3(-rx, 0, 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05), 80, rTube, 5, false);
  };
  if (vif) {
    geos.push(arc(1.35, 1.55, 0.028, 2.4));
    geos.push(arc(1.05, 1.2, 0.014, 2.4));
  } else {
    geos.push(arc(1.2, 1.38, 0.01, 2.4));
    geos.push(arc(0.85, 1.0, 0.01, 2.4));
    // soleil levant au-dessus de la porte
    for (let i = 1; i < 12; i++) {
      const a = Math.PI * (i / 12);
      const b = new THREE.BoxGeometry(0.012, 0.8, 0.012);
      b.translate(0, 0.4 + 0.18, 0);
      b.rotateZ(a - Math.PI / 2);
      b.translate(0, 2.4, 0);
      geos.push(b);
    }
    // gradins
    for (let k = 0; k < 3; k++) {
      const b = new THREE.BoxGeometry(0.9 - k * 0.28, 0.02, 0.02);
      b.translate(0, 4.15 + k * 0.12, 0);
      geos.push(b);
    }
  }
  return mergeGeometries(geos.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; }));
}

/** Colonne à gradins (laiton), posée au sol */
function geometrieColonne() {
  const parts = [
    [0.36, 0.2, 0.36, 0.1], [0.26, 4.6, 0.26, 0.2], [0.34, 0.12, 0.34, 4.8], [0.42, 0.12, 0.42, 4.92], [0.5, 0.14, 0.5, 5.04],
  ].map(([w, h, d, y]) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(0, y + h / 2, 0); return b; });
  return mergeGeometries(parts);
}

/** Matrices d'une couronne d'objets tournés vers le centre */
function couronne(n, rayon, { decalage = 0, y = 0, saut = null } = {}) {
  const out = [];
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const a = decalage + (i / n) * Math.PI * 2;
    if (saut && saut(a)) continue;
    o.position.set(Math.sin(a) * rayon, y, Math.cos(a) * rayon);
    o.lookAt(0, y, 0);
    o.updateMatrix();
    out.push(o.matrix.clone());
  }
  return out;
}

function instances(geo, mat, matrices) {
  const m = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((x, i) => m.setMatrixAt(i, x));
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingSphere();
  return m;
}

export function construireSalle(mat) {
  const S = M.salle;
  const g = new THREE.Group();
  g.name = 'salle';

  // marbre poli, mais reflet des lampes atténué : en se retournant, la lumière de face ne fait pas de tache aveuglante au sol
  const sol = new THREE.Mesh(new THREE.CircleGeometry(S.rayon + 0.5, 96), new THREE.MeshPhysicalMaterial({ map: texSol(), roughness: 0.28, metalness: 0.05, specularIntensity: 0.5, envMapIntensity: 0.55 }));
  sol.rotation.x = -Math.PI / 2;
  g.add(sol);

  const mur = new THREE.Mesh(new THREE.CylinderGeometry(S.rayon, S.rayon, S.hauteur, 96, 1, true), new THREE.MeshStandardMaterial({ map: texMur(), roughness: 0.55, metalness: 0.2, side: THREE.BackSide }));
  mur.position.y = S.hauteur / 2;
  g.add(mur);

  const plafond = new THREE.Mesh(new THREE.CircleGeometry(S.rayon, 64), new THREE.MeshStandardMaterial({ map: texPlafond(), roughness: 0.7 }));
  plafond.rotation.x = Math.PI / 2;
  plafond.position.y = S.hauteur;
  g.add(plafond);

  // Arches et colonnes : dix de chaque, instanciées (la porte de l'ascenseur, derrière le joueur, reste sombre)
  const derriere = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.3;
  const posArches = couronne(10, S.rayon - 0.25, { decalage: Math.PI / 10, saut: derriere });
  g.add(instances(geometrieArche({ vif: true }), mat.neonOr, posArches));
  g.add(instances(geometrieArche({ vif: false }), mat.neonOrDoux, posArches));
  g.add(instances(geometrieColonne(), mat.or, couronne(10, S.rayon - 0.35, { saut: (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.1 })));   // pas de colonne devant l'ascenseur

  // Frise lumineuse continue en haut des murs
  const frise = new THREE.Mesh(new THREE.TorusGeometry(S.rayon - 0.08, 0.018, 6, 160), mat.neonOr);
  frise.rotation.x = Math.PI / 2;
  frise.position.y = 5.35;
  g.add(frise);

  // Le bar du fond : étagères rétroéclairées derrière le croupier (lumière lointaine, floutée par le brouillard)
  const etageres = [];
  const o = new THREE.Object3D();
  for (let k = 0; k < 3; k++) {
    for (let i = -6; i <= 6; i++) {
      const a = Math.PI + i * 0.05;
      o.position.set(Math.sin(a) * (S.rayon - 0.6), 1.2 + k * 0.42, Math.cos(a) * (S.rayon - 0.6));
      o.lookAt(0, o.position.y, 0);
      o.scale.set(1, 0.5 + ((i * 7 + k * 3) % 5) * 0.12, 1);
      o.updateMatrix();
      etageres.push(o.matrix.clone());
    }
  }
  // les étagères du bar de droite (derrière le comptoir de construireAmbiance)
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i <= 22; i++) {
      const a = 1.24 + i * 0.036;
      o.position.set(Math.sin(a) * (S.rayon - 0.55), 1.25 + k * 0.42, Math.cos(a) * (S.rayon - 0.55));
      o.lookAt(0, o.position.y, 0);
      o.scale.set(1, 0.5 + ((i * 5 + k * 7) % 5) * 0.12, 1);
      o.updateMatrix();
      etageres.push(o.matrix.clone());
    }
  }
  const bouteille = new THREE.CylinderGeometry(0.035, 0.04, 0.3, 8);
  bouteille.translate(0, 0.15, 0);
  const bouteilles = instances(bouteille, new THREE.MeshBasicMaterial({ color: 0xffffff }), etageres);
  const teintes = [hdr(0xff9a3a, 0.75), hdr(0xffc45a, 0.6), hdr(0xb8502a, 0.8), hdr(0xffe0a0, 0.5)];
  etageres.forEach((_, i) => bouteilles.setColorAt(i, teintes[(i * 5) % teintes.length]));
  bouteilles.instanceColor.needsUpdate = true;
  g.add(bouteilles);

  return g;
}

/**
 * Lustres : grappes de tubes verticaux dorés sur deux étages, couronnes de laiton
 * à gradins et pampille centrale. Trois InstancedMesh pour tous les lustres.
 */
export function construireLustres(mat) {
  const g = new THREE.Group();
  const lustres = [
    { x: 0, z: -0.4, bas: 3.7, r: 0.5, n: 22 },
    { x: -3.4, z: -3.6, bas: 3.9, r: 0.42, n: 18 },
    { x: 3.4, z: -3.7, bas: 3.9, r: 0.42, n: 18 },
    { x: -1.9, z: -5.8, bas: 4.2, r: 0.38, n: 16 },   // décalé : pas de reflet dans l'axe du regard
    { x: -5.6, z: 0.4, bas: 4.3, r: 0.36, n: 14 },
    { x: 5.6, z: 0.4, bas: 4.3, r: 0.36, n: 14 },
    { x: -3.3, z: 4.6, bas: 4.2, r: 0.4, n: 16 },     // derrière le joueur : visibles en se retournant
    { x: 3.3, z: 4.6, bas: 4.2, r: 0.4, n: 16 },
  ];
  const tube = new THREE.CylinderGeometry(0.016, 0.016, 1, 6);
  tube.translate(0, -0.5, 0);
  const tige = new THREE.CylinderGeometry(0.004, 0.004, 1, 4);
  tige.translate(0, -0.5, 0);
  const anneau = new THREE.TorusGeometry(1, 0.02, 6, 40);
  const mTubes = [], mTiges = [], mAnneaux = [];
  const o = new THREE.Object3D();
  const plafond = M.salle.hauteur;
  const poser = (liste, x, y, z, sx, sy, sz, rx = 0) => { o.position.set(x, y, z); o.rotation.set(rx, 0, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); liste.push(o.matrix.clone()); };
  for (const L of lustres) {
    for (let i = 0; i < L.n; i++) {
      const a = (i / L.n) * Math.PI * 2;
      const r = i % 2 ? L.r : L.r * 0.62;
      const longueur = 0.7 + ((i * 37) % 9) * 0.1 + (i % 2 ? 0 : 0.35);
      const haut = L.bas + longueur;
      poser(mTubes, L.x + Math.cos(a) * r, haut, L.z + Math.sin(a) * r, 1, longueur, 1);
      poser(mTiges, L.x + Math.cos(a) * r, plafond, L.z + Math.sin(a) * r, 1, plafond - haut, 1);
    }
    // étage inférieur : une couronne de tubes courts, plus bas, autour de la pampille
    const nb = Math.round(L.n / 2);
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * Math.PI * 2 + 0.2;
      poser(mTubes, L.x + Math.cos(a) * L.r * 0.32, L.bas - 0.05, L.z + Math.sin(a) * L.r * 0.32, 0.8, 0.45, 0.8);
    }
    poser(mTubes, L.x, L.bas + 0.2, L.z, 1.6, 1.1, 1.6);       // pampille centrale
    poser(mTiges, L.x, plafond, L.z, 2, plafond - L.bas - 1.5, 2);
    // couronnes de laiton à gradins
    poser(mAnneaux, L.x, L.bas + 1.5, L.z, L.r + 0.05, L.r + 0.05, 1, Math.PI / 2);
    poser(mAnneaux, L.x, L.bas + 1.62, L.z, L.r * 0.72, L.r * 0.72, 1, Math.PI / 2);
    poser(mAnneaux, L.x, L.bas + 1.72, L.z, L.r * 0.42, L.r * 0.42, 1, Math.PI / 2);
    poser(mAnneaux, L.x, L.bas - 0.32, L.z, L.r * 0.36, L.r * 0.36, 1, Math.PI / 2);
  }
  g.add(instances(tube, mat.lustre, mTubes));
  g.add(instances(tige, mat.or, mTiges));
  g.add(instances(anneau, mat.or, mAnneaux));
  g.userData.lustres = lustres;
  return g;
}

/* ---------- La table ---------- */

function formeStade(demiX, zMin, zMax, r) {
  const s = new THREE.Shape();
  // dans le plan de la forme : x = x, y = -z (on couche ensuite la forme)
  s.moveTo(-demiX + r, -zMax);
  s.lineTo(demiX - r, -zMax);
  s.quadraticCurveTo(demiX, -zMax, demiX, -zMax + r);
  s.lineTo(demiX, -zMin - r);
  s.quadraticCurveTo(demiX, -zMin, demiX - r, -zMin);
  s.lineTo(-demiX + r, -zMin);
  s.quadraticCurveTo(-demiX, -zMin, -demiX, -zMin - r);
  s.lineTo(-demiX, -zMax + r);
  s.quadraticCurveTo(-demiX, -zMax, -demiX + r, -zMax);
  return s;
}

/** UV planaires (x, z) normalisées sur l'emprise de la table */
function uvTable(geo) {
  const T = M.table;
  const p = geo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) + T.demiX) / (T.demiX * 2);
    uv[i * 2 + 1] = (T.zMax - p.getZ(i)) / (T.zMax - T.zMin);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function construireTable(mat) {
  const T = M.table;
  const g = new THREE.Group();
  g.name = 'table';
  const coucher = (geo) => { geo.rotateX(-Math.PI / 2); return geo; };

  // Plateau de verre noir réfléchissant, grille néon en émissif
  const tapis = new THREE.MeshPhysicalMaterial({
    // verre noir : reflets de l'environnement, mais reflet spéculaire des lampes atténué (pas de tache aveuglante)
    color: 0x030304, metalness: 0.15, roughness: 0.16, specularIntensity: 0.25,
    emissive: 0xffffff, emissiveMap: texTapis(), emissiveIntensity: 1.15, envMapIntensity: 1.2,
  });
  const plateauGeo = coucher(new THREE.ShapeGeometry(formeStade(T.demiX - 0.06, T.zMin + 0.06, T.zMax - 0.06, T.rayon - 0.06), 24));
  uvTable(plateauGeo);
  const plateau = new THREE.Mesh(plateauGeo, tapis);
  plateau.position.y = T.y;
  g.add(plateau);

  // Bordure de laiton brossé (anneau extrudé)
  const anneau = formeStade(T.demiX + 0.06, T.zMin - 0.06, T.zMax + 0.06, T.rayon + 0.06);
  anneau.holes.push(formeStade(T.demiX - 0.06, T.zMin + 0.06, T.zMax - 0.06, T.rayon - 0.06));
  const bord = new THREE.Mesh(coucher(new THREE.ExtrudeGeometry(anneau, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 24 })), mat.or);
  bord.position.y = T.y - 0.04;
  g.add(bord);

  // Néon courant le long du bord intérieur (ambre) et sous la bordure (rouge-blanc)
  const contour = (dx, dz, y) => {
    const pts = formeStade(T.demiX + dx, T.zMin - dz, T.zMax + dz, T.rayon + dx).getSpacedPoints(160).map((p) => new THREE.Vector3(p.x, y, -p.y));
    return new THREE.CatmullRomCurve3(pts, true);
  };
  g.add(new THREE.Mesh(new THREE.TubeGeometry(contour(-0.075, -0.075, T.y + 0.012), 320, 0.006, 5, true), mat.neonOr));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(contour(0.02, 0.02, T.y - 0.11), 320, 0.009, 5, true), mat.neonBlanc));

  // Caisson de laque noire et deux piétements à gradins
  const caisson = new THREE.Mesh(coucher(new THREE.ExtrudeGeometry(formeStade(T.demiX, T.zMin, T.zMax, T.rayon), { depth: 0.16, bevelEnabled: false, curveSegments: 24 })), mat.laque);
  caisson.position.y = T.y - 0.22;
  g.add(caisson);
  const profil = [[0, 0], [0.42, 0], [0.42, 0.04], [0.3, 0.08], [0.16, 0.12], [0.12, 0.62], [0.22, 0.66], [0.28, 0.7], [0, 0.7]].map(([x, y]) => new THREE.Vector2(x, y));
  const pied = new THREE.LatheGeometry(profil, 32);
  for (const z of [-1.1, 0.7]) {
    const p = new THREE.Mesh(pied, mat.laque);
    p.position.set(0, 0, z);
    g.add(p);
    const bague = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 6, 32), mat.neonOr);
    bague.rotation.x = Math.PI / 2;
    bague.position.set(0, 0.5, z);
    g.add(bague);
  }
  return g;
}

/** Le cylindre central (roulette) et la sculpture dorée qui le surmonte */
export function construireRoue(mat) {
  const g = new THREE.Group();
  g.position.set(M.roue.x, M.table.y, M.roue.z);
  const cuve = new THREE.Mesh(new THREE.LatheGeometry([[0.36, 0], [0.5, 0.02], [0.52, 0.1], [0.49, 0.14], [0.46, 0.13]].map(([x, y]) => new THREE.Vector2(x, y)), 64), mat.laque);
  g.add(cuve);
  const rebord = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.014, 8, 96), mat.orPoli);
  rebord.rotation.x = Math.PI / 2;
  rebord.position.y = 0.14;
  g.add(rebord);

  // Le plateau tournant : 37 cases (rouge, noir, or), numéros lumineux
  const disque = texture(512, 512, (c, w) => {
    const n = CASES;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      c.fillStyle = i === 0 ? '#c9a24a' : ROUGES.has(i) ? '#b8140f' : '#0c0b0b';
      c.beginPath(); c.moveTo(w / 2, w / 2); c.arc(w / 2, w / 2, w / 2, a0, a1); c.closePath(); c.fill();
      c.save(); c.translate(w / 2, w / 2); c.rotate((a0 + a1) / 2 + Math.PI / 2);
      c.fillStyle = '#fff3dc'; c.font = '700 17px monospace'; c.textAlign = 'center';
      c.fillText(String(i), 0, -w / 2 + 22); c.restore();
    }
    c.fillStyle = '#0a0806';
    c.beginPath(); c.arc(w / 2, w / 2, w * 0.3, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#d6a24a'; c.lineWidth = 6;
    c.beginPath(); c.arc(w / 2, w / 2, w * 0.3, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; c.beginPath(); c.moveTo(w / 2, w / 2); c.lineTo(w / 2 + Math.cos(a) * w * 0.3, w / 2 + Math.sin(a) * w * 0.3); c.stroke(); }
  });
  const plateau = new THREE.Mesh(new THREE.CircleGeometry(0.44, 64), new THREE.MeshStandardMaterial({ map: disque, emissiveMap: disque, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.3 }));
  plateau.rotation.x = -Math.PI / 2;
  plateau.position.y = 0.1;
  g.add(plateau);

  // Tourelle et sculpture : le Sablier d'Or, sur un socle à gradins, couronné d'un soleil
  const socle = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.12, 0.04], [0.09, 0.05], [0.09, 0.09], [0.06, 0.1], [0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 32), mat.orPoli);
  socle.position.y = 0.1;
  const sablierProfil = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const r = 0.018 + 0.075 * Math.pow(Math.abs(Math.cos(t * Math.PI)), 0.75);
    sablierProfil.push(new THREE.Vector2(r, t * 0.34));
  }
  const sablier = new THREE.Mesh(new THREE.LatheGeometry(sablierProfil, 40), mat.orPoli);
  sablier.position.y = 0.2;
  const tournant = new THREE.Group();
  tournant.add(plateau, socle, sablier);
  // soleil de lames dorées
  const lame = new THREE.BoxGeometry(0.008, 0.16, 0.004);
  lame.translate(0, 0.08, 0);
  const lames = [];
  const o = new THREE.Object3D();
  for (let i = 0; i < 13; i++) {
    o.position.set(0, 0.56, 0);
    o.rotation.set(0, 0, (i / 12 - 0.5) * 1.9);
    o.updateMatrix();
    lames.push(o.matrix.clone());
  }
  const soleil = instances(lame, mat.orPoli, lames);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.006, 6, 48), mat.neonOr);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.205;
  // l'index de la roue : un chevron doré côté joueur, la case qui s'arrête dessous a gagné
  const index = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 3), mat.neonOr);
  index.rotation.x = -Math.PI / 2;
  index.position.set(0, 0.17, 0.5);
  g.add(tournant, soleil, halo, index);
  g.userData = { tournant, soleil, sablier };
  return g;
}

/**
 * Angle du plateau de la roue qui amène la case `numero` sous l'index (côté joueur).
 * La case i occupe, sur le disque, l'angle ((i + 0,5) / 37) · 2π ; tourner le plateau
 * de θ autour de y la fait passer à l'angle a − θ, et l'index est à l'angle π/2 (+z).
 */
export const angleRoue = (numero) => ((numero + 0.5) / CASES) * Math.PI * 2 - Math.PI / 2;

/** Où poser les jetons d'un pari de la roue sur le tapis : [x, z] */
export function positionPari(p) {
  if (!p) return null;
  const simples = { rouge: [-0.98, 0.25], noir: [-0.98, -0.45], pair: [0.98, 0.25], impair: [0.98, -0.45] };
  if (simples[p.type]) return simples[p.type];
  const zone = /^zone([123])$/.exec(p.type);
  if (zone) return [-0.56 + 0.56 * (Number(zone[1]) - 1), 0.69];
  if (p.type === 'plein' && p.numero >= 1 && p.numero <= 36) {
    const c = (p.numero - 1) % 6, r = 5 - Math.floor((p.numero - 1) / 6);
    return [-0.84 + (c + 0.5) * 0.28, -0.8 + (r + 0.5) * (1.4 / 6)];
  }
  return null;
}

/* ---------- L'ambiance à 360° : ce qu'on voit en tournant la tête ----------
   Angles mesurés comme pour les arches : a = 0 derrière le joueur (l'ascenseur),
   a = π devant (le croupier), a = π/2 à droite (le bar), a = −π/2 à gauche
   (les tables voisines). Tout ce qui se répète est instancié. */

/** Un objet posé au sol à l'angle a, au rayon r, tourné vers le centre */
function surCercle(a, r, { y = 0, echelle = 1, tour = 0 } = {}) {
  const o = new THREE.Object3D();
  o.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
  o.lookAt(0, y, 0);
  o.rotateY(tour);
  o.scale.setScalar(echelle);
  o.updateMatrix();
  return o.matrix.clone();
}

/** Une palme : feuille allongée, effilée, pliée en V et retombante (le long de +x) */
function geometriePalme() {
  const geo = new THREE.PlaneGeometry(1, 1, 10, 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + 0.5, v = p.getY(i);
    const largeur = Math.sin(Math.min(1, x * 1.15) * Math.PI) * 0.16 + 0.01;
    p.setXYZ(i, x, -0.42 * x * x - Math.abs(v) * 0.06, v * largeur);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Texture des cloisons et paravents : laque vert-nuit, arche à gradins et soleil dorés */
function texParavent() {
  return texture(256, 512, (g, w, h) => {
    g.fillStyle = '#04120d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d9ae5c'; g.lineWidth = 4;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.lineWidth = 2;
    g.strokeRect(22, 22, w - 44, h - 44);
    // arche à gradins
    g.beginPath();
    g.moveTo(44, h - 40); g.lineTo(44, 190); g.lineTo(64, 190); g.lineTo(64, 160); g.lineTo(84, 160);
    g.quadraticCurveTo(w / 2, 70, w - 84, 160); g.lineTo(w - 64, 160); g.lineTo(w - 64, 190); g.lineTo(w - 44, 190); g.lineTo(w - 44, h - 40);
    g.stroke();
    // soleil levant
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI + (i / 12) * Math.PI;
      g.beginPath(); g.moveTo(w / 2, 300); g.lineTo(w / 2 + Math.cos(a) * 80, 300 + Math.sin(a) * 80); g.stroke();
    }
    g.beginPath(); g.arc(w / 2, 300, 26, Math.PI, 0); g.fillStyle = '#d9ae5c'; g.fill();
    // filets verticaux et chevrons
    for (let y = 330; y < h - 50; y += 22) { g.beginPath(); g.moveTo(70, y + 10); g.lineTo(w / 2, y); g.lineTo(w - 70, y + 10); g.stroke(); }
  });
}

/** Velours capitonné des banquettes */
function texVelours() {
  return texture(256, 128, (g, w, h) => {
    const d = g.createLinearGradient(0, 0, 0, h);
    d.addColorStop(0, '#0f3a2c'); d.addColorStop(1, '#06201a');
    g.fillStyle = d; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2;
    for (let y = -h; y < h * 2; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + w / 2); g.stroke(); g.beginPath(); g.moveTo(0, y + w / 2); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#d9ae5c';
    for (let y = 16; y < h; y += 32) for (let x = ((y / 32) % 2) * 16 + 8; x < w; x += 32) { g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill(); }
  }, { repeat: [3, 1] });
}

/** Façade du bar : laque noire, cannelures et bandeau d'or */
function texComptoir() {
  return texture(512, 128, (g, w, h) => {
    g.fillStyle = '#050505'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(x + 3, 14, 6, h - 28); g.fillStyle = 'rgba(217,174,92,.5)'; g.fillRect(x, 14, 1.5, h - 28); }
    g.fillStyle = '#d9ae5c'; g.fillRect(0, 4, w, 6); g.fillRect(0, h - 10, w, 6);
  }, { repeat: [8, 1] });
}

/** Les portes de l'ascenseur : laque, soleil doré, et le cadran d'étage au-dessus */
function texPortes() {
  return texture(512, 512, (g, w, h) => {
    g.fillStyle = '#070605'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d9ae5c';
    g.lineWidth = 3;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.beginPath(); g.moveTo(w / 2, 8); g.lineTo(w / 2, h - 8); g.stroke();
    // soleil coupé en deux par la jointure des portes
    for (let i = 0; i <= 18; i++) {
      const a = Math.PI + (i / 18) * Math.PI;
      g.lineWidth = i % 2 ? 1.5 : 3;
      g.beginPath(); g.moveTo(w / 2, h * 0.62); g.lineTo(w / 2 + Math.cos(a) * 220, h * 0.62 + Math.sin(a) * 220); g.stroke();
    }
    for (const r of [60, 110, 160]) { g.lineWidth = 2; g.beginPath(); g.arc(w / 2, h * 0.62, r, Math.PI, 0); g.stroke(); }
    for (let y = h * 0.66; y < h - 20; y += 26) { g.beginPath(); g.moveTo(30, y); g.lineTo(w - 30, y); g.stroke(); }
  });
}
function texCadran() {
  return texture(256, 128, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffd08a'; g.fillStyle = '#ffd08a'; g.lineWidth = 3;
    g.beginPath(); g.arc(w / 2, h - 10, 100, Math.PI, 0); g.stroke();
    g.font = '600 16px monospace'; g.textAlign = 'center';
    ['RDC', '−1', '−2', '−3', 'SALON'].forEach((t, i) => {
      const a = Math.PI + ((i + 0.5) / 5) * Math.PI;
      g.fillText(t, w / 2 + Math.cos(a) * 82, h - 10 + Math.sin(a) * 82);
    });
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(w / 2, h - 10); g.lineTo(w / 2 + Math.cos(-0.32) * 70, h - 10 + Math.sin(-0.32) * 70); g.stroke();
  });
}

/** Le tapis lumineux des tables voisines (plus sombre : elles sont loin, dans la pénombre) */
function texTableVoisine() {
  return texture(256, 256, (g, w) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#ffb347'; g.lineWidth = 4;
    g.beginPath(); g.arc(w / 2, w / 2, w * 0.46, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ff4a3a'; g.lineWidth = 2;
    g.beginPath(); g.arc(w / 2, w / 2, w * 0.36, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,235,210,.6)';
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) g.strokeRect(w * 0.3 + i * w * 0.1, w * 0.3 + k * w * 0.1, w * 0.1, w * 0.1);
  });
}

/**
 * Tout ce qui entoure la table : appliques, cloisons, plantes, banquettes, bar,
 * tables voisines et leurs convives, statue et portes de l'ascenseur.
 */
export function construireAmbiance(mat) {
  const g = new THREE.Group();
  g.name = 'ambiance';
  const R = M.salle.rayon;

  /* Appliques murales : une plaque en éventail dorée et deux tubes lumineux, sur chaque colonne */
  const plaque = (() => {
    const geos = [];
    for (let i = 0; i < 7; i++) {
      const b = new THREE.BoxGeometry(0.05, 0.42, 0.015);
      b.translate(0, 0.21, 0);
      b.rotateZ(((i / 6) - 0.5) * 1.4);
      geos.push(b);
    }
    const socle = new THREE.CylinderGeometry(0.06, 0.08, 0.1, 12);
    geos.push(socle);
    // les UV restent : l'or brossé (anisotropie) en a besoin pour orienter son reflet
    return mergeGeometries(geos.map((x) => (x.index ? x.toNonIndexed() : x)));
  })();
  const flamme = new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8);
  const mPlaques = [], mFlammes = [];
  for (let i = 1; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    mPlaques.push(surCercle(a, R - 0.62, { y: 2.55 }));
    const o = new THREE.Object3D();
    for (const d of [-0.07, 0.07]) {
      o.position.set(Math.sin(a) * (R - 0.6) + Math.cos(a) * d, 2.85, Math.cos(a) * (R - 0.6) - Math.sin(a) * d);
      o.updateMatrix();
      mFlammes.push(o.matrix.clone());
    }
  }
  g.add(instances(plaque, mat.or, mPlaques));
  g.add(instances(flamme, mat.lustre, mFlammes));

  /* Cloisons Art Déco (paravents à trois volets) */
  const matParavent = new THREE.MeshStandardMaterial({ map: texParavent(), metalness: 0.45, roughness: 0.38, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 });
  matParavent.emissiveMap = matParavent.map;
  matParavent.emissiveIntensity = 0.12;
  const volets = [];
  for (let k = -1; k <= 1; k++) {
    const b = new THREE.BoxGeometry(0.62, 2.1, 0.03);
    b.rotateY(k === 0 ? 0 : k * 0.42);
    b.translate(k * 0.6, 1.05, k === 0 ? 0 : -0.12);
    volets.push(b);
  }
  const paravent = mergeGeometries(volets);
  g.add(instances(paravent, matParavent, [surCercle(-2.5, 6.7), surCercle(0.98, 6.9), surCercle(-0.98, 7.2)]));

  /* Plantes en pot : palmiers et fougères (une seule géométrie de palme, instanciée) */
  const palme = geometriePalme();
  const matFeuille = new THREE.MeshStandardMaterial({ color: 0x24442a, roughness: 0.55, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.5 });
  const tronc = new THREE.CylinderGeometry(0.06, 0.1, 1, 8, 4);
  tronc.translate(0, 0.5, 0);
  const matTronc = new THREE.MeshStandardMaterial({ color: 0x3a2b1c, roughness: 0.9 });
  const pot = new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.24, 0.06], [0.22, 0.1], [0.3, 0.5], [0.34, 0.56], [0.3, 0.6], [0, 0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
  const bague = new THREE.TorusGeometry(0.32, 0.015, 6, 32);
  const mPots = [], mBagues = [], mTroncs = [], mPalmes = [];
  const o = new THREE.Object3D();
  const plante = (a, r, type) => {
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    const s = type === 'palmier' ? 1 : 0.85;
    o.position.set(x, 0, z); o.rotation.set(0, 0, 0); o.scale.setScalar(s); o.updateMatrix(); mPots.push(o.matrix.clone());
    o.position.set(x, 0.55 * s, z); o.rotation.set(Math.PI / 2, 0, 0); o.updateMatrix(); mBagues.push(o.matrix.clone());
    const haut = type === 'palmier' ? 2.3 : 0.62;
    if (type === 'palmier') { o.position.set(x, 0.5, z); o.rotation.set(0, 0, 0.04); o.scale.set(1, haut - 0.5, 1); o.updateMatrix(); mTroncs.push(o.matrix.clone()); }
    const n = type === 'palmier' ? 11 : 16;
    for (let i = 0; i < n; i++) {
      const tour = (i / n) * Math.PI * 2 + a * 3;
      const montee = type === 'palmier' ? 0.35 + (i % 3) * 0.18 : 0.55 + (i % 4) * 0.22;
      const l = type === 'palmier' ? 1.15 + (i % 3) * 0.2 : 0.55 + (i % 3) * 0.12;
      o.position.set(x, haut, z);
      o.rotation.set(0, tour, montee);
      o.scale.set(l, l, type === 'palmier' ? l * 1.6 : l * 0.9);
      o.updateMatrix();
      mPalmes.push(o.matrix.clone());
    }
  };
  for (const a of [0.28, -0.28, -2.66, 2.76]) plante(a, 8.15, 'palmier');
  for (const a of [-1.27, -1.87, 0.62, 2.27, -0.62]) plante(a, 8.05, 'fougere');
  g.add(instances(pot, mat.laque, mPots));
  g.add(instances(bague, mat.or, mBagues));
  g.add(instances(tronc, matTronc, mTroncs));
  g.add(instances(palme, matFeuille, mPalmes));

  /* Banquettes de velours le long des murs */
  const assise = (() => {
    const p = [];
    const box = (w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); p.push(b); };
    box(2.0, 0.42, 0.62, 0, 0.21, 0);          // assise
    box(2.0, 0.72, 0.16, 0, 0.78, -0.26);      // dossier
    box(0.14, 0.6, 0.62, -1.06, 0.3, 0);       // accoudoirs
    box(0.14, 0.6, 0.62, 1.06, 0.3, 0);
    return mergeGeometries(p);
  })();
  const liseres = (() => {
    const p = [];
    const box = (w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); p.push(b); };
    box(2.3, 0.03, 0.03, 0, 1.15, -0.27);
    box(2.3, 0.03, 0.03, 0, 0.03, 0.31);
    box(0.03, 0.6, 0.03, -1.14, 0.3, 0.31);
    box(0.03, 0.6, 0.03, 1.14, 0.3, 0.31);
    return mergeGeometries(p);
  })();
  const matVelours = new THREE.MeshPhysicalMaterial({ map: texVelours(), roughness: 0.85, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x4fae86) });
  const posBanquettes = [-0.95, -1.57, -2.18, 2.5].map((a) => surCercle(a, 8.2));
  g.add(instances(assise, matVelours, posBanquettes));
  g.add(instances(liseres, mat.or, posBanquettes));

  /* Le bar, à droite : comptoir courbe, dessus de marbre, néon, tabourets */
  const a0 = 1.22, a1 = 2.08, rBar = 7.05;
  const facade = new THREE.Mesh(new THREE.CylinderGeometry(rBar, rBar, 1.08, 40, 1, true, a0, a1 - a0), new THREE.MeshPhysicalMaterial({ map: texComptoir(), metalness: 0.4, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide }));
  facade.position.y = 0.54;
  const dessus = new THREE.Mesh(new THREE.RingGeometry(rBar - 0.06, rBar + 0.62, 40, 1, a0 - Math.PI / 2, a1 - a0), new THREE.MeshPhysicalMaterial({ color: 0x14100c, metalness: 0.2, roughness: 0.12, clearcoat: 1 }));
  dessus.rotation.x = -Math.PI / 2;
  dessus.position.y = 1.09;
  const arc = (r, y) => new THREE.CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => { const a = a0 + (i / 32) * (a1 - a0); return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r); }));
  const neonBar = new THREE.Mesh(new THREE.TubeGeometry(arc(rBar - 0.08, 1.03), 64, 0.008, 5), mat.neonOr);
  const plinthe = new THREE.Mesh(new THREE.TubeGeometry(arc(rBar - 0.03, 0.06), 64, 0.006, 5), mat.neonOrDoux);
  g.add(facade, dessus, neonBar, plinthe);
  // étagères rétroéclairées : un filet lumineux sous chaque rangée de bouteilles
  for (let k = 0; k < 3; k++) g.add(new THREE.Mesh(new THREE.TubeGeometry(arc(R - 0.5, 1.23 + k * 0.42), 64, 0.012, 5), mat.neonOrDoux));
  const planche = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.42, R - 0.42, 0.025, 40, 1, true, a0, a1 - a0), mat.or);
  for (let k = 0; k < 3; k++) { const c = planche.clone(); c.position.y = 1.235 + k * 0.42; g.add(c); }
  const tabouret = new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.2, 0.03], [0.05, 0.06], [0.04, 0.7], [0.18, 0.72], [0.2, 0.78], [0, 0.8]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const coussin = new THREE.CylinderGeometry(0.19, 0.19, 0.07, 20);
  coussin.translate(0, 0.82, 0);
  const posTabourets = Array.from({ length: 5 }, (_, i) => surCercle(a0 + 0.1 + (i / 4) * (a1 - a0 - 0.2), rBar - 0.55));
  g.add(instances(tabouret, mat.or, posTabourets));
  g.add(instances(coussin, matVelours, posTabourets));

  /* Les tables voisines, dans la pénombre, et leurs convives */
  const plateau = new THREE.CylinderGeometry(0.85, 0.85, 0.05, 40);
  plateau.translate(0, 0.86, 0);
  const pied = new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.34, 0.04], [0.12, 0.1], [0.09, 0.84], [0, 0.84]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const cerclage = new THREE.TorusGeometry(0.86, 0.012, 6, 48);
  cerclage.rotateX(Math.PI / 2);
  cerclage.translate(0, 0.88, 0);
  const matVoisine = new THREE.MeshStandardMaterial({ color: 0x020203, roughness: 0.2, metalness: 0.3, emissive: 0xffffff, emissiveMap: texTableVoisine(), emissiveIntensity: 0.55 });
  const tables = [[-1.25, 5.3], [-1.95, 5.5], [0.58, 5.4], [2.62, 5.1]];
  const posTables = tables.map(([a, r]) => surCercle(a, r));
  g.add(instances(plateau, matVoisine, posTables));
  g.add(instances(pied, mat.laque, posTables));
  g.add(instances(cerclage, mat.neonOrDoux, posTables));

  // les convives : silhouettes stylisées (corps et tête), liseré doré, tenues variées
  // silhouette tournée : jupe ou pantalon, taille, épaules, cou ; aplatie en profondeur
  const corps = new THREE.LatheGeometry([[0, 0], [0.19, 0], [0.17, 0.35], [0.14, 0.62], [0.16, 0.8], [0.23, 0.98], [0.21, 1.04], [0.07, 1.08], [0.055, 1.14], [0, 1.14]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
  corps.scale(1, 0.92, 0.62);
  const tete = new THREE.SphereGeometry(0.1, 14, 10);
  tete.scale(0.9, 1.12, 1);
  tete.translate(0, 1.17, 0.01);
  const silhouette = mergeGeometries([corps.toNonIndexed(), tete.toNonIndexed()].map((x) => { for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal') x.deleteAttribute(k); return x; }));
  const matConvive = avecRim(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.35 }), 0xffb347, 0.9, 2.5);
  const tenues = [0x15161b, 0xa8823e, 0x15161b, 0x4a1418, 0x0f2a22, 0xc9a24a];
  const mConvives = [];
  const couleurs = [];
  tables.forEach(([a, r], t) => {
    const cx = Math.sin(a) * r, cz = Math.cos(a) * r;
    for (let k = 0; k < 3; k++) {
      const b = a + t + k * 2.1;
      const debout = (t + k) % 3 === 0;
      o.position.set(cx + Math.sin(b) * 1.15, debout ? 0.05 : 0.0, cz + Math.cos(b) * 1.15);
      o.rotation.set(0, 0, 0);
      o.lookAt(cx, o.position.y, cz);
      o.scale.set(1, debout ? 1.45 : 1.18, 1);
      o.updateMatrix();
      mConvives.push(o.matrix.clone());
      couleurs.push(new THREE.Color(tenues[(t * 3 + k) % tenues.length]));
    }
  });
  // deux convives accoudés au bar
  for (const a of [1.42, 1.86]) {
    o.position.set(Math.sin(a) * (rBar - 0.5), 0.1, Math.cos(a) * (rBar - 0.5));
    o.lookAt(0, 0.1, 0); o.rotateY(Math.PI); o.scale.set(1, 1.5, 1); o.updateMatrix();
    mConvives.push(o.matrix.clone());
    couleurs.push(new THREE.Color(a > 1.6 ? 0xa8823e : 0x15161b));
  }
  const convives = instances(silhouette, matConvive, mConvives);
  couleurs.forEach((c, i) => convives.setColorAt(i, c));
  convives.instanceColor.needsUpdate = true;
  g.add(convives);

  /* La statue : « La Veilleuse », figure Art Déco dorée qui lève une torche (personnage original) */
  const statue = new THREE.Group();
  const marches = [[1.3, 0.2], [1.0, 0.2], [0.76, 0.9]];
  let y = 0;
  for (const [l, h] of marches) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, l), mat.laque);
    m.position.y = y + h / 2;
    statue.add(m);
    const filet = new THREE.Mesh(new THREE.BoxGeometry(l + 0.02, 0.025, l + 0.02), mat.or);
    filet.position.y = y + h - 0.01;
    statue.add(filet);
    y += h;
  }
  const robe = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.3, 0.12], [0.2, 0.7], [0.15, 1.2], [0.17, 1.42], [0.13, 1.55], [0.06, 1.6], [0, 1.6]].map(([x, yy]) => new THREE.Vector2(x, yy)), 32), mat.orPoli);
  robe.position.y = y;
  robe.scale.set(1, 1, 0.75);
  const teteStatue = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), mat.orPoli);
  teteStatue.position.y = y + 1.72;
  teteStatue.scale.set(0.9, 1.1, 1);
  const bras = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.75, 10), mat.orPoli);
  bras.position.set(0.16, y + 1.82, 0);
  bras.rotation.z = -0.18;
  const torche = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 12), mat.or);
  torche.position.set(0.23, y + 2.25, 0);
  torche.rotation.z = Math.PI;
  const feu = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), mat.lustre);
  feu.position.set(0.23, y + 2.4, 0);
  feu.scale.set(1, 1.6, 1);
  statue.add(robe, teteStatue, bras, torche, feu);
  // ailes stylisées : deux éventails de lames dorées
  const lame = new THREE.BoxGeometry(0.03, 0.9, 0.012);
  lame.translate(0, 0.45, 0);
  const mLames = [];
  for (const cote of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      o.position.set(cote * 0.12, y + 1.2, -0.12);
      o.rotation.set(0, 0, cote * (0.35 + i * 0.17));
      o.scale.set(1, 0.7 + (i % 3) * 0.15, 1);
      o.updateMatrix();
      mLames.push(o.matrix.clone());
    }
  }
  statue.add(instances(lame, mat.orPoli, mLames));
  statue.applyMatrix4(surCercle(-0.55, 7.3));
  g.add(statue);

  /* Les portes de l'ascenseur, derrière le joueur, et leur cadran d'étage */
  const portes = new THREE.Group();
  const vantaux = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.0), new THREE.MeshStandardMaterial({ map: texPortes(), metalness: 0.7, roughness: 0.3, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 }));
  vantaux.material.emissiveMap = vantaux.material.map;
  vantaux.material.emissiveIntensity = 0.18;
  vantaux.position.y = 1.5;
  const cadran = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshBasicMaterial({ map: texCadran(), color: hdr(0xffffff, 1.2) }));
  cadran.position.set(0, 3.38, 0.01);
  const cadre = (() => {
    const p = [];
    const box = (w, h, x, yy) => { const b = new THREE.BoxGeometry(w, h, 0.1); b.translate(x, yy, 0.03); p.push(b); };
    box(0.14, 3.7, -1.17, 1.85); box(0.14, 3.7, 1.17, 1.85); box(2.48, 0.14, 0, 3.07); box(2.48, 0.14, 0, 3.7);
    return mergeGeometries(p);
  })();
  portes.add(vantaux, cadran, new THREE.Mesh(cadre, mat.or));
  const liseret = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.012, 6, 48, Math.PI), mat.neonOr);
  liseret.position.set(0, 3.07, 0.06);
  portes.add(liseret);
  portes.applyMatrix4(surCercle(0, R - 0.12));
  g.add(portes);

  return g;
}

/* ---------- Les jetons ---------- */

const COULEURS_JETONS = [new THREE.Color(0xd6a24a), new THREE.Color(0xb3261e), new THREE.Color(0x15161c), new THREE.Color(0xf2eadb)];

/**
 * Toutes les piles de jetons de la table dans un seul InstancedMesh.
 * poser([{ x, z, n, teinte? }]) : n jetons par pile, en colonnes de 10.
 */
export function construireJetons(max = 260) {
  const R = 0.032, E = 0.0075;
  const geo = new THREE.CylinderGeometry(R, R, E, 28);
  const tranche = new THREE.MeshStandardMaterial({ map: texJetonTranche(), roughness: 0.4, metalness: 0.15 });
  const face = new THREE.MeshStandardMaterial({ map: texJetonFace(), roughness: 0.35, metalness: 0.15 });
  const mesh = new THREE.InstancedMesh(geo, [tranche, face, face], max);
  mesh.count = 0;
  mesh.frustumCulled = false;
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  return {
    mesh,
    poser(piles) {
      let k = 0;
      for (const p of piles) {
        const n = Math.max(0, Math.min(p.n | 0, 40));
        for (let i = 0; i < n && k < max; i++) {
          const col = Math.floor(i / 10), h = i % 10;
          const dx = (col % 2) * R * 2.15 - (n > 10 ? R : 0), dz = Math.floor(col / 2) * R * 2.15;
          o.position.set(p.x + dx, M.table.y + E / 2 + h * E * 1.02, p.z + dz);
          o.rotation.set(0, (i * 1.7) % Math.PI, 0);
          o.updateMatrix();
          mesh.setMatrixAt(k, o.matrix);
          c.copy(COULEURS_JETONS[p.teinte ?? ((i + col) % 3)]);
          mesh.setColorAt(k, c);
          k++;
        }
      }
      mesh.count = k;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}

/* ---------- Le puits de l'ascenseur (la descente) ---------- */

export function construirePuits(mat) {
  const P = M.puits;
  const g = new THREE.Group();
  g.position.set(P.x, 0, 0);
  const hauteur = P.haut - P.bas + 12;
  const paroi = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, hauteur, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 0.5, metalness: 0.6, side: THREE.BackSide }));
  paroi.position.y = P.bas - 6 + hauteur / 2;
  g.add(paroi);
  // néons verticaux (8 par étage) et anneaux d'étage, qui défilent pendant la descente
  const barre = new THREE.BoxGeometry(0.03, 2.4, 0.03);
  const mBarres = [], mAnneaux = [];
  const o = new THREE.Object3D();
  for (let y = P.bas - 4; y < P.haut + 4; y += 3.2) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (Math.round(y) % 2 ? 0.2 : 0);
      o.position.set(Math.cos(a) * 1.52, y, Math.sin(a) * 1.52);
      o.rotation.set(0, 0, 0);
      o.updateMatrix();
      mBarres.push(o.matrix.clone());
    }
  }
  for (let y = P.bas - 4; y < P.haut + 4; y += 6.4) {
    o.position.set(0, y, 0);
    o.rotation.set(Math.PI / 2, 0, 0);
    o.updateMatrix();
    mAnneaux.push(o.matrix.clone());
  }
  g.add(instances(barre, mat.neonOr, mBarres));
  g.add(instances(new THREE.TorusGeometry(1.5, 0.02, 6, 64), mat.neonBlanc, mAnneaux));
  return g;
}

/* ---------- L'environnement réfléchi (procédural, très léger) ---------- */

/** Une petite scène de bandes chaudes, passée au PMREM : les ors ont quelque chose à refléter */
export function sceneEnvironnement() {
  const s = new THREE.Scene();
  const boite = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: 0x070504, side: THREE.BackSide }));
  boite.position.y = 4;
  s.add(boite);
  const bande = (w, h, x, y, z, couleur, k, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: hdr(couleur, k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.lookAt(0, 1, 0);
    s.add(m);
  };
  // lustres au-dessus, arches tout autour, reflet rouge du tapis
  bande(3, 0.6, 0, 8.5, 0, 0xffc070, 1.6);
  bande(1.2, 3, -4, 6, -4, 0xffb050, 3);
  bande(1.2, 3, 4, 6, -4, 0xffb050, 3);
  // (aucune bande derrière le joueur, côté ascenseur : son reflet sur le marbre faisait une tache blanche)
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    bande(2.2, 0.15, Math.sin(a) * 9.5, 3 + (i % 2) * 1.5, Math.cos(a) * 9.5, 0xffa040, 2.2);
  }
  bande(4, 0.4, 0, -0.5, 0, 0xff3020, 0.6);
  return s;
}

/** Libère tout ce qu'un objet tient en mémoire GPU */
export function liberer(racine) {
  const vus = new Set();
  racine.traverse((o) => {
    if (o.geometry && !vus.has(o.geometry)) { vus.add(o.geometry); o.geometry.dispose(); }
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (vus.has(m)) continue;
      vus.add(m);
      for (const v of Object.values(m)) if (v && v.isTexture && !vus.has(v)) { vus.add(v); v.dispose(); }
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value?.isTexture && !vus.has(u.value)) { vus.add(u.value); u.value.dispose(); }
      m.dispose();
    }
    if (o.isInstancedMesh) o.dispose();
  });
}
