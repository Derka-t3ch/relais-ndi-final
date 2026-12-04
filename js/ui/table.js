/* =========================================================
   RELAIS — la Table de Casse
   Trois moments de jeu, greffés sur le parcours du musée :
     · le bluff du Voyageur, dans chaque cartel (trois cartes, une ment) ;
     · le coup du pupitre (chances affichées, sécurité ou mise, cartes de plan) ;
     · la feuille « Table de Casse » (solde, prochain coup, butin, croupier).
   Les mêmes blocs servent au panneau 3D et à la visite en texte.
   Aucun argent réel : les jetons ne s'achètent pas et ne valent rien ailleurs.
   ========================================================= */

import { D, oeuvresDe } from '../donnees.js';
import {
  regles, casse, jetons, surChangement, estTransmis, estScelle, estAuthentifie, nbAuthentifies,
  tableSalle, reglerBluff, retournerPlan, reglerJoker, reglerCoup,
} from '../etat.js';
import { el, svg, pluriel, annoncer } from '../outils.js';
import { cote, gainCoup, esperance, lecture, conseil, niveauPour, graine, pourcent, signe } from '../casse/moteur.js';
import { mainPour, planPour, jokerPour, etatCroupier, surCroupier, oublierDonnes } from '../casse/croupier.js';
import { jouer as son } from '../sons.js';
import { signalerRef, blocEquipe, blocOnze, blocHeistLog } from './heist.js';
import { invitationSalon } from '../salon/salon.js';

let app = null;
let compteur = 0;

const DEVISE = 'L\'Oubli gagne toujours. Sauf si on a un plan.';
const ENSEIGNES = ['♠', '♥', '♦'];
const NB_CARTES = 3;

const REPLIQUES = {
  donne: ['Ma mémoire flanche. Deux de ces cartes disent vrai, la troisième ment.'],
  gagne: ['Bien vu. Ce savoir-là, l\'Oubli ne l\'aura pas.'],
  perd: ['Raté. La maison ramasse, mais la vérité reste sur la table.'],
  courtoisie: 'Plus un jeton ? La maison vous en offre un : ici, personne ne quitte la table.',
};

const CONSEILS = {
  coup: 'Le croupier vous voit gagnant : le coup se tente.',
  ouvert: 'Coup jouable. Une carte de plan peut faire pencher la cote.',
  securite: 'Cote défavorable : jouez la sécurité, ou retournez une carte.',
};

// Les clins d'œil anglais (Ocean's Eleven, 2001) restent des sous-titres : le jeu se lit en français
const PLANS = [
  { lettre: 'a', index: 'A', titre: 'Plan A', sous: 'Le repérage', clin: 'Casing the joint' },
  { lettre: 'b', index: 'B', titre: 'Plan B', sous: 'L\'homme de l\'intérieur', clin: 'The Inside Man' },
  { lettre: 'w', index: '★', titre: 'Wildcard', sous: 'Le Voyageur parle', clin: 'The Pinch' },
];

const CLINS = { bluff: 'The Rusty Bluff', coup: 'The Bellagio Vault', invite: 'Are you in or are you out?' };

export function initTable(application) {
  app = application;
  dernierSolde = jetons();
  surChangement((type) => {
    if (type === 'reinit') oublierDonnes();
    if (type !== 'reglages' && type !== 'guide' && type !== 'ref') majSoldes();
  });
}

/* ---------- Petits éléments ---------- */

const nJetons = (n) => pluriel(Math.abs(n), 'jeton');
/** « +2 jetons », « −1 jeton » : le signe porte déjà le nombre */
const motJetons = (n) => (Math.abs(n) > 1 ? 'jetons' : 'jeton');
const decimal = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(1).replace('.', ',')}`;

let dernierSolde = 0;

/** Met à jour tous les soldes affichés ; le bouton du bandeau montre l'écart (+2, −1) */
function majSoldes() {
  const solde = jetons();
  for (const n of document.querySelectorAll('[data-solde]')) n.textContent = String(solde);
  const delta = solde - dernierSolde;
  dernierSolde = solde;
  const b = document.getElementById('btn-table');
  if (!b) return;
  b.setAttribute('aria-label', `Table de Casse : ${nJetons(solde)}. Ouvrir la table`);
  if (!delta) return;
  b.classList.remove('bouge'); void b.offsetWidth; b.classList.add('bouge');
  b.querySelector('.jetons-delta')?.remove();
  const bulle = el('span', { class: `jetons-delta ${delta < 0 ? 'moins' : ''}`, 'aria-hidden': 'true' }, signe(delta));
  bulle.addEventListener('animationend', () => bulle.remove(), { once: true });
  b.append(bulle);
}

/** Jeton dessiné (décoratif) */
export function jetonSVG(taille = 20, ton = 'or') {
  const s = svg('<circle cx="12" cy="12" r="11" class="jeton-fond"/><circle cx="12" cy="12" r="9.5" class="jeton-crans"/><circle cx="12" cy="12" r="6" class="jeton-coeur"/>', 24, 24, `jeton jeton-${ton}`);
  s.setAttribute('width', taille);
  s.setAttribute('height', taille);
  return s;
}

function poincon() {
  return svg('<circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7 12.4l3.3 3.3 6.7-7.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>', 24, 24, 'poincon');
}

function replique(genre, cle) {
  const liste = D.casse?.repliques?.[genre] || REPLIQUES[genre];
  if (typeof liste === 'string') return liste;
  return liste[graine(String(cle)) % liste.length];
}

function tete(sous, clin = null) {
  return el('header', { class: 'table-tete' },
    el('div', { class: 'table-titres' },
      el('span', { class: 'table-marque' }, 'Table de Casse', clin ? el('span', { class: 'table-clin', lang: 'en' }, ` · ${clin}`) : null),
      el('span', { class: 'table-sous' }, sous)),
    el('span', { class: 'solde', title: 'Jetons de casse : aucune valeur marchande' },
      jetonSVG(18), el('b', { 'data-solde': '' }, String(jetons())), el('span', { class: 'visuellement-cache' }, ' jetons')));
}

function origineEl(origine) {
  const c = etatCroupier();
  const texte = origine === 'ia'
    ? `Carte écrite par l'IA en direct${c.modele ? ` (${c.modele})` : ''}, vérifiable dans le cartel`
    : 'Jeu préparé : cartes relues par l\'équipe, sans appel réseau';
  return el('p', { class: 'table-origine' }, el('span', { class: `voyant ${origine === 'ia' ? 'direct' : ''}` }), texte);
}

