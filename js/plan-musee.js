/* =========================================================
   RELAIS — plan du musée
   Source unique de la géométrie : la scène 3D, la navigation (collisions,
   pilote automatique) et la minicarte lisent toutes ce fichier.
   Repère : x vers l'est, z vers le sud (comme Three.js), en mètres.
   Aucune dépendance à Three.js : utilisable en mode texte.
   ========================================================= */

export const HAUTEUR_OEIL = 1.62;
export const RAYON_VISITEUR = 0.36;
export const EPAISSEUR_MUR = 0.3;

/* ---------- Zones ----------
   V3 : le bâtiment est resserré (≈ 38 × 80 m au lieu de 46 × 97 m).
   Même trame : parvis → hall → deux ailes de trois salles le long de la Nef du Temps
   → rotonde de l'Agora. Les salles gardent leurs proportions et leurs hauteurs ;
   seules les longueurs inutiles (couloirs, marges) disparaissent. */
const AILE = 19;          // bord extérieur des ailes (x)
const NEF_Z0 = -22, NEF_Z1 = 16, HALL_Z1 = 26;
export const ZONES = {
  parvis:   { type: 'rect', x0: -14, x1: 14, z0: HALL_Z1, z1: 38, h: 0, exterieur: true },
  hall:     { type: 'rect', x0: -11, x1: 11, z0: NEF_Z1, z1: HALL_Z1, h: 9 },
  nef:      { type: 'rect', x0: -5, x1: 5, z0: NEF_Z0, z1: NEF_Z1, h: 11 },
  vivant:   { type: 'rect', x0: -AILE, x1: -5, z0: 4, z1: NEF_Z1, h: 7, salle: true },
  cosmos:   { type: 'rect', x0: -AILE, x1: -5, z0: -9, z1: 4, h: 9, salle: true },
  planete:  { type: 'rect', x0: -AILE, x1: -5, z0: NEF_Z0, z1: -9, h: 7.5, salle: true },
  savoirs:  { type: 'rect', x0: 5, x1: AILE, z0: NEF_Z0, z1: -9, h: 8, salle: true },
  dignite:  { type: 'rect', x0: 5, x1: AILE, z0: -9, z1: 4, h: 5.6, salle: true },
  ensemble: { type: 'rect', x0: 5, x1: AILE, z0: 4, z1: NEF_Z1, h: 6.5, salle: true },
  agora:    { type: 'cercle', cx: 0, cz: 0, r: 9.5, h: 12, salle: true },
};
// Petit vestibule entre la nef et la rotonde ; la rotonde se pose juste derrière.
export const VESTIBULE = { x0: -2.2, x1: 2.2, z0: NEF_Z0 - 0.9, z1: NEF_Z0, h: 6 };
ZONES.agora.cz = VESTIBULE.z0 + 0.05 - Math.sqrt(ZONES.agora.r ** 2 - VESTIBULE.x1 ** 2);

/* Repère local des salles en enfilade : u = sens de la visite, v = vers la nef. */
const REPERES = {
  vivant:   { d: [0, -1], l: [1, 0] },
  cosmos:   { d: [0, -1], l: [1, 0] },
  planete:  { d: [0, -1], l: [1, 0] },
  savoirs:  { d: [0, 1], l: [-1, 0] },
  dignite:  { d: [0, 1], l: [-1, 0] },
  ensemble: { d: [0, 1], l: [-1, 0] },
};

