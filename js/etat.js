/* =========================================================
   RELAIS — état de la visite et progression de la transmission
   Tout reste dans le navigateur (localStorage), rien n'est envoyé.
   ========================================================= */

import { D, oeuvresDe, horizonDe } from './donnees.js';
import { fusionRegles, appliquerProfil, PROFILS, gainCoup, borner } from './casse/moteur.js';
import { pariValide, gainRoue, CASES } from './salon/roue.js';

const CLE = 'relais-v2';

const REGLAGES_DEFAUT = {
  taille: 'normal',          // normal | grand | tres-grand
  contraste: false,
  mouvementReduit: null,     // null = suivre la préférence système
  texteSeul: false,
  qualite: 'auto',           // auto | haute | econome
  sensibilite: 1,
  police: 'musee',           // musee | lisible (Atkinson Hyperlegible)
  espacement: false,         // espacement du texte (WCAG 1.4.12)
  vueAssise: false,          // regard à 1,24 m au lieu de 1,62 m
  lectureAuto: false,        // lire le cartel à voix haute dès son ouverture
  sons: false,               // effets sonores de la table : coupés par défaut
};

/* La Table de Casse : jetons sans valeur marchande, gagnés et misés pendant la visite */
function casseVierge() {
  return {
    jetons: null,            // null = pas encore distribués (les règles arrivent avec les données)
    record: 0,               // plus haut solde atteint
    mains: {},               // oeuvreId → { essais, ok } : bluffs du Voyageur
    salles: {},              // salleId → { a, b, w, coup } : cartes de plan retournées, coup joué
    bilan: { bluffsOk: 0, bluffsKo: 0, coupsOk: 0, coupsKo: 0 },
    journal: [],             // derniers mouvements { n, motif, ref, t }
    profil: null,            // rôle dans l'équipe : cerveau | stratege | prodige
    highRoller: false,       // mode High Roller : mises jusqu'à tapis
    refs: [],                // Heist Log : références débloquées { id, t }
    // Salon Souterrain : mains jouées contre les automates, paris de la roue, Plans B, préférences
    salon: { mains: 0, ok: 0, ko: 0, roues: 0, rouesGagnees: 0, plansB: 0, prefs: { holoAuto: false, holoMasque: false, rapide: false } },
  };
}

function vierge() {
  return {
    version: 2,
    transmis: [],            // ids, dans l'ordre de réception
    sceaux: {},              // salleId → true
    reponseAgora: '',
    echos: [],               // "de>vers"
    jalons: [],              // ids obtenus
    final: null,             // { savoirs: [3 ids], message, date }
    guide: { actif: false, etape: 0 },
    dejaVenu: false,
    casse: casseVierge(),
    reglages: { ...REGLAGES_DEFAUT },
  };
}

let S = vierge();
const ecouteurs = new Set();

export function chargerEtat() {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE) || 'null');
    if (brut && brut.version === 2) {
      const c = brut.casse || {};
      S = {
        ...vierge(), ...brut,
        reglages: { ...REGLAGES_DEFAUT, ...(brut.reglages || {}) },
        guide: { ...vierge().guide, ...(brut.guide || {}) },
        casse: { ...casseVierge(), ...c, bilan: { ...casseVierge().bilan, ...(c.bilan || {}) }, salon: { ...casseVierge().salon, ...(c.salon || {}) } },
      };
      // Nettoyage : ids inconnus (contenu modifié entre deux visites)
      S.transmis = S.transmis.filter((id) => D.parId.has(id));
      for (const id of Object.keys(S.casse.mains)) if (!D.parId.has(id)) delete S.casse.mains[id];
      for (const id of Object.keys(S.casse.salles)) if (!D.salleParId.has(id)) delete S.casse.salles[id];
      if (!Array.isArray(S.casse.refs)) S.casse.refs = [];
      if (S.casse.profil && !PROFILS[S.casse.profil]) S.casse.profil = null;
    }
  } catch { S = vierge(); }
  distribuer();
  return S;
}

/** Première donne : le solde de départ, une seule fois */
function distribuer() {
  const c = S.casse;
  if (typeof c.jetons === 'number' && c.jetons >= 0) return;
  c.jetons = regles().depart;
  c.record = c.jetons;
}

function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(S)); } catch { /* navigation privée : on continue sans sauvegarde */ }
}

function notifier(type, detail = {}) {
  sauver();
  for (const f of ecouteurs) f(type, detail);
}

export const etat = () => S;
export const surChangement = (f) => { ecouteurs.add(f); return () => ecouteurs.delete(f); };