const niveauJoueur = () => niveauPour(casse().bilan.bluffsOk, casse().bilan.bluffsKo);

/** Carte à retourner : un dos (bouton) et une face, superposés */
function creerCarte({ index, titre, sous = null, classe = '' }) {
  const dos = el('button', { type: 'button', class: 'carte-dos' },
    el('span', { class: 'carte-index', 'aria-hidden': 'true' }, index),
    el('span', { class: 'carte-nom' }, titre),
    sous ? el('span', { class: 'carte-sous' }, sous) : null);
  const face = el('div', { class: 'carte-face', tabindex: '-1' });
  face.inert = true;
  const racine = el('div', { class: `carte ${classe}`.trim() }, el('div', { class: 'carte-int' }, dos, face));
  return {
    racine, dos, face,
    retournee: () => racine.classList.contains('retournee'),
    attente(on) { racine.classList.toggle('attente', on); dos.disabled = on; },
    refuser() { racine.classList.remove('refus'); void racine.offsetWidth; racine.classList.add('refus'); },
    retourner(contenu, { focus = false } = {}) {
      face.replaceChildren(...[contenu].flat().filter(Boolean));
      racine.classList.remove('attente');
      racine.classList.add('retournee');
      dos.disabled = true;
      dos.inert = true;
      face.inert = false;
      if (focus) face.focus({ preventScroll: true });
    },
  };
}

const enteteCarte = (index, titre) => el('p', { class: 'carte-tete' }, el('span', { class: 'carte-index', 'aria-hidden': 'true' }, index), titre);

/**
 * Le choix du jeu : sécurité (sans mise, petit gain fixe) ou coup (mise, cote équitable).
 * Le résumé dit toujours ce qu'on gagne et ce qu'on risque avant de jouer.
 */
function selecteurMise({ nbChoix, estimee = null }) {
  const R = regles();
  const nom = `mise-${++compteur}`;
  let n = nbChoix, p = estimee, mise = 0;
  const resume = el('p', { class: 'mise-resume', 'aria-live': 'polite' });
  const coteTexte = el('small', {});
  const radios = [];

  let tapis = false;
  const TAPIS = 'tapis';
  const valeurDe = (v) => (v === TAPIS ? Math.min(jetons(), R.miseMax) : v);
  const radio = (valeur) => {
    const input = el('input', { type: 'radio', name: nom, value: String(valeur), checked: valeur === 0 });
    input.addEventListener('change', () => {
      if (!input.checked) return;
      tapis = valeur === TAPIS;
      mise = valeurDe(valeur);
      son('jeton');
      maj();
    });
    radios.push({ valeur, input });
    return input;
  };

  const sure = el('label', { class: 'mise-option mise-sure' }, radio(0),
    el('span', { class: 'mise-corps' }, el('b', {}, 'Jouer la sécurité'), el('small', {}, `Sans mise · ${signe(R.securite)} si juste`)));
  const pile = el('span', { class: 'mise-jetons' });
  for (let m = 1; m <= Math.min(R.miseMax, 3); m++) {
    pile.append(el('label', { class: 'mise-jeton' }, radio(m),
      el('span', { class: 'jeton-mise', dataset: { v: String(m) } }, String(m), el('span', { class: 'visuellement-cache' }, m > 1 ? ' jetons misés' : ' jeton misé'))));
  }
  // Mode High Roller : un jeton « Tapis » qui pousse tout le solde (plafonné)
  if (R.miseMax > 3) {
    pile.append(el('label', { class: 'mise-jeton tapis' }, radio(TAPIS),
      el('span', { class: 'jeton-mise', dataset: { v: 'tapis' }, lang: 'en' }, 'All-in', el('span', { class: 'visuellement-cache' }, ' : miser tout votre tapis'))));
  }
  const coup = el('div', { class: 'mise-option mise-coup' },
    el('span', { class: 'mise-corps' }, el('b', {}, 'Tenter le coup'), coteTexte), pile);
  const box = el('fieldset', { class: 'mise' },
    el('legend', { class: 'table-etiquette' }, 'Votre jeu'),
    el('div', { class: 'mise-choix' }, sure, coup), resume);

  function maj() {
    const solde = jetons();
    if (tapis) mise = valeurDe(TAPIS);
    if (mise > solde || (tapis && solde <= 3)) { mise = 0; tapis = false; }
    for (const r of radios) {
      r.input.disabled = r.valeur === TAPIS ? solde <= 3 : r.valeur > solde;
      r.input.checked = r.valeur === TAPIS ? tapis : (!tapis && r.valeur === mise);
    }
    coup.classList.toggle('actif', mise > 0);
    sure.classList.toggle('actif', mise === 0);
    coteTexte.textContent = `Mise de 1 à ${R.miseMax}${R.miseMax > 3 ? ' (High Roller)' : ''} · cote ${cote(n)} contre 1`;
    if (mise === 0) {
      resume.textContent = `Sécurité : rien à perdre, ${signe(R.securite)} ${motJetons(R.securite)} si vous avez juste.`;
    } else {
      const esp = p === null ? '' : ` Espérance selon le croupier : ${decimal(esperance(mise, n, p))}.`;
      resume.textContent = `${tapis ? 'Tapis ! ' : ''}Coup à ${mise} : ${signe(gainCoup(mise, n))} si vous avez juste, ${signe(-mise)} sinon.${esp}`;
    }
  }
  maj();

  return {
    element: box,
    valeur: () => mise,
    maj(nouveau = {}) { if (nouveau.nbChoix) n = nouveau.nbChoix; if ('estimee' in nouveau) p = nouveau.estimee; maj(); },
  };
}

