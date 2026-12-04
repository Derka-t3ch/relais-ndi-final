/* =========================================================
   RELAIS — interface de la liaison avec une IA
   Le bouton « IA », la feuille qui montre le code de la visite,
   le fil des actions de l'IA, et la demande d'accord pour les actions sensibles.
   Principe : le visiteur voit tout ce que fait l'IA et garde la main.
   ========================================================= */

import { el, annoncer, copier } from '../outils.js';
import { signaler } from './hud.js';

let app = null;
let actions = {};
const S = { statut: 'inactif', code: null, client: null, enLigne: true, serveur: true };
// Adresse du relais lancé en local par « python3 serveur/relais_mcp.py »
const RELAIS_LOCAL = 'http://127.0.0.1:8000';
const journal = [];
let minuterieActivite = 0;

const ICONE = '<rect x="3.5" y="6" width="13" height="10" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="11" r="1.3" fill="currentColor"/><circle cx="12" cy="11" r="1.3" fill="currentColor"/><path d="M10 6V3.2M10 3.2h0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="10" cy="2.6" r="1.1" fill="currentColor"/>';

export function initInterfaceIA(application, fonctions) {
  app = application;
  actions = fonctions;
  const b = document.getElementById('btn-ia');
  b.querySelector('svg').innerHTML = ICONE;
  b.addEventListener('click', () => { remplirFeuille(); app.ouvrirFeuille('ia'); });
}

export function montrerBouton() {
  document.getElementById('btn-ia').hidden = false;
}

/** Page servie sans le relais (simple serveur de fichiers) : la feuille dira comment le lancer */
export function sansServeur() {
  S.serveur = false;
  const b = document.getElementById('btn-ia');
  b.classList.add('sans-serveur');
  b.setAttribute('aria-label', 'Visiter avec une IA : serveur du musée non lancé, voir comment faire');
}

/** Le relais tourne-t-il sur ce poste ? (requête opaque : on apprend seulement s'il répond) */
async function relaisLocalRepond() {
  if (!/^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname)) return false;
  const arret = new AbortController();
  const minuterie = setTimeout(() => arret.abort(), 1500);
  try {
    await fetch(`${RELAIS_LOCAL}/sante`, { mode: 'no-cors', cache: 'no-store', signal: arret.signal });
    return true;
  } catch { return false; } finally { clearTimeout(minuterie); }
}

function feuilleSansServeur(parts) {
  const lien = `${RELAIS_LOCAL}/?ia`;
  const commande = 'python3 serveur/relais_mcp.py';
  const verif = el('p', { class: 'ia-statut hors-ligne', role: 'status' },
    'Cette page est servie sans le serveur du musée (Live Server, fichier ouvert directement ou hébergement statique) : une IA ne peut pas encore vous rejoindre.');
  const msg = el('span', { role: 'status', class: 'etiquette' });
  parts.push(verif);
  parts.push(bloc('Pour activer la visite avec une IA',
    el('ol', { class: 'ia-etapes' },
      el('li', {}, 'Dans un terminal, à la racine du projet :',
        el('div', { class: 'ia-url' }, el('code', {}, commande),
          el('button', { type: 'button', class: 'bouton petit', onclick: async () => { msg.textContent = (await copier(commande)) ? 'Commande copiée' : 'Copie impossible'; } }, 'Copier'),
          msg)),
      el('li', {}, 'Ouvrez le musée servi par ce serveur (la visite s\'ouvre à une IA dès l\'arrivée) :',
        el('div', { class: 'ia-url' }, el('a', { class: 'bouton signal', href: lien }, 'Ouvrir le musée avec l\'IA'), el('code', {}, lien))))));
  relaisLocalRepond().then((ok) => {
    if (!ok || !verif.isConnected) return;
    verif.className = 'ia-statut attente';
    verif.textContent = 'Le serveur du musée tourne déjà sur ce poste : ouvrez simplement le musée avec le bouton ci-dessous.';
  });
}

/* ---------- État de la liaison ---------- */
export function majEtat(partiel) {
  Object.assign(S, partiel);
  const b = document.getElementById('btn-ia');
  b.classList.toggle('attente', S.statut === 'attente');
  b.classList.toggle('liee', S.statut === 'liee');
  b.classList.toggle('hors-ligne', S.statut === 'hors-ligne' || (S.statut !== 'inactif' && !S.enLigne));
  b.setAttribute('aria-label', S.statut === 'liee'
    ? `${S.client?.nom || 'Une IA'} est connectée à votre visite : voir ses actions ou couper la liaison`
    : S.statut === 'attente' ? `Visite ouverte à une IA, code ${S.code} : afficher le code` : 'Visiter avec une IA');
  if (document.getElementById('dlg-ia')?.open) remplirFeuille();
}

