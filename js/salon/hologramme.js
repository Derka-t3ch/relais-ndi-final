/* =========================================================
   RELAIS — Le Salon Souterrain : les hologrammes
   Toutes les consignes du salon s'affichent en hologrammes 3D projetés
   au-dessus du tapis : un canevas 2D (texte net, mis à jour seulement
   quand il change) passé à un petit shader qui ajoute les lignes de
   balayage, la bande lumineuse, le liseré, le scintillement et
   l'apparition. Le shader sort une couleur au-delà de 1 : c'est elle,
   et elle seule avec les néons, qui déclenche le bloom.
   ========================================================= */

import * as THREE from 'three';

export const TEINTES = Object.freeze({
  cyan: new THREE.Color(0.38, 0.92, 1.0),
  ambre: new THREE.Color(1.0, 0.72, 0.3),
  rouge: new THREE.Color(1.0, 0.36, 0.28),
  blanc: new THREE.Color(0.95, 0.95, 1.0),
});

const VERTEX = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */`
  uniform sampler2D uTex;
  uniform vec3 uCouleur;
  uniform float uTemps;
  uniform float uOpacite;
  uniform float uScintille;   // 0 en mode calme
  uniform float uApparition;  // 0 → 1
  uniform float uIntensite;
  uniform float uLignes;      // nombre de lignes de balayage sur la hauteur
  uniform float uCouleursTexture; // 0 = monochrome teinté (texte), 1 = couleurs du canevas (portraits)
  varying vec2 vUv;

  float hash(float n) { return fract(sin(n) * 43758.5453); }

  void main() {
    // apparition : le panneau s'ouvre depuis sa ligne médiane
    float ouvert = step(abs(vUv.y - 0.5), uApparition * 0.5 + 0.001);
    if (ouvert < 0.5) discard;

    // petit décalage horizontal en dents de scie pendant l'apparition et les glitchs
    float glitch = uScintille * step(0.985, hash(floor(uTemps * 18.0))) * (hash(floor(vUv.y * 40.0) + uTemps) - 0.5) * 0.012;
    vec2 uv = vUv + vec2(glitch + (1.0 - uApparition) * 0.02 * sin(vUv.y * 90.0), 0.0);
    vec4 t = texture2D(uTex, uv);

    // lignes de balayage + bande lumineuse qui descend
    float lignes = 0.78 + 0.22 * sin(vUv.y * uLignes * 6.2831 + uTemps * 3.0 * uScintille);
    float bande = smoothstep(0.0, 0.08, 0.08 - abs(fract(vUv.y + uTemps * 0.18 * uScintille) - 0.5)) * 0.45;

    // liseré et lueur périphérique
    float d = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float lisere = smoothstep(0.012, 0.0, d) * 1.1 + smoothstep(0.08, 0.0, d) * 0.18;

    // scintillement subtil (désactivé en mode calme)
    float flicker = 1.0 - uScintille * (0.05 * sin(uTemps * 31.0) * sin(uTemps * 7.3) + 0.12 * step(0.992, hash(floor(uTemps * 30.0))));

    // le texte du canevas est blanc : sa luminance porte le détail, la teinte vient de l'uniforme
    vec3 teinte = mix(mix(uCouleur, vec3(1.0), t.r * 0.55), t.rgb * 1.15, uCouleursTexture * step(0.02, t.a));
    float a = (t.a * (lignes + bande) + lisere + 0.05 * lignes) * flicker * uOpacite;
    // le liseré seul dépasse le blanc : c'est lui qui « bave » dans le bloom, pas le texte
    gl_FragColor = vec4(teinte * uIntensite * (0.8 + bande + lisere * 0.9), clamp(a, 0.0, 1.0));
  }
`;

/** Découpe un texte en lignes pour une largeur donnée */
export function envelopper(ctx, texte, largeur) {
  const mots = String(texte || '').split(/\s+/).filter(Boolean);
  const lignes = [];
  let ligne = '';
  for (const m of mots) {
    const essai = ligne ? `${ligne} ${m}` : m;
    if (ctx.measureText(essai).width > largeur && ligne) { lignes.push(ligne); ligne = m; } else ligne = essai;
  }
  if (ligne) lignes.push(ligne);
  return lignes;
}

export const POLICE_SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
export const POLICE_MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace';

/**
 * Un panneau holographique.
 *   largeur, hauteur : taille en mètres
 *   px               : largeur du canevas en pixels (la hauteur suit le ratio)
 *   teinte           : 'cyan' | 'ambre' | 'rouge' | 'blanc'
 *   face             : true = toujours tourné vers la caméra (billboard)
 */
