/* =========================================================
   RELAIS — Le Salon Souterrain : les portraits
   Portraits Art Déco générés en SVG (dégradés, ombrages, reflets dorés
   et néon) : aucun fichier à télécharger, aucune clé API, aucun réseau.

   Un petit « service de portraits » permet d'ajouter plus tard une image
   externe (fichier local ou URL) : portraitPour() essaie d'abord les
   sources enregistrées, et revient toujours au SVG si elles échouent.
   ========================================================= */

const L = 400, H = 500;   // format des portraits (4:5)

/* ---------- Éléments communs ---------- */

/** Dégradés et filtres partagés, préfixés pour cohabiter dans une même page */
function defsCommuns(p, { neon = '#ffb347', fond1 = '#1c140b', fond2 = '#050403' } = {}) {
  return `
  <radialGradient id="${p}fond" cx="50%" cy="38%" r="75%">
    <stop offset="0" stop-color="${fond1}"/><stop offset="1" stop-color="${fond2}"/>
  </radialGradient>
  <linearGradient id="${p}or" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff1c1"/><stop offset=".28" stop-color="#e2b45a"/>
    <stop offset=".55" stop-color="#9a6a24"/><stop offset=".8" stop-color="#f3d27f"/><stop offset="1" stop-color="#7a5218"/>
  </linearGradient>
  <linearGradient id="${p}orV" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffe8a8"/><stop offset=".5" stop-color="#c8913a"/><stop offset="1" stop-color="#5e3d10"/>
  </linearGradient>
  <radialGradient id="${p}halo" cx="50%" cy="45%" r="50%">
    <stop offset="0" stop-color="${neon}" stop-opacity=".38"/><stop offset=".6" stop-color="${neon}" stop-opacity=".08"/><stop offset="1" stop-color="${neon}" stop-opacity="0"/>
  </radialGradient>
  <filter id="${p}lueur" x="-30%" y="-30%" width="160%" height="160%">
    <feGaussianBlur stdDeviation="3.2" result="f"/><feMerge><feMergeNode in="f"/><feMergeNode in="f"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <filter id="${p}doux" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.4"/></filter>
  <filter id="${p}flou" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5"/></filter>
  <clipPath id="${p}cadre"><path d="${cheminCadre(18)}"/></clipPath>`;
}

/** L'arche à gradins du cadre Art Déco */
function cheminCadre(m) {
  const g = L - m, d = H - m;
  return `M${m} ${d} V150 L${m + 22} 150 V112 L${m + 46} 112 V82 Q${L / 2} ${m - 4} ${g - 46} 82 V112 L${g - 22} 112 V150 L${g} 150 V${d} Z`;
}

/** Fond : soleil levant, arches en écho, filets */
function decor(p, neon) {
  const rayons = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI * (i / 16);
    const x = L / 2 - Math.cos(a) * 380, y = H - Math.sin(a) * 380;
    rayons.push(`<line x1="${L / 2}" y1="${H}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="url(#${p}or)" stroke-width="${i % 2 ? 1 : 2.2}" opacity="${i % 2 ? 0.12 : 0.22}"/>`);
  }
  const arcs = [120, 170, 220].map((r, i) => `<path d="M${L / 2 - r} ${H} A${r} ${r * 1.15} 0 0 1 ${L / 2 + r} ${H}" fill="none" stroke="url(#${p}or)" stroke-width="${1.6 - i * 0.3}" opacity="${0.35 - i * 0.08}"/>`);
  return `
  <rect width="${L}" height="${H}" fill="url(#${p}fond)"/>
  <g clip-path="url(#${p}cadre)">
    ${rayons.join('')}
    ${arcs.join('')}
    ${convives(p)}
    <ellipse cx="${L / 2}" cy="225" rx="190" ry="210" fill="url(#${p}halo)"/>
    ${[70, 330].map((x) => `<rect x="${x - 3}" y="40" width="6" height="${H}" fill="${neon}" opacity=".16" filter="url(#${p}doux)"/>`).join('')}
  </g>`;
}