/** Événement « liaison » envoyé par le serveur */
export function liaison(d) {
  if (d.etat === 'liee') {
    majEtat({ statut: 'liee', client: d.client || null });
    if (!d.reprise) signaler('Liaison IA', `${d.client?.nom || 'Une IA'} a rejoint votre visite`);
  } else if (d.etat === 'deliee') {
    const avant = S.statut === 'liee';
    majEtat({ statut: S.code ? 'attente' : 'inactif', client: null });
    if (avant) signaler('Liaison IA', d.raison || 'L\'IA a quitté votre visite');
  }
}

/* ---------- Fil des actions ---------- */
export function activite(texte, auteur = null) {
  const nom = auteur || S.client?.nom || 'Votre IA';
  const zone = document.getElementById('ia-activite');
  zone.replaceChildren(el('b', {}, nom), el('span', {}, texte));
  zone.hidden = false;
  zone.classList.remove('entre'); void zone.offsetWidth; zone.classList.add('entre');
  annoncer(`${nom} ${texte}`);
  clearTimeout(minuterieActivite);
  minuterieActivite = setTimeout(() => { zone.hidden = true; }, 4200);
}

export function journaliser(texte, reussi = true) {
  journal.unshift({ t: new Date(), texte, reussi });
  journal.length = Math.min(journal.length, 12);
  if (document.getElementById('dlg-ia')?.open) remplirFeuille();
}

/** Petit éclair quand l'IA prend une photo : le visiteur sait qu'on regarde par ses yeux */
export function flash() {
  const f = document.getElementById('ia-flash');
  f.classList.remove('actif'); void f.offsetWidth; f.classList.add('actif');
}

/* ---------- La feuille ---------- */
function bloc(titre, ...contenu) {
  return el('section', { class: 'ia-bloc' }, el('h3', {}, titre), ...contenu);
}

export function remplirFeuille() {
  const corps = document.getElementById('ia-corps');
  const parts = [el('p', { class: 'ia-intro' },
    'Un assistant IA (Claude, ChatGPT, Copilot, Cursor, un modèle local…) peut visiter le musée avec vous : vous y conduire, ',
    'vous montrer une œuvre, voir ce que vous voyez, vous composer un parcours. Vous voyez chacune de ses actions et vous gardez la main.')];

  if (!S.serveur) {
    feuilleSansServeur(parts);
  } else if (S.statut === 'inactif' || (!S.code && S.statut === 'hors-ligne')) {
    parts.push(el('button', { type: 'button', class: 'bouton signal', onclick: () => actions.activer() }, 'Ouvrir ma visite à une IA'));
    if (S.statut === 'hors-ligne') parts.push(el('p', { class: 'ia-statut hors-ligne' }, 'Le serveur du musée ne répond pas pour l\'instant. Nouvel essai automatique.'));
  } else {
    const code = S.code || '…';
    const msg = el('span', { role: 'status', class: 'etiquette' });
    parts.push(el('div', { class: 'ia-code' },
      el('span', { class: 'etiquette' }, 'Code de votre visite'),
      el('strong', { class: 'ia-code-valeur' }, code),
      el('p', { class: 'ia-phrase' }, `Dites à votre assistant : « Rejoins ma visite du musée Relais, code ${code}. »`),
      el('div', { class: 'ia-actions' },
        el('button', { type: 'button', class: 'bouton petit', onclick: async () => { msg.textContent = (await copier(code.replace(/\s/g, ''))) ? 'Code copié' : 'Copie impossible'; } }, 'Copier le code'),
        msg)));
    const etat = !S.enLigne ? ['hors-ligne', 'Connexion au serveur perdue : reconnexion en cours…']
      : S.statut === 'liee' ? ['liee', `${S.client?.nom || 'Une IA'} est connectée à votre visite${S.client?.droits === 'lecture' ? ' (lecture seule : elle regarde, sans agir)' : ''}.`]
        : ['attente', 'En attente d\'une IA. Le code ne sert qu\'à cette visite, dans cet onglet.'];
    parts.push(el('p', { class: `ia-statut ${etat[0]}` }, etat[1]));
    parts.push(el('div', { class: 'ia-actions' },
      el('button', { type: 'button', class: 'bouton', onclick: () => actions.nouveauCode() }, 'Nouveau code'),
      el('button', { type: 'button', class: 'bouton', onclick: () => actions.couper() }, S.statut === 'liee' ? 'Couper la liaison' : 'Fermer la liaison'),
      el('small', {}, '« Nouveau code » déconnecte l\'IA actuelle.')));
  }

  if (journal.length) {
    parts.push(bloc('Ce que l\'IA a fait', el('ol', { class: 'ia-journal' }, journal.map((j) => el('li', { class: j.reussi ? '' : 'echec' },
      el('time', { datetime: j.t.toISOString() }, j.t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })),
      el('span', {}, j.texte))))));
  }

  parts.push(bloc('Ce qu\'elle ne fera jamais sans vous', el('ul', { class: 'ia-garanties' },
    el('li', {}, 'Effacer votre progression, graver votre transmission ou écrire en votre nom à l\'Agora : une fenêtre vous demande votre accord, et seul un vrai clic l\'accepte.'),
    el('li', {}, 'Vous envoyer un lien : ses messages sont du texte brut, les liens sont retirés.'),
    el('li', {}, 'Rejoindre une autre visite que la vôtre : il lui faut ce code, que vous pouvez changer à tout moment.'))));

  const url = `${S.serveur ? location.origin : RELAIS_LOCAL}/mcp`;
  const msgUrl = el('span', { role: 'status', class: 'etiquette' });
  parts.push(bloc('Brancher votre assistant',
    el('p', {}, 'Ajoutez ce serveur MCP dans votre assistant (la marche à suivre et le jeton sont dans le README du projet) :'),
    el('div', { class: 'ia-url' }, el('code', {}, url),
      el('button', { type: 'button', class: 'bouton petit', onclick: async () => { msgUrl.textContent = (await copier(url)) ? 'Adresse copiée' : 'Copie impossible'; } }, 'Copier'),
      msgUrl)));

  corps.replaceChildren(...parts);
}

