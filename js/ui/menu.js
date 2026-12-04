/* =========================================================
   RELAIS — menu : réglages, commandes, à propos, sources
   ========================================================= */

import { D } from '../donnees.js';
import { etat, majReglages, recommencer } from '../etat.js';
import { el } from '../outils.js';

let app = null;
let ongletCourant = 'reglages';

export function initMenu(application) { app = application; }

/* Applique les réglages au document (appelé au démarrage et à chaque changement) */
export function appliquerReglages(r) {
  const h = document.documentElement;
  h.classList.toggle('grand', r.taille === 'grand');
  h.classList.toggle('tres-grand', r.taille === 'tres-grand');
  h.classList.toggle('contraste', !!r.contraste);
  h.classList.toggle('lisible', r.police === 'lisible');
  h.classList.toggle('espace', !!r.espacement);
  const calme = r.mouvementReduit === null ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : !!r.mouvementReduit;
  h.classList.toggle('calme', calme);
  return { ...r, calme };
}

function interrupteur(cle, libelle, aide) {
  const r = etat().reglages;
  const valeur = cle === 'mouvementReduit' ? document.documentElement.classList.contains('calme') : !!r[cle];
  const input = el('input', { type: 'checkbox', checked: valeur });
  input.addEventListener('change', () => {
    if (cle === 'texteSeul') { app.changerMode(input.checked ? 'texte' : '3d'); return; }
    majReglages({ [cle]: input.checked });
  });
  return el('div', { class: 'reglage' }, el('label', { class: 'interrupteur' }, input, el('span', {}, libelle)), el('span'), aide ? el('p', {}, aide) : '');
}

function segments(cle, libelle, options, aide) {
  const r = etat().reglages;
  const nom = `reglage-${cle}`;
  const groupe = el('div', { class: 'segments', role: 'radiogroup', 'aria-label': libelle });
  for (const [val, txt] of options) {
    const input = el('input', { type: 'radio', name: nom, value: String(val), checked: String(r[cle]) === String(val) });
    input.addEventListener('change', () => majReglages({ [cle]: typeof val === 'number' ? Number(input.value) : input.value }));
    groupe.append(el('label', {}, input, el('span', {}, txt)));
  }
  return el('div', { class: 'reglage' }, el('span', {}, libelle), groupe, aide ? el('p', {}, aide) : '');
}

function ongletReglages() {
  const confirmer = el('button', { type: 'button', class: 'bouton' }, 'Recommencer la visite');
  let arme = false;
  confirmer.addEventListener('click', () => {
    if (!arme) { arme = true; confirmer.textContent = 'Confirmer : tout effacer ?'; confirmer.classList.add('signal'); return; }
    recommencer();
    document.getElementById('dlg-menu').close();
    app.recommencer();
  });
  const groupe = (titre) => el('h3', { class: 'reglages-groupe' }, titre);
  return [
    groupe('Lire'),
    segments('taille', 'Taille du texte', [['normal', 'A'], ['grand', 'A+'], ['tres-grand', 'A++']], 'Combinez avec le zoom du navigateur pour atteindre 200 %.'),
    segments('police', 'Police', [['musee', 'Du musée'], ['lisible', 'Très lisible']], '« Très lisible » : Atkinson Hyperlegible Next, dessinée par le Braille Institute pour les personnes malvoyantes ; sans italiques.'),
    interrupteur('espacement', 'Texte aéré', 'Plus d\'espace entre les lignes, les mots et les lettres. Aide notamment en cas de dyslexie.'),
    interrupteur('contraste', 'Contraste élevé'),
    interrupteur('lectureAuto', 'Lire les cartels à voix haute', 'La lecture démarre à l\'ouverture de chaque cartel (synthèse vocale de votre appareil). Le bouton « Arrêter » l\'interrompt.'),
    groupe('Se déplacer'),
    interrupteur('mouvementReduit', 'Animations réduites', 'Déplacements par fondu, porte ouverte d\'un coup, pas de balancement de la marche, pas d\'animation décorative.'),
    interrupteur('vueAssise', 'Point de vue assis', 'Le regard passe à 1,24 m : la hauteur d\'une personne en fauteuil roulant ou d\'un enfant. Les cartels restent lisibles.'),
    segments('sensibilite', 'Vitesse du regard', [[0.6, 'Lente'], [1, 'Normale'], [1.5, 'Rapide']]),
    interrupteur('texteSeul', 'Visite en texte seul', 'Le même musée, sans 3D : idéal pour un lecteur d\'écran ou un appareil modeste.'),
    groupe('Appareil'),
    segments('qualite', 'Qualité 3D', [['auto', 'Auto'], ['haute', 'Haute'], ['econome', 'Économe']], 'Auto ajuste la résolution à la puissance de votre appareil.'),
    el('div', { class: 'reglage' }, el('span', {}, 'Sons de la table'), el('span'), el('p', {}, 'Coupés par défaut. Le bouton « Muet / Sons » du bandeau les allume : jetons, cartes, coups gagnés ou perdus. Aucun son ne porte une information qui ne soit aussi écrite.')),
    el('div', { class: 'reglage' }, el('span', {}, 'Progression'), confirmer, el('p', {}, 'Efface les savoirs reçus, les sceaux, les jalons et la transmission finale. Les réglages sont conservés.')),
  ];
}