export function creerHologramme({ largeur = 1, hauteur = 0.3, px = 1024, teinte = 'cyan', face = true, intensite = 1.05, lignes = null, couleursTexture = 0, fond = 0 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = Math.max(8, Math.round(px * (hauteur / largeur)));
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.anisotropy = 4;

  const uniforms = {
    uTex: { value: texture },
    uCouleur: { value: TEINTES[teinte]?.clone() || TEINTES.cyan.clone() },
    uTemps: { value: 0 },
    uOpacite: { value: 1 },
    uScintille: { value: 1 },
    uApparition: { value: 0 },
    uIntensite: { value: intensite },
    uLignes: { value: lignes ?? Math.round(hauteur * 260) },
    uCouleursTexture: { value: couleursTexture },
  };
  const materiau = new THREE.ShaderMaterial({
    uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(largeur, hauteur), materiau);
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;

  // Fond sombre facultatif derrière le panneau : le mélange additif éclaircit sans jamais assombrir,
  // ce voile (mélange normal) garde le texte lisible au-dessus de la grille lumineuse du tapis.
  let voile = null;
  if (fond > 0) {
    voile = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: 0x020203, transparent: true, opacity: 0, depthWrite: false }));
    voile.position.z = -0.002;
    voile.renderOrder = 9;
    mesh.add(voile);
  }

  let visible = false;
  let cibleApparition = 0;
  let minuterie = 0;   // secondes avant extinction automatique (0 = jamais)

  const api = {
    mesh, canvas, ctx,
    get visible() { return visible; },
    /** Redessine le contenu : `dessin(ctx, w, h)` dessine en blanc sur transparent */
    dessiner(dessin) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      dessin(ctx, canvas.width, canvas.height);
      texture.needsUpdate = true;
    },
    teinte(nom) { const c = TEINTES[nom]; if (c) uniforms.uCouleur.value.copy(c); },
    /** Montre le panneau ; `duree` (s) l'éteint ensuite tout seul */
    afficher({ duree = 0, instantane = false } = {}) {
      visible = true;
      mesh.visible = true;
      cibleApparition = 1;
      if (instantane) uniforms.uApparition.value = 1;
      else if (uniforms.uApparition.value > 0.95) uniforms.uApparition.value = 0.35;   // petite relance visible
      minuterie = duree;
    },
    cacher({ instantane = false } = {}) {
      visible = false;
      cibleApparition = 0;
      if (instantane) { uniforms.uApparition.value = 0; mesh.visible = false; }
    },
    maj(dt, temps, camera, calme) {
      uniforms.uTemps.value = temps;
      uniforms.uScintille.value = calme ? 0 : 1;
      if (minuterie > 0) { minuterie -= dt; if (minuterie <= 0) api.cacher(); }
      const a = uniforms.uApparition.value;
      const vitesse = calme ? 100 : 5.5;
      uniforms.uApparition.value = a + (cibleApparition - a) * Math.min(1, dt * vitesse);
      if (!visible && uniforms.uApparition.value < 0.02) { uniforms.uApparition.value = 0; mesh.visible = false; }
      if (face && mesh.visible && camera) mesh.quaternion.copy(camera.quaternion);
      if (voile) voile.material.opacity = fond * uniforms.uApparition.value * uniforms.uOpacite.value;
    },
    opacite(v) { uniforms.uOpacite.value = v; },
    dispose() {
      texture.dispose();
      materiau.dispose();
      voile?.material.dispose();
      mesh.geometry.dispose();
      mesh.removeFromParent();
    },
  };
  mesh.visible = false;
  return api;
}

/* ---------- Habillages prêts à l'emploi ---------- */

/** Cadre Art Déco commun : coins coupés, filets, petits gradins */
export function cadreHolo(ctx, w, h, { fond = 0.1 } = {}) {
  const c = Math.round(h * 0.12);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c, 2); ctx.lineTo(w - c, 2); ctx.lineTo(w - 2, c); ctx.lineTo(w - 2, h - c); ctx.lineTo(w - c, h - 2);
  ctx.lineTo(c, h - 2); ctx.lineTo(2, h - c); ctx.lineTo(2, c); ctx.closePath();
  ctx.fillStyle = `rgba(255,255,255,${fond})`;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.stroke();
  // gradins en haut au centre
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  const m = w / 2;
  ctx.fillRect(m - 60, 8, 120, 3);
  ctx.fillRect(m - 36, 14, 72, 3);
  ctx.fillRect(m - 14, 20, 28, 3);
  ctx.restore();
}

/** Consigne principale : un titre en capitales, un sous-titre */
export function dessinerConsigne(ctx, w, h, { titre = '', sous = '' }) {
  cadreHolo(ctx, w, h, { fond: 0.08 });
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let taille = Math.round(h * 0.3);
  ctx.font = `600 ${taille}px ${POLICE_MONO}`;
  const t = titre.toUpperCase();
  while (ctx.measureText(t).width > w * 0.9 && taille > 16) { taille -= 2; ctx.font = `600 ${taille}px ${POLICE_MONO}`; }
  ctx.fillText(t, w / 2, sous ? h * 0.38 : h * 0.52);
  if (sous) {
    ctx.font = `400 ${Math.round(h * 0.13)}px ${POLICE_SANS}`;
    ctx.globalAlpha = 0.85;
    const lignes = envelopper(ctx, sous, w * 0.9).slice(0, 2);
    lignes.forEach((l, i) => ctx.fillText(l, w / 2, h * (lignes.length > 1 ? 0.66 : 0.72) + i * h * 0.15));
    ctx.globalAlpha = 1;
  }
}

