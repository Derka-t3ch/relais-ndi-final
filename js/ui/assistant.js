/* =========================================================
   RELAIS — l'assistant : l'hologramme, sa bulle, sa barre de dialogue
   Un bouton-projecteur, en bas à droite de chaque écran (accueil compris),
   fait apparaître ou disparaître l'hologramme. Un clic sur lui ouvre la
   petite barre de dialogue en bas de l'écran ; ses réponses s'affichent
   dans une bulle, près de sa tête.

   Ce module ne fait qu'afficher. Comprendre et agir, c'est js/assistant/
   (inchangé : il reçoit exactement les mêmes appels qu'avant) ;
   dessiner l'hologramme, c'est ./hologramme.js.
   ========================================================= */

import { el, annoncer } from '../outils.js';
import { initMoteur, demander, historique, ajouter, oublier, noterOuvert } from '../assistant/moteur.js';
import { SUGGESTIONS } from '../assistant/comprehension.js';
import { creerHologramme } from './hologramme.js';

const BIENVENUE = [
  'Bonjour et bienvenue ! Je suis votre assistant personnel pour votre visite du Musée Relais.',
  'Je suis là pour vous accompagner et rendre votre expérience plus agréable et interactive.',
  'Je peux notamment :',
  '- vous guider dans le musée : une salle, une œuvre, une année de la frise ;',
  '- vous présenter les œuvres et les salles, et vous dire où elles se trouvent ;',
  '- répondre à vos questions sur le musée et le Voyageur ;',
  '- organiser votre parcours : le plus court, les incontournables, une époque, un thème ;',
  '- vous donner un indice au pupitre d\'une salle, sans la réponse ;',
  '- piloter le guide, ouvrir le plan ou votre carnet, lire un cartel à voix haute, agrandir le texte…',
  'N\'hésitez pas à me demander ce que vous souhaitez, je suis là pour vous aider !',
].join('\n');

const bienvenue = () => ({ role: 'assistant', texte: BIENVENUE, choix: SUGGESTIONS.map((d) => ({ libelle: d, demande: d })) });
const petitEcran = () => window.matchMedia('(max-width: 720px)').matches;
const calme = () => document.documentElement.classList.contains('calme');
const borne = (x, a, b) => Math.min(b, Math.max(a, x));

let racine, zoneHolo, cible, projecteur, pastille, bulle, corps, nav, position, prec, suiv, saisie, champ, envoyer, modeTexte;
let holo;

/* L'état de l'affichage. Les sept états visuels en découlent (etatVisuel) :
   absent, apparition, disponible, interaction, reflexion, reponse, disparition. */
const ui = { present: false, transition: null, barre: false, occupe: false, parle: false, vue: false };
let voulu = null;          // bascule demandée pendant une transition : jouée à la fin
let tourVu = -1;           // l'échange montré dans la bulle (-1 : le dernier)
let minuterieParle = 0, minuterieInvite = 0, minuterieSortie = 0, placement = 0;

function etatVisuel() {
  if (ui.transition) return ui.transition;
  if (!ui.present) return 'absent';
  if (ui.occupe) return 'reflexion';
  if (ui.parle) return 'reponse';
  if (ui.barre) return 'interaction';
  return 'disponible';
}

function rafraichir() {
  const e = etatVisuel();
  racine.dataset.etat = e;
  holo.etat(e);
}

/* ---------- Mise en forme sûre (aucun HTML injecté) ---------- */
function enLigne(texte) {
  // **gras** seulement ; tout le reste est du texte
  return String(texte).split(/(\*\*[^*]+\*\*)/).filter(Boolean)
    .map((m) => (/^\*\*[^*]+\*\*$/.test(m) ? el('strong', {}, m.slice(2, -2)) : document.createTextNode(m)));
}

