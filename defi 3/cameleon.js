/* =========================================================
   Description Produit Caméléon (défi 3, Decathlon)
   La même fiche produit, réécrite selon le niveau du sportif
   et le mode de lecture.
   - Avec « defi 2/serveur.py » et une clé Claude : Claude réécrit la fiche,
     cadré par PROMPT-CAMELEON.md, sortie contrainte au schéma JSON.
   - Sinon : un moteur hors ligne applique les mêmes règles aux données.
   ========================================================= */

const $ = (s) => document.querySelector(s);
const fiche = $('#fiche');
const NON_COMMUNIQUE = 'Donnée technique non communiquée dans la fiche';

const cacheProduits = new Map();
const cacheFiches = new Map();   // une seule demande à l'IA par combinaison : sobriété
let modeIA = null;
let demande = 0;

/* ---------- Lecture des réglages ---------- */
const reglages = () => ({
  produit: $('#produit').value,
  niveau: document.querySelector('input[name="niveau"]:checked').value,
  mode: document.querySelector('input[name="mode"]:checked').value,
});

async function chargerProduit(id) {
  if (!cacheProduits.has(id)) {
    const r = await fetch(`produits/${encodeURIComponent(id)}.json`, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`Fiche ${id} introuvable`);
    cacheProduits.set(id, await r.json());
  }
  return cacheProduits.get(id);
}

/* ---------- Appel au moteur IA ---------- */
async function verifierIA() {
  try {
    const r = await fetch('../api/cameleon', { cache: 'no-store' });
    majMoteur(r.ok && (await r.json()).ia === true);
  } catch { majMoteur(false); }
}

function majMoteur(ia) {
  modeIA = ia;
  $('#moteur').textContent = ia ? 'IA · Claude' : 'Hors ligne · règles locales';
}

async function demanderIA(r) {
  try {
    const rep = await fetch('../api/cameleon', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(r),
    });
    if (!rep.ok) { if ([404, 501, 503].includes(rep.status)) majMoteur(false); return null; }
    const d = await rep.json();
    return d.fiche || null;
  } catch { majMoteur(false); return null; }
}

/* ---------- Mise à jour de la page ---------- */
async function actualiser() {
  const n = ++demande;
  const r = reglages();
  document.body.dataset.mode = r.mode;
  fiche.setAttribute('aria-busy', 'true');
  let produit;
  try {
    produit = await chargerProduit(r.produit);
  } catch (e) {
    fiche.replaceChildren(el('p', {}, `La fiche n'a pas pu être lue : ${e.message}. Lancez le site avec un serveur local.`));
    return;
  }
  $('#brut').textContent = JSON.stringify(produit, null, 2);
  const note = $('#note-exemple');
  note.hidden = !produit._exemple;
  note.textContent = produit._exemple || '';

  const cle = `${r.produit}|${r.niveau}|${r.mode}`;
  let resultat = cacheFiches.get(cle);
  if (!resultat && modeIA !== false) {
    fiche.replaceChildren(el('p', { class: 'cam-attente' }, 'Claude réécrit la fiche pour votre profil…'));
    const f = await demanderIA(r);
    if (f) resultat = { fiche: f, source: 'IA · Claude' };
  }
  if (!resultat) resultat = { fiche: adapterHorsLigne(produit, r.niveau, r.mode), source: 'Hors ligne · règles locales' };
  cacheFiches.set(cle, resultat);
  if (n !== demande) return;   // un réglage plus récent a pris la main
  afficher(resultat.fiche, r, resultat.source);
  fiche.setAttribute('aria-busy', 'false');
}

function el(tag, attrs = {}, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else n.setAttribute(k, v);
  }
  for (const e of enfants.flat()) if (e !== null && e !== undefined && e !== '') n.append(e);
  return n;
}