function ongletCommandes() {
  const ligne = (touches, action) => el('tr', {}, el('td', {}, touches), el('td', {}, action));
  const k = (...t) => t.flatMap((x, i) => (i ? [' ', el('kbd', {}, x)] : [el('kbd', {}, x)]));
  return [
    el('table', { class: 'raccourcis' },
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Commande'), el('th', { scope: 'col' }, 'Action'))),
      el('tbody', {},
        ligne('Glisser', 'Regarder autour de soi'),
        ligne('Clic sur le sol', 'Marcher jusqu\'à ce point'),
        ligne('Clic sur une œuvre', 'S\'en approcher et ouvrir son cartel'),
        ligne('Molette', 'Avancer ou reculer d\'un pas'),
        ligne(k('Z', 'Q', 'S', 'D'), 'Marcher (clavier AZERTY) ; W A S D en QWERTY'),
        ligne(k('↑', '↓'), 'Avancer, reculer'),
        ligne(k('←', '→'), 'Tourner'),
        ligne(k('Entrée'), 'Examiner l\'œuvre devant soi'),
        ligne(k('N', 'B'), 'Œuvre suivante, précédente du parcours'),
        ligne(k('G'), 'Afficher ou masquer le guide'),
        ligne(k('P'), 'Ouvrir le plan'),
        ligne(k('C'), 'Ouvrir le carnet'),
        ligne(k('I'), 'Poser une question à l\'IA'),
        ligne(k('M'), 'Visiter avec une IA (quand le serveur MCP est actif)'),
        ligne(k('T'), 'Ouvrir la Table de Casse (jetons, équipe, Heist Log)'),
        ligne(k('U'), 'Descendre au Salon Souterrain (au salon : + − mise, 1 2 3 carte, V C R A angles, Échap pour remonter)'),
        ligne(k('Échap'), 'Fermer le panneau ou la feuille ouverte'))),
    el('p', {}, 'Sur écran tactile : glissez pour regarder, touchez le sol pour marcher, touchez une œuvre pour l\'examiner.'),
  ];
}

function mesurePoids() {
  const res = performance.getEntriesByType('resource');
  const nav = performance.getEntriesByType('navigation')[0];
  let octets = nav?.transferSize || 0, inconnus = 0;
  for (const r of res) { if (r.transferSize) octets += r.transferSize; else inconnus++; }
  return { ko: Math.round(octets / 1024), n: res.length + 1, inconnus };
}

