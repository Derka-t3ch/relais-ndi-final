/* =========================================================
   RELAIS — l'IA du musée (défi 2)
   Une feuille de dialogue : le visiteur pose une question sur le musée.
   - Avec le serveur « defi 2/serveur.py » et une clé Claude : réponse de l'IA,
     cadrée par defi 2/PROMPT-COPILOTE.md et le contexte de visite.
   - Sinon : copilote hors ligne, qui répond seulement à partir des cartels.
   ========================================================= */

import { D, oeuvresDe, nomHorizon } from '../donnees.js';
import { stats } from '../etat.js';
import { el, annoncer } from '../outils.js';
import { panneauCourant } from './cartel.js';
import { repondre, actionsDe, oeuvreDeLaReponse } from './ia-reponses.js';
const MAX_HISTORIQUE = 6;
const LIGNES_VISIBLES = 6;   // au-delà, « Afficher la suite » : une réponse courte se lit mieux, à l'écran comme au lecteur d'écran

let app = null;
let dlg, fil, formulaire, champ, bouton, etatMode;
let historique = [];
let modeIA = null;          // null : pas encore vérifié ; true / false ensuite
let enCours = false;
// Mémoire de conversation : l'œuvre dont on vient de parler (« pourquoi ? », « et après ? »), oubliée si le cartel ouvert change
let sujet = null;
let oeuvreVueAvant = null;

export function initCopilote(application) {
  app = application;
  dlg = document.getElementById('dlg-copilote');
  fil = document.getElementById('copilote-fil');
  formulaire = document.getElementById('copilote-form');
  champ = document.getElementById('copilote-champ');
  bouton = document.getElementById('copilote-envoyer');
  etatMode = document.getElementById('copilote-mode');

  formulaire.addEventListener('submit', (e) => {
    e.preventDefault();
    envoyer(champ.value);
  });
  champ.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); envoyer(champ.value); }
  });
  document.getElementById('copilote-suggestions').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-question]');
    if (b) envoyer(b.dataset.question);
  });
  verifierIA();
}

/** Appelée à chaque ouverture : rafraîchit le contexte affiché et place le focus. */
export function remplirCopilote() {
  const ctx = contexte();
  const ici = document.getElementById('copilote-ici');
  ici.textContent = ctx.oeuvre ? `Vous regardez : ${ctx.oeuvre.titre}` : ctx.lieu ? `Vous êtes : ${ctx.lieu}` : '';
  // Les questions toutes faites suivent le contexte : « Expliquer cette œuvre » seulement si un cartel est ouvert
  document.getElementById('sugg-oeuvre').hidden = !ctx.oeuvre;
  document.getElementById('sugg-debut').hidden = Boolean(ctx.oeuvre);
  if (!fil.children.length) {
    ajouterBulle('assistant', 'Bienvenue au musée Relais ! Posez-moi une question sur une œuvre, une salle ou votre visite. Je peux aussi vous conseiller la salle qui vous correspond.');
  }
  setTimeout(() => champ.focus(), 30);
}

/* ---------- Contexte de visite transmis au copilote ---------- */
function nomLieu(id) {
  if (!id || id === 'accueil') return null;
  return D.salleParId.get(id)?.nom || D.musee.lieux[id]?.nom || null;
}

/** L'œuvre que le visiteur regarde : panneau ouvert en 3D, ou adresse #/salle/x/oeuvre en mode texte. */
function oeuvreCourante() {
  const p = panneauCourant();
  if (p?.type === 'oeuvre') return D.parId.get(p.id) || null;
  const [, type, , id] = location.hash.replace(/^#\/?/, '/').split('/');
  return type === 'salle' && id ? D.parId.get(decodeURIComponent(id)) || null : null;
}

function contexte() {
  const o = oeuvreCourante();
  const salleId = o?.salle || (D.salleParId.has(app.lieu) ? app.lieu : null);
  const s = salleId ? D.salleParId.get(salleId) : null;
  const st = stats();
  return {
    lieu: nomLieu(salleId || app.lieu),
    oeuvre: o ? {
      titre: o.titre, annee: o.annee,
      horizon: `${nomHorizon(o.horizon).nom}, ${nomHorizon(o.horizon).periode}`,
      chapo: o.chapo, chiffre: `${o.chiffre.valeur} ${o.chiffre.legende}`,
      pourquoi: o.pourquoi, transmission: o.transmission, approfondir: o.approfondir,
      sources: o.sources.map((x) => x.label),
    } : null,
    salle: s ? { nom: s.nom, sous: s.sous, question: s.question, oeuvres: oeuvresDe(s.id).map((x) => `${x.titre} (${x.annee})`) } : null,
    progression: { n: st.n, total: st.total, rang: st.actuel.nom, sceaux: st.sceaux },
  };
}

/** Pose une question comme si le visiteur l'avait tapée (liens de test du jury). */
export const poserQuestion = (texte) => envoyer(texte);

/* ---------- Envoi ---------- */
async function envoyer(texte) {
  texte = (texte || '').trim().slice(0, 600);
  if (!texte || enCours) return;
  champ.value = '';
  ajouterBulle('user', texte);
  historique.push({ role: 'user', texte });
  occupe(true);

  const vue = oeuvreCourante();
  if (vue !== oeuvreVueAvant) { sujet = null; oeuvreVueAvant = vue; }
  const ctxVisite = { oeuvreOuverte: vue, lieu: app.lieu, sujet };

  const ia = modeIA !== false ? await demanderIA() : { reponse: null, raison: null };
  let reponse = ia.reponse;
  let origine = ORIGINES.claude;
  let actions;
  if (reponse === null) {
    const hl = repondre(texte, ctxVisite);
    reponse = hl.texte;
    actions = hl.actions;
    origine = ORIGINES[ia.raison] || ORIGINES.cartels;
  } else {
    actions = actionsDe(reponse, ctxVisite);
  }
  sujet = oeuvreDeLaReponse(reponse);

  historique.push({ role: 'assistant', texte: reponse });
  historique = historique.slice(-MAX_HISTORIQUE);
  const { lu } = ajouterBulle('assistant', reponse, origine, actions);
  annoncer(`${lu.replace(/\*\*/g, '')} ${origine}`);
  occupe(false);
  champ.focus();
}

/** D'où vient chaque réponse : affiché sous la bulle et lu par le lecteur d'écran. */
const ORIGINES = {
  claude: "Réponse de l'IA Claude, à partir des cartels : elle peut se tromper.",
  cartels: 'Réponse tirée des cartels du musée, sans IA (mode hors ligne).',
  limite: "Limite d'appels IA atteinte : réponse tirée des cartels, sans IA. Réessayez dans une minute.",
};

/** Renvoie { reponse, raison } : reponse vaut null si l'IA n'a pas répondu (raison : 'limite' ou null). */
async function demanderIA() {
  try {
    const r = await fetch('api/copilote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ historique, contexte: contexte() }),
    });
    if (!r.ok) {
      if (r.status !== 400 && r.status !== 429) majMode(false);
      return { reponse: null, raison: r.status === 429 ? 'limite' : null };
    }
    const d = await r.json();
    majMode(true);
    return { reponse: d.reponse || null, raison: null };
  } catch {
    majMode(false);
    return { reponse: null, raison: null };
  }
}