/** Bulle de réplique d'un personnage */
export function dessinerReplique(ctx, w, h, { nom = '', texte = '' }) {
  cadreHolo(ctx, w, h, { fond: 0.1 });
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `600 ${Math.round(h * 0.15)}px ${POLICE_MONO}`;
  ctx.fillText(nom.toUpperCase(), w * 0.05, h * 0.12);
  ctx.font = `400 ${Math.round(h * 0.16)}px ${POLICE_SANS}`;
  envelopper(ctx, `« ${texte} »`, w * 0.9).slice(0, 3).forEach((l, i) => ctx.fillText(l, w * 0.05, h * 0.36 + i * h * 0.19));
}

/** Projection lumineuse d'une pile : le nombre de jetons et la mise */
export function dessinerPile(ctx, w, h, { n = 0, mise = null, roue = 0 }) {
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(h * 0.5)}px ${POLICE_MONO}`;
  ctx.fillText(String(n), w / 2, h * 0.38);
  ctx.font = `500 ${Math.round(h * (roue ? 0.16 : 0.2))}px ${POLICE_MONO}`;
  ctx.globalAlpha = 0.8;
  const bas = mise === null ? 'JETONS' : mise > 0 ? `MISE ${mise}` : 'SÉCURITÉ';
  ctx.fillText(roue ? `${bas} · ROUE ${roue}` : bas, w / 2, h * 0.8);
  ctx.globalAlpha = 1;
  ctx.fillRect(w * 0.2, h * 0.62, w * 0.6, 2);
}

/** Zone de la croix « fermer » d'un panneau, en coordonnées de texture (0 à 1, v vers le haut) */
export const CROIX = Object.freeze({ u0: 0.89, v0: 0.84 });

/**
 * L'hologramme des règles : un titre, quatre points numérotés, une croix pour le masquer.
 * points : [{ titre, texte }]
 */
export function dessinerRegles(ctx, w, h, { titre = 'Les règles du Salon', points = [], pied = '' }) {
  cadreHolo(ctx, w, h, { fond: 0.1 });
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  // la croix (cliquable), en haut à droite
  const cx = w * (CROIX.u0 + (1 - CROIX.u0) / 2) - 8, cy = h * ((1 - CROIX.v0) / 2) + 8, r = Math.min(w, h) * 0.04;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.35, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(cx - r * 0.6, cy - r * 0.6); ctx.lineTo(cx + r * 0.6, cy + r * 0.6); ctx.moveTo(cx + r * 0.6, cy - r * 0.6); ctx.lineTo(cx - r * 0.6, cy + r * 0.6); ctx.stroke();
  // titre
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${Math.round(h * 0.075)}px ${POLICE_MONO}`;
  ctx.fillText(titre.toUpperCase(), w * 0.04, h * 0.06);
  ctx.fillRect(w * 0.04, h * 0.155, w * 0.8, 3);
  // les points : quatre colonnes sur un panneau large, sinon deux colonnes de deux
  const n = Math.min(4, points.length);
  const cols = w / h > 2 ? n : 2;
  const marge = w * 0.04, ecart = w * 0.025;
  const colW = (w - marge * 2 - ecart * (cols - 1)) / cols;
  const rangs = Math.ceil(n / cols);
  const haut = h * 0.21, dispo = (h * (pied ? 0.86 : 0.93) - haut) / rangs;
  let taille = Math.round(h * (cols > 2 ? 0.05 : 0.04));
  const lignesMax = () => Math.max(0, ...points.slice(0, n).map((pt) => { ctx.font = `400 ${taille}px ${POLICE_SANS}`; return envelopper(ctx, pt.texte, colW).length; }));
  while (lignesMax() * taille * 1.3 + h * 0.08 > dispo && taille > 14) taille -= 1;
  points.slice(0, n).forEach((pt, i) => {
    const x = marge + (i % cols) * (colW + ecart), y = haut + Math.floor(i / cols) * dispo;
    if (i % cols) { ctx.globalAlpha = 0.35; ctx.fillRect(x - ecart / 2, y, 2, dispo - h * 0.04); ctx.globalAlpha = 1; }
    ctx.font = `700 ${Math.round(h * 0.06)}px ${POLICE_MONO}`;
    ctx.fillText(`${i + 1}`, x, y - 4);
    ctx.font = `700 ${Math.round(h * 0.045)}px ${POLICE_MONO}`;
    ctx.fillText(pt.titre.toUpperCase(), x + h * 0.065, y + 2);
    ctx.font = `400 ${taille}px ${POLICE_SANS}`;
    envelopper(ctx, pt.texte, colW).forEach((l, k) => ctx.fillText(l, x, y + h * 0.085 + k * taille * 1.3));
  });
  if (pied) {
    ctx.globalAlpha = 0.7;
    ctx.font = `500 ${Math.round(h * 0.033)}px ${POLICE_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(pied, w / 2, h * 0.92);
    ctx.globalAlpha = 1;
  }
}
