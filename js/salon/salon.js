/* =========================================================
   RELAIS — Le Salon Souterrain (The Underground Vault)
   Contrôleur de la zone : relie la partie (partie.js), les jetons du
   musée (etat.js), le croupier de la Table de Casse (mainPour) et une vue.

   Deux vues, une seule partie :
     · la vue 3D (scene.js), chargée à la demande avec Three.js ;
     · la vue en texte (ci-dessous), pour le mode texte, l'absence de
       WebGL ou un échec de la 3D. Même jeu, mêmes jetons, mêmes répliques.

   Accessibilité : les consignes holographiques sont doublées dans une
   zone d'annonce (lecteurs d'écran) ; tout se joue au clavier ; les
   animations suivent le réglage « mouvement réduit ».
   ========================================================= */

import { D } from '../donnees.js';
import {
  jetons, regles, casse, ensembleTransmis, reglerSalon, payerPlanSalon, prefsSalon, reglerPrefsSalon, surChangement,
} from '../etat.js';
import { niveauPour } from '../casse/moteur.js';
import { mainPour } from '../casse/croupier.js';
import { el, pluriel } from '../outils.js';
import { jouer as son } from '../sons.js';
import { creerPartie, oeuvrePourMain, reglesSalon } from './partie.js';
import { PARIS, TYPES_PARIS, nomPari } from './roue.js';
import { ADVERSAIRES, CROUPIER, ENSEIGNES, NOMS_ENSEIGNES, parId as personnage } from './bots.js';
import { portraitPour } from './portraits.js';

export const ROUTE_SALON = '#/salon';

const TOUCHES_VUES = { v: 'ensemble', c: 'cartes', r: 'croupier', a: 'adversaires' };
const NOMS_VUES = { ensemble: 'Vue d\'ensemble', cartes: 'Mes cartes', croupier: 'Croupier', adversaires: 'Adversaires' };
/** Tourner la tête sur place : les quatre repères */
const NOMS_CAPS = { table: 'Table', gauche: 'Gauche', droite: 'Droite', arriere: 'Arrière' };
const DESCRIPTIONS_CAPS = {
  table: 'la table de jeu, le croupier et la roue du Sablier',
  gauche: 'les tables voisines dans la pénombre, leurs convives et les banquettes de velours',
  droite: 'le bar : comptoir de laque, tabourets dorés et étagères de bouteilles',
  arriere: 'les portes dorées de l\'ascenseur, les palmiers et la Veilleuse, statue d\'or à la torche',
};

const nomCarte = (i) => `${ENSEIGNES[i]} ${NOMS_ENSEIGNES[i]}`;
const nomPerso = (id) => (id === CROUPIER.id ? CROUPIER.nom : personnage.get(id)?.surnom || id);

function webgl2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

/* =========================================================
   La vue en texte (repli sans WebGL, et visite en texte seul)
   ========================================================= */

