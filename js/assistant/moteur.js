/* =========================================================
   RELAIS — l'assistant : le chef d'orchestre
   Reçoit une demande de l'interface et la confie :
   - à l'IA du serveur (Claude) si elle est configurée : la clé reste
     sur le serveur, les actions s'exécutent ici, dans la page ;
   - sinon à la compréhension intégrée (comprehension.js), qui marche
     partout, même sur un simple hébergement statique.
   Puis exécute les actions et dit ce qui a été fait.
   La conversation est gardée pour l'onglet (sessionStorage).
   ========================================================= */

import { comprendre } from './comprehension.js';
import { initActions, executer, executerPourIA, confirmation, contextePage } from './actions.js';

const CLE = 'relais-assistant';
const MAX_HISTORIQUE = 80;

const S = {
  mode: 'local',          // 'ia' (Claude via le serveur) | 'local' (compréhension intégrée)
  raison: '',             // pourquoi l'IA du serveur n'est pas utilisée
  conversation: null,     // identifiant de la conversation côté serveur
  historique: [],         // [{ role: 'visiteur' | 'assistant', texte, choix?, action?, source? }]
  memoire: {},            // { proposition, candidats } : pour « oui », « la deuxième »…
  ouvert: false,
};

/* ---------- Mémoire de l'onglet ---------- */
function sauver() {
  // Les choix cliquables ne sont gardés que pour le dernier message : les anciens restent du texte
  const h = S.historique.slice(-MAX_HISTORIQUE).map((m, i, l) => (i < l.length - 1 && m.choix ? { ...m, choix: undefined } : m));
  try {
    sessionStorage.setItem(CLE, JSON.stringify({ conversation: S.conversation, historique: h, memoire: S.memoire, ouvert: S.ouvert }));
  } catch { /* stockage plein ou navigation privée : la conversation vit seulement en mémoire */ }
}

function restaurer() {
  try {
    const m = JSON.parse(sessionStorage.getItem(CLE) || 'null');
    if (!m || !Array.isArray(m.historique)) return;
    S.historique = m.historique.filter((x) => x && typeof x.texte === 'string' && (x.role === 'visiteur' || x.role === 'assistant'));
    S.conversation = typeof m.conversation === 'string' ? m.conversation : null;
    S.memoire = m.memoire && typeof m.memoire === 'object' ? m.memoire : {};
    S.ouvert = !!m.ouvert;
  } catch { /* mémoire illisible : on repart de zéro */ }
}

export const historique = () => S.historique;
export const etatMoteur = () => ({ mode: S.mode, raison: S.raison, ouvert: S.ouvert });
export function noterOuvert(ouvert) { S.ouvert = !!ouvert; sauver(); }

export function oublier() {
  S.historique = [];
  S.conversation = null;
  S.memoire = {};
  sauver();
}

export function ajouter(entree) {
  S.historique.push(entree);
  if (S.historique.length > MAX_HISTORIQUE) S.historique.splice(0, S.historique.length - MAX_HISTORIQUE);
  sauver();
  return entree;
}

/* ---------- Démarrage : y a-t-il une IA côté serveur ? ---------- */
export async function initMoteur(app) {
  initActions(app);
  restaurer();
  try {
    const r = await fetch('assistant/etat', { cache: 'no-store' });
    const d = r.ok && (r.headers.get('content-type') || '').includes('json') ? await r.json() : null;
    if (d?.ia) S.mode = 'ia';
    else S.raison = d?.raison || 'Site servi sans le serveur du musée.';
  } catch {
    S.raison = 'Site servi sans le serveur du musée.';
  }
  return etatMoteur();
}

/* =========================================================
   Traiter une demande
   ui : { ajouter(entree), occupe(texte | null) }
   ========================================================= */
export async function demander(texte, ui, { plan = null } = {}) {
  ajouter({ role: 'visiteur', texte });
  ui.ajouter(S.historique[S.historique.length - 1]);
  ui.occupe('L\'assistant réfléchit…');
  try {
    if (S.mode === 'ia' && !plan) {
      try {
        await viaServeur(texte, ui);
        return;
      } catch (e) {
        if (e.code === 'occupe') { repondre(ui, { texte: 'Je termine votre demande précédente : un instant, puis reposez votre question.' }); return; }
        if (e.code === 'indisponible') { S.mode = 'local'; S.raison = e.message; }
        if (e.actions) {   // des actions ont déjà eu lieu : ne pas les refaire une seconde fois
          repondre(ui, { texte: 'La liaison avec l\'IA s\'est interrompue en cours de route. Les actions déjà faites restent visibles ; dites-moi la suite.', action: 'echec' });
          return;
        }
        // L'IA ne répond pas : la compréhension intégrée prend le relais, sans perdre la demande
        ui.occupe('L\'assistant réfléchit…');
        await viaLocal(texte, null, ui, 'L\'IA du serveur ne répond pas pour le moment : je vous réponds avec ma compréhension intégrée.');
        return;
      }
    }
    await viaLocal(texte, plan, ui);
  } catch (e) {
    console.error(e);
    repondre(ui, { texte: 'Désolé, quelque chose s\'est mal passé. Pouvez-vous reformuler votre demande ?', action: 'echec' });
  } finally {
    ui.occupe(null);
  }
}