async function verifierIA() {
  try {
    const r = await fetch('api/copilote', { cache: 'no-store' });
    majMode(r.ok && (await r.json()).ia === true);
  } catch {
    majMode(false);
  }
}

function majMode(ia) {
  modeIA = ia;
  etatMode.textContent = ia ? 'Claude' : 'Hors ligne · cartels';
  etatMode.title = ia
    ? 'Réponses générées par Claude, cadrées par le contenu du musée.'
    : 'Réponses tirées directement des cartels du musée, sans IA.';
}

function occupe(oui) {
  enCours = oui;
  bouton.disabled = oui;
  fil.setAttribute('aria-busy', String(oui));
  document.getElementById('copilote-attente').hidden = !oui;
}

/** Le **gras** des réponses (noms de salles) devient <strong> ; le reste reste du texte brut, jamais du HTML. */
function formater(texte) {
  return texte.split(/\*\*([^*\n]+)\*\*/).map((morceau, i) => (i % 2 ? el('strong', {}, morceau) : morceau));
}

/** Un bouton sous la réponse : y aller (le musée y conduit), ouvrir le plan, ou la page sur le copilote. */
function boutonAction(action) {
  const b = el('button', { type: 'button', class: 'bouton copilote-action' }, action.label);
  b.addEventListener('click', () => {
    if (action.type === 'aller') {
      dlg.close();
      if (location.hash === action.hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
      else location.hash = action.hash;
    } else if (action.type === 'feuille') app.ouvrirFeuille(action.nom);
    else if (action.type === 'lien') location.href = action.href;
  });
  return b;
}

let numeroBulle = 0;
function ajouterBulle(role, texte, origine = null, actions = []) {
  const qui = role === 'user' ? 'Vous' : 'IA';
  const lignes = texte.split('\n');
  const longue = role === 'assistant' && lignes.length > LIGNES_VISIBLES + 2;
  const debut = longue ? lignes.slice(0, LIGNES_VISIBLES).join('\n') : texte;
  const corps = el('p', {}, ...(role === 'user' ? [texte] : formater(debut)));
  const extras = [];
  if (longue) {
    const id = `copilote-suite-${++numeroBulle}`;
    const suite = el('p', { id, hidden: '' }, ...formater(lignes.slice(LIGNES_VISIBLES).join('\n')));
    const bouton = el('button', { type: 'button', class: 'copilote-suite', 'aria-expanded': 'false', 'aria-controls': id }, `Afficher la suite (${lignes.length - LIGNES_VISIBLES} lignes)`);
    bouton.addEventListener('click', () => {
      const ouvert = suite.hidden;
      suite.hidden = !ouvert;
      bouton.setAttribute('aria-expanded', String(ouvert));
      bouton.textContent = ouvert ? 'Masquer la suite' : `Afficher la suite (${lignes.length - LIGNES_VISIBLES} lignes)`;
    });
    extras.push(suite, bouton);
  }
  if (actions.length) extras.push(el('div', { class: 'copilote-actions' }, ...actions.map(boutonAction)));
  const bulle = el('li', { class: `copilote-bulle copilote-${role}` },
    el('p', { class: 'copilote-qui' }, qui, el('span', { class: 'visuellement-cache' }, ' :')),
    corps, ...extras,
    ...(origine ? [el('p', { class: 'copilote-origine' }, origine)] : []));
  fil.append(bulle);
  // Une longue réponse se lit depuis son début, pas depuis sa dernière ligne
  fil.scrollTop = role === 'assistant' ? bulle.offsetTop - fil.offsetTop - 8 : fil.scrollHeight;
  const boutons = actions.map((x) => x.label).join(', ');
  return { lu: `${debut}${longue ? ' Suite disponible : bouton « Afficher la suite ».' : ''}${boutons ? ` Boutons : ${boutons}.` : ''}` };
}
