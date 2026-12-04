/* =========================================================
   RELAIS — la visite partagée avec une IA (côté navigateur)

   Le serveur MCP (serveur/relais_mcp.py) relaie ici les outils de l'IA.
   Chaque commande passe par les mêmes fonctions qu'un clic du visiteur :
   l'IA marche avec le pilote automatique, ouvre les mêmes cartels,
   clique les mêmes boutons. Rien n'est simulé à côté du site.

   Sur un hébergement statique (sans serveur MCP), ce module ne fait rien.
   ========================================================= */

import { D, oeuvresDe } from './donnees.js';
import { etat as etatVisite, stats, estTransmis, estScelle, suivreEcho, sceller, graverFinal, recommencer, majReglages, marquerVenu } from './etat.js';
import { panneauCourant, fermerPanneau } from './ui/cartel.js';
import { accueilVisible, cacherAccueil } from './ui/accueil.js';
import { lancerParcours, piloter, etatGuide, afficherMessageIA } from './ui/guide.js';
import { PORTES, FRISE, zAnnee } from './plan-musee.js';
import { parler, peutParler } from './outils.js';
import * as UI from './ui/ia.js';

const CLE = 'relais-ia';
let app = null;
let visite = null;
let code = null;
let flux = null;
let file = Promise.resolve();
let delaiReconnexion = 2000;
let minuterieReconnexion = 0;
let arrete = false;
const onglet = Math.random().toString(36).slice(2) + Date.now().toString(36);   // distingue un rechargement d'une fermeture
const verrous = {};            // salle → œuvre à relire après une erreur de l'IA au pupitre

class ErreurIA extends Error {
  constructor(codeErreur, message) { super(message); this.code = codeErreur; }
}

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const titre = (id) => D.parId.get(id)?.titre || id;
const nomLieu = (id) => D.salleParId.get(id)?.nom || { parvis: 'le Parvis', hall: 'le Hall', nef: 'la Nef du Temps', socle: 'le socle du témoin' }[id] || id;

async function poster(chemin, corps) {
  const r = await fetch(chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  if (!r.ok) { const e = new Error(`HTTP ${r.status}`); e.statut = r.status; throw e; }
  return r.json();
}

/* =========================================================
   Connexion
   ========================================================= */
export async function initIA(application) {
  app = application;
  UI.initInterfaceIA(app, { activer: () => { arrete = false; activer(); }, couper, nouveauCode });
  let dispo = null;
  try {
    const r = await fetch('pont/etat', { cache: 'no-store' });
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) dispo = await r.json();
  } catch { /* hébergement statique : pas de pont */ }
  // Le bouton est toujours visible : sans le serveur du musée (Live Server, hébergement statique…),
  // sa feuille explique comment lancer le relais au lieu de rester introuvable.
  UI.montrerBouton();
  if (!dispo?.disponible) { UI.sansServeur(); return; }
  // Page fermée : le serveur prévient l'IA tout de suite (un rechargement rouvrira la même visite)
  window.addEventListener('pagehide', () => {
    if (visite) navigator.sendBeacon?.('pont/quitter', JSON.stringify({ visite, onglet }));
  });
  let memo = null;
  try { memo = JSON.parse(sessionStorage.getItem(CLE) || 'null'); } catch { memo = null; }
  // ?ia dans l'adresse : ouvre la visite à une IA dès l'arrivée (pratique pour une démonstration)
  if (memo || new URLSearchParams(location.search).has('ia')) activer(memo);
}