/* ---------- Portes (mur 'x' : le mur court le long de x, z constant) ---------- */
const X_AILE = -(AILE + 5) / 2;              // axe des salles en enfilade (-12 / +12)
const Z_SEUIL = -2.5;                         // seuil 2026 | 2027 : portes latérales de la nef
const Z_CARREFOUR = -20;                      // au-delà de 2046 : passage d'une aile à l'autre
export const PORTES = [
  { id: 'entree', zones: ['parvis', 'hall'], x: 0, z: HALL_Z1, mur: 'x', larg: 4.4, h: 4.8 },
  { id: 'hall-nef', zones: ['hall', 'nef'], x: 0, z: NEF_Z1, mur: 'x', larg: 10, h: 8 },
  { id: 'hall-vivant', zones: ['hall', 'vivant'], x: -8.2, z: NEF_Z1, mur: 'x', larg: 3, h: 4 },
  { id: 'vivant-cosmos', zones: ['vivant', 'cosmos'], x: X_AILE, z: 4, mur: 'x', larg: 3, h: 4 },
  { id: 'nef-cosmos', zones: ['nef', 'cosmos'], x: -5, z: Z_SEUIL, mur: 'z', larg: 3, h: 4 },
  { id: 'cosmos-planete', zones: ['cosmos', 'planete'], x: X_AILE, z: -9, mur: 'x', larg: 3, h: 4 },
  { id: 'planete-nef', zones: ['planete', 'nef'], x: -5, z: Z_CARREFOUR, mur: 'z', larg: 3, h: 4 },
  { id: 'nef-savoirs', zones: ['nef', 'savoirs'], x: 5, z: Z_CARREFOUR, mur: 'z', larg: 3, h: 4 },
  { id: 'savoirs-dignite', zones: ['savoirs', 'dignite'], x: -X_AILE, z: -9, mur: 'x', larg: 3, h: 4 },
  { id: 'nef-dignite', zones: ['nef', 'dignite'], x: 5, z: Z_SEUIL, mur: 'z', larg: 3, h: 4 },
  { id: 'dignite-ensemble', zones: ['dignite', 'ensemble'], x: -X_AILE, z: 4, mur: 'x', larg: 3, h: 4 },
  { id: 'ensemble-hall', zones: ['ensemble', 'hall'], x: 8.2, z: NEF_Z1, mur: 'x', larg: 3, h: 4 },
  { id: 'nef-agora', zones: ['nef', 'agora'], x: 0, z: NEF_Z0, mur: 'x', larg: 4.4, h: 6 },
];
export const PORTE_ENTREE = PORTES[0];

/* Ordre du parcours conseillé */
export const PARCOURS = ['hall', 'vivant', 'cosmos', 'planete', 'savoirs', 'dignite', 'ensemble', 'nef', 'agora'];

/* Frise du temps dans la nef : 2006 côté hall, 2046 côté Agora, seuil 2026|2027 au droit des portes latérales */
const Z2006 = NEF_Z1 - 1.4;
export const FRISE = { z2006: Z2006, pas: (Z2006 - Z_SEUIL) / 20.5 };
export const zAnnee = (a) => FRISE.z2006 - (a - 2006) * FRISE.pas;

/* ---------- Outils ---------- */
export function zoneEn(x, z) {
  const a = ZONES.agora;
  if ((x - a.cx) ** 2 + (z - a.cz) ** 2 <= a.r * a.r) return 'agora';
  if (x >= VESTIBULE.x0 && x <= VESTIBULE.x1 && z >= VESTIBULE.z0 && z <= VESTIBULE.z1) return 'agora';
  for (const [id, zo] of Object.entries(ZONES)) {
    if (zo.type === 'rect' && x >= zo.x0 && x <= zo.x1 && z >= zo.z0 && z <= zo.z1) return id;
  }
  return null;
}

export function centreZone(id) {
  const z = ZONES[id];
  if (!z) return [0, 0];
  return z.type === 'cercle' ? [z.cx, z.cz] : [(z.x0 + z.x1) / 2, (z.z0 + z.z1) / 2];
}

/** Repère local d'une salle en enfilade : centre, axes, demi-longueurs. */
export function repere(id) {
  const zo = ZONES[id], r = REPERES[id];
  if (!r) return null;
  const [cx, cz] = centreZone(id);
  const ex = (zo.x1 - zo.x0) / 2, ez = (zo.z1 - zo.z0) / 2;
  const hl = r.d[0] ? ex : ez, hw = r.l[0] ? ex : ez;
  return { cx, cz, d: r.d, l: r.l, hl, hw, versMonde: (u, v) => [cx + u * r.d[0] + v * r.l[0], cz + u * r.d[1] + v * r.l[1]] };
}

const angleVers = (fx, fz) => Math.atan2(fx, fz);

