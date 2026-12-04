/* =========================================================
   RELAIS — Table de Casse : le jeu préparé
   Tout ce que la table sait faire sans IA : mains de bluff, cartes de plan
   et Wildcard, à partir de la banque relue (data/bluffs.json) puis, à défaut,
   d'un générateur procédural. Déterministe : la même clé donne la même donne.
   Fonctions pures, sans DOM ni réseau (les données sont passées en argument).
   ========================================================= */

import { aleatoire, melanger, tirer } from './moteur.js';

const texteValide = (t) => typeof t === 'string' && t.trim().length >= 8;
const fauxValide = (f) => f && texteValide(f.texte) && texteValide(f.verite);

/** Entrée de banque utilisable pour une œuvre, ou null */
export function entreeBanque(banque, id) {
  const e = banque?.[id];
  if (!e) return null;
  const vrais = (e.vrais || []).filter(texteValide);
  const faux = (e.faux || []).filter(fauxValide);
  return vrais.length >= 2 && faux.length >= 1 ? { vrais, faux } : null;
}

/** Décale une année sans sortir du musée (2006–2046) ni retomber sur la vraie */
function anneeFausse(annee, rnd) {
  const ecarts = [-9, -6, -4, 4, 6, 9].filter((e) => annee + e >= 2006 && annee + e <= 2046);
  return annee + (ecarts.length ? tirer(ecarts, rnd) : 5);
}

/** Affirmations vraies d'une œuvre : la banque, sinon deux phrases tirées du cartel */
export function vraisPour(o, banque) {
  const e = entreeBanque(banque, o.id);
  if (e) return e.vrais;
  return [
    `Son chiffre clé : ${o.chiffre.valeur}, ${o.chiffre.legende}.`,
    `Ce qu'il faut en retenir : ${o.transmission}`,
  ];
}

/** Un bluff sur une œuvre : la banque (en tournant à chaque essai), sinon une date faussée */
export function fauxPour(o, banque, essai = 0) {
  const e = entreeBanque(banque, o.id);
  if (e) return { ...e.faux[essai % e.faux.length], origine: 'banque' };
  const rnd = aleatoire(`${o.id}:faux:${essai}`);
  return {
    texte: `Le musée date cette réussite de ${anneeFausse(o.annee, rnd)}.`,
    verite: `Le musée la date de ${o.annee}.`,
    origine: 'procedural',
  };
}

/**
 * Assemble une main de trois cartes : deux vraies, un bluff, mélangées.
 * `faux` peut venir de l'IA ; les cartes vraies viennent toujours du musée.
 */
export function composerMain(o, { banque, essai = 0, faux = null } = {}) {
  const rnd = aleatoire(`${o.id}:main:${essai}`);
  const bluff = faux || fauxPour(o, banque, essai);
  const vrais = melanger(vraisPour(o, banque), rnd).slice(0, 2);
  const cartes = melanger([
    ...vrais.map((texte) => ({ texte, faux: false })),
    { texte: bluff.texte, faux: true, verite: bluff.verite, indice: bluff.indice || null },
  ], rnd);
  return { oeuvre: o.id, essai, cartes, origine: bluff.origine || 'banque' };
}

/**
 * Cartes de plan d'une salle, sans IA.
 * Plan A : où se trouve la réponse (adapté à ce que le visiteur a déjà reçu).
 * Plan B : une mauvaise réponse écartée.
 */
export function planLocal(salle, { parId, recus, plans }) {
  const q = salle.quiz;
  const indice = parId.get(q.indice) || null;
  let a;
  if (!indice) a = { texte: 'La réponse est dans l\'un des cartels de cette salle : cherchez son chiffre clé.', oeuvre: null };
  else if (recus.has(indice.id)) a = { texte: `Vous avez déjà la réponse en main : elle est dans le cartel « ${indice.titre} » (${indice.annee}), que vous avez reçu. Relisez son chiffre clé et son premier paragraphe.`, oeuvre: indice.id };
  else a = { texte: `La réponse dort dans un cartel que vous n'avez pas encore reçu : « ${indice.titre} » (${indice.annee}). Allez le lire avant de miser.`, oeuvre: indice.id };

  const prevu = plans?.[salle.id]?.b;
  const fausses = q.choix.map((_, i) => i).filter((i) => i !== q.bonne);
  let b;
  if (prevu && fausses.includes(prevu.ecarte) && texteValide(prevu.texte)) b = { ecarte: prevu.ecarte, texte: prevu.texte };
  else {
    const ecarte = tirer(fausses, aleatoire(`${salle.id}:planb`));
    b = { ecarte, texte: 'L\'homme de l\'intérieur est formel : cette réponse-là ne tient pas.' };
  }
  return { a, b, origine: 'banque' };
}

/**
 * Wildcard : le Voyageur affirme quelque chose sur une œuvre de la salle.
 * Une chance sur deux qu'il bluffe.
 */
export function jokerLocal(salle, { oeuvres, banque, faux = null, tirage = 0 }) {
  const rnd = aleatoire(`${salle.id}:joker:${tirage}`);
  const o = tirer(oeuvres, rnd);
  const vraie = rnd() < 0.5;
  if (vraie) {
    return { oeuvre: o.id, texte: tirer(vraisPour(o, banque), rnd), vraie: true, verite: null, origine: 'banque' };
  }
  const bluff = faux?.oeuvre === o.id ? faux : fauxPour(o, banque, Math.floor(rnd() * 2));
  return { oeuvre: o.id, texte: bluff.texte, vraie: false, verite: bluff.verite, origine: bluff.origine || 'banque' };
}

/** L'œuvre et le sens (vrai ou bluff) que tirera le Wildcard, pour savoir quoi demander à l'IA */
export function tirageJoker(salle, oeuvres, tirage = 0) {
  const rnd = aleatoire(`${salle.id}:joker:${tirage}`);
  const o = tirer(oeuvres, rnd);
  return { oeuvre: o, vraie: rnd() < 0.5 };
}
