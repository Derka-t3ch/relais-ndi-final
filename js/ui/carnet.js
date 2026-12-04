/* =========================================================
   RELAIS — carnet de transmission
   Progression discrète : rang, horizons, sceaux, jalons, savoirs reçus,
   et la transmission finale (trois savoirs et un message pour 2046).
   ========================================================= */

import { D, nomHorizon } from '../donnees.js';
import { etat, stats, estTransmis, graverFinal, effacerFinal } from '../etat.js';
import { el, sceauSVG, pluriel, telecharger, copier, annoncer } from '../outils.js';

let app = null;

export function initCarnet(application) { app = application; }

const dateFr = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

function bloc(titre, ...contenu) {
  return el('section', { class: 'carnet-bloc' }, el('h3', {}, titre), ...contenu);
}

function barre(n, total, libelle) {
  return el('div', { class: 'barre', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': n, 'aria-label': libelle },
    el('span', { style: { width: `${(100 * n) / total}%` } }));
}

export function texteLettre(final) {
  const l = [
    'RELAIS · Musée des réussites humaines 2006 → 2046',
    `Transmission gravée le ${dateFr(final.date)}`,
    '',
    'Les trois savoirs que je transmets :',
  ];
  final.savoirs.forEach((id, i) => {
    const o = D.parId.get(id);
    if (o) l.push(`${i + 1}. ${o.titre} (${o.annee}) : ${o.transmission}`);
  });
  if (final.message) l.push('', 'Mon message pour 2046 :', `« ${final.message} »`);
  l.push('', D.musee.identite.devise);
  return l.join('\n');
}

function lettre(final) {
  const box = el('article', { class: 'lettre', 'aria-label': 'Votre lettre de transmission' },
    el('div', { class: 'lettre-tete' }, el('span', {}, 'Relais · 2006 → 2046'), el('span', {}, dateFr(final.date))),
    el('h3', {}, 'Ce que je transmets'),
    el('ol', {}, final.savoirs.map((id) => {
      const o = D.parId.get(id);
      return o ? el('li', {}, el('strong', {}, `${o.titre} (${o.annee})`), el('small', {}, o.transmission)) : null;
    })),
    final.message ? el('blockquote', {}, final.message) : '',
    el('p', { class: 'lettre-pied' }, D.musee.identite.devise));
  return box;
}

function formulaireFinal() {
  const recus = D.oeuvres.filter((o) => estTransmis(o.id));
  if (recus.length < 3) {
    return el('p', { class: 'vide' }, `Recevez au moins trois savoirs pour graver votre transmission (${recus.length} pour l'instant). Le socle vous attend au centre de l'Agora.`);
  }
  const form = el('form', { class: 'transmission-finale' });
  const choix = el('div', { class: 'choix-savoirs' });
  const compte = el('p', { class: 'compteur', 'aria-live': 'polite' }, '0 / 3 savoirs choisis');
  recus.forEach((o) => {
    choix.append(el('label', {}, el('input', { type: 'checkbox', name: 'savoir', value: o.id }), el('span', {}, `${o.titre} `, el('small', {}, `(${o.annee})`))));
  });
  const zone = el('textarea', { id: 'message-final', class: 'champ-texte', maxlength: 180, rows: 3, placeholder: 'Ce que vous voulez que 2046 sache.' });
  const compteMsg = el('p', { class: 'compteur' }, '0 / 180');
  const graver = el('button', { type: 'submit', class: 'bouton signal', disabled: true }, 'Graver sur le socle');
  const maj = () => {
    const coches = [...choix.querySelectorAll('input:checked')];
    choix.querySelectorAll('input').forEach((i) => { i.disabled = !i.checked && coches.length >= 3; });
    compte.textContent = `${coches.length} / 3 savoirs choisis`;
    compteMsg.textContent = `${zone.value.length} / 180`;
    graver.disabled = coches.length !== 3;
  };
  choix.addEventListener('change', maj);
  zone.addEventListener('input', maj);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ids = [...choix.querySelectorAll('input:checked')].map((i) => i.value);
    if (ids.length !== 3) return;
    const jalons = graverFinal(ids, zone.value.trim());
    app.celebrer({ jalons, final: true });
    remplirCarnet({ section: 'final' });
  });
  form.append(
    el('fieldset', {}, el('legend', {}, 'Choisissez trois savoirs à transmettre'), choix, compte),
    el('label', { for: 'message-final', class: 'etiquette' }, 'Votre message pour 2046 (facultatif)'),
    zone, compteMsg, graver);
  return form;
}

