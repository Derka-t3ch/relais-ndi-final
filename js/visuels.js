/* =========================================================
   RELAIS — planches gravées (visuels de remplacement)
   Tant qu'une image de référence n'est pas fournie (visuel.disponible = false),
   chaque œuvre reçoit une planche dessinée : encre sur papier, une couleur
   d'accent, à la manière des planches d'encyclopédie. Même dessin sur le
   panneau 3D, dans le cartel et en mode texte. Aucune dépendance.
   ========================================================= */

/* Polices du musée, hébergées dans assets/polices (licence OFL) :
   - Bodoni Moda (V4) : l'inscription monumentale (enseigne, titres de salle, grandes dates).
   - Newsreader : la voix du Voyageur, titres et cartels (sérif éditoriale).
   - Archivo : la signalétique, comme les grotesques des musées (capitales espacées).
     Fichier variable en largeur : « Archivo Large » et « Archivo Étroit » sont la même
     fonte, déclarée à une largeur fixe (voir css/polices.css). Aucun octet de plus.
   L'ancienne clé « mono » pointe désormais sur la signalétique : le chasse-fixe
   omniprésent de la V2 faisait « terminal », pas « musée ». */
const REPLI_SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
const REPLI_SANS = '"Helvetica Neue", Arial, sans-serif';
export const POLICES = {
  serif: `Newsreader, ${REPLI_SERIF}`,
  titre: `Newsreader, ${REPLI_SERIF}`,
  monument: `"Bodoni Moda", Newsreader, ${REPLI_SERIF}`,
  sans: `Archivo, ${REPLI_SANS}`,
  signe: `Archivo, ${REPLI_SANS}`,
  signeLarge: `"Archivo Large", Archivo, ${REPLI_SANS}`,
  signeEtroit: `"Archivo Etroit", Archivo, ${REPLI_SANS}`,
  mono: `Archivo, ${REPLI_SANS}`,
};

/* Registre typographique de chaque salle (titre mural, bandeau d'entrée, en-tête du cartel).
   Une même grammaire (sur-titre en capitales, titre, question en italique), mais une voix
   par thème : la serre (italique organique), l'observatoire (capitales larges et fines),
   la carte géologique (étroite et grasse), la bibliothèque (romain classique), la charte
   (capitales lapidaires), l'affiche civique (grotesque grasse), l'agora (grande italique). */
export const TYPO_SALLES = {
  vivant:   { police: 'monument', poids: 420, style: 'italic', capitales: false, espace: -2, taille: 1.0 },
  cosmos:   { police: 'signeLarge', poids: 250, style: '', capitales: true, espace: 26, taille: 0.62 },
  planete:  { police: 'signeEtroit', poids: 760, style: '', capitales: true, espace: 6, taille: 0.86 },
  savoirs:  { police: 'titre', poids: 520, style: '', capitales: false, espace: 0, taille: 1.0, filets: true },
  dignite:  { police: 'monument', poids: 500, style: '', capitales: true, espace: 22, taille: 0.7 },
  ensemble: { police: 'signe', poids: 820, style: '', capitales: false, espace: -3, taille: 0.88 },
  agora:    { police: 'monument', poids: 400, style: 'italic', capitales: false, espace: -2, taille: 1.08 },
};

