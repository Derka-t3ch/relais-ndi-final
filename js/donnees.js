/* =========================================================
   RELAIS — chargement et index des contenus
   Les textes vivent dans data/*.json : on les modifie sans toucher au code.
   ========================================================= */

export const D = {
  musee: null,
  oeuvres: [],
  parId: new Map(),
  salles: [],
  salleParId: new Map(),
  defis: null,
  casse: null,       // règles et répliques de la Table de Casse
  bluffs: null,      // banque de bluffs relue, par œuvre
  total: 0,
};

async function lireJSON(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`Lecture impossible : ${url} (${r.status})`);
  return r.json();
}

export async function chargerDonnees() {
  // La Table de Casse est facultative : sans ses fichiers, elle joue avec ses règles par défaut.
  const [musee, oeuvres, defis, casse, bluffs] = await Promise.all([
    lireJSON('data/musee.json'),
    lireJSON('data/oeuvres.json'),
    lireJSON('data/defis.json').catch(() => ({ equipe: [], defis: [] })),
    lireJSON('data/casse.json').catch(() => null),
    lireJSON('data/bluffs.json').catch(() => null),
  ]);
  D.musee = musee;
  D.defis = defis;
  D.casse = casse;
  D.bluffs = bluffs;
  D.salles = musee.salles;
  D.salles.forEach((s) => D.salleParId.set(s.id, s));

  D.oeuvres = oeuvres.oeuvres.map((o, i) => ({ ...o, ordre: i, horizon: horizonDe(o.annee) }));
  D.oeuvres.forEach((o) => D.parId.set(o.id, o));
  // Numéro dans la salle (cartel n° 1 à 6)
  for (const s of D.salles) oeuvresDe(s.id).forEach((o, i) => { o.rang = i + 1; });
  D.total = D.oeuvres.length;
  return D;
}

export const horizonDe = (annee) => (annee <= 2026 ? 1 : 2);
export const oeuvresDe = (salleId) => D.oeuvres.filter((o) => o.salle === salleId);
export const salleDe = (oeuvreId) => D.salleParId.get(D.parId.get(oeuvreId)?.salle);
export const nomHorizon = (h) => D.musee.horizons.find((x) => x.id === h);
export const pole = (id) => D.musee.poles.find((p) => p.id === id);

/** Œuvre suivante / précédente dans l'ordre du parcours (boucle) */
export function voisine(oeuvreId, sens = 1) {
  const o = D.parId.get(oeuvreId);
  if (!o) return D.oeuvres[0];
  return D.oeuvres[(o.ordre + sens + D.total) % D.total];
}

/** Nom lisible d'un lieu ou d'une salle */
export function nomLieu(id) {
  if (!id) return '';
  if (D.salleParId.has(id)) return D.salleParId.get(id).nom;
  return D.musee.lieux[id]?.nom || id;
}

/** Texte lu à voix haute pour un cartel */
export function texteOral(o) {
  return [
    `${o.titre}. ${o.annee}.`,
    o.chapo,
    `${o.chiffre.valeur} : ${o.chiffre.legende}.`,
    o.pourquoi,
    `Ce que le Voyageur transmet : ${o.transmission}`,
  ].join(' ');
}
