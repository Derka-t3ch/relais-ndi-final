/* =========================================================
   RELAIS — la couche Ocean's Eleven (2001)
   Des clins d'œil discrets, jamais sur le chemin de la visite :
     · le Heist Log, carnet des références débloquées en jouant ;
     · l'équipe (rôle du joueur) et le mode High Roller ;
     · la porte qui n'existe pas (404 — Vault Not Found) ;
     · le bouton des sons, coupés par défaut.
   Les références sont des hommages : aucun extrait, aucune image du film.
   Les titres anglais portent lang="en" pour les lecteurs d'écran.
   ========================================================= */

import {
  etat, surChangement, debloquerRef, refDebloquee, nbAuthentifies, profil, highRoller,
  choisirProfil, basculerHighRoller, majReglages, regles,
} from '../etat.js';
import { PROFILS, HIGH_ROLLER_MAX } from '../casse/moteur.js';
import { el, svg, annoncer } from '../outils.js';
import { activerSons, sonsActifs, sonsDisponibles, jouer } from '../sons.js';

let app = null;

/* ---------- Le catalogue des onze références ---------- */

export const REFERENCES = Object.freeze([
  { id: 'in-or-out', titre: 'Are you in or are you out?', fr: 'Vous en êtes, ou pas ?', quand: 'Accepter la première donne du Voyageur', clin: 'La question posée à chaque recrue, avant le moindre détail du plan.' },
  { id: 'rusty-bluff', titre: 'The Rusty Bluff', fr: 'Le bluff de Rusty', quand: 'Démasquer un premier bluff', clin: 'Rusty gagne sa vie en apprenant le poker à des vedettes qui ne savent pas bluffer.' },
  { id: 'house-wins', titre: 'The house always wins', fr: 'La maison gagne toujours', quand: 'Perdre une première mise', clin: '« … sauf si, quand la main parfaite arrive, vous misez gros. » La devise de la table en est l\'écho.' },
  { id: 'inside-man', titre: 'The Inside Man', fr: 'L\'homme de l\'intérieur', quand: 'Retourner un Plan B', clin: 'Un complice glissé parmi les croupiers du casino.' },
  { id: 'pinch', titre: 'The Pinch', fr: 'Le coupe-circuit', quand: 'Bien lire un Wildcard', clin: 'L\'appareil qui plonge toute la ville dans le noir, le temps d\'un coup.' },
  { id: 'bellagio-vault', titre: 'The Bellagio Vault', fr: 'Le coffre du Bellagio', quand: 'Réussir un coup avec mise au pupitre', clin: 'Le coffre réputé inviolable. Ici, chaque pupitre en garde un.' },
  { id: 'crew', titre: 'The Crew', fr: 'L\'équipe', quand: 'Choisir son rôle dans l\'équipe', clin: 'Chacun son talent : le cerveau, le bras droit, le jeune prodige…' },
  { id: 'high-roller', titre: 'Danny\'s High Roller', fr: 'Le flambeur', quand: 'Passer en mode High Roller', clin: 'Miser gros au bon moment : la seule façon de faire perdre la maison.' },
  { id: 'vault-not-found', titre: '404 — Vault Not Found', fr: 'Coffre introuvable', quand: 'Pousser une porte qui n\'existe pas', clin: 'Le coffre filmé n\'était qu\'un décor : rien n\'était là où on le croyait.' },
  { id: 'eleven', titre: 'Ocean\'s Eleven', fr: 'L\'équipe des Onze', quand: 'Authentifier onze savoirs', clin: 'Onze talents, un seul plan : l\'équipe est au complet.' },
  { id: 'clair-de-lune', titre: 'Clair de Lune', fr: 'Clair de lune', quand: 'Graver sa transmission finale', clin: 'Devant les fontaines, l\'équipe se sépare sans un mot, sur Debussy.' },
]);

const parId = new Map(REFERENCES.map((r) => [r.id, r]));

/** Les onze places de l'équipe : chaque savoir authentifié en recrute une */
export const EQUIPE = Object.freeze([
  'Le Cerveau', 'Le Bras droit', 'Le Jeune Prodige', 'L\'Artificier', 'L\'Homme de l\'intérieur',
  'Le Financier', 'Le Mécano', 'Le Pilote', 'L\'Acrobate', 'Le Spécialiste', 'Le Vieux Renard',
]);

/**
 * Quelles références un événement de l'état débloque (fonction pure, testée).
 * `ctx` : { authentifies, final } lus au moment de l'événement.
 */
