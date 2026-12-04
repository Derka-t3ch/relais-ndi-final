/* =========================================================
   RELAIS — chef d'orchestre
   Charge les contenus, choisit le mode (3D ou texte), relie l'interface,
   la progression et la scène. La 3D n'est importée que si elle est utilisée.
   ========================================================= */

import { D, chargerDonnees, voisine, salleDe } from './donnees.js';
import { chargerEtat, etat, surChangement, ensembleTransmis, majReglages, marquerVenu, stats } from './etat.js';
import { disposition, murs, ZONES, FIL } from './plan-musee.js';
import { annoncer, el } from './outils.js';
import { initHud, majHud, majLieu, bandeauSalle, signaler, majBoutonGuide } from './ui/hud.js';
import { initPanneau, ouvrirOeuvrePanneau, ouvrirQuestionPanneau, ouvrirSoclePanneau, ouvrirIntrouvablePanneau, fermerPanneau, panneauCourant } from './ui/cartel.js';
import { initTable, remplirTable } from './ui/table.js';
import { initHeist } from './ui/heist.js';
import { initGuide, activerGuide, desactiverGuide, basculerGuide, restaurerGuide, guideActif } from './ui/guide.js';
import { initPlan, majMinicarte, remplirPlan } from './ui/plan.js';
import { initCarnet, remplirCarnet } from './ui/carnet.js';
import { initMenu, remplirMenu, appliquerReglages } from './ui/menu.js';
import { initAccueil, montrerAccueil, cacherAccueil, accueilVisible, cadrerAccueil } from './ui/accueil.js';
import { initTexte, rendreTexte, majTexte } from './ui/texte.js';
import { initCopilote, remplirCopilote, poserQuestion } from './ui/copilote.js';   // défi 2 : copilote IA
import { initIA } from './ia.js';                                                // défi MCP : liaison avec une IA
import { initAssistant } from './ui/assistant.js';                               // défi MCP : assistant holographique
import { ouvrirSalon, fermerSalon, salonOuvert, ROUTE_SALON } from './salon/salon.js';

const app = {
  mode: '3d',
  musee: null,
  pret: null,
  dispo: null,
  lieu: null,
  reglagesActifs: null,
};
window.__relais = app; // utile au débogage et aux tests automatisés

/* ---------- Routes ---------- */
function lireRoute() {
  let p;
  try { p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent); }
  catch { p = ['?']; }
  if (!p.length) return { type: 'accueil' };
  if (p[0] === 'hall' || p[0] === 'nef' || p[0] === 'parvis') return { type: p[0] };
  if (p[0] === 'salon') return { type: 'salon' };
  if (p[0] === 'salle' && D.salleParId.has(p[1])) {
    const oeuvre = p[2] && D.parId.get(p[2])?.salle === p[1] ? p[2] : null;
    return { type: 'salle', id: p[1], oeuvre };
  }
  // Une porte qui n'existe pas : 404 — Vault Not Found
  return { type: 'introuvable', chemin: `#/${p.join('/')}`.slice(0, 80) };
}

function ecrireRoute(hash) {
  if (location.hash === hash) return;
  history.replaceState(null, '', hash);
}

const hashLieu = (lieu) => (D.salleParId.has(lieu) ? `#/salle/${lieu}` : lieu === 'nef' || lieu === 'hall' ? `#/${lieu}` : lieu === 'parvis' ? '#/' : null);