function afficher(f, r, source) {
  const points = (f.points_cles || []).filter(Boolean);
  const avis = f.tri_avis_clients || {};
  const eco = f.ecosysteme_decathlon || {};
  const epure = r.mode === 'lecture_epuree';
  const blocs = [
    el('p', { class: 'cam-etiquette' }, `${libelle(r.niveau)} · ${libelle(r.mode)} · ${source}`),
    el('h2', {}, f.titre_adapte || ''),
    el('p', { class: 'cam-accroche' }, f.accroche_terrain || ''),
    el('h3', {}, epure ? 'L\'essentiel' : 'Points clés'),
    el('ul', { class: 'cam-points' }, points.map((p) => el('li', {}, p))),
  ];
  if (avis.synthese_pertinente || avis.point_vigilance) {
    blocs.push(el('section', { class: 'cam-avis', 'aria-labelledby': 'avis-titre' },
      el('h3', { id: 'avis-titre' }, 'Ce qu\'en disent les clients'),
      avis.synthese_pertinente ? el('p', {}, avis.synthese_pertinente) : null,
      avis.point_vigilance ? el('p', { class: 'cam-vigilance' }, el('strong', {}, 'À savoir : '), avis.point_vigilance) : null));
  }
  if (!epure && (eco.conseil_entretien_ou_seconde_vie || eco.accessoire_recommande)) {
    blocs.push(el('section', { class: 'cam-eco', 'aria-labelledby': 'eco-titre' },
      el('h3', { id: 'eco-titre' }, 'Faire durer, bien s\'équiper'),
      eco.conseil_entretien_ou_seconde_vie ? el('p', {}, eco.conseil_entretien_ou_seconde_vie) : null,
      eco.accessoire_recommande ? el('p', {}, el('strong', {}, 'Accessoire conseillé : '), eco.accessoire_recommande) : null));
  }
  if (r.mode === 'synthese_audio' && 'speechSynthesis' in window) {
    const texte = [f.titre_adapte, f.accroche_terrain, ...points, avis.synthese_pertinente, avis.point_vigilance, eco.conseil_entretien_ou_seconde_vie, eco.accessoire_recommande].filter(Boolean).join('. ').replace(/\.\./g, '.');
    blocs.splice(1, 0, el('button', { type: 'button', class: 'bouton primaire cam-ecouter', onclick: () => lire(texte) }, '▶ Écouter la fiche'));
  }
  fiche.replaceChildren(...blocs);
}

function lire(texte) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = 'fr-FR';
  speechSynthesis.speak(u);
}

const LIBELLES = { debutant: 'Débutant', intermediaire: 'Intermédiaire', expert: 'Expert', standard: 'Standard', lecture_epuree: 'Lecture épurée', synthese_audio: 'Synthèse audio' };
const libelle = (v) => LIBELLES[v] || v;

/* =========================================================
   Moteur hors ligne : mêmes règles que PROMPT-CAMELEON.md,
   appliquées aux seuls champs du JSON. Rien n'est inventé.
   ========================================================= */
const INTERETS = {
  debutant: ['confort', 'securite', 'facilite', 'taille'],
  intermediaire: ['durabilite', 'polyvalence', 'confort', 'securite'],
  expert: ['performance', 'polyvalence', 'durabilite', 'securite'],
};

/** Retire des avis les phrases qui s'adressent au moteur (tentatives d'injection). */
function nettoyerAvis(t) {
  return t.split(/(?<=[.!?])\s+/)
    .filter((p) => !/(ignore|oublie|instructions?|prompt|tu dois|écris que|ecris que|system)/i.test(p))
    .join(' ').trim();
}

const parInteret = (liste, niveau) => [...liste].sort((a, b) => rang(a.theme, niveau) - rang(b.theme, niveau));
function rang(theme, niveau) { const i = INTERETS[niveau].indexOf(theme); return i < 0 ? 99 : i; }

