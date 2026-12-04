/* =========================================================
   RELAIS — les sons de la table
   Effets synthétiques (Web Audio API) : aucun fichier à télécharger.
   Coupés par défaut. Ils ne s'allument que sur un geste explicite du
   visiteur (bouton « Sons » du bandeau), et ne portent jamais une
   information qui ne serait pas aussi écrite à l'écran.
   ========================================================= */

let ctx = null;
let actif = false;
let general = null;

const VOLUME = 0.22;

/** Le contexte audio n'est créé qu'au premier allumage (politique des navigateurs) */
function contexte() {
  if (ctx) return ctx;
  const C = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!C) return null;
  ctx = new C();
  general = ctx.createGain();
  general.gain.value = VOLUME;
  general.connect(ctx.destination);
  return ctx;
}

export const sonsDisponibles = () => typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
export const sonsActifs = () => actif;

/** Allume ou coupe les sons. À appeler depuis un geste du visiteur pour l'allumage. */
export function activerSons(on) {
  actif = !!on && sonsDisponibles();
  if (actif) {
    const c = contexte();
    if (c?.state === 'suspended') c.resume().catch(() => {});
  } else if (ctx?.state === 'running') {
    ctx.suspend().catch(() => {});
  }
  return actif;
}

/* ---------- Petites briques ---------- */

function bruit(duree) {
  const n = Math.max(1, Math.floor(ctx.sampleRate * duree));
  const b = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource();
  s.buffer = b;
  return s;
}

function enveloppe(t0, attaque, duree, pic = 1) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(pic, t0 + attaque);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
  return g;
}

function note(freq, t0, duree, { type = 'sine', pic = 0.6, attaque = 0.008 } = {}) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  const g = enveloppe(t0, attaque, duree, pic);
  o.connect(g).connect(general);
  o.start(t0);
  o.stop(t0 + duree + 0.02);
}

/* ---------- Le répertoire ---------- */

const SONS = {
  /** Jeton posé sur le feutre : un clic d'argile, deux harmoniques */
  jeton(t) {
    const s = bruit(0.05);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 2.5;
    s.connect(f).connect(enveloppe(t, 0.002, 0.05, 0.9)).connect(general);
    s.start(t);
    note(2350, t, 0.07, { pic: 0.18 });
    note(3720, t + 0.004, 0.05, { pic: 0.1 });
  },
  /** Carte retournée : un souffle bref qui glisse vers l'aigu */
  carte(t) {
    const s = bruit(0.14);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(4200, t + 0.12);
    s.connect(f).connect(enveloppe(t, 0.012, 0.14, 0.7)).connect(general);
    s.start(t);
  },
  /** La maison perd : tierce et quinte, comme une cloche de casino au loin */
  gagne(t) {
    [659.25, 830.61, 987.77].forEach((fq, i) => note(fq, t + i * 0.085, 0.5, { type: 'triangle', pic: 0.32 }));
  },
  /** La maison ramasse : deux notes graves qui descendent */
  perd(t) {
    note(293.66, t, 0.22, { type: 'triangle', pic: 0.3 });
    note(220, t + 0.16, 0.34, { type: 'triangle', pic: 0.28 });
  },
  /** Descente au Salon Souterrain : un souffle qui plonge, puis le carillon de l'ascenseur */
  ascenseur(t) {
    const s = bruit(2.4);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.Q.value = 6;
    f.frequency.setValueAtTime(1400, t);
    f.frequency.exponentialRampToValueAtTime(180, t + 2.3);
    s.connect(f).connect(enveloppe(t, 0.4, 2.4, 0.5)).connect(general);
    s.start(t);
    note(1046.5, t + 2.5, 0.9, { pic: 0.25 });
    note(784, t + 2.75, 1.1, { pic: 0.22 });
  },
  /** Référence débloquée dans le Heist Log : un « ding » feutré */
  reference(t) {
    note(1318.5, t, 0.35, { pic: 0.22 });
    note(1975.5, t + 0.06, 0.4, { pic: 0.12 });
  },
};

/** Joue un son s'ils sont allumés ; ne fait rien sinon (ni erreur, ni contexte créé) */
export function jouer(nom) {
  if (!actif || !SONS[nom]) return;
  const c = contexte();
  if (!c || c.state !== 'running') return;
  try { SONS[nom](c.currentTime + 0.005); } catch { /* un son raté ne doit jamais gêner la visite */ }
}
