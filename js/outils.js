/* =========================================================
   RELAIS — petits outils partagés (DOM, texte, voix)
   ========================================================= */

export const $ = (sel, racine = document) => racine.querySelector(sel);
export const $$ = (sel, racine = document) => [...racine.querySelectorAll(sel)];

/**
 * Crée un élément : el('button', { class: 'bouton', onclick: fn }, 'Texte', autreNoeud)
 * Les attributs commençant par "on" deviennent des écouteurs ; "html" injecte du HTML de confiance.
 */
export function el(tag, attrs = {}, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (v === true) n.setAttribute(k, '');
    else n.setAttribute(k, String(v));
  }
  for (const e of enfants.flat()) {
    if (e === null || e === undefined || e === false) continue;
    n.append(e instanceof Node ? e : document.createTextNode(String(e)));
  }
  return n;
}

export function svg(markup, w = 20, h = 20, classe = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', `0 0 ${w} ${h}`);
  s.setAttribute('width', w);
  s.setAttribute('height', h);
  s.setAttribute('aria-hidden', 'true');
  if (classe) s.setAttribute('class', classe);
  s.innerHTML = markup;
  return s;
}

export const ICONES = {
  coche: '<path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  ecouter: '<path d="M3 8h3l4-3.5v11L6 12H3z" fill="currentColor"/><path d="M13 7a4 4 0 010 6M15.5 5a7 7 0 010 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  stop: '<rect x="5" y="5" width="10" height="10" rx="1.5" fill="currentColor"/>',
  prec: '<path d="M12.5 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  suiv: '<path d="M7.5 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  cle: '<circle cx="7" cy="10" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10.5 10H18M15 10v3M17.5 10v2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  aller: '<path d="M4 10h11M11 5.5L15.5 10 11 14.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
};

/** Sceau (cachet de cire stylisé) : plein si acquis */
export function sceauSVG(fait, couleur = '#a8844a', taille = 36) {
  const c = fait ? couleur : 'none';
  const t = fait ? '#fff' : '#9b958a';
  const s = svg(`
    <circle cx="18" cy="18" r="15.5" fill="${c}" stroke="${fait ? couleur : '#9b958a'}" stroke-width="1.6" ${fait ? '' : 'stroke-dasharray="3 2.4"'}/>
    <circle cx="18" cy="18" r="11" fill="none" stroke="${t}" stroke-width="1" opacity=".8"/>
    <path d="M18 9.5a8.5 8.5 0 000 17z" fill="${t}" opacity="${fait ? 1 : 0.55}"/>
    <rect x="17.4" y="7" width="1.2" height="22" fill="${t}"/>`, 36, 36);
  s.setAttribute('width', taille);
  s.setAttribute('height', taille);
  return s;
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const adoucir = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function debounce(fn, ms) {
  let t = 0;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export function throttle(fn, ms) {
  let dernier = 0, t = 0;
  return (...a) => {
    const maintenant = performance.now();
    if (maintenant - dernier >= ms) { dernier = maintenant; fn(...a); }
    else { clearTimeout(t); t = setTimeout(() => { dernier = performance.now(); fn(...a); }, ms - (maintenant - dernier)); }
  };
}

/** Pluriel français simple : pluriel(3, 'savoir') → "3 savoirs" */
export const pluriel = (n, mot, motPluriel = mot + 's') => `${n} ${n > 1 ? motPluriel : mot}`;

/** Numéro d'inventaire : 7 → "07" */
export const numero = (n) => String(n).padStart(2, '0');

/* ---------- Annonces pour lecteurs d'écran ---------- */
let minuterieAnnonce = 0;
export function annoncer(message) {
  const zone = document.getElementById('annonce');
  if (!zone) return;
  zone.textContent = '';
  clearTimeout(minuterieAnnonce);
  minuterieAnnonce = setTimeout(() => { zone.textContent = message; }, 60);
}

/* ---------- Lecture à voix haute ---------- */
const voixDispo = typeof window !== 'undefined' && 'speechSynthesis' in window;
let surFinParole = null;

export function peutParler() { return voixDispo; }

export function parler(texte, { surFin } = {}) {
  if (!voixDispo) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = 'fr-FR';
  u.rate = 1;
  const voix = window.speechSynthesis.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith('fr'));
  if (voix) u.voice = voix;
  surFinParole = surFin || null;
  u.onend = u.onerror = () => { const f = surFinParole; surFinParole = null; f && f(); };
  window.speechSynthesis.speak(u);
  return true;
}

export function arreterParole() {
  if (!voixDispo) return;
  const f = surFinParole;
  surFinParole = null;
  window.speechSynthesis.cancel();
  f && f();
}

/* ---------- Divers ---------- */
export function telecharger(nomFichier, contenu, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = el('a', { href: url, download: nomFichier });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function copier(texte) {
  try { await navigator.clipboard.writeText(texte); return true; }
  catch {
    const t = el('textarea', { style: { position: 'fixed', opacity: '0' } }, texte);
    document.body.append(t); t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove();
    return ok;
  }
}

export const prefereCalme = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
