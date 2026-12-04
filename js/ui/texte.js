/* =========================================================
   RELAIS — visite en texte seul
   Même parcours, mêmes cartels, même progression, sans 3D.
   ========================================================= */

import { D, oeuvresDe, nomHorizon, texteOral } from '../donnees.js';
import { etat, stats, estTransmis, ensembleTransmis } from '../etat.js';
import { el, sceauSVG, numero, pluriel } from '../outils.js';
import { corpsCartel, boutonRecevoir, boutonEcouter, formulaireQuestion } from './cartel.js';
import { PARCOURS } from '../plan-musee.js';
import { blocBluff } from './table.js';
import { blocIntrouvable } from './heist.js';

let app = null;
let racine = null;

export function initTexte(application) {
  app = application;
  racine = document.getElementById('contenu');
}

const lienSalle = (id) => `#/salle/${id}`;
const lienOeuvre = (o) => `#/salle/${o.salle}/${o.id}`;

function filAriane(elements) {
  const ol = el('ol', { class: 't-fil' });
  elements.forEach(([txt, href], i) => {
    const dernier = i === elements.length - 1;
    ol.append(el('li', {}, dernier ? el('span', { 'aria-current': 'page' }, txt) : el('a', { href }, txt)));
  });
  return el('nav', { 'aria-label': 'Fil d\'Ariane' }, ol);
}

function colonne(...enfants) {
  return el('div', { class: 'texte-col', id: 'texte-col', tabindex: '-1' }, ...enfants);
}

function bilan() {
  const s = stats();
  return el('div', { class: 't-bilan' },
    el('strong', {}, `${s.n}/${s.total}`),
    el('span', {}, `savoirs reçus · rang « ${s.actuel.nom} » · ${pluriel(s.sceaux, 'salle scellée', 'salles scellées')}`),
    el('button', { type: 'button', class: 'bouton petit', onclick: () => app.ouvrirFeuille('carnet') }, 'Ouvrir le carnet'));
}

/* ---------- Pages ---------- */

function pageHall() {
  const I = D.musee.identite;
  const st = stats();
  const parts = [
    el('header', { class: 't-entete' },
      el('p', { class: 'etiquette' }, 'Musée des réussites humaines'),
      el('h1', {}, I.nom, el('span', { class: 'dates' }, '2006 ', el('b', {}, '→'), ' 2046')),
      el('blockquote', { class: 't-voyageur' }, ...I.accueil.map((l) => el('p', {}, l)), el('footer', {}, `${I.voyageur}, 2046`)),
      bilan()),
  ];
  parts.push(el('section', { class: 't-pole', 'aria-labelledby': 'pole-accueil' },
    el('h2', { id: 'pole-accueil' }, 'Le parcours', el('small', {}, 'Hall → Sciences → Humain → Nef → Agora')),
    el('ul', { class: 't-salles' },
      el('li', {}, el('a', { href: '#/nef' }, el('span', { class: 't-num' }, '·'), el('span', { class: 't-nom' }, 'La Nef du Temps', el('small', {}, 'La frise des 41 réussites, de 2006 à 2046')), el('span', { class: 't-compte' }, ''))),
      el('li', {}, el('a', { href: '#/salon' }, el('span', { class: 't-num' }, '↓'), el('span', { class: 't-nom' }, 'Le Salon Souterrain', el('small', {}, 'Sous la table, un casino clandestin : bluffez contre trois automates avec vos jetons')), el('span', { class: 't-compte' }, ''))))));
  for (const p of D.musee.poles) {
    const salles = D.salles.filter((s) => s.pole === p.id);
    parts.push(el('section', { class: 't-pole', 'aria-labelledby': `pole-${p.id}` },
      el('h2', { id: `pole-${p.id}` }, `Pôle ${p.nom}`, el('small', {}, p.desc)),
      el('ul', { class: 't-salles' }, salles.map((s) => {
        const ps = st.parSalle[s.id];
        return el('li', {}, el('a', { href: lienSalle(s.id), style: { '--accent': s.accent } },
          el('span', { class: 't-num' }, numero(s.numero)),
          el('span', { class: 't-nom' }, s.nom, el('small', {}, s.question)),
          el('span', { class: 't-compte' }, `${ps.n}/${ps.total}${ps.sceau ? ' · scellée' : ''}`)));
      }))));
  }
  return colonne(filAriane([['Hall', '#/hall']]), ...parts);
}

function articleOeuvre(o) {
  const art = el('article', { class: 't-oeuvre', id: `o-${o.id}`, tabindex: '-1', 'aria-labelledby': `t-${o.id}` });
  art.append(corpsCartel(o, { titreNiveau: 'h2', idTitre: `t-${o.id}` }));
  if (o.echos?.length) {
    art.append(el('h3', {}, 'Échos dans le musée'),
      el('ul', { class: 't-echos' }, o.echos.map((id) => D.parId.get(id)).filter(Boolean).map((c) => el('li', {}, el('a', { href: lienOeuvre(c) }, `${c.annee} · ${c.titre}`)))));
  }
  const pied = el('div', { class: 't-oeuvre-pied' });
  const remplir = () => pied.replaceChildren(
    boutonRecevoir(o, () => { remplir(); pied.querySelector('.recu')?.focus(); }),
    boutonEcouter(texteOral(o)) || '');
  remplir();
  art.append(pied, blocBluff(o));
  return art;
}