/* ---------- Murs : segments (axe du mur) avec ouvertures ---------- */
function retirerIntervalles(a, b, trous) {
  let morceaux = [[a, b]];
  for (const [t0, t1] of trous) {
    morceaux = morceaux.flatMap(([m0, m1]) => {
      if (t1 <= m0 || t0 >= m1) return [[m0, m1]];
      const r = [];
      if (t0 > m0) r.push([m0, t0]);
      if (t1 < m1) r.push([t1, m1]);
      return r;
    });
  }
  return morceaux.filter(([m0, m1]) => m1 - m0 > 0.01);
}

/**
 * Renvoie tous les murs : { ax, az, bx, bz, zone, nx, nz (normale vers l'intérieur de la zone), invisible }
 */
export function murs() {
  const res = [];
  for (const [id, zo] of Object.entries(ZONES)) {
    if (zo.type !== 'rect') continue;
    const cotes = [
      { fixe: 'z', val: zo.z0, de: zo.x0, a: zo.x1, nx: 0, nz: 1 },   // nord
      { fixe: 'z', val: zo.z1, de: zo.x0, a: zo.x1, nx: 0, nz: -1 },  // sud
      { fixe: 'x', val: zo.x0, de: zo.z0, a: zo.z1, nx: 1, nz: 0 },   // ouest
      { fixe: 'x', val: zo.x1, de: zo.z0, a: zo.z1, nx: -1, nz: 0 },  // est
    ];
    for (const c of cotes) {
      const trous = PORTES.filter((p) => (c.fixe === 'z' ? p.mur === 'x' && Math.abs(p.z - c.val) < 1e-6 && p.x > c.de - 1e-6 && p.x < c.a + 1e-6
        : p.mur === 'z' && Math.abs(p.x - c.val) < 1e-6 && p.z > c.de - 1e-6 && p.z < c.a + 1e-6))
        .map((p) => (c.fixe === 'z' ? [p.x - p.larg / 2, p.x + p.larg / 2] : [p.z - p.larg / 2, p.z + p.larg / 2]));
      if (id === 'nef' && c.fixe === 'z' && c.val === zo.z0) trous.push([VESTIBULE.x0, VESTIBULE.x1]);
      for (const [m0, m1] of retirerIntervalles(c.de, c.a, trous)) {
        res.push(c.fixe === 'z'
          ? { ax: m0, az: c.val, bx: m1, bz: c.val, zone: id, nx: c.nx, nz: c.nz, invisible: !!zo.exterieur }
          : { ax: c.val, az: m0, bx: c.val, bz: m1, zone: id, nx: c.nx, nz: c.nz, invisible: !!zo.exterieur });
      }
    }
  }
  // Rotonde de l'Agora (ouverte au sud sur le vestibule)
  const a = ZONES.agora, N = 64;
  for (let i = 0; i < N; i++) {
    const t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2;
    const x0 = a.cx + Math.sin(t0) * a.r, z0 = a.cz + Math.cos(t0) * a.r;
    const x1 = a.cx + Math.sin(t1) * a.r, z1 = a.cz + Math.cos(t1) * a.r;
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (Math.abs(mx) < VESTIBULE.x1 + 0.05 && mz > a.cz) continue;
    const tm = (t0 + t1) / 2;
    res.push({ ax: x0, az: z0, bx: x1, bz: z1, zone: 'agora', nx: -Math.sin(tm), nz: -Math.cos(tm), courbe: true });
  }
  // Joues du vestibule : elles s'enfoncent jusqu'à la peau intérieure de la rotonde
  // (en V2, une fente de 15 cm laissait voir le vide entre la joue et le mur courbe)
  const zc = a.cz + Math.sqrt((a.r - EPAISSEUR_MUR / 2) ** 2 - VESTIBULE.x1 * VESTIBULE.x1) - 0.04;
  res.push({ ax: VESTIBULE.x0, az: VESTIBULE.z1, bx: VESTIBULE.x0, bz: zc, zone: 'agora', nx: 1, nz: 0, vestibule: true });
  res.push({ ax: VESTIBULE.x1, az: VESTIBULE.z1, bx: VESTIBULE.x1, bz: zc, zone: 'agora', nx: -1, nz: 0, vestibule: true });
  return res;
}