/** Les autres convives du salon, flous dans la pénombre derrière le personnage (robe dorée, smokings) */
function convives(p) {
  const silhouette = (x, y, s, robe) => `
    <g transform="translate(${x} ${y}) scale(${s})" filter="url(#${p}flou)" opacity=".55">
      <ellipse cx="0" cy="-118" rx="15" ry="18" fill="#1a130c"/>
      <path d="M-30 -92 Q0 -104 30 -92 L36 -40 Q20 -30 26 0 L-26 0 Q-20 -30 -36 -40 Z" fill="${robe}"/>
      <path d="M-12 -96 L0 -70 L12 -96" fill="none" stroke="#d9ae5c" stroke-width="2" opacity=".7"/>
    </g>`;
  return [
    silhouette(52, 470, 1.05, '#7a5a22'),
    silhouette(104, 486, 0.9, '#0d0c0b'),
    silhouette(300, 488, 0.92, '#0d0c0b'),
    silhouette(352, 468, 1.08, '#a8823e'),
  ].join('')
    // un lustre à barres verticales, flou, en haut de chaque côté
    + [70, 330].map((x) => `<g filter="url(#${p}flou)" opacity=".5">${[-14, -7, 0, 7, 14].map((d, i) => `<rect x="${x + d - 1.5}" y="${40 + (i % 2) * 8}" width="3" height="${40 + (i % 3) * 10}" fill="#ffcf7a"/>`).join('')}</g>`).join('');
}

/** Cadre doré à double filet, coins en éventail, liseré néon */
function cadre(p, neon) {
  const fan = (x, y, s) => {
    const r = [];
    for (let i = 0; i < 5; i++) { const a = (Math.PI / 2) * (i / 4); r.push(`<line x1="${x}" y1="${y}" x2="${(x + s * 26 * Math.cos(a)).toFixed(1)}" y2="${(y - 26 * Math.sin(a)).toFixed(1)}"/>`); }
    return `<g stroke="url(#${p}or)" stroke-width="1.4">${r.join('')}</g>`;
  };
  return `
  <path d="${cheminCadre(18)}" fill="none" stroke="${neon}" stroke-width="2" opacity=".75" filter="url(#${p}lueur)"/>
  <path d="${cheminCadre(10)}" fill="none" stroke="url(#${p}or)" stroke-width="5"/>
  <path d="${cheminCadre(24)}" fill="none" stroke="url(#${p}or)" stroke-width="1.3" opacity=".8"/>
  ${fan(30, H - 30, 1)}${fan(L - 30, H - 30, -1)}
  <rect x="${L / 2 - 104}" y="${H - 44}" width="208" height="26" rx="2" fill="#0b0806" stroke="url(#${p}or)" stroke-width="1.4"/>`;
}

