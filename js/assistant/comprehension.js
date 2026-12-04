/* =========================================================
   RELAIS — l'assistant : comprendre une demande, sans IA externe
   Une phrase en français devient un « plan » :
     { texte?, etapes?: [{ action, args }], choix?: [{ libelle, plan | demande }],
       proposition?: plan (ce que « oui » déclenchera), conclure?: (résultats) → texte }
   Les faits viennent des contenus du musée (data/*.json), jamais d'ailleurs.
   Si la demande est ambiguë, le plan pose une question au lieu d'agir.
   Rien ne sort du navigateur.
   ========================================================= */

import { D, oeuvresDe } from '../donnees.js';
import { estScelle, estTransmis } from '../etat.js';
import { PARCOURS } from '../plan-musee.js';
import { nomSalle, dansLieu, decrireProgression } from './actions.js';

/* ---------- Normalisation ---------- */
export function norm(t) {
  return String(t || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9%]+/g, ' ').trim();
}
const racine = (m) => (m.length > 4 && /[sx]$/.test(m) ? m.slice(0, -1) : m);
/** Un des motifs (expressions régulières, mots entiers) est-il présent ? */
const R = (s) => new RegExp(`(?:^| )(?:${s})(?= |$)`);

const ALLER = R('emmene[sz]?|amene[sz]?|conduis|conduisez|conduire|guide moi|guidez moi|va|vas|allez|aller|allons|direction|rends toi|rendez vous|deplace|transporte|teleporte|retourne|retourner|revenir|reviens|revenons|go|cap sur|on va|aller voir|passer');
const VOIR = R('montre|montrez|montrer|fais moi voir|faites moi voir|voir|regarder|affiche|afficher|ouvre|ouvrez|ouvrir|visiter|visite|decouvrir|examine|examiner|approche|lire');
const INFO = R('parle|parlez|parler|raconte|racontez|explique|expliquez|dis m en|dites m en|en savoir plus|plus d infos?|plus d informations?|davantage|informations?|infos?|details?|c est quoi|qu est ce que|qu est ce qu|presente|presentez|presenter|decris|decrivez|resume|histoire|a propos de|renseigne|apprendre');
const OU = R('ou se trouvent|ou se trouve|ou est|ou sont|ou trouver|ou puis je|ou je peux|ou peut on|dans quelle salle|c est ou|situee?s?|localiser|trouver');
const OUI = /^(oui|ouais|ok|okay|d accord|daccord|vas y|allez y|allons y|go|volontiers|avec plaisir|bien sur|je veux bien|carrement|parfait|super|yes|c est parti|pourquoi pas|oui merci|ca marche|entendu)( .*)?$/;
const NON = /^(non|nan|non merci|pas maintenant|annule|annuler|laisse|laisse tomber|pas la peine|non pas)( .*)?$/;
const ORDINAUX = { premier: 1, premiere: 1, '1er': 1, '1ere': 1, deuxieme: 2, second: 2, seconde: 2, '2e': 2, '2eme': 2, troisieme: 3, '3e': 3, '3eme': 3,
  quatrieme: 4, '4e': 4, cinquieme: 5, '5e': 5, sixieme: 6, '6e': 6, septieme: 7, '7e': 7, huitieme: 8, neuvieme: 9, dixieme: 10, onzieme: 11, douzieme: 12, treizieme: 13 };
const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13 };

/* ---------- Recherche dans les œuvres (même esprit que serveur/musee.py) ---------- */
const VIDES = new Set(`a au aux avec ce ces cet cette dans de des du en et est il elle je j l la le les leur lui ma me mes mon ne nous on ou par pas pour qu que qui quoi sa se ses son sur ta te tes ton tu un une vos votre vous y d s c n m t quel quelle quels quelles comment pourquoi moi toi montre montrer montrez trouve trouver cherche chercher recherche oeuvre oeuvres sujet parle parler parlent emmene emmenez amene conduis conduisez guide va vas aller allons allez voir veux voudrais voudrions souhaite souhaiterais aimerais peux pouvez pourrais svp plait merci bien alors maintenant ensuite puis aussi encore plus infos info information informations detail details dis dites raconte explique presente decris salle salles cartel cartels musee visite visiter decouvrir situe situee sont celle celui ca cela ici lien donne donner davantage savoir sais propos peu tres fais faire faites quelque chose truc concernant autour theme apprendre qu est ce exposition expositions expo endroit lieu epoque periode annee annees piece`.split(/\s+/));

const SYNONYMES = {
  espace: ['cosmos', 'spatial', 'lune', 'galaxie', 'telescope', 'station', 'orbite'],
  sante: ['medecine', 'vaccin', 'soigner', 'maladie', 'traitement', 'therapie'],
  medecine: ['sante', 'vaccin', 'maladie', 'traitement'],
  ia: ['intelligence artificielle', 'alphafold', 'algorithme'],
  intelligence: ['alphafold', 'algorithme'],
  climat: ['carbone', 'ozone', 'energie', 'rechauffement'],
  ecologie: ['climat', 'biodiversite', 'ocean', 'planete', 'energie'],
  environnement: ['climat', 'biodiversite', 'ocean', 'planete'],
  droit: ['droits', 'dignite', 'convention', 'egalite'],
  ecole: ['education', 'apprendre', 'lecture'],
  education: ['ecole', 'apprendre'],
  cooperation: ['ensemble', 'entraide', 'solidarite', 'international'],
  solidarite: ['entraide', 'cooperation'],
  handicap: ['handicapee', 'aveugle', 'accessibilite', 'inclusion'],
  covid: ['arn', 'pandemie', 'vaccin'],
  adn: ['crispr', 'genome', 'gene'],
  ocean: ['mer', 'haute mer'],
  energie: ['solaire', 'fusion', 'iter'],
  astronomie: ['telescope', 'trous noirs', 'galaxie'],
  enfant: ['enfants', 'ecole', 'naissance'],
};

let INDEX = null;
function index() {
  if (INDEX) return INDEX;
  INDEX = D.oeuvres.map((o) => {
    const s = D.salleParId.get(o.salle);
    return { o, champs: [
      [norm(`${o.titre} ${o.id.replace(/-/g, ' ')}`), 6],
      [norm(o.transmission), 3],
      [norm(o.chapo), 2],
      [norm(`${s.nom} ${s.sous}`), 1],
      [norm(`${o.pourquoi} ${o.approfondir} ${o.question || ''}`), 1],
      [norm(`${o.chiffre.valeur} ${o.chiffre.legende}`), 1],
    ] };
  });
  return INDEX;
}
const commenceMot = (champ, m) => (` ${champ}`).includes(` ${m}`);