function vueTexte(racine) {
  racine.classList.add('salon-texte');
  const consigne = el('div', { class: 'salon-holo', 'aria-hidden': 'true' },
    el('p', { class: 'salon-holo-titre' }, 'Le Salon Souterrain'),
    el('p', { class: 'salon-holo-sous' }, ''));
  const sieges = new Map();
  const ligneSieges = el('ul', { class: 'salon-sieges', role: 'list' });
  for (const id of [CROUPIER.id, ...ADVERSAIRES.map((b) => b.id)]) {
    const p = personnage.get(id);
    const img = el('img', { class: 'salon-portrait', alt: '', width: 120, height: 150, decoding: 'async' });
    portraitPour(id).then(({ url }) => { img.src = url; });
    const pile = el('span', { class: 'salon-pile' }, id === CROUPIER.id ? 'La maison' : '11 jetons');
    const bulle = el('p', { class: 'salon-bulle', hidden: true });
    const li = el('li', { class: `salon-siege teinte-${p.teinte}` }, img,
      el('div', {}, el('b', {}, p.surnom), el('small', {}, id === CROUPIER.id ? p.nom : `${p.nom} · ${p.style}`), pile), bulle);
    sieges.set(id, { li, pile, bulle, minuterie: 0 });
    ligneSieges.append(li);
  }
  const cartes = el('div', { class: 'salon-cartes', role: 'group', 'aria-label': 'Les trois cartes' });
  racine.append(el('div', { class: 'salon-texte-scene' }, ligneSieges, consigne, cartes));

  let surCarte = () => {};
  let etat = { cartes: [], selection: null, revelation: null, actives: false };
  const piles = {};
  const mises = {};

  function rendreCartes() {
    cartes.replaceChildren(...etat.cartes.map((texte, i) => {
      const rev = etat.revelation;
      const faux = rev && rev.indexFaux === i;
      const ecartee = etat.ecartee === i;
      const b = el('button', {
        type: 'button',
        class: `salon-carte ${etat.selection === i ? 'choisie' : ''} ${rev ? (faux ? 'faux' : 'vrai') : ''} ${ecartee ? 'ecartee' : ''}`,
        disabled: !etat.actives || ecartee,
        onclick: () => surCarte(i),
      },
      el('span', { class: 'salon-carte-tete', 'aria-hidden': 'true' }, el('b', {}, ENSEIGNES[i]), `Carte ${i + 1}`, rev ? el('em', {}, faux ? 'Bluff' : 'Vrai') : ecartee ? el('em', {}, 'Écartée (Plan B)') : null),
      el('span', { class: 'visuellement-cache' }, `${nomCarte(i)}${rev ? (faux ? ', le bluff' : ', vraie') : ecartee ? ', écartée par le Plan B, vraie' : ''} : `),
      el('span', { class: 'salon-carte-texte' }, texte),
      faux && rev.verite ? el('span', { class: 'salon-carte-verite' }, el('b', {}, 'En vérité : '), rev.verite) : null);
      return b;
    }));
  }
  const majPile = (id) => {
    const s = sieges.get(id);
    if (!s || id === CROUPIER.id) return;
    const m = mises[id];
    s.pile.textContent = `${pluriel(piles[id] ?? 11, 'jeton')}${m !== undefined && m !== null ? ` · mise ${m}` : ''}`;
  };

  return {
    texte: true,
    surCarte(f) { surCarte = f; },
    consigne({ titre, sous = '', teinte = 'ambre' }) {
      consigne.className = `salon-holo teinte-${teinte}`;
      consigne.firstChild.textContent = titre;
      consigne.lastChild.textContent = sous;
    },
    replique(qui, texte) {
      const s = sieges.get(qui);
      if (!s) return;
      s.bulle.textContent = `« ${texte} »`;
      s.bulle.hidden = false;
      clearTimeout(s.minuterie);
      s.minuterie = setTimeout(() => { s.bulle.hidden = true; }, 7000);
    },
    donne(liste) { etat = { cartes: liste.map((c) => c.texte), selection: null, revelation: null, actives: false }; rendreCartes(); },
    activerCartes(on) { etat.actives = !!on; rendreCartes(); if (on) cartes.querySelector('button')?.focus({ preventScroll: true }); },
    selection(i) { etat.selection = i; rendreCartes(); },
    revelation(r) { etat.revelation = r; rendreCartes(); },
    cacherCartes() { etat.cartes = []; etat.ecartee = null; rendreCartes(); },
    ecarter(i) { etat.ecartee = i; rendreCartes(); },
    pari() {},
    roue() { return 0; },
    regles() {},
    orienter() {},
    tourner() {},
    mise(qui, n) { mises[qui] = n; majPile(qui); },
    piles(p) { Object.assign(piles, p); for (const id of Object.keys(p)) majPile(id); },
    viderMises() { for (const k of Object.keys(mises)) delete mises[k]; for (const b of ADVERSAIRES) majPile(b.id); },
    montrerFiches() {},
    vue() {},
    reglages() {},
    pause() {},
    reprendre() {},
    dispose() { for (const s of sieges.values()) clearTimeout(s.minuterie); },
  };
}

/* =========================================================
   La console de jeu (commune aux deux vues) et la partie
   ========================================================= */

/**
 * Monte le salon dans `racine`.
 * opts : { app, mode: '3d' | 'texte', surFermer() }
 * Renvoie { fermer() }.
 */