/** Visage stylisé : cou, tête, oreilles, ombres, yeux, sourcils, bouche */
function visage(p, o) {
  const { peau, ombre, levres, iris = '#3a2a1c', fard = null, cx = 200, cy = 205, rx = 58, ry = 74, liner = true } = o;
  const oeil = (x, sens) => `
    <path d="M${x - 15} ${cy + 2} Q${x} ${cy - 10} ${x + 15} ${cy + 2} Q${x} ${cy + 9} ${x - 15} ${cy + 2} Z" fill="#f4ede2"/>
    <circle cx="${x + sens * 1.5}" cy="${cy + 1}" r="6.2" fill="${iris}"/><circle cx="${x + sens * 1.5}" cy="${cy + 1}" r="2.8" fill="#0a0705"/>
    <circle cx="${x + sens * 1.5 + 2.2}" cy="${cy - 1.4}" r="1.6" fill="#fff"/>
    ${liner ? `<path d="M${x - 17} ${cy + 1} Q${x} ${cy - 12} ${x + 17} ${cy} L${x - sens * 21} ${cy - 5}" fill="none" stroke="#120c08" stroke-width="2.6" stroke-linecap="round"/>` : `<path d="M${x - 15} ${cy + 1} Q${x} ${cy - 11} ${x + 15} ${cy + 1}" fill="none" stroke="#2a1d14" stroke-width="1.8"/>`}
    ${fard ? `<path d="M${x - 16} ${cy - 4} Q${x} ${cy - 20} ${x + 17} ${cy - 5} Q${x} ${cy - 11} ${x - 16} ${cy - 4} Z" fill="${fard}" opacity=".7"/>` : ''}`;
  return `
  <linearGradient id="${p}peau" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${ombre}"/><stop offset=".32" stop-color="${peau}"/><stop offset=".62" stop-color="${peau}"/><stop offset="1" stop-color="${ombre}"/>
  </linearGradient>
  <path d="M${cx - 24} ${cy + 58} L${cx - 26} ${cy + 112} Q${cx} ${cy + 126} ${cx + 26} ${cy + 112} L${cx + 24} ${cy + 58} Z" fill="url(#${p}peau)"/>
  <path d="M${cx - 24} ${cy + 80} Q${cx} ${cy + 96} ${cx + 24} ${cy + 80} L${cx + 24} ${cy + 70} Q${cx} ${cy + 86} ${cx - 24} ${cy + 70} Z" fill="${ombre}" opacity=".55"/>
  <ellipse cx="${cx - rx + 2}" cy="${cy + 6}" rx="9" ry="16" fill="${ombre}"/>
  <ellipse cx="${cx + rx - 2}" cy="${cy + 6}" rx="9" ry="16" fill="${ombre}"/>
  <path d="M${cx} ${cy - ry} C${cx + rx * 1.05} ${cy - ry} ${cx + rx} ${cy + ry * 0.35} ${cx + rx * 0.62} ${cy + ry * 0.78} Q${cx} ${cy + ry * 1.12} ${cx - rx * 0.62} ${cy + ry * 0.78} C${cx - rx} ${cy + ry * 0.35} ${cx - rx * 1.05} ${cy - ry} ${cx} ${cy - ry} Z" fill="url(#${p}peau)"/>
  <path d="M${cx + rx * 0.62} ${cy + ry * 0.78} Q${cx} ${cy + ry * 1.12} ${cx - rx * 0.62} ${cy + ry * 0.78} Q${cx} ${cy + ry * 0.98} ${cx + rx * 0.62} ${cy + ry * 0.78} Z" fill="${ombre}" opacity=".5"/>
  ${oeil(cx - 23, 1)}${oeil(cx + 23, -1)}
  <path d="M${cx - 38} ${cy - 18} Q${cx - 24} ${cy - 27} ${cx - 9} ${cy - 19}" fill="none" stroke="#2b1a10" stroke-width="3.4" stroke-linecap="round"/>
  <path d="M${cx + 38} ${cy - 18} Q${cx + 24} ${cy - 27} ${cx + 9} ${cy - 19}" fill="none" stroke="#2b1a10" stroke-width="3.4" stroke-linecap="round"/>
  <path d="M${cx - 3} ${cy + 4} L${cx - 8} ${cy + 30} Q${cx} ${cy + 35} ${cx + 7} ${cy + 30}" fill="none" stroke="${ombre}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M${cx + 4} ${cy + 2} L${cx + 6} ${cy + 26}" stroke="#fff" stroke-width="2" opacity=".25" stroke-linecap="round"/>
  <path d="M${cx - 17} ${cy + 47} Q${cx} ${cy + 41} ${cx + 17} ${cy + 47} Q${cx} ${cy + 59} ${cx - 17} ${cy + 47} Z" fill="${levres}"/>
  <path d="M${cx - 17} ${cy + 47} Q${cx} ${cy + 50} ${cx + 17} ${cy + 47}" fill="none" stroke="#120807" stroke-width="1.3" opacity=".7"/>
  <path d="M${cx - 6} ${cy + 52} Q${cx} ${cy + 54} ${cx + 6} ${cy + 52}" stroke="#fff" stroke-width="1.4" opacity=".35" fill="none"/>`;
}

