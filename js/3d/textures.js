/* =========================================================
   RELAIS — textures procédurales
   Tout est dessiné dans des <canvas> au chargement : aucune image à télécharger.
   Les surfaces d'architecture ont des UV en mètres ; chaque texture règle
   sa propre taille réelle par « repeat ».
   ========================================================= */

import * as THREE from 'three';
import { POLICES, TYPO_SALLES, lignes as couperLignes, dessinerPlanche, graine } from '../visuels.js';

let aniso = 4;
export const anisotropie = () => aniso;
const cache = new Map();

export function initTextures(renderer) {
  // V5 : 16 (le maximum des cartes courantes) : les sols vus en biais ne scintillent plus
  aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
}

function toile(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function enTexture(c, { tuile = null, srgb = true, repete = true, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repete) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (tuile) t.repeat.set(1 / tuile[0], 1 / (tuile[1] ?? tuile[0]));
  t.anisotropy = aniso;
  if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}

/* Tache douce qui se raccorde sur les bords (texture répétable) */
function tacheRepetee(ctx, w, h, x, y, r, couleur) {
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
    const cx = x + dx, cy = y + dy;
    if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) continue;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, couleur); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
}

function grainFin(ctx, w, h, alea, n, force) {
  for (let i = 0; i < n; i++) {
    const v = alea();
    ctx.fillStyle = v < 0.5 ? `rgba(0,0,0,${force * alea()})` : `rgba(255,255,255,${force * alea()})`;
    ctx.fillRect(alea() * w, alea() * h, 1 + alea() * 1.6, 1 + alea() * 1.6);
  }
}

/* ---------- Relief (V4) ----------
   Chaque matière de construction dessine, en plus de sa couleur, une carte de hauteurs
   en niveaux de gris (128 = plan). Elle est convertie en normal map (filtre de Sobel) :
   joints creux, refends, rainures de parquet et traces de taloche accrochent enfin la
   lumière rasante des projecteurs. Tout reste généré au chargement, aucun fichier. */
function hauteurs(w, h, base = 150) {
  const r = toile(w, h);
  r.ctx.fillStyle = `rgb(${base},${base},${base})`;
  r.ctx.fillRect(0, 0, w, h);
  return r;
}
const gris = (v, a = 1) => `rgba(${v},${v},${v},${a})`;

function versNormale(hc, force) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const { c, ctx } = toile(w, h);
  const img = ctx.createImageData(w, h), d = img.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x - 1, y) - H(x - 1, y + 1)) * force;
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x, y - 1) - H(x + 1, y - 1)) * force;
    const nx = -dx, ny = dy, l = Math.hypot(nx, ny, 1);
    const i = (y * w + x) * 4;
    d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Attache une carte de hauteurs à une texture couleur (convertie à la demande par relief()) */
function avecRelief(t, hc, force = 2) { t.userData.hauteur = hc; t.userData.force = force; return t; }

