/* =========================================================
   RELAIS — l'hologramme de l'assistant
   Un buste de lumière dessiné dans un <canvas> 2D, sans dépendance :
   un corps translucide pré-rendu une seule fois (verre de lumière, trames,
   maillage de la tête, coutures, emblème du Relais, contour lumineux),
   ~1 500 particules, le faisceau du projecteur et son socle.

   Il apparaît (point de lumière → traits → silhouette qui se construit),
   flotte en attendant, écoute, réfléchit, parle, puis se désintègre comme
   un projecteur qui s'éteint. Ce module ne fait que dessiner : il ne
   connaît ni le moteur de l'assistant ni ses messages.
   ========================================================= */

const DUREES = { apparition: 1650, disparition: 1150, apparitionCalme: 450, disparitionCalme: 350 };

// Cyan de la projection, violet des reflets, laiton du musée (le fil des savoirs)
const TEINTES = [[125, 232, 255], [160, 135, 255], [236, 200, 128]];
const SIGNAL = [255, 138, 104];   // le trait rouge du logo, éclairci pour la lumière

const calme = () => document.documentElement.classList.contains('calme');
const contraste = () => document.documentElement.classList.contains('contraste');
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lisse = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const sortie3 = (t) => 1 - (1 - borne(t)) ** 3;
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${borne(a)})`;

/* ---------- La silhouette, en coordonnées unitaires (u : largeur, v : hauteur) ---------- */
const TETE = { u: 0.5, v: 0.175, ru: 0.15, rv: 0.14 };
const COU = 0.072;
const RATIO = 1.45;           // hauteur / largeur du buste

function bezier(p0, p1, p2, p3, n) {
  const pts = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n, m = 1 - t;
    pts.push([
      m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0],
      m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return pts;
}

function bordTete(a) {
  const f = 1 - 0.2 * Math.max(0, -Math.cos(a)) ** 2;   // la mâchoire s'affine
  return [TETE.u + TETE.ru * f * Math.sin(a), TETE.v - TETE.rv * Math.cos(a)];
}

function silhouette() {
  let aR = Math.PI;
  while (aR > Math.PI / 2 && bordTete(aR)[0] - 0.5 < COU) aR -= 0.01;
  const tete = [];
  for (let i = 0; i <= 72; i++) tete.push(bordTete(-aR + (2 * aR * i) / 72));
  const droite = [
    bordTete(aR),
    [0.5 + COU + 0.004, 0.36],                                                              // cou
    ...bezier([0.576, 0.36], [0.6, 0.41], [0.72, 0.43], [0.85, 0.465], 14),                // trapèze
    ...bezier([0.85, 0.465], [0.925, 0.485], [0.955, 0.54], [0.955, 0.62], 10),            // épaule
    ...bezier([0.955, 0.62], [0.955, 0.78], [0.9, 0.93], [0.8, 1], 12),                    // le buste s'affine
  ];
  const gauche = droite.map(([x, y]) => [1 - x, y]).reverse();
  return [...tete, ...droite.slice(1), ...gauche.slice(0, -1)];
}
const SIL = silhouette();

function chemin(fw, fh) {
  const p = new Path2D();
  SIL.forEach(([u, v], i) => (i ? p.lineTo(u * fw, v * fh) : p.moveTo(u * fw, v * fh)));
  p.closePath();
  return p;
}

/* Masque de la silhouette : intérieur, bord et largeur de chaque ligne */
const MW = 160, MH = Math.round(160 * RATIO);
function masque() {
  const c = document.createElement('canvas');
  c.width = MW; c.height = MH;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff';
  g.fill(chemin(MW, MH));
  const d = g.getImageData(0, 0, MW, MH).data;
  const dedans = new Uint8Array(MW * MH);
  for (let i = 0; i < MW * MH; i++) dedans[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  const lignes = [];
  const bord = [];
  for (let y = 0; y < MH; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < MW; x++) {
      if (!dedans[y * MW + x]) continue;
      if (a < 0) a = x;
      b = x;
      const voisinVide = x === 0 || x === MW - 1 || y === 0 || y === MH - 1
        || !dedans[y * MW + x - 1] || !dedans[y * MW + x + 1] || !dedans[(y - 1) * MW + x] || !dedans[(y + 1) * MW + x];
      if (voisinVide && y < MH * 0.92) bord.push([(x + 0.5) / MW, (y + 0.5) / MH]);
    }
    lignes.push(a < 0 ? null : [a / MW, (b + 1) / MW]);
  }
  return { dedans: (u, v) => !!dedans[Math.min(MH - 1, v * MH | 0) * MW + Math.min(MW - 1, u * MW | 0)], lignes, bord };
}

/* ---------- Particules ---------- */
function particules(nDedans, nBord, M) {
  const n = nDedans + nBord;
  const P = {
    n, u: new Float32Array(n), v: new Float32Array(n), taille: new Float32Array(n), phase: new Float32Array(n),
    vit: new Float32Array(n), teinte: new Uint8Array(n), bord: new Uint8Array(n), eclat: new Uint8Array(n), fige: new Uint8Array(n),
    retard: new Float32Array(n), retardD: new Float32Array(n), courbe: new Float32Array(n),
    dx: new Float32Array(n), monte: new Float32Array(n),
  };
  const poser = (i, u, v, bord) => {
    P.u[i] = u; P.v[i] = v; P.bord[i] = bord ? 1 : 0;
    P.taille[i] = bord ? 0.9 + Math.random() * 0.7 : 0.55 + Math.random() * 0.8;
    P.phase[i] = Math.random() * Math.PI * 2;
    P.vit[i] = 0.8 + Math.random() * 2.2;
    const r = Math.random();
    P.teinte[i] = bord ? (r < 0.9 ? 0 : 1) : r < 0.76 ? 0 : r < 0.9 ? 1 : 2;
    P.eclat[i] = Math.random() < 0.05 ? 1 : 0;
    P.fige[i] = !bord && !P.eclat[i] && Math.random() < 0.68 ? 1 : 0;   // cuite dans le corps : rien à recalculer
    P.retard[i] = 0.16 + 0.42 * (1 - v) + Math.random() * 0.1;     // le buste se construit du bas vers le haut
    P.retardD[i] = 0.12 + 0.5 * v + Math.random() * 0.12;          // et se défait par la tête
    P.courbe[i] = (Math.random() - 0.5) * 70;
    P.dx[i] = Math.random() - 0.5;
    P.monte[i] = 26 + Math.random() * 50;
  };
  let k = 0, essais = 0;
  while (k < nDedans && essais++ < nDedans * 60) {
    const u = Math.random(), v = Math.random();
    if (!M.dedans(u, v)) continue;
    const poids = v < 0.33 ? 1 : 0.12 + 0.62 * (1 - lisse(0.62, 1, v));
    if (Math.random() > poids) continue;
    poser(k++, u, v, false);
  }
  for (let j = 0; j < nBord && k < n; j++) {
    const [u, v] = M.bord[(Math.random() * M.bord.length) | 0];
    poser(k++, u + (Math.random() - 0.5) * 0.006, v + (Math.random() - 0.5) * 0.004, true);
  }
  P.n = k;
  return P;
}

function sprite([r, g, b]) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  const d = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  d.addColorStop(0, 'rgba(255,255,255,1)');
  d.addColorStop(0.22, `rgba(${r},${g},${b},.95)`);
  d.addColorStop(0.5, `rgba(${r},${g},${b},.28)`);
  d.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = d;
  x.fillRect(0, 0, 32, 32);
  return c;
}

/* ---------- Le corps, pré-rendu une fois par taille ---------- */
function preRendreCorps(fw, fh, dpr, P, sprites) {
  const pad = Math.ceil(fw * 0.1);
  const c = document.createElement('canvas');
  c.width = Math.ceil((fw + 2 * pad) * dpr);
  c.height = Math.ceil((fh + 2 * pad) * dpr);
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
  const sil = chemin(fw, fh);
  const hx = TETE.u * fw, hy = TETE.v * fh, hrx = TETE.ru * fw, hry = TETE.rv * fh;

  // 1. La matière : un verre de lumière, plus dense à la tête
  const lg = g.createLinearGradient(0, 0, 0, fh);
  lg.addColorStop(0, 'rgba(150,236,255,.42)');
  lg.addColorStop(0.32, 'rgba(110,205,255,.26)');
  lg.addColorStop(0.62, 'rgba(95,170,255,.17)');
  lg.addColorStop(1, 'rgba(80,140,255,.04)');
  g.fillStyle = lg;
  g.fill(sil);

  g.save();
  g.clip(sil);
  let rg = g.createRadialGradient(hx - hrx * 0.25, hy - hry * 0.35, 0, hx, hy, hrx * 1.3);
  rg.addColorStop(0, 'rgba(225,252,255,.3)');
  rg.addColorStop(1, 'rgba(225,252,255,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, fw, fh * 0.42);
  rg = g.createRadialGradient(fw * 0.5, fh * 0.6, 0, fw * 0.5, fh * 0.6, fw * 0.45);
  rg.addColorStop(0, 'rgba(160,140,255,.12)');
  rg.addColorStop(1, 'rgba(160,140,255,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, fw, fh);

  // 2. Trames horizontales de la projection
  g.fillStyle = 'rgba(225,250,255,.075)';
  for (let y = 0; y < fh; y += 3) g.fillRect(0, y, fw, 1);

  // 3. Maillage de la tête : méridiens et parallèles
  g.lineWidth = 0.7;
  g.strokeStyle = 'rgba(175,240,255,.2)';
  for (const k of [0.36, 0.7, 0.93]) { g.beginPath(); g.ellipse(hx, hy, hrx * k, hry, 0, 0, Math.PI * 2); g.stroke(); }
  g.beginPath(); g.moveTo(hx, hy - hry); g.lineTo(hx, hy - hry * 0.12); g.stroke();
  for (const s of [-0.64, -0.32, 0.34, 0.64]) {
    const w = hrx * Math.sqrt(1 - s * s);
    g.beginPath(); g.ellipse(hx, hy + hry * s, w, w * 0.16, 0, 0, Math.PI); g.stroke();
  }

  // 4. Le visage, à peine esquissé : arête du nez, pommettes (visière et voix sont dessinées en direct)
  g.strokeStyle = 'rgba(205,248,255,.26)';
  g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(hx, hy + hry * 0.04); g.quadraticCurveTo(hx + hrx * 0.07, hy + hry * 0.3, hx, hy + hry * 0.4); g.stroke();
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(hx + s * hrx * 0.74, hy + hry * 0.06);
    g.quadraticCurveTo(hx + s * hrx * 0.56, hy + hry * 0.44, hx + s * hrx * 0.22, hy + hry * 0.55);
    g.stroke();
  }

  // 5. Le buste : clavicules, épaulières, poitrine, cou
  g.strokeStyle = 'rgba(175,240,255,.2)';
  for (const s of [-1, 1]) {
    const X = (d) => fw * (0.5 + s * d);
    g.beginPath(); g.moveTo(X(0.035), fh * 0.43); g.quadraticCurveTo(X(0.2), fh * 0.44, X(0.33), fh * 0.465); g.stroke();
    g.beginPath(); g.moveTo(X(0.3), fh * 0.475); g.quadraticCurveTo(X(0.43), fh * 0.52, X(0.41), fh * 0.66); g.stroke();
    g.beginPath(); g.moveTo(X(0.04), fh * 0.58); g.quadraticCurveTo(X(0.2), fh * 0.67, X(0.36), fh * 0.6); g.stroke();
    g.beginPath(); g.moveTo(X(0.045), fh * 0.31); g.lineTo(X(0.05), fh * 0.39); g.stroke();
  }
  // la couture centrale : le trait rouge du logo du Relais
  const cs = g.createLinearGradient(0, fh * 0.42, 0, fh * 0.95);
  cs.addColorStop(0, rgba(SIGNAL, 0.6));
  cs.addColorStop(1, rgba(SIGNAL, 0));
  g.strokeStyle = cs;
  g.lineWidth = 1.1;
  g.beginPath(); g.moveTo(fw * 0.5, fh * 0.425); g.lineTo(fw * 0.5, fh * 0.95); g.stroke();
  g.restore();

  // 6. Les oreillettes, qui dépassent un peu du contour
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(hx + s * hrx * 0.97, hy, hrx * 0.075, hry * 0.22, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(170,240,255,.14)';
    g.fill();
    g.strokeStyle = 'rgba(170,240,255,.6)';
    g.lineWidth = 0.9;
    g.stroke();
  }

  // 7. L'emblème du Relais sur la poitrine : le cercle à moitié plein, le trait rouge
  const ex = fw * 0.5, ey = fh * 0.64, er = fw * 0.05;
  g.fillStyle = 'rgba(236,200,128,.36)';
  g.beginPath(); g.arc(ex, ey, er, Math.PI / 2, Math.PI * 1.5); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(236,200,128,.85)';
  g.lineWidth = 1.1;
  g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = rgba(SIGNAL, 0.95);
  g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(ex, ey - er * 1.3); g.lineTo(ex, ey + er * 1.3); g.stroke();

  // 8. Le contour lumineux, et son double en pointillés : un tracé un peu numérique
  g.shadowColor = 'rgba(110,225,255,.95)';
  g.shadowBlur = 10 * dpr;
  g.strokeStyle = 'rgba(160,240,255,.9)';
  g.lineWidth = 1.3;
  g.stroke(sil);
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(240,255,255,.7)';
  g.lineWidth = 0.6;
  g.stroke(sil);
  g.save();
  g.translate(fw / 2, fh * 0.5);
  g.scale(1.035, 1.02);
  g.translate(-fw / 2, -fh * 0.5);
  g.setLineDash([1.5, 5]);
  g.strokeStyle = 'rgba(160,240,255,.42)';
  g.lineWidth = 1;
  g.stroke(sil);
  g.restore();

  // 9. Les particules figées : la poussière de lumière qui fait la matière du buste
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < P.n; i++) {
    if (!P.fige[i]) continue;
    const d = P.taille[i] * 3.4;
    g.globalAlpha = 0.42;
    g.drawImage(sprites[P.teinte[i]], P.u[i] * fw - d / 2, P.v[i] * fh - d / 2, d, d);
  }
  g.globalAlpha = 1;

  // 10. Le bas du buste se fond dans le faisceau
  g.globalCompositeOperation = 'destination-out';
  const fondu = g.createLinearGradient(0, fh * 0.7, 0, fh + pad);
  fondu.addColorStop(0, 'rgba(0,0,0,0)');
  fondu.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = fondu;
  g.fillRect(-pad, fh * 0.7, fw + 2 * pad, fh * 0.3 + pad);
  g.globalCompositeOperation = 'source-over';
  return { c, pad, fw, dpr, P };
}

/* Le halo sombre derrière la figure : elle reste lisible devant un mur clair */
function preRendreAura(W, H, fw, fh, ox, oy, dpr, fort) {
  const c = document.createElement('canvas');
  c.width = Math.round(W * dpr);
  c.height = Math.round(H * dpr);
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.translate(ox + fw / 2, oy + fh * 0.48);
  g.scale(1, 1.3);
  const aura = g.createRadialGradient(0, 0, 0, 0, 0, fw * 0.85);
  const fonce = fort ? 0.75 : 0.5;
  aura.addColorStop(0, `rgba(3,10,22,${fonce})`);
  aura.addColorStop(0.55, `rgba(3,10,22,${fonce * 0.7})`);
  aura.addColorStop(1, 'rgba(3,10,22,0)');
  g.fillStyle = aura;
  g.fillRect(-fw, -fw, fw * 2, fw * 2);
  return { c, fort };
}

/* La gloire derrière la tête : une lueur et neuf rayons, qu'on fait tourner d'un seul dessin */
function preRendreGloire(r, dpr) {
  const c = document.createElement('canvas');
  const n = Math.ceil(r * 2.2 * 2 * dpr);
  c.width = c.height = n;
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, n / 2, n / 2);
  const hg = g.createRadialGradient(0, 0, 0, 0, 0, r);
  hg.addColorStop(0, rgba(TEINTES[0], 0.2));
  hg.addColorStop(1, rgba(TEINTES[0], 0));
  g.fillStyle = hg;
  g.fillRect(-r, -r, r * 2, r * 2);
  g.lineWidth = 1;
  for (let k = 0; k < 9; k++) {
    const a = (k * Math.PI * 2) / 9;
    const lr = r * (1.05 + 0.25 * ((k * 0.618) % 1));
    const rg = g.createLinearGradient(0, 0, Math.cos(a) * lr, Math.sin(a) * lr);
    rg.addColorStop(0, rgba(TEINTES[k % 3], 0));
    rg.addColorStop(0.45, rgba(TEINTES[k % 3], 0.1));
    rg.addColorStop(1, rgba(TEINTES[k % 3], 0));
    g.strokeStyle = rg;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * lr, Math.sin(a) * lr); g.stroke();
  }
  return { c, taille: n / dpr };
}

/* ---------- L'hologramme ---------- */
export function creerHologramme({ toile, cible, projecteur }) {
  const ctx = toile.getContext('2d');
  const M = masque();
  const sprites = TEINTES.map(sprite);
  const traits = Array.from({ length: 42 }, () => {
    const r = Math.random();
    return {
      ang: Math.random() * Math.PI * 2, long: 0.25 + Math.random() * 0.45, ep: 0.6 + Math.random() * 1.1,
      teinte: r < 0.6 ? 0 : r < 0.85 ? 1 : 2, r0: 1 + Math.random() * 0.6, retard: Math.random() * 0.22,
    };
  });

  let geo = null, corps = null, aura = null, gloire = null, P = null, palier = 0, dpr = 1, lentille = null;
  let actif = false, anim = null, raf = 0, dernier = 0;
  let etatVoulu = 'disponible';
  const niv = { ecoute: 0, reflexion: 0, parle: 0, survol: 0 };
  const cibleNiv = { ecoute: 0, reflexion: 0, parle: 0, survol: 0 };
  const ondes = [];
  let glitch = { debut: -1, fin: -1, y: 0, h: 0, d: 0 }, prochainGlitch = 6;

  function mesurer() {
    const r = toile.getBoundingClientRect();
    const W = r.width, H = r.height;
    if (W < 10 || H < 10) return false;
    const nd = Math.min(window.devicePixelRatio || 1, 2);
    if (toile.width !== Math.round(W * nd) || toile.height !== Math.round(H * nd)) {
      toile.width = Math.round(W * nd);
      toile.height = Math.round(H * nd);
    }
    dpr = nd;
    const fw = Math.min(W * 0.66, (H * 0.72) / RATIO);
    const fh = fw * RATIO;
    geo = { W, H, fw, fh, ox: W * 0.54 - fw / 2, oy: Math.max(8, H * 0.07) };
    geo.base = geo.oy + fh * 1.02;
    const np = fw < 110 ? 1 : 2;
    if (!P || np !== palier) { palier = np; P = np === 1 ? particules(620, 200, M) : particules(1150, 320, M); }
    if (!corps || corps.fw !== fw || corps.dpr !== dpr || corps.P !== P) corps = preRendreCorps(fw, fh, dpr, P, sprites);
    const cle = `${W}x${H}@${dpr}`;
    if (!aura || aura.cle !== cle) aura = { ...preRendreAura(W, H, fw, fh, geo.ox, geo.oy, dpr, contraste()), cle };
    if (!gloire || gloire.fw !== fw || gloire.dpr !== dpr) gloire = { ...preRendreGloire(TETE.ru * fw * 2.1, dpr), fw, dpr };
    const b = projecteur?.getBoundingClientRect();
    // la lumière sort du haut de la lentille : le point lumineux reste visible au-dessus du bouton
    lentille = b && b.width ? { x: b.left + b.width / 2 - r.left, y: b.top + b.height * 0.12 - r.top } : null;
    if (cible) {
      Object.assign(cible.style, {
        left: `${geo.ox + fw * 0.12}px`, top: `${geo.oy - 4}px`,
        width: `${fw * 0.76}px`, height: `${fh * 0.98}px`,
      });
    }
    if (actif && !anim) demanderImage();
    return true;
  }

  /* --- la boucle : 60 images/s pendant les transitions, 25 au repos, aucune en « animations réduites » --- */
  function demanderImage() { if (!raf) raf = requestAnimationFrame(image); }
  function image(now) {
    raf = 0;
    if (!actif || !geo) return;
    const doux = calme();
    if (!anim && !doux && now - dernier < 39) { demanderImage(); return; }
    const dt = Math.min(0.1, Math.max(0, (now - (dernier || now)) / 1000));
    dernier = now;
    let encore = false;
    for (const k in niv) {
      const c = cibleNiv[k];
      niv[k] = doux ? c : niv[k] + (c - niv[k]) * Math.min(1, dt * 5);
      if (Math.abs(niv[k] - c) > 0.01) encore = true;
    }
    dessiner(now, doux);
    if (anim && now - anim.debut >= anim.duree) {
      const fin = anim.fin;
      const type = anim.type;
      anim = null;
      if (type === 'disparition') { actif = false; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, toile.width, toile.height); }
      fin();
      if (!actif) return;
      encore = true;
    }
    if (anim || !doux || encore || ondes.length) demanderImage();
  }

  /* --- le dessin d'une image --- */
  function dessiner(now, doux) {
    const t = now / 1000;
    const { W, H, fw, fh, ox, oy, base } = geo;
    const cx = ox + fw / 2;
    const hx = ox + TETE.u * fw, hrx = TETE.ru * fw, hry = TETE.rv * fh;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Où en est la transition ?
    const app = anim?.type === 'apparition' ? borne((now - anim.debut) / anim.duree) : null;
    const dis = anim?.type === 'disparition' ? borne((now - anim.debut) / anim.duree) : null;
    const transDoux = !!anim?.doux;

    let presence = 1, corpsA = 1, revele = 0, coupe = 0, visiere = 1, halo = 1, faisceau = 1, socle = 1, etincelle = 0, flash = 0;
    let scintille = 1;
    if (app !== null) {
      if (transDoux) {
        presence = corpsA = halo = faisceau = socle = visiere = app;
        revele = 1 - sortie3(app);
      } else {
        etincelle = lisse(0, 0.12, app) * (1 - lisse(0.55, 0.9, app));
        faisceau = lisse(0.08, 0.4, app);
        socle = sortie3((app - 0.12) / 0.35);
        corpsA = lisse(0.3, 0.6, app);
        revele = 1 - sortie3((app - 0.32) / 0.52);
        visiere = lisse(0.78, 0.92, app);
        halo = lisse(0.6, 1, app);
        flash = app > 0.86 ? Math.sin((Math.PI * (app - 0.86)) / 0.14) : 0;
        presence = lisse(0.05, 0.4, app);
      }
    } else if (dis !== null) {
      if (transDoux) {
        presence = corpsA = halo = faisceau = socle = visiere = 1 - dis;
        coupe = sortie3(dis);
      } else {
        scintille = dis < 0.3 ? (Math.random() > 0.32 ? 1 : 0.3) : 1;
        corpsA = (1 - lisse(0.55, 0.85, dis)) * scintille;
        coupe = borne((dis - 0.15) / 0.6) ** 2;
        visiere = 1 - lisse(0, 0.15, dis);
        halo = 1 - lisse(0, 0.4, dis);
        faisceau = 1 - lisse(0.55, 0.95, dis);
        socle = 1 - lisse(0.6, 1, dis);
        etincelle = lisse(0.72, 0.84, dis) * (1 - lisse(0.88, 1, dis));
        presence = 1 - lisse(0.7, 1, dis);
      }
    }
    const repos = !anim;
    const anime = !doux;
    const vif = 1 + 0.15 * niv.survol + 0.12 * niv.ecoute;
    const flotte = anime ? Math.sin(t * 1.1) * fw * 0.018 * (app !== null ? lisse(0.8, 1, app) : 1) : 0;
    const pouls = anime ? 0.9 + 0.1 * Math.sin(t * 1.7) : 1;
    const oyf = oy + flotte;
    const hy = oyf + TETE.v * fh;

    // 0. Un halo sombre derrière la figure : elle reste lisible devant un mur clair
    if (aura.fort !== contraste()) aura = { ...preRendreAura(W, H, fw, fh, ox, oy, dpr, contraste()), cle: aura.cle };
    ctx.globalAlpha = presence;
    ctx.drawImage(aura.c, 0, 0, W, H);
    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = 'lighter';

    // 1. Le faisceau du projecteur et le socle de lumière
    const brx = fw * 0.44 * (0.2 + 0.8 * socle), bry = fw * 0.07 * (0.2 + 0.8 * socle);
    const L = lentille && lentille.y > base + 12 ? lentille : null;
    if (L && faisceau > 0.01) {
      const gb = ctx.createLinearGradient(L.x, L.y, cx, base);
      gb.addColorStop(0, rgba(TEINTES[0], 0.32 * faisceau));
      gb.addColorStop(1, rgba(TEINTES[0], 0.05 * faisceau));
      ctx.fillStyle = gb;
      ctx.beginPath();
      ctx.moveTo(L.x, L.y);
      ctx.lineTo(cx - brx, base);
      ctx.ellipse(cx, base, brx, bry, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 0.8;
      for (let k = 0; k < 5; k++) {
        const a = Math.PI * (0.15 + 0.175 * k);
        ctx.strokeStyle = rgba(TEINTES[0], (0.05 + 0.05 * (anime ? Math.sin(t * 3 + k * 1.7) : 0)) * faisceau);
        ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(cx + Math.cos(a) * brx, base + Math.sin(a) * bry); ctx.stroke();
      }
    }
    if (socle > 0.01) {
      ctx.save();
      ctx.translate(cx, base);
      ctx.scale(1, bry / brx);
      const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, brx * 1.15);
      pool.addColorStop(0, rgba(TEINTES[0], 0.24 * socle));
      pool.addColorStop(1, rgba(TEINTES[0], 0));
      ctx.fillStyle = pool;
      ctx.fillRect(-brx * 1.2, -brx * 1.2, brx * 2.4, brx * 2.4);
      ctx.restore();
      ctx.strokeStyle = rgba(TEINTES[0], 0.14 * socle);
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, base, brx, bry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = rgba(TEINTES[0], 0.65 * socle);
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.strokeStyle = rgba(TEINTES[0], 0.3 * socle);
      ctx.beginPath(); ctx.ellipse(cx, base, brx * 0.72, bry * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([3, 7]);
      ctx.lineDashOffset = anime ? -t * 18 : 0;
      ctx.strokeStyle = rgba(TEINTES[2], 0.5 * socle);
      ctx.beginPath(); ctx.ellipse(cx, base, brx * 0.86, bry * 0.86, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Les flux de données qui montent dans le faisceau (plus vifs quand il réfléchit)
    if (anime && presence > 0.05) {
      const vitesse = 1 + 1.4 * niv.reflexion;
      const haut = base - oy;
      for (let k = 0; k < 22; k++) {
        const ph = ((t * (0.16 + (k % 5) * 0.035) * vitesse + k * 0.137) % 1);
        const x = cx + (((k * 0.618) % 1) - 0.5) * fw * 0.78;
        const y = base - ph * haut * 0.95;
        const a = Math.sin(Math.PI * ph) * (0.22 + 0.3 * niv.reflexion) * presence;
        const lg = 4 + (k % 4) * 3;
        ctx.strokeStyle = rgba(TEINTES[k % 7 === 0 ? 2 : 0], a);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + lg); ctx.stroke();
      }
    }

    // 3. Halo et rayons derrière la tête
    if (halo > 0.01 && gloire) {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(anime ? t * 0.08 : 0);
      ctx.globalAlpha = borne(halo * vif * (anime ? 0.85 + 0.15 * Math.sin(t * 0.7) : 1));
      ctx.drawImage(gloire.c, -gloire.taille / 2, -gloire.taille / 2, gloire.taille, gloire.taille);
      ctx.restore();
    }

    // 4. Le corps de lumière (révélé du bas vers le haut, coupé du haut vers le bas)
    if (corpsA > 0.01 && corps) {
      const { c, pad } = corps;
      const de = Math.max(revele, coupe);
      const sy = Math.round((pad + de * fh) * dpr);
      const sh = c.height - sy;
      if (sh > 0) {
        ctx.globalAlpha = borne(corpsA * pouls * vif);
        ctx.drawImage(c, 0, sy, c.width, sh, ox - pad, oyf - pad + sy / dpr, fw + 2 * pad, sh / dpr);
        if (flash > 0) {
          ctx.globalAlpha = 0.6 * flash;
          ctx.drawImage(c, 0, sy, c.width, sh, ox - pad, oyf - pad + sy / dpr, fw + 2 * pad, sh / dpr);
        }
        // un défaut de transmission, de temps en temps : une tranche se décale
        const enGlitch = (repos && anime && t >= glitch.debut && t < glitch.fin) || (dis !== null && !transDoux && dis > 0.04 && dis < 0.24);
        if (enGlitch) {
          if (dis !== null && Math.random() < 0.5) glitch = { debut: t, fin: t + 0.05, y: 0.05 + Math.random() * 0.6, h: 0.04 + Math.random() * 0.08, d: (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 4) };
          const y0 = Math.max(de, glitch.y), y1 = Math.min(1, glitch.y + glitch.h);
          if (y1 > y0) {
            const gy = Math.round((pad + y0 * fh) * dpr), gh = Math.round((y1 - y0) * fh * dpr);
            ctx.globalAlpha = 0.55;
            ctx.drawImage(c, 0, gy, c.width, gh, ox - pad + glitch.d, oyf - pad + gy / dpr, fw + 2 * pad, gh / dpr);
            ctx.globalAlpha = 0.3;
            ctx.drawImage(c, 0, gy, c.width, gh, ox - pad - glitch.d * 0.6, oyf - pad + gy / dpr, fw + 2 * pad, gh / dpr);
          }
        }
        ctx.globalAlpha = 1;
      }
      if (repos && anime && t > prochainGlitch) {
        glitch = { debut: t, fin: t + 0.09 + Math.random() * 0.07, y: 0.08 + Math.random() * 0.75, h: 0.03 + Math.random() * 0.07, d: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 3) };
        prochainGlitch = t + 7 + Math.random() * 6;
      }
    }

    // 5. Les particules
    if (P && presence > 0.01) {
      const src = L || { x: cx, y: base };
      const sillages = app !== null && !transDoux ? [new Path2D(), new Path2D(), new Path2D()] : null;
      const fumees = dis !== null && !transDoux ? [new Path2D(), new Path2D(), new Path2D()] : null;
      for (let i = 0; i < P.n; i++) {
        if (P.fige[i]) continue;
        let x = ox + P.u[i] * fw, y = oyf + P.v[i] * fh;
        let a = P.bord[i] ? 0.9 : 0.58, s = P.taille[i];
        if (anime) {
          a *= P.eclat[i] ? 0.35 + 1.4 * Math.max(0, Math.sin(t * P.vit[i] + P.phase[i])) ** 8 : 0.72 + 0.28 * Math.sin(t * P.vit[i] + P.phase[i]);
          x += Math.sin(t * 0.9 + P.phase[i]) * 0.7;
          y += Math.cos(t * 0.75 + P.phase[i] * 1.3) * 0.7;
        }
        if (app !== null) {
          if (transDoux) a *= app;
          else {
            const e = (app - P.retard[i]) / 0.28;
            if (e <= 0) continue;
            if (e < 1) {
              const k = sortie3(e);
              const dx = x - src.x, dy = y - src.y;
              const lg = Math.hypot(dx, dy) || 1;
              const off = Math.sin(k * Math.PI) * P.courbe[i];
              const px = src.x + dx * k + (-dy / lg) * off, py = src.y + dy * k + (dx / lg) * off;
              if (sillages && (i & 3) === 0) {
                const k0 = sortie3(e - 0.1), off0 = Math.sin(k0 * Math.PI) * P.courbe[i];
                sillages[P.teinte[i]].moveTo(src.x + dx * k0 + (-dy / lg) * off0, src.y + dy * k0 + (dx / lg) * off0);
                sillages[P.teinte[i]].lineTo(px, py);
              }
              x = px; y = py;
              a *= 0.5 + 1.1 * (1 - k);
              s *= 1 + (1 - k) * 0.8;
            }
          }
        } else if (dis !== null) {
          if (transDoux) a *= 1 - dis;
          else {
            const e = (dis - P.retardD[i]) / 0.34;
            if (e >= 1) continue;
            if (e > 0) {
              const ny = y - e * e * P.monte[i], nx = x + P.dx[i] * e * 30;
              if (fumees && (i & 3) === 0) { fumees[P.teinte[i]].moveTo(nx, ny); fumees[P.teinte[i]].lineTo(nx - P.dx[i] * 4, ny + 3 + e * 9); }
              x = nx; y = ny;
              a *= (1 - e) * (1 + 1.6 * Math.sin(Math.PI * Math.min(1, e * 1.6)));
              s *= 1 + e * 0.6;
            } else a *= scintille;
          }
        }
        a *= vif;
        if (a < 0.02) continue;
        ctx.globalAlpha = Math.min(1, a);
        const d = s * 3.4;
        ctx.drawImage(sprites[P.teinte[i]], x - d / 2, y - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = 0.8;
      for (const [lot, al] of [[sillages, 0.32], [fumees, 0.28]]) {
        if (!lot) continue;
        lot.forEach((p, k) => { ctx.strokeStyle = rgba(TEINTES[k], al); ctx.stroke(p); });
      }
    }

    // 6. La ligne de construction (apparition) ou d'effacement (disparition)
    const ligne = app !== null && revele > 0.001 && revele < 0.999 ? revele : dis !== null && coupe > 0.001 && coupe < 0.999 ? coupe : -1;
    if (ligne >= 0) traitSilhouette(ligne, oyf, 1);

    // 7. Le balayage de lecture, toutes les cinq secondes
    if (repos && anime) {
      const ph = (t % 5.2) / 1.5;
      if (ph < 1) traitSilhouette(ph * 1.04 - 0.02, oyf, 0.35);
    }

    // 8. La visière, la voix, l'emblème
    if (visiere > 0.01) {
      const vy = oyf + 0.166 * fh, vx0 = ox + 0.378 * fw, vx1 = ox + 0.622 * fw, vc = 0.004 * fh;
      const cligne = anime && repos && (t % 4.6) < 0.13 ? 0.25 : 1;
      const iv = visiere * cligne * (0.62 + 0.38 * niv.ecoute + 0.2 * niv.parle - 0.25 * niv.reflexion) * vif;
      const visierePt = (k) => { const m = 1 - k; return [m * m * vx0 + 2 * m * k * (vx0 + vx1) / 2 + k * k * vx1, m * m * vy + 2 * m * k * (vy + vc * 2) + k * k * vy]; };
      for (const [lw, al] of [[8, 0.1], [4, 0.3], [1.6, 0.95]]) {
        ctx.lineWidth = lw;
        ctx.strokeStyle = al > 0.9 ? `rgba(235,255,255,${borne(al * iv)})` : rgba(TEINTES[0], al * iv);
        ctx.beginPath(); ctx.moveTo(vx0, vy); ctx.quadraticCurveTo((vx0 + vx1) / 2, vy + vc * 2, vx1, vy); ctx.stroke();
      }
      // le bandeau de la visière : un second filet, plus fin, juste dessous
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = rgba(TEINTES[0], 0.45 * iv);
      ctx.beginPath(); ctx.moveTo(vx0 + fw * 0.01, vy + fh * 0.011); ctx.quadraticCurveTo((vx0 + vx1) / 2, vy + fh * 0.011 + vc * 2, vx1 - fw * 0.01, vy + fh * 0.011); ctx.stroke();
      if (niv.reflexion > 0.05) {
        // le regard balaie : il cherche
        const c0 = 0.5 + 0.38 * (anime ? Math.sin(t * 4) : 0);
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = `rgba(255,255,255,${0.9 * niv.reflexion * visiere})`;
        ctx.beginPath();
        for (let k = 0; k <= 6; k++) { const [px, py] = visierePt(borne(c0 - 0.12 + (k / 6) * 0.24)); k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.stroke();
      }
      // la voix : une onde à la place de la bouche
      const my = oyf + 0.243 * fh, mx0 = ox + 0.43 * fw, mx1 = ox + 0.57 * fw;
      const amp = niv.parle * fh * 0.013 * (anime ? 0.4 + 0.6 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1)) : 0.6);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = rgba(TEINTES[0], (0.2 + 0.7 * niv.parle) * visiere);
      ctx.beginPath();
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        const y = my + Math.sin(u * 17 + t * 16) * amp * Math.sin(Math.PI * u);
        k ? ctx.lineTo(mx0 + (mx1 - mx0) * u, y) : ctx.moveTo(mx0, y);
      }
      ctx.stroke();
      const ea = 0.18 + 0.5 * niv.parle + 0.25 * niv.reflexion;
      const er = fw * 0.05 * (1.45 + (anime ? 0.25 * Math.sin(t * 3) : 0));
      ctx.strokeStyle = rgba(TEINTES[2], ea * visiere);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, oyf + 0.64 * fh, er, 0, Math.PI * 2); ctx.stroke();
    }

    // 9. À l'écoute : des ondes autour de la tête
    if (niv.ecoute > 0.02 && presence > 0.5) {
      for (let k = 0; k < 2; k++) {
        const ph = anime ? (t * 0.8 + k * 0.5) % 1 : 0.35 + k * 0.3;
        ctx.strokeStyle = rgba(TEINTES[0], (1 - ph) * 0.42 * niv.ecoute);
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.ellipse(hx, hy, hrx * (1.08 + ph * 0.85), hry * (1.06 + ph * 0.7), 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    for (let k = ondes.length - 1; k >= 0; k--) {
      const ph = (now - ondes[k]) / 700;
      if (ph >= 1) { ondes.splice(k, 1); continue; }
      ctx.strokeStyle = rgba(TEINTES[0], (1 - ph) * 0.8);
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(hx, hy, hrx * (1 + ph * 1.6), hry * (1 + ph * 1.3), 0, 0, Math.PI * 2); ctx.stroke();
    }

    // 10. Il réfléchit : des points en orbite autour de la tête
    if (niv.reflexion > 0.02 && presence > 0.5) {
      const oy2 = hy - hry * 0.55, orx = hrx * 1.55, ory = hrx * 0.32;
      ctx.strokeStyle = rgba(TEINTES[0], 0.14 * niv.reflexion);
      ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.ellipse(hx, oy2, orx, ory, 0, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const a = (anime ? t * 2.4 : 0.6) + (k * Math.PI) / 2;
        const devant = Math.sin(a) > 0;
        const d = (devant ? 7 : 5) * (k === 0 ? 1.3 : 1);
        ctx.globalAlpha = (devant ? 1 : 0.35) * niv.reflexion;
        ctx.drawImage(sprites[k === 0 ? 2 : 0], hx + Math.cos(a) * orx - d / 2, oy2 + Math.sin(a) * ory - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
    }

    // 11. Les traits de lumière : ils convergent à l'apparition, éclatent à la disparition
    if (!transDoux && (app !== null || dis !== null)) {
      const C = { x: cx, y: oy + fh * 0.45 };
      const R = Math.max(fw, fh) * 0.95;
      for (const s of traits) {
        let r0, r1, a, versLeCentre;
        if (app !== null) {
          const l = (app - 0.1 - s.retard) / 0.38;
          if (l <= 0 || l >= 1) continue;
          r0 = fw * 0.12 + R * s.r0 * (1 - sortie3(l));
          r1 = r0 + s.long * R * (1 - l * 0.6);
          a = Math.sin(Math.PI * l) * 0.7;
          versLeCentre = true;
        } else {
          const l = (dis - 0.28 - s.retard * 0.6) / 0.45;
          if (l <= 0 || l >= 1) continue;
          r0 = fw * 0.1 + R * s.r0 * sortie3(l);
          r1 = r0 + s.long * R * (0.4 + l * 0.6);
          a = Math.sin(Math.PI * l) * 0.6;
          versLeCentre = false;
        }
        const cs = Math.cos(s.ang), sn = Math.sin(s.ang);
        const x0 = C.x + cs * r0, y0 = C.y + sn * r0, x1 = C.x + cs * r1, y1 = C.y + sn * r1;
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, rgba(TEINTES[s.teinte], versLeCentre ? a : 0));
        g.addColorStop(1, rgba(TEINTES[s.teinte], versLeCentre ? 0 : a));
        ctx.strokeStyle = g;
        ctx.lineWidth = s.ep;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
    }

    // 12. Le point de lumière, dans la lentille du projecteur
    if (etincelle > 0.01) {
      const p = L || { x: cx, y: base };
      const r = 4 + 16 * etincelle;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, `rgba(255,255,255,${etincelle})`);
      g.addColorStop(0.3, rgba(TEINTES[0], 0.8 * etincelle));
      g.addColorStop(1, rgba(TEINTES[0], 0));
      ctx.fillStyle = g;
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }

    ctx.globalCompositeOperation = 'source-over';
  }

  // Un trait lumineux qui épouse la largeur de la silhouette à la hauteur v
  function traitSilhouette(v, oyf, force) {
    const { fw, fh, ox } = geo;
    const s = M.lignes[Math.min(MH - 1, Math.max(0, (v * MH) | 0))];
    if (!s) return;
    const x0 = ox + s[0] * fw - 3, x1 = ox + s[1] * fw + 3, y = oyf + v * fh;
    const g = ctx.createLinearGradient(0, y - 10, 0, y + 1);
    g.addColorStop(0, rgba(TEINTES[0], 0));
    g.addColorStop(1, rgba(TEINTES[0], 0.22 * force));
    ctx.fillStyle = g;
    ctx.fillRect(x0, y - 10, x1 - x0, 11);
    ctx.fillStyle = rgba(TEINTES[0], 0.5 * force);
    ctx.fillRect(x0 - 4, y - 1, x1 - x0 + 8, 3);
    ctx.fillStyle = `rgba(240,255,255,${0.9 * force})`;
    ctx.fillRect(x0, y, x1 - x0, 1);
  }

  function lancer(type) {
    return new Promise((fin) => {
      if (anim) anim.fin();
      if (!geo) mesurer();
      const doux = calme();
      const duree = doux ? DUREES[`${type}Calme`] : DUREES[type];
      actif = true;
      dernier = 0;
      anim = { type, debut: performance.now(), duree, doux, fin };
      demanderImage();
    });
  }

  return {
    mesurer,
    apparaitre: () => lancer('apparition'),
    disparaitre: () => lancer('disparition'),
    /** absent, apparition, disponible, interaction, reflexion, reponse, disparition */
    etat(e) {
      etatVoulu = e;
      cibleNiv.ecoute = e === 'interaction' ? 1 : e === 'reflexion' ? 0.35 : e === 'reponse' ? 0.5 : 0;
      cibleNiv.reflexion = e === 'reflexion' ? 1 : 0;
      cibleNiv.parle = e === 'reponse' ? 1 : 0;
      if (actif) demanderImage();
    },
    survol(oui) { cibleNiv.survol = oui ? 1 : 0; if (actif) demanderImage(); },
    onde() { if (!calme()) { ondes.push(performance.now()); if (actif) demanderImage(); } },
    /** La tête, en coordonnées de la fenêtre : la bulle s'y accroche */
    tete() {
      if (!geo) mesurer();
      if (!geo) return null;
      const r = toile.getBoundingClientRect();
      return {
        cx: r.left + geo.ox + TETE.u * geo.fw, cy: r.top + geo.oy + TETE.v * geo.fh,
        rx: TETE.ru * geo.fw, ry: TETE.rv * geo.fh,
      };
    },
    get etatCourant() { return etatVoulu; },
  };
}