/** Éclat de lumière néon sur un profil (rim light) */
const rim = (p, d, couleur, l = 3) => `<path d="${d}" fill="none" stroke="${couleur}" stroke-width="${l}" stroke-linecap="round" opacity=".85" filter="url(#${p}lueur)"/>`;

/** Plaque du nom, en bas du cadre */
const plaque = (p, texte, couleur) => `<text x="${L / 2}" y="${H - 26}" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="12.5" letter-spacing="3" fill="${couleur}" filter="url(#${p}lueur)">${texte}</text>`;

/* ---------- Les quatre portraits ---------- */

function calculatrice(p) {
  const neon = '#ffbf5a';
  return `
  <defs>${defsCommuns(p, { neon, fond1: '#2a1a0a' })}
    <linearGradient id="${p}veste" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff0b8"/><stop offset=".25" stop-color="#e3b14c"/><stop offset=".5" stop-color="#a06c1c"/><stop offset=".72" stop-color="#f0c766"/><stop offset="1" stop-color="#6b440f"/>
    </linearGradient>
    <linearGradient id="${p}chev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c2552c"/><stop offset=".6" stop-color="#7c2a12"/><stop offset="1" stop-color="#3d1407"/></linearGradient>
  </defs>
  ${decor(p, neon)}
  <g clip-path="url(#${p}cadre)">
    <path d="M${L / 2} 108 C120 104 112 200 122 262 L140 300 L260 300 L278 262 C288 200 280 104 ${L / 2} 108 Z" fill="url(#${p}chev)"/>
    <path d="M60 ${H} L70 380 Q92 318 150 300 L200 330 L250 300 Q308 318 330 380 L340 ${H} Z" fill="url(#${p}veste)"/>
    <path d="M150 300 L176 ${H} M250 300 L224 ${H}" stroke="#5b3a0c" stroke-width="3" opacity=".6"/>
    <path d="M150 300 L200 330 L250 300 L232 ${H} L168 ${H} Z" fill="#efe9de"/>
    <path d="M178 360 L200 395 L222 360 M170 420 L200 462 L230 420" fill="none" stroke="#bfb3a2" stroke-width="3"/>
    <path d="M70 380 Q92 318 150 300 L120 360 Z" fill="#fff6d0" opacity=".35"/>
    ${visage(p, { peau: '#f1d1bd', ombre: '#c09078', levres: '#2a0d10', iris: '#3d6b55', fard: '#c99a3e' })}
    <path d="M200 120 C128 118 122 190 128 250 Q142 232 146 196 Q176 172 214 150 Q250 172 256 214 Q262 232 272 250 C278 190 272 118 200 120 Z" fill="url(#${p}chev)"/>
    <path d="M128 250 Q122 270 140 284 L150 262 Z M272 250 Q278 270 260 284 L250 262 Z" fill="#6f240f"/>
    <path d="M150 140 Q190 122 236 138" stroke="#f0a070" stroke-width="3" fill="none" opacity=".6"/>
    <path d="M168 272 Q200 286 232 272" fill="none" stroke="#141010" stroke-width="7"/>
    <circle cx="200" cy="284" r="4.5" fill="url(#${p}or)"/>
    <path d="M160 306 Q200 344 240 306 M154 314 Q200 368 246 314" fill="none" stroke="url(#${p}or)" stroke-width="2.4"/>
    <circle cx="142" cy="240" r="7" fill="none" stroke="url(#${p}or)" stroke-width="3"/>
    <circle cx="258" cy="240" r="7" fill="none" stroke="url(#${p}or)" stroke-width="3"/>
    ${rim(p, 'M122 262 C112 200 118 120 190 108', neon)}
    ${rim(p, 'M72 380 Q90 322 148 302', neon, 2.4)}
  </g>
  ${cadre(p, neon)}
  ${plaque(p, 'LA CALCULATRICE', '#ffd27a')}`;
}