function miseEnForme(texte) {
  const blocs = [];
  for (const para of String(texte || '').split(/\n{2,}/)) {
    const lignes = para.split('\n').filter((l) => l.trim());
    let liste = null;
    for (const l of lignes) {
      const puce = /^\s*[-•]\s+(.*)$/.exec(l);
      if (puce) {
        if (!liste) { liste = el('ul'); blocs.push(liste); }
        liste.append(el('li', {}, ...enLigne(puce[1])));
      } else {
        liste = null;
        blocs.push(el('p', {}, ...enLigne(l)));
      }
    }
  }
  return blocs;
}

const texteBrut = (t) => String(t || '').replace(/\*\*/g, '').replace(/^\s*[-•]\s+/gm, '').replace(/\s+/g, ' ').trim();

/* ---------- Les échanges : une question du visiteur et ses réponses ---------- */
function tours() {
  const t = [];
  for (const m of historique()) {
    if (m.role === 'visiteur' || !t.length) t.push({ question: null, reponses: [] });
    if (m.role === 'visiteur') t[t.length - 1].question = m;
    else t[t.length - 1].reponses.push(m);
  }
  return t;
}

function blocQuestion(m) {
  return el('p', { class: 'holo-msg de-visiteur' }, el('span', { class: 'holo-qui' }, 'Vous'), el('span', { class: 'visuellement-cache' }, ' : '), el('span', {}, m.texte));
}

function blocReponse(m) {
  const d = el('div', { class: 'holo-msg de-assistant' }, el('span', { class: 'visuellement-cache' }, 'Assistant : '));
  if (m.action) {
    d.append(el('span', { class: `holo-action ${m.action === 'ok' ? 'ok' : 'echec'}` },
      m.action === 'ok' ? 'Action effectuée' : 'Action impossible'));
  }
  d.append(el('div', { class: 'holo-texte' }, ...miseEnForme(m.texte)));
  return d;
}

function blocPuces(choix) {
  return el('div', { class: 'assistant-choix', role: 'group', 'aria-label': 'Propositions' },
    choix.slice(0, 8).map((c, i) => el('button', { type: 'button', class: 'assistant-puce', style: `--i:${i}`, onclick: () => choisir(c) }, c.libelle)));
}

function blocReflexion(texte) {
  return el('p', { class: 'holo-reflexion', 'aria-hidden': 'true' },
    el('span', { class: 'holo-points' }, el('i'), el('i'), el('i')), el('span', { class: 'holo-reflexion-texte' }, texte));
}

const estDernierTour = () => tourVu < 0 || tourVu >= tours().length - 1;

/* ---------- La bulle ---------- */
function rendreBulle({ nouveau = null } = {}) {
  const t = tours();
  const n = t.length;
  corps.replaceChildren();
  nav.hidden = n < 2;
  if (!n) return;
  const i = tourVu < 0 || tourVu >= n ? n - 1 : tourVu;
  const tour = t[i];
  const h = historique();
  const fin = h[h.length - 1];
  let neuf = null;
  if (tour.question) {
    const q = blocQuestion(tour.question);
    if (nouveau === tour.question) { q.classList.add('holo-entre'); neuf = q; }
    corps.append(q);
  }
  for (const m of tour.reponses) {
    const b = blocReponse(m);
    if (m === nouveau) {
      b.classList.add('holo-entre');
      [...b.querySelector('.holo-texte').children].forEach((x, k) => x.style.setProperty('--i', Math.min(k, 8)));
      neuf = b;
    }
    corps.append(b);
  }
  // Les propositions ne restent cliquables que sous le dernier message
  if (i === n - 1 && fin?.role === 'assistant' && fin.choix?.length) {
    const p = blocPuces(fin.choix);
    if (nouveau === fin) p.classList.add('holo-entre');
    corps.append(p);
  }
  if (i === n - 1 && ui.occupe) corps.append(blocReflexion(ui.occupe));
  position.textContent = `${i + 1} / ${n}`;
  position.setAttribute('aria-label', `Échange ${i + 1} sur ${n}`);
  prec.disabled = i === 0;
  suiv.disabled = i === n - 1;
  // Une longue réponse se lit depuis son début, sans déformer la bulle : elle défile.
  // Dans une bulle très basse, on montre d'emblée la réponse plutôt que la question.
  if (!neuf && bulle.classList.contains('basse')) neuf = corps.querySelector('.de-assistant');
  requestAnimationFrame(() => {
    corps.scrollTop = neuf?.classList.contains('de-assistant') ? Math.max(0, neuf.offsetTop - 6) : 0;
  });
}

