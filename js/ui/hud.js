/* =========================================================
   RELAIS — barre du haut, bandeau de salle, jalons, feuilles
   ========================================================= */

import { D, nomLieu } from '../donnees.js';
import { stats } from '../etat.js';
import { el, svg, sceauSVG, annoncer } from '../outils.js';

let app = null;
const file = [];
let jalonEnCours = false;

export function initHud(application) {
  app = application;
  document.getElementById('btn-carnet').addEventListener('click', () => app.ouvrirFeuille('carnet'));
  document.getElementById('btn-plan').addEventListener('click', () => app.ouvrirFeuille('plan'));
  document.getElementById('btn-menu').addEventListener('click', () => app.ouvrirFeuille('menu'));
  document.getElementById('btn-guide').addEventListener('click', () => app.basculerGuide());
  document.getElementById('btn-copilote').addEventListener('click', () => app.ouvrirFeuille('copilote'));
  document.getElementById('btn-table')?.addEventListener('click', () => app.ouvrirTable());

  // Feuilles : fermeture par le bouton ×, par Échap (natif) et par clic hors de la feuille
  for (const d of document.querySelectorAll('dialog.feuille')) {
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-ferme]')) { d.close(); return; }
      if (e.target === d) {
        const r = d.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
      }
    });
    d.addEventListener('close', () => app.surFeuilleFermee?.(d.id));
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ouvre]');
    if (b) app.ouvrirFeuille(b.dataset.ouvre);
  });
  majHud();
}

export function majHud(pulse = false) {
  const s = stats();
  const arc = document.getElementById('progres-arc');
  const circ = 2 * Math.PI * 15;
  arc.style.strokeDasharray = String(circ);
  arc.style.strokeDashoffset = String(circ * (1 - s.n / s.total));
  const n = document.getElementById('progres-n');
  n.textContent = String(s.n);
  n.dataset.total = String(s.total);
  document.getElementById('progres-sur').textContent = `/ ${s.total} transmis`;
  document.getElementById('progres-rang').textContent = `· ${s.actuel.nom}`;
  const b = document.getElementById('btn-carnet');
  b.setAttribute('aria-label', `${s.n} savoirs reçus sur ${s.total}, rang ${s.actuel.nom} : ouvrir le carnet de transmission`);
  // V4 : la progression est aussi un fil de laiton sous le bandeau
  const hud = document.querySelector('.hud');
  hud.style.setProperty('--progres', String(s.n / s.total));
  if (pulse) {
    b.classList.remove('pulse'); hud.classList.remove('pulse');
    void b.offsetWidth;
    b.classList.add('pulse'); hud.classList.add('pulse');
  }
}

export function majLieu(id) {
  const lieu = document.getElementById('lieu');
  const s = D.salleParId.get(id);
  lieu.textContent = s ? `Salle ${s.numero} · ${s.nom}` : (id ? nomLieu(id) : '2006 → 2046');
}

export function majBoutonGuide(actif) {
  document.getElementById('btn-guide').setAttribute('aria-pressed', actif ? 'true' : 'false');
}

/** Grand titre à l'entrée d'une salle (non bloquant, s'efface seul) */
export function bandeauSalle(id) {
  const b = document.getElementById('bandeau-salle');
  const s = D.salleParId.get(id);
  let sur, nom, q;
  if (s) {
    const pole = D.musee.poles.find((p) => p.id === s.pole);
    sur = `Salle ${s.numero} · ${pole.nom}`; nom = s.nom; q = s.question;
  } else if (id === 'nef') {
    sur = '2006 → 2046'; nom = 'La Nef du Temps'; q = 'Chaque pas est une année.';
  } else if (id === 'hall') {
    sur = 'Relais'; nom = 'Le Hall'; q = D.musee.identite.devise;
  } else return;
  b.replaceChildren(el('div', { class: 'b-sur' }, sur), el('div', { class: 'b-nom titre-salle' }, nom), el('div', { class: 'b-question' }, q));
  b.dataset.salle = id;
  b.style.setProperty('--accent', s ? s.accent : '#a8844a');
  b.classList.remove('visible');
  void b.offsetWidth;
  b.classList.add('visible');
  clearTimeout(bandeauMinuterie);
  if (calme()) bandeauMinuterie = setTimeout(() => b.classList.remove('visible'), 3800);
}
let bandeauMinuterie = 0;

/** Notifications de progression : une seule à la fois, en file d'attente */
export function signaler(titre, texte, { sceau = false, couleur, casse = false, ref = false } = {}) {
  file.push({ titre, texte, sceau, couleur, casse, ref });
  annoncer(`${titre} : ${texte}`);
  if (!jalonEnCours) suivant();
}

function suivant() {
  const zone = document.getElementById('jalons');
  const j = file.shift();
  if (!j) { jalonEnCours = false; zone.replaceChildren(); return; }
  jalonEnCours = true;
  const icone = j.sceau ? sceauSVG(true, j.couleur || '#a8844a', 34)
    : j.casse ? svg('<circle cx="17" cy="17" r="15" fill="#d8b56a"/><circle cx="17" cy="17" r="12.5" fill="none" stroke="#15161c" stroke-width="3.5" stroke-dasharray="4.9 4.9"/><circle cx="17" cy="17" r="7.5" fill="none" stroke="#15161c" stroke-width="1.4"/>', 34, 34)
    : j.ref ? svg('<rect x="3" y="7" width="28" height="20" rx="3" fill="#15161c"/><circle cx="17" cy="17" r="6" fill="none" stroke="#d8b56a" stroke-width="2"/><path d="M17 11v-2M17 25v-2M11 17H9M25 17h-2" stroke="#d8b56a" stroke-width="2"/>', 34, 34)
    : svg('<circle cx="17" cy="17" r="15" fill="#a8844a"/><path d="M17 7l2.6 6.4 6.9.5-5.3 4.4 1.7 6.7L17 21.3 11.1 25l1.7-6.7-5.3-4.4 6.9-.5z" fill="#1c1a17"/>', 34, 34);
  const carte = el('div', { class: `jalon${j.casse ? ' jalon-casse' : ''}${j.ref ? ' jalon-ref' : ''}` }, icone,
    el('div', {}, el('span', { class: 'etiquette', lang: j.ref ? 'en' : null }, j.titre), el('strong', { lang: j.ref ? 'en' : null }, j.texte)));
  zone.replaceChildren(carte);
  let fini = false;
  const fin = () => { if (fini) return; fini = true; suivant(); };
  if (calme()) setTimeout(fin, 3600);
  else { carte.addEventListener('animationend', fin, { once: true }); setTimeout(fin, 4300); }
}

const calme = () => document.documentElement.classList.contains('calme');