export function remplirCarnet({ section } = {}) {
  const corps = document.getElementById('carnet-corps');
  const s = stats();
  const S = etat();
  const parts = [];

  // Rang
  const reste = s.suivant ? s.suivant.n - s.n : 0;
  parts.push(el('div', { class: 'carnet-rang' },
    el('strong', {}, s.actuel.nom),
    el('span', {}, `${pluriel(s.n, 'savoir reçu', 'savoirs reçus')} sur ${s.total}`),
    s.suivant ? el('span', {}, `· encore ${reste} pour devenir « ${s.suivant.nom} »`) : el('span', {}, '· tout est transmis')));

  // Horizons et sceaux
  const horizons = bloc('Les deux horizons', ...[1, 2].map((h) => {
    const H = nomHorizon(h), p = s.parHorizon[h];
    return el('div', { class: 'horizon-ligne' },
      el('div', { class: 'tete' }, el('b', {}, `${H.nom} · ${H.periode}`), el('span', {}, `${p.n}/${p.total}`)),
      barre(p.n, p.total, `${H.nom}, ${p.n} savoirs sur ${p.total}`),
      el('small', {}, H.sous));
  }), el('div', { class: 'horizon-ligne' },
    el('div', { class: 'tete' }, el('b', {}, 'Pièces maîtresses'), el('span', {}, `${s.cles.n}/${s.cles.total}`)),
    barre(s.cles.n, s.cles.total, `Pièces maîtresses, ${s.cles.n} sur ${s.cles.total}`)));
  const sceaux = bloc('Sceaux des salles', el('div', { class: 'salles-sceaux' }, D.salles.map((x) => el('div', { class: 'sceau' + (s.parSalle[x.id].sceau ? ' fait' : '') },
    sceauSVG(s.parSalle[x.id].sceau, x.accent, 36),
    el('span', {}, x.nom),
    el('span', { class: 'visuellement-cache' }, s.parSalle[x.id].sceau ? ' : scellée' : ' : à sceller')))),
  el('p', { class: 'etiquette', style: { marginTop: '.6rem' } }, 'Un sceau : la bonne réponse au pupitre de chaque salle.'));
  parts.push(el('div', { class: 'carnet-grille' }, horizons, sceaux));

  // Jalons
  parts.push(bloc(`Jalons · ${S.jalons.length}/${D.musee.jalons.length}`, el('ul', { class: 'jalons-liste' }, D.musee.jalons.map((j) => {
    const ok = S.jalons.includes(j.id);
    return el('li', { class: ok ? 'obtenu' : '' },
      sceauSVG(ok, '#a8844a', 26),
      el('span', {}, el('b', {}, j.nom), j.desc, el('span', { class: 'visuellement-cache' }, ok ? ' Obtenu.' : ' Pas encore obtenu.')));
  }))));

  // Savoirs reçus
  const recus = S.transmis.map((id) => D.parId.get(id)).filter(Boolean).sort((a, b) => a.annee - b.annee);
  parts.push(bloc('Savoirs reçus', recus.length
    ? el('ul', { class: 'savoirs-liste' }, recus.map((o) => el('li', {}, el('span', {}, String(o.annee)),
      el('button', { type: 'button', onclick: () => { document.getElementById('dlg-carnet').close(); app.ouvrirOeuvre(o.id, { aller: true }); } }, o.titre))))
    : el('p', { class: 'vide' }, 'Aucun pour l\'instant. Ouvrez un cartel et choisissez « Recevoir ce savoir ».')));

  // Transmission finale
  const final = el('section', { class: 'carnet-bloc', id: 'carnet-final' }, el('h3', {}, 'Passer le témoin'));
  if (S.final) {
    final.append(lettre(S.final));
    const msg = el('span', { role: 'status', class: 'etiquette' });
    final.append(el('div', { class: 'actions' },
      el('button', { type: 'button', class: 'bouton', onclick: async () => { msg.textContent = (await copier(texteLettre(S.final))) ? 'Copié' : 'Copie impossible'; } }, 'Copier'),
      el('button', { type: 'button', class: 'bouton', onclick: () => { document.body.classList.add('imprime-lettre'); window.print(); setTimeout(() => document.body.classList.remove('imprime-lettre'), 500); } }, 'Imprimer'),
      el('button', { type: 'button', class: 'bouton', onclick: () => telecharger('relais-transmission.txt', texteLettre(S.final)) }, 'Télécharger'),
      el('button', { type: 'button', class: 'bouton discret', onclick: () => { effacerFinal(); remplirCarnet({ section: 'final' }); } }, 'Réécrire'),
      msg));
  } else {
    final.append(formulaireFinal());
  }
  parts.push(final);

  corps.replaceChildren(...parts);
  if (section === 'final') requestAnimationFrame(() => {
    document.getElementById('carnet-final')?.scrollIntoView({ block: 'start' });
    const cible = document.querySelector('#carnet-final input, #carnet-final .lettre, #carnet-final button');
    cible?.focus?.({ preventScroll: true });
    annoncer('Transmission finale');
  });
}