/* ---------- Demande d'accord ---------- */
const DELAI_ACCORD = 60;

/**
 * Affiche une demande d'accord. Seul un clic réel (event.isTrusted) l'accepte :
 * un script, même injecté, ne peut pas cliquer à la place du visiteur.
 */
export function demanderConfirmation({ titre, texte, liste, citation, action = 'Autoriser', danger = false, avertissement }) {
  return new Promise((resolve) => {
    const d = document.getElementById('dlg-ia-confirmer');
    if (d.open) { resolve({ accepte: false, raison: 'une autre demande attend déjà le visiteur' }); return; }
    for (const autre of document.querySelectorAll('dialog.feuille[open]')) autre.close();
    document.getElementById('ia-confirmer-titre').textContent = titre;
    const corps = document.getElementById('ia-confirmer-corps');
    const delai = el('p', { class: 'confirmer-delai' });
    const refuser = el('button', { type: 'button', class: 'bouton' }, 'Refuser');
    const accepter = el('button', { type: 'button', class: danger ? 'bouton signal' : 'bouton primaire' }, action);
    corps.replaceChildren(
      el('p', { class: 'etiquette' }, `Demande de ${S.client?.nom || 'votre IA'}`),
      texte ? el('p', {}, texte) : '',
      liste?.length ? el('ol', {}, liste.map((x) => el('li', {}, x))) : '',
      citation !== undefined ? el('blockquote', { class: 'confirmer-citation' }, citation) : '',
      avertissement ? el('p', { class: 'confirmer-avertissement' }, avertissement) : '',
      el('div', { class: 'confirmer-actions' }, refuser, accepter),
      delai);

    let reste = DELAI_ACCORD, fini = false;
    const majDelai = () => { delai.textContent = `Sans réponse, refus automatique dans ${reste} s.`; };
    majDelai();
    const minuteur = setInterval(() => { reste--; majDelai(); if (reste <= 0) fin(false, 'pas de réponse du visiteur'); }, 1000);
    const surFermeture = () => fin(false, 'fenêtre fermée par le visiteur');
    function fin(accepte, raison) {
      if (fini) return;
      fini = true;
      clearInterval(minuteur);
      d.removeEventListener('close', surFermeture);
      if (d.open) d.close();
      journaliser(`${titre} : ${accepte ? 'accepté' : 'refusé'}`, true);
      resolve({ accepte, raison });
    }
    accepter.addEventListener('click', (e) => { if (e.isTrusted) fin(true); });
    refuser.addEventListener('click', () => fin(false, 'refusé par le visiteur'));
    d.addEventListener('close', surFermeture);
    d.showModal();
    app.musee?.pause();
    refuser.focus();
    annoncer(`${titre}. Accepter ou refuser.`);
  });
}