/* ---------- Lecture ---------- */
export const estTransmis = (id) => S.transmis.includes(id);
export const ensembleTransmis = () => new Set(S.transmis);
export const estScelle = (salle) => !!S.sceaux[salle];

/* Table de Casse */
export const regles = () => appliquerProfil(fusionRegles(D.casse?.regles), { profil: S.casse.profil, highRoller: S.casse.highRoller });
export const casse = () => S.casse;
export const jetons = () => S.casse.jetons ?? 0;
export const estAuthentifie = (id) => !!S.casse.mains[id]?.ok;
export const nbAuthentifies = () => Object.values(S.casse.mains).filter((m) => m.ok).length;
export const tableSalle = (id) => S.casse.salles[id] || {};
export const profil = () => S.casse.profil;
export const highRoller = () => !!S.casse.highRoller;
export const refDebloquee = (id) => S.casse.refs.some((r) => r.id === id);

export function rangPour(n) {
  const rangs = D.musee.rangs;
  let actuel = rangs[0], suivant = null;
  for (const r of rangs) { if (n >= r.n) actuel = r; else { suivant = r; break; } }
  return { actuel, suivant };
}

export function stats() {
  const n = S.transmis.length;
  const parHorizon = { 1: { n: 0, total: 0 }, 2: { n: 0, total: 0 } };
  for (const o of D.oeuvres) {
    parHorizon[o.horizon].total++;
    if (estTransmis(o.id)) parHorizon[o.horizon].n++;
  }
  const parSalle = {};
  for (const s of D.salles) {
    const liste = oeuvresDe(s.id);
    parSalle[s.id] = { n: liste.filter((o) => estTransmis(o.id)).length, total: liste.length, sceau: estScelle(s.id) };
  }
  const cles = D.oeuvres.filter((o) => o.cle);
  return {
    n, total: D.total, parHorizon, parSalle,
    cles: { n: cles.filter((o) => estTransmis(o.id)).length, total: cles.length },
    sceaux: Object.keys(S.sceaux).length,
    ...rangPour(n),
  };
}

/* ---------- Jalons ---------- */
function jalonAtteint(j) {
  switch (j.type) {
    case 'nb': return S.transmis.length >= j.n;
    case 'rives':
      return D.salles.some((s) => {
        const recus = oeuvresDe(s.id).filter((o) => estTransmis(o.id));
        return recus.some((o) => o.horizon === 1) && recus.some((o) => o.horizon === 2);
      });
    case 'sceaux': return j.salles.every((s) => estScelle(s));
    case 'cles': return D.oeuvres.filter((o) => o.cle).every((o) => estTransmis(o.id));
    case 'echos': return S.echos.length >= j.n;
    case 'horizon': return D.oeuvres.filter((o) => o.horizon === j.h).every((o) => estTransmis(o.id));
    case 'final': return !!S.final;
    case 'authentifies': return nbAuthentifies() >= j.n;
    case 'coup': return Object.values(S.casse.salles).some((t) => t.coup?.juste && t.coup.mise > 0);
    case 'jetons': return S.casse.record >= j.n;
    default: return false;
  }
}

function verifierJalons() {
  const nouveaux = [];
  for (const j of D.musee.jalons) {
    if (!S.jalons.includes(j.id) && jalonAtteint(j)) { S.jalons.push(j.id); nouveaux.push(j); }
  }
  return nouveaux;
}

/* ---------- Actions ---------- */
export function transmettre(id) {
  if (!D.parId.has(id) || estTransmis(id)) return null;
  const avant = rangPour(S.transmis.length).actuel;
  S.transmis.push(id);
  const apres = rangPour(S.transmis.length).actuel;
  const R = regles();
  const gain = D.parId.get(id).cle ? R.cle : R.savoir;
  mouvement(gain, 'savoir', id);
  const jalons = verifierJalons();
  const detail = { id, jalons, jetons: gain, nouveauRang: apres.n !== avant.n ? apres : null };
  notifier('transmis', detail);
  return detail;
}

/** Scelle une salle (bonne réponse au pupitre, ou réponse libre pour l'Agora) */
export function sceller(salle, reponse = '') {
  if (salle === 'agora') S.reponseAgora = String(reponse).slice(0, 280);
  if (estScelle(salle)) { notifier('sceau', { salle, jalons: [] }); return { salle, jalons: [] }; }
  S.sceaux[salle] = true;
  const jalons = verifierJalons();
  notifier('sceau', { salle, jalons });
  return { salle, jalons };
}

/** Le visiteur a suivi un écho d'une œuvre à une autre */
export function suivreEcho(de, vers) {
  const cle = `${de}>${vers}`;
  if (S.echos.includes(cle)) return [];
  S.echos.push(cle);
  mouvement(regles().echo, 'echo', vers);
  const jalons = verifierJalons();
  notifier('echo', { de, vers, jalons });
  return jalons;
}