function flambeur(p) {
  const neon = '#ff6a3d';
  const motifs = [];
  for (let y = 360; y < H; y += 34) {
    for (let x = 60; x < 360; x += 34) {
      if (x > 150 && x < 250 && y < 430) continue;
      motifs.push(`<path d="M${x} ${y} l9 -15 l9 15 Z" fill="none" stroke="url(#${p}or)" stroke-width="1.4" opacity=".75"/>`);
    }
  }
  return `
  <defs>${defsCommuns(p, { neon, fond1: '#1f0f0a' })}
    <linearGradient id="${p}cuir" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3a3f52"/><stop offset=".35" stop-color="#151825"/><stop offset=".7" stop-color="#232838"/><stop offset="1" stop-color="#07080d"/>
    </linearGradient>
    <linearGradient id="${p}chev" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d07a3e"/><stop offset=".6" stop-color="#8a3f18"/><stop offset="1" stop-color="#4a1d08"/></linearGradient>
  </defs>
  ${decor(p, neon)}
  <g clip-path="url(#${p}cadre)">
    <path d="M50 ${H} L60 372 Q86 316 150 300 L200 340 L250 300 Q314 316 340 372 L350 ${H} Z" fill="url(#${p}cuir)"/>
    ${motifs.join('')}
    <path d="M150 300 L182 ${H} L218 ${H} L250 300 L200 340 Z" fill="#e9e2d6"/>
    <path d="M150 300 L172 360 L200 340 Z M250 300 L228 360 L200 340 Z" fill="#cfc6b8"/>
    <path d="M150 300 L128 330 L176 ${H} M250 300 L272 330 L224 ${H}" fill="none" stroke="#0a0b10" stroke-width="5"/>
    <path d="M60 372 Q86 318 150 300 L130 330 Z" fill="#7b86a8" opacity=".35"/>
    ${visage(p, { peau: '#e8c2a4', ombre: '#a8775a', levres: '#a0584a', iris: '#4a6a8a', liner: false, ry: 76 })}
    <path d="M150 240 Q200 300 250 240 Q246 272 200 290 Q154 272 150 240 Z" fill="#7a4a30" opacity=".28"/>
    <path d="M140 176 C130 110 180 98 214 104 C262 110 272 150 262 186 Q246 150 214 140 Q190 150 170 140 Q152 152 140 176 Z" fill="url(#${p}chev)"/>
    <path d="M176 112 Q214 100 250 126" stroke="#f2a76a" stroke-width="3" fill="none" opacity=".55"/>
    <circle cx="200" cy="318" r="3" fill="url(#${p}or)"/>
    <path d="M186 312 Q200 330 214 312" stroke="url(#${p}or)" stroke-width="2" fill="none"/>
    ${rim(p, 'M264 186 C276 150 262 110 214 104', neon)}
    ${rim(p, 'M340 372 Q316 318 252 302', neon, 2.4)}
  </g>
  ${cadre(p, neon)}
  ${plaque(p, 'LE FLAMBEUR', '#ff9a74')}`;
}