function pageSalle(id) {
  const s = D.salleParId.get(id);
  const pole = D.musee.poles.find((p) => p.id === s.pole);
  const liste = oeuvresDe(id);
  const col = colonne(filAriane([['Hall', '#/hall'], [`Pôle ${pole.nom}`, '#/hall'], [s.nom, lienSalle(id)]]));
  col.style.setProperty('--accent', s.accent);
  col.append(el('header', { class: 't-salle-tete' },
    el('p', { class: 'etiquette' }, `Salle ${s.numero} · ${pole.nom} · ${s.sous}`),
    el('h1', { class: 'titre-salle', 'data-salle': id }, s.nom),
    el('p', { class: 't-question' }, s.question),
    el('p', { class: 't-intro' }, s.intro),
    el('p', { class: 't-guide' }, el('span', { class: 'etiquette' }, 'Le Voyageur'), s.guide)));
  let hCourant = 0;
  for (const o of liste) {
    if (o.horizon !== hCourant) {
      hCourant = o.horizon;
      const H = nomHorizon(hCourant);
      col.append(el('h2', { class: 't-horizon' }, el('b', {}, H.nom), `${H.periode} · ${H.sous}`));
    }
    col.append(articleOeuvre(o));
  }
  // Question de la salle
  const q = el('section', { class: 't-question-salle', 'aria-labelledby': `q-${id}` },
    el('h2', { id: `q-${id}-tete` }, 'La question du Voyageur'));
  const remplirQ = () => {
    q.querySelector('.question')?.remove();
    q.append(formulaireQuestion(s, { niveau: 'p', idTitre: `q-${id}`, surScelle: () => setTimeout(remplirQ, 900), surIndice: (o) => { location.hash = lienOeuvre(o); } }));
  };
  remplirQ();
  col.append(q);
  if (id === 'agora') col.append(socleTexte());
  col.append(suite(id));
  return col;
}

function socleTexte() {
  const S = etat();
  return el('section', { class: 't-question-salle', 'aria-labelledby': 'socle-titre' },
    el('h2', { id: 'socle-titre' }, 'Le socle du témoin'),
    el('p', {}, S.final ? 'Votre transmission est gravée. Retrouvez votre lettre dans le carnet.' : 'Au centre de l\'Agora, un socle vide attend votre transmission : trois savoirs reçus et un message pour 2046.'),
    el('button', { type: 'button', class: 'bouton signal', onclick: () => app.ouvrirFeuille('carnet', { section: 'final' }) }, S.final ? 'Voir ma lettre' : 'Graver ma transmission'));
}

function suite(id) {
  const ordre = PARCOURS.filter((x) => x !== 'hall');
  const i = ordre.indexOf(id);
  const prec = i > 0 ? ordre[i - 1] : 'hall';
  const suiv = i < ordre.length - 1 ? ordre[i + 1] : null;
  const nom = (x) => (x === 'hall' ? 'Le Hall' : x === 'nef' ? 'La Nef du Temps' : D.salleParId.get(x).nom);
  const href = (x) => (x === 'hall' || x === 'nef' ? `#/${x}` : lienSalle(x));
  return el('nav', { class: 't-suite', 'aria-label': 'Salle précédente et suivante' },
    el('a', { href: href(prec) }, el('span', {}, '← Précédent'), el('b', {}, nom(prec))),
    suiv ? el('a', { class: 'suivant', href: href(suiv) }, el('span', {}, 'Suivant →'), el('b', {}, nom(suiv))) : '');
}

function pageNef() {
  const col = colonne(filAriane([['Hall', '#/hall'], ['Nef du Temps', '#/nef']]));
  col.append(el('header', { class: 't-salle-tete' },
    el('p', { class: 'etiquette' }, '2006 → 2046'),
    el('h1', {}, 'La Nef du Temps'),
    el('p', { class: 't-intro' }, D.musee.lieux.nef.desc + ' Les points pleins sont les savoirs que vous avez reçus.')));
  const recus = ensembleTransmis();
  const ol = el('ol', { class: 't-frise' });
  const tri = [...D.oeuvres].sort((a, b) => a.annee - b.annee || a.ordre - b.ordre);
  let seuil = false;
  for (const o of tri) {
    if (!seuil && o.annee > 2026) { seuil = true; ol.append(el('li', { class: 'seuil' }, 'Seuil 2026 | 2027 · Horizon II, les prolongements')); }
    const s = D.salleParId.get(o.salle);
    ol.append(el('li', { class: recus.has(o.id) ? 'recu' : '' },
      el('span', { class: 'an' }, String(o.annee)),
      el('a', { href: lienOeuvre(o) }, o.titre),
      el('span', { class: 'ou' }, `· ${s.nom}${recus.has(o.id) ? ' · reçu' : ''}`)));
  }
  col.append(el('h2', { class: 't-horizon' }, el('b', {}, 'Horizon I'), '2006–2026 · Les fondations'), ol, suite('nef'));
  return col;
}

/* ---------- Routage ---------- */
export function rendreTexte(route) {
  let page;
  if (route.type === 'salle' && D.salleParId.has(route.id)) page = pageSalle(route.id);
  else if (route.type === 'introuvable') page = colonne(filAriane([['Hall', '#/hall'], ['Porte inconnue', '#/hall']]), blocIntrouvable(route.chemin));
  else if (route.type === 'nef') page = pageNef();
  else page = pageHall();
  racine.replaceChildren(page);
  requestAnimationFrame(() => {
    if (route.oeuvre) {
      const a = document.getElementById(`o-${route.oeuvre}`);
      if (a) { a.scrollIntoView({ block: 'start' }); a.focus({ preventScroll: true }); return; }
    }
    window.scrollTo(0, 0);
    if (route.focus !== false) document.getElementById('texte-col')?.focus({ preventScroll: true });
  });
}

/** Rafraîchit les compteurs de la page sans la reconstruire (après un savoir reçu) */
export function majTexte() {
  const b = racine.querySelector('.t-bilan');
  if (b) b.replaceWith(bilan());
}

export { estTransmis, sceauSVG };