function rejouer(n, classe) {
  n.classList.remove(classe);
  void n.offsetWidth;
  n.classList.add(classe);
}

function montrerBulle({ anime = true } = {}) {
  ui.vue = true;
  if (!ui.present || ui.transition) return;
  clearTimeout(minuterieSortie);
  bulle.classList.remove('sort');
  if (bulle.hidden) {
    bulle.hidden = false;
    if (anime) rejouer(bulle, 'entre');
  }
  placer();
}

function cacherBulle({ garder = false } = {}) {
  if (!garder) ui.vue = false;
  if (bulle.hidden) return;
  if (calme()) { bulle.hidden = true; return; }
  bulle.classList.remove('entre');
  bulle.classList.add('sort');
  clearTimeout(minuterieSortie);
  minuterieSortie = setTimeout(() => { bulle.hidden = true; bulle.classList.remove('sort'); }, 260);
}

/* ---------- La barre de dialogue ---------- */
function ouvrirBarre({ focus = true } = {}) {
  if (!ui.present || ui.transition) return;
  if (!ui.barre) {
    ui.barre = true;
    saisie.hidden = false;
    rejouer(saisie, 'entre');
    document.body.classList.add('assistant-barre');
    cible.setAttribute('aria-expanded', 'true');
    racine.classList.remove('invite');
    holo.onde();
  }
  tourVu = -1;
  rendreBulle();
  montrerBulle();
  rafraichir();
  placer();
  if (focus) champ.focus({ preventScroll: true });
}

function fermerBarre({ focus = false } = {}) {
  if (!ui.barre) return;
  ui.barre = false;
  saisie.hidden = true;
  document.body.classList.remove('assistant-barre');
  cible.setAttribute('aria-expanded', 'false');
  rafraichir();
  placer();
  if (focus) cible.focus({ preventScroll: true });
}

/* ---------- Apparaître, disparaître ---------- */
async function apparaitre({ focus = false } = {}) {
  if (ui.transition) { voulu = 'present'; return; }
  if (ui.present) return;
  ui.present = true;
  ui.transition = 'apparition';
  racine.hidden = false;
  bulle.hidden = true;
  document.body.classList.add('assistant-present');
  projecteur.setAttribute('aria-expanded', 'true');
  projecteur.title = 'Masquer l\'assistant';
  pastille.hidden = true;
  noterOuvert(true);
  if (!historique().length) ajouter(bienvenue());
  placer();
  rafraichir();
  await holo.apparaitre();
  ui.transition = null;
  rafraichir();
  // Première rencontre : il se présente. Ensuite, il attend qu'on lui parle.
  const t = tours();
  if (ui.vue || (t.length === 1 && !t[0].question)) { tourVu = -1; rendreBulle(); montrerBulle(); }
  inviter();
  if (focus) cible.focus({ preventScroll: true });
  suite();
}

async function disparaitre({ focus = false } = {}) {
  if (ui.transition) { voulu = 'absent'; return; }
  if (!ui.present) return;
  fermerBarre();
  ui.transition = 'disparition';
  projecteur.setAttribute('aria-expanded', 'false');
  projecteur.title = 'Afficher l\'assistant';
  noterOuvert(false);
  racine.classList.remove('invite');
  clearTimeout(minuterieParle);      // éteint, il cesse de parler
  ui.parle = false;
  cacherBulle({ garder: true });     // la bulle reviendra avec lui
  rafraichir();
  await holo.disparaitre();
  ui.present = false;
  ui.transition = null;
  racine.hidden = true;
  bulle.hidden = true;
  document.body.classList.remove('assistant-present');
  rafraichir();
  placer();
  if (focus) projecteur.focus({ preventScroll: true });
  suite();
}