async function activer(memo = null) {
  clearTimeout(minuterieReconnexion);
  if (!code) UI.majEtat({ statut: 'connexion' });
  try {
    const r = await poster('pont/ouvrir', memo ? { reprendre: memo } : {});
    visite = r.visite;
    code = r.code;
    try { sessionStorage.setItem(CLE, JSON.stringify({ visite, code })); } catch { /* navigation privée */ }
    UI.majEtat({ statut: r.client ? 'liee' : 'attente', code: r.code_affiche, client: r.client || null, enLigne: true });
    connecter();
  } catch {
    UI.majEtat({ statut: 'hors-ligne', enLigne: false });
    planifierReconnexion(memo);
  }
}
function connecter() {
  flux?.close();
  flux = new EventSource(`pont/flux?visite=${encodeURIComponent(visite)}&onglet=${onglet}`);
  flux.addEventListener('open', () => { delaiReconnexion = 2000; UI.majEtat({ enLigne: true }); });
  flux.addEventListener('commande', (e) => {
    let c;
    try { c = JSON.parse(e.data); } catch { return; }
    file = file.then(() => executer(c));   // une action à la fois, dans l'ordre
  });
  flux.addEventListener('liaison', (e) => {
    try { UI.liaison(JSON.parse(e.data)); } catch { /* ignoré */ }
  });
  flux.onerror = () => {
    UI.majEtat({ enLigne: false });
    if (flux?.readyState === EventSource.CLOSED) {
      flux = null;
      planifierReconnexion(visite ? { visite, code } : null);   // serveur redémarré : on reprend avec le même code
    }
  };
}

function planifierReconnexion(memo) {
  if (arrete) return;
  clearTimeout(minuterieReconnexion);
  minuterieReconnexion = setTimeout(() => activer(memo), delaiReconnexion);
  delaiReconnexion = Math.min(30000, delaiReconnexion * 2);
}

async function couper() {
  arrete = true;
  clearTimeout(minuterieReconnexion);
  if (visite) { try { await poster('pont/couper', { visite }); } catch { /* serveur absent */ } }
  flux?.close();
  flux = null;
  visite = null;
  code = null;
  try { sessionStorage.removeItem(CLE); } catch { /* rien */ }
  UI.majEtat({ statut: 'inactif', code: null, client: null, enLigne: true });
}

async function nouveauCode() {
  if (!visite) return;
  try {
    const r = await poster('pont/nouveau-code', { visite });
    code = r.code;
    try { sessionStorage.setItem(CLE, JSON.stringify({ visite, code })); } catch { /* rien */ }
    UI.majEtat({ statut: 'attente', code: r.code_affiche, client: null });
  } catch { UI.majEtat({ enLigne: false }); }
}

/* =========================================================
   Exécution des commandes
   ========================================================= */
const LIBELLES = {
  se_rendre: (a) => (a.pupitre ? `vous conduit au pupitre : ${nomLieu(a.lieu)}` : `vous emmène : ${nomLieu(a.lieu)}`),
  examiner_oeuvre: (a) => `vous montre « ${titre(a.oeuvre)} »`,
  voyager_dans_le_temps: (a) => `vous emmène en ${a.annee}`,
  regarder_autour: () => 'regarde autour de vous',
  prendre_une_photo: () => 'prend une photo de ce que vous voyez',
  recevoir_savoir: (a) => `vous fait recevoir « ${titre(a.oeuvre)} »`,
  repondre_au_pupitre: (a) => `répond au pupitre : ${nomLieu(a.salle)}`,
  dire: () => 'vous parle',
  creer_parcours: (a) => `compose un parcours : ${a.titre}`,
  piloter_guide: (a) => `pilote le guide (${a.action.replace(/_/g, ' ')})`,
  ouvrir_interface: (a) => (a.element === 'fermer' ? 'referme les fenêtres' : `ouvre : ${a.element.replace('_', ' ')}`),
  regler_accessibilite: () => 'ajuste vos réglages d\'accessibilité',
  ma_progression: () => 'consulte votre carnet',
  graver_transmission: () => 'demande à graver votre transmission',
  recommencer_visite: () => 'demande à effacer votre progression',
};

/**
 * Exécute une commande du site avec les mêmes fonctions qu'un clic du visiteur.
 * Sert au pont MCP (IA connectée par code) et à l'assistant intégré (js/assistant/).
 * `auteur` nomme qui agit dans le bandeau d'activité ; `journal` alimente la feuille IA.
 */