/** Œuvres classées par pertinence ; filtres facultatifs (salle, années, pièces maîtresses) */
export function rechercher(texte, { limite = 8, salle = null, de = null, a = null, cles = false } = {}) {
  const mots = norm(texte).split(' ').filter((m) => m && !VIDES.has(m) && !/^20[0-4]\d$/.test(m)).map(racine);
  const groupes = mots.map((m) => [m, ...(SYNONYMES[m] || [])]);
  const res = [];
  for (const { o, champs } of index()) {
    if (salle && o.salle !== salle) continue;
    if (de != null && o.annee < de) continue;
    if (a != null && o.annee > a) continue;
    if (cles && !o.cle) continue;
    let score = 0;
    for (const g of groupes) {
      let meilleur = 0;
      g.forEach((m, i) => {
        if (m.length < 3) return;
        for (const [champ, poids] of champs) if (commenceMot(champ, m)) meilleur = Math.max(meilleur, poids * (i === 0 ? 1 : 0.5));
      });
      score += meilleur;
    }
    if (groupes.length && !score) continue;
    res.push({ o, score });
  }
  res.sort((x, y) => y.score - x.score || x.o.ordre - y.o.ordre);
  return { resultats: res.slice(0, limite), mots: groupes.length };
}

/** Une œuvre nommée dans la phrase : { oeuvre } si claire, { candidats } si plusieurs, sinon null */
function trouverOeuvre(t, { seuil = 2 } = {}) {
  const directs = D.oeuvres.filter((o) => o.id.length >= 4 && (` ${t} `).includes(` ${norm(o.id.replace(/-/g, ' '))} `));
  if (directs.length === 1) return { oeuvre: directs[0], score: 10 };
  const { resultats } = rechercher(t, { limite: 6 });
  const [r1, r2] = resultats;
  if (!r1 || r1.score < seuil) return null;
  if (!r2 || r1.score >= 1.6 * r2.score) return { oeuvre: r1.o, score: r1.score };
  return { candidats: resultats.filter((r) => r.score >= r1.score * 0.6).slice(0, 4).map((r) => r.o), score: r1.score };
}

/* ---------- Lieux ---------- */
const LIEUX = [
  ['nef du temps|nef|frise|ligne du temps|couloir du temps', 'nef'],
  ['socle du temoin|socle|temoin', 'socle'],
  ['parvis|entree du musee|entree|dehors|exterieur|sortie', 'parvis'],
  ['hall|accueil du musee|vestibule', 'hall'],
  ['vivant', 'vivant'], ['cosmos', 'cosmos'], ['planete', 'planete'], ['savoirs', 'savoirs'], ['dignite', 'dignite'], ['agora', 'agora'],
  ['salle ensemble|l ensemble|salle de l ensemble|a ensemble|vers ensemble|dans ensemble', 'ensemble'],
];
const THEMES_SALLES = {
  vivant: 'sante|biologie|medecine|soin|soins', cosmos: 'espace|physique|univers|astronomie|etoiles|astres',
  planete: 'climat|energie|biodiversite|ecologie|environnement', savoirs: 'education|culture|patrimoine|ecole|connaissance',
  dignite: 'droits|droits humains|inclusion|handicap', ensemble: 'cooperation|solidarite|entraide', agora: 'philosophie|ethique',
};

function ordinal(t) {
  for (const [mot, n] of Object.entries(ORDINAUX)) if (R(mot).test(t)) return n;
  return null;
}
function nombre(t, apres) {
  const m = t.match(new RegExp(`(?:${apres}) (?:n |no |numero )?(\\d{1,2}|${Object.keys(NOMBRES).join('|')})(?= |$)`));
  if (!m) return null;
  return /^\d+$/.test(m[1]) ? Number(m[1]) : NOMBRES[m[1]];
}

/** Un lieu nommé : 'fort' (nom propre) ou 'theme' (le sujet d'une salle) */
function trouverLieu(t) {
  const n = nombre(t, 'salle') || (R('salle').test(t) ? ordinal(t) : null);
  if (n) { const s = D.salles.find((x) => x.numero === n); if (s) return { lieu: s.id, force: 'fort' }; }
  for (const [motifs, id] of LIEUX) if (R(motifs).test(t)) return { lieu: id, force: 'fort' };
  for (const [id, motifs] of Object.entries(THEMES_SALLES)) if (R(motifs).test(t)) return { lieu: id, force: 'theme' };
  return null;
}

/* ---------- Époques ---------- */
const borne = (a) => Math.max(2006, Math.min(2046, a));
function periode(t) {
  let m = t.match(/(20[0-4]\d) (?:et|a|au|jusqu a|jusqu en)? ?(20[0-4]\d)/);
  if (m) { const x = borne(Math.min(+m[1], +m[2])), y = borne(Math.max(+m[1], +m[2])); return { de: x, a: y, libelle: `de ${x} à ${y}` }; }
  m = t.match(/annees? (20[0-4])0(?= |$)/);
  if (m) { const d = Number(`${m[1]}0`); return { de: borne(d), a: borne(d + 9), libelle: `des années ${d}` }; }
  m = t.match(/(?:avant|jusqu a|jusqu en) (20[0-4]\d)/);
  if (m) return { de: 2006, a: borne(+m[1]), libelle: `jusqu'à ${borne(+m[1])}` };
  m = t.match(/(?:apres|depuis|a partir de) (20[0-4]\d)/);
  if (m) return { de: borne(+m[1]), a: 2046, libelle: `depuis ${borne(+m[1])}` };
  m = t.match(/(?:^| )(20[0-4]\d)(?= |$)/);
  if (m) { const a = borne(+m[1]); return { de: a, a, annee: a, libelle: `de ${a}` }; }
  if (R('futur|avenir|demain|horizon 2|horizon ii|second horizon|2e horizon').test(t)) return { de: 2027, a: 2046, libelle: 'de l\'avenir (2027–2046)' };
  if (R('passe|present|aujourd hui|fondations|horizon 1|horizon i|premier horizon').test(t)) return { de: 2006, a: 2026, libelle: 'du présent (2006–2026)' };
  return null;
}
const EPOQUES = [[2006, 2015], [2016, 2026], [2027, 2036], [2037, 2046]];