function suite() {
  const v = voulu;
  voulu = null;
  if (v === 'present' && !ui.present) apparaitre();
  else if (v === 'absent' && ui.present) disparaitre();
}

function basculer() {
  if (ui.transition) {
    const cibleVoulue = ui.transition === 'apparition' ? 'absent' : 'present';
    voulu = voulu === cibleVoulue ? null : cibleVoulue;
    return;
  }
  if (ui.present) disparaitre();
  else apparaitre({ focus: true });
}

function inviter() {
  if (ui.barre) return;
  clearTimeout(minuterieInvite);
  racine.classList.add('invite');
  minuterieInvite = setTimeout(() => racine.classList.remove('invite'), 6000);
}

/* ---------- Ce que le moteur montre : messages et « occupé » ---------- */
function recevoir(m) {
  tourVu = -1;
  if (m.role === 'assistant') {
    parler(m);
    const etat = m.action === 'ok' ? 'Action effectuée. ' : m.action ? 'Action impossible. ' : '';
    annoncer(`Assistant : ${etat}${texteBrut(m.texte)}`);
    if (!ui.present || ui.transition === 'disparition') pastille.hidden = false;
  }
  ui.vue = true;
  rendreBulle({ nouveau: m });
  if (ui.present && !ui.transition) montrerBulle();
}

function parler(m) {
  ui.parle = true;
  rafraichir();
  clearTimeout(minuterieParle);
  minuterieParle = setTimeout(() => { ui.parle = false; rafraichir(); }, Math.min(5200, 1600 + m.texte.length * 14));
}

function marquerOccupe(texte) {
  ui.occupe = texte || false;
  racine.setAttribute('aria-busy', ui.occupe ? 'true' : 'false');
  envoyer.disabled = !!ui.occupe;
  projecteur.classList.toggle('travaille', !!ui.occupe);
  const r = corps.querySelector('.holo-reflexion');
  if (ui.occupe && estDernierTour()) {
    if (r) r.querySelector('.holo-reflexion-texte').textContent = ui.occupe;
    else corps.append(blocReflexion(ui.occupe));
  } else r?.remove();
  rafraichir();
}

/* ---------- Envoyer : exactement le même appel au moteur qu'avant ---------- */
const interfaceMoteur = {
  ajouter: (m) => recevoir(m),
  occupe: (texte) => marquerOccupe(texte),
};

async function soumettre(texte, opts = {}) {
  texte = String(texte || '').trim().slice(0, 500);
  if (!texte || ui.occupe) return;
  champ.value = '';
  ajuster();
  await demander(texte, interfaceMoteur, opts);
  // Sur téléphone, le clavier et la barre couvrent la scène : on referme la barre pour laisser voir le résultat d'une action
  const dernier = historique()[historique().length - 1];
  if (petitEcran() && dernier?.action === 'ok' && ui.barre) fermerBarre();
}

function choisir(c) {
  if (c.plan) soumettre(c.libelle, { plan: c.plan });
  else soumettre(c.demande || c.libelle);
}

function ajuster() {
  champ.style.height = 'auto';
  champ.style.height = `${Math.min(champ.scrollHeight, 120)}px`;
}

/* ---------- Placement : ne rien masquer d'important ---------- */
function rectVisible(n) {
  if (!n || n.hidden) return null;
  const r = n.getBoundingClientRect();
  return r.width && r.height ? r : null;
}

function placerBientot() {
  if (!placement) placement = requestAnimationFrame(() => { placement = 0; placer(); });
}