export async function executerCommande(outil, args = {}, { auteur = null, journal = true } = {}) {
  const f = Object.prototype.hasOwnProperty.call(COMMANDES, outil) ? COMMANDES[outil] : null;
  const a = args && typeof args === 'object' ? args : {};
  let libelle = null;
  try {
    if (!f) throw new ErreurIA('inconnue', `Commande inconnue : ${outil}`);
    libelle = LIBELLES[outil]?.(a) || null;
    if (libelle) UI.activite(libelle, auteur);
    const resultat = (await f(a)) || {};
    let apres = null;
    if (typeof resultat._apres === 'function') { apres = resultat._apres; delete resultat._apres; }
    if (libelle && journal) UI.journaliser(libelle, true);
    return { ok: true, resultat, apres, libelle };
  } catch (e) {
    const erreur = { code: e.code || 'erreur', message: String(e.message || e).slice(0, 400) };
    if (journal) UI.journaliser(`${libelle || outil} : ${erreur.message}`, false);
    return { ok: false, erreur, libelle };
  }
}

async function executer({ id, outil, args }) {
  const r = await executerCommande(outil, args);
  const reponse = r.ok ? { visite, id, ok: true, resultat: r.resultat } : { visite, id, ok: false, erreur: r.erreur };
  try { await poster('pont/reponse', reponse); } catch { /* l'IA verra un délai dépassé */ }
  r.apres?.();
}

/* ---------- Aides ---------- */
const est3D = () => app.mode === '3d';

async function musee() {
  if (app.musee) return app.musee;
  const m = await app.pret;
  if (!m) throw new ErreurIA('3d', 'La scène 3D n\'est pas disponible : le visiteur est en visite texte.');
  return m;
}

/** L'IA agit : on referme ce qui couvre la scène et on entre si le visiteur est encore sur le parvis */
function preparer() {
  for (const d of document.querySelectorAll('dialog.feuille[open]')) if (d.id !== 'dlg-ia-confirmer') d.close();
  if (accueilVisible()) {
    marquerVenu();
    cacherAccueil();
    if (est3D()) document.getElementById('minicarte').hidden = false;
    else if (!location.hash || location.hash === '#/') location.hash = '#/hall';
  }
}

/** Marche jusqu'à une cible ; résout à l'arrivée (ou au bout du délai). Onglet caché : on s'y place directement. */
function allerA(m, cible, delaiMax = 20000) {
  return new Promise((resolve) => {
    let fini = false;
    const fin = (arrive) => { if (!fini) { fini = true; resolve(arrive); } };
    if (document.hidden) { m.positionner(cible); fin(true); return; }
    m.aller(cible, { surArrivee: () => fin(true) });
    setTimeout(() => fin(false), delaiMax);
  });
}

function nouveauxJalons(avant) {
  return etatVisite().jalons.filter((j) => !avant.includes(j));
}