/* ---------- Navigation commune ---------- */
app.allerVersCible = (cible, opts = {}) => {
  if (app.mode === 'texte') {
    if (cible.oeuvre) location.hash = `#/salle/${D.parId.get(cible.oeuvre).salle}/${cible.oeuvre}`;
    else if (cible.pupitre) { location.hash = `#/salle/${cible.pupitre}`; setTimeout(() => document.querySelector('.t-question-salle')?.scrollIntoView({ block: 'center' }), 80); }
    else if (cible.lieu === 'agora-centre') { location.hash = '#/salle/agora'; setTimeout(() => document.getElementById('socle-titre')?.scrollIntoView({ block: 'center' }), 80); }
    else if (cible.lieu === 'carrefour') location.hash = '#/nef';
    else location.hash = hashLieu(cible.lieu) || '#/hall';
    return;
  }
  quandPret((m) => {
    if (accueilVisible()) cacherAccueil();
    if (cible.oeuvre) { app.ouvrirOeuvre(cible.oeuvre, { aller: true }); return; }
    if (cible.pupitre) {
      if (panneauCourant()?.type !== 'question') fermerPanneau({ silencieux: true });
      m.aller({ pupitre: cible.pupitre }, { surArrivee: () => ouvrirQuestion(cible.pupitre) });
      return;
    }
    if (cible.lieu === 'agora-centre') {
      fermerPanneau({ silencieux: true });
      m.aller({ lieu: 'agora-centre' }, { surArrivee: () => { if (opts.parGuide) ouvrirSocle(); } });
      return;
    }
    fermerPanneau({ silencieux: true });
    m.aller({ lieu: cible.lieu });
  });
};

app.ouvrirOeuvre = (id, opts = {}) => {
  const o = D.parId.get(id);
  if (!o) return;
  if (app.mode === 'texte') { location.hash = `#/salle/${o.salle}/${id}`; return; }
  ouvrirOeuvrePanneau(id, { focus: !!opts.focus });
  decalerPourPanneau();
  ecrireRoute(`#/salle/${o.salle}/${id}`);
  if (opts.aller) quandPret((m) => m.aller({ oeuvre: id }));
};

function ouvrirQuestion(salle, opts = {}) {
  ouvrirQuestionPanneau(salle, opts);
  decalerPourPanneau();
  if (app.mode === '3d') ecrireRoute(hashLieu(salle));   // l'adresse ne désigne plus l'œuvre d'avant
}

function ouvrirSocle(opts = {}) {
  ouvrirSoclePanneau(opts);
  decalerPourPanneau();
  if (app.mode === '3d') ecrireRoute(hashLieu('agora'));
}
app.ouvrirQuestion = ouvrirQuestion;
app.ouvrirSocle = ouvrirSocle;

function decalerPourPanneau() {
  if (!app.musee) return;
  const p = document.getElementById('panneau');
  const large = window.innerWidth > 720 && !p.hidden;
  app.musee.decalerVue(large ? p.getBoundingClientRect().width + 14 : 0);
}

app.surPanneauFerme = (etait) => {
  if (app.mode !== '3d') return;
  app.musee?.decalerVue(0);
  if (etait?.type === 'oeuvre') {
    const h = hashLieu(app.lieu);
    if (h) ecrireRoute(h);
  }
  if (document.activeElement === document.body || document.getElementById('panneau').contains(document.activeElement)) app.musee?.focus();
};

app.fermerPanneau = () => fermerPanneau();

/* ---------- Feuilles : une seule à la fois ---------- */
app.ouvrirFeuille = (nom, opts = {}) => {
  const d = document.getElementById(`dlg-${nom}`);
  if (!d) return;
  for (const autre of document.querySelectorAll('dialog.feuille[open]')) if (autre !== d) autre.close();
  if (nom !== 'copilote' && (nom !== 'menu' || app.mode === '3d')) fermerPanneau({ silencieux: true });
  app.musee?.decalerVue(0);
  if (nom === 'plan') remplirPlan();
  if (nom === 'carnet') remplirCarnet(opts);
  if (nom === 'menu') remplirMenu(opts.onglet);
  if (nom === 'copilote') remplirCopilote();
  if (nom === 'table') remplirTable(opts);
  if (!d.open) d.showModal();
  app.musee?.pause();
};

/** Ouvre la Table de Casse, en lui disant où se trouve le visiteur (pour le « prochain coup ») */
app.ouvrirTable = () => {
  const p = panneauCourant();
  app.ouvrirFeuille('table', { oeuvre: p?.type === 'oeuvre' ? p.id : null, salle: D.salleParId.has(app.lieu) ? app.lieu : null });
};