const ligneCote = (n) => el('p', { class: 'table-cote' },
  el('b', {}, `1 chance sur ${n}`), ` au hasard (${pourcent(1 / n)}) · cote `, el('b', {}, `${cote(n)} contre 1`));

/* =========================================================
   1. Le bluff du Voyageur (dans chaque cartel)
   ========================================================= */

export function blocBluff(o) {
  const box = el('section', { class: 'table bluff', tabindex: '-1', 'aria-label': `Table de Casse, le bluff du Voyageur : ${o.titre}` });
  const R = regles();
  let phase = 'repos';     // repos | donne | jeu | resultat
  let main = null;

  function repos() {
    phase = 'repos';
    box.classList.remove('eclat');
    const corps = [];
    if (!estTransmis(o.id)) {
      const gain = o.cle ? R.cle : R.savoir;
      corps.push(el('p', { class: 'table-note' }, `Recevez ce savoir (${signe(gain)} ${motJetons(gain)}) : le Voyageur abattra ensuite ses cartes.`));
    } else if (estAuthentifie(o.id)) {
      corps.push(el('p', { class: 'table-acquis' }, poincon(),
        el('span', {}, el('b', {}, 'Savoir authentifié. '), 'Vous avez démasqué le bluff du Voyageur : l\'Oubli ne reprendra pas celui-ci.')));
    } else {
      corps.push(
        el('p', { class: 'table-invite', lang: 'en' }, CLINS.invite),
        el('p', { class: 'table-replique' }, replique('donne', o.id)),
        ligneCote(NB_CARTES),
        el('div', { class: 'table-actions' }, el('button', { type: 'button', class: 'bouton or', onclick: donner }, 'Abattre les cartes')));
    }
    box.replaceChildren(tete('Le bluff du Voyageur', CLINS.bluff), ...corps);
  }

  async function donner() {
    phase = 'donne';
    signalerRef('in-or-out');
    son('carte');
    box.classList.remove('eclat');
    const essai = casse().mains[o.id]?.essais || 0;
    const ui = ENSEIGNES.map((enseigne, i) => creerCarte({ index: enseigne, titre: `Carte ${i + 1}`, sous: 'Retourner' }));
    ui.forEach((c) => c.attente(true));
    const rangee = el('div', { class: 'cartes distribution' }, ui.map((c) => c.racine));
    const statut = el('p', { class: 'table-statut', role: 'status' }, 'Le Voyageur bat les cartes…');
    const zone = el('div', { class: 'table-zone' });
    const auClavier = box.contains(document.activeElement);
    box.replaceChildren(tete('Le bluff du Voyageur', CLINS.bluff), rangee, statut, zone);
    if (auClavier) box.focus({ preventScroll: true });   // le bouton vient de disparaître : le focus reste à la table
    try { main = await mainPour(o, { essai, niveau: niveauJoueur() }); } catch { main = null; }
    if (phase !== 'donne') return;
    if (!main) { repos(); return; }
    jouer(ui, statut, zone);
  }

  function jouer(ui, statut, zone) {
    phase = 'jeu';
    const sel = selecteurMise({ nbChoix: NB_CARTES });
    statut.textContent = 'Retournez les cartes, puis désignez celle qui ment.';

    const accuser = (i) => {
      if (phase !== 'jeu') return;
      phase = 'resultat';
      const trouve = main.cartes[i].faux;
      const d = reglerBluff(o.id, sel.valeur(), trouve, main.cartes.length) || { delta: 0, mise: 0, offert: 0, jalons: [] };
      ui.forEach((c, k) => {
        const carte = main.cartes[k];
        const verdict = carte.faux
          ? [el('p', { class: 'verdict bluff' }, 'Bluff'), el('p', { class: 'carte-verite' }, el('b', {}, 'La vérité : '), carte.verite)]
          : [el('p', { class: 'verdict vrai' }, 'Vrai')];
        c.retourner([enteteCarte(ENSEIGNES[k], `Carte ${k + 1}`), el('p', { class: 'carte-texte' }, carte.texte), ...verdict]);
        c.racine.classList.toggle('est-bluff', carte.faux);
        c.racine.classList.toggle('choisie', k === i);
      });
      const titre = trouve
        ? `Bluff démasqué · ${signe(d.delta)} ${motJetons(d.delta)}`
        : (d.mise ? `Raté · ${signe(d.delta)} ${motJetons(d.delta)}` : 'Raté · rien de perdu');
      const bilan = el('div', { class: `table-bilan ${trouve ? 'gagne' : 'perdu'}` },
        el('strong', {}, titre),
        el('span', {}, replique(trouve ? 'gagne' : 'perd', `${o.id}:${main.essai}`)),
        d.offert ? el('span', { class: 'table-courtoisie' }, replique('courtoisie')) : null);
      const suite = trouve
        ? el('p', { class: 'table-acquis' }, poincon(), el('span', {}, el('b', {}, 'Savoir authentifié.')))
        : el('div', { class: 'table-actions' }, el('button', { type: 'button', class: 'bouton or', onclick: donner }, 'Nouvelle donne'));
      statut.textContent = trouve ? 'Vous avez vu juste.' : `Le bluff était la carte ${main.cartes.findIndex((c) => c.faux) + 1}.`;
      zone.replaceChildren(bilan, suite, origineEl(main.origine));
      box.classList.toggle('eclat', trouve);
      son(trouve ? 'gagne' : 'perd');
      if (trouve) app?.celebrer?.({ casse: { titre: 'Bluff démasqué', texte: `${signe(d.delta)} ${motJetons(d.delta)} · savoir authentifié` }, jalons: d.jalons });
      else annoncer(`${titre}. La vérité : ${main.cartes.find((c) => c.faux).verite}`);
      (zone.querySelector('button') || box).focus({ preventScroll: true });
    };

    const retourner = (i, focus) => {
      const c = ui[i];
      if (c.retournee()) return;
      if (focus) son('carte');
      c.retourner([
        enteteCarte(ENSEIGNES[i], `Carte ${i + 1}`),
        el('p', { class: 'carte-texte' }, main.cartes[i].texte),
        el('button', { type: 'button', class: 'bouton petit accuser', onclick: () => accuser(i) }, 'C\'est le bluff'),
      ], { focus });
    };

    ui.forEach((c, i) => {
      c.attente(false);
      c.dos.setAttribute('aria-label', `Carte ${i + 1}, face cachée : la retourner`);
      c.dos.addEventListener('click', () => retourner(i, true));
    });
    zone.replaceChildren(
      el('div', { class: 'table-ligne' }, ligneCote(NB_CARTES),
        el('button', { type: 'button', class: 'lien', onclick: () => { son('carte'); ui.forEach((_, i) => retourner(i, false)); } }, 'Tout retourner')),
      sel.element);
    if (document.activeElement === box) ui[0].dos.focus({ preventScroll: true });
  }

  // La table s'ouvre dès que le savoir est reçu (ou se referme après « Recommencer »)
  const arreter = surChangement((type, detail) => {
    if (!box.isConnected) { arreter(); return; }
    if (phase === 'repos' && ((type === 'transmis' && detail.id === o.id) || type === 'reinit')) repos();
  });

  repos();
  return box;
}