/* ---------- Les commandes ---------- */
const COMMANDES = {
  async etat() {
    return { mode: app.mode, lieu: app.lieu, accueil: accueilVisible(), n: etatVisite().transmis.length };
  },

  async se_rendre({ lieu, pupitre }) {
    const lieux = ['parvis', 'hall', 'nef', 'socle', ...D.salles.map((s) => s.id)];
    if (!lieux.includes(lieu)) throw new ErreurIA('lieu', `Lieu inconnu : ${lieu}`);
    if (pupitre && !D.salleParId.has(lieu)) throw new ErreurIA('lieu', 'Seules les salles ont un pupitre.');
    preparer();
    if (!est3D()) {
      if (pupitre) app.allerVersCible({ pupitre: lieu });
      else app.allerVersCible({ lieu: lieu === 'socle' ? 'agora-centre' : lieu });
      await attendre(250);
      return { arrive: true, lieu: app.lieu };
    }
    const m = await musee();
    fermerPanneau({ silencieux: true });
    m.decalerVue(0);
    let arrive;
    if (pupitre) { arrive = await allerA(m, { pupitre: lieu }); app.ouvrirQuestion(lieu); }
    else if (lieu === 'socle') { arrive = await allerA(m, { lieu: 'agora-centre' }); app.ouvrirSocle(); }
    else arrive = await allerA(m, { lieu });
    return { arrive, lieu: m.zone() };
  },

  async examiner_oeuvre({ oeuvre, depuis }) {
    const o = D.parId.get(oeuvre);
    if (!o) throw new ErreurIA('oeuvre', `Œuvre inconnue : ${oeuvre}`);
    preparer();
    let jalons = [], echo = false;
    if (depuis && D.parId.get(depuis)?.echos?.includes(oeuvre)) {
      jalons = suivreEcho(depuis, oeuvre);
      echo = true;
      if (jalons.length) app.celebrer({ jalons });
    }
    // Relire le cartel indiqué lève l'attente du pupitre
    for (const [s, ind] of Object.entries(verrous)) if (ind === oeuvre) delete verrous[s];
    if (!est3D()) {
      location.hash = `#/salle/${o.salle}/${o.id}`;
      await attendre(250);
      return { arrive: true, recu: estTransmis(oeuvre), echo_suivi: echo, jalons: jalons.map((j) => j.id) };
    }
    const m = await musee();
    app.ouvrirOeuvre(oeuvre, { aller: false });
    const arrive = await allerA(m, { oeuvre });
    return { arrive, recu: estTransmis(oeuvre), echo_suivi: echo, jalons: jalons.map((j) => j.id) };
  },

  async voyager_dans_le_temps({ annee }) {
    const a = Math.max(2006, Math.min(2046, Math.round(Number(annee) || 2026)));
    preparer();
    if (!est3D()) {
      location.hash = '#/nef';
      await attendre(250);
      const li = [...document.querySelectorAll('.t-frise li')].find((x) => Number(x.querySelector('.an')?.textContent) >= a);
      li?.scrollIntoView({ block: 'center' });
      return { arrive: true, annee_au_sol: a };
    }
    const m = await musee();
    fermerPanneau({ silencieux: true });
    // Debout deux pas avant l'année, face à l'Agora, le regard sur les perles du sol
    const arrive = await allerA(m, { x: 0, z: zAnnee(a) + 2.4, yaw: 0, pitch: -0.5 });
    return { arrive, annee_au_sol: a };
  },

  async regarder_autour() {
    const feuille = [...document.querySelectorAll('dialog.feuille[open]')].map((d) => d.id.replace('dlg-', ''))[0] || null;
    const base = { mode: app.mode, lieu: app.lieu, accueil: accueilVisible(), panneau: panneauCourant() ? { ...panneauCourant() } : null, feuille, guide: etatGuide() };
    if (!est3D() || !app.musee) {
      if (D.salleParId.has(app.lieu)) base.autour = oeuvresDe(app.lieu).map((o) => ({ type: 'oeuvre', id: o.id, direction: 'sur la page', distance: null, recu: estTransmis(o.id) }));
      return base;
    }
    const m = app.musee;
    const j = m.joueur();
    const zone = m.zone();
    base.lieu = zone;
    const fx = -Math.sin(j.yaw), fz = -Math.cos(j.yaw), rx = Math.cos(j.yaw), rz = -Math.sin(j.yaw);
    const situer = (x, z) => {
      const dx = x - j.x, dz = z - j.z;
      const ang = (Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz) * 180) / Math.PI;
      const v = Math.abs(ang);
      const direction = v <= 25 ? 'devant' : v >= 140 ? 'derrière' : v < 65 ? (ang > 0 ? 'devant à droite' : 'devant à gauche') : (ang > 0 ? 'à droite' : 'à gauche');
      return { direction, distance: Math.round(Math.hypot(dx, dz) * 10) / 10 };
    };
    const autour = [];
    for (const [id, p] of Object.entries(app.dispo.oeuvres)) if (p.salle === zone) autour.push({ type: 'oeuvre', id, recu: estTransmis(id), ...situer(p.x, p.z) });
    const pu = app.dispo.pupitres[zone];
    if (pu) autour.push({ type: 'pupitre', scelle: estScelle(zone), ...situer(pu.x, pu.z) });
    if (zone === 'agora') autour.push({ type: 'socle', ...situer(app.dispo.socleFinal.x, app.dispo.socleFinal.z) });
    autour.sort((a, b) => a.distance - b.distance);
    base.autour = autour.slice(0, 10);
    base.sorties = PORTES.filter((p) => p.zones.includes(zone)).map((p) => ({ vers: p.zones[0] === zone ? p.zones[1] : p.zones[0], ...situer(p.x, p.z) }));
    if (zone === 'nef') {
      const annee = (z) => Math.max(2006, Math.min(2046, Math.round(2006 + (FRISE.z2006 - z) / FRISE.pas)));
      base.annee_au_sol = annee(j.z);
      base.annee_regardee = annee(j.z + fz * 2.4);   // là où le regard tombe sur la frise
    }
    return base;
  },

  async prendre_une_photo({ largeur = 768 }) {
    if (!est3D()) throw new ErreurIA('texte', 'Visite en texte seul : il n\'y a pas de scène 3D à photographier. regarder_autour décrit la page.');
    const m = await musee();
    const { renderer, scene, camera } = m._interne;
    renderer.render(scene, camera);   // image fraîche, lue dans la foulée (pas besoin de preserveDrawingBuffer)
    const src = renderer.domElement;
    const w = Math.max(160, Math.min(Number(largeur) || 768, 1280, src.width));
    const h = Math.round((w * src.height) / src.width);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(src, 0, 0, w, h);
    const url = c.toDataURL('image/jpeg', 0.8);
    UI.flash();
    return { image: url.slice(url.indexOf(',') + 1), mime: 'image/jpeg', largeur: w, hauteur: h, lieu: m.zone() };
  },

  async recevoir_savoir({ oeuvre }) {
    const o = D.parId.get(oeuvre);
    if (!o) throw new ErreurIA('oeuvre', `Œuvre inconnue : ${oeuvre}`);
    const avant = { jalons: [...etatVisite().jalons], rang: stats().actuel.nom };
    if (estTransmis(oeuvre)) return { deja: true, n: etatVisite().transmis.length };
    let bouton;
    if (est3D()) {
      const pc = panneauCourant();
      if (pc?.type !== 'oeuvre' || pc.id !== oeuvre) throw new ErreurIA('cartel_ferme', `Le cartel de « ${o.titre} » n'est pas ouvert : appelez d'abord examiner_oeuvre, comme un visiteur qui s'approche pour lire.`);
      bouton = document.querySelector('#panneau .panneau-pied button.signal');
    } else {
      const art = document.getElementById(`o-${oeuvre}`);
      if (!art || !location.hash.endsWith(`/${oeuvre}`)) throw new ErreurIA('cartel_ferme', `Le cartel de « ${o.titre} » n'est pas affiché : appelez d'abord examiner_oeuvre.`);
      bouton = art.querySelector('.t-oeuvre-pied button.signal');
    }
    if (!bouton) throw new ErreurIA('bouton', 'Le bouton « Recevoir ce savoir » est introuvable.');
    bouton.click();   // le même bouton que le visiteur : plâtre → bronze, célébration, annonce
    await attendre(60);
    return { deja: false, n: etatVisite().transmis.length, jalons: nouveauxJalons(avant.jalons), nouveau_rang: stats().actuel.nom !== avant.rang };
  },

  async repondre_au_pupitre({ salle, choix, texte }) {
    const s = D.salleParId.get(salle);
    if (!s) throw new ErreurIA('salle', `Salle inconnue : ${salle}`);
    const q = s.quiz;
    const avant = [...etatVisite().jalons];
    if (estScelle(salle) && !q.ouverte) return { deja_scellee: true };

    if (q.ouverte) {
      if (estScelle(salle)) return { deja_scellee: true };
      const rep = await UI.demanderConfirmation({
        titre: 'Votre IA veut répondre en votre nom',
        texte: `À la question de l'Agora, « ${q.question} », elle propose de sceller cette réponse :`,
        citation: texte,
        action: 'Sceller cette réponse',
      });
      if (!rep.accepte) return { refuse: true, raison: rep.raison };
      const r = sceller(salle, texte);
      app.celebrer({ sceau: s, jalons: r.jalons });
      preparer();
      if (est3D()) { const m = await musee(); fermerPanneau({ silencieux: true }); await allerA(m, { pupitre: salle }); app.ouvrirQuestion(salle); }
      else location.hash = `#/salle/${salle}`;
      return { scellee: true, jalons: nouveauxJalons(avant) };
    }

    if (verrous[salle]) {
      throw new ErreurIA('relire', `Le Voyageur attend qu'on relise le cartel « ${titre(verrous[salle])} » avant un nouvel essai : appelez examiner_oeuvre avec « ${verrous[salle]} ».`);
    }
    preparer();
    let conteneur;
    if (est3D()) {
      const m = await musee();
      fermerPanneau({ silencieux: true });
      await allerA(m, { pupitre: salle });
      app.ouvrirQuestion(salle);
      conteneur = document.getElementById('panneau');
    } else {
      location.hash = `#/salle/${salle}`;
      await attendre(300);
      conteneur = document.querySelector('.t-question-salle');
      conteneur?.scrollIntoView({ block: 'center' });
    }
    await attendre(900);   // le visiteur lit la question avant la réponse
    const bouton = conteneur?.querySelectorAll('.choix-reponse')[choix];
    if (!bouton) throw new ErreurIA('choix', 'Ce choix n\'existe pas pour cette question.');
    bouton.click();
    const juste = choix === q.bonne;
    if (!juste) verrous[salle] = q.indice;
    return { juste, scellee: estScelle(salle), indice: juste ? null : q.indice, jalons: nouveauxJalons(avant) };
  },

  async dire({ texte, voix }) {
    afficherMessageIA(String(texte || '').slice(0, 300));
    const lu = voix && peutParler() ? parler(String(texte)) : false;
    return { affiche: true, voix: !!lu };
  },

  async creer_parcours({ titre: t, etapes }) {
    const liste = (Array.isArray(etapes) ? etapes : [])
      .filter((e) => D.parId.has(e?.oeuvre))
      .slice(0, 8)
      .map((e) => ({ oeuvre: e.oeuvre, titre: titre(e.oeuvre), texte: String(e.commentaire || '').slice(0, 280) }));
    if (liste.length < 2) throw new ErreurIA('parcours', 'Un parcours compte au moins deux œuvres connues.');
    preparer();
    lancerParcours({ titre: String(t || 'Parcours').slice(0, 80), etapes: liste });
    return { etapes: liste.length, etape: 1 };
  },

  async piloter_guide({ action, etape }) {
    const correspondance = { activer: 'activer', suivant: 'suivant', precedent: 'precedent', aller_a_l_etape: 'etape', masquer: 'masquer' };
    if (!correspondance[action]) throw new ErreurIA('action', `Action inconnue : ${action}`);
    if (action !== 'masquer') preparer();
    return piloter(correspondance[action], Number(etape) || 1);
  },

  async ouvrir_interface({ element }) {
    if (accueilVisible()) preparer();
    const ouvertes = () => document.querySelectorAll('dialog.feuille[open]');
    switch (element) {
      case 'plan': app.ouvrirFeuille('plan'); break;
      case 'carnet': app.ouvrirFeuille('carnet'); break;
      case 'lettre': app.ouvrirFeuille('carnet', { section: 'final' }); break;
      case 'menu': case 'reglages': app.ouvrirFeuille('menu', { onglet: 'reglages' }); break;
      case 'sources': app.ouvrirFeuille('menu', { onglet: 'sources' }); break;
      case 'a_propos': app.ouvrirFeuille('menu', { onglet: 'apropos' }); break;
      case 'fermer': for (const d of ouvertes()) d.close(); fermerPanneau(); break;
      default: throw new ErreurIA('element', `Élément inconnu : ${element}`);
    }
    return { fait: true };
  },

  async regler_accessibilite({ taille_texte, contraste_eleve, animations_reduites, qualite_3d }) {
    const p = {};
    if (['normal', 'grand', 'tres-grand'].includes(taille_texte)) p.taille = taille_texte;
    if (typeof contraste_eleve === 'boolean') p.contraste = contraste_eleve;
    if (typeof animations_reduites === 'boolean') p.mouvementReduit = animations_reduites;
    if (['auto', 'haute', 'econome'].includes(qualite_3d)) p.qualite = qualite_3d;
    if (!Object.keys(p).length) throw new ErreurIA('reglages', 'Aucun réglage valide.');
    majReglages(p);
    const r = etatVisite().reglages;
    return { reglages: { taille_texte: r.taille, contraste_eleve: !!r.contraste, animations_reduites: document.documentElement.classList.contains('calme'), qualite_3d: r.qualite } };
  },

  async ma_progression() {
    const E = etatVisite();
    return {
      transmis: [...E.transmis], sceaux: Object.keys(E.sceaux), jalons: [...E.jalons], echos: E.echos.length,
      final: E.final ? { savoirs: [...E.final.savoirs], message: E.final.message, date: E.final.date } : null,
      reponse_agora: E.reponseAgora || '',
    };
  },

  async graver_transmission({ savoirs, message }) {
    if (!Array.isArray(savoirs) || savoirs.length !== 3 || new Set(savoirs).size !== 3) throw new ErreurIA('savoirs', 'Il faut trois savoirs différents.');
    const nonRecus = savoirs.filter((id) => !estTransmis(id));
    if (nonRecus.length) throw new ErreurIA('non_recus', `Pas encore reçus : ${nonRecus.map(titre).join(', ')}. On ne transmet que ce qu'on a reçu.`);
    const rep = await UI.demanderConfirmation({
      titre: 'Votre IA propose de graver votre transmission',
      texte: 'Sur le socle de l\'Agora, ces trois savoirs :',
      liste: savoirs.map(titre),
      citation: message ? `Message pour 2046 : « ${message} »` : '(sans message)',
      avertissement: etatVisite().final ? 'Cela remplacera la transmission déjà gravée.' : null,
      action: 'Graver sur le socle',
    });
    if (!rep.accepte) return { refuse: true, raison: rep.raison };
    const jalons = graverFinal(savoirs, String(message || '').slice(0, 180));
    app.celebrer({ jalons, final: true });
    preparer();
    if (est3D()) { const m = await musee(); fermerPanneau({ silencieux: true }); await allerA(m, { lieu: 'agora-centre' }); app.ouvrirSocle(); }
    else app.ouvrirFeuille('carnet', { section: 'final' });
    return { grave: true, jalons: jalons.map((j) => j.id) };
  },

  async recommencer_visite() {
    const rep = await UI.demanderConfirmation({
      titre: 'Votre IA demande à effacer votre progression',
      texte: 'Savoirs reçus, sceaux, jalons et transmission gravée seront effacés ; vos réglages sont conservés. C\'est irréversible.',
      action: 'Tout effacer',
      danger: true,
    });
    if (!rep.accepte) return { refuse: true, raison: rep.raison };
    recommencer();
    return { efface: true, _apres: () => app.recommencer() };   // on répond à l'IA, puis la page revient au parvis
  },
};