const FABRIQUES = {
  /* Enduit à la chaux, presque blanc : la couleur vient du matériau.
     V4 : les taches de couleur sont presque effacées (elles faisaient « mur sale ») ;
     la matière vient du relief, des passes de taloche qui accrochent la lumière rasante. */
  enduit() {
    const { c, ctx } = toile(512, 512), a = graine('enduit');
    const { c: hc, ctx: hx } = hauteurs(512, 512, 128);
    ctx.fillStyle = '#f2f0eb'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i++) tacheRepetee(ctx, 512, 512, a() * 512, a() * 512, 60 + a() * 140, a() < 0.5 ? 'rgba(120,110,95,0.010)' : 'rgba(255,255,255,0.03)');
    for (let i = 0; i < 90; i++) tacheRepetee(hx, 512, 512, a() * 512, a() * 512, 30 + a() * 90, a() < 0.5 ? gris(90, 0.05) : gris(200, 0.05));
    // passes de taloche : longues stries très douces, en relief surtout
    for (let i = 0; i < 220; i++) {
      const x = a() * 512, y = a() * 512, l = 40 + a() * 120, ang = -0.35 + a() * 0.7;
      const v = a() < 0.5 ? 100 : 170;
      hx.strokeStyle = gris(v, 0.10); hx.lineWidth = 6 + a() * 14;
      hx.beginPath(); hx.moveTo(x, y); hx.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l); hx.stroke();
      if (i % 3 === 0) {
        ctx.strokeStyle = v < 128 ? 'rgba(110,100,85,0.014)' : 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 4 + a() * 8;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l); ctx.stroke();
      }
    }
    grainFin(ctx, 512, 512, a, 9000, 0.025);
    grainFin(hx, 512, 512, a, 16000, 0.12);
    return avecRelief(enTexture(c, { tuile: [3.6] }), hc, 1.1);
  },

  /* Terrazzo poli à éclats, coupé de joints de laiton tous les 1,6 m (comme les sols coulés en place) */
  terrazzo(base = '#e8e3d8', eclats = ['#b9b2a5', '#8f8a80', '#d2c8b6', '#6f6b65']) {
    const { c, ctx } = toile(512, 512), a = graine('terrazzo' + base);
    const { c: hc, ctx: hx } = hauteurs(512, 512, 150);
    ctx.fillStyle = base; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i++) tacheRepetee(ctx, 512, 512, a() * 512, a() * 512, 40 + a() * 90, 'rgba(0,0,0,0.02)');
    for (let i = 0; i < 2600; i++) {
      const x = a() * 512, y = a() * 512, r = 1 + a() * a() * 7;
      ctx.fillStyle = eclats[Math.floor(a() * eclats.length)];
      ctx.beginPath();
      const k = 4 + Math.floor(a() * 3);
      for (let j = 0; j < k; j++) { const t = (j / k) * Math.PI * 2 + a(); const rr = r * (0.6 + a() * 0.6); ctx.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr); }
      ctx.fill();
    }
    grainFin(ctx, 512, 512, a, 9000, 0.04);
    // joint de laiton (2 px ≈ 6 mm) et son léger creux de part et d'autre
    ctx.fillStyle = '#a88a55';
    ctx.fillRect(0, 0, 512, 2); ctx.fillRect(0, 0, 2, 512);
    hx.fillStyle = gris(120); hx.fillRect(0, 0, 512, 4); hx.fillRect(0, 0, 4, 512); hx.fillRect(0, 510, 512, 2); hx.fillRect(510, 0, 2, 512);
    hx.fillStyle = gris(160); hx.fillRect(0, 0, 512, 2); hx.fillRect(0, 0, 2, 512);
    return avecRelief(enTexture(c, { tuile: [1.6] }), hc, 1.6);
  },

  /* Parquet de chêne à lames décalées : lames de 16 cm, nuances retenues, rainures en creux */
  parquet(teinte = [176, 132, 88]) {
    const { c, ctx } = toile(512, 512), a = graine('parquet' + teinte);
    const { c: hc, ctx: hx } = hauteurs(512, 512, 150);
    const rangs = 12, hRang = 512 / rangs;
    for (let r = 0; r < rangs; r++) {
      let x = -a() * 200;
      while (x < 512) {
        const l = 200 + a() * 260;
        const k = 0.93 + a() * 0.12;
        const [R, G, B] = teinte.map((v) => Math.round(v * k));
        const bombe = 140 + a() * 30;
        for (const dx of [0, -512, 512]) {
          ctx.fillStyle = `rgb(${R},${G},${B})`; ctx.fillRect(x + dx, r * hRang, l, hRang);
          hx.fillStyle = gris(Math.round(bombe)); hx.fillRect(x + dx, r * hRang, l, hRang);
          ctx.lineWidth = 1;
          for (let f = 0; f < 9; f++) {
            const y0 = r * hRang + 3 + a() * (hRang - 6), ph = a() * 6, fo = 0.05 + a() * 0.09;
            ctx.strokeStyle = `rgba(60,35,15,${fo})`;
            hx.strokeStyle = gris(110, 0.35);
            for (const cx of [ctx, hx]) {
              cx.beginPath();
              for (let s = 0; s <= 24; s++) { const px = x + dx + (s / 24) * l, py = y0 + Math.sin(s * 0.45 + ph) * 1.6; s ? cx.lineTo(px, py) : cx.moveTo(px, py); }
              cx.stroke();
            }
          }
          ctx.fillStyle = 'rgba(40,24,10,.45)'; ctx.fillRect(x + dx + l - 1, r * hRang, 1.5, hRang);
          hx.fillStyle = gris(40); hx.fillRect(x + dx + l - 1.5, r * hRang, 2.5, hRang);
        }
        x += l;
      }
      ctx.fillStyle = 'rgba(40,24,10,.38)'; ctx.fillRect(0, r * hRang, 512, 1.2);
      hx.fillStyle = gris(40); hx.fillRect(0, r * hRang - 0.5, 512, 2.2);
    }
    grainFin(ctx, 512, 512, a, 6000, 0.03);
    return avecRelief(enTexture(c, { tuile: [2.0] }), hc, 2.2);
  },

  /* Grandes dalles de pierre calcaire, joints fins en creux */
  dalles(base = [214, 206, 192]) {
    const { c, ctx } = toile(512, 512), a = graine('dalles' + base);
    const { c: hc, ctx: hx } = hauteurs(512, 512, 160);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const k = 0.96 + a() * 0.07;
      ctx.fillStyle = `rgb(${base.map((v) => Math.round(v * k)).join(',')})`;
      ctx.fillRect(i * 256, j * 256, 256, 256);
    }
    for (let i = 0; i < 70; i++) tacheRepetee(ctx, 512, 512, a() * 512, a() * 512, 20 + a() * 70, a() < 0.5 ? 'rgba(90,80,60,0.045)' : 'rgba(255,255,255,0.06)');
    // fossiles et veines du calcaire : quelques traits fins
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = `rgba(110,98,80,${0.05 + a() * 0.08})`; ctx.lineWidth = 0.6 + a();
      const x = a() * 512, y = a() * 512;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (a() - 0.5) * 60, y + (a() - 0.5) * 60, x + (a() - 0.5) * 90, y + (a() - 0.5) * 90); ctx.stroke();
    }
    grainFin(ctx, 512, 512, a, 16000, 0.05);
    grainFin(hx, 512, 512, a, 14000, 0.1);
    ctx.fillStyle = 'rgba(70,62,52,.5)';
    ctx.fillRect(0, 0, 512, 2); ctx.fillRect(0, 255, 512, 2); ctx.fillRect(0, 0, 2, 512); ctx.fillRect(255, 0, 2, 512);
    hx.fillStyle = gris(30);
    hx.fillRect(0, 0, 512, 3); hx.fillRect(0, 254, 512, 3); hx.fillRect(0, 0, 3, 512); hx.fillRect(254, 0, 3, 512);
    return avecRelief(enTexture(c, { tuile: [2.0] }), hc, 2.4);
  },

  /* Béton ciré à joints sciés, bullage discret */
  beton() {
    const { c, ctx } = toile(512, 512), a = graine('beton');
    const { c: hc, ctx: hx } = hauteurs(512, 512, 150);
    ctx.fillStyle = '#cfcbc3'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) tacheRepetee(ctx, 512, 512, a() * 512, a() * 512, 20 + a() * 120, a() < 0.5 ? 'rgba(80,75,68,0.045)' : 'rgba(255,255,255,0.05)');
    grainFin(ctx, 512, 512, a, 16000, 0.04);
    for (let i = 0; i < 700; i++) {
      const x = a() * 512, y = a() * 512, r = 0.6 + a() * a() * 2.2;
      ctx.fillStyle = 'rgba(70,64,56,.25)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      hx.fillStyle = gris(70); hx.beginPath(); hx.arc(x, y, r, 0, 7); hx.fill();
    }
    ctx.fillStyle = 'rgba(60,56,50,.45)';
    ctx.fillRect(0, 0, 512, 1.5); ctx.fillRect(0, 0, 1.5, 512);
    hx.fillStyle = gris(20); hx.fillRect(0, 0, 512, 2); hx.fillRect(0, 0, 2, 512);
    return avecRelief(enTexture(c, { tuile: [5.0] }), hc, 1.8);
  },

  /* Sol de la salle du Cosmos : pierre noire mouchetée, dalles de 1,1 m */
  nuit() {
    const { c, ctx } = toile(512, 512), a = graine('nuit');
    const { c: hc, ctx: hx } = hauteurs(512, 512, 150);
    ctx.fillStyle = '#1b1d27'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 50; i++) tacheRepetee(ctx, 512, 512, a() * 512, a() * 512, 30 + a() * 90, 'rgba(70,80,130,0.06)');
    for (let i = 0; i < 1800; i++) {
      const v = a();
      ctx.fillStyle = v > 0.97 ? 'rgba(230,215,170,.8)' : `rgba(200,205,230,${0.08 + a() * 0.22})`;
      const r = v > 0.97 ? 1.6 : 0.5 + a() * 1.2;
      ctx.beginPath(); ctx.arc(a() * 512, a() * 512, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, 512, 2); ctx.fillRect(0, 0, 2, 512);
    hx.fillStyle = gris(30); hx.fillRect(0, 0, 512, 3); hx.fillRect(0, 0, 3, 512);
    return avecRelief(enTexture(c, { tuile: [2.2] }), hc, 2.0);
  },

  /* Strates de terre (murs de la Planète), sur toute la hauteur : chaque couche a son grain */
  strates() {
    const { c, ctx } = toile(512, 1024), a = graine('strates');
    const { c: hc, ctx: hx } = hauteurs(512, 1024, 128);
    const teintes = ['#c2a98f', '#b0937a', '#d0bba2', '#a08470', '#c7af95', '#dccbb4', '#ab8f76', '#957b66'];
    let y = 1024;
    while (y > 0) {
      const h = 18 + a() * 70, relief = 100 + a() * 70;
      ctx.fillStyle = teintes[Math.floor(a() * teintes.length)];
      hx.fillStyle = gris(Math.round(relief));
      for (const cx of [ctx, hx]) {
        cx.beginPath(); cx.moveTo(0, y);
        for (let x = 0; x <= 512; x += 16) cx.lineTo(x, y - h + Math.sin(x * 0.0245 + y) * 5 + Math.sin(x * 0.0123 * 2) * 3);
        cx.lineTo(512, y); cx.closePath(); cx.fill();
      }
      ctx.fillRect(0, y - 1, 512, 2);
      y -= h * 0.92;
    }
    for (let i = 0; i < 40; i++) tacheRepetee(ctx, 512, 1024, a() * 512, a() * 1024, 20 + a() * 60, 'rgba(60,30,10,0.06)');
    grainFin(ctx, 512, 1024, a, 22000, 0.07);
    grainFin(hx, 512, 1024, a, 30000, 0.25);
    const t = enTexture(c, { tuile: [4, 7.5] });
    t.wrapT = THREE.ClampToEdgeWrapping;
    return avecRelief(t, hc, 2.6);
  },

  /* Dalles de granit flammé du parvis, posées à joints décalés */
  paves() {
    const { c, ctx } = toile(512, 512), a = graine('paves');
    const { c: hc, ctx: hx } = hauteurs(512, 512, 40);
    ctx.fillStyle = '#4b4843'; ctx.fillRect(0, 0, 512, 512);
    const lh = 64, lw = 128;
    for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) {
      const x = k * lw + (r % 2 ? lw / 2 : 0), y = r * lh;
      const v = 0.86 + a() * 0.16;
      ctx.fillStyle = `rgb(${Math.round(156 * v)},${Math.round(151 * v)},${Math.round(142 * v)})`;
      ctx.fillRect(x + 2, y + 2, lw - 4, lh - 4);
      hx.fillStyle = gris(Math.round(170 + a() * 30)); hx.fillRect(x + 3, y + 3, lw - 6, lh - 6);
    }
    grainFin(ctx, 512, 512, a, 18000, 0.09);
    grainFin(hx, 512, 512, a, 20000, 0.2);
    return avecRelief(enTexture(c, { tuile: [2.4] }), hc, 2.6);
  },

  /* Pierre de façade appareillée à refends : assises de 60 cm, blocs de 1,2 à 1,8 m,
     joints creux horizontaux marqués (le refend), joints verticaux plus fins. */
  appareil(base = [206, 194, 172]) {
    const W = 1024, Hh = 1024;
    const { c, ctx } = toile(W, Hh), a = graine('appareil' + base);
    const { c: hc, ctx: hx } = hauteurs(W, Hh, 165);
    const assises = 8, ha = Hh / assises;   // tuile de 4,8 m : une assise = 0,6 m
    for (let r = 0; r < assises; r++) {
      let x = -a() * 200;
      while (x < W) {
        const l = 256 + a() * 128;
        const k = 0.94 + a() * 0.1;
        for (const dx of [0, -W, W]) {
          ctx.fillStyle = `rgb(${base.map((v) => Math.round(v * k)).join(',')})`;
          ctx.fillRect(x + dx, r * ha, l, ha);
          hx.fillStyle = gris(Math.round(160 + a() * 20)); hx.fillRect(x + dx, r * ha, l, ha);
          // joint vertical fin
          ctx.fillStyle = 'rgba(80,70,55,.35)'; ctx.fillRect(x + dx + l - 1.5, r * ha, 2, ha);
          hx.fillStyle = gris(60); hx.fillRect(x + dx + l - 2, r * ha, 3, ha);
        }
        x += l;
      }
      // refend horizontal : un creux net, ombré dessous
      ctx.fillStyle = 'rgba(70,60,45,.45)'; ctx.fillRect(0, r * ha, W, 4);
      ctx.fillStyle = 'rgba(255,250,240,.10)'; ctx.fillRect(0, r * ha + 4, W, 2);
      hx.fillStyle = gris(20); hx.fillRect(0, r * ha - 1, W, 7);
    }
    for (let i = 0; i < 120; i++) tacheRepetee(ctx, W, Hh, a() * W, a() * Hh, 30 + a() * 120, a() < 0.6 ? 'rgba(90,80,60,0.04)' : 'rgba(255,255,255,0.05)');
    // coulures discrètes sous les refends : la pierre a vécu
    for (let i = 0; i < 60; i++) {
      const x = a() * W, y = Math.floor(a() * assises) * ha + 6, l = 20 + a() * 60;
      const g = ctx.createLinearGradient(0, y, 0, y + l);
      g.addColorStop(0, 'rgba(80,70,55,.07)'); g.addColorStop(1, 'rgba(80,70,55,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, 3 + a() * 8, l);
    }
    grainFin(ctx, W, Hh, a, 40000, 0.05);
    grainFin(hx, W, Hh, a, 50000, 0.12);
    return avecRelief(enTexture(c, { tuile: [4.8] }), hc, 2.4);
  },

  /* Plafond étoilé du Cosmos */
  etoiles() {
    const { c, ctx } = toile(1024, 1024), a = graine('etoiles');
    ctx.fillStyle = '#0b0d18'; ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 25; i++) tacheRepetee(ctx, 1024, 1024, a() * 1024, a() * 1024, 80 + a() * 200, 'rgba(60,70,140,0.08)');
    for (let i = 0; i < 2200; i++) {
      const v = a(), r = v > 0.985 ? 2.2 : v > 0.9 ? 1.2 : 0.6;
      ctx.fillStyle = `rgba(${220 + a() * 35},${220 + a() * 35},255,${0.3 + a() * 0.7})`;
      ctx.beginPath(); ctx.arc(a() * 1024, a() * 1024, r, 0, Math.PI * 2); ctx.fill();
    }
    return enTexture(c, { tuile: [9] });
  },

  /* Halo additif (flaques de lumière, lueurs) */
  halo() {
    const { c, ctx } = toile(128, 128);
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(0.7, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    return enTexture(c, { repete: false });
  },

  /* Ombre de contact */
  ombre() {
    const { c, ctx } = toile(128, 128);
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.45, 'rgba(0,0,0,.32)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    return enTexture(c, { repete: false, srgb: false });
  },

  /* Dégradé d'occlusion (pied et haut des murs) : v = 0 sombre → v = 1 transparent */
  occlusion() {
    const { c, ctx } = toile(8, 128);
    for (let y = 0; y < 128; y++) {
      const t = y / 127;
      ctx.fillStyle = `rgba(0,0,0,${0.5 * Math.pow(1 - t, 2.2)})`;
      ctx.fillRect(0, y, 8, 1);
    }
    const t = enTexture(c, { repete: false, srgb: false });
    t.flipY = false;
    return t;
  },

  /* Faisceau lumineux vertical (cônes de lumière, oculus) : opaque en haut */
  faisceau() {
    const { c, ctx } = toile(8, 128);
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,255,255,.0)'); g.addColorStop(0.15, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 8, 128);
    return enTexture(c, { repete: false });
  },

  /* Lavage d'une gorge lumineuse : opaque contre la source (v = 0), nul à 1 */
  gorge() {
    const { c, ctx } = toile(8, 128);
    for (let y = 0; y < 128; y++) {
      const t = y / 127;
      ctx.fillStyle = `rgba(255,255,255,${Math.pow(1 - t, 1.8)})`;
      ctx.fillRect(0, y, 8, 1);
    }
    const t = enTexture(c, { repete: false });
    t.flipY = false;
    return t;
  },

  /* Verre dépoli d'une baie : lumière plus dense en bas, voile vertical irrégulier */
  baie() {
    const { c, ctx } = toile(64, 256), a = graine('baie');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#b9b2a8'); g.addColorStop(0.55, '#ebe3d6'); g.addColorStop(1, '#fffaf0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,255,${a() * 0.08})`; ctx.fillRect(a() * 64, 0, 1 + a() * 4, 256); }
    for (let i = 0; i < 6; i++) tacheRepetee(ctx, 64, 256, a() * 64, 150 + a() * 100, 20 + a() * 30, 'rgba(90,70,50,0.10)');
    return enTexture(c, { repete: false });
  },

  /* Pelouse à l'heure bleue : un vert sourd, tondu en bandes */
  pelouse() {
    const { c, ctx } = toile(256, 256), a = graine('pelouse');
    ctx.fillStyle = '#34402f'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)'; ctx.fillRect(0, i * 64, 256, 64); }
    for (let i = 0; i < 30; i++) tacheRepetee(ctx, 256, 256, a() * 256, a() * 256, 20 + a() * 50, a() < 0.5 ? 'rgba(20,30,15,0.12)' : 'rgba(110,120,80,0.08)');
    grainFin(ctx, 256, 256, a, 9000, 0.12);
    return enTexture(c, { tuile: [6] });
  },

  /* Gravier clair */
  gravier() {
    const { c, ctx } = toile(256, 256), a = graine('gravier');
    ctx.fillStyle = '#8f877a'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5000; i++) {
      const v = 120 + a() * 90;
      ctx.fillStyle = `rgba(${v},${v - 6},${v - 16},${0.5 + a() * 0.5})`;
      ctx.beginPath(); ctx.arc(a() * 256, a() * 256, 0.6 + a() * 1.6, 0, 7); ctx.fill();
    }
    return enTexture(c, { tuile: [1.2] });
  },

  /* Ligne d'horizon : bois sombres, toits de la ville, quelques fenêtres allumées.
     Bande cylindrique de 26 m de haut à 160 m : opaque en bas, le ciel passe au-dessus. */
  horizon() {
    const W = 4096, Hh = 256;
    const { c, ctx } = toile(W, Hh), a = graine('horizon');
    const base = Hh * 0.62;   // pied de la silhouette (le sol est un peu plus bas)
    // brume de l'horizon, lumineuse
    const g = ctx.createLinearGradient(0, 0, 0, Hh);
    g.addColorStop(0, 'rgba(70,80,110,0)'); g.addColorStop(0.45, 'rgba(120,110,130,0.0)'); g.addColorStop(0.6, 'rgba(150,120,120,0.35)'); g.addColorStop(0.72, 'rgba(40,42,50,1)'); g.addColorStop(1, 'rgba(30,32,36,1)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);
    // bois : une crête bosselée
    ctx.fillStyle = '#1d2226';
    ctx.beginPath(); ctx.moveTo(0, Hh);
    for (let x = 0; x <= W; x += 6) {
      const h = 18 + 10 * Math.sin(x * 0.004) + 7 * Math.sin(x * 0.017 + 1) + 5 * Math.sin(x * 0.051) + a() * 4;
      ctx.lineTo(x, base - h * 0.55);
    }
    ctx.lineTo(W, Hh); ctx.closePath(); ctx.fill();
    // ville au loin, sur deux secteurs (on la devine derrière les arbres de l'esplanade)
    for (const [d0, d1] of [[0.18, 0.34], [0.62, 0.8]]) {
      let x = d0 * W;
      while (x < d1 * W) {
        const w = 20 + a() * 60, h = 14 + a() * a() * 60;
        ctx.fillStyle = a() < 0.5 ? '#22272e' : '#262b33';
        ctx.fillRect(x, base - h, w, h + 40);
        for (let k = 0; k < (w * h) / 120; k++) {
          if (a() < 0.55) continue;
          ctx.fillStyle = a() < 0.8 ? 'rgba(255,208,140,.85)' : 'rgba(220,230,255,.7)';
          ctx.fillRect(x + 3 + Math.floor(a() * (w - 6) / 4) * 4, base - h + 4 + Math.floor(a() * (h - 8) / 5) * 5, 1.6, 2);
        }
        x += w + a() * 18;
      }
    }
    const t = enTexture(c, { repete: true });
    t.repeat.set(1, 1);
    // pas de répétition verticale : sinon le bas opaque « bave » en un fil sombre au sommet de la bande
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  },

  /* Ciel de l'heure bleue : zénith bleu nuit, quelques étoiles, nuages étirés éclairés
     par-dessous, lueur chaude à l'ouest où le soleil vient de se coucher. Sphère : u = azimut. */
  ciel(nuages = true) {
    const W = 1024, Hh = 512;
    const { c, ctx } = toile(W, Hh), a = graine('ciel');
    const g = ctx.createLinearGradient(0, 0, 0, Hh);
    g.addColorStop(0, '#0d1224'); g.addColorStop(0.22, '#1b2442'); g.addColorStop(0.36, '#34406a');
    g.addColorStop(0.45, '#6a6f96'); g.addColorStop(0.49, '#b08f97'); g.addColorStop(0.505, '#d9a98c'); g.addColorStop(0.53, '#3a3a44'); g.addColorStop(1, '#1c1d22');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);
    // lueur du couchant (secteur ouest)
    const xo = W * 0.72;
    for (const dx of [-W, 0, W]) {
      const r = ctx.createRadialGradient(xo + dx, Hh * 0.5, 0, xo + dx, Hh * 0.5, W * 0.28);
      r.addColorStop(0, 'rgba(255,176,120,0.42)'); r.addColorStop(0.5, 'rgba(220,130,120,0.14)'); r.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = r; ctx.fillRect(xo + dx - W * 0.3, Hh * 0.2, W * 0.6, Hh * 0.33);
    }
    // étoiles (plus nombreuses vers le zénith)
    for (let i = 0; i < 700; i++) {
      const y = Math.pow(a(), 1.8) * Hh * 0.38, v = a();
      ctx.fillStyle = `rgba(235,238,255,${(0.25 + v * 0.6) * (1 - y / (Hh * 0.4))})`;
      ctx.fillRect(a() * W, y, v > 0.96 ? 1.6 : 1, v > 0.96 ? 1.6 : 1);
    }
    // nuages étirés : bas éclairé (rose), haut dans l'ombre
    // (V5 : le dôme du parvis peint ses propres nuages, mobiles ; ceux-ci ne servent plus qu'aux reflets)
    for (let i = 0; i < (nuages ? 26 : 0); i++) {
      const x = a() * W, y = Hh * (0.3 + a() * 0.17), w = 80 + a() * 260, h = 3 + a() * 7;
      for (const dx of [-W, 0, W]) {
        const gg = ctx.createLinearGradient(0, y - h, 0, y + h);
        gg.addColorStop(0, 'rgba(40,46,74,0)'); gg.addColorStop(0.5, 'rgba(60,64,96,0.5)'); gg.addColorStop(0.85, `rgba(230,160,140,${0.18 + a() * 0.2})`); gg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.ellipse(x + dx, y, w / 2, h, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    // fin croissant de lune, bas sur l'horizon sud-ouest
    const lx = W * 0.6, ly = Hh * 0.32;
    // V5 : vrai croissant (découpe), et non plus un disque sombre posé sur le disque clair
    ctx.save();
    ctx.beginPath(); ctx.rect(lx - 20, ly - 20, 40, 40); ctx.arc(lx + 3.2, ly - 1.6, 6.6, 0, Math.PI * 2); ctx.clip('evenodd');
    ctx.fillStyle = 'rgba(255,246,220,0.95)'; ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, 40);
    halo.addColorStop(0, 'rgba(255,240,210,0.12)'); halo.addColorStop(1, 'rgba(255,240,210,0)');
    ctx.fillStyle = halo; ctx.fillRect(lx - 40, ly - 40, 80, 80);
    const t = enTexture(c, { repete: false });
    t.wrapS = THREE.RepeatWrapping;
    return t;
  },
};

/* =========================================================
   V5 : nature du parvis
   ========================================================= */
Object.assign(FABRIQUES, {
  /* Écorce. tilleul : gris-brun, crevasses verticales qui se ramifient ;
     platane : plaques qui s'exfolient (crème, olive, gris), à peine de relief.
     u = tour du tronc (une fois), v = 1,6 m de longueur. */
  ecorce(espece = 'tilleul') {
    const W = 256, Hh = 512;
    const { c, ctx } = toile(W, Hh), a = graine('ecorce' + espece);
    const hc = hauteurs(W, Hh, 150), hx = hc.ctx;
    if (espece === 'platane') {
      ctx.fillStyle = '#8d8a76'; ctx.fillRect(0, 0, W, Hh);
      const teintes = ['#c9c2a4', '#a8a585', '#7c7a63', '#d8d2b8', '#b5a98a', '#6f6c5b'];
      for (let i = 0; i < 90; i++) {
        const x = a() * W, y = a() * Hh, rx = 14 + a() * 40, ry = 20 + a() * 60, t = teintes[Math.floor(a() * teintes.length)];
        for (const dx of [-W, 0, W]) for (const dy of [-Hh, 0, Hh]) {
          ctx.fillStyle = t; ctx.beginPath();
          // plaque irrégulière : polygone bosselé
          const n = 9;
          for (let k = 0; k <= n; k++) {
            const ang = k / n * Math.PI * 2, r = 0.75 + 0.25 * Math.sin(ang * 3 + i);
            const px = x + dx + Math.cos(ang) * rx * r, py = y + dy + Math.sin(ang) * ry * r;
            k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
          }
          ctx.fill();
          hx.strokeStyle = gris(120, 0.7); hx.lineWidth = 1.5; hx.beginPath(); hx.ellipse(x + dx, y + dy, rx * 0.95, ry * 0.95, 0, 0, Math.PI * 2); hx.stroke();
        }
      }
      grainFin(ctx, W, Hh, a, 6000, 0.08);
      return avecRelief(enTexture(c), hc.c, 1.2);
    }
    ctx.fillStyle = '#4a4239'; ctx.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 40; i++) tacheRepetee(ctx, W, Hh, a() * W, a() * Hh, 20 + a() * 50, a() < 0.5 ? 'rgba(20,16,12,0.2)' : 'rgba(120,112,98,0.14)');
    // crevasses : traits verticaux ondulés, qui se rejoignent ; arêtes claires entre elles
    for (let i = 0; i < 46; i++) {
      let x = a() * W, y = -20;
      const l = Hh + 40, ep = 2 + a() * 5;
      ctx.strokeStyle = `rgba(18,14,11,${0.55 + a() * 0.35})`; ctx.lineWidth = ep;
      hx.strokeStyle = gris(40); hx.lineWidth = ep + 1.5;
      for (const cx of [ctx, hx]) cx.beginPath();
      ctx.moveTo(x, y); hx.moveTo(x, y);
      while (y < l) {
        y += 10 + a() * 22; x += (a() - 0.5) * 9;
        ctx.lineTo(x, y); hx.lineTo(x, y);
      }
      ctx.stroke(); hx.stroke();
    }
    // lichen discret
    for (let i = 0; i < 18; i++) tacheRepetee(ctx, W, Hh, a() * W, a() * Hh, 6 + a() * 16, 'rgba(140,150,110,0.2)');
    grainFin(ctx, W, Hh, a, 9000, 0.12);
    return avecRelief(enTexture(c), hc.c, 3.2);
  },

  /* Rameau feuillu, détouré (alpha) : une dizaine de feuilles sur un brin, à poser en carte.
     tilleul : feuilles en cœur ; platane : feuilles palmées ; charme : ovales dentées, petites. */
  feuillage(espece = 'tilleul') {
    const S = 256;
    const { c, ctx } = toile(S, S), a = graine('feuillage' + espece);
    ctx.clearRect(0, 0, S, S);
    const verts = espece === 'platane' ? [[86, 104, 58], [112, 128, 70], [70, 88, 48], [130, 138, 78]]
      : espece === 'charme' ? [[62, 92, 52], [82, 110, 62], [50, 76, 44], [98, 122, 70]]
      : [[78, 104, 56], [104, 128, 66], [62, 86, 46], [122, 140, 74]];
    // brin central et rameaux
    ctx.strokeStyle = '#4b3f30'; ctx.lineCap = 'round';
    const brins = [];
    const tige = (x0, y0, x1, y1, ep) => { ctx.lineWidth = ep; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 + (a() - 0.5) * 30, (y0 + y1) / 2, x1, y1); ctx.stroke(); brins.push([x1, y1]); };
    tige(S * 0.5, S * 0.98, S * 0.5, S * 0.12, 3);
    for (let k = 0; k < 7; k++) {
      const y = S * (0.82 - k * 0.1), s = k % 2 ? 1 : -1;
      tige(S * 0.5, y, S * (0.5 + s * (0.25 + a() * 0.18)), y - S * (0.08 + a() * 0.08), 1.6);
    }
    const n = espece === 'charme' ? 26 : espece === 'platane' ? 11 : 17;
    const taille = espece === 'charme' ? 24 : espece === 'platane' ? 46 : 34;
    const feuille = (x, y, r, ang, col) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      const [R, G, B] = col, v = 0.85 + a() * 0.3;
      const gr = ctx.createLinearGradient(0, 0, 0, -r * 1.8);
      gr.addColorStop(0, `rgb(${R * v * 0.8 | 0},${G * v * 0.8 | 0},${B * v * 0.8 | 0})`);
      gr.addColorStop(1, `rgb(${Math.min(255, R * v * 1.15) | 0},${Math.min(255, G * v * 1.15) | 0},${Math.min(255, B * v * 1.1) | 0})`);
      ctx.fillStyle = gr;
      ctx.beginPath();
      if (espece === 'platane') {
        // cinq lobes pointus
        for (let k = 0; k <= 10; k++) {
          const t = -Math.PI / 2 + (k / 10 - 0.5) * Math.PI * 1.7, rr = k % 2 ? r * 0.55 : r * (k === 4 || k === 6 ? 1.0 : 0.85);
          const px = Math.cos(t) * rr, py = Math.sin(t) * rr - r * 0.6;
          k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath();
      } else if (espece === 'charme') {
        ctx.moveTo(0, 0); ctx.bezierCurveTo(r * 0.55, -r * 0.3, r * 0.45, -r * 1.3, 0, -r * 1.8); ctx.bezierCurveTo(-r * 0.45, -r * 1.3, -r * 0.55, -r * 0.3, 0, 0);
      } else {
        // cœur asymétrique, pointe fine
        ctx.moveTo(0, -r * 0.1); ctx.bezierCurveTo(r * 0.9, r * 0.15, r * 0.95, -r * 1.1, 0, -r * 1.7); ctx.bezierCurveTo(-r * 0.8, -r * 1.05, -r * 0.85, r * 0.2, 0, -r * 0.1);
      }
      ctx.fill();
      // nervure médiane
      ctx.strokeStyle = `rgba(210,220,170,0.35)`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r * 1.5); ctx.stroke();
      ctx.restore();
    };
    for (let i = 0; i < n; i++) {
      const [bx, by] = brins[Math.floor(a() * brins.length)];
      const x = bx + (a() - 0.5) * 40, y = by + (a() - 0.5) * 40;
      const ang = Math.atan2(x - S * 0.5, S * 0.9 - y) + (a() - 0.5) * 1.2;
      feuille(Math.max(taille, Math.min(S - taille, x)), Math.max(taille * 1.6, Math.min(S - 6, y)), taille * (0.65 + a() * 0.45), ang, verts[Math.floor(a() * verts.length)]);
    }
    const t = enTexture(c, { repete: false });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  },
});