export function graverFinal(savoirs, message) {
  S.final = { savoirs: savoirs.slice(0, 3), message: String(message).slice(0, 180), date: new Date().toISOString() };
  const jalons = verifierJalons();
  notifier('final', { jalons });
  return jalons;
}

export function effacerFinal() {
  S.final = null;
  S.jalons = S.jalons.filter((j) => j !== 'temoin');
  notifier('final', { jalons: [] });
}

export function majGuide(partiel) {
  S.guide = { ...S.guide, ...partiel };
  notifier('guide', S.guide);
}

export function majReglages(partiel) {
  S.reglages = { ...S.reglages, ...partiel };
  notifier('reglages', S.reglages);
}

export function marquerVenu() {
  if (S.dejaVenu) return;
  S.dejaVenu = true;
  sauver();
}

export function recommencer() {
  const reglages = S.reglages;
  S = vierge();
  S.reglages = reglages;
  distribuer();
  notifier('reinit');
}

/* ---------- L'équipe et le Heist Log ---------- */

/** Choisit un rôle dans l'équipe (ou aucun, avec null) */
export function choisirProfil(id) {
  const p = id && PROFILS[id] ? id : null;
  if (S.casse.profil === p) return false;
  S.casse.profil = p;
  notifier('profil', { profil: p });
  return true;
}

export function basculerHighRoller(on) {
  S.casse.highRoller = !!on;
  notifier('profil', { highRoller: S.casse.highRoller });
  return S.casse.highRoller;
}

/** Ajoute une référence au Heist Log. Renvoie true la première fois seulement. */
export function debloquerRef(id) {
  if (!id || refDebloquee(id)) return false;
  S.casse.refs.push({ id, t: Date.now() });
  notifier('ref', { id });
  return true;
}

/* ---------- Table de Casse : mouvements de jetons ---------- */

const JOURNAL_MAX = 12;

function mouvement(n, motif, ref = null) {
  if (!n) return;
  const c = S.casse;
  c.jetons = Math.max(0, c.jetons + n);
  c.record = Math.max(c.record, c.jetons);
  c.journal.unshift({ n, motif, ref, t: Date.now() });
  if (c.journal.length > JOURNAL_MAX) c.journal.length = JOURNAL_MAX;
}

/** Personne ne quitte la table : à zéro après une perte, la maison offre un jeton */
function courtoisie() {
  if (S.casse.jetons > 0) return 0;
  const n = regles().courtoisie;
  mouvement(n, 'courtoisie');
  return n;
}

/** L'état du salon, complété si une ancienne sauvegarde n'a pas tous les champs */
function salonEtat() {
  const c = S.casse;
  const s = c.salon || (c.salon = casseVierge().salon);
  for (const [k, v] of Object.entries(casseVierge().salon)) if (!(k in s)) s[k] = v;
  s.prefs = { ...casseVierge().salon.prefs, ...(s.prefs || {}) };
  return s;
}

const miseValide = (mise) => borner(Math.floor(Number(mise) || 0), 0, Math.min(regles().miseMax, S.casse.jetons));

/**
 * Règle une main de bluff sur une œuvre : `trouve` si le visiteur a désigné la carte fausse.
 * Sans mise (sécurité), une bonne réponse rapporte le gain fixe ; avec mise, la cote équitable.
 */
export function reglerBluff(id, mise, trouve, nbCartes = 3) {
  if (!D.parId.has(id) || estAuthentifie(id)) return null;
  const c = S.casse;
  const m = c.mains[id] || (c.mains[id] = { essais: 0, ok: false });
  mise = miseValide(mise);
  m.essais++;
  let delta;
  if (trouve) { m.ok = true; c.bilan.bluffsOk++; delta = mise > 0 ? gainCoup(mise, nbCartes) : regles().securite; }
  else { c.bilan.bluffsKo++; delta = -mise; }
  mouvement(delta, 'bluff', id);
  const offert = trouve ? 0 : courtoisie();
  const detail = { id, trouve: !!trouve, mise, delta, offert, jalons: verifierJalons() };
  notifier('casse', detail);
  return detail;
}

/** Retourne une carte de plan (a, b ou w) : paie son prix et garde son contenu. null si le solde ne suffit pas. */
export function retournerPlan(salle, carte, contenu) {
  if (!D.salleParId.has(salle)) return null;
  const c = S.casse;
  const t = c.salles[salle] || (c.salles[salle] = {});
  if (t[carte]) return t[carte];
  const prix = regles().plans[carte] ?? 0;
  if (c.jetons < prix) return null;
  mouvement(-prix, 'plan', salle);
  t[carte] = contenu;
  notifier('casse', { salle, carte, delta: -prix, jalons: [] });
  return contenu;
}