export async function monterSalon(racine, { app, mode = '3d', surFermer = () => {} }) {
  const calme = () => !!app?.reglagesActifs?.calme || document.documentElement.classList.contains('calme');
  let ferme = false;

  /* ---------- Squelette ---------- */
  const annonce = el('p', { class: 'visuellement-cache', role: 'status', 'aria-live': 'polite' });
  const journal = el('ol', { class: 'salon-journal', role: 'log', 'aria-live': 'polite', 'aria-label': 'Ce qui se dit à la table' });
  const valeurMise = el('output', { class: 'salon-mise-valeur', 'aria-live': 'off' }, '0');
  const btnMoins = el('button', { type: 'button', class: 'salon-btn rond', 'aria-label': 'Baisser la mise' }, '−');
  const btnPlus = el('button', { type: 'button', class: 'salon-btn rond', 'aria-label': 'Monter la mise' }, '+');
  const btnMiser = el('button', { type: 'button', class: 'salon-btn primaire' }, 'Miser');
  const btnSuivante = el('button', { type: 'button', class: 'salon-btn primaire', hidden: true, 'aria-keyshortcuts': 'N' }, 'Main suivante');
  const btnRejouer = el('button', { type: 'button', class: 'salon-btn', hidden: true, 'aria-keyshortcuts': 'J' }, 'Rejouer la même mise');

  // Le pari de la roue du Sablier (facultatif)
  const choixPari = el('select', { class: 'salon-select', id: 'salon-pari', 'aria-label': 'Pari sur la roue' },
    el('option', { value: '' }, 'Aucun pari'),
    TYPES_PARIS.map((t) => el('option', { value: t }, `${PARIS[t].nom} (${t === 'plein' ? '35' : PARIS[t].cases === 12 ? '2' : '1'} contre 1)`)));
  const numeroPari = el('input', { type: 'number', class: 'salon-numero', min: '1', max: '36', value: '17', 'aria-label': 'Numéro plein, de 1 à 36', hidden: true });
  const valeurPari = el('output', { class: 'salon-mise-valeur petite', 'aria-live': 'off' }, '0');
  const btnPariMoins = el('button', { type: 'button', class: 'salon-btn rond petit', 'aria-label': 'Baisser le pari de la roue' }, '−');
  const btnPariPlus = el('button', { type: 'button', class: 'salon-btn rond petit', 'aria-label': 'Monter le pari de la roue' }, '+');

  // Les coups tactiques (pendant le choix)
  const btnRelance = el('button', { type: 'button', class: 'salon-btn tactique', disabled: true, 'aria-keyshortcuts': 'B' }, 'Relance audacieuse');
  const btnPlanB = el('button', { type: 'button', class: 'salon-btn tactique', disabled: true, 'aria-keyshortcuts': 'P' }, 'Plan B');

  const descriptions = [0, 1, 2].map((i) => el('span', { id: `salon-carte-desc-${i}`, class: 'visuellement-cache' }, ''));
  const btnCartes = [0, 1, 2].map((i) => el('button', {
    type: 'button', class: 'salon-btn carte', disabled: true, 'aria-describedby': `salon-carte-desc-${i}`, 'aria-keyshortcuts': String(i + 1),
  }, el('b', { 'aria-hidden': 'true' }, ENSEIGNES[i]), el('span', {}, `Carte ${i + 1}`)));
  const btnVues = mode === '3d'
    ? Object.entries(NOMS_VUES).map(([nom, libelle]) => el('button', { type: 'button', class: 'salon-btn vue', 'aria-pressed': nom === 'ensemble' ? 'true' : 'false', 'data-vue': nom, 'aria-keyshortcuts': Object.keys(TOUCHES_VUES).find((k) => TOUCHES_VUES[k] === nom).toUpperCase() }, libelle))
    : [];
  // Tourner la tête à 360° sur place : quatre repères et la boussole
  const btnCaps = mode === '3d'
    ? Object.entries(NOMS_CAPS).map(([cap, libelle]) => el('button', { type: 'button', class: 'salon-btn vue cap', 'aria-pressed': cap === 'table' ? 'true' : 'false', 'data-cap': cap, title: DESCRIPTIONS_CAPS[cap] }, libelle))
    : [];
  const aiguille = el('span', { class: 'salon-aiguille' });
  const boussoleTexte = el('span', { class: 'salon-boussole-texte' }, 'La table');
  const boussole = mode === '3d' ? el('div', { class: 'salon-boussole', 'aria-hidden': 'true' }, el('span', { class: 'salon-rose' }, aiguille), boussoleTexte) : null;
  const btnRemonter = el('button', { type: 'button', class: 'salon-btn remonter', 'aria-keyshortcuts': 'Escape' }, mode === '3d' ? 'Remonter' : 'Quitter le salon');

  // Les règles : hologramme 3D (ou panneau holographique en texte), masquables
  const prefs = prefsSalon();
  let reglesVisibles = !prefs.holoMasque;
  const btnRegles = el('button', { type: 'button', class: 'salon-btn regles', 'aria-keyshortcuts': 'H', 'aria-controls': 'salon-regles' }, '');
  const caseAuto = el('input', { type: 'checkbox', id: 'salon-holo-auto', checked: !!prefs.holoAuto });
  const caseRapide = el('input', { type: 'checkbox', id: 'salon-rapide', checked: !!prefs.rapide });
  const listeRegles = el('ol', { class: 'salon-regles-liste' });
  const btnFermerRegles = el('button', { type: 'button', class: 'salon-regles-croix', 'aria-label': 'Masquer l\'hologramme des règles' }, '×');
  const panneauRegles = el('section', { class: `salon-regles salon-holo ${mode === '3d' ? 'visuellement-cache' : ''}`, id: 'salon-regles', 'aria-labelledby': 'salon-regles-titre' },
    el('h3', { id: 'salon-regles-titre', class: 'salon-holo-titre' }, 'Les règles du Salon'), btnFermerRegles, listeRegles);

  // Historique des derniers coups et Heist Log
  const historique = el('ol', { class: 'salon-historique', 'aria-label': 'Derniers coups' });
  const panneauHisto = el('section', { class: 'salon-histo', 'aria-labelledby': 'salon-histo-titre', hidden: true },
    el('h3', { id: 'salon-histo-titre' }, 'Derniers coups'), historique);
  const heist = el('span', { class: 'salon-heist', title: 'Références Ocean\'s Eleven débloquées (Heist Log)' }, '');

  const zoneMise = el('div', { class: 'salon-zone-mise', role: 'group', 'aria-label': 'Votre mise' },
    el('span', { class: 'salon-etiquette' }, 'Mise'), btnMoins, valeurMise, btnPlus);
  const zonePari = el('div', { class: 'salon-zone-pari', role: 'group', 'aria-label': 'Pari sur la roue du Sablier (facultatif)' },
    el('label', { class: 'salon-etiquette', for: 'salon-pari' }, 'Roue'), choixPari, numeroPari, btnPariMoins, valeurPari, btnPariPlus);
  const zoneAction = el('div', { class: 'salon-zone-action' }, btnMiser, btnSuivante, btnRejouer);
  const zoneCartes = el('div', { class: 'salon-zone-cartes', role: 'group', 'aria-label': 'Désigner la carte qui ment' }, btnCartes, descriptions);
  const zoneTactique = el('div', { class: 'salon-zone-tactique', role: 'group', 'aria-label': 'Coups tactiques' }, btnRelance, btnPlanB);
  const zoneVues = btnVues.length ? el('div', { class: 'salon-zone-vues', role: 'group', 'aria-label': 'Angle de caméra' }, btnVues) : null;
  const zoneCaps = btnCaps.length ? el('div', { class: 'salon-zone-vues salon-zone-caps', role: 'group', 'aria-label': 'Tourner la tête sur place' }, boussole, btnCaps) : null;
  const solde = el('p', { class: 'salon-solde' }, el('b', { 'data-solde': '' }, String(jetons())), ' jetons de casse');

  const aide = el('div', { class: 'salon-aide', id: 'salon-aide' },
    el('p', {}, 'Clavier : ', el('kbd', {}, '+'), ' ', el('kbd', {}, '−'), ' mise · ', el('kbd', {}, 'Entrée'), ' miser · ',
      el('kbd', {}, '1'), ' ', el('kbd', {}, '2'), ' ', el('kbd', {}, '3'), ' carte · ', el('kbd', {}, 'B'), ' relance · ', el('kbd', {}, 'P'), ' Plan B · ',
      el('kbd', {}, 'N'), ' main suivante · ', el('kbd', {}, 'J'), ' rejouer · ', el('kbd', {}, 'H'), ' règles',
      mode === '3d' ? [' · ', el('kbd', {}, '←'), ' ', el('kbd', {}, '→'), ' tourner la tête (ou glisser) · ', el('kbd', {}, 'V'), ' ', el('kbd', {}, 'C'), ' ', el('kbd', {}, 'R'), ' ', el('kbd', {}, 'A'), ' angles'] : null,
      ' · ', el('kbd', {}, 'Échap'), ' masquer les règles, puis remonter'),
    el('p', { class: 'salon-options' },
      el('label', { for: 'salon-holo-auto' }, caseAuto, ' Masquer les règles dès la première mise'),
      el('label', { for: 'salon-rapide' }, caseRapide, ' Enchaînement rapide')));

  const console_ = el('div', { class: 'salon-console' },
    el('div', { class: 'salon-console-tete' }, el('h2', { class: 'salon-titre', id: 'salon-titre' }, 'Le Salon Souterrain', el('span', { lang: 'en' }, ' · The Underground Vault')), heist, solde, btnRegles, btnRemonter),
    el('div', { class: 'salon-console-corps' }, zoneMise, zonePari, zoneAction, mode === '3d' ? zoneCartes : null, zoneTactique),
    zoneVues || zoneCaps ? el('div', { class: 'salon-console-corps salon-console-vues' }, zoneVues, zoneCaps) : null,
    aide);

  racine.append(annonce);

  /* ---------- La vue ---------- */
  let vue = null;
  let voile = null;
  if (mode === '3d') {
    const canvas = el('canvas', { class: 'salon-canvas', tabindex: '-1', 'aria-hidden': 'true' });
    voile = el('div', { class: 'salon-voile', 'aria-hidden': 'true' });
    voile.style.opacity = '1';
    const chargement = el('p', { class: 'salon-chargement', 'aria-hidden': 'true' }, 'Descente vers le Salon…');
    const scene = el('div', { class: 'salon-scene' }, canvas, voile, chargement);
    racine.append(scene, console_, journal);
    try {
      const { creerSalon3D } = await import('./scene.js');
      if (ferme) return { fermer() {} };
      vue = await creerSalon3D({
        canvas, conteneur: scene, voile, reglages: { calme: calme(), qualite: app?.reglagesActifs?.qualite || 'auto' },
        surCarte: (i) => choisir(i),
        surVue: (nom, qui) => {
          for (const b of btnVues) b.setAttribute('aria-pressed', String(b.dataset.vue === nom));
          dire(nom === 'adversaires' && qui ? `Vous regardez ${nomPerso(qui)}.` : `${NOMS_VUES[nom]}.`);
        },
        surCap: (c) => surCap(c),
        surFermerRegles: () => montrerRegles(false),
      });
      chargement.remove();
      afficherRegles();
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); basculerTexte('Le rendu 3D s\'est interrompu : le salon continue en texte.'); }, { once: true });
      vue.chargerPortraits(portraitPour);
    } catch (err) {
      console.error(err);
      scene.remove();
      vue = null;
    }
    if (!vue) {
      racine.classList.add('salon-sans-3d');
      dire('La 3D n\'a pas pu se charger : le salon se joue en texte.');
    }
  }
  if (!vue) {
    vue = vueTexte(racine);
    racine.append(console_, journal);
    zoneVues?.remove();
    zoneCaps?.remove();
    zoneCartes.remove();   // les cartes de la vue texte sont elles-mêmes des boutons
  }
  // les règles (lisibles par tous) et l'historique, dans la page
  racine.querySelector('.salon-texte-scene')?.prepend(panneauRegles);
  if (!panneauRegles.isConnected) racine.append(panneauRegles);
  racine.append(panneauHisto);
  if (vue.texte) vue.surCarte((i) => choisir(i));

  function basculerTexte(message) {
    if (vue?.texte || ferme) return;
    try { vue.dispose(); } catch { /* déjà perdu */ }
    racine.querySelector('.salon-scene')?.remove();
    racine.classList.add('salon-sans-3d');
    zoneVues?.remove();
    zoneCaps?.remove();
    zoneCartes.remove();
    vue = vueTexte(racine);
    racine.insertBefore(racine.querySelector('.salon-texte-scene'), console_);
    panneauRegles.classList.remove('visuellement-cache');
    racine.querySelector('.salon-texte-scene').prepend(panneauRegles);
    vue.surCarte((i) => choisir(i));
    rejouerEtat();
    dire(message);
  }

  /* ---------- Annonces ---------- */
  function dire(texte) {
    annonce.textContent = '';
    setTimeout(() => { annonce.textContent = texte; }, 40);
  }
  function noter(qui, texte) {
    journal.append(el('li', {}, el('b', {}, `${nomPerso(qui)} : `), `« ${texte} »`));
    while (journal.children.length > 6) journal.firstChild.remove();
  }

  /* ---------- La partie ---------- */
  const decalage = Math.floor(Math.random() * 1000);
  const niveau = () => niveauPour(casse().bilan.bluffsOk + (casse().salon?.ok || 0), casse().bilan.bluffsKo + (casse().salon?.ko || 0));
  let derniereConsigne = null;
  let derniereDonne = null;
  let minuterieReaction = 0;

  const partie = creerPartie({
    regles,
    solde: jetons,
    niveau,
    attendre: (ms) => new Promise((ok) => setTimeout(ok, calme() ? Math.min(ms, 350) : ms)),
    donner: async (n) => {
      const o = oeuvrePourMain(D.oeuvres, ensembleTransmis(), n, decalage);
      const main = await mainPour(o, { essai: 40 + n, niveau: niveau() });
      return { oeuvre: o.id, titre: o.titre, annee: o.annee, cartes: main.cartes };
    },
    regler: (r) => reglerSalon(r),
    payerPlan: () => payerPlanSalon(),
    rapide: () => caseRapide.checked,
    surEvenement: (type, d) => {
      if (ferme) return;
      switch (type) {
        case 'consigne':
          derniereConsigne = d;
          vue.consigne(d);
          dire(`${d.titre}. ${d.sous}`);
          break;
        case 'replique':
          vue.replique(d.qui, d.texte);
          noter(d.qui, d.texte);
          break;
        case 'phase':
          majConsole(d.phase);
          if (d.phase === 'mise') {
            vue.cacherCartes(); vue.viderMises(); vue.piles({ joueur: jetons() });
            for (const b of btnCartes) b.classList.remove('ecartee');
          }
          if (d.phase === 'donne' && caseAuto.checked && reglesVisibles) montrerRegles(false, { silencieux: true });
          vue.activerCartes(d.phase === 'choix');
          if (d.phase === 'choix' && !vue.texte) btnCartes[0].focus({ preventScroll: true });
          break;
        case 'mise':
          majMise(d);
          vue.mise('joueur', d.mise);
          vue.pari(d.pari);
          break;
        case 'tactique':
          majTactique(d);
          break;
        case 'relance':
          son('jeton');
          dire(`Relance audacieuse : votre mise passe à ${pluriel(d.mise, 'jeton')}.`);
          break;
        case 'planB':
          son('carte');
          vue.ecarter(d.index);
          btnCartes[d.index].disabled = true;
          btnCartes[d.index].classList.add('ecartee');
          break;
        case 'roue': {
          son('carte');
          const ms = vue.roue(d.numero);
          setTimeout(() => !ferme && son(d.delta > 0 ? 'gagne' : d.delta < 0 ? 'perd' : 'jeton'), ms);
          if (!vue.texte && !calme()) vue.vue('ensemble');
          break;
        }
        case 'donne': {
          derniereDonne = d;
          son('carte');
          vue.donne(d.cartes);
          const o = D.parId.get(d.oeuvre);
          const sujet = o ? `Sujet : « ${o.titre} » (${o.annee}).` : '';
          vue.consigne({ titre: 'Trois cartes, un bluff', sous: sujet, teinte: 'cyan' });
          d.cartes.forEach((c, i) => { descriptions[i].textContent = c.texte; });
          dire(`Trois cartes. ${sujet} ${d.cartes.map((c, i) => `${nomCarte(i)} : ${c.texte}`).join(' ')}`);
          if (!vue.texte && !calme()) vue.vue('cartes');
          break;
        }
        case 'miseBot':
          son('jeton');
          vue.mise(d.qui, d.couche ? 0 : d.mise);
          break;
        case 'selection':
          vue.selection(d.index);
          break;
        case 'revelation':
          son(d.trouve ? 'gagne' : 'perd');
          vue.revelation(d);
          break;
        case 'resultat':
          vue.piles({ joueur: jetons(), ...d.piles });
          vue.montrerFiches();
          rendreHistorique(d.historique);
          if (!vue.texte && !calme()) setTimeout(() => !ferme && vue.vue('ensemble'), 1600);
          break;
        default:
      }
    },
  });

  /** Après un basculement de vue : remet à l'écran ce qui y était */
  function rejouerEtat() {
    const e = partie.etat();
    vue.piles({ joueur: jetons(), ...e.piles });
    if (derniereConsigne) vue.consigne(derniereConsigne);
    if (derniereDonne && ['adversaires', 'choix', 'revelation', 'resultat'].includes(e.phase)) {
      vue.donne(derniereDonne.cartes);
      if (e.choix !== null) vue.selection(e.choix);
      if (e.dernier && e.phase !== 'choix') vue.revelation({ indexFaux: e.dernier.indexFaux, choix: e.choix, trouve: e.dernier.trouve, verite: '' });
      vue.activerCartes(e.phase === 'choix');
    }
    majConsole(e.phase);
  }

  /* ---------- Console ---------- */
  function majConsole(phase) {
    const enMise = phase === 'mise';
    const e = partie.etat();
    btnMoins.disabled = !enMise || e.mise <= 0;
    btnPlus.disabled = !enMise || e.mise >= e.max;
    choixPari.disabled = !enMise;
    numeroPari.disabled = !enMise;
    btnPariMoins.disabled = !enMise || !e.pari || e.pari.mise <= 1;
    btnPariPlus.disabled = !enMise || !e.pari || e.pari.mise >= e.pariMax;
    btnMiser.hidden = phase === 'resultat';
    btnMiser.disabled = !enMise;
    btnSuivante.hidden = phase !== 'resultat';
    btnRejouer.hidden = phase !== 'resultat';
    for (const [i, b] of btnCartes.entries()) b.disabled = phase !== 'choix' || e.planB === i;
    if (phase !== 'choix') majTactique({ relance: false, planB: false });
    racine.dataset.phase = phase;
    if (phase === 'resultat') btnSuivante.focus({ preventScroll: true });
    if (phase === 'mise' && racine.contains(document.activeElement) === false) btnMiser.focus({ preventScroll: true });
  }

  /** Mise, pari de la roue : la console suit l'état de la partie */
  function majMise(d) {
    valeurMise.textContent = String(d.mise);
    btnMoins.disabled = d.mise <= 0;
    btnPlus.disabled = d.mise >= d.max;
    const p = d.pari;
    if ((choixPari.value || null) !== (p?.type || null)) choixPari.value = p?.type || '';
    numeroPari.hidden = p?.type !== 'plein';
    if (p?.type === 'plein') numeroPari.value = String(p.numero);
    valeurPari.textContent = String(p?.mise || 0);
    btnPariMoins.disabled = !p || p.mise <= 1;
    btnPariPlus.disabled = !p || p.mise >= d.pariMax;
    const total = d.mise + (p?.mise || 0);
    btnMiser.textContent = d.mise > 0 ? `Miser ${pluriel(d.mise, 'jeton')}${p ? ` + roue ${p.mise}` : ''}` : p ? `Sécurité + roue ${p.mise}` : 'Jouer la sécurité';
    btnMiser.title = total ? `Engagé : ${pluriel(total, 'jeton')} sur ${jetons()}` : '';
  }

  function majTactique(t) {
    btnRelance.disabled = !t.relance;
    btnRelance.textContent = t.relance ? `Relance audacieuse (→ ${t.relanceVers})` : 'Relance audacieuse';
    btnPlanB.disabled = !t.planB;
    btnPlanB.textContent = t.prixPlan ? `Plan B (−${t.prixPlan})` : 'Plan B';
  }

  function changerPari() {
    const type = choixPari.value;
    if (!type) { partie.parier(null); dire('Pas de pari sur la roue.'); return; }
    const numero = Math.min(36, Math.max(1, Math.floor(Number(numeroPari.value) || 17)));
    const p = partie.parier({ type, numero, mise: partie.etat().pari?.mise || 1 });
    if (!p) { choixPari.value = ''; dire('Plus assez de jetons libres pour parier sur la roue.'); return; }
    son('jeton');
    dire(`Pari sur la roue : ${nomPari(p)}, ${pluriel(p.mise, 'jeton')}.`);
  }
  function changerMisePari(delta) {
    const p = partie.etat().pari;
    if (!p) return;
    const r = partie.parier({ ...p, mise: p.mise + delta });
    if (r && r.mise !== p.mise) { son('jeton'); dire(`Pari sur la roue : ${pluriel(r.mise, 'jeton')}.`); }
  }

  /* ---------- Les règles : hologramme masquable ---------- */
  function afficherRegles() {
    const R = regles();
    const points = reglesSalon(R);
    listeRegles.replaceChildren(...points.map((pt) => el('li', {}, el('b', {}, `${pt.titre}. `), pt.texte)));
    vue?.regles?.(reglesVisibles, { points, pied: 'H ou × pour masquer · bouton « Règles (Holo) » pour revoir' });
    panneauRegles.hidden = !reglesVisibles;
    btnRegles.textContent = reglesVisibles ? 'Masquer l\'hologramme' : 'Règles (Holo)';
    btnRegles.setAttribute('aria-expanded', String(reglesVisibles));
  }
  function montrerRegles(visible, { silencieux = false } = {}) {
    reglesVisibles = visible;
    reglerPrefsSalon({ holoMasque: !visible });
    afficherRegles();
    if (!silencieux) dire(visible ? `Règles affichées. ${reglesSalon(regles()).map((pt) => `${pt.titre} : ${pt.texte}`).join(' ')}` : 'Hologramme des règles masqué. Touche H pour le revoir.');
  }

  /* ---------- Historique des derniers coups ---------- */
  function rendreHistorique(liste = []) {
    panneauHisto.hidden = !liste.length;
    historique.replaceChildren(...liste.slice(0, 6).map((h) => el('li', { class: h.net > 0 ? 'gain' : h.net < 0 ? 'perte' : '' },
      el('b', {}, `#${h.main}`), ' ',
      h.trouve ? 'Bluff trouvé' : 'Raté', h.relance ? ' · relance' : '', h.planB ? ' · Plan B' : '',
      h.roue ? ` · roue ${h.roue.numero} (${h.roue.pari})` : '',
      el('span', { class: 'salon-histo-net' }, signeTexte(h.net)))));
  }
  const signeTexte = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

  /* ---------- Tourner la tête : repères, boussole, réactions ---------- */
  let minuterieRegard = 0;
  let dernierRegard = 0;
  function surCap({ cap, nom, degres, change }) {
    aiguille.style.setProperty('--deg', `${degres}deg`);
    boussoleTexte.textContent = `${nom} · ${degres}°`;
    if (!change) return;
    for (const b of btnCaps) b.setAttribute('aria-pressed', String(b.dataset.cap === cap));
    dire(`Vous regardez ${DESCRIPTIONS_CAPS[cap]}.`);
    clearTimeout(minuterieRegard);
    if (cap !== 'table') {
      // un automate remarque que le visiteur regarde ailleurs (pas plus d'une fois toutes les douze secondes)
      minuterieRegard = setTimeout(() => {
        if (ferme || Date.now() - dernierRegard < 12000) return;
        dernierRegard = Date.now();
        partie.regard();
      }, 1400);
    }
  }

  /* ---------- Heist Log : les références Ocean's Eleven débloquées ---------- */
  function majHeist() {
    const n = casse().refs?.length || 0;
    heist.textContent = `Heist Log ${n}/11`;
  }

  function changerMise(delta) {
    const avant = partie.etat().mise;
    const v = partie.miser(avant + delta);
    if (v === avant) return;
    son('jeton');
    dire(v > 0 ? `Mise : ${pluriel(v, 'jeton')}.` : 'Mise : zéro, vous jouez la sécurité.');
    clearTimeout(minuterieReaction);
    minuterieReaction = setTimeout(() => !ferme && partie.reaction(), 650);
  }

  function choisir(i) {
    if (partie.etat().phase !== 'choix') return;
    son('jeton');
    partie.choisir(i);
  }

  btnMoins.addEventListener('click', () => changerMise(-1));
  btnPlus.addEventListener('click', () => changerMise(1));
  btnMiser.addEventListener('click', () => partie.validerMise());
  btnSuivante.addEventListener('click', () => partie.mainSuivante());
  btnRejouer.addEventListener('click', () => partie.rejouer());
  choixPari.addEventListener('change', changerPari);
  numeroPari.addEventListener('change', changerPari);
  btnPariMoins.addEventListener('click', () => changerMisePari(-1));
  btnPariPlus.addEventListener('click', () => changerMisePari(1));
  btnRelance.addEventListener('click', () => partie.relancer());
  btnPlanB.addEventListener('click', () => { if (!partie.planB()) dire('Plan B impossible : pas assez de jetons libres.'); });
  btnRegles.addEventListener('click', () => montrerRegles(!reglesVisibles));
  btnFermerRegles.addEventListener('click', () => { montrerRegles(false); btnRegles.focus({ preventScroll: true }); });
  caseAuto.addEventListener('change', () => reglerPrefsSalon({ holoAuto: caseAuto.checked }));
  caseRapide.addEventListener('change', () => reglerPrefsSalon({ rapide: caseRapide.checked }));
  for (const b of btnCaps) b.addEventListener('click', () => vue.orienter(b.dataset.cap));
  btnCartes.forEach((b, i) => b.addEventListener('click', () => choisir(i)));
  for (const b of btnVues) b.addEventListener('click', () => vue.vue(b.dataset.vue));
  btnRemonter.addEventListener('click', () => fermer());

  function clavier(e) {
    if (ferme || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (document.querySelector('dialog[open]')) return;
    const t = e.target;
    if (t.closest?.('input, textarea, select, [contenteditable]')) return;
    const k = e.key.toLowerCase();
    const phase = partie.etat().phase;
    let fait = true;
    if (k === 'escape') { if (reglesVisibles) montrerRegles(false); else fermer(); }
    else if (k === 'h') montrerRegles(!reglesVisibles);
    else if (k === 'arrowleft' && !vue.texte) vue.tourner(Math.PI / 6);
    else if (k === 'arrowright' && !vue.texte) vue.tourner(-Math.PI / 6);
    else if (k === 'b' && phase === 'choix') partie.relancer();
    else if (k === 'p' && phase === 'choix') partie.planB();
    else if (k === 'j' && phase === 'resultat') partie.rejouer();
    else if ((k === '+' || k === '=' || k === 'arrowup') && phase === 'mise') changerMise(1);
    else if ((k === '-' || k === 'arrowdown') && phase === 'mise') changerMise(-1);
    else if (k === 'enter' && phase === 'mise' && t.tagName !== 'BUTTON') partie.validerMise();
    else if (['1', '2', '3'].includes(k) && phase === 'choix') choisir(Number(k) - 1);
    else if (k === 'n' && phase === 'resultat') partie.mainSuivante();
    else if (TOUCHES_VUES[k] && !vue.texte) vue.vue(TOUCHES_VUES[k]);
    else fait = false;
    if (fait) e.preventDefault();
  }
  window.addEventListener('keydown', clavier);

  // Le solde peut bouger ailleurs (courtoisie, autre onglet de la visite) : la pile suit
  const desabonner = surChangement((type) => {
    if (type === 'casse' || type === 'reinit') vue?.piles({ joueur: jetons() });
    if (type === 'ref' || type === 'casse' || type === 'profil') majHeist();
    if (type === 'profil') afficherRegles();   // un rôle change un prix ou un gain : les règles suivent
  });
  majHeist();
  afficherRegles();

  /* ---------- Entrée en scène ---------- */
  majConsole('attente');   // rien n'est jouable pendant la descente
  vue.piles({ joueur: jetons(), ...partie.etat().piles });
  vue.montrerFiches();
  if (!vue.texte) {
    son('ascenseur');
    dire('Descente vers le Salon Souterrain.');
    await vue.descendre();
  }
  if (!ferme) {
    partie.commencer();
    btnMiser.focus({ preventScroll: true });
  }

  function fermer() {
    if (ferme) return;
    ferme = true;
    clearTimeout(minuterieReaction);
    clearTimeout(minuterieRegard);
    partie.fermer();
    window.removeEventListener('keydown', clavier);
    desabonner();
    try { vue?.dispose(); } catch (err) { console.error(err); }
    surFermer();
  }

  return { fermer, partie, get vue() { return vue; } };
}