/* ---------- Disposition des œuvres (V5 : scénographie le long des murs) ----------
   En V4, les cimaises se dressaient à 1,75 m des murs, au milieu de la salle : l'espace derrière
   elles était perdu, l'allée rétrécie, et trois d'entre elles barraient l'entrée d'une salle
   (le dos d'une cimaise à 1,8 m de la porte en arrivant de la nef). Désormais :
   - chaque cimaise est accrochée au mur (à 7 cm), son socle posé 1,45 m devant ;
   - l'allée centrale reste libre sur toute la longueur ;
   - devant chaque porte, une zone de 2,5 m de profondeur (largeur de la baie + 50 cm de chaque
     côté) reste vide : ni socle, ni cimaise, ni pupitre. Le placement le vérifie et cherche une
     autre place (autre côté, autre emplacement de la même moitié) si nécessaire. */
const U_EMPLACEMENTS = [-0.78, -0.48, -0.18, 0.18, 0.48, 0.78];
const COTES = {
  vivant: [-1, 1, -1, 1, -1, 1],
  cosmos: [-1, 1, -1, -1, 1, -1],
  planete: [-1, 1, -1, 1, -1, 1],
  savoirs: [1, -1, 1, -1, 1, -1],
  dignite: [-1, 1, -1, -1, 1, -1],
  ensemble: [1, -1, 1, -1, -1, 1],
};
const AGORA_ANGLES = [-55, -105, -150, 75, 130];   // degrés depuis le sud ; ouest = horizon I, est = horizon II

export const RECUL_CIMAISE = 0.07, ECART_SOCLE = 1.45, DIST_VUE = 2.85;
export const DEGAGEMENT_PORTE = 2.5;
/** Recul de la cimaise depuis l'axe du mur (épaisseur de mur comprise) */
export const vPanneau = (R) => R.hw - EPAISSEUR_MUR / 2 - RECUL_CIMAISE;
export const vSocle = (R) => vPanneau(R) - ECART_SOCLE;
// compatibilité : valeur type pour une salle de 14 m
export const V_SOCLE = 7 - EPAISSEUR_MUR / 2 - RECUL_CIMAISE - ECART_SOCLE, V_PANNEAU = 7 - EPAISSEUR_MUR / 2 - RECUL_CIMAISE;

/** Un objet de rayon r en (x, z) empiète-t-il sur le dégagement d'une porte de la salle ? */
export function genePorte(salle, x, z, r) {
  for (const p of PORTES) {
    if (!p.zones.includes(salle)) continue;
    const [cx, cz] = centreZone(salle);
    const n = p.mur === 'x' ? [0, Math.sign(cz - p.z)] : [Math.sign(cx - p.x), 0];
    const t = p.mur === 'x' ? [1, 0] : [0, 1];
    const dx = x - p.x, dz = z - p.z;
    const prof = dx * n[0] + dz * n[1], lat = dx * t[0] + dz * t[1];
    if (prof > -0.3 && prof < DEGAGEMENT_PORTE + r && Math.abs(lat) < p.larg / 2 + 0.5 + r) return p;
  }
  return null;
}