/** Texture partagée (créée une seule fois) */
export function texture(nom, ...params) {
  const cle = nom + JSON.stringify(params);
  if (!cache.has(cle)) cache.set(cle, FABRIQUES[nom](...params));
  return cache.get(cle);
}

/** Normal map de la matière (même tuile que sa couleur) ; null si la matière n'a pas de relief */
export function relief(nom, ...params) {
  const cle = 'relief:' + nom + JSON.stringify(params);
  if (!cache.has(cle)) {
    const t = texture(nom, ...params), hc = t.userData.hauteur;
    let n = null;
    if (hc) {
      n = enTexture(versNormale(hc, t.userData.force), { srgb: false });
      n.repeat.copy(t.repeat); n.wrapT = t.wrapT;
    }
    cache.set(cle, n);
  }
  return cache.get(cle);
}

/* =========================================================
   Textes
   ========================================================= */

/**
 * Texte en texture.
 * lignes : [{ t, taille, police, poids, style, couleur, espace, avant }]
 * Les tailles sont en pixels de la toile.
 */
export function texteTexture({ w, h, lignes, fond = null, aligne = 'left', marge = 0, vertical = 'haut', bordure = null }) {
  const { c, ctx } = toile(w, h);
  if (fond) { ctx.fillStyle = fond; ctx.fillRect(0, 0, w, h); }
  if (bordure) { ctx.strokeStyle = bordure.couleur; ctx.lineWidth = bordure.epaisseur; ctx.strokeRect(bordure.retrait, bordure.retrait, w - 2 * bordure.retrait, h - 2 * bordure.retrait); }
  const prep = [];
  let total = 0;
  for (const l0 of lignes) {
    const l = { ...l0 };
    ctx.font = `${l.style || ''} ${l.poids || 400} ${l.taille}px ${POLICES[l.police || 'sans']}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${l.espace || 0}px`;
    // une ligne qui ne doit pas être coupée rétrécit plutôt que de déborder du panneau
    if (!l.couper) {
      while (l.taille > 10 && ctx.measureText(l.t).width > w - 2 * marge - 4) {
        l.taille = Math.floor(l.taille * 0.95);
        l.espace = (l.espace || 0) * 0.95;
        ctx.font = `${l.style || ''} ${l.poids || 400} ${l.taille}px ${POLICES[l.police || 'sans']}`;
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${l.espace}px`;
      }
    }
    const morceaux = l.couper ? couperLignes(ctx, l.t, w - 2 * marge) : [l.t];
    for (let i = 0; i < morceaux.length; i++) {
      const avant = (i === 0 ? l.avant ?? 0 : 0) + l.taille * (l.interligne || 1.18);
      prep.push({ ...l, t: morceaux[i], avant });
      total += avant;
    }
  }
  let y = vertical === 'centre' ? (h - total) / 2 : vertical === 'bas' ? h - marge - total : marge;
  for (const l of prep) {
    y += l.avant;
    ctx.font = `${l.style || ''} ${l.poids || 400} ${l.taille}px ${POLICES[l.police || 'sans']}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${l.espace || 0}px`;
    ctx.fillStyle = l.couleur || '#1c1a17';
    ctx.textAlign = l.aligne || aligne;
    // l'interlettrage ajoute un blanc après la dernière lettre : on le compense pour centrer juste
    const x = ctx.textAlign === 'center' ? w / 2 + (l.espace || 0) / 2 : ctx.textAlign === 'right' ? w - marge + (l.espace || 0) : marge;
    ctx.fillText(l.t, x, y - l.taille * 0.2);
    // Bodoni : ses déliés (quelques pixels) disparaîtraient au filtrage, un contour de la même encre les tient
    if (l.police === 'monument') { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(1, l.taille * 0.022); ctx.lineJoin = 'round'; ctx.strokeText(l.t, x, y - l.taille * 0.2); }
    l.y = y;
  }
  const t = enTexture(c, { repete: false });
  t.userData.lignes = prep;
  return t;
}

const versHorizon = (a) => (a <= 2026 ? 'HORIZON I' : 'HORIZON II');

/**
 * Partie haute des panneaux d'œuvre : en-tête, planche ou image, année, titre.
 * Renvoie la texture ; si l'image réelle existe, elle remplace la planche à son arrivée.
 */
export function texturePanneau(o, salle) {
  const W = 512, H = 528;
  const { c, ctx } = toile(W, H);
  const t = enTexture(c, { repete: false });
  const dessiner = (image) => {
    ctx.fillStyle = '#f1ede4'; ctx.fillRect(0, 0, W, H);
    const m = 26;
    ctx.fillStyle = salle.accent; ctx.fillRect(0, 0, W, 8);
    ctx.font = `700 17px ${POLICES.mono}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
    ctx.fillStyle = '#57534c'; ctx.textAlign = 'left';
    ctx.fillText(`${salle.numero}.${o.rang}  ${salle.nom.toUpperCase()}`, m, 42);
    ctx.textAlign = 'right'; ctx.fillText(versHorizon(o.annee), W - m, 42);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const ix = m, iy = 58, iw = W - 2 * m, ih = Math.round(iw * 0.72);
    if (image) {
      const r = Math.max(iw / image.width, ih / image.height);
      const sw = iw / r, sh = ih / r;
      ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, ix, iy, iw, ih);
    } else {
      dessinerPlanche(ctx, ix, iy, iw, ih, o, { accent: salle.accent, numero: `${salle.numero}.${o.rang}`, legende: false });
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = salle.accent;
    ctx.font = `700 34px ${POLICES.mono}`;
    const yAn = iy + ih + 44;
    ctx.fillText(String(o.annee), m, yAn);
    if (o.cle) {
      ctx.font = `700 14px ${POLICES.mono}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
      ctx.fillStyle = '#7a5c2e';
      ctx.textAlign = 'right'; ctx.fillText('◆ PIÈCE MAÎTRESSE', W - m, yAn - 6);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      ctx.textAlign = 'left';
    }
    let taille = 28, ls;
    do { ctx.font = `600 ${taille}px ${POLICES.serif}`; ls = couperLignes(ctx, o.titre, W - 2 * m); taille -= 1; } while (ls.length > 2 && taille > 17);
    ctx.fillStyle = '#1c1a17';
    ls.slice(0, 2).forEach((l, i) => ctx.fillText(l, m, yAn + 34 + i * (taille + 6)));
    t.needsUpdate = true;
  };
  dessiner(null);
  if (o.visuel?.disponible && o.visuel.fichier) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => dessiner(img);
    img.src = o.visuel.fichier;
  }
  return t;
}

/** Titre de salle peint sur le mur du fond, dans le registre typographique de la salle */
export function textureTitreSalle(salle, pole, sombre = false) {
  const T = TYPO_SALLES[salle.id] || TYPO_SALLES.savoirs;
  const encre = sombre ? '#efe9dc' : '#1c1a17';
  const accent = sombre ? '#d8c39a' : salle.accent;
  const nom = T.capitales ? salle.nom.toLocaleUpperCase('fr') : salle.nom;
  const t = texteTexture({
    w: 1024, h: 560, marge: 24, aligne: 'center', vertical: 'centre',
    lignes: [
      { t: `SALLE ${salle.numero}  ·  ${pole.nom.toUpperCase()}`, taille: 28, police: 'signe', poids: 640, espace: 9, couleur: accent },
      { t: nom, taille: Math.round(150 * T.taille), police: T.police, poids: T.poids, style: T.style, espace: T.espace, couleur: encre, avant: 26, interligne: 1.0 },
      { t: salle.question, taille: 44, police: 'titre', style: 'italic', poids: 400, couleur: encre, avant: 30, couper: true },
      { t: salle.sous.toUpperCase(), taille: 21, police: 'signe', poids: 560, espace: 7, couleur: sombre ? '#b9b3a6' : '#57534c', avant: 32 },
    ],
  });
  // filets de laiton (bibliothèque) ou petit trait d'accent sous le sur-titre (autres salles)
  const ctx = t.image.getContext('2d'), L = t.userData.lignes;
  ctx.fillStyle = accent;
  if (T.filets) {
    const yA = L[0].y + 14, yB = L[L.length - 1].y - L[L.length - 1].taille - 10;
    ctx.fillRect(312, yA, 400, 2); ctx.fillRect(312, yA + 6, 400, 1);
    ctx.fillRect(312, yB, 400, 1); ctx.fillRect(312, yB + 5, 400, 2);
  } else {
    ctx.fillRect(492, L[0].y + 14, 40, 3);
  }
  t.needsUpdate = true;
  return t;
}

/** Panneau de signalétique au-dessus des portes : capitales grotesques, flèche, sous-titre discret */
export function textureSigne(texte, sous = '', { fond = '#1c1a17', encre = '#f1ede4', accent = '#c9a86a' } = {}) {
  const lignes = [{ t: texte, taille: 50, police: 'signe', poids: 640, espace: 6, couleur: encre }];
  if (sous) lignes.push({ t: sous, taille: 24, police: 'signe', poids: 500, espace: 5, couleur: accent, avant: 10 });
  return texteTexture({ w: 1024, h: 160, fond, lignes, aligne: 'center', vertical: 'centre', marge: 24 });
}