/* ---------- Briques de plans ---------- */
const etape = (action, args = {}) => ({ action, args });
const allerA = (lieu, pupitre = false) => ({ etapes: [etape('se_rendre', { lieu, pupitre })] });
const voirOeuvre = (o) => ({ etapes: [etape('examiner_oeuvre', { oeuvre: o.id })] });
const ouvrir = (element) => ({ etapes: [etape('ouvrir_interface', { element })] });
const ordreVisite = (a, b) => PARCOURS.indexOf(a.salle) - PARCOURS.indexOf(b.salle) || a.annee - b.annee;

function parcours(titre, oeuvres, intro) {
  const liste = oeuvres.slice(0, 8);
  return {
    texte: [intro, liste.map((o) => `- ${o.annee} · ${o.titre}`).join('\n')].filter(Boolean).join('\n'),
    etapes: [etape('creer_parcours', { titre, etapes: liste.map((o) => ({ oeuvre: o.id, commentaire: `${o.annee}. ${o.transmission}` })) })],
  };
}

const piecesMaitresses = () => D.oeuvres.filter((o) => o.cle).sort(ordreVisite);

function parcoursCourt(minutes = null) {
  const n = minutes ? Math.max(3, Math.min(8, Math.round(minutes / 2.5))) : 3;
  if (n <= 3) {
    // Une étape par pôle (Sciences, Humain, Philosophie) : la plus proche sur le chemin
    const liste = D.musee.poles.map((p) => piecesMaitresses().find((o) => D.salleParId.get(o.salle).pole === p.id)).filter(Boolean);
    return {
      ...parcours('Le plus court', liste, `Le parcours le plus court : ${liste.length} étapes, une par pôle (${D.musee.poles.map((p) => p.nom).join(', ')}), dans l'ordre du chemin. Comptez une dizaine de minutes :`),
      choix: [{ libelle: 'Plutôt les 7 pièces maîtresses', plan: parcoursMaitresses() }],
    };
  }
  const liste = piecesMaitresses().slice(0, Math.min(n, 7));
  if (n > 7) liste.push(...D.oeuvres.filter((o) => !o.cle).sort(ordreVisite).slice(0, n - 7));
  return parcours(`En ${minutes} minutes`, liste.sort(ordreVisite), `Pour environ ${minutes} minutes, je vous propose ${liste.length} étapes, les plus marquantes, dans l'ordre du chemin :`);
}

function parcoursMaitresses() {
  return parcours('Les pièces maîtresses', piecesMaitresses(),
    'Le musée ne compte pas les visites, mais chaque salle a sa pièce maîtresse : les sept œuvres à ne pas manquer. Je vous les fais visiter dans l\'ordre du chemin :');
}

function parcoursEpoque(p) {
  const liste = D.oeuvres.filter((o) => o.annee >= p.de && o.annee <= p.a).sort((x, y) => x.annee - y.annee || x.ordre - y.ordre);
  if (!liste.length) {
    const proche = [...D.oeuvres].sort((x, y) => Math.abs(x.annee - p.de) - Math.abs(y.annee - p.de))[0];
    return { texte: `Aucune œuvre du musée ne date ${p.libelle}. La plus proche : « ${proche.titre} » (${proche.annee}), ${dansLieu(proche.salle)}.`,
      choix: [{ libelle: `Voir « ${proche.titre} »`, plan: voirOeuvre(proche) }, { libelle: `Voyager en ${p.de} sur la frise`, plan: { etapes: [etape('voyager_dans_le_temps', { annee: p.de })] } }] };
  }
  if (liste.length === 1) {
    const o = liste[0];
    return { ...voirOeuvre(o), texte: `Une seule œuvre date ${p.libelle} : « ${o.titre} » (${o.annee}). Je vous y conduis.` };
  }
  // Plus de huit : on garde les pièces maîtresses, puis on répartit sur toute la période
  let choisies = liste;
  if (liste.length > 8) {
    const cles = liste.filter((o) => o.cle);
    const autres = liste.filter((o) => !o.cle);
    const pas = autres.length / (8 - cles.length);
    choisies = [...cles, ...Array.from({ length: 8 - cles.length }, (_, i) => autres[Math.floor(i * pas)])].sort((x, y) => x.annee - y.annee);
  }
  const intro = `Le musée présente ${liste.length} œuvres ${p.libelle}.${liste.length > 8 ? ' En voici 8, réparties sur toute la période,' : ' Je vous les fais découvrir'} dans l'ordre chronologique :`;
  return parcours(`Les œuvres ${p.libelle}`, choisies, intro);
}

function parcoursTheme(t) {
  const { resultats } = rechercher(t, { limite: 12 });
  const r1 = resultats[0];
  if (!r1 || r1.score < 2) return null;
  const liste = resultats.filter((r) => r.score >= Math.max(2, r1.score * 0.34)).slice(0, 6).map((r) => r.o).sort(ordreVisite);
  const sujet = norm(t).split(' ').filter((m) => !VIDES.has(m) && !R('parcours|circuit|itineraire|programme|tour|thematique|autour').test(m)).join(' ');
  if (liste.length < 2) return { ...voirOeuvre(liste[0]), texte: `Une seule œuvre correspond vraiment : « ${liste[0].titre} ». Je vous y conduis.` };
  return parcours(`Autour de : ${sujet}`.slice(0, 80), liste, `Voici un parcours de ${liste.length} œuvres autour de « ${sujet} », dans l'ordre du chemin :`);
}

/* ---------- Réponses tirées des contenus ---------- */
function infoOeuvre(o, { long = false } = {}) {
  const s = D.salleParId.get(o.salle);
  const texte = [
    `« ${o.titre} » (${o.annee}), salle ${s.numero}, ${s.nom}${o.cle ? ', pièce maîtresse' : ''}.`,
    o.chapo,
    `Le chiffre : ${o.chiffre.valeur}, ${o.chiffre.legende}.`,
    long ? `${o.pourquoi}\n\n${o.approfondir}` : `Ce que le Voyageur transmet : ${o.transmission}`,
  ].join('\n\n');
  const choix = [{ libelle: 'Voir l\'œuvre', plan: voirOeuvre(o) }, { libelle: 'L\'écouter', plan: { etapes: [etape('ecouter', { oeuvre: o.id })] } }];
  if (!long) choix.push({ libelle: 'Approfondir', plan: infoOeuvre(o, { long: true }) });
  return { texte, choix, proposition: voirOeuvre(o) };
}