export function disposition(oeuvres) {
  const parSalle = {};
  for (const o of oeuvres) (parSalle[o.salle] ||= []).push(o);
  const res = { oeuvres: {}, pupitres: {}, obstacles: [], titres: {}, socleFinal: null, conflits: [] };

  for (const [salle, liste] of Object.entries(parSalle)) {
    if (salle === 'agora') continue;
    const R = repere(salle);
    const vP = vPanneau(R), vS = vSocle(R);
    const pris = new Set();
    // un emplacement (u, côté) est-il libre ? socle et cimaise hors des dégagements de porte
    const libreEn = (u, s, cle) => {
      const [x, z] = R.versMonde(u, s * vS), [px, pz] = R.versMonde(u, s * vP);
      return !genePorte(salle, x, z, cle ? 0.66 : 0.5) && !genePorte(salle, px, pz, 0.85);
    };
    liste.forEach((o, i) => {
      const moitie = i < 3 ? [0, 1, 2] : [3, 4, 5];
      const voulu = [[i, COTES[salle][i]], [i, -COTES[salle][i]]];
      for (const k of moitie) if (k !== i) voulu.push([k, COTES[salle][i]], [k, -COTES[salle][i]]);
      let choix = voulu.find(([k, s]) => !pris.has(`${k}${s}`) && libreEn(U_EMPLACEMENTS[k] * R.hl, s, o.cle));
      if (!choix) { choix = [i, COTES[salle][i]]; res.conflits.push(`${salle}:${o.id}`); }
      pris.add(`${choix[0]}${choix[1]}`);
      const u = U_EMPLACEMENTS[choix[0]] * R.hl, s = choix[1];
      const [x, z] = R.versMonde(u, s * vS);
      const [px, pz] = R.versMonde(u, s * vP);
      const fx = -s * R.l[0], fz = -s * R.l[1];            // face vers l'allée centrale
      const angle = angleVers(fx, fz);
      res.oeuvres[o.id] = {
        id: o.id, salle, x, z, angle, cle: !!o.cle, u, v: s * vS, cote: s,
        panneau: { x: px, z: pz, angle },
        vue: { x: x + fx * DIST_VUE, z: z + fz * DIST_VUE, yaw: angle },
      };
      res.obstacles.push({ type: 'cercle', x, z, r: o.cle ? 0.66 : 0.5 });
      const tx = -fz * 0.76, tz = fx * 0.76;               // demi-largeur du panneau, perpendiculaire à la face
      res.obstacles.push({ type: 'segment', ax: px - tx, az: pz - tz, bx: px + tx, bz: pz + tz, e: 0.08 });
    });
    // Pupitre de la question : dans la dernière partie de la salle, à 3 m de l'axe, hors de
    // tout dégagement de porte et à distance des socles
    const socles = Object.values(res.oeuvres).filter((p) => p.salle === salle);
    const essais = [];
    for (const u of [R.hl - 2.3, R.hl - 3.3, 0.3 * R.hl, 0.1 * R.hl]) for (const v of [-3, 3, -2.2, 2.2]) essais.push([u, v]);
    let [pu, pv] = essais.find(([u, v]) => { const [x, z] = R.versMonde(u, v); return !genePorte(salle, x, z, 0.42) && socles.every((q) => Math.hypot(q.x - x, q.z - z) > 2.2); }) || essais[0];
    const [x, z] = R.versMonde(pu, pv);
    res.pupitres[salle] = { x, z, angle: angleVers(-R.d[0], -R.d[1]), vue: { x: x - R.d[0] * 1.9, z: z - R.d[1] * 1.9, yaw: angleVers(-R.d[0], -R.d[1]) } };
    res.obstacles.push({ type: 'cercle', x, z, r: 0.42 });
    const [tx, tz] = R.versMonde(R.hl - 0.16, 0);
    res.titres[salle] = { x: tx, z: tz, angle: angleVers(-R.d[0], -R.d[1]) };
  }

  // Agora : cercle d'œuvres tournées vers le centre
  const A = ZONES.agora;
  const kA = A.r / 10;   // les rayons de la V2 étaient pensés pour une rotonde de 10 m
  (parSalle.agora || []).forEach((o, i) => {
    const phi = (AGORA_ANGLES[i] * Math.PI) / 180, sx = Math.sin(phi), sz = Math.cos(phi);
    // V5 : cimaise contre le mur courbe, socle 1,45 m devant
    const rP = A.r - EPAISSEUR_MUR / 2 - 0.12, rS = rP - ECART_SOCLE;
    const x = A.cx + sx * rS, z = A.cz + sz * rS;
    const px = A.cx + sx * rP, pz = A.cz + sz * rP;
    const angle = angleVers(-sx, -sz);
    res.oeuvres[o.id] = {
      id: o.id, salle: 'agora', x, z, angle, cle: !!o.cle, phi, cote: sx < 0 ? -1 : 1,
      panneau: { x: px, z: pz, angle },
      vue: { x: A.cx + sx * (rS - DIST_VUE), z: A.cz + sz * (rS - DIST_VUE), yaw: angle },
    };
    res.obstacles.push({ type: 'cercle', x, z, r: o.cle ? 0.66 : 0.5 });
    const tx = -sz * 0.76, tz = sx * 0.76;
    res.obstacles.push({ type: 'segment', ax: px - tx, az: pz - tz, bx: px + tx, bz: pz + tz, e: 0.08 });
  });
  res.pupitres.agora = { x: A.cx, z: A.cz - 7.0 * kA, angle: 0, vue: { x: A.cx, z: A.cz - 5.1 * kA, yaw: 0 } };
  res.obstacles.push({ type: 'cercle', x: A.cx, z: A.cz - 7.0 * kA, r: 0.42 });
  res.socleFinal = { x: A.cx, z: A.cz, angle: 0, vue: { x: A.cx, z: A.cz + 3.3, yaw: 0 } };
  res.obstacles.push({ type: 'cercle', x: A.cx, z: A.cz, r: 0.85 });

  // Hall : banque d'accueil (côté est, l'axe entrée → nef → Agora reste dégagé) ; nef : piliers
  res.obstacles.push({ type: 'segment', ax: BANQUE.x0, az: BANQUE.z, bx: BANQUE.x1, bz: BANQUE.z, e: 0.45 });
  for (const z of PILIERS_NEF) for (const x of [-4.45, 4.45]) res.obstacles.push({ type: 'cercle', x, z, r: 0.34 });
  // Grande porte : ses deux vantaux, une fois ouverts, se rangent contre l'embrasure, côté hall
  const E = PORTE_ENTREE;
  for (const s of [-1, 1]) res.obstacles.push({ type: 'segment', ax: s * (E.larg / 2 - 0.08), az: E.z - 0.2, bx: s * (E.larg / 2 - 0.08), bz: E.z - E.larg / 2 - 0.05, e: 0.06 });

  // Marqueurs de la frise : des perles enfilées sur le fil, dans la nef.
  // Sciences à gauche, Humain à droite, Philosophie sur le fil lui-même.
  res.frise = {};
  const occupes = new Map();
  for (const o of oeuvres) {
    const pole = o.salle === 'agora' ? 0 : ['vivant', 'cosmos', 'planete'].includes(o.salle) ? -1 : 1;
    const cle = `${pole}:${o.annee}`;
    const n = occupes.get(cle) || 0;
    occupes.set(cle, n + 1);
    const x = pole === 0 ? 0 : pole * (n % 2 ? 0.95 : 0.6);
    const z = zAnnee(o.annee) - (pole === 0 ? n : Math.floor(n / 2)) * 0.3;
    res.frise[o.id] = { x, z };
  }

  res.fil = FIL;
  return res;
}