/** Conduit au bluff du Voyageur d'une œuvre (depuis la feuille de la table) */
app.allerAuBluff = (id) => {
  const o = D.parId.get(id);
  if (!o) return;
  const viser = (selecteur) => {
    const t = document.querySelector(selecteur);
    if (!t) return false;
    t.scrollIntoView({ block: 'start', behavior: document.documentElement.classList.contains('calme') ? 'auto' : 'smooth' });
    t.focus({ preventScroll: true });
    return true;
  };
  if (app.mode === 'texte') {
    location.hash = `#/salle/${o.salle}/${id}`;
    setTimeout(() => viser(`#o-${id} .table.bluff`), 120);
    return;
  }
  app.ouvrirOeuvre(id, { aller: true });
  requestAnimationFrame(() => viser('#panneau .table.bluff'));
};

app.surFeuilleFermee = () => {
  if (!document.querySelector('dialog.feuille[open]')) app.musee?.reprendre();
};

app.basculerGuide = () => basculerGuide();

/* ---------- Le Salon Souterrain ---------- */
/** Descend au salon : l'adresse #/salon suffit, la route fait le reste (et le bouton « précédent » remonte) */
app.ouvrirSalon = () => {
  for (const d of document.querySelectorAll('dialog.feuille[open]')) d.close();
  if (location.hash === ROUTE_SALON) entrerSalon();
  else location.hash = ROUTE_SALON;
};

function entrerSalon() {
  if (salonOuvert()) return;
  if (accueilVisible()) cacherAccueil();
  marquerVenu();
  fermerPanneau({ silencieux: true });
  ouvrirSalon(app, {
    surFermer: () => {
      // en remontant, on retrouve le lieu du musée où l'on était
      if (location.hash === ROUTE_SALON) ecrireRoute(hashLieu(app.lieu) || '#/hall');
      if (app.mode === 'texte') routerTexte();
      else app.musee?.focus();
    },
  });
}

/** Heist Log : une référence débloquée s'annonce comme un jalon, en plus discret */
app.signalerRef = (r) => signaler('Heist Log', r.titre, { ref: true });
app.surGuideMasque = () => {};

/* ---------- Célébrations (discrètes) ---------- */
app.celebrer = (d = {}) => {
  if (d.id) {
    majHud(true);
    if (d.nouveauRang) signaler('Nouveau rang', d.nouveauRang.nom);
  }
  if (d.sceau) signaler('Salle scellée', d.sceau.nom, { sceau: true, couleur: d.sceau.accent });
  if (d.final) signaler('Témoin passé', 'Votre transmission est gravée');
  if (d.casse) signaler(d.casse.titre, d.casse.texte, { casse: true });
  for (const j of d.jalons || []) signaler('Jalon atteint', j.nom);
};

/* ---------- Entrée dans le musée ---------- */
app.entrer = ({ guide }) => {
  marquerVenu();
  cacherAccueil({ anime: true });
  if (app.mode === 'texte') {
    if (guide) activerGuide({ depuisDebut: stats().n === 0 });
    else if (!location.hash || location.hash === '#/') location.hash = '#/hall';
    return;
  }
  document.getElementById('minicarte').hidden = false;
  quandPret((m) => {
    majMinicarte(m.joueur());   // dessinée tout de suite, pas au premier pas
    const surParvis = m.zone() === 'parvis';
    m.entrer();
    annoncer(surParvis ? 'La grande porte s\'ouvre. Vous entrez dans le hall.' : 'Vous entrez dans le hall.');
    // le guide attend que la porte soit ouverte : la première image reste celle de l'entrée
    const calme = document.documentElement.classList.contains('calme');
    if (guide) setTimeout(() => activerGuide({ depuisDebut: stats().n === 0 }), surParvis && !calme ? 2600 : 250);
    m.focus();
  });
};

app.changerMode = (mode) => {
  majReglages({ texteSeul: mode === 'texte' });
  location.reload();
};