function infoSalle(id) {
  if (!D.salleParId.has(id)) {
    const l = D.musee.lieux[id];
    if (id === 'socle') return { texte: 'Le socle du témoin, au centre de l\'Agora : c\'est là que vous gravez votre transmission, trois savoirs reçus et un message pour 2046.', proposition: allerA('socle'), choix: [{ libelle: 'Y aller', plan: allerA('socle') }] };
    return { texte: `${l.nom} : ${l.desc}`, proposition: allerA(id), choix: [{ libelle: 'Y aller', plan: allerA(id) }] };
  }
  const s = D.salleParId.get(id);
  const oeuvres = oeuvresDe(id);
  return {
    texte: [`Salle ${s.numero} · ${s.nom}, ${s.sous}.`, s.intro, `Ses ${oeuvres.length} œuvres :\n${oeuvres.map((o) => `- ${o.annee} · ${o.titre}${o.cle ? ' (pièce maîtresse)' : ''}`).join('\n')}`,
      `Sa grande question : « ${s.question} »`].join('\n\n'),
    proposition: allerA(id),
    choix: [{ libelle: 'Y aller', plan: allerA(id) },
      { libelle: 'Parcours de cette salle', plan: parcours(s.nom, oeuvres, `Je vous fais visiter les ${oeuvres.length} œuvres de ${nomSalle(id)} :`) },
      { libelle: 'Aller au pupitre', plan: allerA(id, true) }],
  };
}

function infoMusee() {
  const id = D.musee.identite;
  return {
    texte: [id.accueil.join(' '),
      `Le Musée Relais rassemble ${D.total} réussites humaines de 2006 à 2046, dans ${D.salles.length} salles et trois pôles : ${D.musee.poles.map((p) => `${p.nom} (${p.desc.replace(/\.$/, '')})`).join(' ; ')}.`,
      'Chaque savoir reçu passe du plâtre au bronze. Chaque salle a un pupitre : répondez à sa question pour la sceller. À la fin, sur le socle de l\'Agora, vous transmettez à votre tour trois savoirs et un message pour 2046.',
      `Sa devise : « ${id.devise} »`].join('\n\n'),
    choix: [{ libelle: 'Commencer la visite guidée', plan: { etapes: [etape('piloter_guide', { action: 'activer' })] } }, { libelle: 'Voir le plan', plan: ouvrir('plan') }],
  };
}

function aideQuiz(salle, demandeReponse) {
  const s = D.salleParId.get(salle);
  const q = s.quiz;
  if (q.ouverte) return { texte: `La question de ${s.nom} est ouverte : « ${q.question} » Il n'y a pas de bonne réponse, seulement la vôtre. Je vous conduis au pupitre pour l'écrire ?`, proposition: allerA(salle, true), choix: [{ libelle: 'Aller au pupitre', plan: allerA(salle, true) }] };
  if (estScelle(salle)) return { texte: `Vous avez déjà scellé ${nomSalle(salle)}. Bravo !`, choix: [{ libelle: 'Voir ma progression', plan: { texte: decrireProgression() } }] };
  const indice = D.parId.get(q.indice);
  return {
    texte: `${demandeReponse ? 'Le Voyageur tient à ce que vous la trouviez vous-même ! ' : ''}La question : « ${q.question} » Indice : la réponse se trouve dans le cartel « ${indice.titre} ». Je vous y conduis ?`,
    proposition: voirOeuvre(indice),
    choix: [{ libelle: 'Lire l\'indice', plan: voirOeuvre(indice) }, { libelle: 'Aller au pupitre', plan: allerA(salle, true) }],
  };
}

/* ---------- Suggestions ---------- */
export const SUGGESTIONS = [
  'Emmène-moi dans la salle du Cosmos',
  'Le parcours le plus court',
  'Les œuvres les plus populaires',
  'Où se trouve le télescope James-Webb ?',
  'Les œuvres des années 2030',
  'Parle-moi du musée',
];
const suggestions = (n = 4) => SUGGESTIONS.slice(0, n).map((demande) => ({ libelle: demande, demande }));
const choixSalles = (pupitre = false) => D.salles.map((s) => ({ libelle: `${s.numero}. ${s.nom}`, plan: allerA(s.id, pupitre) }));
const choixOeuvres = (liste, fabrique = voirOeuvre) => liste.map((o) => ({ libelle: `${o.titre} (${o.annee})`, plan: fabrique(o) }));
const choixEpoques = () => EPOQUES.map(([de, a]) => ({ libelle: `${de}–${a}`, plan: parcoursEpoque({ de, a, libelle: `de ${de} à ${a}` }) }));

const AIDE = [
  'Voici ce que je peux faire pour vous :',
  '- vous conduire dans une salle, devant une œuvre ou à une année de la frise (« emmène-moi au Cosmos », « montre-moi CRISPR », « va en 2030 ») ;',
  '- vous dire où se trouve une œuvre et vous la présenter ;',
  '- vous composer un parcours : le plus court, les pièces maîtresses, une époque ou un thème ;',
  '- piloter le guide du Voyageur (« étape suivante », « masque le guide ») ;',
  '- ouvrir le plan, votre carnet ou votre lettre pour 2046, vous dire où vous en êtes ;',
  '- lire un cartel à voix haute, agrandir le texte, augmenter le contraste, réduire les animations ;',
  '- vous donner un indice pour le pupitre d\'une salle (sans la réponse !).',
].join('\n');

/* =========================================================
   Comprendre une phrase
   memoire : { proposition, candidats } laissés par la réponse précédente
   ========================================================= */
