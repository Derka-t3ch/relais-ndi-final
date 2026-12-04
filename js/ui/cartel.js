/* =========================================================
   RELAIS — cartels, question de salle, socle final
   Un seul panneau latéral, qui change de contenu : jamais deux fenêtres.
   Les mêmes blocs servent au mode texte.
   ========================================================= */

import { D, oeuvresDe, voisine, nomHorizon, texteOral } from '../donnees.js';
import { estTransmis, transmettre, estScelle, sceller, suivreEcho, etat, ensembleTransmis } from '../etat.js';
import { el, svg, ICONES, sceauSVG, numero, parler, arreterParole, peutParler, annoncer } from '../outils.js';
import { canvasPlanche } from '../visuels.js';
import { blocBluff, tableCoup } from './table.js';
import { blocIntrouvable } from './heist.js';

let app = null;
let panneau = null;
let courant = null;          // { type: 'oeuvre'|'question'|'socle', id }
let parole = false;

export function initPanneau(application) {
  app = application;
  panneau = document.getElementById('panneau');
  panneau.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); fermerPanneau(); }
  });
}

export const panneauCourant = () => courant;

/* ---------- Blocs réutilisables ---------- */

export function visuelCartel(o, accent) {
  const fig = el('figure', { class: 'cartel-visuel' });
  if (o.visuel?.disponible) {
    fig.append(el('img', { src: o.visuel.fichier, alt: o.alt || o.visuel.legende, loading: 'lazy', decoding: 'async', width: 640, height: 480 }));
  } else {
    fig.append(canvasPlanche(o, { accent, numero: `${numero(D.salleParId.get(o.salle).numero)}.${o.rang}` }));
  }
  const credit = o.visuel?.disponible && o.visuel.credit && o.visuel.credit !== 'À renseigner' ? ` · ${o.visuel.credit}` : '';
  fig.append(el('figcaption', {}, `${o.visuel?.legende || ''}${credit}`));
  return fig;
}

function blocChiffre(o) {
  return el('div', { class: 'cartel-chiffre' }, el('strong', {}, o.chiffre.valeur), el('span', {}, o.chiffre.legende));
}