/* =========================================================
   2. Le coup du pupitre (question de salle)
   ========================================================= */

/** Lecture du croupier pour une salle : hasard exact et estimation selon les savoirs reçus */
function lectureSalle(salle) {
  const liste = oeuvresDe(salle.id);
  const T = tableSalle(salle.id);
  const recus = liste.filter((o) => estTransmis(o.id)).length;
  const auth = liste.filter((o) => estAuthentifie(o.id)).length;
  const nbChoix = salle.quiz.choix.length - (T.b ? 1 : 0);
  const L = lecture({
    nbChoix,
    cleRecue: estTransmis(salle.quiz.indice),
    partRecus: recus / liste.length,
    partAuthentifies: auth / liste.length,
    planA: !!T.a,
  });
  return { ...L, nbChoix, recus, auth, total: liste.length };
}

/**
 * Table posée sur le pupitre d'une salle.
 * `surEcarte(i)` : le Plan B vient d'écarter la réponse i ; `surIndice(o)` : le visiteur veut relire un cartel.
 * Renvoie { element, ecarte(), regler(juste) } : le formulaire appelle regler() à chaque réponse.
 */
export function tableCoup(salle, { surEcarte, surIndice } = {}) {
  const q = salle.quiz;
  const R = regles();
  const box = el('section', { class: 'table coup', 'aria-label': `Table de Casse, le coup de la salle ${salle.nom}` });
  const T = () => tableSalle(salle.id);
  let sel = null;
  let zoneChances = null;

  const ligne = (ok, texte) => el('li', { class: ok ? 'oui' : '' }, el('span', { 'aria-hidden': 'true' }, ok ? '●' : '○'), texte,
    el('span', { class: 'visuellement-cache' }, ok ? ' (acquis)' : ' (pas encore)'));

  function blocChances() {
    const L = lectureSalle(salle);
    return el('div', { class: 'chances' },
      el('p', { class: 'table-etiquette' }, 'Vos chances de sceller la salle'),
      el('div', { class: 'jauge', role: 'img', 'aria-label': `Au hasard ${pourcent(L.hasard)}, estimation du croupier ${pourcent(L.estimee)}` },
        el('span', { class: 'jauge-lecture', style: { width: `${L.estimee * 100}%` } }),
        el('span', { class: 'jauge-hasard', style: { left: `${L.hasard * 100}%` } })),
      el('p', { class: 'chances-chiffres' },
        el('span', {}, el('b', {}, pourcent(L.hasard)), ` au hasard (1 sur ${L.nbChoix})`),
        el('span', {}, el('b', { class: 'or' }, pourcent(L.estimee)), ' selon le croupier')),
      el('p', { class: 'table-conseil' }, CONSEILS[conseil(L.estimee)]),
      el('details', { class: 'lecture-detail' }, el('summary', {}, 'Comment le croupier vous lit'),
        el('ul', { class: 'lecture' },
          ligne(estTransmis(q.indice), 'Cartel-clé de la salle reçu'),
          ligne(L.recus > 0, `${L.recus}/${L.total} savoirs de la salle reçus`),
          ligne(L.auth > 0, `${L.auth}/${L.total} savoirs authentifiés`),
          ligne(!!T().a, 'Plan A retourné')),
        el('p', {}, 'Le hasard est exact. La lecture du croupier est une estimation : elle monte avec ce que vous avez reçu, jamais jusqu\'à la certitude.')));
  }

  function majChances() {
    if (!zoneChances) return;
    const L = lectureSalle(salle);
    zoneChances.replaceChildren(blocChances());
    sel?.maj({ nbChoix: L.nbChoix, estimee: L.estimee });
  }

  /* --- Les faces des trois cartes de plan --- */
  function faceDe(plan, contenu, carte) {
    const entete = enteteCarte(plan.index, `${plan.titre} · ${plan.sous}`);
    if (plan.lettre === 'a') {
      const o = D.parId.get(contenu.oeuvre);
      return [entete, el('p', { class: 'carte-texte' }, contenu.texte),
        o && surIndice ? el('button', { type: 'button', class: 'bouton petit', onclick: () => surIndice(o) }, 'Voir ce cartel') : null];
    }
    if (plan.lettre === 'b') {
      return [entete, el('p', { class: 'carte-rayee' }, 'Rayez : ', el('s', {}, q.choix[contenu.ecarte])), el('p', { class: 'carte-texte' }, contenu.texte)];
    }
    const o = D.parId.get(contenu.oeuvre);
    const base = [entete,
      el('p', { class: 'carte-contexte' }, `Le Voyageur affirme, à propos de « ${o?.titre || 'cette salle'} » :`),
      el('p', { class: 'carte-texte' }, `« ${contenu.texte} »`)];
    if (contenu.joue) {
      return [...base,
        el('p', { class: `verdict ${contenu.vraie ? 'vrai' : 'bluff'}` }, contenu.vraie ? 'Il disait vrai' : 'Il bluffait'),
        contenu.verite ? el('p', { class: 'carte-verite' }, el('b', {}, 'La vérité : '), contenu.verite) : null,
        el('p', { class: 'carte-gain' }, contenu.juste ? `Bien lu · ${signe(R.joker)} ${motJetons(R.joker)}` : 'Mal lu · rien de gagné')];
    }
    const trancher = (ditVrai) => {
      const d = reglerJoker(salle.id, ditVrai === contenu.vraie);
      if (!d) return;
      carte.retourner(faceDe(plan, T().w, carte), { focus: true });
      son(d.juste ? 'gagne' : 'perd');
      if (d.juste) app?.celebrer?.({ casse: { titre: 'Wildcard', texte: `${signe(d.delta)} ${motJetons(d.delta)} · bien lu` }, jalons: d.jalons });
      else annoncer(`Mal lu. ${contenu.vraie ? 'Le Voyageur disait vrai.' : `Il bluffait. La vérité : ${contenu.verite}`}`);
    };
    return [...base,
      el('p', { class: 'table-cote' }, el('b', {}, '1 chance sur 2'), ` au hasard · ${signe(R.joker)} si vous lisez juste`),
      el('div', { class: 'table-actions' },
        el('button', { type: 'button', class: 'bouton petit', onclick: () => trancher(true) }, 'Il dit vrai'),
        el('button', { type: 'button', class: 'bouton petit', onclick: () => trancher(false) }, 'Il bluffe'))];
  }

  function cartesPlan(statut) {
    const recus = new Set(oeuvresDe(salle.id).filter((o) => estTransmis(o.id)).map((o) => o.id));
    return el('div', { class: 'cartes plan' }, PLANS.map((plan) => {
      const prix = R.plans[plan.lettre];
      const prixTexte = prix > 0 ? nJetons(prix) : 'offert';
      const carte = creerCarte({ index: plan.index, titre: plan.titre, sous: `${plan.sous} · ${prixTexte}`, classe: `plan-${plan.lettre}` });
      carte.dos.title = plan.clin;
      carte.dos.setAttribute('aria-label', `${plan.titre}, ${plan.sous} : retourner ${prix > 0 ? `pour ${prixTexte}` : 'gratuitement'}`);
      const deja = T()[plan.lettre];
      if (deja) { carte.retourner(faceDe(plan, deja, carte)); return carte.racine; }

      carte.dos.addEventListener('click', async () => {
        if (jetons() < prix) {
          carte.refuser();
          statut.textContent = `Pas assez de jetons pour ${plan.titre} (${nJetons(prix)}). Recevez un savoir ou jouez la sécurité.`;
          return;
        }
        carte.attente(true);
        statut.textContent = 'Le croupier retourne la carte…';
        let contenu = null;
        try {
          if (plan.lettre === 'w') contenu = await jokerPour(salle, { niveau: niveauJoueur() });
          else { const p = await planPour(salle, { recus }); contenu = { ...p[plan.lettre], origine: p.origine }; }
        } catch { contenu = null; }
        carte.attente(false);
        if (!carte.racine.isConnected) return;   // table refermée ou redessinée entre-temps : rien n'est payé
        const pose = contenu && retournerPlan(salle.id, plan.lettre, contenu);
        if (!pose) { carte.refuser(); statut.textContent = 'La carte n\'a pas pu être retournée. Réessayez.'; return; }
        son('carte');
        carte.retourner(faceDe(plan, pose, carte), { focus: true });
        statut.textContent = prix > 0 ? `${plan.titre} retourné : ${signe(-prix)} ${nJetons(prix)}.` : `${plan.titre} retourné, offert à votre rôle.`;
        if (plan.lettre === 'b') surEcarte?.(pose.ecarte);
        majChances();
      });
      return carte.racine;
    }));
  }

  function resultat() {
    const c = T().coup;
    if (!c) {
      return el('p', { class: 'table-acquis' }, poincon(), el('span', {}, el('b', {}, 'Coffre ouvert. '), 'Cette salle était scellée avant l\'ouverture de la table.'));
    }
    if (c.juste) {
      const texte = c.mise > 0 ? `Coup réussi · ${signe(c.delta)} ${motJetons(c.delta)} pour ${nJetons(c.mise)} misé${c.mise > 1 ? 's' : ''}` : `Joué en sécurité · ${signe(c.delta)} ${motJetons(c.delta)}`;
      return el('div', { class: 'table-bilan gagne' }, el('strong', {}, texte), el('span', {}, `Du premier coup, à ${c.nbChoix - 1} contre 1.`));
    }
    return el('div', { class: 'table-bilan perdu' },
      el('strong', {}, c.mise > 0 ? `Coup manqué · ${signe(c.delta)} ${motJetons(c.delta)}` : 'Première réponse manquée · rien de perdu'),
      el('span', {}, estScelle(salle.id) ? 'La salle est scellée malgré tout.' : 'La salle peut encore être scellée, sans mise : les cartes de plan restent disponibles.'));
  }

  function rendre() {
    const scellee = estScelle(salle.id);
    const joue = !!T().coup;
    const parts = [tete(`Le coup · ${salle.nom}`, CLINS.coup)];
    sel = null;
    zoneChances = null;
    if (scellee || joue) parts.push(resultat());
    if (!scellee) {
      const statut = el('p', { class: 'table-statut', role: 'status' }, joue ? '' : 'Trois cartes de plan, face cachée. Chacune coûte des jetons et change vos chances.');
      if (!joue) {
        zoneChances = el('div', {}, blocChances());
        parts.push(zoneChances);
      }
      parts.push(el('p', { class: 'table-etiquette' }, 'Le plan'), cartesPlan(statut), statut);
      if (!joue) {
        const L = lectureSalle(salle);
        sel = selecteurMise({ nbChoix: L.nbChoix, estimee: L.estimee });
        parts.push(sel.element);
      }
    }
    box.classList.toggle('joue', scellee || joue);
    box.replaceChildren(...parts);
  }

  rendre();

  return {
    element: box,
    ecarte: () => (estScelle(salle.id) ? null : T().b?.ecarte ?? null),
    /** À appeler à chaque réponse, avant de sceller : seule la première compte pour les jetons */
    regler(juste) {
      if (T().coup || estScelle(salle.id)) return null;
      const d = reglerCoup(salle.id, { mise: sel ? sel.valeur() : 0, nbChoix: lectureSalle(salle).nbChoix, juste });
      if (!d) return null;
      rendre();
      box.classList.toggle('eclat', d.juste && d.mise > 0);
      if (d.mise > 0) son(d.juste ? 'gagne' : 'perd');
      if (d.juste && d.mise > 0) app?.celebrer?.({ casse: { titre: 'Coup réussi', texte: `${signe(d.delta)} ${motJetons(d.delta)} · la maison perd` }, jalons: d.jalons });
      else if (d.jalons.length) app?.celebrer?.({ jalons: d.jalons });
      if (d.offert) annoncer(replique('courtoisie'));
      return d;
    },
  };
}