function placer() {
  const H = window.innerHeight;
  // Téléphone, cartel ouvert en bas de l'écran : la barre se pose juste au-dessus
  const panneau = rectVisible(document.getElementById('panneau'));
  const surPanneau = petitEcran() && panneau && panneau.top > H * 0.15;
  saisie.style.bottom = surPanneau ? `${Math.round(H - panneau.top + 8)}px` : '';
  // Les sous-titres du Voyageur (ou la barre, sur une tablette étroite) passeraient devant :
  // le projecteur et l'hologramme montent au-dessus
  const proj = projecteur.getBoundingClientRect();
  const zones = [proj];
  if (ui.present || ui.transition) {
    const r = zoneHolo.getBoundingClientRect();
    zones.push({ left: r.left + r.width * 0.15, right: r.right });
  }
  const touche = (o, zs) => zs.some((z) => z.left < o.right && z.right > o.left);
  let bas = 0;
  const guide = rectVisible(document.getElementById('guide'));
  if (guide && touche(guide, zones)) bas = H - guide.top + 6;
  const barre = rectVisible(saisie);
  if (barre && barre.bottom > H - 100 && touche(barre, [proj])) bas = Math.max(bas, H - barre.top + 6);
  // l'invite tient sur une ligne, quelle que soit la largeur de la barre
  if (barre) champ.placeholder = barre.width < 520 ? 'Posez votre question…' : 'Posez une question ou demandez une action…';
  document.documentElement.style.setProperty('--assistant-bas', `${Math.round(Math.max(0, bas))}px`);
  if (!ui.present && !ui.transition) return;
  holo.mesurer();
  if (!bulle.hidden) placerBulle();
}

// La bulle s'accroche à la tête : à sa gauche s'il y a la place, sinon au-dessus
function placerBulle() {
  const t = holo.tete();
  if (!t) return;
  const W = window.innerWidth, H = window.innerHeight;
  const hud = rectVisible(document.querySelector('.hud'));
  const haut = (hud ? hud.bottom : 0) + 8;
  let limiteBas = H - 8;
  const barre = rectVisible(saisie);
  if (barre) limiteBas = Math.min(limiteBas, barre.top - 10);
  const panneau = rectVisible(document.getElementById('panneau'));
  if (panneau && petitEcran()) limiteBas = Math.min(limiteBas, panneau.top - 10);

  const bordTete = t.cx - t.rx;
  const place = bordTete - 16 - 8;
  const enHaut = t.cy < H * 0.42;
  const s = bulle.style;
  s.left = s.right = s.top = s.bottom = '';
  let largeur, hauteur;
  if (place >= 300 || (enHaut && place >= 180)) {
    bulle.dataset.mode = 'cote';
    largeur = Math.min(400, place);
    s.width = `${Math.round(largeur)}px`;
    s.right = `${Math.round(W - (bordTete - 16))}px`;
    if (enHaut) {          // tête en haut de l'écran : la bulle descend depuis elle
      const top = Math.max(haut, t.cy - t.ry);
      hauteur = Math.max(90, limiteBas - top);
      s.top = `${Math.round(top)}px`;
    } else {               // sinon elle monte depuis le menton
      const b = Math.min(limiteBas, t.cy + t.ry * 0.8);
      hauteur = Math.max(90, Math.min(b - haut, H * 0.78));
      s.bottom = `${Math.round(H - b)}px`;
    }
  } else {
    bulle.dataset.mode = 'dessus';
    const droite = panneau && !petitEcran() ? panneau.left - 8 : W - 8;   // jamais sur le cartel
    largeur = Math.min(droite - 8, 460);
    s.width = `${Math.round(largeur)}px`;
    s.left = `${Math.round(borne(t.cx - largeur * 0.62, 8, droite - largeur))}px`;
    const b = t.cy - t.ry - 14;
    hauteur = Math.max(90, Math.min(b - haut, H * 0.55));
    s.bottom = `${Math.round(H - b)}px`;
  }
  s.maxHeight = `${Math.round(hauteur)}px`;
  // Peu de place : la bulle se fait compacte (titre réduit à son point, sans la ligne du mode)
  bulle.classList.toggle('etroite', largeur < 300);
  bulle.classList.toggle('basse', hauteur < 220);
  placerQueue();
}

// Le trait de lumière qui relie la bulle à la tête
function placerQueue() {
  if (bulle.hidden || !holo) return;
  const t = holo.tete();
  if (!t) return;
  const r = bulle.getBoundingClientRect();
  const v = bulle.dataset.mode === 'cote' ? borne(t.cy - r.top, 22, r.height - 22) : borne(t.cx - r.left, 22, r.width - 22);
  bulle.style.setProperty('--queue', `${Math.round(v)}px`);
}