function repondre(ui, entree) {
  ui.ajouter(ajouter({ role: 'assistant', ...entree }));
}

/* ---------- Compréhension intégrée ---------- */
async function viaLocal(texte, planDirect, ui, avertissement = '') {
  let plan = planDirect || comprendre(texte, contextePage(), S.memoire);
  if (plan.demande) plan = comprendre(plan.demande, contextePage(), {});
  S.memoire = { proposition: plan.proposition || null, candidats: plan.choix || [] };
  const etapes = plan.etapes || [];

  if (!etapes.length) {
    repondre(ui, { texte: [avertissement, plan.texte].filter(Boolean).join('\n\n') || 'C\'est noté.', choix: plan.choix });
    return;
  }
  // Annoncer d'abord ce qui va se passer (un parcours, une demande d'accord…), puis agir
  if (plan.texte || avertissement) repondre(ui, { texte: [avertissement, plan.texte].filter(Boolean).join('\n\n') });
  ui.occupe('L\'assistant agit dans le musée…');
  const phrases = [];
  const apres = [];
  let echec = false;
  for (const e of etapes) {
    const r = await executer(e);
    phrases.push(confirmation(e, r));
    if (r.apres) apres.push(r.apres);
    if (!r.ok) { echec = true; break; }
  }
  repondre(ui, { texte: phrases.join('\n\n'), action: echec ? 'echec' : 'ok', choix: echec ? undefined : plan.choixApres });
  setTimeout(() => apres.forEach((f) => f()), 600);   // laisser lire la réponse avant un rechargement
}

/* ---------- IA du serveur ---------- */
async function poster(chemin, corps) {
  const r = await fetch(chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  let d = null;
  try { d = await r.json(); } catch { /* réponse vide ou HTML */ }
  if (!r.ok || !d) throw Object.assign(new Error(d?.message || d?.erreur || `HTTP ${r.status}`), { code: d?.code || 'reseau' });
  return d;
}

async function viaServeur(texte, ui) {
  const suivi = { actions: 0 };
  try {
    await boucleServeur(texte, ui, suivi);
  } catch (e) {
    e.actions = suivi.actions;
    throw e;
  }
}

async function boucleServeur(texte, ui, suivi) {
  let r = await poster('assistant/message', { conversation: S.conversation, texte, page: contextePage() });
  let actions = 0, echecs = 0;
  const apres = [];
  for (let tour = 0; tour < 80; tour++) {
    if (r.conversation) { S.conversation = r.conversation; sauver(); }
    if (r.type === 'erreur') throw Object.assign(new Error(r.message || 'Erreur'), { code: r.code });
    if (r.type === 'fin') {
      S.memoire = {};
      repondre(ui, { texte: r.texte || 'C\'est fait.', action: actions ? (echecs ? 'echec' : 'ok') : null, source: 'ia' });
      setTimeout(() => apres.forEach((f) => f()), 600);
      return;
    }
    if (r.type === 'texte') {
      repondre(ui, { texte: r.texte, source: 'ia' });
      ui.occupe('L\'assistant réfléchit…');
      r = await poster('assistant/suite', { conversation: S.conversation });
      continue;
    }
    if (r.type === 'commande') {
      ui.occupe('L\'assistant agit dans le musée…');
      const res = await executerPourIA(r.outil, r.args);
      actions++;
      suivi.actions = actions;
      if (!res.ok) echecs++;
      if (res.apres) apres.push(res.apres);
      ui.occupe('L\'assistant réfléchit…');
      r = await poster('assistant/suite', { conversation: S.conversation, id: r.id,
        reponse: res.ok ? { ok: true, resultat: res.resultat } : { ok: false, erreur: res.erreur } });
      continue;
    }
    // « attente » : l'IA réfléchit encore, on reprend la main
    r = await poster('assistant/suite', { conversation: S.conversation });
  }
  throw Object.assign(new Error('Trop d\'échanges pour une seule demande.'), { code: 'interne' });
}