/* Hasard reproductible : la même œuvre donne toujours la même planche */
export function graine(texte) {
  let h = 1779033703 ^ texte.length;
  for (let i = 0; i < texte.length; i++) { h = Math.imul(h ^ texte.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Grain de papier léger */
export function grain(ctx, w, h, alea, intensite = 0.05) {
  const n = Math.floor((w * h) / 90);
  for (let i = 0; i < n; i++) {
    const v = alea();
    ctx.fillStyle = v < 0.5 ? `rgba(0,0,0,${intensite * alea()})` : `rgba(255,255,255,${intensite * 1.4 * alea()})`;
    ctx.fillRect(alea() * w, alea() * h, 1 + alea() * 1.5, 1 + alea() * 1.5);
  }
}

/** Retour à la ligne pour canvas */
export function lignes(ctx, texte, largeurMax) {
  const mots = String(texte).split(/\s+/);
  const res = [];
  let ligne = '';
  for (const m of mots) {
    const essai = ligne ? `${ligne} ${m}` : m;
    if (ctx.measureText(essai).width > largeurMax && ligne) { res.push(ligne); ligne = m; }
    else ligne = essai;
  }
  if (ligne) res.push(ligne);
  return res;
}

/* Hachures dans un cercle (ombre gravée) */
function hachuresDisque(ctx, x, y, r, encre, pas, angle = -0.8, part = 0.55) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = encre; ctx.lineWidth = Math.max(0.6, r * 0.035); ctx.globalAlpha = 0.55;
  const c = Math.cos(angle), s = Math.sin(angle);
  for (let d = -r; d < r; d += pas) {
    if (d < r * (1 - 2 * part)) continue;
    ctx.beginPath();
    ctx.moveTo(x + c * d - s * r, y + s * d + c * r);
    ctx.lineTo(x + c * d + s * r, y + s * d - c * r);
    ctx.stroke();
  }
  ctx.restore();
}

function disqueGrave(ctx, x, y, r, { encre, fond, accent, plein = false, trait = 1.6 }) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = plein ? accent : fond; ctx.fill();
  hachuresDisque(ctx, x, y, r, plein ? 'rgba(0,0,0,.6)' : encre, Math.max(2.2, r * 0.16));
  ctx.lineWidth = trait; ctx.strokeStyle = encre; ctx.stroke();
}

/* =========================================================
   Motifs : chacun dessine dans un carré centré (cx, cy) de côté s
   ========================================================= */
const MOTIFS = {
  helice(ctx, cx, cy, s, c) {
    const h = s * 0.92, amp = s * 0.2, tours = 2.6, n = 160;
    const y0 = cy - h / 2;
    const coupe = [0.47, 0.55];
    // barreaux
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      if (t > coupe[0] && t < coupe[1]) continue;
      const a = t * tours * Math.PI * 2;
      const x1 = cx + Math.sin(a) * amp, x2 = cx + Math.sin(a + Math.PI) * amp, y = y0 + t * h;
      ctx.strokeStyle = c.encre; ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.cos(a)); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (const phase of [0, Math.PI]) {
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n;
        if (t1 > coupe[0] && t0 < coupe[1]) continue;
        const a0 = t0 * tours * Math.PI * 2 + phase, a1 = t1 * tours * Math.PI * 2 + phase;
        const devant = Math.cos(a0) > 0;
        ctx.strokeStyle = phase ? c.accent : c.encre;
        ctx.lineWidth = devant ? s * 0.028 : s * 0.014;
        ctx.globalAlpha = devant ? 1 : 0.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.sin(a0) * amp, y0 + t0 * h);
        ctx.lineTo(cx + Math.sin(a1) * amp, y0 + t1 * h);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // trait de coupe
    const yc = y0 + h * 0.51;
    ctx.strokeStyle = c.accent; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(cx - s * 0.42, yc); ctx.lineTo(cx + s * 0.42, yc); ctx.stroke();
    ctx.setLineDash([]);
  },

  molecule(ctx, cx, cy, s, c) {
    const alea = c.alea, pts = [];
    for (let i = 0; i < 15; i++) {
      const a = alea() * Math.PI * 2, r = Math.sqrt(alea()) * s * 0.4;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.9, r: s * (0.03 + alea() * 0.035), z: alea() });
    }
    ctx.strokeStyle = c.encre; ctx.lineWidth = s * 0.012;
    for (let i = 0; i < pts.length; i++) {
      const d = pts.map((p, j) => [j, (p.x - pts[i].x) ** 2 + (p.y - pts[i].y) ** 2]).sort((a, b) => a[1] - b[1]);
      for (const [j] of d.slice(1, 3)) { ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke(); }
    }
    pts.sort((a, b) => a.z - b.z).forEach((p, i) => disqueGrave(ctx, p.x, p.y, p.r, { ...c, plein: i % 4 === 0 }));
  },

  ruban(ctx, cx, cy, s, c) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s / 300, s / 300);
    ctx.lineJoin = 'round';
    const dessin = () => {
      ctx.beginPath();
      ctx.moveTo(-70, 140); ctx.bezierCurveTo(-20, 40, 40, -20, 40, -80);
      ctx.bezierCurveTo(40, -140, -40, -140, -40, -80);
      ctx.bezierCurveTo(-40, -20, 20, 40, 70, 140);
    };
    ctx.lineWidth = 46; ctx.strokeStyle = c.encre; dessin(); ctx.stroke();
    ctx.lineWidth = 40; ctx.strokeStyle = c.accent; dessin(); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.moveTo(-58, 126); ctx.bezierCurveTo(-10, 40, 50, -30, 52, -82); ctx.stroke();
    ctx.restore();
  },

  cellules(ctx, cx, cy, s, c) {
    const alea = c.alea;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + alea(), r = i === 0 ? 0 : s * (0.22 + alea() * 0.16);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, rr = s * (i === 0 ? 0.16 : 0.06 + alea() * 0.05);
      disqueGrave(ctx, x, y, rr, { ...c, plein: i === 0 });
      ctx.beginPath(); ctx.arc(x + rr * 0.2, y - rr * 0.15, rr * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? c.fond : c.encre; ctx.globalAlpha = 0.8; ctx.fill(); ctx.globalAlpha = 1;
    }
    // anticorps en Y
    ctx.strokeStyle = c.accent; ctx.lineWidth = s * 0.014; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const a = alea() * Math.PI * 2, r = s * (0.25 + alea() * 0.18);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, l = s * 0.045;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, l); ctx.lineTo(0, 0); ctx.lineTo(-l * 0.7, -l * 0.8); ctx.moveTo(0, 0); ctx.lineTo(l * 0.7, -l * 0.8); ctx.stroke();
      ctx.restore();
    }
  },

  ondes(ctx, cx, cy, s, c) {
    for (let i = 1; i <= 9; i++) {
      ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.08, i * s * 0.045, i * s * 0.03, 0, 0, Math.PI * 2);
      ctx.strokeStyle = c.encre; ctx.globalAlpha = 1 - i / 11; ctx.lineWidth = 1.3; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    disqueGrave(ctx, cx - s * 0.05, cy - s * 0.08, s * 0.035, { ...c, plein: true });
    disqueGrave(ctx, cx + s * 0.06, cy - s * 0.08, s * 0.028, { ...c, plein: true });
    // signal « chirp »
    const y0 = cy + s * 0.32;
    ctx.strokeStyle = c.accent; ctx.lineWidth = 2.2; ctx.beginPath();
    for (let i = 0; i <= 300; i++) {
      const t = i / 300, f = 3 + t * t * 28, a = s * 0.03 + s * 0.08 * Math.pow(t, 3) * (t < 0.93 ? 1 : (1 - t) / 0.07);
      const x = cx - s * 0.44 + t * s * 0.88, y = y0 + Math.sin(t * f * Math.PI) * a;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = c.encre; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(cx - s * 0.44, y0 + s * 0.13); ctx.lineTo(cx + s * 0.44, y0 + s * 0.13); ctx.stroke();
  },

  hexagones(ctx, cx, cy, s, c) {
    const r = s * 0.085, w = Math.sqrt(3) * r;
    const pos = [];
    for (let q = -2; q <= 2; q++) for (let k = -2; k <= 2; k++) {
      const t = -q - k;
      const d = Math.max(Math.abs(q), Math.abs(k), Math.abs(t));
      if (d === 0 || d > 2) continue;
      pos.push([cx + w * (q + k / 2), cy + r * 1.5 * k]);
    }
    for (const [x, y] of pos) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; const px = x + Math.cos(a) * r * 0.96, py = y + Math.sin(a) * r * 0.96; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fillStyle = c.accent; ctx.fill();
      ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1;
      for (let d = -r; d < r; d += 4) { ctx.beginPath(); ctx.moveTo(x - r, y + d); ctx.lineTo(x + r, y + d - r * 0.6); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = c.encre; ctx.lineWidth = 1.6; ctx.stroke();
    }
    // miroir secondaire et bras
    ctx.strokeStyle = c.encre; ctx.lineWidth = 1.2;
    for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) {
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * s * 0.3, cy + Math.sin(a) * s * 0.3); ctx.lineTo(cx, cy); ctx.stroke();
    }
    disqueGrave(ctx, cx, cy, s * 0.03, c);
  },

  orbite(ctx, cx, cy, s, c) {
    disqueGrave(ctx, cx - s * 0.2, cy + s * 0.05, s * 0.12, c);
    disqueGrave(ctx, cx + s * 0.3, cy - s * 0.05, s * 0.045, { ...c, plein: true });
    ctx.strokeStyle = c.accent; ctx.lineWidth = 2.2; ctx.setLineDash([7, 5]);
    ctx.beginPath();
    for (let i = 0; i <= 200; i++) {
      const t = (i / 200) * Math.PI * 2;
      const x = cx + s * 0.05 + Math.sin(t) * s * 0.38, y = cy + Math.sin(2 * t) * s * 0.12;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = c.encre; ctx.lineWidth = 0.9; ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.ellipse(cx - s * 0.2, cy + s * 0.05, s * 0.2, s * 0.07, -0.15, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  },

  triangle(ctx, cx, cy, s, c) {
    const r = s * 0.32, pts = [0, 1, 2].map((i) => [cx + Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / 3) * r, cy + s * 0.04 + Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / 3) * r]);
    ctx.strokeStyle = c.accent; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) for (const d of [-2.5, 2.5]) {
      const [a, b] = [pts[i], pts[(i + 1) % 3]];
      ctx.beginPath(); ctx.moveTo(a[0], a[1] + d); ctx.lineTo(b[0], b[1] + d); ctx.stroke();
    }
    pts.forEach(([x, y]) => disqueGrave(ctx, x, y, s * 0.045, { ...c, plein: true }));
    ctx.font = `600 ${Math.round(s * 0.04)}px ${POLICES.mono}`; ctx.fillStyle = c.encre; ctx.textAlign = 'center';
    ctx.fillText('2 500 000 km', cx, cy + s * 0.04 + r * 0.5 + s * 0.08);
  },

  globe(ctx, cx, cy, s, c) {
    const r = s * 0.36;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = c.fond; ctx.fill();
    hachuresDisque(ctx, cx, cy, r, c.encre, 5, -0.7, 0.4);
    ctx.strokeStyle = c.encre; ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) { const e = Math.cos((i / 6) * Math.PI); ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(e) * r, r, 0, 0, Math.PI * 2); ctx.globalAlpha = 0.6; ctx.stroke(); }
    for (let i = -2; i <= 2; i++) { const y = cy + (i / 3) * r, w = Math.sqrt(r * r - (y - cy) ** 2); ctx.beginPath(); ctx.ellipse(cx, y, w, w * 0.12, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // anneau d'accent (bande protégée / atmosphère)
    ctx.lineWidth = s * 0.025; ctx.strokeStyle = c.accent;
    ctx.beginPath(); ctx.arc(cx, cy, r + s * 0.04, Math.PI * 0.15, Math.PI * 1.85); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = c.encre; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  },

  courbe(ctx, cx, cy, s, c) {
    const d = c.donnees || { de: ['', ''], a: ['', ''], sens: 'baisse' };
    const x0 = cx - s * 0.4, x1 = cx + s * 0.4, y0 = cy - s * 0.3, y1 = cy + s * 0.28;
    ctx.strokeStyle = c.encre; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x0, y0 - 10); ctx.lineTo(x0, y1); ctx.lineTo(x1 + 10, y1); ctx.stroke();
    ctx.globalAlpha = 0.25; ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) { const y = y1 - (i / 4) * (y1 - y0); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
    const baisse = d.sens !== 'hausse';
    const f = (t) => (baisse ? 1 - (1 - Math.exp(-2.6 * t)) / (1 - Math.exp(-2.6)) * 0.85 : 0.15 + 0.85 * t * t);
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) { const t = i / 60, x = x0 + t * (x1 - x0), y = y1 - f(t) * (y1 - y0); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.lineTo(x1, y1); ctx.lineTo(x0, y1); ctx.closePath();
    ctx.fillStyle = c.accent; ctx.globalAlpha = 0.18; ctx.fill(); ctx.globalAlpha = 1;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) { const t = i / 60, x = x0 + t * (x1 - x0), y = y1 - f(t) * (y1 - y0); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.strokeStyle = c.accent; ctx.lineWidth = s * 0.016; ctx.stroke();
    const p0 = [x0, y1 - f(0) * (y1 - y0)], p1 = [x1, y1 - f(1) * (y1 - y0)];
    [p0, p1].forEach(([x, y]) => disqueGrave(ctx, x, y, s * 0.022, { ...c, plein: true }));
    ctx.fillStyle = c.encre; ctx.font = `700 ${Math.round(s * 0.05)}px ${POLICES.mono}`;
    ctx.textAlign = 'left'; ctx.fillText(d.de[1], p0[0] + s * 0.04, p0[1] - s * 0.02);
    ctx.textAlign = 'right'; ctx.fillText(d.a[1], p1[0] - s * 0.02, p1[1] - s * 0.05);
    ctx.font = `600 ${Math.round(s * 0.04)}px ${POLICES.mono}`;
    ctx.textAlign = 'left'; ctx.fillText(d.de[0], x0, y1 + s * 0.07);
    ctx.textAlign = 'right'; ctx.fillText(d.a[0], x1, y1 + s * 0.07);
  },

  tore(ctx, cx, cy, s, c) {
    const R = s * 0.3, r = s * 0.12;
    ctx.lineWidth = 1.6; ctx.strokeStyle = c.encre;
    ctx.beginPath(); ctx.ellipse(cx, cy, R + r, (R + r) * 0.42, 0, 0, Math.PI * 2); ctx.fillStyle = c.fond; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.25, R - r, (R - r) * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
    // bobines
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.4;
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.35, r * 0.95, 0, 0, Math.PI * 2);
      ctx.strokeStyle = Math.sin(a) > 0 ? c.encre : 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.3; ctx.stroke();
    }
    // plasma
    ctx.strokeStyle = c.accent; ctx.lineWidth = s * 0.02; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.1, R, R * 0.39, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  },

  braille(ctx, cx, cy, s, c) {
    // R E L A I S en braille français (points 1-2-3 à gauche, 4-5-6 à droite)
    const mots = [[1, 2, 3, 5], [1, 5], [1, 2, 3], [1], [2, 4], [2, 3, 4]];
    const lettres = 'RELAIS';
    const pas = s * 0.15, rp = s * 0.024, x0 = cx - pas * 2.5;
    mots.forEach((pts, i) => {
      const x = x0 + i * pas;
      for (let p = 1; p <= 6; p++) {
        const col = p <= 3 ? 0 : 1, lig = (p - 1) % 3;
        const px = x - pas * 0.18 + col * pas * 0.36, py = cy - pas * 0.4 + lig * pas * 0.4;
        if (pts.includes(p)) disqueGrave(ctx, px, py, rp, { ...c, plein: true });
        else { ctx.beginPath(); ctx.arc(px, py, rp * 0.45, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fill(); }
      }
      ctx.fillStyle = c.encre; ctx.font = `600 ${Math.round(s * 0.045)}px ${POLICES.mono}`; ctx.textAlign = 'center';
      ctx.fillText(lettres[i], x, cy + pas * 0.95);
    });
  },

  citation(ctx, cx, cy, s, c) {
    const texte = c.donnees?.texte || c.titre;
    ctx.fillStyle = c.accent; ctx.font = `700 ${Math.round(s * 0.3)}px ${POLICES.serif}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('«', cx - s * 0.46, cy - s * 0.12);
    let taille = s * 0.085, ls;
    do {
      ctx.font = `italic 500 ${Math.round(taille)}px ${POLICES.serif}`;
      ls = lignes(ctx, texte, s * 0.82);
      taille *= 0.92;
    } while (ls.length * taille * 1.3 > s * 0.62 && taille > 10);
    ctx.fillStyle = c.encre; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lh = taille * 1.42, y0 = cy + s * 0.03 - ((ls.length - 1) * lh) / 2;
    ls.forEach((l, i) => ctx.fillText(l, cx, y0 + i * lh));
    ctx.textBaseline = 'alphabetic';
  },

  arche(ctx, cx, cy, s, c) {
    const w = s * 0.5, h = s * 0.62, base = cy + s * 0.36;
    ctx.strokeStyle = c.encre; ctx.lineWidth = 1.8; ctx.fillStyle = c.fond;
    // tours
    for (const dx of [-1, 1]) {
      ctx.beginPath(); ctx.rect(cx + dx * w * 0.62 - w * 0.17, base - h, w * 0.34, h); ctx.fill(); ctx.stroke();
      for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.rect(cx + dx * w * 0.62 - w * 0.06, base - h * (0.92 - k * 0.3), w * 0.12, h * 0.2); ctx.stroke(); }
    }
    // nef + rose
    ctx.beginPath(); ctx.rect(cx - w * 0.45, base - h * 0.72, w * 0.9, h * 0.72); ctx.fill(); ctx.stroke();
    const rr = w * 0.24, ry = base - h * 0.48;
    ctx.beginPath(); ctx.arc(cx, ry, rr, 0, Math.PI * 2); ctx.fillStyle = c.accent; ctx.fill(); ctx.stroke();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx, ry); ctx.lineTo(cx + Math.cos(a) * rr, ry + Math.sin(a) * rr); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(cx, ry, rr * 0.3, 0, Math.PI * 2); ctx.fillStyle = c.fond; ctx.fill(); ctx.stroke();
    // portails en ogive
    for (const dx of [-0.28, 0, 0.28]) {
      const px = cx + dx * w, pw = w * 0.1;
      ctx.beginPath(); ctx.moveTo(px - pw, base); ctx.lineTo(px - pw, base - h * 0.12);
      ctx.quadraticCurveTo(px - pw, base - h * 0.22, px, base - h * 0.25);
      ctx.quadraticCurveTo(px + pw, base - h * 0.22, px + pw, base - h * 0.12); ctx.lineTo(px + pw, base); ctx.stroke();
    }
    // flèche, derrière
    ctx.beginPath(); ctx.moveTo(cx, base - h * 1.3); ctx.lineTo(cx - w * 0.05, base - h * 0.72); ctx.lineTo(cx + w * 0.05, base - h * 0.72); ctx.closePath();
    ctx.fillStyle = c.encre; ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - s * 0.46, base); ctx.lineTo(cx + s * 0.46, base); ctx.stroke();
  },

  reseau(ctx, cx, cy, s, c) {
    const alea = c.alea, pts = [{ x: cx, y: cy, centre: true }];
    for (let i = 0; i < 22; i++) {
      const a = alea() * Math.PI * 2, r = s * (0.14 + Math.sqrt(alea()) * 0.3);
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    ctx.strokeStyle = c.encre; ctx.lineWidth = 1;
    pts.forEach((p, i) => {
      const proches = pts.map((q, j) => [j, (q.x - p.x) ** 2 + (q.y - p.y) ** 2]).sort((a, b) => a[1] - b[1]).slice(1, 4);
      for (const [j] of proches) { ctx.globalAlpha = 0.65; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke(); }
      if (i > 0 && i % 4 === 0) { ctx.strokeStyle = c.accent; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(cx, cy); ctx.stroke(); ctx.strokeStyle = c.encre; ctx.lineWidth = 1; }
    });
    ctx.globalAlpha = 1;
    pts.forEach((p) => disqueGrave(ctx, p.x, p.y, p.centre ? s * 0.05 : s * 0.018, { ...c, plein: !!p.centre }));
  },

  bulles(ctx, cx, cy, s, c) {
    const B = [[-0.16, -0.12, 0.2], [0.18, -0.2, 0.14], [0.14, 0.14, 0.17], [-0.2, 0.22, 0.11]];
    B.forEach(([dx, dy, r], i) => {
      const x = cx + dx * s, y = cy + dy * s, R = r * s;
      ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.72, 0, 0, Math.PI * 2);
      ctx.moveTo(x - R * 0.3, y + R * 0.6); ctx.lineTo(x - R * 0.55, y + R * 1.05); ctx.lineTo(x - R * 0.02, y + R * 0.68);
      ctx.fillStyle = i === 0 ? c.accent : c.fond; ctx.fill();
      ctx.strokeStyle = c.encre; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = i === 0 ? c.fond : c.encre; ctx.lineWidth = 2; ctx.globalAlpha = 0.7;
      for (let k = -1; k <= 1; k++) { const l = R * (0.7 - Math.abs(k) * 0.2) * (0.6 + c.alea() * 0.4); ctx.beginPath(); ctx.moveTo(x - l / 2, y + k * R * 0.22); ctx.lineTo(x + l / 2, y + k * R * 0.22); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
  },

  roue(ctx, cx, cy, s, c) {
    const R = s * 0.34;
    ctx.strokeStyle = c.encre;
    ctx.lineWidth = s * 0.04; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = s * 0.012; ctx.strokeStyle = c.accent; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = c.encre; ctx.lineWidth = 1.1;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 0.12, cy + Math.sin(a) * R * 0.12); ctx.lineTo(cx + Math.cos(a + 0.35) * R, cy + Math.sin(a + 0.35) * R); ctx.stroke(); }
    disqueGrave(ctx, cx, cy, R * 0.14, { ...c, plein: true });
  },

  goutte(ctx, cx, cy, s, c) {
    for (let i = 1; i <= 5; i++) {
      ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.33, i * s * 0.08, i * s * 0.018, 0, 0, Math.PI * 2);
      ctx.strokeStyle = c.encre; ctx.globalAlpha = 1 - i / 6; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const h = s * 0.5, w = s * 0.18, top = cy - s * 0.34;
    ctx.beginPath(); ctx.moveTo(cx, top);
    ctx.bezierCurveTo(cx + w * 0.3, top + h * 0.3, cx + w * 1.3, top + h * 0.55, cx + w, top + h * 0.8);
    ctx.bezierCurveTo(cx + w * 0.7, top + h * 1.05, cx - w * 0.7, top + h * 1.05, cx - w, top + h * 0.8);
    ctx.bezierCurveTo(cx - w * 1.3, top + h * 0.55, cx - w * 0.3, top + h * 0.3, cx, top);
    ctx.fillStyle = c.accent; ctx.fill(); ctx.strokeStyle = c.encre; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx - w * 0.2, top + h * 0.72, w * 0.55, Math.PI * 0.95, Math.PI * 1.35); ctx.stroke();
  },

  empreinte(ctx, cx, cy, s, c) {
    const alea = c.alea;
    ctx.strokeStyle = c.encre; ctx.lineCap = 'round';
    for (let i = 1; i <= 16; i++) {
      const rx = i * s * 0.021, ry = i * s * 0.028;
      let a = 0;
      while (a < Math.PI * 2) {
        const l = 0.6 + alea() * 1.8;
        ctx.beginPath(); ctx.ellipse(cx + Math.sin(i * 0.4) * s * 0.01, cy, rx, ry, 0.1, a, Math.min(a + l, Math.PI * 2));
        ctx.lineWidth = s * 0.008; ctx.strokeStyle = i === 9 ? c.accent : c.encre; ctx.stroke();
        a += l + 0.12 + alea() * 0.2;
      }
    }
  },

  capsule(ctx, cx, cy, s, c) {
    const top = cy - s * 0.45, bas = cy + s * 0.45;
    ctx.strokeStyle = c.encre; ctx.lineWidth = 1;
    // strates
    for (let i = 0; i < 12; i++) { const y = top + (i / 12) * (bas - top); ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.moveTo(cx - s * 0.42, y + Math.sin(i) * 4); ctx.lineTo(cx - s * 0.12, y); ctx.moveTo(cx + s * 0.12, y); ctx.lineTo(cx + s * 0.42, y - Math.cos(i) * 4); ctx.stroke(); }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(cx - s * 0.1, top); ctx.lineTo(cx - s * 0.1, bas); ctx.moveTo(cx + s * 0.1, top); ctx.lineTo(cx + s * 0.1, bas); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx, cy - s * 0.05); ctx.stroke();
    const ch = s * 0.3, cw = s * 0.11, y = cy - s * 0.05;
    ctx.beginPath(); ctx.roundRect(cx - cw / 2, y, cw, ch, cw / 2); ctx.fillStyle = c.accent; ctx.fill(); ctx.strokeStyle = c.encre; ctx.stroke();
    ctx.fillStyle = c.encre; ctx.font = `600 ${Math.round(s * 0.038)}px ${POLICES.mono}`; ctx.textAlign = 'left';
    ctx.fillText('0 m', cx + s * 0.14, top + s * 0.03);
    ctx.fillText('≈ 700 m', cx + s * 0.14, bas - s * 0.01);
  },

  riviere(ctx, cx, cy, s, c) {
    ctx.strokeStyle = c.encre; ctx.lineWidth = 0.9; ctx.globalAlpha = 0.35;
    for (let k = -4; k <= 4; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) { const t = i / 80, x = cx - s * 0.46 + t * s * 0.92, y = cy + k * s * 0.09 + Math.sin(t * 7 + k) * s * 0.03; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const chemin = () => { ctx.beginPath(); for (let i = 0; i <= 120; i++) { const t = i / 120, y = cy - s * 0.46 + t * s * 0.92, x = cx + Math.sin(t * Math.PI * 3.2) * s * 0.2 * (0.6 + t * 0.5); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = c.encre; ctx.lineWidth = s * 0.07; chemin(); ctx.stroke();
    ctx.strokeStyle = c.accent; ctx.lineWidth = s * 0.055; chemin(); ctx.stroke();
  },
};

export const MOTIFS_CONNUS = Object.keys(MOTIFS);

/**
 * Dessine la planche d'une œuvre dans un rectangle.
 * o : l'œuvre (titre, annee, visuel.motif, visuel.donnees) ; opts : { accent, numero, fond, encre, legende:true }
 */
export function dessinerPlanche(ctx, x, y, w, h, o, opts = {}) {
  const fond = opts.fond || '#efe9dd', encre = opts.encre || '#1c1a17', accent = opts.accent || '#b83a1b';
  const alea = graine(o.id || o.titre || 'relais');
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fond; ctx.fillRect(0, 0, w, h);
  grain(ctx, w, h, alea, 0.045);
  // cadre double
  const m = Math.round(Math.min(w, h) * 0.035);
  ctx.strokeStyle = encre; ctx.lineWidth = 1.5; ctx.strokeRect(m, m, w - 2 * m, h - 2 * m);
  ctx.lineWidth = 0.6; ctx.strokeRect(m + 5, m + 5, w - 2 * m - 10, h - 2 * m - 10);
  const legende = opts.legende !== false;
  const basLegende = legende ? Math.min(w, h) * 0.1 : 0;
  const s = Math.min(w - 4 * m, h - 4 * m - basLegende);
  const motif = MOTIFS[o.visuel?.motif] || MOTIFS.reseau;
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  motif(ctx, w / 2, (h - basLegende) / 2 + m * 0.4, s, { encre, fond, accent, alea, donnees: o.visuel?.donnees, titre: o.titre });
  if (legende) {
    const t = Math.max(10, Math.round(Math.min(w, h) * 0.034));
    ctx.font = `600 ${t}px ${POLICES.mono}`; ctx.fillStyle = encre; ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left'; ctx.fillText(`PL. ${opts.numero || ''}`.trim(), m * 2, h - m * 2);
    ctx.textAlign = 'right'; ctx.fillText(String(o.annee || ''), w - m * 2, h - m * 2);
  }
  ctx.restore();
}

/** Crée un <canvas> prêt à afficher dans le cartel ou le mode texte */
export function canvasPlanche(o, opts = {}) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const w = opts.largeur || 640, h = opts.hauteur || 480;
  const c = document.createElement('canvas');
  c.width = w * ratio; c.height = h * ratio;
  const ctx = c.getContext('2d');
  ctx.scale(ratio, ratio);
  dessinerPlanche(ctx, 0, 0, w, h, o, opts);
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', `Planche illustrée : ${o.visuel?.legende || o.titre}`);
  return c;
}