app.recommencer = () => {
  history.replaceState(null, '', '#/');
  location.reload();
};

function quandPret(f) {
  if (app.musee) { f(app.musee); return; }
  app.pret?.then((m) => m && f(m));
}

/* ---------- Mode texte ---------- */
function routerTexte() {
  const r = lireRoute();
  if (r.type === 'salon') { if (!salonOuvert()) { rendreTexte({ type: 'hall', focus: false }); entrerSalon(); } return; }
  if (salonOuvert()) fermerSalon();
  if (r.type === 'accueil') { rendreTexte({ type: 'hall', focus: false }); if (!etat().dejaVenu) montrerAccueil(); return; }
  cacherAccueil();
  rendreTexte(r);
  app.lieu = r.type === 'salle' ? r.id : r.type === 'introuvable' ? 'hall' : r.type;
  majLieu(app.lieu === 'accueil' ? null : app.lieu);
}

/* ---------- Mode 3D ---------- */
function webgl2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

/* Les textures de la 3D (titres, cartels, signalétique) sont dessinées dans des toiles :
   les polices doivent être prêtes avant, sinon le texte serait figé dans la police de secours. */
function chargerPolices() {
  if (!document.fonts?.load) return Promise.resolve();
  const faces = ['400 20px Newsreader', 'italic 400 20px Newsreader', '600 20px Archivo', '300 20px "Archivo Large"', '700 20px "Archivo Etroit"',
    '500 20px "Bodoni Moda"', 'italic 400 20px "Bodoni Moda"'];
  const attente = new Promise((r) => setTimeout(r, 3000));   // réseau lent : on n'attend pas indéfiniment
  return Promise.race([Promise.all(faces.map((f) => document.fonts.load(f).catch(() => null))), attente]);
}

/* V4 : pendant que le musée se construit, son plan se trace en laiton sur l'ardoise,
   comme un dessin d'architecte : les murs, les sols, puis le fil du parcours. */
function tracerRideau() {
  const hote = document.querySelector('#rideau .rideau-plan');
  if (!hote || hote.firstChild) return;
  const M = murs().filter((m) => !m.invisible);
  const A = ZONES.agora;
  let x0 = Infinity, x1 = -Infinity, z0 = A.cz - A.r, z1 = -Infinity;
  for (const m of M) {
    x0 = Math.min(x0, m.ax, m.bx); x1 = Math.max(x1, m.ax, m.bx);
    z1 = Math.max(z1, m.az, m.bz);
  }
  x0 = Math.min(x0, A.cx - A.r); x1 = Math.max(x1, A.cx + A.r);
  const marge = 2, f = (v) => v.toFixed(2);
  const vb = `${f(x0 - marge)} ${f(z0 - marge)} ${f(x1 - x0 + marge * 2)} ${f(z1 - z0 + marge * 2)}`;
  const dMurs = M.map((m) => `M${f(m.ax)} ${f(m.az)}L${f(m.bx)} ${f(m.bz)}`).join('');
  const dSols = Object.entries(ZONES).filter(([, zo]) => !zo.exterieur && zo.type === 'rect')
    .map(([, zo]) => `M${f(zo.x0 + 0.8)} ${f(zo.z0 + 0.8)}H${f(zo.x1 - 0.8)}V${f(zo.z1 - 0.8)}H${f(zo.x0 + 0.8)}Z`).join('');
  const rA = A.r;
  const dRotonde = `M${f(A.cx - rA + 1.2)} ${f(A.cz)}a${rA - 1.2} ${rA - 1.2} 0 1 0 ${f((rA - 1.2) * 2)} 0a${rA - 1.2} ${rA - 1.2} 0 1 0 ${f(-(rA - 1.2) * 2)} 0`;
  const dFil = FIL.filter(([, z]) => z <= z1).map(([x, z], i) => `${i ? 'L' : 'M'}${f(x)} ${f(z)}`).join('');
  // --u : mètres par pixel affiché, pour des traits fins quelle que soit l'échelle
  const largeurAffichee = Math.max(160, Math.min(innerWidth * (innerWidth > 720 ? 0.34 : 0.46), innerHeight * (innerWidth > 720 ? 0.46 : 0.3)));
  const u = (x1 - x0 + marge * 2) / largeurAffichee;
  hote.innerHTML = `<svg viewBox="${vb}" role="presentation" style="--u:${u.toFixed(4)}">
    <path class="trace fine" pathLength="1" d="${dSols}"/>
    <path class="trace" pathLength="1" d="${dMurs}${dRotonde}"/>
    <path class="trace fil" pathLength="1" d="${dFil}"/>
  </svg><p class="rideau-legende">Ouverture du musée<span class="rideau-pc" aria-hidden="true"></span></p><span class="rideau-jauge" aria-hidden="true"></span>`;
}

