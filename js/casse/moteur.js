/* =========================================================
   RELAIS — Table de Casse : règles et calculs
   Fonctions pures : ni DOM, ni état, ni réseau. Tout ce qui se compte
   à la table (cotes, gains, lecture du croupier, tirages) passe par ici.
   Les jetons n'ont aucune valeur marchande.
   ========================================================= */

export const REGLES_DEFAUT = Object.freeze({
  depart: 11,        // solde initial
  savoir: 1,         // recevoir un savoir
  cle: 2,            // recevoir une pièce maîtresse
  echo: 1,           // suivre un écho pour la première fois
  securite: 1,       // bonne réponse sans mise
  miseMax: 3,
  courtoisie: 1,     // jeton offert quand le solde tombe à zéro
  plans: Object.freeze({ a: 1, b: 2, w: 1 }),
  joker: 3,          // Wildcard deviné
  onze: 11,
});

/** Règles effectives : les valeurs de data/casse.json complètent celles par défaut */
export function fusionRegles(perso) {
  const p = perso && typeof perso === 'object' ? perso : {};
  return { ...REGLES_DEFAUT, ...p, plans: { ...REGLES_DEFAUT.plans, ...(p.plans || {}) } };
}

export const borner = (v, min, max) => Math.min(max, Math.max(min, v));

/* ---------- L'équipe : rôles et mode High Roller ----------
   Clin d'œil à Ocean's Eleven (2001). Chaque rôle change une seule règle,
   affichée au joueur avant qu'il ne le choisisse. Aucun ne casse la cote
   équitable : on change le prix d'un outil, jamais les probabilités. */

export const PROFILS = Object.freeze({
  cerveau: Object.freeze({
    nom: 'Le Cerveau', clin: 'the mastermind',
    effet: 'Le Plan A ne coûte rien : le repérage, c\'est votre métier.',
    regles: Object.freeze({ plans: Object.freeze({ a: 0 }) }),
  }),
  stratege: Object.freeze({
    nom: 'Le Stratège', clin: 'the right-hand man',
    effet: 'Le Plan B coûte un jeton de moins : l\'homme de l\'intérieur vous doit un service.',
    regles: Object.freeze({ plans: Object.freeze({ b: 1 }) }),
  }),
  prodige: Object.freeze({
    nom: 'Le Jeune Prodige', clin: 'the kid',
    effet: 'Jouer la sécurité rapporte deux jetons au lieu d\'un : des doigts de fée, sans rien risquer.',
    regles: Object.freeze({ securite: 2 }),
  }),
});

/** Mise maximale du mode High Roller : on peut pousser tout son tapis, jusqu'à onze jetons */
export const HIGH_ROLLER_MAX = 11;

/** Applique le rôle choisi puis le mode High Roller aux règles de base (fonction pure) */
export function appliquerProfil(base, { profil = null, highRoller = false } = {}) {
  const p = PROFILS[profil]?.regles || {};
  const r = { ...base, ...p, plans: { ...base.plans, ...(p.plans || {}) } };
  if (highRoller) r.miseMax = Math.max(r.miseMax, HIGH_ROLLER_MAX);
  return r;
}

/* ---------- Probabilités et cotes ---------- */

/** Chance de tomber juste sans rien savoir, parmi n issues */
export const probaHasard = (n) => (n > 0 ? 1 / n : 0);

/** Cote équitable « x contre 1 » : au hasard, l'espérance de gain est nulle */
export const cote = (n) => Math.max(0, n - 1);

/** Gain net d'un coup réussi */
export const gainCoup = (mise, n) => mise * cote(n);

/** Espérance de gain d'un coup, pour une probabilité de réussite p */
export const esperance = (mise, n, p) => p * gainCoup(mise, n) - (1 - p) * mise;

/**
 * La « lecture du croupier » : estimation de la chance de réussir une question,
 * à partir de ce que le visiteur a reçu. Le hasard est exact, la maîtrise est
 * une heuristique dont chaque facteur est affiché au joueur.
 */
const POIDS = Object.freeze({ cle: 0.5, recus: 0.2, authentifies: 0.2, plan: 0.1 });
const PLAFOND = 0.95;   // une estimation n'est jamais une certitude

export function lecture({ nbChoix, cleRecue = false, partRecus = 0, partAuthentifies = 0, planA = false }) {
  const hasard = probaHasard(nbChoix);
  const facteurs = [
    { id: 'cle', poids: POIDS.cle, valeur: cleRecue ? 1 : 0 },
    { id: 'recus', poids: POIDS.recus, valeur: borner(partRecus, 0, 1) },
    { id: 'authentifies', poids: POIDS.authentifies, valeur: borner(partAuthentifies, 0, 1) },
    { id: 'plan', poids: POIDS.plan, valeur: planA ? 1 : 0 },
  ];
  const maitrise = borner(facteurs.reduce((s, f) => s + f.poids * f.valeur, 0), 0, 1);
  const estimee = Math.min(PLAFOND, hasard + (1 - hasard) * maitrise);
  return { hasard, maitrise, estimee: Math.max(hasard, estimee), facteurs };
}

/** Conseil du croupier : 'coup' | 'ouvert' | 'securite' */
export function conseil(estimee) {
  if (estimee >= 0.7) return 'coup';
  if (estimee <= 0.45) return 'securite';
  return 'ouvert';
}

/** Difficulté des bluffs, de 1 (grossier) à 3 (subtil), selon le bilan du joueur */
export function niveauPour(reussis, rates) {
  const n = reussis + rates;
  if (n < 3) return 2;
  const taux = reussis / n;
  if (taux >= 0.75) return 3;
  return taux < 0.4 ? 1 : 2;
}

/* ---------- Tirages reproductibles ---------- */

/** Graine entière à partir d'un texte (xmur3) */
export function graine(texte) {
  let h = 1779033703 ^ texte.length;
  for (let i = 0; i < texte.length; i++) {
    h = Math.imul(h ^ texte.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Générateur pseudo-aléatoire à graine (mulberry32) : la même donne pour la même clé */
export function aleatoire(cle) {
  let a = typeof cle === 'number' ? cle >>> 0 : graine(String(cle));
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function melanger(liste, rnd) {
  const t = [...liste];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

export const tirer = (liste, rnd) => liste[Math.floor(rnd() * liste.length)];

/* ---------- Affichage ---------- */

export const pourcent = (p) => `${Math.round(p * 100)} %`;

/** +3, −2 (vrai signe moins), 0 */
export const signe = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
