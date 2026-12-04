/* =========================================================
   RELAIS — le parvis : message du Voyageur et choix de visite
   ========================================================= */

import { D } from '../donnees.js';
import { etat, stats, jetons } from '../etat.js';
import { jetonSVG } from './table.js';
import { el, pluriel } from '../outils.js';

let app = null;

export function initAccueil(application) {
  app = application;
  document.getElementById('btn-entrer-guide').addEventListener('click', () => app.entrer({ guide: true }));
  document.getElementById('btn-entrer-libre').addEventListener('click', () => app.entrer({ guide: false }));
  document.getElementById('btn-accueil-ia').addEventListener('click', () => app.ouvrirFeuille('copilote'));
  const caseTexte = document.querySelector('#accueil [data-reglage="texteSeul"]');
  caseTexte.addEventListener('change', () => app.changerMode(caseTexte.checked ? 'texte' : '3d', { garderAccueil: true }));
}

export function montrerAccueil() {
  const I = D.musee.identite;
  const msg = document.getElementById('accueil-message');
  msg.replaceChildren(...I.accueil.map((l) => el('p', {}, l)), el('p', { class: 'signature' }, `${I.voyageur}, 2046`));
  const s = stats();
  const carte = document.querySelector('.accueil-carte');
  carte.querySelector('.accueil-reprise')?.remove();
  if (s.n > 0 || etat().dejaVenu) {
    if (s.n > 0) msg.after(el('p', { class: 'accueil-reprise' }, `Vous revenez : ${pluriel(s.n, 'savoir reçu', 'savoirs reçus')} sur ${s.total}, rang « ${s.actuel.nom} ». Tout est resté là où vous l'aviez laissé.`));
    document.querySelector('#btn-entrer-guide .choix-titre').textContent = 'Reprendre avec le Voyageur';
    document.querySelector('#btn-entrer-libre .choix-titre').textContent = 'Reprendre librement';
  }
  // L'invitation à la Table de Casse, sous le message du Voyageur
  carte.querySelector('.accueil-casse')?.remove();
  carte.querySelector('.accueil-choix').before(el('p', { class: 'accueil-casse' }, jetonSVG(22),
    el('span', {}, 'Une Table de Casse vous attend : ', el('b', {}, pluriel(jetons(), 'jeton')), ' pour démasquer les bluffs du Voyageur. Aucun argent réel. ',
      el('i', { lang: 'en' }, 'Are you in?'))));
  document.querySelector('#accueil [data-reglage="texteSeul"]').checked = app.mode === 'texte';
  const a = document.getElementById('accueil');
  clearTimeout(minuterieSortie);
  a.classList.remove('sortie');
  a.hidden = false;
  document.body.classList.add('accueil-ouvert');
  cadrerAccueil();
  requestAnimationFrame(() => document.getElementById('btn-entrer-guide').focus({ preventScroll: true }));
}

let minuterieSortie = 0;
/** anime : la carte s'efface (entrée dans le musée) au lieu de disparaître d'un coup */
export function cacherAccueil({ anime = false } = {}) {
  const a = document.getElementById('accueil');
  clearTimeout(minuterieSortie);
  document.body.classList.remove('accueil-ouvert');
  app?.musee?.decalerVue(0);
  if (anime && !a.hidden && !document.documentElement.classList.contains('calme')) {
    a.classList.add('sortie');
    minuterieSortie = setTimeout(() => { a.hidden = true; a.classList.remove('sortie'); }, 640);
    return;
  }
  a.classList.remove('sortie');
  a.hidden = true;
}

/** En 3D, l'entrée du musée se place dans la moitié droite, à côté du message */
export function cadrerAccueil() {
  if (!app?.musee || document.getElementById('accueil').hidden) return;
  app.musee.decalerVue(window.innerWidth > 720 ? -Math.round(window.innerWidth * 0.34) : 0);
}

export const accueilVisible = () => { const a = document.getElementById('accueil'); return !a.hidden && !a.classList.contains('sortie'); };