function ongletAPropos() {
  const I = D.musee.identite;
  const parts = [
    el('h3', {}, 'Le musée'),
    el('p', {}, `${I.titre}. Un voyageur revenu de 2046 sent sa mémoire s'effacer. Il a bâti ce musée pour transmettre, avant de les perdre, quarante et une réussites de l'humanité : vingt et une de 2006 à 2026, vingt de 2027 à 2046.`),
    el('p', {}, 'Deux ailes, Sciences et Humain, se rejoignent dans la Nef du Temps, dont le sol porte la frise des années. Au bout, l\'Agora, salle de philosophie, pose la seule question qui reste : qu\'est-ce qui mérite d\'être transmis ?'),
  ];
  const eq = D.defis?.equipe || [];
  if (eq.length) {
    parts.push(el('h3', {}, 'Équipe'));
    if (D.defis.formation) parts.push(el('p', {}, `${D.defis.formation} · Nuit de l'Info 2026`));
    parts.push(el('ul', {}, eq.map((m) => el('li', {}, m.role ? `${m.role} : ${m.nom}` : m.nom))));
  }
  const defis = D.defis?.defis || [];
  if (defis.length) {
    parts.push(el('h3', {}, 'Défis relevés'));
    for (const d of defis) {
      parts.push(el('div', { class: 'defi' }, el('h4', {}, d.nom),
        el('p', { class: 'etiquette' }, `Partenaire : ${d.partenaire} · Responsable : ${d.responsable}`),
        el('ul', {}, d.criteres.map((c) => el('li', { class: c.fait ? 'fait' : '' }, c.texte, el('span', { class: 'visuellement-cache' }, c.fait ? ' (fait)' : ' (à faire)')))),
        el('p', {}, el('small', {}, `Preuve : ${d.preuve}`))));
    }
  }
  parts.push(el('h3', {}, 'Accès directs aux défis'),
    el('ul', {},
      el('li', {}, el('a', { href: 'defi%202/' }, 'Comment marche notre copilote IA ?'), ' (bouton « IA », touche I)'),
      el('li', {}, el('a', { href: 'defi%203/' }, 'Ouvrir la fiche produit Caméléon')),
      el('li', {}, el('a', { href: '#/salon' }, 'Descendre au Salon Souterrain'), ' (touche U)'),
      el('li', {}, 'Visiter avec une IA : bouton « MCP » (touche M) quand le site est servi par serveur/relais_mcp.py ; assistant holographique en bas à droite')));
  const m = mesurePoids();
  parts.push(el('h3', {}, 'Sobriété'),
    el('p', { class: 'mesure' }, `Poids transféré mesuré depuis l'ouverture : ${m.ko} Ko pour ${m.n} ressources${m.inconnus ? ` (${m.inconnus} servies par le cache ou sans mesure)` : ''}. Mode : ${app.mode === '3d' ? '3D' : 'texte seul'}.`),
    el('p', {}, 'Aucune image et aucun modèle 3D à télécharger : sculptures, textures et planches sont calculées par le navigateur. Les quatre polices (Bodoni Moda pour les titres et les dates, Newsreader pour le récit, Atkinson Hyperlegible Next pour l\'interface, Archivo pour la signalétique ; licence OFL) sont hébergées avec le site, sans service tiers : environ 380 Ko, mis en cache. La bibliothèque 3D (Three.js) n\'est chargée que pour la visite en 3D.'));
  return parts;
}

function ongletSources() {
  const parts = [el('p', {}, 'Chaque cartel cite ses sources. Les voici réunies, salle par salle.')];
  for (const s of D.salles) {
    parts.push(el('h3', {}, `${s.numero}. ${s.nom}`));
    parts.push(el('ul', { class: 'sources-liste' }, D.oeuvres.filter((o) => o.salle === s.id).flatMap((o) => o.sources.map((src) => el('li', {}, el('strong', {}, `${o.titre} : `), el('a', { href: src.url, target: '_blank', rel: 'noopener' }, src.label))))));
  }
  return parts;
}

const ONGLETS = [
  ['reglages', 'Réglages', ongletReglages],
  ['commandes', 'Commandes', ongletCommandes],
  ['apropos', 'À propos', ongletAPropos],
  ['sources', 'Sources', ongletSources],
];

export function remplirMenu(onglet = ongletCourant) {
  ongletCourant = onglet;
  const corps = document.getElementById('menu-corps');
  const barre = el('div', { class: 'onglets', role: 'tablist', 'aria-label': 'Sections du menu' });
  const panneauOnglet = el('div', { role: 'tabpanel', id: 'menu-onglet', 'aria-labelledby': `onglet-${onglet}`, tabindex: '0' });
  ONGLETS.forEach(([id, nom, f], i) => {
    const b = el('button', { type: 'button', role: 'tab', id: `onglet-${id}`, 'aria-selected': id === onglet ? 'true' : 'false', 'aria-controls': 'menu-onglet', tabindex: id === onglet ? '0' : '-1' }, nom);
    b.addEventListener('click', () => { remplirMenu(id); document.getElementById(`onglet-${id}`)?.focus(); });
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const j = (i + (e.key === 'ArrowRight' ? 1 : -1) + ONGLETS.length) % ONGLETS.length;
      remplirMenu(ONGLETS[j][0]);
      document.getElementById(`onglet-${ONGLETS[j][0]}`)?.focus();
    });
    barre.append(b);
    if (id === onglet) panneauOnglet.append(...f());
  });
  corps.replaceChildren(barre, panneauOnglet);
}