export function refsPour(type, d = {}, ctx = {}) {
  const ids = [];
  if (type === 'casse') {
    const coup = 'mise' in d && 'salle' in d;
    const joker = 'salle' in d && 'juste' in d && !('mise' in d);
    if (d.trouve === true) ids.push('rusty-bluff');
    if (d.mise > 0 && d.delta < 0) ids.push('house-wins');
    if (d.carte === 'b') ids.push('inside-man');
    if (joker && d.juste) ids.push('pinch');
    if (coup && d.juste && d.mise > 0) ids.push('bellagio-vault');
  }
  if (type === 'profil') {
    if (d.profil) ids.push('crew');
    if (d.highRoller === true) ids.push('high-roller');
  }
  if (type === 'final' && ctx.final) ids.push('clair-de-lune');
  if ((ctx.authentifies ?? 0) >= 11) ids.push('eleven');
  return ids;
}

/** Débloque une référence et la signale discrètement (bandeau des jalons + petit son) */
export function signalerRef(id) {
  const r = parId.get(id);
  if (!r || !debloquerRef(id)) return;
  jouer('reference');
  app?.signalerRef?.(r);
  document.querySelector('#heist-log .heist-log')?.replaceWith(blocHeistLog());
}

export function initHeist(application) {
  app = application;
  // Après les célébrations de l'événement lui-même : la référence arrive en second
  surChangement((type, d) => {
    if (type === 'ref' || type === 'reglages' || type === 'guide') return;
    const ids = refsPour(type, d, { authentifies: nbAuthentifies(), final: etat().final });
    if (ids.length) queueMicrotask(() => ids.forEach(signalerRef));
  });
  initBoutonSons();
}

/* ---------- Le bouton des sons (bandeau) ---------- */

const ICONE_SON = '<path d="M3 7.5h3l4-3.5v12l-4-3.5H3z" fill="currentColor"/>';
const ONDES = '<path d="M13 7.2a4 4 0 010 5.6M15.4 5a7 7 0 010 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>';
const BARRE = '<path d="M13 7.5l5 5M18 7.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>';

function initBoutonSons() {
  const b = document.getElementById('btn-sons');
  if (!b) return;
  if (!sonsDisponibles()) { b.hidden = true; return; }
  const maj = () => {
    const on = sonsActifs();
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('title', on ? 'Sons de la table : activés (cliquer pour couper)' : 'Sons de la table : coupés (cliquer pour activer)');
    b.replaceChildren(svg(ICONE_SON + (on ? ONDES : BARRE), 20, 20), el('span', {}, on ? 'Sons' : 'Muet'));
  };
  // Choix mémorisé, mais le contexte audio n'est créé qu'au premier geste
  const voulu = !!etat().reglages.sons;
  if (voulu) {
    const reveil = () => { if (etat().reglages.sons) { activerSons(true); maj(); } };
    window.addEventListener('pointerdown', reveil, { once: true, capture: true });
    window.addEventListener('keydown', reveil, { once: true, capture: true });
  }
  maj();
  b.addEventListener('click', () => {
    const on = activerSons(!sonsActifs());
    majReglages({ sons: on });
    maj();
    if (on) jouer('jeton');
    annoncer(on ? 'Sons de la table activés.' : 'Sons de la table coupés.');
  });
}

/* ---------- Blocs de la feuille « Table de Casse » ---------- */

/** Rôle dans l'équipe et mode High Roller */
export function blocEquipe({ surChange } = {}) {
  const actuel = profil();
  const nom = 'profil-equipe';
  const options = [
    ...Object.entries(PROFILS).map(([id, p]) => ({ id, nom: p.nom, clin: p.clin, effet: p.effet })),
    { id: '', nom: 'Sans rôle', clin: null, effet: 'Les règles de base, sans avantage.' },
  ];
  const groupe = el('fieldset', { class: 'equipe-roles' },
    el('legend', { class: 'table-etiquette' }, 'Votre rôle dans l\'équipe'),
    options.map((o) => {
      const input = el('input', { type: 'radio', name: nom, value: o.id, id: `${nom}-${o.id || 'aucun'}`, checked: (actuel || '') === o.id });
      input.addEventListener('change', () => {
        if (!input.checked) return;
        choisirProfil(o.id || null);
        jouer('jeton');
        annoncer(o.id ? `Rôle choisi : ${o.nom}. ${o.effet}` : 'Sans rôle : règles de base.');
        surChange?.(input.id);
      });
      return el('label', { class: 'role' }, input,
        el('span', { class: 'role-corps' },
          el('b', {}, o.nom, o.clin ? el('i', { lang: 'en' }, ` · ${o.clin}`) : null),
          el('small', {}, o.effet)));
    }));

  const R = regles();
  const hr = el('input', { type: 'checkbox', id: 'high-roller', checked: highRoller() });
  hr.addEventListener('change', () => {
    basculerHighRoller(hr.checked);
    jouer(hr.checked ? 'gagne' : 'jeton');
    annoncer(hr.checked ? `Mode High Roller : mises jusqu'à ${HIGH_ROLLER_MAX} jetons, tapis compris.` : `Mode normal : mises de 1 à ${regles().miseMax} jetons.`);
    surChange?.('high-roller');
  });
  const modeHR = el('div', { class: 'high-roller' },
    el('label', { class: 'interrupteur' }, hr,
      el('span', {}, el('b', { lang: 'en' }, 'Danny\'s High Roller'), ' · mode All-In')),
    el('p', { class: 'table-note' }, highRoller()
      ? `Activé : vous pouvez miser jusqu'à ${R.miseMax} jetons, ou pousser tout votre tapis. La cote reste équitable : on gagne plus, on perd plus.`
      : `Les mises montent jusqu'à ${HIGH_ROLLER_MAX} jetons, avec un jeton « Tapis ». La cote reste la même : seule la taille du pari change.`));

  return el('div', { class: 'equipe' }, groupe, modeHR);
}