/* =========================================================
   3. La feuille « Table de Casse »
   ========================================================= */

const MOTIFS = {
  savoir: () => 'Savoir reçu',
  echo: () => 'Écho suivi',
  bluff: (n) => (n > 0 ? 'Bluff démasqué' : 'Bluff manqué'),
  plan: () => 'Carte de plan',
  joker: () => 'Wildcard bien lu',
  coup: (n) => (n > 0 ? 'Coup au pupitre' : 'Coup manqué'),
  courtoisie: () => 'Jeton de courtoisie',
  salon: (n) => (n > 0 ? 'Main gagnée au Salon' : 'Main perdue au Salon'),
};

const nomRef = (ref) => D.parId.get(ref)?.titre || D.salleParId.get(ref)?.nom || '';

function prochainsCoups(ctx) {
  const R = regles();
  const coups = [];
  const vus = new Set();
  const ajouterOeuvre = (o) => {
    if (!o || vus.has(o.id) || estAuthentifie(o.id)) return;
    vus.add(o.id);
    const salle = D.salleParId.get(o.salle);
    if (!estTransmis(o.id)) {
      const gain = o.cle ? R.cle : R.savoir;
      coups.push({ titre: `Recevoir « ${o.titre} »`, detail: `${signe(gain)} ${motJetons(gain)} · ${salle.nom}`, action: () => app.ouvrirOeuvre(o.id, { aller: true, focus: true }) });
    } else {
      coups.push({ titre: `Démasquer le bluff · « ${o.titre} »`, detail: `1 chance sur ${NB_CARTES} au hasard · cote ${cote(NB_CARTES)} contre 1`, action: () => app.allerAuBluff(o.id) });
    }
  };
  const jouable = (s) => s && !s.quiz.ouverte && !estScelle(s.id) && !tableSalle(s.id).coup;
  const ajouterSalle = (s) => {
    if (!jouable(s) || vus.has(s.id)) return;
    vus.add(s.id);
    coups.push({ titre: `Tenter le coup · pupitre « ${s.nom} »`, detail: `Le croupier vous donne ${pourcent(lectureSalle(s).estimee)}`, action: () => app.allerVersCible({ pupitre: s.id }) });
  };
  ajouterOeuvre(D.parId.get(ctx.oeuvre));
  ajouterSalle(D.salleParId.get(ctx.salle));
  ajouterOeuvre(D.oeuvres.find((o) => estTransmis(o.id) && !estAuthentifie(o.id)));
  ajouterOeuvre(D.oeuvres.find((o) => !estTransmis(o.id)));
  ajouterSalle(D.salles.find(jouable));
  return coups.slice(0, 3);
}