/* ---------- Démarrage ---------- */
export async function initAssistant(app) {
  racine = document.getElementById('assistant');
  zoneHolo = document.getElementById('assistant-holo');
  cible = document.getElementById('assistant-cible');
  projecteur = document.getElementById('assistant-bouton');
  pastille = projecteur.querySelector('.assistant-pastille');
  bulle = document.getElementById('assistant-bulle');
  corps = document.getElementById('assistant-corps');
  nav = document.getElementById('assistant-nav');
  position = document.getElementById('assistant-position');
  prec = document.getElementById('assistant-prec');
  suiv = document.getElementById('assistant-suiv');
  saisie = document.getElementById('assistant-saisie');
  champ = document.getElementById('assistant-texte');
  envoyer = document.getElementById('assistant-envoyer');
  modeTexte = document.getElementById('assistant-mode');
  holo = creerHologramme({ toile: document.getElementById('assistant-toile'), cible, projecteur });

  const { mode, ouvert } = await initMoteur(app);
  modeTexte.textContent = mode === 'ia' ? 'IA Claude, via le serveur du musée' : 'Compréhension intégrée au site';
  modeTexte.title = mode === 'ia'
    ? 'Vos messages passent par le serveur du musée, qui garde la clé d\'API. Les actions se font dans votre page.'
    : 'Vos demandes sont comprises ici, dans votre navigateur : rien n\'est envoyé ailleurs.';

  projecteur.addEventListener('click', basculer);
  cible.addEventListener('click', () => (ui.barre ? fermerBarre() : ouvrirBarre()));
  cible.addEventListener('pointerenter', () => holo.survol(true));
  cible.addEventListener('pointerleave', () => holo.survol(false));
  cible.addEventListener('focus', () => holo.survol(true));
  cible.addEventListener('blur', () => holo.survol(false));
  document.getElementById('assistant-fermer-barre').addEventListener('click', () => fermerBarre({ focus: true }));
  document.getElementById('assistant-masquer-bulle').addEventListener('click', () => { cacherBulle(); cible.focus({ preventScroll: true }); });
  document.getElementById('assistant-nouveau').addEventListener('click', () => {
    if (ui.occupe) return;
    oublier();
    ajouter(bienvenue());
    tourVu = -1;
    rendreBulle({ nouveau: historique()[0] });
    if (ui.barre) champ.focus({ preventScroll: true });
  });
  prec.addEventListener('click', () => {
    const n = tours().length;
    tourVu = Math.max(0, (tourVu < 0 ? n - 1 : tourVu) - 1);
    rendreBulle();
  });
  suiv.addEventListener('click', () => {
    const n = tours().length;
    const i = (tourVu < 0 ? n - 1 : tourVu) + 1;
    tourVu = i >= n - 1 ? -1 : i;
    rendreBulle();
  });
  saisie.addEventListener('submit', (e) => { e.preventDefault(); soumettre(champ.value); });
  champ.addEventListener('input', ajuster);
  champ.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); soumettre(champ.value); }
  });
  // Échap : referme la barre, puis la bulle, puis éteint l'hologramme
  racine.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (ui.barre) fermerBarre({ focus: true });
    else if (!bulle.hidden) { cacherBulle(); cible.focus({ preventScroll: true }); }
    else disparaitre({ focus: true });
  });

  // Se replacer quand la page change autour : cartel, sous-titres, taille du texte, fenêtre, clavier
  window.addEventListener('resize', placerBientot);
  window.visualViewport?.addEventListener('resize', placerBientot);
  const mo = new MutationObserver(placerBientot);
  mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  const ro = new ResizeObserver(placerBientot);
  for (const id of ['guide', 'panneau']) { const n = document.getElementById(id); if (n) ro.observe(n); }
  new ResizeObserver(() => placerQueue()).observe(bulle);

  projecteur.hidden = false;
  placer();
  if (ouvert) apparaitre();
}