async function demarrer3D() {
  document.getElementById('scene').hidden = false;
  tracerRideau();
  const [{ creerMusee }] = await Promise.all([import('./3d/musee.js'), chargerPolices()]);
  const S = etat();
  const m = await creerMusee({
    canvas: document.getElementById('canvas3d'),
    conteneur: document.getElementById('scene'),
    D, dispo: app.dispo,
    transmis: ensembleTransmis(),
    sceaux: { ...S.sceaux },
    final: S.final,
    reglages: app.reglagesActifs,
    rappels: {
      surZone: (id, { initial } = {}) => {
        if (!id || id === app.lieu) return;
        app.lieu = id;
        majLieu(id);
        // un panneau ouvert nomme déjà la salle : pas de bandeau par-dessus (rien ne s'empile)
        if (!initial && !accueilVisible() && !panneauCourant()) bandeauSalle(id);
        if (panneauCourant()?.type !== 'oeuvre') { const h = hashLieu(id); if (h && !accueilVisible()) ecrireRoute(h); }
        majMinicarte();
      },
      surOeuvre: (id) => { if (panneauCourant()?.id !== id) app.ouvrirOeuvre(id, { aller: true }); },
      surPupitre: (salle) => { app.musee?.aller({ pupitre: salle }); ouvrirQuestion(salle); },
      surSocleFinal: () => { app.musee?.aller({ lieu: 'agora-centre' }); ouvrirSocle(); },
      surDeplacement: (j) => majMinicarte(j),
      // V5 : avancement de la construction, affiché sous le plan qui se trace
      progres: (f) => {
        const r = document.getElementById('rideau');
        if (!r) return;
        r.style.setProperty('--charge', f.toFixed(3));
        const pc = r.querySelector('.rideau-pc');
        if (pc) pc.textContent = ` · ${Math.round(f * 100)} %`;
      },
      surInteraction: () => document.getElementById('indice')?.classList.add('cache'),
      infoSurvol: (cible) => {
        if (cible.oeuvre) {
          const o = D.parId.get(cible.oeuvre);
          return { etiquette: `${o.annee} · ${salleDe(o.id).nom}`, titre: o.titre, etat: ensembleTransmis().has(o.id) ? 'Savoir reçu' : 'Cliquer pour examiner', accent: salleDe(o.id).accent };
        }
        if (cible.pupitre) { const s = D.salleParId.get(cible.pupitre); return { etiquette: 'Pupitre', titre: 'La question du Voyageur', etat: etat().sceaux[s.id] ? 'Salle scellée' : 'Sceller la salle', accent: s.accent }; }
        if (cible.socle) return { etiquette: 'Agora', titre: 'Le socle du témoin', etat: etat().final ? 'Transmission gravée' : 'Passer le témoin', accent: '#3D3552' };
        if (cible.porte) return { etiquette: 'Entrée', titre: 'La grande porte', etat: 'Entrer dans le musée', accent: '#a8844a' };
        return null;
      },
    },
  });
  app.musee = m;
  return m;
}