function miroir(p) {
  const neon = '#5ee7ff';
  return `
  <defs>${defsCommuns(p, { neon, fond1: '#0b1418' })}
    <linearGradient id="${p}visiere" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f7fbff"/><stop offset=".3" stop-color="#9fb4c2"/><stop offset=".48" stop-color="#2d3a44"/><stop offset=".55" stop-color="#8ef0ff"/><stop offset=".7" stop-color="#3b4852"/><stop offset="1" stop-color="#d9e6ef"/>
    </linearGradient>
    <linearGradient id="${p}col" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2228"/><stop offset="1" stop-color="#050607"/></linearGradient>
  </defs>
  ${decor(p, neon)}
  <g clip-path="url(#${p}cadre)">
    <path d="M54 ${H} L64 378 Q92 320 160 304 L240 304 Q308 320 336 378 L346 ${H} Z" fill="url(#${p}col)"/>
    ${[90, 122, 154, 246, 278, 310].map((x) => `<path d="M${x} ${H} L${x + (x < 200 ? 10 : -10)} 340" stroke="url(#${p}or)" stroke-width="1.2" opacity=".55"/>`).join('')}
    ${[[112, 420], [138, 456], [262, 420], [288, 456]].map(([x, y]) => `<path d="M${x} ${y - 6} l5 6 l-5 6 l-5 -6 Z" fill="url(#${p}or)" opacity=".8"/>`).join('')}
    <path d="M160 270 L160 330 Q200 344 240 330 L240 270 Z" fill="#14181d"/>
    <path d="M166 290 Q200 302 234 290 M166 306 Q200 318 234 306" stroke="#2b333b" stroke-width="2" fill="none"/>
    <path d="M200 340 l8 14 l-8 14 l-8 -14 Z" fill="#cfe9f2" filter="url(#${p}lueur)"/>
    ${visage(p, { peau: '#cfb3a0', ombre: '#8c6c5c', levres: '#5a3a3e', liner: false })}
    <path d="M136 168 C140 112 180 104 200 104 C230 104 262 116 264 168 Q232 136 200 138 Q166 138 136 168 Z" fill="#0d0f12"/>
    <path d="M160 116 Q200 104 240 120" stroke="#56606a" stroke-width="3" fill="none"/>
    <path d="M134 188 Q200 168 266 188 L262 224 Q200 236 138 224 Z" fill="url(#${p}visiere)"/>
    <path d="M150 196 L250 192" stroke="#fff" stroke-width="2" opacity=".8"/>
    <path d="M138 214 Q200 226 262 214" stroke="${neon}" stroke-width="2.2" fill="none" filter="url(#${p}lueur)"/>
    ${rim(p, 'M266 188 L262 224', neon, 3)}
    ${rim(p, 'M64 378 Q92 322 158 306', neon, 2.4)}
    ${rim(p, 'M336 378 Q308 322 242 306', neon, 2.4)}
  </g>
  ${cadre(p, neon)}
  ${plaque(p, 'LE MIROIR', '#9ff3ff')}`;
}