/** Les Onze : une place recrutée par savoir authentifié */
export function blocOnze(nAuth, onze) {
  const n = Math.min(nAuth, onze);
  return el('div', { class: 'onze' },
    el('ol', { class: 'equipe-onze', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': onze, 'aria-valuenow': n, 'aria-label': `L'équipe des Onze : ${n} ${n > 1 ? 'recrues' : 'recrue'} sur ${onze}` },
      EQUIPE.slice(0, onze).map((role, i) => el('li', { class: i < n ? 'recrue' : '', title: i < n ? role : 'Place à pourvoir', 'aria-hidden': 'true' },
        el('span', { class: 'onze-n' }, String(i + 1)), el('span', { class: 'onze-role' }, i < n ? role : '?')))),
    el('p', { class: 'table-note' }, n >= onze
      ? 'L\'équipe des Onze est au complet.'
      : `Chaque savoir authentifié recrute un membre de l'équipe. Prochaine recrue : ${EQUIPE[n] || 'au complet'}.`));
}

/** Le Heist Log : la liste des références, débloquées ou encore secrètes */
export function blocHeistLog() {
  const debloquees = etat().casse.refs.map((r) => r.id).filter((id) => parId.has(id));
  const items = REFERENCES.map((r, i) => {
    const ok = refDebloquee(r.id);
    return el('li', { class: ok ? 'ok' : 'secret' },
      el('span', { class: 'log-n', 'aria-hidden': 'true' }, String(i + 1).padStart(2, '0')),
      ok
        ? el('span', { class: 'log-corps' },
          el('b', { lang: 'en' }, r.titre), el('span', { class: 'log-fr' }, ` · ${r.fr}`),
          el('small', {}, r.clin))
        : el('span', { class: 'log-corps' },
          el('b', {}, 'Référence scellée'),
          el('small', {}, `Indice : ${r.quand.charAt(0).toLowerCase()}${r.quand.slice(1)}.`)));
  });
  return el('div', { class: 'heist-log' },
    el('p', { class: 'table-note' }, `${debloquees.length}/${REFERENCES.length} références au film Ocean's Eleven (2001) débloquées pendant la visite.`),
    el('ol', { class: 'log' }, items));
}

/* ---------- La porte qui n'existe pas ---------- */

/** Contenu de la page 404 (panneau 3D ou visite en texte) */
export function blocIntrouvable(chemin, { niveau = 'h1', idTitre = null, surRetour } = {}) {
  queueMicrotask(() => signalerRef('vault-not-found'));
  return el('div', { class: 'introuvable' },
    el('p', { class: 'introuvable-code', 'aria-hidden': 'true' }, '404'),
    el(niveau, { id: idTitre, class: 'introuvable-titre' }, el('span', { lang: 'en' }, 'Vault Not Found'), el('small', {}, 'Table fermée')),
    el('p', { class: 'cartel-chapo' }, chemin
      ? `L'adresse « ${chemin} » ne mène à aucune salle. Le coffre que vous cherchiez n'était qu'un décor.`
      : 'Cette porte ne mène à aucune salle. Le coffre que vous cherchiez n\'était qu\'un décor.'),
    el('p', {}, 'Le Voyageur, lui, n\'a pas bougé : le hall et la Table de Casse vous attendent.'),
    el('div', { class: 'table-actions' },
      el('a', { class: 'bouton signal', href: '#/hall', onclick: surRetour || null }, 'Retour au hall'),
      el('button', { type: 'button', class: 'bouton', 'data-ouvre': 'plan' }, 'Ouvrir le plan')));
}