function blocCroupier() {
  const c = etatCroupier();
  const etat = c.mode === 'direct' ? `IA en direct${c.modele ? ` (${c.modele})` : ''}`
    : c.mode === 'local' ? 'Jeu préparé, hors ligne'
      : 'En attente de la première donne';
  return el('details', { class: 'table-croupier' },
    el('summary', {}, el('span', { class: `voyant ${c.mode === 'direct' ? 'direct' : ''}` }), 'Le croupier : ', el('b', {}, etat)),
    el('ul', {},
      el('li', {}, 'Quand l\'IA est joignable, elle n\'écrit que le bluff et les cartes de plan. Les cartes vraies viennent toujours des cartels sourcés du musée.'),
      el('li', {}, 'Ce qui lui est envoyé : l\'identifiant de l\'œuvre ou de la salle, un niveau de difficulté et la liste des savoirs reçus dans la salle. Aucun texte libre, aucune donnée personnelle.'),
      el('li', {}, 'Un appel au plus par donne, gardé en mémoire. La clé reste sur le serveur.'),
      el('li', {}, 'Sans IA ou sans réseau, la table joue avec une banque de bluffs relue par l\'équipe : rien ne se bloque.')));
}

let dernierCtx = {};

export function remplirTable(ctx = dernierCtx) {
  const corps = document.getElementById('table-corps');
  if (!corps) return;
  dernierCtx = ctx;
  const garderPlace = (idFocus) => {
    const y = corps.scrollTop;
    remplirTable(ctx);
    corps.scrollTop = y;
    document.getElementById(idFocus)?.focus({ preventScroll: true });
  };
  const c = casse();
  const R = regles();
  const nAuth = nbAuthentifies();
  const section = (titre, ...contenu) => el('section', { class: 'table-bloc' }, el('h3', {}, titre), ...contenu);

  const pile = el('div', { class: 'pile', 'aria-hidden': 'true' });
  for (let i = 0; i < Math.min(jetons(), 12); i++) pile.append(jetonSVG(34, ['or', 'rouge', 'noir'][i % 3]));

  const coups = prochainsCoups(ctx);
  const fermer = (action) => () => { document.getElementById('dlg-table').close(); action(); };

  const coffres = el('ul', { class: 'coffres' }, D.salles.map((s) => {
    const t = tableSalle(s.id);
    const scellee = estScelle(s.id);
    let etat = 'à ouvrir', classe = '';
    if (s.quiz.ouverte) { etat = scellee ? 'réponse scellée' : 'question ouverte, sans mise'; classe = scellee ? 'ouvert' : ''; }
    else if (t.coup?.juste) { etat = t.coup.mise > 0 ? `coup réussi (${signe(t.coup.delta)})` : 'ouvert en sécurité'; classe = 'ouvert'; }
    else if (t.coup) { etat = scellee ? `scellée, coup manqué (${signe(t.coup.delta)})` : `coup manqué (${signe(t.coup.delta)})`; classe = scellee ? 'ouvert' : 'manque'; }
    else if (scellee) { etat = 'ouvert'; classe = 'ouvert'; }
    return el('li', { class: classe }, jetonSVG(22, classe === 'ouvert' ? 'or' : 'vide'), el('span', {}, el('b', {}, s.nom), el('small', {}, etat)));
  }));

  const journal = c.journal.length
    ? el('ul', { class: 'journal' }, c.journal.slice(0, 6).map((m) => el('li', {},
      el('b', { class: m.n > 0 ? 'plus' : 'moins' }, signe(m.n)),
      el('span', {}, (MOTIFS[m.motif] || (() => m.motif))(m.n), nomRef(m.ref) ? ` · ${nomRef(m.ref)}` : ''))))
    : el('p', { class: 'table-note' }, 'Aucun mouvement pour l\'instant.');

  corps.replaceChildren(
    el('div', { class: 'table-accueil' },
      el('p', { class: 'table-devise' }, D.casse?.devise || DEVISE),
      el('div', { class: 'table-solde' }, pile,
        el('div', {},
          el('strong', {}, el('span', { 'data-solde': '' }, String(jetons())), ' jetons de casse'),
          el('small', {}, 'Aucun argent réel : ils ne s\'achètent pas, ne s\'échangent pas et ne valent rien hors du musée.')))),

    section('Votre prochain coup', coups.length
      ? el('div', { class: 'coups' }, coups.map((k) => el('button', { type: 'button', class: 'coup-lien', onclick: fermer(k.action) },
        el('span', {}, el('b', {}, k.titre), el('small', {}, k.detail)), el('span', { class: 'fleche', 'aria-hidden': 'true' }, '→'))))
      : el('p', { class: 'table-note' }, 'Tous les coffres sont ouverts et tous les bluffs démasqués. La maison a perdu.')),

    el('section', { class: 'table-bloc salon-invite' },
      el('h3', {}, 'Le Salon Souterrain', el('span', { class: 'table-clin', lang: 'en' }, ' · The Underground Vault')),
      el('p', { class: 'table-note' }, invitationSalon()),
      el('button', { type: 'button', class: 'coup-lien', onclick: () => app.ouvrirSalon() },
        el('span', {}, el('b', {}, 'Descendre au salon'), el('small', {}, 'Trois automates, vos jetons, la même cote juste · touche U')),
        el('span', { class: 'fleche', 'aria-hidden': 'true' }, '↓'))),

    section('Comment on joue',
      el('ol', { class: 'table-regles' },
        el('li', {}, el('b', {}, 'Gagner. '), `Chaque savoir reçu rapporte ${nJetons(R.savoir)} (${R.cle} pour une pièce maîtresse), chaque écho suivi ${R.echo}.`),
        el('li', {}, el('b', {}, 'Démasquer. '), `Dans un cartel reçu, le Voyageur abat trois cartes : deux vraies, un bluff. Au hasard, 1 chance sur 3 ; trouvé avec une mise, le bluff paie ${cote(NB_CARTES)} contre 1.`),
        el('li', {}, el('b', {}, 'Tenter le coup. '), 'Au pupitre, vos chances s\'affichent avant de répondre. Jouez la sécurité, ou misez : seule la première réponse compte.'),
        el('li', {}, el('b', {}, 'Préparer. '), `Plan A (${R.plans.a}), Plan B (${R.plans.b}) et Wildcard (${R.plans.w}) se retournent contre des jetons : un indice, une mauvaise réponse écartée, un quitte ou rien.`))),

    section('L\'équipe', blocEquipe({ surChange: garderPlace })),

    section(`Le butin · ${nAuth}/${D.total} savoirs authentifiés`, blocOnze(nAuth, R.onze)),

    el('div', { class: 'table-grille' },
      section('Les coffres', coffres),
      section('Derniers mouvements', journal,
        el('p', { class: 'table-note' }, `Plus haut solde atteint : ${c.record}. Bluffs : ${c.bilan.bluffsOk} démasqués, ${c.bilan.bluffsKo} manqués.`))),

    el('section', { class: 'table-bloc', id: 'heist-log' }, el('h3', {}, el('span', { lang: 'en' }, 'Heist Log'), ' · les références'), blocHeistLog()),

    blocCroupier());
}

// Le voyant du croupier se met à jour si la feuille est ouverte quand le mode change
surCroupier(() => {
  const ancien = document.querySelector('#table-corps .table-croupier');
  if (ancien) ancien.replaceWith(blocCroupier());
});
