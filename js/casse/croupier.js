/* =========================================================
   RELAIS — Table de Casse : le croupier
   Choisit d'où viennent les cartes, dans cet ordre :
     1. l'IA en direct, par la fonction serveur api/croupier (la clé n'est
        jamais dans le navigateur, et aucun texte libre ne lui est envoyé) ;
     2. le jeu préparé (banque relue, puis générateur procédural).
   La table ne se bloque jamais : délai maximal, coupe-circuit, et toute
   réponse de l'IA est validée avant d'être posée sur le tapis.
   ========================================================= */

import { D, oeuvresDe } from '../donnees.js';
import { composerMain, planLocal, jokerLocal, tirageJoker, vraisPour } from './repli.js';

const URL_API = 'api/croupier';
const DELAI_MS = 7000;
const ECHECS_MAX = 2;
const ABSENTE = new Set([404, 405, 501, 503]);   // pas de fonction serveur, ou pas de clé

let mode = 'inconnu';       // 'inconnu' | 'direct' | 'local'
let echecs = 0;
let modele = null;
const cache = new Map();    // clé de donne → promesse du contenu
const ecouteurs = new Set();

function passer(nouveau) {
  if (mode === nouveau) return;
  mode = nouveau;
  for (const f of ecouteurs) f(etatCroupier());
}

/** { mode: 'direct' | 'local' | 'inconnu', modele } : affiché à la table, en toute transparence */
export const etatCroupier = () => ({ mode, modele });
export const surCroupier = (f) => { ecouteurs.add(f); return () => ecouteurs.delete(f); };

/** Un appel à la fonction serveur. Renvoie l'objet reçu, ou null (la table passe alors au jeu préparé). */
async function demander(corps) {
  if (mode === 'local' || typeof fetch !== 'function') return null;
  const ctrl = new AbortController();
  const minuterie = setTimeout(() => ctrl.abort(), DELAI_MS);
  try {
    const r = await fetch(URL_API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(corps),
      signal: ctrl.signal,
    });
    const json = (r.headers.get('content-type') || '').includes('application/json');
    if (ABSENTE.has(r.status) || (r.ok && !json)) { passer('local'); return null; }
    if (!r.ok) throw new Error(`croupier ${r.status}`);
    const reponse = await r.json();
    echecs = 0;
    modele = typeof reponse.modele === 'string' ? reponse.modele : modele;
    passer('direct');
    return reponse;
  } catch {
    if (++echecs >= ECHECS_MAX) passer('local');
    return null;
  } finally {
    clearTimeout(minuterie);
  }
}

/* ---------- Validation de ce que l'IA renvoie ---------- */

const phrase = (t, max) => typeof t === 'string' && t.trim().length >= 12 && t.length <= max;
const propre = (t) => t.trim().replace(/\s+/g, ' ');

function bluffValide(f, o) {
  if (!f || !phrase(f.texte, 220) || !phrase(f.verite, 260)) return null;
  const texte = propre(f.texte);
  if (vraisPour(o, D.bluffs).some((v) => v.trim() === texte)) return null;   // un bluff ne peut pas être une carte vraie
  return { texte, verite: propre(f.verite), indice: phrase(f.indice, 160) ? propre(f.indice) : null, origine: 'ia', oeuvre: o.id };
}

function memo(cle, fabrique) {
  if (!cache.has(cle)) cache.set(cle, fabrique().catch((e) => { cache.delete(cle); throw e; }));
  return cache.get(cle);
}

/* ---------- Ce que la table demande ---------- */

/** Une main de bluff sur une œuvre : deux cartes vraies (toujours du musée), un bluff (IA ou banque) */
export function mainPour(o, { essai = 0, niveau = 2 } = {}) {
  return memo(`main:${o.id}:${essai}`, async () => {
    const r = await demander({ genre: 'bluff', oeuvre: o.id, niveau, essai });
    const faux = bluffValide(r?.bluff, o);
    return composerMain(o, { banque: D.bluffs, essai, faux });
  });
}

/** Plan A et Plan B d'une salle */
export function planPour(salle, { recus }) {
  return memo(`plan:${salle.id}`, async () => {
    const local = planLocal(salle, { parId: D.parId, recus, plans: D.casse?.plans });
    const idsSalle = oeuvresDe(salle.id).map((o) => o.id);
    const r = await demander({ genre: 'plan', salle: salle.id, recus: idsSalle.filter((id) => recus.has(id)) });
    const p = r?.plan;
    if (!p || !phrase(p.a, 320) || !phrase(p.b, 260)) return local;
    const fausses = salle.quiz.choix.map((_, i) => i).filter((i) => i !== salle.quiz.bonne);
    if (!fausses.includes(p.ecarte)) return local;
    return {
      a: { texte: propre(p.a), oeuvre: local.a.oeuvre },
      b: { ecarte: p.ecarte, texte: propre(p.b) },
      origine: 'ia',
    };
  });
}

/** Wildcard d'une salle : une affirmation du Voyageur, vraie ou fausse */
export function jokerPour(salle, { niveau = 2 } = {}) {
  return memo(`joker:${salle.id}`, async () => {
    const oeuvres = oeuvresDe(salle.id);
    const { oeuvre, vraie } = tirageJoker(salle, oeuvres);
    let faux = null;
    if (!vraie) {
      const r = await demander({ genre: 'bluff', oeuvre: oeuvre.id, niveau, essai: 9 });
      faux = bluffValide(r?.bluff, oeuvre);
    }
    return jokerLocal(salle, { oeuvres, banque: D.bluffs, faux });
  });
}

/** Oublie les donnes en mémoire (nouvelle visite) */
export function oublierDonnes() { cache.clear(); }
