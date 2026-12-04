/* =========================================================
   RELAIS — le Voyageur, guide facultatif
   Des sous-titres en bas d'écran, une étape à la fois.
   S'active ou se masque à tout moment ; reprend où on l'avait laissé.
   La même boîte sert aussi à une IA connectée (voir js/ia.js) :
   - un parcours sur mesure qu'elle compose ;
   - un message qu'elle adresse au visiteur.
   Une seule chose s'affiche à la fois : le message passe devant, puis rend la place.
   ========================================================= */

import { D } from '../donnees.js';
import { etat, majGuide } from '../etat.js';
import { annoncer } from '../outils.js';
import { majBoutonGuide } from './hud.js';

let app = null;
let boite, eEtape, eTexte, bPrec, bSuiv, bMasquer;

let mode = 'guide';          // 'guide' | 'parcours' | 'message'
let parcours = null;         // { titre, etapes: [{ oeuvre, titre, texte }], n }
let message = null;          // { texte, retour: 'guide' | 'parcours' | null }

const etapes = () => D.musee.guide;

export function initGuide(application) {
  app = application;
  boite = document.getElementById('guide');
  eEtape = document.getElementById('guide-etape');
  eTexte = document.getElementById('guide-texte');
  bPrec = document.getElementById('guide-prec');
  bSuiv = document.getElementById('guide-suiv');
  bMasquer = document.getElementById('guide-masquer');
  bPrec.addEventListener('click', () => precedent());
  bSuiv.addEventListener('click', () => suivant());
  bMasquer.addEventListener('click', () => masquer());
  boite.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); masquer(); } });
}

export const guideActif = () => etat().guide.actif;

function texteEtape(e) {
  if (e.texte) return e.texte;
  if (e.salle) return D.salleParId.get(e.salle)?.guide || '';
  return '';
}

function montrerBoite() {
  boite.hidden = false;
  boite.classList.toggle('guide-ia', mode !== 'guide');
  document.body.classList.add('guide-ouvert');
}

function cacherBoite() {
  boite.hidden = true;
  boite.classList.remove('guide-ia');
  document.body.classList.remove('guide-ouvert');
}

function afficher(n, { deplacer = true } = {}) {
  const liste = etapes();
  const e = liste[n];
  if (!e) return;
  mode = 'guide';
  montrerBoite();
  bPrec.hidden = false;
  bMasquer.textContent = 'Masquer le guide';
  eEtape.textContent = `Le Voyageur · ${n + 1}/${liste.length} · ${e.titre}`;
  eTexte.textContent = texteEtape(e);
  bPrec.disabled = n === 0;
  bSuiv.textContent = n >= liste.length - 1 ? 'Terminer' : 'Suivant →';
  if (deplacer) app.allerVersCible(e.cible, { parGuide: true });
}

export function allerEtape(n) {
  const max = etapes().length - 1;
  n = Math.max(0, Math.min(max, n));
  parcours = null;
  message = null;
  majGuide({ etape: n, actif: true });
  majBoutonGuide(true);
  afficher(n);
}

export function activerGuide({ depuisDebut = false } = {}) {
  parcours = null;
  message = null;
  const n = depuisDebut ? 0 : etat().guide.etape || 0;
  majGuide({ actif: true, etape: n });
  majBoutonGuide(true);
  afficher(n);
  annoncer('Guide du Voyageur activé.');
}

export function desactiverGuide() {
  const avait = mode;
  parcours = null;
  message = null;
  mode = 'guide';
  majGuide({ actif: false });
  majBoutonGuide(false);
  cacherBoite();
  annoncer(avait === 'parcours' ? 'Parcours terminé.' : 'Guide masqué. Vous pouvez le rappeler avec le bouton Guide.');
  app.surGuideMasque?.();
}

export function basculerGuide() {
  if ((guideActif() || mode !== 'guide') && !boite.hidden) desactiverGuide();
  else activerGuide();
}

/** Restaure l'affichage sans déplacer le visiteur (rechargement de page) */
export function restaurerGuide() {
  if (!guideActif()) return;
  majBoutonGuide(true);
  afficher(etat().guide.etape || 0, { deplacer: false });
}