/* ---------- Clavier global ---------- */
function clavier(e) {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target;
  if (salonOuvert()) return;   // le salon a son propre clavier
  if (document.querySelector('dialog.feuille[open]')) return;
  if (t.closest?.('input, textarea, select, [contenteditable]')) return;
  const k = e.key.toLowerCase();
  // L'IA (défi 2) s'ouvre aussi depuis l'accueil (touche I), où elle est présentée
  if (k === 'i') { e.preventDefault(); setTimeout(() => app.ouvrirFeuille('copilote')); return; } // après la frappe, pour que le « i » ne s'écrive pas dans le champ
  if (accueilVisible()) return;
  if (k === 'escape') {
    if (panneauCourant()) { fermerPanneau(); e.preventDefault(); }
    return;
  }
  if (k === 'g') { basculerGuide(); e.preventDefault(); return; }
  if (k === 'p') { app.ouvrirFeuille('plan'); e.preventDefault(); return; }
  if (k === 'c') { app.ouvrirFeuille('carnet'); e.preventDefault(); return; }
  if (k === 'm') { const b = document.getElementById('btn-ia'); if (!b.hidden) { b.click(); e.preventDefault(); } return; }   // liaison MCP
  if (k === 't') { app.ouvrirTable(); e.preventDefault(); return; }
  if (k === 'u') { app.ouvrirSalon(); e.preventDefault(); return; }
  if (app.mode !== '3d' || !app.musee) return;
  const dansPanneau = !!t.closest?.('#panneau, #guide, .hud');
  if (k === 'n' || k === 'b') {
    const ref = panneauCourant()?.type === 'oeuvre' ? panneauCourant().id : app.musee.oeuvreProche();
    const cible = ref ? voisine(ref, k === 'n' ? 1 : -1) : D.oeuvres[0];
    app.ouvrirOeuvre(cible.id, { aller: true, focus: dansPanneau });
    e.preventDefault();
    return;
  }
  if (k === 'enter' && !dansPanneau && (t === document.body || t.id === 'canvas3d')) {
    const v = app.musee.cibleVisee();
    if (v?.oeuvre) { app.ouvrirOeuvre(v.oeuvre, { aller: true, focus: true }); e.preventDefault(); }
    else if (v?.pupitre) { app.musee.aller({ pupitre: v.pupitre }); ouvrirQuestion(v.pupitre, { focus: true }); e.preventDefault(); }
    else if (v?.socle) { ouvrirSocle({ focus: true }); e.preventDefault(); }
  }
}