// Piliers : rythme de 3,5 m, interrompus au seuil 2026 | 2027 et au carrefour (portes latérales)
export const PILIERS_NEF = [12.5, 9, 5.5, 2, -7, -10.5, -14, -17];
export const BANQUE = { x0: 3.6, x1: 8.2, z: HALL_Z1 - 4.2 };

/* Le fil de laiton : le parcours conseillé, de l'entrée au socle central de l'Agora */
const ZP = ZONES.parvis.z1 - 1, AC = ZONES.agora.cz;
export const FIL = [
  [0, ZP], [0, HALL_Z1], [0, HALL_Z1 - 2.4], [-6.6, NEF_Z1 + 3.2], [-8.2, NEF_Z1 + 1.4], [-8.2, NEF_Z1 - 1], [-11.2, NEF_Z1 - 3], [X_AILE, NEF_Z1 - 4],
  [X_AILE, 4], [X_AILE, -9], [X_AILE, Z_CARREFOUR + 2.4], [X_AILE + 3.4, Z_CARREFOUR], [-5, Z_CARREFOUR], [5, Z_CARREFOUR], [-X_AILE - 3.4, Z_CARREFOUR], [-X_AILE, Z_CARREFOUR + 2.4],
  [-X_AILE, -9], [-X_AILE, 4], [-X_AILE, NEF_Z1 - 4], [11.2, NEF_Z1 - 3], [8.2, NEF_Z1 - 1], [8.2, NEF_Z1 + 1.4], [6.6, NEF_Z1 + 2.8], [2.4, NEF_Z1 + 2.8],
  [0, NEF_Z1 + 0.6], [0, NEF_Z0], [0, VESTIBULE.z0 - 0.6], [0, AC + 3],
];