function blocSources(o) {
  const det = el('details', { class: 'cartel-plus' }, el('summary', {}, 'En savoir plus'));
  det.append(el('p', {}, o.approfondir));
  det.append(el('h3', {}, 'Sources'));
  det.append(el('ul', {}, o.sources.map((s) => el('li', {}, el('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.label)))));
  if (!o.visuel?.disponible) {
    det.append(el('p', { class: 'note-visuel' }, `Visuel : planche dessinée par le musée, en attendant l'image de référence (${o.visuel?.recherche || 'à choisir'}).`));
  }
  return det;
}

/** Corps complet d'un cartel (sans le pied d'actions) */
export function corpsCartel(o, { titreNiveau = 'h2', idTitre = null } = {}) {
  const salle = D.salleParId.get(o.salle);
  const frag = document.createDocumentFragment();
  frag.append(visuelCartel(o, salle.accent));
  const annee = el('p', { class: 'cartel-annee' }, String(o.annee));
  if (o.cle) annee.append(el('span', { class: 'cle-badge' }, svg(ICONES.cle, 20, 20), 'Pièce maîtresse'));
  frag.append(annee);
  frag.append(el(titreNiveau, { class: 'cartel-titre', id: idTitre }, o.titre));
  frag.append(el('p', { class: 'cartel-chapo' }, o.chapo));
  frag.append(blocChiffre(o));
  frag.append(el('h3', {}, 'Pourquoi c\'est une réussite'));
  frag.append(el('p', {}, o.pourquoi));
  if (o.question) {
    frag.append(el('h3', {}, 'La question posée'));
    frag.append(el('p', { class: 'cartel-chapo' }, el('em', {}, o.question)));
  }
  frag.append(el('div', { class: 'cartel-transmission' },
    el('p', { class: 'etiquette' }, 'Ce que le Voyageur transmet'),
    el('p', {}, o.transmission)));
  frag.append(blocSources(o));
  return frag;
}

export function blocEchos(o, surClic) {
  if (!o.echos?.length) return null;
  const box = el('div', { class: 'cartel-echos' }, el('h3', {}, 'Échos dans le musée'));
  const liste = el('div', { class: 'echos-liste' });
  for (const id of o.echos) {
    const cible = D.parId.get(id);
    if (!cible) continue;
    const s = D.salleParId.get(cible.salle);
    liste.append(el('button', { type: 'button', class: 'echo', onclick: () => surClic(cible) },
      el('span', { class: 'echo-annee' }, String(cible.annee)),
      el('span', {}, el('span', { class: 'echo-titre' }, cible.titre), el('br'), el('small', {}, `${s.nom}`)),
      el('span', { class: 'echo-etat' }, estTransmis(id) ? 'reçu' : '→')));
  }
  box.append(liste);
  return box;
}

export function boutonRecevoir(o, apres) {
  if (estTransmis(o.id)) {
    return el('span', { class: 'recu', tabindex: '-1' }, svg(ICONES.coche, 20, 20), 'Savoir reçu');
  }
  return el('button', {
    type: 'button', class: 'bouton signal',
    onclick: () => {
      const res = transmettre(o.id);
      if (res) { app.celebrer(res); annoncer(`Savoir reçu : ${o.titre}. ${etat().transmis.length} sur ${D.total}.`); }
      apres?.();
    },
  }, 'Recevoir ce savoir');
}

export function boutonEcouter(texte) {
  if (!peutParler()) return null;
  const b = el('button', { type: 'button', class: 'bouton discret', 'aria-pressed': 'false' });
  const maj = (on) => { b.replaceChildren(svg(on ? ICONES.stop : ICONES.ecouter, 20, 20), on ? 'Arrêter' : 'Écouter'); b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
  maj(false);
  b.addEventListener('click', () => {
    if (parole) { arreterParole(); return; }
    parole = true; maj(true);
    parler(texte, { surFin: () => { parole = false; if (b.isConnected) maj(false); } });
  });
  return b;
}

/** Question de salle : renvoie un élément autonome (panneau ou mode texte) */
export function formulaireQuestion(salle, { surScelle, surIndice, idTitre = null, niveau = 'h2', avecTable = true } = {}) {
  const q = salle.quiz;
  const box = el('div', { class: 'question' });
  box.append(el(niveau, { class: 'question-texte', id: idTitre }, salle.question));
  // Le coup du pupitre (Table de Casse) : chances, cartes de plan, mise. Pas de mise sur une question ouverte.
  const boutons = [];
  const coup = avecTable && !q.ouverte ? tableCoup(salle, {
    surIndice,
    surEcarte: (i) => ecarter(i, true),
  }) : null;
  function ecarter(i, annonce = false) {
    const b = boutons[i];
    if (!b || b.classList.contains('juste')) return;
    b.classList.add('ecartee');
    b.disabled = true;
    b.setAttribute('aria-label', `${'ABC'[i]}, ${q.choix[i]} : réponse écartée par le Plan B`);
    if (annonce) annoncer(`Le Plan B écarte la réponse ${'ABC'[i]} : ${q.choix[i]}.`);
  }
  if (coup) box.append(coup.element);

  if (q.ouverte) {
    if (estScelle(salle.id)) {
      box.append(el('div', { class: 'sceau-ok' }, sceauSVG(true, salle.accent, 44), el('p', {}, el('strong', {}, 'Votre réponse est scellée.'))));
      box.append(el('blockquote', { class: 'lettre' }, etat().reponseAgora || ''));
      return box;
    }
    const id = `reponse-${salle.id}`;
    box.append(el('label', { for: id, class: 'etiquette' }, q.question));
    const zone = el('textarea', { id, class: 'champ-texte', maxlength: 280, rows: 4, placeholder: 'Écrivez librement. Il n\'y a pas de bonne réponse.' });
    const compteur = el('p', { class: 'compteur', 'aria-live': 'polite' }, '0 / 280');
    const valider = el('button', { type: 'button', class: 'bouton signal', disabled: true }, 'Sceller ma réponse');
    zone.addEventListener('input', () => { compteur.textContent = `${zone.value.length} / 280`; valider.disabled = zone.value.trim().length < 3; });
    valider.addEventListener('click', () => {
      const r = sceller(salle.id, zone.value.trim());
      app.celebrer({ sceau: salle, jalons: r.jalons });
      surScelle?.();
    });
    box.append(zone, compteur, valider);
    return box;
  }

  const fieldset = el('fieldset', { class: 'choix-liste' }, el('legend', { class: 'etiquette' }, q.question));
  const retour = el('div', { 'aria-live': 'polite' });
  const deja = estScelle(salle.id);
  q.choix.forEach((texte, i) => {
    const b = el('button', { type: 'button', class: 'choix-reponse' + (deja && i === q.bonne ? ' juste' : ''), disabled: deja },
      el('span', { class: 'lettre' }, 'ABC'[i]), el('span', {}, texte));
    b.addEventListener('click', () => {
      coup?.regler(i === q.bonne);   // seule la première réponse compte pour les jetons
      if (i === q.bonne) {
        b.classList.add('juste');
        fieldset.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        const r = sceller(salle.id);
        retour.replaceChildren(el('div', { class: 'retour-question ok' }, el('strong', {}, 'Juste. '), 'La salle est scellée : ce savoir-là ne s\'effacera plus.'));
        app.celebrer({ sceau: salle, jalons: r.jalons });
        surScelle?.();
      } else {
        b.classList.add('faux');
        b.disabled = true;
        const indice = D.parId.get(q.indice);
        const lien = indice && surIndice ? el('button', { type: 'button', class: 'lien', onclick: () => surIndice(indice) }, `relire « ${indice.titre} »`) : null;
        retour.replaceChildren(el('div', { class: 'retour-question' }, 'Pas tout à fait. Le cartel ', lien || (indice ? `« ${indice.titre} »` : ''), ' vous aidera. Vous pouvez réessayer.'));
      }
    });
    fieldset.append(b);
    boutons.push(b);
  });
  box.append(fieldset, retour);
  if (!deja && coup?.ecarte() != null) ecarter(coup.ecarte());
  if (deja) retour.append(el('div', { class: 'sceau-ok' }, sceauSVG(true, salle.accent, 44), el('p', {}, el('strong', {}, 'Salle scellée.'), ' Ce savoir ne s\'effacera plus.')));
  return box;
}

/* ---------- Panneau ---------- */

function teteDuPanneau(textes, accent) {
  panneau.style.setProperty('--accent', accent || 'var(--signal)');
  return el('div', { class: 'panneau-tete' },
    el('p', { class: 'etiquette' }, el('span', { class: 'pastille' }), textes),
    el('button', { type: 'button', class: 'fermer', 'aria-label': 'Fermer le panneau', onclick: () => fermerPanneau() }, '×'));
}

function montrer(contenu, { focus = false } = {}) {
  arreterParole();
  parole = false;
  panneau.replaceChildren(...contenu);
  panneau.hidden = false;
  document.body.classList.add('panneau-ouvert');
  panneau.querySelector('.panneau-defile')?.scrollTo(0, 0);
  if (focus) panneau.focus({ preventScroll: true });
}

export function ouvrirOeuvrePanneau(id, opts = {}) {
  const o = D.parId.get(id);
  if (!o) return;
  const salle = D.salleParId.get(o.salle);
  const h = nomHorizon(o.horizon);
  courant = { type: 'oeuvre', id };
  const defile = el('div', { class: 'panneau-defile cartel' }, corpsCartel(o, { idTitre: 'panneau-titre' }));
  const echos = blocEchos(o, (cible) => {
    const jalons = suivreEcho(o.id, cible.id);
    if (jalons.length) app.celebrer({ jalons });
    app.ouvrirOeuvre(cible.id, { aller: true, focus: opts.focus });
  });
  defile.append(blocBluff(o));
  if (echos) defile.append(echos);
  const pied = el('div', { class: 'panneau-pied' });
  const remplirPied = () => {
    pied.replaceChildren(
      boutonRecevoir(o, () => { remplirPied(); pied.querySelector('.recu')?.focus(); }),
      boutonEcouter(texteOral(o)) || '',
      el('span', { class: 'espace' }),
      el('div', { class: 'nav-oeuvres' },
        el('button', { type: 'button', class: 'bouton discret', 'aria-label': 'Œuvre précédente du parcours', onclick: () => app.ouvrirOeuvre(voisine(id, -1).id, { aller: true, focus: opts.focus }) }, svg(ICONES.prec, 20, 20)),
        el('button', { type: 'button', class: 'bouton discret', 'aria-label': 'Œuvre suivante du parcours', onclick: () => app.ouvrirOeuvre(voisine(id, 1).id, { aller: true, focus: opts.focus }) }, svg(ICONES.suiv, 20, 20))));
  };
  remplirPied();
  montrer([teteDuPanneau(`Salle ${salle.numero} · ${salle.nom} · ${h.nom} · n° ${o.rang}/${oeuvresDe(o.salle).length}`, salle.accent), defile, pied], opts);
  // réglage « lire les cartels à voix haute » : la lecture part seule, le bouton reste maître
  if (etat().reglages.lectureAuto && peutParler()) {
    if (parole) { arreterParole(); parole = false; }
    setTimeout(() => { if (courant?.id === id) pied.querySelector('button[aria-pressed="false"]')?.click(); }, 150);
  }
}

export function ouvrirQuestionPanneau(salleId, opts = {}) {
  const salle = D.salleParId.get(salleId);
  if (!salle) return;
  courant = { type: 'question', id: salleId };
  const defile = el('div', { class: 'panneau-defile' });
  const remplir = () => {
    defile.replaceChildren(
      el('p', { class: 'etiquette' }, 'La question du Voyageur'),
      formulaireQuestion(salle, {
        idTitre: 'panneau-titre',
        surScelle: () => setTimeout(remplir, 900),
        surIndice: (o) => app.ouvrirOeuvre(o.id, { aller: true, focus: opts.focus }),
      }));
  };
  remplir();
  const pied = el('div', { class: 'panneau-pied' },
    el('span', { class: 'espace' }),
    el('button', { type: 'button', class: 'bouton discret', onclick: () => fermerPanneau() }, 'Continuer la visite'));
  montrer([teteDuPanneau(`Salle ${salle.numero} · ${salle.nom} · Pupitre`, salle.accent), defile, pied], opts);
}

export function ouvrirSoclePanneau(opts = {}) {
  courant = { type: 'socle', id: 'final' };
  const agora = D.salleParId.get('agora');
  const S = etat();
  const defile = el('div', { class: 'panneau-defile' });
  defile.append(el('h2', { id: 'panneau-titre', class: 'cartel-titre' }, 'Le socle du témoin'));
  if (S.final) {
    defile.append(el('p', { class: 'cartel-chapo' }, 'Votre transmission est gravée. Elle est désormais la quarante-deuxième pièce du musée.'));
    defile.append(el('ol', {}, S.final.savoirs.map((id) => el('li', {}, D.parId.get(id)?.titre || id))));
    if (S.final.message) defile.append(el('blockquote', { class: 'cartel-transmission' }, el('p', { class: 'etiquette' }, 'Votre message pour 2046'), el('p', {}, S.final.message)));
  } else {
    const n = ensembleTransmis().size;
    defile.append(el('p', { class: 'cartel-chapo' }, 'Ce socle est vide. Il attend ce que vous choisirez de transmettre à votre tour : trois savoirs reçus dans ce musée, et un message de 180 caractères pour celles et ceux de 2046.'));
    defile.append(el('p', {}, n >= 3
      ? `Vous avez reçu ${n} savoirs : vous pouvez graver votre transmission.`
      : `Recevez au moins trois savoirs dans les salles (${n} pour l'instant), puis revenez ici.`));
  }
  const pied = el('div', { class: 'panneau-pied' },
    el('button', { type: 'button', class: 'bouton signal', onclick: () => app.ouvrirFeuille('carnet', { section: 'final' }) }, S.final ? 'Voir ma lettre' : 'Graver ma transmission'),
    el('span', { class: 'espace' }),
    el('button', { type: 'button', class: 'bouton discret', onclick: () => fermerPanneau() }, 'Fermer'));
  montrer([teteDuPanneau(`Salle ${agora.numero} · ${agora.nom} · Socle central`, agora.accent), defile, pied], opts);
}

/** La porte qui n'existe pas : 404 thématisée dans le panneau */
export function ouvrirIntrouvablePanneau(chemin, opts = {}) {
  courant = { type: 'introuvable', id: chemin };
  const defile = el('div', { class: 'panneau-defile' }, blocIntrouvable(chemin, { niveau: 'h2', idTitre: 'panneau-titre', surRetour: () => fermerPanneau({ silencieux: true }) }));
  montrer([teteDuPanneau('Porte inconnue · Table fermée', '#b83a1b'), defile], opts);
}

export function fermerPanneau({ silencieux = false } = {}) {
  if (panneau.hidden) return;
  arreterParole();
  parole = false;
  const etait = courant;
  panneau.hidden = true;
  panneau.replaceChildren();
  courant = null;
  document.body.classList.remove('panneau-ouvert');
  if (!silencieux) app.surPanneauFerme?.(etait);
}

/** Met à jour le panneau ouvert après un changement d'état (sans perdre le défilement) */
export function rafraichirPanneau() {
  if (!courant || panneau.hidden) return;
  if (courant.type === 'oeuvre') {
    const defile = panneau.querySelector('.panneau-defile');
    const y = defile ? defile.scrollTop : 0;
    ouvrirOeuvrePanneau(courant.id);
    const d2 = panneau.querySelector('.panneau-defile');
    if (d2) d2.scrollTop = y;
  }
}