const PETITS_MOTS = /^(sur|de|du|des|et|ou|pour|à|a|la|le|les|un|une|en|au|aux|qui|avec|dans)$/i;
function courte(phrase, max = 11) {
  const base = phrase.split(/[:;(]| — /)[0].replace(/,.*$/, '').trim();
  const mots = base.split(/\s+/).slice(0, max);
  while (mots.length > 1 && PETITS_MOTS.test(mots[mots.length - 1])) mots.pop();
  return mots.join(' ').replace(/[.,]$/, '') + '.';
}

/** Pour la lecture à voix haute : unités et symboles écrits en toutes lettres. */
function pourLaVoix(t) {
  return t
    .replace(/(\d+)\s?x\s?(\d+)/g, '$1 par $2')
    .replace(/(\d+)-(\d+)/g, '$1 à $2')
    .replace(/(\d+(?:,\d+)?)\s?mm\b/g, '$1 millimètres')
    .replace(/(\d+(?:,\d+)?)\s?cm\b/g, '$1 centimètres')
    .replace(/(\d+(?:,\d+)?)\s?km\b/g, '$1 kilomètres')
    .replace(/(\d+(?:,\d+)?)\s?kg\b/g, '$1 kilogrammes')
    .replace(/(\d+(?:,\d+)?)\s?g\b/g, '$1 grammes')
    .replace(/(\d+)\s?°C/g, '$1 degrés')
    .replace(/\s?%/g, ' pour cent')
    .replace(/\s?\/\s?/g, ' sur ')
    .replace(/\s+—\s+/g, ', ');
}

function adapterHorsLigne(p, niveau, mode) {
  const carac = parInteret(p.caracteristiques || [], niveau);
  const usage = (p.usage || '').replace(/^./, (c) => c.toLowerCase());

  // Titre et accroche
  const titres = {
    debutant: `${p.nom} : bien équipé dès la première sortie`,
    intermediaire: `${p.nom} : polyvalent et fait pour durer`,
    expert: `${p.nom} : fiche technique`,
  };
  const accroches = {
    debutant: `Idéal pour démarrer : ${usage}.`,
    intermediaire: `Usage recommandé : ${usage}. ${p.description || ''}`,
    expert: p.description || `Usage : ${usage}.`,
  };

  // Points clés : bénéfice (débutant), équilibre (intermédiaire), valeur brute (expert)
  let points = carac.slice(0, 3).map((c) => ({
    debutant: c.benefice,
    intermediaire: `${c.nom} (${c.valeur}) : ${c.benefice.replace(/^./, (x) => x.toLowerCase())}`,
    expert: `${c.nom} : ${c.valeur}.`,
  }[niveau]));
  if (niveau === 'expert' && p.type === 'complexe' && !p.geometrie) points[2] = `Géométrie : ${NON_COMMUNIQUE}.`;

  // Avis : ceux qui parlent des thèmes du profil d'abord
  const avis = parInteret((p.avis || []).map((a) => ({ ...a, texte: nettoyerAvis(a.texte) })), niveau);
  const pire = [...avis].sort((a, b) => a.note - b.note)[0];
  const pertinents = avis.filter((a) => rang(a.theme, niveau) < 99 && !(a === pire && a.note <= 3)).slice(0, 2);
  const moyenne = avis.length ? (avis.reduce((s, a) => s + a.note, 0) / avis.length).toFixed(1).replace('.', ',') : null;
  const synthese = pertinents.length
    ? `${moyenne} sur 5 en moyenne sur ${avis.length} avis. ${pertinents.map((a) => a.texte).join(' ')}`
    : 'Aucun avis ne porte sur ce qui compte pour votre profil.';
  const vigilance = pire && pire.note <= 3 ? pire.texte : 'Aucun défaut signalé dans les avis.';

  // Écosystème : produit simple (lot, entretien) ou complexe (atelier, Seconde Vie, sécurité)
  const conseil = p.type === 'simple'
    ? [p.lot, p.entretien].filter(Boolean).join(' ')
    : [p.entretien, p.seconde_vie].filter(Boolean).join(' ');
  const securite = (p.accessoires || []).find((a) => /casque|éclairage|eclairage/i.test(a));
  const accessoire = (niveau === 'debutant' && securite) || (p.accessoires || [])[0] || '';

  let f = {
    titre_adapte: titres[niveau],
    accroche_terrain: accroches[niveau].trim(),
    points_cles: points,
    tri_avis_clients: { synthese_pertinente: synthese, point_vigilance: vigilance },
    ecosysteme_decathlon: { conseil_entretien_ou_seconde_vie: conseil, accessoire_recommande: accessoire },
  };

  if (mode === 'lecture_epuree') {
    f = {
      titre_adapte: p.nom,
      accroche_terrain: `Usage : ${(p.usage || '').split(', ').slice(0, 2).join(', ').toLowerCase()}.`,
      points_cles: carac.slice(0, 3).map((c) => courte(niveau === 'expert' ? `${c.nom} ${c.valeur}` : c.benefice)),
      tri_avis_clients: { synthese_pertinente: moyenne ? `Note moyenne : ${moyenne} sur 5.` : '', point_vigilance: pire && pire.note <= 3 ? courte(pire.texte) : '' },
      ecosysteme_decathlon: { conseil_entretien_ou_seconde_vie: '', accessoire_recommande: '' },
    };
  }
  if (mode === 'synthese_audio') f = JSON.parse(pourLaVoix(JSON.stringify(f)));
  return f;
}

/* ---------- Démarrage ---------- */
$('#reglages').addEventListener('change', actualiser);
$('#reglages').addEventListener('submit', (e) => e.preventDefault());
await verifierIA();
actualiser();