/* ---------- Points d'arrivée par lieu (pour le pilote automatique) ---------- */
export function pointArrivee(id) {
  const P = {
    parvis: { x: 0, z: ZONES.parvis.z1 - 1.4, yaw: 0 },
    hall: { x: 0, z: HALL_Z1 - 2.6, yaw: 0 },
    nef: { x: 0, z: NEF_Z1 - 2.4, yaw: 0 },
    carrefour: { x: 0, z: Z_CARREFOUR, yaw: -Math.PI / 2 },
    'agora-centre': { x: 0, z: ZONES.agora.cz + 3.4, yaw: 0 },
  };
  if (P[id]) return P[id];
  const R = repere(id);
  if (R) {
    const [x, z] = R.versMonde(-R.hl + 2.2, 0);
    return { x, z, yaw: angleVers(-R.d[0], -R.d[1]) };
  }
  if (id === 'agora') return { x: 0, z: ZONES.agora.cz + 7.0, yaw: 0 };
  return P.hall;
}

/* =========================================================
   Dessin du plan (minicarte, plan en grand, mur du hall)
   ========================================================= */
/* V4 : un plan d'architecte, charbon sur papier. Les sols ne sont plus coloriés :
   seule la salle où l'on se trouve reçoit un lavis d'ocre (opts.ici). */
export const COULEURS_SALLES = {
  hall: '#ece7dd', nef: '#e6e0d4', vivant: '#efeae1', cosmos: '#efeae1', planete: '#efeae1',
  savoirs: '#efeae1', dignite: '#efeae1', ensemble: '#efeae1', agora: '#ece7dd', parvis: '#f3f0ea',
};
const PLAN = { encre: '#1e1d1b', laiton: '#b08d57', bruni: '#7a5f33', ocre: '#a33b20', lavis: 'rgba(163, 59, 32, .16)', trame: 'rgba(30, 29, 27, .06)' };

/**
 * Dessine le plan dans un contexte 2D.
 * opts : { w, h, marge, transmis:Set, sceaux:{}, oeuvres, dispo, joueur:{x,z,yaw}, libelles:{id:nom}, encre, fond, cadrage:'tout'|'interieur' }
 */