/* ---------- Boutons : ils servent les trois modes ---------- */
function precedent() {
  if (mode === 'parcours') etapeParcours(parcours.n - 1);
  else if (mode === 'guide') allerEtape(etat().guide.etape - 1);
}

function suivant() {
  if (mode === 'message') { finMessage(); return; }
  if (mode === 'parcours') {
    if (parcours.n >= parcours.etapes.length - 1) { desactiverGuide(); return; }
    etapeParcours(parcours.n + 1);
    return;
  }
  const n = etat().guide.etape;
  if (n >= etapes().length - 1) { desactiverGuide(); return; }
  allerEtape(n + 1);
}

function masquer() {
  if (mode === 'message') finMessage();
  else desactiverGuide();
}

/* ---------- Parcours composé par une IA ---------- */
export function lancerParcours({ titre, etapes: liste }) {
  parcours = { titre, etapes: liste, n: 0 };
  message = null;
  majGuide({ actif: false });
  majBoutonGuide(true);
  etapeParcours(0);
  annoncer(`Parcours de votre IA : ${titre}, ${liste.length} étapes.`);
}

function etapeParcours(n, { deplacer = true } = {}) {
  if (!parcours) return;
  n = Math.max(0, Math.min(parcours.etapes.length - 1, n));
  parcours.n = n;
  const e = parcours.etapes[n];
  mode = 'parcours';
  montrerBoite();
  bPrec.hidden = false;
  bPrec.disabled = n === 0;
  bSuiv.textContent = n >= parcours.etapes.length - 1 ? 'Terminer' : 'Suivant →';
  bMasquer.textContent = 'Quitter le parcours';
  eEtape.textContent = `Parcours de votre IA · ${parcours.titre} · ${n + 1}/${parcours.etapes.length} · ${e.titre}`;
  eTexte.textContent = e.texte;
  if (deplacer) app.allerVersCible({ oeuvre: e.oeuvre });
}

/** Pour l'IA : avancer, reculer ou aller à une étape, quel que soit le mode affiché */
export function piloter(action, n) {
  if (action === 'masquer') { if (!boite.hidden) desactiverGuide(); return etatGuide(); }
  if (action === 'activer') { activerGuide(); return etatGuide(); }
  if (mode === 'message') finMessage();
  if (boite.hidden && !parcours) activerGuide();
  if (action === 'suivant') suivant();
  else if (action === 'precedent') precedent();
  else if (action === 'etape') { if (parcours) etapeParcours(n - 1); else allerEtape(n - 1); }
  return etatGuide();
}

export function etatGuide() {
  const total = mode === 'parcours' && parcours ? parcours.etapes.length : etapes().length;
  const n = mode === 'parcours' && parcours ? parcours.n : etat().guide.etape || 0;
  return {
    visible: !boite.hidden,
    mode: boite.hidden ? null : mode === 'parcours' ? 'parcours de l\'IA' : mode === 'message' ? 'message de l\'IA' : 'guide du Voyageur',
    etape: boite.hidden ? null : n + 1,
    total,
    titre: boite.hidden ? null : eEtape.textContent,
    texte: boite.hidden ? null : eTexte.textContent,
  };
}

/* ---------- Message d'une IA ---------- */
export function afficherMessageIA(texte) {
  const retour = mode === 'message' ? message?.retour : (!boite.hidden ? mode : null);
  message = { texte, retour };
  mode = 'message';
  montrerBoite();
  bPrec.hidden = true;
  bSuiv.textContent = 'Compris';
  bMasquer.textContent = 'Fermer';
  eEtape.textContent = 'Votre IA · par la voix du Voyageur';
  eTexte.textContent = texte;
}

function finMessage() {
  const retour = message?.retour;
  message = null;
  if (retour === 'parcours' && parcours) { etapeParcours(parcours.n, { deplacer: false }); return; }
  if (retour === 'guide' && guideActif()) { afficher(etat().guide.etape || 0, { deplacer: false }); return; }
  mode = 'guide';
  cacherBoite();
  if (!guideActif() && !parcours) majBoutonGuide(false);
}