function croupier(p) {
  const neon = '#ffb02e';
  const ailettes = [];
  for (let i = -4; i <= 4; i++) {
    const a = (i / 4) * 0.75;
    ailettes.push(`<path d="M200 150 L${(200 + Math.sin(a) * 92).toFixed(1)} ${(150 - Math.cos(a) * 92).toFixed(1)}" stroke="url(#${p}or)" stroke-width="${i % 2 ? 2 : 4}" stroke-linecap="round"/>`);
  }
  return `
  <defs>${defsCommuns(p, { neon, fond1: '#22160a' })}
    <linearGradient id="${p}laque" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#020203"/><stop offset=".3" stop-color="#2a2a30"/><stop offset=".45" stop-color="#5a5a66"/><stop offset=".6" stop-color="#18181c"/><stop offset="1" stop-color="#020203"/>
    </linearGradient>
    <linearGradient id="${p}visiere" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ff7a00" stop-opacity=".2"/><stop offset=".5" stop-color="#ffe2a0"/><stop offset="1" stop-color="#ff7a00" stop-opacity=".2"/>
    </linearGradient>
  </defs>
  ${decor(p, neon)}
  <g clip-path="url(#${p}cadre)">
    <g opacity=".9">${ailettes.join('')}</g>
    <path d="M50 ${H} L58 384 Q80 330 150 316 L250 316 Q320 330 342 384 L350 ${H} Z" fill="url(#${p}laque)"/>
    <path d="M58 384 Q80 330 150 316 L136 350 Q96 356 58 384 Z M342 384 Q320 330 250 316 L264 350 Q304 356 342 384 Z" fill="url(#${p}or)"/>
    <path d="M170 360 L200 378 L230 360 L230 392 L200 378 L170 392 Z" fill="url(#${p}or)"/>
    <path d="M200 400 V${H}" stroke="url(#${p}or)" stroke-width="2"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${176 + i * 1}" y="${268 + i * 12}" width="${48 - i * 2}" height="8" rx="3" fill="url(#${p}or)"/>`).join('')}
    <path d="M200 146 C252 146 266 186 262 222 C258 260 236 278 200 280 C164 278 142 260 138 222 C134 186 148 146 200 146 Z" fill="url(#${p}laque)"/>
    <path d="M200 146 C252 146 266 186 262 222 L250 222 C252 190 238 160 200 158 Z" fill="#fff" opacity=".08"/>
    <path d="M150 206 Q200 194 250 206 L246 222 Q200 212 154 222 Z" fill="#0a0603"/>
    <path d="M156 212 Q200 202 244 212" stroke="url(#${p}visiere)" stroke-width="5" fill="none" filter="url(#${p}lueur)"/>
    ${[176, 188, 200, 212, 224].map((x) => `<line x1="${x}" y1="236" x2="${x}" y2="${262 - Math.abs(x - 200) * 0.4}" stroke="url(#${p}or)" stroke-width="2"/>`).join('')}
    <path d="M138 222 C134 186 148 146 200 146 C252 146 266 186 262 222" fill="none" stroke="url(#${p}or)" stroke-width="3"/>
    ${rim(p, 'M262 222 C266 186 252 146 200 146', neon, 2.6)}
  </g>
  ${cadre(p, neon)}
  ${plaque(p, 'AURUM-7 · CROUPIER', '#ffd27a')}`;
}

const DESSINS = { calculatrice, flambeur, miroir, croupier };

/** Le SVG complet d'un portrait (chaîne). `uid` évite les collisions d'id entre portraits d'une même page. */
export function portraitSVG(id, uid = '') {
  const f = DESSINS[id];
  if (!f) return '';
  const p = `pt-${id}${uid ? `-${uid}` : ''}-`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${H}" width="${L}" height="${H}">${f(p)}</svg>`;
}

/** URL data: du portrait SVG (pour <img> ou pour une texture WebGL) */
export function urlPortraitSVG(id) {
  const s = portraitSVG(id);
  return s ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}` : '';
}

/* ---------- Service de portraits ----------
   Pour brancher plus tard une image externe (générée ailleurs, ou un fichier
   déposé dans assets/salon/), il suffit d'enregistrer une source :

     enregistrerSource(async (id) => `assets/salon/${id}.webp`);

   portraitPour() essaie les sources dans l'ordre, vérifie que l'image se
   charge (délai maximal), et revient au SVG en cas d'échec. Aucune clé
   n'est demandée ni stockée côté navigateur. */

const sources = [];
const memo = new Map();
const DELAI_IMAGE = 4000;

export function enregistrerSource(fn) {
  if (typeof fn === 'function') sources.push(fn);
  memo.clear();
}

function verifierImage(url) {
  return new Promise((ok) => {
    if (typeof Image === 'undefined') { ok(false); return; }
    const img = new Image();
    const t = setTimeout(() => { img.src = ''; ok(false); }, DELAI_IMAGE);
    img.onload = () => { clearTimeout(t); ok(img.naturalWidth > 0); };
    img.onerror = () => { clearTimeout(t); ok(false); };
    img.src = url;
  });
}

/** { url, origine: 'svg' | 'externe' } — ne rejette jamais */
export function portraitPour(id) {
  if (memo.has(id)) return memo.get(id);
  const p = (async () => {
    for (const source of sources) {
      try {
        const url = await source(id);
        if (typeof url === 'string' && url && await verifierImage(url)) return { url, origine: 'externe' };
      } catch { /* source indisponible : on passe à la suivante */ }
    }
    return { url: urlPortraitSVG(id), origine: 'svg' };
  })();
  memo.set(id, p);
  return p;
}

export const IDS_PORTRAITS = Object.freeze(Object.keys(DESSINS));