export function dessinerPlan(ctx, opts) {
  const { w, h, marge = 10, dispo, joueur, transmis = new Set(), libelles = null, encre = PLAN.encre, ici = null } = opts;
  const A = ZONES.agora;
  const bx0 = -AILE - 1.2, bx1 = AILE + 1.2, bz0 = A.cz - A.r - 1.2, bz1 = opts.cadrage === 'tout' ? ZONES.parvis.z1 + 0.6 : HALL_Z1 + 1.2;
  const ech = Math.min((w - marge * 2) / (bx1 - bx0), (h - marge * 2) / (bz1 - bz0));
  const ox = (w - (bx1 - bx0) * ech) / 2 - bx0 * ech, oz = (h - (bz1 - bz0) * ech) / 2 - bz0 * ech;
  const X = (x) => ox + x * ech, Z = (z) => oz + z * ech;

  ctx.save();
  if (opts.fond) { ctx.fillStyle = opts.fond; ctx.fillRect(0, 0, w, h); }

  // Sols des zones
  for (const [id, zo] of Object.entries(ZONES)) {
    if (zo.exterieur && opts.cadrage !== 'tout') continue;
    ctx.fillStyle = COULEURS_SALLES[id] || '#ddd';
    if (zo.type === 'rect') ctx.fillRect(X(zo.x0), Z(zo.z0), (zo.x1 - zo.x0) * ech, (zo.z1 - zo.z0) * ech);
    else { ctx.beginPath(); ctx.arc(X(zo.cx), Z(zo.cz), zo.r * ech, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.fillStyle = COULEURS_SALLES.agora;
  ctx.fillRect(X(VESTIBULE.x0), Z(VESTIBULE.z0), (VESTIBULE.x1 - VESTIBULE.x0) * ech, (VESTIBULE.z1 - VESTIBULE.z0) * ech);

  // Lavis d'ocre sur le lieu courant
  const zi = ici && ZONES[ici];
  if (zi && !zi.exterieur) {
    ctx.fillStyle = PLAN.lavis;
    if (zi.type === 'rect') ctx.fillRect(X(zi.x0), Z(zi.z0), (zi.x1 - zi.x0) * ech, (zi.z1 - zi.z0) * ech);
    else { ctx.beginPath(); ctx.arc(X(zi.cx), Z(zi.cz), zi.r * ech, 0, Math.PI * 2); ctx.fill(); }
  }

  // Trame d'architecte : un trait tous les 2 m, très léger
  if (ech * 2 >= 6) {
    ctx.strokeStyle = PLAN.trame; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.ceil(bx0 / 2) * 2; x <= bx1; x += 2) { ctx.moveTo(Math.round(X(x)) + 0.5, Z(bz0)); ctx.lineTo(Math.round(X(x)) + 0.5, Z(bz1)); }
    for (let z = Math.ceil(bz0 / 2) * 2; z <= bz1; z += 2) { ctx.moveTo(X(bx0), Math.round(Z(z)) + 0.5); ctx.lineTo(X(bx1), Math.round(Z(z)) + 0.5); }
    ctx.stroke();
  }

  // Seuil 2026|2027 dans la nef
  ctx.strokeStyle = 'rgba(176,141,87,.9)'; ctx.lineWidth = Math.max(1, ech * 0.12);
  ctx.beginPath(); ctx.moveTo(X(-5), Z(zAnnee(2026.5))); ctx.lineTo(X(5), Z(zAnnee(2026.5))); ctx.stroke();

  // Fil du parcours
  ctx.setLineDash([ech * 0.6, ech * 0.5]);
  ctx.strokeStyle = PLAN.laiton; ctx.lineWidth = Math.max(1.2, ech * 0.16);
  ctx.beginPath();
  FIL.forEach(([x, z], i) => (i ? ctx.lineTo(X(x), Z(z)) : ctx.moveTo(X(x), Z(z))));
  ctx.stroke();
  ctx.setLineDash([]);

  // Murs
  ctx.strokeStyle = encre; ctx.lineWidth = Math.max(1.2, ech * 0.3); ctx.lineCap = 'square';
  ctx.beginPath();
  for (const m of murs()) {
    if (m.invisible) continue;
    ctx.moveTo(X(m.ax), Z(m.az)); ctx.lineTo(X(m.bx), Z(m.bz));
  }
  ctx.stroke();

  // Œuvres
  if (dispo) {
    for (const [id, p] of Object.entries(dispo.oeuvres)) {
      const r = Math.max(1.8, ech * (p.cle ? 0.55 : 0.4));
      ctx.beginPath(); ctx.arc(X(p.x), Z(p.z), r, 0, Math.PI * 2);
      if (transmis.has(id)) { ctx.fillStyle = PLAN.bruni; ctx.fill(); }
      else { ctx.fillStyle = '#f6f3ee'; ctx.fill(); ctx.strokeStyle = encre; ctx.lineWidth = 1; ctx.stroke(); }
    }
  }

  // Libellés
  if (libelles) {
    ctx.fillStyle = encre; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const taille = Math.max(9, Math.round(ech * 1.25));
    ctx.font = `600 ${taille}px Archivo, "Helvetica Neue", Arial, sans-serif`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(taille * 0.08)}px`;
    for (const [id, nom] of Object.entries(libelles)) {
      const [cx, cz] = centreZone(id);
      const dz = id === 'nef' ? 6 : 0;
      ctx.fillText(nom.toUpperCase(), X(cx), Z(cz + dz));
    }
  }

  // Visiteur
  if (joueur) {
    const px = X(joueur.x), pz = Z(joueur.z), s = Math.max(5, ech * 1.1);
    ctx.save(); ctx.translate(px, pz); ctx.rotate(-joueur.yaw);
    ctx.fillStyle = PLAN.ocre; ctx.strokeStyle = '#f6f3ee'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.62, s * 0.7); ctx.lineTo(0, s * 0.35); ctx.lineTo(-s * 0.62, s * 0.7); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
  return { versMonde: (px, pz) => [(px - ox) / ech, (pz - oz) / ech] };
}
