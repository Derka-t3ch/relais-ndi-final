/* =========================================================
   RELAIS — minicarte et plan du musée
   ========================================================= */

import { D, oeuvresDe } from '../donnees.js';
import { stats, ensembleTransmis } from '../etat.js';
import { dessinerPlan, zoneEn } from '../plan-musee.js';
import { el, sceauSVG, numero } from '../outils.js';

let app = null;
let mini, miniCtx, grand, grandCtx, conversion = null;
let dernierJoueur = null;

export function initPlan(application) {
  app = application;
  mini = document.getElementById('minicarte-canvas');
  miniCtx = mini.getContext('2d');
  grand = document.getElementById('plan-canvas');
  grandCtx = grand.getContext('2d');
  document.getElementById('minicarte').addEventListener('click', () => app.ouvrirFeuille('plan'));

  grand.addEventListener('click', (e) => {
    if (!conversion) return;
    const r = grand.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * 460, pz = ((e.clientY - r.top) / r.height) * 760;
    const [x, z] = conversion.versMonde(px, pz);
    // Œuvre la plus proche du clic ?
    let meilleur = null, dmin = 1.3 * 1.3;
    for (const [id, p] of Object.entries(app.dispo.oeuvres)) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < dmin) { dmin = d; meilleur = id; }
    }
    document.getElementById('dlg-plan').close();
    if (meilleur) { app.ouvrirOeuvre(meilleur, { aller: true }); return; }
    const zone = zoneEn(x, z);
    if (zone) app.allerVersCible({ lieu: zone });
  });
}

function libelles() {
  const l = { hall: 'Hall', nef: 'Nef' };
  for (const s of D.salles) l[s.id] = `${s.numero}`;
  return l;
}

/* V5 : minicarte lisible et complète. En V4 (104 × 187 px, cadrée sur l'intérieur), la flèche du
   visiteur sortait du cadre sur le parvis, et rien n'était nommé. Elle prend désormais la taille
   que lui donne la feuille de style (plus grande sur ordinateur, compacte sur téléphone), montre
   le parvis quand on y est, numérote les salles et nomme le lieu courant. */
const NOMS_LIEUX = { parvis: 'Parvis', hall: 'Hall', nef: 'Nef du Temps' };
export function majMinicarte(joueur) {
  if (joueur) dernierJoueur = joueur;
  if (!miniCtx || document.getElementById('minicarte').hidden) return;
  const w = mini.clientWidth || 132, h = mini.clientHeight || 230;
  if (!mini.clientWidth) return;   // masquée (panneau ouvert sur téléphone)
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  if (mini.width !== Math.round(w * ratio) || mini.height !== Math.round(h * ratio)) { mini.width = Math.round(w * ratio); mini.height = Math.round(h * ratio); }
  miniCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
  miniCtx.clearRect(0, 0, w, h);
  const dehors = app.lieu === 'parvis' || (dernierJoueur && zoneEn(dernierJoueur.x, dernierJoueur.z) === 'parvis');
  dessinerPlan(miniCtx, { w, h, marge: 3, dispo: app.dispo, joueur: dernierJoueur, transmis: ensembleTransmis(), fond: '#f6f3ee', ici: app.lieu, cadrage: dehors ? 'tout' : 'interieur', libelles: w >= 110 ? libelles() : null });
  const lieu = document.getElementById('minicarte-lieu');
  if (lieu) {
    const s = D.salleParId.get(app.lieu);
    const nom = s ? `${s.numero} · ${s.nom}` : NOMS_LIEUX[app.lieu] || '';
    if (lieu.textContent !== nom) lieu.textContent = nom;
  }
  // le grand plan, s'il est ouvert, suit lui aussi le visiteur
  const dlg = document.getElementById('dlg-plan');
  if (dlg?.open && joueur) {
    const t = performance.now();
    if (t - dernierGrand > 250) { dernierGrand = t; dessinerGrand(); }
  }
}
let dernierGrand = 0;

function dessinerGrand() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  if (grand.width !== 460 * ratio) { grand.width = 460 * ratio; grand.height = 760 * ratio; }
  grandCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
  grandCtx.clearRect(0, 0, 460, 760);
  conversion = dessinerPlan(grandCtx, { w: 460, h: 760, marge: 14, dispo: app.dispo, joueur: app.mode === '3d' ? dernierJoueur : null, transmis: ensembleTransmis(), libelles: libelles(), fond: '#f6f3ee', ici: app.mode === '3d' ? app.lieu : null, cadrage: 'tout' });
}

export function remplirPlan() {
  dessinerGrand();

  const liste = document.getElementById('plan-liste');
  const st = stats();
  const lieu = app.lieu;
  const lien = (id, num, nom, sous, compte, sceau, couleur) => el('button', {
    type: 'button', class: 'plan-lien' + (lieu === id ? ' ici' : ''), 'aria-current': lieu === id ? 'location' : null,
    onclick: () => { document.getElementById('dlg-plan').close(); app.allerVersCible({ lieu: id }); },
  },
  el('span', { class: 'plan-num' }, num),
  el('span', { class: 'plan-nom' }, nom, sous ? el('small', {}, sous) : ''),
  el('span', { class: 'plan-compte' }, compte || '', sceau === undefined ? '' : sceauSVG(sceau, couleur, 22)));

  const blocs = [];
  blocs.push(el('div', { class: 'plan-pole' }, el('h3', { class: 'etiquette' }, 'Accueil'),
    lien('hall', '·', 'Le Hall', 'Plan, accueil, message du Voyageur'),
    lien('nef', '·', 'La Nef du Temps', 'La frise 2006 → 2046, le seuil 2026 | 2027')));
  for (const p of D.musee.poles) {
    const salles = D.salles.filter((s) => s.pole === p.id);
    blocs.push(el('div', { class: 'plan-pole' }, el('h3', { class: 'etiquette' }, `Pôle ${p.nom}`),
      salles.map((s) => {
        const ps = st.parSalle[s.id];
        return lien(s.id, numero(s.numero), s.nom, s.question, `${ps.n}/${ps.total}`, ps.sceau, s.accent);
      })));
  }
  blocs.push(el('p', { class: 'etiquette' }, 'Cliquez une salle, ou un point du plan pour vous y rendre.'));
  liste.replaceChildren(...blocs);
}

export { oeuvresDe };