/* ---------- Démarrage ---------- */
async function init() {
  try {
    await chargerDonnees();
  } catch (err) {
    document.getElementById('contenu').replaceChildren(el('div', { class: 'texte-col' },
      el('h1', {}, 'Le musée n\'a pas pu ouvrir'),
      el('p', {}, 'Les contenus n\'ont pas pu être lus. Lancez le site depuis un petit serveur local (voir le fichier LISEZMOI) plutôt qu\'en ouvrant index.html directement.'),
      el('p', {}, el('code', {}, String(err.message || err)))));
    document.body.classList.remove('chargement');
    document.body.classList.add('mode-texte');
    return;
  }
  chargerEtat();
  app.dispo = disposition(D.oeuvres);
  app.reglagesActifs = appliquerReglages(etat().reglages);

  initHud(app);
  initPanneau(app);
  initGuide(app);
  initPlan(app);
  initCarnet(app);
  initMenu(app);
  initAccueil(app);
  initTexte(app);
  initTable(app);
  initHeist(app);

  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => {
    app.reglagesActifs = appliquerReglages(etat().reglages);
    app.musee?.reglages(app.reglagesActifs);
  });

  surChangement((type, detail) => {
    if (type === 'reglages') {
      app.reglagesActifs = appliquerReglages(detail);
      app.musee?.reglages(app.reglagesActifs);
      return;
    }
    if (type === 'guide' || type === 'ref') return;
    majHud();
    majTexte();
    majMinicarte();
    if (app.musee) {
      if (type === 'transmis') app.musee.majTransmis(ensembleTransmis(), detail.id);
      if (type === 'sceau') app.musee.majSceaux({ ...etat().sceaux });
      if (type === 'final') app.musee.majFinal(etat().final);
    }
  });

  window.addEventListener('keydown', clavier);
  window.addEventListener('resize', () => { if (accueilVisible()) cadrerAccueil(); else decalerPourPanneau(); });

  // Défi 2 : copilote IA (bouton « IA », touche I)
  initCopilote(app);
  // Lien de test pour le jury : ?ia=question ouvre l'IA et pose la question
  const questionJury = new URLSearchParams(location.search).get('ia');
  if (questionJury) setTimeout(() => { app.ouvrirFeuille('copilote'); poserQuestion(questionJury); }, 600);

  // Liaison avec une IA : seulement si le site est servi par le serveur MCP (serveur/relais_mcp.py)
  initIA(app);
  // Assistant de visite intégré (bouton en bas à droite) : il commande les mêmes fonctions que le visiteur
  initAssistant(app);

  const route = lireRoute();
  const veut3D = !etat().reglages.texteSeul && webgl2();
  app.mode = veut3D ? '3d' : 'texte';

  if (app.mode === 'texte') {
    document.body.classList.remove('chargement');
    document.body.classList.add('mode-texte');
    window.addEventListener('hashchange', routerTexte);
    chargerPolices().then(() => majMinicarte());
    routerTexte();
    restaurerGuide();
    if (!veut3D && !etat().reglages.texteSeul) annoncer('La 3D n\'est pas disponible sur cet appareil : voici la visite en texte.');
    return;
  }

  // Mode 3D : l'accueil s'affiche tout de suite, la scène se construit derrière.
  document.body.classList.add('mode-3d');
  if (route.type === 'accueil') montrerAccueil();
  app.pret = demarrer3D().then((m) => {
    document.body.classList.remove('chargement');
    if (route.type === 'accueil') { m.positionner({ lieu: 'parvis' }); cadrerAccueil(); }
    else {
      document.getElementById('minicarte').hidden = false;
      marquerVenu();
      appliquerRoute3D(route, { instantane: true });
      restaurerGuide();
    }
    majMinicarte(m.joueur());
    window.addEventListener('hashchange', () => appliquerRoute3D(lireRoute()));
    return m;
  }).catch((err) => {
    console.error(err);
    app.musee = null;
    app.mode = 'texte';
    document.getElementById('scene').hidden = true;
    document.body.classList.remove('chargement', 'mode-3d');
    document.body.classList.add('mode-texte');
    cacherAccueil();
    window.addEventListener('hashchange', routerTexte);
    routerTexte();
    annoncer('La 3D n\'a pas pu se charger : voici la visite en texte.');
    return null;
  });
}

function appliquerRoute3D(r, { instantane = false } = {}) {
  const m = app.musee;
  if (!m) return;
  if (r.type === 'salon') {
    if (instantane) m.positionner({ lieu: 'hall' });
    entrerSalon();
    return;
  }
  if (salonOuvert()) fermerSalon();
  if (r.type === 'accueil') { fermerPanneau({ silencieux: true }); m.positionner({ lieu: 'parvis' }); montrerAccueil(); return; }
  if (accueilVisible()) cacherAccueil();
  document.getElementById('minicarte').hidden = false;
  if (r.type === 'introuvable') {
    if (instantane) m.positionner({ lieu: 'hall' });
    ouvrirIntrouvablePanneau(r.chemin, { focus: true });
    decalerPourPanneau();
    return;
  }
  if (r.type === 'salle' && r.oeuvre) {
    app.ouvrirOeuvre(r.oeuvre, { aller: !instantane });   // panneau d'abord : pas de bandeau de salle par-dessus
    if (instantane) m.positionner({ oeuvre: r.oeuvre });
    return;
  }
  const lieu = r.type === 'salle' ? r.id : r.type;
  fermerPanneau({ silencieux: true });
  if (instantane) m.positionner({ lieu });
  else m.aller({ lieu });
}

init();

export { app, majBoutonGuide, desactiverGuide, guideActif };