export function comprendre(texteBrut, ctx = {}, memoire = {}) {
  const parts = String(texteBrut || '').split(/\s+(?:puis|et ensuite|ensuite|et apres|et après)\s+/i).filter((x) => x.trim());
  if (parts.length > 1 && parts.length <= 3) {
    const plans = parts.map((p) => comprendreUne(p, ctx, {}));
    if (plans.every((p) => p.etapes?.length && !p.choix?.length)) {
      return { etapes: plans.flatMap((p) => p.etapes), texte: plans.map((p) => p.texte).filter(Boolean).join('\n') || undefined };
    }
  }
  return comprendreUne(texteBrut, ctx, memoire);
}

function comprendreUne(texteBrut, ctx, memoire) {
  const t = norm(texteBrut);
  const mots = t ? t.split(' ').length : 0;
  if (!t) return { texte: 'Je vous écoute : que souhaitez-vous faire ?', choix: suggestions() };

  /* --- Suite d'un échange : « oui », « non », « la deuxième » --- */
  if (memoire.proposition && OUI.test(t) && mots <= 6) return memoire.proposition;
  if (!memoire.proposition && OUI.test(t) && mots <= 3) return { texte: 'Très bien ! Que souhaitez-vous faire ?', choix: suggestions() };
  if ((memoire.proposition || memoire.candidats?.length) && NON.test(t)) return { texte: 'Très bien, je ne fais rien. Que souhaitez-vous faire ?', choix: suggestions() };
  if (memoire.candidats?.length && mots <= 5) {
    const n = ordinal(t) || (/^(?:la |le |numero |n )?(\d)$/.exec(t) ? Number(/(\d)$/.exec(t)[1]) : null);
    if (n && n <= memoire.candidats.length) return memoire.candidats[n - 1].plan || { demande: memoire.candidats[n - 1].demande };
  }

  /* --- Politesse et aide --- */
  if (/^(bonjour|bonsoir|salut|coucou|hello|hey|bonne journee|re)( .*)?$/.test(t) && mots <= 4) {
    return { texte: 'Bonjour ! Ravi de vous accompagner. Où souhaitez-vous commencer ?', choix: suggestions() };
  }
  if (/^(merci|super merci|merci beaucoup|top|genial|parfait|c est gentil)( .*)?$/.test(t) && mots <= 5) return { texte: 'Avec plaisir ! Je reste là si vous avez besoin de moi.' };
  if (/^(au revoir|bye|a bientot|a plus)( .*)?$/.test(t)) return { texte: 'Au revoir, et merci de votre visite. Ce qui est transmis ne se perd pas.' };
  if (R('aide|aidez moi|help|que sais tu faire|que peux tu faire|qu est ce que tu (?:sais|peux) faire|tu sers a quoi|comment ca marche|fonctionnalites|commandes|possibilites').test(t)
    && !R('quiz|question|pupitre|enigme|reponse|indice').test(t)) {
    return { texte: AIDE, choix: suggestions() };
  }
  if (R('qui es tu|tu es qui|t es qui|es tu une ia|es tu un robot').test(t)) {
    return { texte: 'Je suis l\'assistant du Musée Relais. Je comprends vos demandes et j\'utilise les commandes du site pour vous : je vous déplace, j\'ouvre les cartels, je compose des parcours. Vous voyez chacune de mes actions.', choix: suggestions(3) };
  }

  const lieu = trouverLieu(t);
  const ici = ctx.lieu;
  const cetteOeuvre = R('cette oeuvre|cet oeuvre|ce cartel|celle ci|celle la|cet objet|ce que je regarde|devant moi|cette piece').test(t) && ctx.oeuvre ? D.parId.get(ctx.oeuvre) : null;
  const cetteSalle = R('cette salle|cette exposition|cette expo|cette piece|ici|la salle ou je suis|ou je suis|cet endroit|ce lieu').test(t);

  /* --- Recommencer (une demande d'accord protège la progression) --- */
  if (R('recommencer|recommence|effacer|efface|remettre a zero|remise a zero|reinitialiser|reinitialise|repartir de zero|tout effacer').test(t) && !R('texte|contraste|guide').test(t)) {
    return { texte: 'Je demande l\'effacement : une fenêtre va vous demander votre accord.', etapes: [etape('recommencer_visite')] };
  }

  /* --- Lecture à voix haute --- */
  if (R('arrete|arreter|stop|coupe|silence|tais toi|taisez vous').test(t) && R('lecture|lire|voix|parler|parole|silence|tais toi|taisez vous').test(t)) {
    return { etapes: [etape('arreter_lecture')] };
  }
  if (R('lis|lisez|lire|ecouter|ecoute|a voix haute|a haute voix|lecture').test(t) && !R('plus grand|taille|police').test(t)) {
    const o = cetteOeuvre || (trouverOeuvre(t, { seuil: 3 })?.oeuvre) || (ctx.cartel ? D.parId.get(ctx.oeuvre) : null);
    if (o) return { etapes: [...(ctx.cartel && ctx.oeuvre === o.id ? [] : [etape('examiner_oeuvre', { oeuvre: o.id })]), etape('ecouter', { oeuvre: o.id })] };
    return { texte: 'Quel cartel voulez-vous écouter ? Ouvrez une œuvre, ou nommez-la.', choix: choixOeuvres(piecesMaitresses().slice(0, 4), (x) => ({ etapes: [etape('examiner_oeuvre', { oeuvre: x.id }), etape('ecouter', { oeuvre: x.id })] })) };
  }

  /* --- Affichage et accessibilité --- */
  if (R('texte seul|mode texte|version texte|sans 3d|sans la 3d|lecteur d ecran|visite en texte').test(t)) {
    return { texte: 'La visite en texte seul est plus légère et adaptée aux lecteurs d\'écran. La page va se recharger ; notre conversation sera conservée.', choix: [{ libelle: 'Passer en texte seul', plan: { etapes: [etape('changer_mode', { mode: 'texte' })] } }] };
  }
  if (R('mode 3d|en 3d|la 3d|version 3d|visite 3d').test(t) && R('passe|passer|revenir|retour|remets|active|mode|version').test(t)) {
    return { texte: 'Je peux repasser en visite 3D : la page va se recharger, notre conversation sera conservée.', choix: [{ libelle: 'Passer en 3D', plan: { etapes: [etape('changer_mode', { mode: '3d' })] } }] };
  }
  const reglages = {};
  if (R('texte|police|caracteres?|ecriture|lettres|ecrit|taille').test(t)) {
    if (R('normal|normale|par defaut|plus petit|reduis|reduire|diminue|moins grand|petit').test(t)) reglages.taille_texte = 'normal';
    else if (R('tres grand|encore plus|maximum|enorme|tres gros|beaucoup plus').test(t)) reglages.taille_texte = 'tres-grand';
    else if (R('grand|grande|gros|grossis|grossir|agrandis|agrandir|augmente|augmenter|plus lisible|zoom|zoome|lis mal|vois mal').test(t)) reglages.taille_texte = 'grand';
  }
  if (R('agrandis|agrandir|grossis|zoome').test(t) && !reglages.taille_texte) reglages.taille_texte = 'grand';
  if (R('contraste|contrastes').test(t)) reglages.contraste_eleve = !R('enleve|enlever|retire|desactive|normal|sans|moins|coupe|baisse').test(t);
  if (R('animations?|mouvements?|bouge trop|mal au coeur|nausee|vertige').test(t)) {
    reglages.animations_reduites = !R('reactive|remets|remettre|active les|normales|retablis').test(t);
  }
  if (R('qualite|graphismes?|fluidite|rame|lent|lag|saccade').test(t)) {
    if (R('haute|maximum|belle|meilleure').test(t)) reglages.qualite_3d = 'haute';
    else if (R('auto|automatique').test(t)) reglages.qualite_3d = 'auto';
    else reglages.qualite_3d = 'econome';
  }
  if (Object.keys(reglages).length) return { etapes: [etape('regler_accessibilite', reglages)] };
  if (R('reglages?|parametres?|options?|accessibilite').test(t)) return ouvrir('reglages');

  /* --- Guide du Voyageur --- */
  const motGuide = R('guide|voyageur|visite guidee|sous titres?').test(t);
  if (motGuide && R('masque|masquer|cache|cacher|arrete|arreter|desactive|desactiver|ferme|fermer|stop|coupe|couper|quitte|quitter|enleve|plus besoin').test(t)) {
    return { etapes: [etape('piloter_guide', { action: 'masquer' })] };
  }
  const nEtape = nombre(t, 'etape') || (R('etape').test(t) ? ordinal(t) : null);
  if (nEtape) return { etapes: [etape('piloter_guide', { action: 'aller_a_l_etape', etape: nEtape })] };
  if (motGuide && (mots <= 3 || R('active|activer|lance|lancer|demarre|demarrer|commence|commencer|allume|ouvre|reprends|reprendre|affiche|montre|veux|avec|suivre').test(t))) {
    return { etapes: [etape('piloter_guide', { action: 'activer' })] };
  }
  if (R('suivante?|etape suivante|prochaine?|continue|continuons|on continue|apres|avance|avancer').test(t) && mots <= 6 && !lieu) {
    return ctx.guide ? { etapes: [etape('piloter_guide', { action: 'suivant' })] } : { etapes: [etape('oeuvre_voisine', { sens: 1 })] };
  }
  if (R('precedente?|etape precedente|reviens en arriere|retour en arriere|recule|avant derniere').test(t) && mots <= 6 && !lieu) {
    return ctx.guide ? { etapes: [etape('piloter_guide', { action: 'precedent' })] } : { etapes: [etape('oeuvre_voisine', { sens: -1 })] };
  }

  /* --- Pupitres : un indice, jamais la réponse --- */
  if (R('quiz|pupitres?|enigmes?|devinettes?').test(t) || (R('question').test(t) && (lieu || cetteSalle || R('de la salle|du pupitre').test(t)))) {
    const salle = (lieu?.lieu && D.salleParId.has(lieu.lieu)) ? lieu.lieu : (D.salleParId.has(ici) ? ici : null);
    const demandeReponse = R('reponse|repondre|reponds|solution|bonne reponse|triche').test(t);
    if (!salle) {
      const aide = R('indice|aide|aider|aidez|reponse|solution').test(t);
      return { texte: 'Le pupitre de quelle salle ?', choix: aide ? D.salles.map((s) => ({ libelle: `${s.numero}. ${s.nom}`, plan: aideQuiz(s.id, demandeReponse) })) : choixSalles(true) };
    }
    if (demandeReponse || R('indice|aide|aider|aidez|bloque|coince|sais pas|trouve pas').test(t)) return aideQuiz(salle, demandeReponse);
    return allerA(salle, true);
  }
  if (R('indice').test(t) && D.salleParId.has(ici)) return aideQuiz(ici, false);

  /* --- Recevoir un savoir (le bouton du cartel) --- */
  if (R('recevoir|recois|garder|garde|valider|valide|collectionner|ajoute a mon carnet|j ai compris|transmets moi').test(t) && !R('lettre|graver').test(t)) {
    const nomme = trouverOeuvre(t, { seuil: 3 })?.oeuvre;
    const o = nomme || cetteOeuvre || (ctx.oeuvre ? D.parId.get(ctx.oeuvre) : null);
    if (!o) return { texte: 'Quel savoir voulez-vous recevoir ? Ouvrez d\'abord le cartel d\'une œuvre, ou nommez-la.', choix: choixOeuvres(piecesMaitresses().slice(0, 4)) };
    if (estTransmis(o.id)) return { texte: `Vous avez déjà reçu « ${o.titre} ».`, choix: [{ libelle: 'Œuvre suivante', plan: { etapes: [etape('oeuvre_voisine', { sens: 1, depuis: o.id })] } }] };
    const ouvert = ctx.cartel && ctx.oeuvre === o.id;
    return { etapes: [...(ouvert ? [] : [etape('examiner_oeuvre', { oeuvre: o.id })]), etape('recevoir_savoir', { oeuvre: o.id })] };
  }

  /* --- Carnet, lettre, plan, menu --- */
  if (R('lettre|transmission|graver|grave|message pour 2046|passer le temoin|transmettre a mon tour').test(t)) return ouvrir('lettre');
  if (R('progression|ou j en suis|ou en suis je|j en suis ou|combien de savoirs?|mon rang|mon score|mes savoirs|mes points|mon avancement|mes sceaux').test(t)) {
    return { texte: decrireProgression(), choix: [{ libelle: 'Ouvrir mon carnet', plan: ouvrir('carnet') }] };
  }
  if (R('carnet').test(t)) return ouvrir('carnet');
  if (R('plan|carte|minicarte').test(t) && !R('parcours').test(t)) return ouvrir('plan');
  if (R('sources?|references?|bibliographie').test(t)) return ouvrir('sources');
  if (R('credits|equipe|qui a fait|qui a cree le site|defis|nuit de l info').test(t)) return ouvrir('a_propos');
  if (R('menu').test(t)) return ouvrir('menu');
  if (R('ferme|fermer|referme|refermer|ferme tout|cache le cartel').test(t) && mots <= 6) return ouvrir('fermer');

  /* --- Autour de moi --- */
  if (R('autour de moi|qu est ce que je vois|que vois je|qu y a t il ici|ou suis je|ou je suis|on est ou|je suis ou|ou sommes nous|perdu|perdue|devant moi').test(t) && !INFO.test(t)) {
    return { etapes: [etape('regarder_autour')] };
  }

  /* --- Parcours --- */
  const motParcours = R('parcours|circuit|itineraire|programme|tour|visite rapide|visite courte|plan de visite|organiser ma visite|organise ma visite|par ou commencer').test(t);
  const populaire = R('populaires?|celebres?|connues?|incontournables?|importantes?|principales?|essentielles?|chefs? d oeuvres?|maitresses?|a ne pas manquer|meilleures?|phares?|stars?|plus belles?|emblematiques?').test(t);
  const minutes = (t.match(/(\d{1,3}) ?(?:min|minutes?|mn)(?= |$)/) || [])[1];
  const heure = R('une heure|1 heure|1h').test(t) ? 60 : null;
  if (populaire && (motParcours || VOIR.test(t) || ALLER.test(t) || R('oeuvres?').test(t))) return parcoursMaitresses();
  if (R('plus court|courte|rapide|express|vite|peu de temps|presse|pressee|minimum').test(t) && (motParcours || R('visite|voir|oeuvres?').test(t))) return parcoursCourt(minutes ? Number(minutes) : heure);
  if ((minutes || heure) && (motParcours || R('j ai|dispose|disposons|seulement|que|temps|pour|pendant').test(t))) return parcoursCourt(minutes ? Number(minutes) : heure);
  if (R('tout voir|toute la visite|visite complete|parcours complet|dans l ordre|depuis le debut').test(t)) {
    return { texte: 'Le Voyageur vous guide dans tout le musée, étape par étape.', etapes: [etape('piloter_guide', { action: 'activer' })] };
  }

  /* --- Époques --- */
  const p = periode(t);
  const motEpoque = R('epoque|periode|annees?|siecle|decennie').test(t);
  if (!p && motEpoque && R('cette|meme').test(t)) {
    const ref = ctx.annee || (ctx.oeuvre ? D.parId.get(ctx.oeuvre).annee : null);
    if (ref) { const d = Math.floor(ref / 10) * 10; return parcoursEpoque({ de: borne(d), a: borne(d + 9), libelle: `des années ${d}` }); }
    return { texte: 'Quelle époque vous intéresse ?', choix: choixEpoques() };
  }
  if (p) {
    const voyage = R('frise|nef|voyage|voyager|remonte|remonter|direction|teleporte|emmene|amene|va|aller|allons').test(t) && !R('oeuvres?|decouvrir|evenements?|realisations?|reussites?').test(t);
    if (p.annee && voyage) return { etapes: [etape('voyager_dans_le_temps', { annee: p.annee })] };
    if (p.annee && !R('oeuvres?|decouvrir|evenements?|reussites?|quoi|que s est|qu est ce qui|parcours').test(t) && !motEpoque) {
      const ce = D.oeuvres.filter((o) => o.annee === p.annee);
      return {
        texte: ce.length ? `En ${p.annee} : ${ce.map((o) => `« ${o.titre} »`).join(', ')}. Je vous emmène sur la frise ou devant ${ce.length > 1 ? 'ces œuvres' : 'cette œuvre'} ?` : `Aucune œuvre ne date de ${p.annee}, mais la frise de la Nef du Temps couvre chaque année.`,
        proposition: { etapes: [etape('voyager_dans_le_temps', { annee: p.annee })] },
        choix: [{ libelle: `La frise en ${p.annee}`, plan: { etapes: [etape('voyager_dans_le_temps', { annee: p.annee })] } }, ...(ce.length ? [{ libelle: ce.length > 1 ? 'Voir ces œuvres' : 'Voir l\'œuvre', plan: parcoursEpoque(p) }] : [])],
      };
    }
    if (p.annee) return parcoursEpoque(p);
    return parcoursEpoque(p);
  }
  if (motParcours && !populaire) {
    const theme = parcoursTheme(t);
    if (theme) return theme;
    return { texte: 'Quel parcours vous ferait plaisir ?', choix: [
      { libelle: 'Le plus court', plan: parcoursCourt() }, { libelle: 'Les pièces maîtresses', plan: parcoursMaitresses() },
      { libelle: 'Une époque', plan: { texte: 'Quelle époque vous intéresse ?', choix: choixEpoques() } },
      { libelle: 'La visite guidée complète', plan: { etapes: [etape('piloter_guide', { action: 'activer' })] } }] };
  }

  /* --- Le musée, le Voyageur --- */
  if (R('ce musee|le musee|du musee|relais|voyageur|2046').test(t) && (INFO.test(t) || R('pourquoi|qui|c est quoi|quel est|histoire|origine|but|concept').test(t)) && !trouverOeuvre(t, { seuil: 6 })) {
    return infoMusee();
  }

  /* --- Où se trouve… ? --- */
  const oeuvreNommee = cetteOeuvre ? { oeuvre: cetteOeuvre, score: 10 } : trouverOeuvre(t);
  if (OU.test(t) && !ALLER.test(t)) {
    if (oeuvreNommee?.oeuvre && !(lieu?.force === 'fort' && oeuvreNommee.score < 6)) {
      const o = oeuvreNommee.oeuvre;
      const s = D.salleParId.get(o.salle);
      return {
        texte: `« ${o.titre} » (${o.annee}) se trouve ${dansLieu(o.salle)}${ici === o.salle ? ' : vous y êtes !' : '.'} C'est le cartel n° ${o.rang} sur ${oeuvresDe(s.id).length}. Je vous y conduis ?`,
        proposition: voirOeuvre(o),
        choix: [{ libelle: 'Y aller', plan: voirOeuvre(o) }, { libelle: 'En savoir plus', plan: infoOeuvre(o) }],
      };
    }
    if (oeuvreNommee?.candidats) return { texte: 'Plusieurs œuvres correspondent. Laquelle cherchez-vous ?', choix: choixOeuvres(oeuvreNommee.candidats, (o) => ({ ...voirOeuvre(o), texte: `« ${o.titre} » se trouve ${dansLieu(o.salle)}. Je vous y conduis.` })) };
    if (lieu) return { texte: `${dansLieu(lieu.lieu).replace(/^./, (c) => c.toUpperCase())} : je vous y conduis ?`, proposition: allerA(lieu.lieu), choix: [{ libelle: 'Y aller', plan: allerA(lieu.lieu) }, { libelle: 'Voir le plan', plan: ouvrir('plan') }] };
    return { texte: 'Quelle œuvre cherchez-vous ? Donnez-moi son nom ou son sujet, par exemple « le télescope James-Webb » ou « l\'œuvre sur les vaccins ».', choix: choixOeuvres(piecesMaitresses().slice(0, 4), (o) => ({ ...voirOeuvre(o), texte: `« ${o.titre} » se trouve ${dansLieu(o.salle)}.` })) };
  }

  /* --- En savoir plus --- */
  if (INFO.test(t) || R('approfondir|plus loin|en detail').test(t)) {
    if (cetteOeuvre) return infoOeuvre(cetteOeuvre, { long: R('approfondir|plus loin|en detail|davantage').test(t) });
    if (lieu?.force === 'fort' && !(oeuvreNommee?.score >= 6)) return infoSalle(lieu.lieu);
    if (cetteSalle && !(oeuvreNommee?.score >= 6) && ici && (D.salleParId.has(ici) || D.musee.lieux[ici])) return infoSalle(ici);
    if (oeuvreNommee?.oeuvre) return infoOeuvre(oeuvreNommee.oeuvre, { long: R('approfondir|plus loin|en detail').test(t) });
    if (oeuvreNommee?.candidats) return { texte: 'De quelle œuvre parlez-vous ?', choix: choixOeuvres(oeuvreNommee.candidats, (o) => infoOeuvre(o)) };
    if (cetteSalle || R('exposition|expo|salle').test(t)) {
      if (ici && (D.salleParId.has(ici) || D.musee.lieux[ici])) return infoSalle(ici);
      return { texte: 'De quelle salle voulez-vous en savoir plus ?', choix: D.salles.map((s) => ({ libelle: `${s.numero}. ${s.nom}`, plan: infoSalle(s.id) })) };
    }
    if (lieu) return infoSalle(lieu.lieu);
    if (ctx.cartel && ctx.oeuvre) return infoOeuvre(D.parId.get(ctx.oeuvre), { long: true });
    if (R('approfondir').test(t)) return { texte: 'Ouvrez le cartel d\'une œuvre et je vous en dirai davantage.' };
  }

  /* --- Aller quelque part, voir une œuvre --- */
  const veutBouger = ALLER.test(t) || VOIR.test(t) || R('je veux|je voudrais|j aimerais|je souhaite|je souhaiterais|on peut').test(t);
  if (veutBouger || mots <= 4) {
    if (R('oeuvre suivante|prochaine oeuvre').test(t)) return { etapes: [etape('oeuvre_voisine', { sens: 1 })] };
    if (lieu?.force === 'fort' && !(oeuvreNommee?.score >= 6 && !R('salle').test(t))) return allerA(lieu.lieu);
    if (cetteOeuvre) return voirOeuvre(cetteOeuvre);
    if (oeuvreNommee?.oeuvre && oeuvreNommee.score >= 6) return voirOeuvre(oeuvreNommee.oeuvre);
    if (lieu) return allerA(lieu.lieu);
    if (oeuvreNommee?.oeuvre) return voirOeuvre(oeuvreNommee.oeuvre);
    if (oeuvreNommee?.candidats) return { texte: 'Plusieurs œuvres correspondent. Laquelle voulez-vous voir ?', choix: choixOeuvres(oeuvreNommee.candidats) };
    if (R('salle|salles').test(t) || ALLER.test(t)) return { texte: 'Où voulez-vous aller ?', choix: [...choixSalles(), { libelle: 'La Nef du Temps', plan: allerA('nef') }, { libelle: 'Le Hall', plan: allerA('hall') }] };
  }

  /* --- Recherche libre --- */
  if (R('cherche|recherche|trouve|y a t il|existe|liste|quelles oeuvres|oeuvres sur|oeuvres qui|parle de|parlent de').test(t) || mots <= 3) {
    const { resultats } = rechercher(t, { limite: 6 });
    const bons = resultats.filter((r) => r.score >= 2);
    if (bons.length) {
      return {
        texte: `J'ai trouvé ${bons.length} œuvre${bons.length > 1 ? 's' : ''} :\n${bons.map((r) => `- ${r.o.annee} · ${r.o.titre}, ${dansLieu(r.o.salle).replace(/^dans /, '')}`).join('\n')}`,
        choix: [...choixOeuvres(bons.slice(0, 3).map((r) => r.o)), ...(bons.length > 1 ? [{ libelle: 'En faire un parcours', plan: parcours('Ma recherche', bons.map((r) => r.o).sort(ordreVisite), 'C\'est parti :') }] : [])],
      };
    }
  }

  /* --- Dernier recours : une œuvre ou une salle reconnue, sinon de l'aide --- */
  if (oeuvreNommee?.oeuvre) {
    const o = oeuvreNommee.oeuvre;
    return { texte: `Vous parlez de « ${o.titre} » (${o.annee}) ? Je peux vous y conduire ou vous la présenter.`, proposition: voirOeuvre(o), choix: [{ libelle: 'Y aller', plan: voirOeuvre(o) }, { libelle: 'Me la présenter', plan: infoOeuvre(o) }] };
  }
  if (lieu) return { texte: `Voulez-vous aller ${dansLieu(lieu.lieu)} ?`, proposition: allerA(lieu.lieu), choix: [{ libelle: 'Y aller', plan: allerA(lieu.lieu) }, { libelle: 'En savoir plus', plan: infoSalle(lieu.lieu) }] };
  return {
    texte: 'Je n\'ai pas bien compris votre demande. Pouvez-vous la reformuler ? Vous pouvez par exemple me demander :',
    choix: suggestions(5),
  };
}