/* =========================================================
   Ouverture depuis le musée
   ========================================================= */

let courant = null;

/** Le salon est-il ouvert (en surimpression 3D) ? */
export const salonOuvert = () => !!courant;

/**
 * Ouvre le salon en surimpression (visite 3D) : la scène du musée se met en pause,
 * le salon prend tout l'écran, et Échap ou « Remonter » ramène au musée.
 */
export async function ouvrirSalon(app, { surFermer = () => {} } = {}) {
  if (courant) return courant;
  const retour = document.activeElement;
  const section = el('section', { class: 'salon', 'aria-labelledby': 'salon-titre', tabindex: '-1' });
  document.body.append(section);
  document.body.classList.add('salon-actif');
  app?.musee?.pause();
  const mode = app?.mode === '3d' && webgl2() ? '3d' : 'texte';
  const ctl = { fermer: () => {} };
  courant = ctl;
  const instance = await monterSalon(section, {
    app,
    mode,
    surFermer: () => {
      section.remove();
      document.body.classList.remove('salon-actif');
      courant = null;
      app?.musee?.reprendre();
      if (retour?.isConnected) retour.focus({ preventScroll: true });
      surFermer();
    },
  });
  ctl.fermer = instance.fermer;
  return ctl;
}

export function fermerSalon() { courant?.fermer(); }

/** Phrase d'invitation, partagée par la feuille de la Table de Casse et la visite en texte */
export function invitationSalon() {
  const s = casse().salon || { mains: 0, ok: 0 };
  return s.mains
    ? `${pluriel(s.mains, 'main jouée', 'mains jouées')}, ${pluriel(s.ok, 'bluff démasqué', 'bluffs démasqués')} contre les automates.`
    : 'Sous la table, un casino clandestin : trois automates, vos jetons, la même cote juste.';
}

