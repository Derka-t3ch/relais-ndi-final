/* =========================================================
   RELAIS — Le Salon Souterrain : la Roue du Sablier
   Le pari de côté du salon, joué sur le cylindre central (37 cases,
   de 0 à 36). Fonctions pures, testées.

   La cote est juste, comme à la Table de Casse : au hasard, l'espérance
   de gain est nulle. Pour cela, le 0 (le Sablier d'or) ne fait pas
   gagner la maison : il rend la mise. Exemple, « Rouge » : 18 cases
   gagnent (+mise), 18 perdent (−mise), 1 rend la mise → espérance 0.
   ========================================================= */

export const CASES = 37;

/** Cases rouges (convention usuelle des tables numérotées de 1 à 36) */
export const ROUGES = Object.freeze(new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]));

export const couleur = (n) => (n === 0 ? 'or' : ROUGES.has(n) ? 'rouge' : 'noir');

/**
 * Les paris de la roue. `cases` : combien de numéros gagnent (sur 36, le 0 rend la mise).
 * Cote équitable « x contre 1 » = 36 / cases − 1.
 */
export const PARIS = Object.freeze({
  rouge: Object.freeze({ nom: 'Rouge', court: 'ROUGE', cases: 18 }),
  noir: Object.freeze({ nom: 'Noir', court: 'NOIR', cases: 18 }),
  pair: Object.freeze({ nom: 'Pair', court: 'PAIR', cases: 18 }),
  impair: Object.freeze({ nom: 'Impair', court: 'IMPAIR', cases: 18 }),
  zone1: Object.freeze({ nom: 'Zone 1 à 12', court: '1–12', cases: 12 }),
  zone2: Object.freeze({ nom: 'Zone 13 à 24', court: '13–24', cases: 12 }),
  zone3: Object.freeze({ nom: 'Zone 25 à 36', court: '25–36', cases: 12 }),
  plein: Object.freeze({ nom: 'Numéro plein', court: 'PLEIN', cases: 1 }),
});

export const TYPES_PARIS = Object.freeze(Object.keys(PARIS));

/** Cote équitable d'un pari (1 pour une chance simple, 2 pour une zone, 35 pour un numéro) */
export const coteRoue = (type) => (PARIS[type] ? 36 / PARIS[type].cases - 1 : 0);

/** Un pari est-il bien formé ? { type, numero? } */
export function pariValide(p) {
  if (!p || !PARIS[p.type]) return false;
  if (p.type === 'plein') return Number.isInteger(p.numero) && p.numero >= 1 && p.numero <= 36;
  return true;
}

/** Le numéro n fait-il gagner le pari ? (le 0 ne fait gagner personne : il rend la mise) */
export function gagnant(p, n) {
  if (!pariValide(p) || n === 0) return false;
  switch (p.type) {
    case 'rouge': return ROUGES.has(n);
    case 'noir': return !ROUGES.has(n);
    case 'pair': return n % 2 === 0;
    case 'impair': return n % 2 === 1;
    case 'zone1': return n <= 12;
    case 'zone2': return n >= 13 && n <= 24;
    case 'zone3': return n >= 25;
    case 'plein': return n === p.numero;
    default: return false;
  }
}

/** Gain net d'un pari de mise `mise` quand la roue s'arrête sur n */
export function gainRoue(p, mise, n) {
  const m = Math.max(0, Math.floor(Number(mise) || 0));
  if (!m || !pariValide(p) || n === 0) return 0;
  return gagnant(p, n) ? m * coteRoue(p.type) : -m;
}

/** Un tirage de la roue : entier de 0 à 36 */
export const tirage = (rnd = Math.random) => Math.min(CASES - 1, Math.floor(rnd() * CASES));

/** Libellé d'un pari : « Rouge », « Numéro 17 »… */
export const nomPari = (p) => (!pariValide(p) ? 'Aucun' : p.type === 'plein' ? `Numéro ${p.numero}` : PARIS[p.type].nom);

/** Description d'un numéro : « 17 · rouge · impair · zone 13 à 24 » */
export function decrireNumero(n) {
  if (n === 0) return '0 · le Sablier d\'or : la roue rend les mises';
  const zone = n <= 12 ? '1 à 12' : n <= 24 ? '13 à 24' : '25 à 36';
  return `${n} · ${couleur(n)} · ${n % 2 ? 'impair' : 'pair'} · zone ${zone}`;
}