/** Wildcard : le visiteur dit si le Voyageur bluffe */
export function reglerJoker(salle, juste) {
  const w = S.casse.salles[salle]?.w;
  if (!w || w.joue) return null;
  w.joue = true;
  w.juste = !!juste;
  const delta = juste ? regles().joker : 0;
  mouvement(delta, 'joker', salle);
  const detail = { salle, juste: !!juste, delta, jalons: verifierJalons() };
  notifier('casse', detail);
  return detail;
}

/** Le coup du pupitre : seule la première réponse compte, avec ou sans mise */
export function reglerCoup(salle, { mise, nbChoix, juste }) {
  if (!D.salleParId.has(salle)) return null;
  const c = S.casse;
  const t = c.salles[salle] || (c.salles[salle] = {});
  if (t.coup) return null;
  mise = miseValide(mise);
  const delta = juste ? (mise > 0 ? gainCoup(mise, nbChoix) : regles().securite) : -mise;
  t.coup = { mise, nbChoix, juste: !!juste, delta };
  if (mise > 0) { if (juste) c.bilan.coupsOk++; else c.bilan.coupsKo++; }
  mouvement(delta, 'coup', salle);
  const offert = juste ? 0 : courtoisie();
  const detail = { salle, mise, juste: !!juste, delta, offert, jalons: verifierJalons() };
  notifier('casse', detail);
  return detail;
}

/**
 * Le Salon Souterrain : une main de bluff jouée contre les automates.
 * Mêmes jetons, même cote équitable et même courtoisie que la Table de Casse ;
 * la main n'authentifie pas le savoir (c'est le rôle du cartel).
 */
export function reglerSalon({ mise, trouve, oeuvre = null, nbCartes = 3, bonus = 0, roue = null }) {
  const c = S.casse;
  const s = salonEtat();
  mise = miseValide(mise);
  s.mains++;
  if (trouve) s.ok++; else s.ko++;
  // les cartes : même règle que le bluff des cartels (cote juste, sécurité sans mise), plus la prime de relance
  const prime = trouve ? Math.max(0, Math.min(3, Math.floor(Number(bonus) || 0))) : 0;
  const deltaCartes = (trouve ? (mise > 0 ? gainCoup(mise, nbCartes) : regles().securite) : -mise) + prime;
  mouvement(deltaCartes, 'salon', D.parId.has(oeuvre) ? oeuvre : null);
  // la roue du Sablier : pari de côté, cote juste, le 0 rend la mise
  let detailRoue = null;
  if (roue && pariValide(roue.pari) && Number.isInteger(roue.numero) && roue.numero >= 0 && roue.numero < CASES) {
    const m = borner(Math.floor(Number(roue.mise) || 0), 0, Math.min(regles().miseMax, c.jetons));
    const d = gainRoue(roue.pari, m, roue.numero);
    mouvement(d, 'roue');
    s.roues++;
    if (d > 0) s.rouesGagnees++;
    detailRoue = { numero: roue.numero, mise: m, delta: d };
  }
  const delta = deltaCartes + (detailRoue?.delta || 0);
  const offert = c.jetons > 0 || delta >= 0 ? 0 : courtoisie();
  const detail = { salon: true, id: oeuvre, trouve: !!trouve, mise, delta, prime, roue: detailRoue, offert, jalons: verifierJalons() };
  notifier('casse', detail);
  return detail;
}

/** Plan B du salon : l'homme de l'intérieur écarte une carte vraie. Renvoie le prix payé, ou null. */
export function payerPlanSalon() {
  const prix = regles().plans.b ?? 2;
  if (S.casse.jetons < prix) return null;
  const s = salonEtat();
  mouvement(-prix, 'plan');
  s.plansB++;
  notifier('casse', { salon: true, carte: 'b', delta: -prix, jalons: [] });
  return prix;
}

/** Préférences du salon (hologramme des règles) : lues et enregistrées avec la visite */
export const prefsSalon = () => ({ ...salonEtat().prefs });
export function reglerPrefsSalon(p = {}) {
  const s = salonEtat();
  if ('holoAuto' in p) s.prefs.holoAuto = !!p.holoAuto;
  if ('holoMasque' in p) s.prefs.holoMasque = !!p.holoMasque;
  if ('rapide' in p) s.prefs.rapide = !!p.rapide;
  sauver();
  return { ...s.prefs };
}

export { horizonDe };
