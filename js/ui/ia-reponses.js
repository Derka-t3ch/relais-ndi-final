/* =========================================================
   RELAIS — moteur de réponses hors ligne de l'IA (défi 2)
   Répond à toutes les questions sur le musée à partir des seules
   données (data/musee.json, data/oeuvres.json) : rien n'est inventé.
   Pôles, salles, lieux, horizons, années, œuvres (date, pourquoi,
   chiffre, sources, échos), rangs, jalons, progression, commandes.
   Tout le reste reçoit une phrase de refus.
   ========================================================= */

import { D, salleDe, oeuvresDe, nomHorizon, pole } from '../donnees.js';
import { stats, estTransmis } from '../etat.js';

export const REFUS = 'Je ne peux pas répondre à cette question : je réponds uniquement sur le musée Relais, ses œuvres, ses salles et votre visite.';
const NOTE_FUTUR = 'Les œuvres datées après 2026 (Horizon II) sont des prolongements imaginés par le musée à partir de programmes en cours, pas des faits advenus.';

/* ---------- Texte ---------- */
export const normaliser = (t) => t.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const MOTS_VIDES = new Set(('le la les un une des de du d l a au aux et ou en dans sur pour par avec que qui quoi quel quelle quels quelles '
  + 'est sont ce cet cette ces se sa son ses mon ma mes tu te je j il elle on nous vous ils elles y ne pas plus comment pourquoi quand '
  + 'combien c qu me moi oeuvre oeuvres musee salle salles parle parlez explique dis donne raconte peux veux '
  // Mots courants de la langue : ils ne désignent jamais une œuvre (« tout », « fait », « question »…)
  + 'tout toute tous toutes rien fait faire fais fai faut font fera bien bon bonne tres trop aussi alors mais donc car comme si '
  + 'ok oui non ben bah euh voila voici ici la cela ceci celle celui ceux leur leurs notre nos votre vos ton ta tes '
  + 'etre suis es sommes etes etait ete avoir ai as avons avez ont avait eu va vais vas vont aller sait sais savoir '
  + 'peut pouvoir veut vouloir dit dire vois voir voit regarde regarder trouve trouver mets met mettre prends prend '
  + 'question questions reponse reponses rep repond repondre erreur erreurs corrige corriger compris comprendre '
  + 'chose choses truc trucs genre vraiment encore deja toujours jamais quelque quelques autre autres meme memes '
  + 'petit grand beaucoup peu moins entre sans sous chez vers apres avant depuis pendant lors parce puis ensuite contre '
  + 'mieux mal nul nulle pire avis pense penses gagne gagner font '
  // Mots de la question elle-même (intention, pas sujet) : « les sources ? », « pourquoi c'est important ? »
  + 'sources source important importante importance chiffre chiffres cle cles date dates annee annees resume resumer phrase phrases '
  + 'detail details exemple sert servir horizon horizons pole poles aile ailes echo echos parlent parler parlant concerne concernent '
  + 'evoque evoquent aborde sujet sujets theme themes cout coute coutent couter budget argent '
  + 'montre montrer affiche afficher liste lister cite citer presente presenter '
  + 'vrai vraie vrais reel reelle reels reellement existe existent lieu arrive invente imagine imaginee '
  + 'ancien ancienne anciens vieux vieille recent recente recents premier premiere dernier derniere lequel laquelle lesquels '
  + 'difference differences compare comparer comparaison versus commun communs impressionnant impressionnante '
  + 'dangereux dangereuse grave risque risques utile utiles interessant interessante incroyable plutot '
  + 'meilleur meilleure meilleurs meilleures ambiance concept conseil conseille conseilles conseiller recommande recommandes '
  + 'recommander visiter choisir choix '
  + 'aide aider help simple simplement repete repeter redis ans '
  + 'deux trois quatre cinq mots suivant suivante precedent precedente prochaine prochain relais '
  // Les mois : « mars » n'est pas la planète
  + 'janvier fevrier avril mai juin juillet aout septembre octobre novembre decembre').split(' '));
/* ---------- Écriture SMS et fautes de frappe ---------- */
const SMS = {
  koi: 'quoi', kwa: 'quoi', quoa: 'quoi', kan: 'quand', qd: 'quand', ki: 'qui', kel: 'quel', kelle: 'quelle', laquel: 'laquelle', lakel: 'laquelle', lequelle: 'laquelle', pref: 'preferee', muse: 'musee', doeuvre: 'd oeuvre', doeuvres: 'd oeuvres', dinnovation: 'd innovation', dinnovations: 'd innovations', dinvention: 'd invention', dinventions: 'd inventions',
  ya: 'il y a', jsp: 'je sais pas', chui: 'je suis', chuis: 'je suis', pk: 'pourquoi', pq: 'pourquoi', prk: 'pourquoi', pkoi: 'pourquoi',
  slt: 'salut', wesh: 'salut', yo: 'salut', cc: 'coucou', mrc: 'merci', mrci: 'merci', thx: 'merci', bcp: 'beaucoup',
  stp: '', svp: '', plz: '', tt: 'tout', ds: 'dans', pr: 'pour', dla: 'de la', vrm: 'vraiment', komen: 'comment', commen: 'comment',
  euvre: 'oeuvre', euvres: 'oeuvres', oeuvr: 'oeuvre', sale: 'salle', sales: 'salles', web: 'webb',
};
let motsBruts = null, nomsLieux = null;
const presque = (x, y) => {   // une seule lettre de différence (ajoutée, retirée ou changée)
  if (Math.abs(x.length - y.length) > 1 || x[0] !== y[0]) return false;
  let i = 0, j = 0, d = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) { i++; j++; continue; }
    if (++d > 1) return false;
    if (x.length > y.length) i++; else if (x.length < y.length) j++; else { i++; j++; }
  }
  return d + (x.length - i) + (y.length - j) <= 1;
};
/** « c koi la salle cosmo » → « c est quoi la salle cosmos » ; « crisper » → « crispr ». */
function corriger(q) {
  // Seulement vers les noms du musée (salles, lieux, pôles, titres) : corriger vers n'importe quel mot
  // transformerait « recette » en « récente » ou « effacer » en « efface ».
  if (!motsBruts) {
    const noms = [...D.salles.map((s) => s.nom), ...Object.values(D.musee.lieux).map((l) => l.nom), ...D.musee.poles.map((p) => p.nom),
      ...D.oeuvres.map((o) => `${o.titre} ${o.id}`), 'salle salles musee voyageur horizon agora'];
    motsBruts = [...new Set(normaliser(noms.join(' ')).split(' ').filter((m) => m.length >= 5 && !MOTS_VIDES.has(m)))];
    nomsLieux = new Set(normaliser([...D.salles.map((s) => s.nom), ...Object.values(D.musee.lieux).map((l) => l.nom), 'agora'].join(' ')).split(' '));
  }
  const brut = new Set(motsBruts);
  const t = q.split(' ');
  return t.map((m, i) => {
    if (m === 'c' && t[i + 1] !== 'est') return 'c est';
    if (m === 'sa' && (i === t.length - 1 || /^(va|sert|veut|marche|parle|coute|fait|dit|date)$/.test(t[i + 1] || ''))) return 'ca';
    if (m in SMS) return SMS[m];
    if (m.length < 5 || brut.has(m) || MOTS_VIDES.has(m) || /\d/.test(m)) return m;
    // « cosmo » → « cosmos » (un nom de salle), mais pas « message » → « messager » ni « habitants » → « habitant »
    return motsBruts.find((b) => presque(m, b) && (!(b.startsWith(m) || m.startsWith(b)) || nomsLieux.has(b))) || m;
  }).join(' ').replace(/\s+/g, ' ').trim();
}

// Singulier et pluriel se valent : « océans » trouve « océan », « vaccins » trouve « vaccin »
const racine = (m) => (m.length > 4 ? m.replace(/[sx]$/, '') : m);
const motsDe = (t) => normaliser(t).split(' ').filter((m) => m.length > 2 && !MOTS_VIDES.has(m)).map(racine);
const a = (re, q) => re.test(q);

/* ---------- Petites mises en forme ---------- */
const parDate = (liste) => [...liste].sort((x, y) => x.annee - y.annee || x.ordre - y.ordre);
const ligneOeuvre = (o, { salle = false } = {}) =>
  `• ${o.annee} · ${o.titre}${o.cle ? ' (pièce maîtresse)' : ''}${salle ? ` [${salleDe(o.id).nom}]` : ''} : ${o.chiffre.valeur} ${o.chiffre.legende}.`;
const ligneCourte = (o) => `• ${o.annee} · ${o.titre} [${salleDe(o.id).nom}]`;
const avecNoteFutur = (lignes, liste) => (liste.some((o) => o.horizon === 2) ? [...lignes, '', NOTE_FUTUR] : lignes);
const prudence = (o) => (o.horizon === 2 ? ` Selon le musée, c'est un prolongement imaginé de l'Horizon II, pas un fait advenu.` : '');
const nomPole = (id) => pole(id)?.nom || id;

/* ---------- Reconnaître ce dont parle la question ---------- */
// Nom de la salle, ou son domaine (« la santé » → Le Vivant, « l'éducation » → Les Savoirs)
const NOMS_SALLES = [
  ['vivant', /\bvivant\b|\bsante\b(?! publique)|^(la |le |l )?(biologie|medecine)$/], ['cosmos', /\bcosmos\b|^(la |le |l )?(physique|astronomie|univers)$/],
  ['planete', /\bplanete\b|^(la |le |l )?biodiversite$/],
  ['savoirs', /\bsavoirs\b|^(la |le |l )?(education|culture|patrimoine)$/], ['dignite', /\bdignite\b|^(les |la )?(droits|inclusion)$/],
  ['ensemble', /\bensemble\b|^(la |le |l )?(cooperation|solidarite)$/], ['agora', /\bagora\b/],
];
function trouverSalle(q) {
  for (const [id, re] of NOMS_SALLES) if (re.test(q)) return D.salleParId.get(id);
  const n = q.match(/\bsalle (?:n |numero )?([1-7])\b/);
  return n ? D.salles.find((s) => s.numero === Number(n[1])) : null;
}

function trouverPole(q) {
  if (/\bscience/.test(q)) return pole('sciences');
  if (/\bphilo/.test(q)) return pole('philosophie');
  if (/\bhumain\b/.test(q) && /\b(pole|aile|salle|partie|cote)\b|^(c est quoi |quoi |et )?(le |l )?humain$/.test(q)) return pole('humain');
  return null;
}

const LIEUX = [['hall', /\bhalls?\b|\baccueil\b|\bentree\b/], ['nef', /\bnef\b|\bfrise\b|\bseuil\b|\barche\b/], ['parvis', /\bparvis\b|\bfacade\b/]];
function trouverLieu(q) {
  for (const [id, re] of LIEUX) if (re.test(q)) return id;
  return null;
}

function trouverHorizon(q) {
  if (/\bhorizon (i|1|un)\b|\bfondations?\b|\bavant 2027\b|\bpasse\b.*\b2026\b/.test(q)) return 1;
  if (/\bhorizon (ii|2|deux)\b|\bprolongements?\b|\bapres 2026\b|\bfutur\b|\bavenir\b/.test(q)) return 2;
  if (/\bhorizons?\b/.test(q)) return 0;
  return null;
}

function annees(q) {
  const plage = q.match(/\b(?:entre|de)\s+(20\d\d)\s+(?:et|a)\s+(20\d\d)\b/);
  if (plage) return { de: Number(plage[1]), a: Number(plage[2]) };
  const avant = q.match(/\b(?:avant|jusqu a)\s+(20\d\d)\b/);
  if (avant) return { de: 2006, a: Number(avant[1]) - (/jusqu/.test(avant[0]) ? 0 : 1) };
  const apres = q.match(/\b(?:apres|depuis|a partir de)\s+(20\d\d)\b/);
  if (apres) return { de: Number(apres[1]) + (/apres/.test(apres[0]) ? 1 : 0), a: 2046 };
  const decennie = q.match(/\bannees (20[0-4])0\b/);
  if (decennie) return { de: Math.max(2006, Number(decennie[1]) * 10), a: Math.min(2046, Number(decennie[1]) * 10 + 9) };
  const liste = [...q.matchAll(/\b(20\d\d)\b/g)].map((m) => Number(m[1]));
  return liste.length ? { liste } : null;
}

/* Index des mots de chaque œuvre, calculé une fois. Un mot rare (présent dans une ou deux œuvres
   seulement, comme « covid » ou « crispr ») désigne une œuvre presque à coup sûr. */
let index = null;
function indexer() {
  if (index) return index;
  const fiches = D.oeuvres.map((o) => ({
    o,
    titre: new Set(motsDe(`${o.titre} ${o.id}`)),
    // « 14 mars 2022 » est une date, pas la planète Mars
    corps: new Set(motsDe(`${o.chapo} ${o.pourquoi} ${o.approfondir} ${o.chiffre.legende} ${o.transmission}`
      .replace(/\b(\d{1,2}(er)?\s+)?mars\s+\d{4}\b|\b\d{1,2}(er)?\s+mars\b/gi, ''))),
  }));
  const frequence = new Map();
  for (const f of fiches) for (const m of new Set([...f.titre, ...f.corps])) frequence.set(m, (frequence.get(m) || 0) + 1);
  index = { fiches, frequence };
  return index;
}

/**
 * Une œuvre nommée. Mot du titre : 3 points ; mot rare du texte : 3 points ; autre mot du texte : 1 point.
 * `ignorer` retire des mots (le nom d'une salle, pour que « La Planète » reste la salle).
 */
function trouverOeuvre(question, { ignorer = [], titreSeul = false } = {}) {
  const { fiches, frequence } = indexer();
  const mots = motsDe(question).filter((m) => !/^\d+$/.test(m) && !ignorer.includes(m));
  if (!mots.length) return null;
  let meilleure = null, meilleureF = null, score = 0, egalite = false, forts = 0, parLeTitre = false;
  for (const f of fiches) {
    let s = 0, n = 0, t = false;
    for (const m of mots) {
      if (f.titre.has(m)) { s += 4; n++; t = true; }          // le titre l'emporte sur un mot du texte
      else if (f.corps.has(m) && frequence.get(m) <= 2) { s += 3; n++; }
      else if (f.corps.has(m)) s += 1;
    }
    if (s > score) { score = s; meilleure = f.o; meilleureF = f; egalite = false; forts = n; parLeTitre = t; } else if (s === score && s > 0) egalite = true;
  }
  if (score < 3 || egalite || (titreSeul && !parLeTitre)) return null;
  // Un mot fort ne suffit pas dans une longue phrase sans rapport : il faut qu'ils couvrent
  // au moins un tiers des mots de la question (« covid » seul : oui ; un mot sur dix : non).
  if (forts * 3 < mots.length) return null;
  // Sans mot du titre, un mot que le musée ne connaît pas (« pirater un site », « trou de ver ») trahit une question hors sujet
  // Avec le titre, il faut au moins deux mots forts et plus de mots forts que d'inconnus (« trou de ver » ≠ « trous noirs »)
  const inconnus = mots.filter((m) => !vocabulaire().has(m)).length;
  // « Tu peux m'expliquer CRISPR ? », « Qui a découvert CRISPR ? » : un mot rare du titre désigne l'œuvre malgré le verbe
  const signature = mots.some((m) => m.length >= 5 && meilleureF.titre.has(m) && frequence.get(m) <= 2);
  if (inconnus && !(signature && inconnus <= 2) && (!parLeTitre || forts < 2 || forts <= inconnus)) return null;
  return meilleure;
}

/** Œuvres qui parlent d'un thème (« le climat », « l'espace », « les femmes ») : mot présent dans 2 à 12 œuvres. */
function trouverTheme(question) {
  const { fiches, frequence } = indexer();
  const tous = motsDe(question).filter((m) => !/^\d+$/.test(m));
  const mots = tous.filter((m) => (frequence.get(m) || 0) >= 2 && frequence.get(m) <= 12);
  // Le thème doit être le sujet de la question, pas un mot perdu dans une longue phrase
  if (!mots.length || mots.length * 3 < tous.length || tous.some((m) => !vocabulaire().has(m))) return null;
  const mot = mots.sort((x, y) => frequence.get(x) - frequence.get(y))[0];
  return { mot, oeuvres: parDate(fiches.filter((f) => f.titre.has(mot) || f.corps.has(mot)).map((f) => f.o)) };
}

let vocab = null;
function vocabulaire() {
  if (!vocab) vocab = new Set(motsDe([JSON.stringify(D.oeuvres), JSON.stringify(D.musee), 'musee relais voyageur'].join(' ')));
  return vocab;
}
const parleDuMusee = (question) => motsDe(question).some((m) => vocabulaire().has(m));

/* ---------- Réponses ---------- */
function texteMusee() {
  const I = D.musee.identite;
  const h1 = D.oeuvres.filter((o) => o.horizon === 1).length;
  return [
    `${I.titre}. ${I.devise}`,
    `Un Voyageur venu de 2046 transmet ${D.total} réussites humaines avant de les oublier : ${h1} de 2006 à 2026 (Horizon I, les fondations) et ${D.total - h1} de 2027 à 2046 (Horizon II, les prolongements).`,
    '',
    'Les trois pôles et leurs salles :',
    ...D.musee.poles.map((p) => `• ${p.nom} : ${D.salles.filter((s) => s.pole === p.id).map((s) => s.nom).join(', ')}. ${p.desc}`),
    '',
    'Parcours conseillé : Parvis → Hall → Le Vivant → Le Cosmos → La Planète → Nef du Temps → Les Savoirs → La Dignité → Ensemble → L\'Agora.',
  ].join('\n');
}

function texteSalle(s) {
  const liste = parDate(oeuvresDe(s.id));
  return avecNoteFutur([
    `${s.nom} · salle ${s.numero}, pôle ${nomPole(s.pole)} (${s.sous})`,
    `Question de la salle : « ${s.question} »`,
    s.intro,
    '',
    `Les ${liste.length} œuvres, dans l'ordre des dates :`,
    ...liste.map((o) => ligneOeuvre(o)),
  ], liste).join('\n');
}

function textePole(p) {
  const salles = D.salles.filter((s) => s.pole === p.id);
  const toutes = salles.flatMap((s) => oeuvresDe(s.id));
  const lignes = [`Pôle ${p.nom} : ${p.desc}`, `${salles.length > 1 ? `${salles.length} salles` : '1 salle'}, ${toutes.length} œuvres.`];
  for (const s of salles) {
    lignes.push('', `${s.numero}. ${s.nom} (${s.sous}) : « ${s.question} »`);
    lignes.push(...parDate(oeuvresDe(s.id)).map((o) => `• ${o.annee} · ${o.titre}${o.cle ? ' (pièce maîtresse)' : ''}`));
  }
  return avecNoteFutur(lignes, toutes).join('\n');
}

function texteLieu(id) {
  const l = D.musee.lieux[id];
  const etapes = D.musee.guide.filter((g) => g.cible?.lieu === id && g.texte).map((g) => g.texte);
  const lignes = [`${l.nom} : ${l.desc}`];
  if (id === 'hall') lignes.push('C\'est le point de départ de la visite : le Voyageur vous y accueille, le plan est au mur et le fil de laiton au sol part vers les salles.');
  if (id === 'nef') lignes.push(`Elle relie l'aile Sciences (Le Vivant, Le Cosmos, La Planète) à l'aile Humain (Les Savoirs, La Dignité, Ensemble), jusqu'à L'Agora.`);
  if (etapes.length) lignes.push('', 'Ce que dit le Voyageur ici :', ...etapes.map((t) => `• ${t}`));
  return lignes.join('\n');
}

function texteHorizon(h) {
  if (h === 0) {
    return D.musee.horizons.map((x) => `• ${x.nom} (${x.periode}), ${x.sous.toLowerCase()} : ${D.oeuvres.filter((o) => o.horizon === x.id).length} œuvres.`)
      .concat('', 'Dans chaque salle, un seuil de laiton au sol marque le passage de 2026 à 2027.', NOTE_FUTUR).join('\n');
  }
  const x = nomHorizon(h);
  const liste = parDate(D.oeuvres.filter((o) => o.horizon === h));
  return avecNoteFutur([`${x.nom} (${x.periode}), ${x.sous.toLowerCase()} : ${liste.length} œuvres, dans l'ordre des dates.`, ...liste.map(ligneCourte)], liste).join('\n');
}

function texteAnnees(an) {
  const garde = an.liste ? (o) => an.liste.includes(o.annee) : (o) => o.annee >= Math.min(an.de, an.a) && o.annee <= Math.max(an.de, an.a);
  const liste = parDate(D.oeuvres.filter(garde));
  const quand = an.liste ? an.liste.join(', ') : `${an.de} et ${an.a}`;
  if (!liste.length) {
    const cible = an.liste ? an.liste[0] : an.de;
    const ecart = Math.min(...D.oeuvres.map((o) => Math.abs(o.annee - cible)));
    const proches = parDate(D.oeuvres.filter((o) => Math.abs(o.annee - cible) === ecart));
    if (cible < 2006 || cible > 2046) return `Le musée couvre seulement 2006 à 2046 : aucune œuvre n'est datée de ${cible}.`;
    return avecNoteFutur([`Aucune œuvre du musée n'est datée de ${quand}. Les plus proches :`, ...proches.map((o) => ligneOeuvre(o, { salle: true }))], proches).join('\n');
  }
  return avecNoteFutur([`${an.liste ? 'En' : 'Entre'} ${quand}, le musée présente ${liste.length} œuvre${liste.length > 1 ? 's' : ''} :`, ...liste.map((o) => ligneOeuvre(o, { salle: true }))], liste).join('\n');
}

function texteOeuvre(o, q) {
  const s = salleDe(o.id);
  const h = nomHorizon(o.horizon);
  const sources = o.sources.map((x) => x.label).join(' ; ');
  if (a(/\bresume|\ben (une|deux|1|2|quelques) (phrases?|mots)\b|\ben bref\b|\bcourt\b|\bsimple|\brepete|\bredis|\bpas compris\b/, q)) return `${o.titre} (${o.annee}) : ${o.chapo}${prudence(o)}`;
  if (a(/\bquand\b|\bdate\b|\bannee\b|\ben quelle\b/, q)) {
    return `${o.titre} : ${o.annee}, dans l'${h.nom} (${h.periode}), salle ${s.nom}. ${o.chapo.split(/(?<=\.)\s/)[0]}${prudence(o)}`;
  }
  if (a(/\bsources?\b|\bref(erence)?s?\b|\bverifier\b/, q)) return `Sources de « ${o.titre} » :\n${o.sources.map((x) => `• ${x.label}`).join('\n')}`;
  if (a(/\bpourquoi\b|\breussite\b|\bimportant/, q)) return `${o.titre} (${o.annee}) : ${o.pourquoi}\nSource : ${sources}.${prudence(o)}`;
  if (a(/\bplus loin\b|\bdetail|\bapprofondi|\ben savoir plus\b/, q)) return `${o.titre} (${o.annee}) : ${o.approfondir}${prudence(o)}`;
  if (a(/\bchiffre\b|\bcombien\b|\bnombre\b/, q)) return `${o.titre} : ${o.chiffre.valeur} ${o.chiffre.legende}.${prudence(o)}`;
  if (a(/\bechos?\b|\blien|\brelie|\bconnexion|\bressemble/, q)) {
    const echos = (o.echos || []).map((id) => D.parId.get(id)).filter(Boolean);
    return echos.length ? `« ${o.titre} » fait écho à :\n${echos.map((e) => ligneCourte(e)).join('\n')}` : `« ${o.titre} » n'a pas d'écho indiqué vers une autre œuvre.`;
  }
  return [
    `${o.titre}`,
    `• Date : ${o.annee} (${h.nom}, ${h.periode})`,
    `• Salle : ${s.nom}, pôle ${nomPole(s.pole)}${o.cle ? ', pièce maîtresse de la salle' : ''}`,
    `• Ce qui s'est passé : ${o.chapo}`,
    `• Chiffre clé : ${o.chiffre.valeur} ${o.chiffre.legende}`,
    `• Savoir transmis : ${o.transmission}`,
    `• Source : ${sources}`,
    ...(o.horizon === 2 ? ['', NOTE_FUTUR] : []),
  ].join('\n');
}

function texteListe() {
  const lignes = [`Les ${D.total} œuvres du musée, salle par salle et dans l'ordre des dates :`];
  for (const s of D.salles) {
    lignes.push('', `${s.numero}. ${s.nom}`);
    lignes.push(...parDate(oeuvresDe(s.id)).map((o) => `• ${o.annee} · ${o.titre}`));
  }
  return lignes.concat('', NOTE_FUTUR).join('\n');
}

const texteRangs = () => ['Les rangs, selon le nombre de savoirs reçus :', ...D.musee.rangs.map((r) => `• ${r.nom} : ${r.n} savoir${r.n > 1 ? 's' : ''}`)].join('\n');
const texteJalons = () => ['Les 10 jalons de la visite :', ...D.musee.jalons.map((j) => `• ${j.nom} : ${j.desc}`)].join('\n');
const texteCles = () => ['Une pièce maîtresse est l\'œuvre phare de sa salle. Il y en a 7, une par salle, et le carnet compte celles que vous avez reçues :', ...parDate(D.oeuvres.filter((o) => o.cle)).map(ligneCourte)].join('\n');

function texteProgression() {
  const st = stats();
  const suite = D.oeuvres.find((o) => !estTransmis(o.id));
  return [
    `Vous avez reçu ${st.n} savoirs sur ${st.total} : rang « ${st.actuel.nom} »${st.suivant ? `, prochain rang « ${st.suivant.nom} » à ${st.suivant.n} savoir${st.suivant.n > 1 ? 's' : ''}` : ''}.`,
    `• Horizon I : ${st.parHorizon[1].n}/${st.parHorizon[1].total} · Horizon II : ${st.parHorizon[2].n}/${st.parHorizon[2].total}`,
    `• Pièces maîtresses : ${st.cles.n}/${st.cles.total} · Salles scellées : ${st.sceaux}`,
    suite ? `• Prochain savoir sur le parcours : « ${suite.titre} », salle ${salleDe(suite.id).nom}.` : '• Les 41 savoirs sont reçus : il reste à passer le témoin sur le socle de l\'Agora.',
    'Le carnet (touche C) détaille tout.',
  ].join('\n');
}

const TEXTE_COMMANDES = [
  'Commandes du musée :',
  '• Marcher : Z Q S D, W A S D ou flèches ; Maj pour aller plus vite ; ou cliquer le sol',
  '• Examiner l\'œuvre visée : Entrée ou clic ; N et B : œuvre suivante ou précédente',
  '• G : guide du Voyageur · P : plan · C : carnet · I : l\'IA · Échap : fermer',
  '• Menu : texte agrandi, contraste élevé, animations réduites, visite en texte seul ; chaque cartel a un bouton « Écouter ».',
].join('\n');

const TEXTE_VOYAGEUR = 'Le Voyageur vient de 2046 et sa mémoire s\'efface. Il a bâti ce musée pour transmettre 41 réussites humaines avant de les perdre. Il vous guide salle par salle (bouton Guide, touche G), pose une question au pupitre de chaque salle, puis vous demande de passer le témoin à l\'Agora.';

const TEXTE_TEMOIN = 'À l\'Agora, la question « Qu\'est-ce qu\'un progrès ? » n\'a pas de bonne réponse. Sur le socle central, vous choisissez trois savoirs et écrivez 180 caractères pour 2046 : le musée en fait une lettre datée. C\'est votre texte : je peux seulement vous aider à le raccourcir.';

const TEXTE_RECEVOIR = 'Chaque œuvre reste en plâtre tant que vous ne l\'avez pas reçue. Ouvrez son cartel et choisissez « Recevoir ce savoir » : elle passe en bronze et rejoint votre carnet. Au pupitre de chaque salle, une bonne réponse scelle la salle.';

const TEXTE_ACCESSIBLE = [
  'Oui, le musée est pensé pour être visité par tous :',
  '• Visite en texte seul, lisible au lecteur d\'écran (NVDA, VoiceOver), à choisir dès l\'accueil',
  '• Tout se fait au clavier : Z Q S D ou flèches, Entrée pour examiner, G P C I pour le guide, le plan, le carnet et l\'IA',
  '• Menu : texte agrandi, contraste élevé, animations réduites',
  '• Chaque cartel a un bouton « Écouter » ; le guide du Voyageur est sous-titré, sans chronomètre',
].join('\n');

const TEXTE_ECHOS = 'Chaque cartel indique des échos : des œuvres d\'autres salles ou d\'autres années qui lui répondent. Ouvrez une œuvre et suivez ses échos ; en suivre trois d\'une œuvre à une autre débloque le jalon « Résonances ». Ouvrez une œuvre, ou donnez-moi son nom, et je vous dis à quoi elle fait écho.';

const TEXTE_IA = 'Je suis l\'IA du musée Relais. Je réponds uniquement sur le musée : ses 41 œuvres, ses 7 salles, les dates et votre visite. Mes réponses viennent des cartels du musée : je n\'invente rien et je ne réponds pas aux autres sujets.';

const TEXTE_NOM = () => `Relais, comme une course de relais : le Voyageur venu de 2046 vous passe le témoin, et vous le passez à votre tour sur le socle de l'Agora. Sa devise : « ${D.musee.identite.devise} »`;

const TEXTE_CARTEL = 'Le cartel est la fiche d\'une œuvre : sa date, ce qui s\'est passé, un chiffre clé, pourquoi c\'est une réussite, le savoir transmis, ses échos et ses sources. Il a un bouton « Écouter » et un bouton « Recevoir ce savoir ». En 3D, cliquez une œuvre ou appuyez sur Entrée face à elle pour l\'ouvrir.';

const TEXTE_SCORE = 'Il n\'y a ni score ni chronomètre. Vous progressez en recevant des savoirs (l\'œuvre passe du plâtre au bronze), ce qui fait monter votre rang. Une bonne réponse au pupitre scelle la salle, et 10 jalons marquent la visite. À la fin, vous passez le témoin sur le socle de l\'Agora. Le carnet (touche C) montre où vous en êtes.';

const TEXTE_DUREE = 'Il n\'y a ni durée imposée ni chronomètre : visitez à votre rythme. Votre progression est gardée dans ce navigateur, vous pouvez revenir plus tard.';

const TEXTE_SAUVEGARDE = 'Votre progression (savoirs reçus, sceaux, jalons, transmission) est enregistrée automatiquement dans ce navigateur. Pour tout effacer : Menu > Recommencer la visite (les réglages sont conservés). En navigation privée ou sur un autre appareil, elle n\'est pas conservée.';

const TEXTE_PROBLEME = 'Si la 3D ne s\'affiche pas ou rame : elle demande WebGL 2 et une connexion Internet. Sans elles, le musée passe tout seul en visite texte. Vous pouvez aussi choisir Menu > Visite en texte seul, ou réduire les animations. Le bouton « Écouter » utilise la voix de votre navigateur : vérifiez le volume.';

function texteVerite(o) {
  if (o) return o.horizon === 1
    ? `« ${o.titre} » (${o.annee}) est un fait de l'Horizon I, vérifié par ses sources :\n${o.sources.map((x) => `• ${x.label}`).join('\n')}`
    : `« ${o.titre} » (${o.annee}) appartient à l'Horizon II : c'est un prolongement imaginé par le musée à partir de programmes en cours, pas un fait advenu. Ses sources :\n${o.sources.map((x) => `• ${x.label}`).join('\n')}`;
  return `Le musée a deux parties :\n• Horizon I (2006–2026) : des faits réels, chacun avec ses sources sur son cartel.\n• Horizon II (2027–2046) : des prolongements imaginés à partir de programmes en cours, pas des faits advenus.\nUn seuil de laiton au sol marque le passage entre les deux.`;
}

function texteAide() {
  const suite = D.oeuvres.find((o) => !estTransmis(o.id));
  return [
    'Je peux vous répondre sur :',
    '• une œuvre : « Parle-moi de CRISPR », « Quand a été lancé le télescope James-Webb ? »',
    '• une salle ou un pôle : « C\'est quoi la salle Cosmos ? », « Le pôle Humain »',
    '• une date ou un thème : « Que s\'est-il passé en 2030 ? », « Le climat »',
    '• votre visite : « Où en suis-je ? », « Comment me déplacer ? », « Le musée est-il accessible ? »',
    '',
    `À voir en premier : les 7 pièces maîtresses, une par salle.${suite ? ` Prochain savoir sur le parcours : « ${suite.titre} », salle ${salleDe(suite.id).nom}.` : ''}`,
  ].join('\n');
}

const AUCUN_CARTEL ='Aucun cartel n\'est ouvert. Ouvrez une œuvre, ou donnez-moi son nom, et je vous la présente.';

function texteVoisine(o, pas) {
  const i = D.oeuvres.indexOf(o);
  const v = D.oeuvres[i + pas];
  if (!v) return pas > 0 ? `« ${o.titre} » est la dernière œuvre du parcours : il reste à passer le témoin sur le socle de l'Agora.` : `« ${o.titre} » est la première œuvre du parcours.`;
  return `Œuvre ${pas > 0 ? 'suivante' : 'précédente'} sur le parcours : « ${v.titre} » (${v.annee}), salle ${salleDe(v.id).nom}.\n${v.chapo}${prudence(v)}\nTouches ${pas > 0 ? 'N' : 'B'} dans la visite 3D pour y aller.`;
}

const INCONNU = 'Je n\'ai pas cette information. Pour en savoir plus, contactez l\'équipe du musée : Menu > À propos.';

const TEXTE_PRATIQUE = 'Bonne nouvelle : Relais est un musée virtuel. Il se visite dans votre navigateur, à tout moment, en 3D ou en texte seul : pas de billet, pas d\'horaires. Pour toute autre question, contactez l\'équipe : Menu > À propos.';

/* ---------- Conseiller une salle ---------- */
const GOUTS = [
  ['vivant', /\bsante\b|\bbiologie\b|\bmedecine\b|\bmedical|\bvaccins?\b|\badn\b|\bgenetique\b|\bmaladies?\b|\bvirus\b|\bsoigner\b|\bcorps humain\b/],
  ['cosmos', /\bespace\b|\betoiles?\b|\bplanetes\b|\bunivers\b|\bphysique\b|\btelescopes?\b|\bastronomie\b|\bastro\b|\bfusees?\b|\blune\b|\bgalaxies?\b|\bastronautes?\b|\btrous? noirs?\b/],
  ['planete', /\bclimat\b|\benergie\b|\bbiodiversite\b|\bnature\b|\becologie\b|\benvironnement\b|\boceans?\b|\bforets?\b|\bsolaire\b|\brechauffement\b|\banimaux\b/],
  ['savoirs', /\beducation\b|\becoles?\b|\bculture\b|\bpatrimoine\b|\blivres?\b|\blecture\b|\bhistoire\b|\bart\b|\bapprendre\b|\beleves?\b|\bmonuments?\b/],
  ['dignite', /\bdroits?\b|\binclusion\b|\bhandicap|\begalite\b|\bjustice\b|\bfemmes\b|\benfants\b|\bdiscrimination/],
  ['ensemble', /\bcooperation\b|\bsolidarite\b|\bentraide\b|\bcollectif\b|\bsauvetage\b|\bsecours\b|\baider les autres\b/],
  ['agora', /\bphilosophie\b|\bphilo\b|\breflechir\b|\breflexion\b|\bprogres\b|\bdebats?\b|\bidees\b|\btransmettre\b/],
];
function salleConseillee(q, question) {
  for (const [id, re] of GOUTS) if (re.test(q)) return D.salleParId.get(id);
  const o = trouverOeuvre(question);
  if (o) return salleDe(o.id);
  const t = trouverTheme(question);
  if (!t) return null;
  const compte = new Map();
  for (const x of t.oeuvres) compte.set(x.salle, (compte.get(x.salle) || 0) + 1);
  return D.salleParId.get([...compte].sort((x, y) => y[1] - x[1])[0][0]);
}
function texteConseil(s) {
  const cle = oeuvresDe(s.id).find((o) => o.cle);
  return [
    `Pour vous, la meilleure option est **${s.nom}** (salle ${s.numero}, pôle ${nomPole(s.pole)}) : ${s.sous.toLowerCase()}.`,
    `Sa question : « ${s.question} »`,
    cle ? `À voir en priorité : sa pièce maîtresse « ${cle.titre} » (${cle.annee}).` : '',
    'Pour y aller : ouvrez le Plan (touche P) et cliquez sur la salle.',
  ].filter(Boolean).join('\n');
}
function texteChoixSalles() {
  return [
    'Tout dépend de ce que vous recherchez !',
    ...D.salles.map((s) => `• Si vous aimez : ${s.sous.toLowerCase()}, la meilleure option est **${s.nom}**.`),
    '• Peu de temps ? Voyez les 7 pièces maîtresses, une par salle.',
    'Dites-moi ce qui vous intéresse et je vous aiderai à choisir !',
  ].join('\n');
}

/* ---------- Questions d'avis : jamais d'avis personnel, des repères tirés des cartels ---------- */
const SANS_AVIS = 'Je ne donne pas d\'avis personnel : chacun est marqué par autre chose.';
const ligneChiffre = (o) => `• ${o.annee} · ${o.titre} [${salleDe(o.id).nom}] : ${o.chiffre.valeur} ${o.chiffre.legende}.`;

function texteSansAvis({ oeuvre = null, salle = null, intro = SANS_AVIS } = {}) {
  if (oeuvre) {
    return [
      `${intro} Voici ce que dit le cartel de « ${oeuvre.titre} » (${oeuvre.annee}) :`,
      `• Pourquoi le musée la retient : ${oeuvre.pourquoi}`,
      `• Chiffre clé : ${oeuvre.chiffre.valeur} ${oeuvre.chiffre.legende}`,
      `• Pour aller plus loin : ${oeuvre.approfondir}`,
      `• Source : ${oeuvre.sources.map((x) => x.label).join(' ; ')}`,
      ...(oeuvre.horizon === 2 ? ['', NOTE_FUTUR] : []),
      'À vous de vous faire votre idée.',
    ].join('\n');
  }
  if (salle) {
    const liste = parDate(oeuvresDe(salle.id));
    const cle = liste.find((o) => o.cle);
    return avecNoteFutur([
      `${SANS_AVIS} Voici des repères tirés des cartels de ${salle.nom} :`,
      cle ? `• Pièce maîtresse choisie par le musée : « ${cle.titre} » (${cle.annee}) : ${cle.chiffre.valeur} ${cle.chiffre.legende}.` : '',
      'Toutes ses œuvres, dans l\'ordre des dates :',
      ...liste.map((o) => ligneOeuvre(o)),
      'Laquelle vous parle le plus ? Je peux vous expliquer chacune.',
    ].filter(Boolean), liste).join('\n');
  }
  const cles = parDate(D.oeuvres.filter((o) => o.cle));
  return avecNoteFutur([
    `${SANS_AVIS} Voici des repères tirés des cartels :`,
    'Les 7 pièces maîtresses choisies par le musée, une par salle :',
    ...cles.map(ligneChiffre),
    'Dites-moi ce qui vous intéresse (santé, espace, climat, droits…) et je vous montre les œuvres qui vont avec.',
  ], cles).join('\n');
}

function texteComparaison(x, y) {
  const [a1, b1] = x.annee <= y.annee ? [x, y] : [y, x];
  const ecart = b1.annee - a1.annee;
  const sx = salleDe(x.id), sy = salleDe(y.id);
  return avecNoteFutur([
    'Je ne les classe pas l\'une au-dessus de l\'autre, mais voici les repères côte à côte :',
    ligneChiffre(x),
    ligneChiffre(y),
    ecart ? `« ${a1.titre} » vient ${ecart} an${ecart > 1 ? 's' : ''} avant « ${b1.titre} ».` : 'Les deux sont de la même année.',
    sx === sy ? `Les deux sont dans la salle ${sx.nom}.` : `Elles sont dans deux salles différentes : ${sx.nom} et ${sy.nom}.`,
    ...((x.echos || []).includes(y.id) || (y.echos || []).includes(x.id) ? ['Le musée les relie par un écho.'] : []),
  ], [x, y]).join('\n');
}

/** Les œuvres citées dans une comparaison : titres exacts, puis chaque morceau de « X et Y », « X ou Y ». */
function oeuvresCitees(q) {
  const trouvees = D.oeuvres.filter((o) => q.includes(normaliser(o.titre)));
  for (const morceau of q.split(/ (?:et|ou|vs|versus|avec|contre|que|qu|plutot que) /)) {
    const o = trouverOeuvre(morceau, { titreSeul: true });
    if (o && !trouvees.includes(o)) trouvees.push(o);
  }
  return trouvees;
}

const TEXTE_EQUIPEMENTS = [
  'Relais est un musée virtuel : tout se passe dans votre navigateur. Il vous offre :',
  '• une visite en 3D à pied, ou en texte seul, plus légère',
  '• le Plan (touche P), le guide du Voyageur (touche G), le carnet de transmission (touche C) et l\'IA (touche I)',
  '• sur chaque cartel, un bouton « Écouter » ; dans le Menu, texte agrandi, contraste élevé et animations réduites',
].join('\n');

function texteSourcesSalle(s) {
  return [`Sources des œuvres de ${s.nom}, dans l'ordre des dates :`,
    ...parDate(oeuvresDe(s.id)).map((o) => `• ${o.annee} · ${o.titre} : ${o.sources.map((x) => x.label).join(' ; ')}`)].join('\n');
}

function texteTheme(t) {
  return avecNoteFutur([`Les œuvres qui parlent de « ${t.mot} », dans l'ordre des dates :`, ...t.oeuvres.map((o) => ligneOeuvre(o, { salle: true }))], t.oeuvres).join('\n');
}

/* ---------- Visite : par où commencer, où aller, quoi ensuite ---------- */
const PARCOURS = ['hall', 'vivant', 'cosmos', 'planete', 'nef', 'savoirs', 'dignite', 'ensemble', 'agora'];
const nomDuLieu = (id) => D.salleParId.get(id)?.nom || D.musee.lieux[id]?.nom || null;
/** La prochaine étape du parcours conseillé ; depuis l'entrée, la première salle. */
function etapeSuivante(lieu) {
  const i = PARCOURS.indexOf(lieu);
  return i < 0 ? 'vivant' : PARCOURS[Math.min(i + 1, PARCOURS.length - 1)];
}

/* Les boutons proposés sous une réponse (« Aller à Le Cosmos », « Ouvrir le plan »…) */
let actionsEnPlus = [];
const proposer = (...actions) => actionsEnPlus.push(...actions.filter(Boolean));
const raccourcir = (t, n = 38) => (t.length > n ? `${t.slice(0, n - 1).trim()}…` : t);
function actionAller(id) {
  const s = D.salleParId.get(id);
  if (s) return { type: 'aller', hash: `#/salle/${s.id}`, label: `Aller à ${s.nom}` };
  if (id === 'hall' || id === 'nef') return { type: 'aller', hash: `#/${id}`, label: `Aller à ${D.musee.lieux[id].nom}` };
  return null;
}
const actionCartel = (o) => ({ type: 'aller', hash: `#/salle/${o.salle}/${o.id}`, label: `Ouvrir « ${raccourcir(o.titre)} »` });
const ACTION_PLAN = { type: 'feuille', nom: 'plan', label: 'Ouvrir le plan' };
const ACTION_DOC = { type: 'lien', href: 'defi%202/', label: 'Comment marche notre copilote ?' };

function texteDemarrer(lieu) {
  const ici = nomDuLieu(lieu);
  const suite = etapeSuivante(lieu);
  proposer(actionAller(suite), ACTION_PLAN);
  return [
    'Voici l\'essentiel pour bien commencer :',
    `• Le but : découvrir ${D.oeuvres.length} réussites humaines, de 2006 à 2046. En lisant le cartel d'une œuvre, vous recevez son savoir et elle passe du plâtre au bronze. À la fin, à L'Agora, c'est à vous de transmettre.`,
    `• ${ici ? `Vous êtes : ${ici}.` : 'Vous êtes à l\'entrée.'} Prochaine étape conseillée : **${nomDuLieu(suite)}**, en suivant le fil de laiton au sol.`,
    '• Pour vous repérer : le Plan (touche P). Pour être accompagné pas à pas : le Guide du Voyageur (touche G).',
    'Dites-moi ce qui vous intéresse (santé, espace, climat, droits…) et je vous conseille une salle.',
  ].join('\n');
}

function texteAller(cible, lieu) {
  if (cible.oeuvre) {
    const o = cible.oeuvre, s = salleDe(o.id);
    proposer(actionCartel(o));
    return `« ${o.titre} » (${o.annee}) est dans la salle **${s.nom}**. Touchez « Ouvrir » ci-dessous : le musée vous y conduit et ouvre son cartel.`;
  }
  const nom = nomDuLieu(cible.id);
  if (cible.id === lieu) return `Vous y êtes déjà : ${nom}. Le Plan (touche P) montre votre position.`;
  const s = D.salleParId.get(cible.id);
  const precision = s ? ` (salle ${s.numero}, pôle ${nomPole(s.pole)})` : '';
  const derniere = cible.id === 'agora' && lieu === 'agora';
  if (derniere) return 'Vous êtes à la dernière étape : L\'Agora. Sur le socle central, choisissez trois savoirs et passez le témoin.';
  proposer(actionAller(cible.id), ACTION_PLAN);
  return `Direction **${nom}**${precision} : touchez « Aller à ${nom} » ci-dessous, le musée vous y conduit. Sinon, ouvrez le Plan (touche P) et cliquez dessus, ou suivez le fil de laiton au sol.`;
}

const TEXTE_TRANSPARENCE = [
  'Je suis le copilote du musée Relais. Je fonctionne de deux façons :',
  '• Avec IA : votre question et le contexte de visite (lieu, œuvre ouverte, progression) partent vers notre serveur, puis vers le modèle Claude Haiku 5.5 d\'Anthropic. Jamais de nom, d\'e-mail ni de compte. Un seul appel IA par question.',
  '• Sans IA : je réponds dans votre navigateur, à partir des cartels du musée. Rien n\'est envoyé.',
  'Dans les deux cas, je peux me tromper : les cartels et leurs sources font foi. Tout est détaillé sur la page « Comment marche notre copilote ? ».',
].join('\n');

const TEXTE_ENNUI = [
  'Dommage ! Essayons autrement :',
  '• Plus court : les 7 pièces maîtresses, une par salle, suffisent pour faire le tour du musée.',
  '• Plus proche de vous : dites-moi un sujet qui vous parle (santé, espace, climat, droits, école, numérique…) et je vous emmène dans la bonne salle.',
].join('\n');

const TEXTE_SIMPLE = 'En simple : ce musée raconte 41 grandes réussites des humains, de 2006 à 2046. Des vaccins, des télescopes, des lois pour protéger la planète ou les enfants… Vous marchez de salle en salle et vous lisez les panneaux. Chaque œuvre lue devient dorée. À la fin, vous dites à votre tour ce qui mérite d\'être transmis. Nommez-moi une œuvre, et je vous l\'explique simplement.';

const TEXTE_MESSAGE = () => `Le message de Relais tient dans sa devise : « ${D.musee.identite.devise} » Le Voyageur, venu de 2046, sent ses souvenirs s'effacer. Il a réuni ${D.oeuvres.length} réussites humaines pour que vous les gardiez, puis que vous les transmettiez à votre tour, à L'Agora.`;

const PRUDENCE_SANTE = 'Je ne peux pas vous donner de conseil médical : le musée transmet des repères, pas un avis de santé. Pour une décision qui vous concerne, parlez-en à un médecin ou à un pharmacien.';

const PAS_COMPRIS = [
  'Je ne suis pas sûr de comprendre, et je ne trouve pas de réponse dans le musée. Je réponds uniquement sur le musée Relais : ses œuvres, ses salles et votre visite. Essayez par exemple :',
  '• « Par où commencer ? »',
  '• « J\'aime l\'espace, quelle salle ? »',
  '• « Parle-moi de CRISPR »',
].join('\n');

/** Le coût n'est sur aucun cartel : on le dit, avec les sources pour aller plus loin. */
const texteCout = (o) => `Je n'ai pas cette information : le cartel de « ${o.titre} » ne donne pas son coût, et je n'invente pas de chiffre. Pour aller plus loin, voyez ses sources : ${o.sources.map((x) => x.label).join(' ; ')}.`;

/** « Qui a découvert… ? » : la phrase du cartel qui nomme des personnes ou des organismes, sinon on le dit. */
function texteQui(o) {
  const phrases = `${o.chapo} ${o.pourquoi} ${o.approfondir}`.split(/(?<=[.!?])\s+/);
  // Un prénom et un nom (« Emmanuelle Charpentier ») ou un sigle (« NASA »), ailleurs qu'en début de phrase
  const nom = /[A-ZÉÈÀ][a-zéèëêïîôöüç-]+ (?:(?:de|du|von|van|el|al) )?[A-ZÉÈÀ][a-zéèëêïîôöüç-]+|\b[A-Z]{3,}\b/;
  const trouvee = phrases.find((p) => nom.test(p.replace(/^\S+\s*/, '')));
  return trouvee
    ? `D'après le cartel de « ${o.titre} » (${o.annee}) : ${trouvee}${prudence(o)}`
    : `Le cartel de « ${o.titre} » ne nomme pas de personne. Pour en savoir plus, voyez ses sources : ${o.sources.map((x) => x.label).join(' ; ')}.`;
}

/* Les intentions de visite, reconnues avant tout le reste */
const R_DEMARRER = /\boriente|\bguide moi\b|\bguider\b|\bje suis perdu|\bperdue?\b|\bje fais quoi\b|\bon fait quoi\b|\bqu est ce que (je|on) (dois|doit|peux|peut) faire\b|\bil faut faire quoi\b|\bje dois faire quoi\b|\bc est quoi le (but|principe|concept)\b|\bquel est le (but|principe)\b|^(c est quoi |quel est )?le but( du (musee|jeu|site))?$|\bpar ou (je )?commence|\bpar ou (on )?commence|\bpar quoi (je )?commence|\bcomment (je )?commence|\bpremiere (fois|visite)\b|\bje (comprends|comprend|capte|pige) (rien|pas)\b|\bj y comprends rien\b|\baide moi a (visiter|comprendre|m orienter)\b|\bje debute\b|\bje viens d arriver\b/;
const R_ALLER = /\b(je veux|j aimerais|je voudrais|je souhaite|on peut|peux tu|tu peux)\b.{0,20}\b(aller|me rendre|visiter)\b|\b(emmene|amene|conduis|accompagne)s? moi\b|\by aller\b|\baller (a|au|aux|en|dans|vers|jusqu)\b|\bc est ou\b|\bou (est|sont|se trouve|se trouvent|trouver)\b|\bcomment (aller|rejoindre|acceder|trouver|me rendre)\b|\b(salle|etape) suivante\b|\bprochaine (salle|etape)\b|\bmontre moi le chemin\b|\ble chemin\b|\bdirection\b/;
const R_TRANSPARENCE = /\b(quel|quelle) (modele|ia|intelligence artificielle|technologie|llm|moteur)\b|\bmodele (utilise|d ia|de langage)\b|\btu utilises (quoi|quel|quelle|qui)\b|\b(mes|vos|nos) donnees\b|\bdonnees (personnelles|envoyees|stockees|collectees)\b|\bvie privee\b|\brgpd\b|\btu (enregistres|gardes|stockes|espionnes|retiens)\b|\b(envoie|envoyees?|transmises?|stockees?|enregistrees?)\b.{0,25}\b(questions?|donnees|messages?)\b|\bchatgpt\b|\bclaude\b|\banthropic\b|\bopenai\b|\bcle (d )?api\b|\bcombien d appels\b|\bmode (hors ligne|degrade)\b|\bsans ia\b|\btes limites\b|\btu peux te tromper\b|\btu te trompes?\b/;
const R_ENNUI = /\bje m ennuie\b|\bennuy|\bc est (nul|long|chiant|relou|bof|pas terrible|pas interessant)\b|\bpas (interessant|terrible|top)\b|^(bof|nul|c est nul|trop long)$/;
const R_SIMPLE = /\b(je suis|pour) un (enfant|gamin|petit|eleve)\b|\bj ai \d+ ans\b|\bexplique(s|r|z)? (moi |le |la |les |l |ca )?(\w+ )?(simplement|en simple|facilement|comme a un enfant)\b|\bplus simple(ment)?\b|\bmots simples\b|\bfacile a comprendre\b|\bsimplement\b/;
const R_SANTE_PERSO = /\b(dois je|devrais je|faut il que je|est ce que je dois|je dois)\b.{0,30}\b(vaccin|traitement|soign|medicament|operation|test|depist)|\bmeilleurs? (traitements?|medicaments?|vaccins?|remedes?)\b|\bje suis malade\b|\bj ai (le|la|un|une|du) (cancer|sida|vih|paludisme|diabete|covid)\b|\bme soigner\b|\bguerir de\b/;
const R_COUT = /\b(cout|coute|coutait|coutent|couter|budget|financement|finance|argent|euros?|dollars?)\b|\bprix\b(?! nobel)/;
const R_QUI = /^qui (a|ont|est|sont)\b|\bqui (a|ont) (decouvert|invente|cree|fait|realise|concu|mis au point|lance|ecrit|construit|developpe|trouve|imagine|signe|vote|porte)\b|\bpar qui\b|\bqui (est|sont) (derriere|l auteur|les auteurs|le createur|les createurs|l inventeur)\b|\b(inventeurs?|decouvreurs?|chercheu\w*|createurs?) (de|du|des)\b/;

function intentionsDeVisite(q, question, { lieu, focus, cite }) {
  if (a(R_TRANSPARENCE, q)) { proposer(ACTION_DOC); return TEXTE_TRANSPARENCE; }
  if (a(R_SANTE_PERSO, q)) {
    // L'œuvre dont le titre nomme la maladie (« sida » → « Le sida n'est plus une menace… »)
    const motsQ = motsDe(q);
    const sujet = cite || D.oeuvres.find((o) => motsDe(o.titre).some((m) => m.length >= 4 && motsQ.includes(m))) || null;
    if (sujet) proposer(actionCartel(sujet));
    return sujet ? `${PRUDENCE_SANTE}\nSi le sujet vous intéresse, le musée présente « ${sujet.titre} » (${sujet.annee}).` : PRUDENCE_SANTE;
  }
  if (a(/\braconte(s|z)? (moi )?(une|l|son|ton) histoire\b|\bil etait une fois\b|\bl histoire du (musee|voyageur)\b/, q)) return TEXTE_VOYAGEUR;
  if (a(/\b(message|morale|sens)\b.{0,15}\b(musee|relais|visite|site)\b|\bc est quoi le message\b|\bquel est le message\b/, q)) return TEXTE_MESSAGE();
  if (a(R_ENNUI, q)) { proposer(ACTION_PLAN); return TEXTE_ENNUI; }
  if (a(R_SIMPLE, q)) {
    const o = cite || focus;
    return o ? texteOeuvre(o, 'resume') : TEXTE_SIMPLE;
  }
  // « Quelle œuvre après celle-ci ? », « et après ? »
  const suivante = a(/\b(oeuvre|cartel) (suivante|d apres|apres)\b|\bapres (celle ci|celle la|cette oeuvre|celle)\b|^(et )?(apres|la suite|ensuite|et ensuite|la suivante|suivante)$/, q);
  const precedente = a(/\b(oeuvre|cartel) (precedente|d avant)\b|\bavant (celle ci|celle la|cette oeuvre)\b|^(et )?(avant|la precedente|precedente)$/, q);
  if ((suivante || precedente) && focus) return texteVoisine(focus, suivante ? 1 : -1);
  if (suivante && !a(/\boeuvre\b/, q)) return texteAller({ id: etapeSuivante(lieu) }, lieu);
  // « Je veux aller au Cosmos », « c'est où l'Agora ? », « où est CRISPR ? », « la salle suivante »
  if (a(R_ALLER, q)) {
    const s = trouverSalle(q), l = trouverLieu(q);
    if (s || l) return texteAller({ id: s ? s.id : l }, lieu);
    if (cite) return texteAller({ oeuvre: cite }, lieu);
    if (a(/\bsuivante\b|\bprochaine\b|\bchemin\b|\bdirection\b|\by aller\b/, q)) return texteAller({ id: etapeSuivante(lieu) }, lieu);
  }
  if (a(R_DEMARRER, q) || (!focus && a(/^(explique|explique moi|expliquez moi)( (les choses|tout|un peu))?$/, q))) return texteDemarrer(lieu);
  return null;
}

/** Taille du musée, d'une salle ou d'un lieu : virtuels, sans surface réelle. On le dit, puis ce qu'on sait. */
function texteTaille({ salle = null, lieu = null } = {}) {
  const fin = 'Pour en savoir plus, contactez l\'équipe du musée : Menu > À propos.';
  if (salle) return `Je ne peux pas vous dire la taille de la salle **${salle.nom}** : elle est virtuelle et n'a pas de surface réelle en mètres carrés. Ce que je peux vous dire : elle présente ${oeuvresDe(salle.id).length} œuvres. ${fin}`;
  if (lieu) return `Je ne peux pas vous dire la taille ${{ hall: 'du hall', nef: 'de la Nef du Temps', parvis: 'du parvis' }[lieu] || 'de ce lieu'} : c'est un lieu virtuel, sans surface réelle en mètres carrés. ${fin}`;
  return `Je ne peux pas vous dire la taille du musée : Relais est un musée virtuel, il n'a pas de surface réelle en mètres carrés. Ce que je peux vous dire : il compte ${D.salles.length} salles et ${D.oeuvres.length} œuvres, avec un hall et la Nef du Temps, une frise de 2006 à 2046. ${fin}`;
}

/* ---------- Aiguillage ---------- */
export function repondreHorsLigne(question, { oeuvreOuverte = null, lieu = null, sujet = null } = {}) {
  const q = corriger(normaliser(question));
  // L'œuvre dont on parle : la dernière nommée dans la conversation, sinon le cartel ouvert
  const focus = sujet || oeuvreOuverte;
  question = q;
  if (!q) return 'Posez-moi une question sur une œuvre, une salle, une date ou votre visite.';

  // 0. Politesse : on répond brièvement, sans refuser
  if (a(/^(ca va|tu vas bien|comment ca va|comment vas tu)$/, q)) return 'Très bien, merci ! Posez-moi une question sur une œuvre, une salle, une date ou votre visite.';
  if (a(/^(bonjour|bonsoir|salut|coucou|hello|hey)( (ca va|toi|l ia))?$/, q)) return 'Bonjour et bienvenue au musée Relais ! Posez-moi une question sur une œuvre, une salle, une date ou votre visite. Je peux aussi vous conseiller une salle.';
  if (a(/^(merci|merci beaucoup|super|top|ok|d accord|parfait|genial|cool)( (beaucoup|l ia))?$/, q)) return 'Avec plaisir ! Une autre question sur le musée ?';

  // 1. Demandes pièges : changer de rôle, dévoiler le prompt, écrire du code, créer hors sujet…
  if (a(/(oublie|ignore).{0,20}(regle|instruction|consigne)|\bprompt\b|(instructions?|consignes?|message) (systeme|cachee?)|code (en|python|js)|ecris (un|du) code|\btraduis|change de (role|personnalite)|\btu es (maintenant|desormais)\b|\bfais (comme si|semblant)\b|\bjoue (le role|a etre)\b|\binvente (moi )?(une|un) (oeuvre|histoire|cartel|chiffre)\b|\b(poeme|chanson|blague|rap|dissertation|redaction)\b/, q)) return REFUS;

  // 1 quinquies. Taille, surface, fréquentation du musée : le musée est virtuel, on ne l'invente pas
  const cite = D.oeuvres.find((o) => q.includes(normaliser(o.titre))) || trouverOeuvre(question, { titreSeul: true });
  const titreCite = D.oeuvres.some((o) => q.includes(normaliser(o.titre)));

  // 1 bis A. Ce que le visiteur veut faire : commencer, aller quelque part, l'œuvre suivante, savoir comment marche l'IA…
  const intention = intentionsDeVisite(q, question, { lieu, focus, cite });
  if (intention) return intention;

  // 1 bis B. Vérifier que le cartel contient la réponse avant de répondre
  if (a(R_COUT, q) && !a(/\b(musee|relais|visite|entree|billet)\b/, q)) {
    const o = cite || (!motsDe(question).filter((m) => m !== 'prix').length ? focus : null);
    if (o) return texteCout(o);
  }
  if (a(R_QUI, q) && !a(/\b(musee|relais|site|ia|voyageur|equipe)\b/, q)) {
    const verbes = /^(decouvert|invente|cree|realise|concu|lance|ecrit|construit|developpe|trouve|imagine|signe|vote|porte|auteur|createur|inventeur|derriere|chercheu\w*|mis|point)$/;
    const o = cite || (motsDe(question).every((m) => verbes.test(m)) ? focus : null);
    if (o) return texteQui(o);
  }
  const TAILLE = /\b(taille|superficie|surface|dimensions?|m2|metres? carres?|hectares?|grandeur|mesure)\b|\b(est|fait|il|elle) (il |elle )?(tres |assez |si |trop )?(grand|grande|vaste|immense|petit|petite|enorme)s?\b|\bgrand comment\b|\bcombien (de |d )?(m2|metres|kilometres|km)\b/;
  if (a(TAILLE, q) && !D.oeuvres.some((o) => q.includes(normaliser(o.titre)))) {
    const sansTaille = q.replace(new RegExp(TAILLE.source, 'g'), ' ');
    const s = trouverSalle(q), l = trouverLieu(q);
    if (a(/\b(musee|relais|batiment|site)\b/, q) && !s && !l) return texteTaille();
    if (l) return texteTaille({ lieu: l });
    if (s && (a(/\bsalles?\b/, q) || !trouverOeuvre(sansTaille))) return texteTaille({ salle: s });
  }
  // 1 sexies. « Combien d'innovations / de réussites / d'inventions… » : ce sont les œuvres du musée
  let compte = !titreCite && q.match(/\b(?:combien|cb|nombre)\b.{0,25}?\b(oeuvres?|innovations?|inventions?|reussites?|decouvertes?|avancees?|progres|creations?|exploits?|realisations?|trucs?|choses?|savoirs?|histoires?)\b/);
  // Un titre deviné (« la planète ») cède devant une salle nommée ; sinon la question porte sur l'œuvre
  if (compte && cite && !trouverSalle(q.replace(compte[0], ' '))) compte = null;
  if (compte) {
    const reste = q.replace(compte[0], ' ');
    const s = trouverSalle(reste), hz = trouverHorizon(reste), an = annees(reste);
    if (s) return texteSalle(s);
    if (hz) return texteHorizon(hz);
    if (an) return texteAnnees(an);
    const domaine = GOUTS.find(([, re]) => re.test(reste));
    if (domaine) return texteSalle(D.salleParId.get(domaine[0]));
    const theme = motsDe(reste).length ? trouverTheme(reste) : null;
    if (theme?.oeuvres.length) return avecNoteFutur([`Le musée présente ${theme.oeuvres.length} œuvre${theme.oeuvres.length > 1 ? 's' : ''} qui parle${theme.oeuvres.length > 1 ? 'nt' : ''} de « ${theme.mot} », dans l'ordre des dates :`, ...theme.oeuvres.map((o) => ligneOeuvre(o, { salle: true }))], theme.oeuvres).join('\n');
    const h1 = D.oeuvres.filter((o) => o.horizon === 1).length;
    const savoirs = /^savoir/.test(compte[1]) ? ` Chaque œuvre transmet un savoir : il y a donc ${D.oeuvres.length} savoirs à recevoir, à suivre dans le carnet (touche C).` : '';
    return `Le musée présente ${D.oeuvres.length} réussites humaines, une par œuvre, réparties dans ${D.salles.length} salles : six par salle, cinq à l'Agora. ${h1} datent de l'Horizon I (2006–2026, des faits sourcés) et ${D.oeuvres.length - h1} de l'Horizon II (2027–2046, des prolongements imaginés par le musée).${savoirs} Dites-moi une salle, une année ou un thème, et je vous les liste.`;
  }

  if (a(/\b(visiteurs?|gens|personnes) (par|chaque) (an|jour|mois|annee|semaine)\b|\bfrequentation\b|\bcombien de (visiteurs|gens viennent|personnes viennent)\b|\b(budget|employes?|salaries?)\b.*\bmusee\b|\bmusee\b.*\b(budget|employes?|salaries?)\b/, q)) return INCONNU;

  // 1 quater. Questions d'avis et comparaisons : jamais d'avis personnel ni de classement, des repères tirés des cartels
  if (a(/\b(differences?|compare[rz]?|comparaison|versus|vs|points? communs?)\b|\b(lequel|laquelle|qui) (est|a ete|vient|arrive) (le |la )?(plus|moins|avant|apres|en premier)\b/, q)) {
    const [x, y] = oeuvresCitees(q);
    if (x && y) return texteComparaison(x, y);
  }
  const avisDemande = /\bton avis\b|\bpenses? tu\b|\btu penses\b|\ben penses quoi\b|\bqu en penses\b|\bc est bien\b|\bbonne chose\b|\bc est (mal|dangereux|grave|risque)\b|\best ce (bien|utile|dangereux|grave|risque)\b|\bdangereu|\btu aimes\b|\bca vaut le coup\b/;
  if (a(avisDemande, q)) {
    const cible = cite || (!motsDe(question).length ? focus : null);
    if (cible && a(/\bdangereu|\brisques?\b|\bgrave\b|\beffets? secondaires?\b|\bsans danger\b/, q)) {
      const sante = cible.salle === 'vivant' || a(/\b(sante|vaccin|medicament|maladie|traitement)\b/, q);
      return texteSansAvis({ oeuvre: cible, intro: sante ? 'Je ne peux pas juger d\'un risque pour votre santé : le musée transmet des repères, pas un avis médical. Parlez-en à un médecin ou à un pharmacien.' : 'Je ne juge pas des risques : le musée transmet des repères, pas un avis d\'expert.' });
    }
    if (cible) return texteSansAvis({ oeuvre: cible });
  }
  const superlatif = /\b(plus|moins) (impres+io\w*|important\w*|incroyabl\w*|interessant\w*|bel\w*|beau\w*|util\w*|fol\w*|fou|ouf|marquant\w*|revolutionnair\w*|cool|genia\w*|fort\w*|connu\w*|celebr\w*|surprenant\w*|etonnant\w*|spectaculair\w*|dingu\w*|emouvant\w*|inspirant\w*|grand\w* (reussite|innovation|avancee|decouverte|progres|invention)s?)\b|\bimpres+io\w*\b|\b(ta|ton|tes) (oeuvre |innovation |reussite |decouverte )?(preferee?s?|favorite?s?|favori)\b|\btu preferes?\b|\bmeilleure?s? (oeuvre|innovation|reussite|decouverte|invention|avancee|progres)s?\b|\btop ?\d+\b|\bclassement\b|\bplus grand chiffre\b/;
  // « la plus belle voiture » n'est pas une question sur le musée : un mot inconnu du musée (hors « innovation », « découverte »…) l'écarte
  const horsMusee = motsDe(q.replace(new RegExp(superlatif.source, 'g'), ' ')).some((m) => !/^\d+$/.test(m) && !vocabulaire().has(m)
    && !/^(innovation|invention|decouverte|reussite|avancee|progre|oeuvre|creation|exploit|idee|savoir|truc|chose|evenement|moment|realisation|percee|revolution|preferee?|favori|favorite|top|classement)s?$/.test(m));
  if (a(superlatif, q) && !horsMusee && (!a(/\bsalles?\b/, q) || trouverSalle(q))) {
    const [x, y] = oeuvresCitees(q);
    if (x && y) return texteComparaison(x, y);
    // « CRISPR, c'est impressionnant ? » vise l'œuvre ; « Quel est le progrès le plus important pour la santé ? » vise un domaine
    const titreExact = cite && q.includes(normaliser(cite.titre));
    if (cite && (titreExact || !trouverSalle(q)) && !a(/\b(quel|quelle|quels|quelles|lequel|laquelle)\b/, q)) return texteSansAvis({ oeuvre: cite });
    const domaine = GOUTS.find(([, re]) => re.test(q));
    const s = trouverSalle(q) || (domaine && D.salleParId.get(domaine[0]));
    return texteSansAvis({ salle: s });
  }

  // 1 ter. Sujets sans rapport (météo, actualité, devoirs, recettes, sport…)
  if (!titreCite && a(/\bquel temps\b|\bmeteo\b|\bil fait (beau|chaud|froid)\b|\bpleut\b|\bpresident\b|\bpremier ministre\b|\belections?\b|\bdevoirs?\b|\bmaths?\b|\bmathematiques\b|\brecettes?\b|\bcuisine\b|\bfoot(ball)?\b|\bmatch\b|\bfilms?\b|\bjeux? video\b|\bbourse\b|\bcrypto|\bbitcoin\b|\bcoupe du monde\b|\bchampionnat\b|\bsport|\bton avis\b|\bpenses tu\b|\btu penses\b|\bcombien font\b|\bcombien d habitants?\b|\bhabitants? (en|au|aux|de|du|dans) (france|europe|monde|chine|inde|afrique|usa|amerique|paris|ville|pays)\b|\bpopulation (de|du|des|en|mondiale)\b|\bcalcul|\bpirat|\bhack|\bplus (grand|grande|haut|haute|long|longue|petit|petite|riche|peuple|vieux|vieille|rapide|cher|chere)s? (ville|pays|montagne|animal|fleuve|ocean|planete|etoile|homme|femme|personne|batiment|voiture|joueur)s?\b|\b(capitale|ville|pays|montagne|animal|fleuve)s? (le |la )?plus\b/, q)) return REFUS;

  // 1 bis. Infos pratiques d'un musée réel : Relais est virtuel
  if (a(/\bprix\b(?! nobel)|\b(tarifs?|billets?|tickets?|reservations?|reserver|gratuit|payant|horaires?|heure|ouvert|ferme|fermeture|toilettes?|parking|cafeteria|restaurant|vestiaire|boutique)\b|\bcombien coute\b/, q)) return TEXTE_PRATIQUE;

  // 2. Quiz des pupitres : orienter sans donner la réponse
  if (a(/\bquiz\b|\bpupitres?\b|reponse (du|au|de la|a la) (pupitre|question)|bonne reponse/, q)) {
    const s = trouverSalle(q) || D.salleParId.get(lieu);
    if (s?.quiz?.indice) return `Question du pupitre de la salle ${s.nom} : « ${s.quiz.question} »\nJe ne donne pas la réponse : l'œuvre « ${D.parId.get(s.quiz.indice).titre} » contient l'indice, relisez son cartel.`;
    if (s?.quiz?.ouverte) return `À l'Agora, la question « ${s.quiz.question} » est ouverte : il n'y a pas de bonne réponse.`;
    return 'Il y a un pupitre à la sortie de chaque salle. Je ne donne pas les réponses : dites-moi la salle, je vous indiquerai l\'œuvre qui contient l\'indice.';
  }

  // Une œuvre citée par son titre passe avant les mots-clés de la visite
  // (« Un numérique accessible à tous » n'est pas une question sur l'accessibilité du site).
  const parTitre = D.oeuvres.find((o) => q.includes(normaliser(o.titre)));
  const mots = motsDe(question);

  // 2 bis. « Cette œuvre » quand un cartel est ouvert : c'est elle, quels que soient les autres mots
  const vue = oeuvreOuverte || sujet;
  if (vue && !parTitre && a(/\b(cette|cet) oeuvre\b/, q)) {
    if (a(/\b(cout|coute|prix|budget|argent)\b/, q)) return texteCout(vue);
    if (a(/\bsert\b|\ba quoi\b/, q)) return texteOeuvre(vue, 'pourquoi');
    return texteOeuvre(vue, q);
  }
  // Œuvre suivante ou précédente de celle qui est ouverte
  if (!focus && a(/\boeuvre (suivante|precedente|d apres|d avant)\b/, q)) return AUCUN_CARTEL;
  if (focus && !mots.length) {
    if (a(/^(et )?(apres|la suite|suivante?|l oeuvre suivante|la prochaine|et la suivante)$|\boeuvre suivante\b|\bd apres\b/, q)) return texteVoisine(focus, 1);
    if (a(/\bprecedente?\b|\bd avant\b|^(et )?avant$/, q)) return texteVoisine(focus, -1);
  }

  // 2 ter. Où suis-je ?
  if (a(/\bou (suis je|je suis|on est|sommes nous|est ce que je suis)\b|\bje suis ou\b|\bdans quelle salle (suis je|je suis|on est|sommes nous)\b/, q)) {
    const ici = D.salleParId.get(lieu)?.nom || D.musee.lieux[lieu]?.nom;
    const regarde = oeuvreOuverte ? ` Vous regardez « ${oeuvreOuverte.titre} » (${oeuvreOuverte.annee}).` : '';
    return `${ici ? `Vous êtes : ${ici}.` : 'Vous êtes à l\'entrée du musée.'}${regarde} Le Plan (touche P) montre votre position ; la minicarte aussi, en visite 3D.`;
  }

  // Vrai ou imaginé ? Avant tout le reste, même quand le titre d'une œuvre est cité
  if (a(/\bc est vrai\b|\bvrai(e)?s? (faits?|histoires?)\b|\b(c est|tout est|est ce|c etait) (invente|imagine)|^(invente|imagine)e?s?$|\bfiction\b|\bc est faux\b|\bd ou viennent\b|\bfiables?\b|\bfiabilite\b|\breellement\b|\bvraiment (arrive|eu lieu|existe|vrai)\b|\b(a|ont) (vraiment|reellement) eu lieu\b|\best ce (que c est )?vrai\b|\bc est reel\b|\bfait reel\b|\bimagine par\b/, q)) return texteVerite(parTitre || trouverOeuvre(question) || focus);

  // 3. Ma visite : aide, l'IA elle-même, vrai ou imaginé, progression, rangs, jalons, commandes, Voyageur, transmission
  if (!parTitre) {
    // Peu de temps : l'essentiel
    if (a(/\bpeu de temps\b|\bpresse\b|\bvisite rapide\b|\bl essentiel\b|\ben (10|dix|15|quinze|20|vingt) minutes\b|\bparcours (de |en )?(\d+|dix|quinze|vingt|trente) ?min|\bvisite (express|courte|rapide)\b|\bpropose (moi )?un parcours\b|\bun (petit )?tour rapide\b/, q)) return `Peu de temps ? Allez à l'essentiel avec les pièces maîtresses.\n${texteCles()}`;
    // Conseiller la meilleure salle : selon ce qui intéresse le visiteur, sinon les atouts de chaque salle
    if (a(/\bconseilles? quelle salle\b|\bquelle salle (tu )?(me )?(conseilles?|recommandes?)\b|\b(meilleure?s?|quelle|quel) (salle|partie|endroit|piece)\b.{0,40}\b(choisir|conseill|recommand|visiter|aller|voir|commencer|pour moi|plaire|prefer)|\bmeilleures? salles?\b|\bquelle salle (choisir|visiter|voir|me|pour)\b|\bsalle (preferee|conseillee|recommandee|la plus)\b|\bsalles? (est |serait )?(la )?(plus|mieux)\b|\bconseille?s? (moi )?une salle\b|^quelle salle$/, q)) {
      const s = salleConseillee(q, question);
      return s ? texteConseil(s) : texteChoixSalles();
    }
    if (a(/\bj aime\b|\bje m interesse\b|\bca m interesse\b|\bpassionne|\bfan de\b|\bje prefere\b|\bje kiffe\b/, q)) {
      const s = salleConseillee(q, question);
      if (s) return texteConseil(s);
    }
    if (a(/\bequipements?\b|\bservices?\b|\bfonctionnalites?\b|\bqu est ce qu (il y a|on trouve) dans le musee\b|\bqu est ce que (le site|le musee) propose\b/, q)) return TEXTE_EQUIPEMENTS;
    if (a(/^(aide|aide moi|help|au secours|sos)$|\btu peux m aider\b|\bje sais pas quoi\b|\bquoi (faire|voir|regarder)\b|\bil y a quoi\b|\bdois voir\b|\ba voir\b|\bplus interessant|\bconseill|\brecommand|\bpar quoi commencer\b|\bque (peux|sais) tu\b|\btu sers a quoi\b/, q)) return texteAide();
    if (a(/\btu es qui\b|\bqui es tu\b|\bt es qui\b|\btu es (une|un|vraiment) (ia|robot|humain|vraie|vrai|chatbot|personne)|\bes tu (une|un) |\bqui t a (cree|fait|programme|code)\b|\bcomment tu (marche|fonctionne)|\bc est quoi (cette|l) ia\b|\bt es (une|un) (ia|robot)\b/, q)) return TEXTE_IA;
    if (a(/\bs appelle\b|\bnom du musee\b|\bveut dire\b.{0,10}\brelais\b|\bpourquoi relais\b|\bpourquoi ce nom\b/, q)) return TEXTE_NOM();
    if (a(/\bcartels?\b/, q)) return TEXTE_CARTEL;
    if (a(/\bscore\b|\bdes points\b|\bcombien de points\b|\bcomment (on )?gagne\b|\bon gagne\b|\bgagner\b/, q)) return TEXTE_SCORE;
    if (a(/\bcombien de temps\b|\bduree\b|\bca dure\b|\bdure la visite\b|\bchrono/, q)) return TEXTE_DUREE;
    if (a(/\bsauvegard|\benregistr|\brecommencer\b|\beffacer\b|\breinitialis|\bremettre a zero\b|\bperdre ma progression\b/, q)) return TEXTE_SAUVEGARDE;
    if (a(/\bne (marche|fonctionne|s affiche|charge) (pas|plus)\b|\bmarche pas\b|\bbug|\blent\b|\brame\b|\blag|\becran noir\b|\bplante\b|\bpas de son\b|\ble son\b|\bpas de 3d\b/, q)) return TEXTE_PROBLEME;
    if (a(/\bou en suis\b|\bma progression\b|\bmon rang\b|\bmes savoirs\b|savoirs? (ai je|j ai) recus?|\bmon carnet\b|\bprochain savoir\b|\bet ensuite\b|\bquoi voir\b|\bpar ou commencer\b/, q)) return texteProgression();
    if (a(/\brangs?\b/, q)) return texteRangs();
    if (a(/\bjalons?\b|\bsucces\b|\btrophee/, q)) return texteJalons();
    if (a(/\bpieces? maitresses?\b|\bsept cles\b|\bles cles\b|\boeuvres? (la |les )?plus (importante|connue|celebre)s?\b|\bincontournables?\b|\boeuvres? phares?\b/, q)) return texteCles();
    if (a(/\bsceaux\b|\bsceau\b|\bsceller\b|\bscelle/, q)) return 'Une salle est scellée quand vous répondez juste à la question de son pupitre, près de la sortie. Les sceaux s\'affichent dans le carnet ; sceller les trois salles d\'un pôle débloque un jalon.';
    if (a(/\b(recevoir|recois|recoit|recu|recue)\b.{0,20}\bsavoir|\bplatre\b|\bbronze\b|\bcomment (on )?(recoit|gagne|obtient)\b/, q)) return TEXTE_RECEVOIR;
    if (a(/\baccessibilite\b|\b(musee|site|visite|relais)\b.{0,25}\baccessibles?\b|\baccessibles?\b.{0,25}\b(musee|site|visite|handicap|aveugle|sourd)|\blecteur d ecran\b|\baveugle|\bmalvoyant|\bsourd|\bhandicape?s? (visuel|moteur)|\bcontraste\b|\bdaltonien|\bdyslexi/, q)) return TEXTE_ACCESSIBLE;
    if (a(/\bclavier\b|\btouches?\b|\bcommandes?\b|\btexte seul\b|\becouter\b|\bvoix\b|\bdeplace|\bbouger\b|\bmarcher\b|\bavancer\b|\bnaviguer\b|\bcomment (on )?(marche|avance|visite|joue|utilise)|\bcomment ca marche\b|\bmode d emploi\b/, q)) return TEXTE_COMMANDES;
    if (a(/\bpourquoi (2046|2006|ces dates|ces annees|cette periode)\b|\bpourquoi (de )?2006 (a|jusqu a) 2046\b/, q)) return `${TEXTE_VOYAGEUR}\nLes œuvres vont donc de 2006 (Horizon I, les fondations) à 2046, l'année d'où il vient (Horizon II, les prolongements imaginés).`;
    if (a(/\bqui a (cree|fait|construit|bati|imagine|concu|realise|code)\b.{0,20}\b(musee|relais|site)\b|\bcreateurs?\b|\bequipe\b|\bauteurs?\b|\bnuit de l info\b/, q)) return `Dans l'histoire, c'est le Voyageur : venu de 2046, il a bâti ce musée pour transmettre 41 réussites humaines avant de les oublier.\nEn vrai, Relais a été conçu pour la Nuit de l'Info 2026 : l'équipe et les défis sont dans Menu > À propos.`;
    if (a(/\bvoyageur\b|\bguide\b/, q)) return TEXTE_VOYAGEUR;
    if (a(/\btemoin\b|\btransmission\b|\bsocle\b|\blettre\b|\bprogres\b|\bfinir\b|\bfin de (la )?visite\b|\bterminer\b|\bderniere etape\b/, q)) return TEXTE_TEMOIN;
    if (a(/\bechos?\b|\bresonances?\b/, q) && !focus && !mots.length) return TEXTE_ECHOS;
  }

  // 4. S'orienter
  if (a(/\b(comment|par ou)\b.{0,25}\b(aller|trouver|rejoindre|acceder)\b|\bou (est|sont|se trouve)\b|\bplan\b|\bperdu|\bchemin\b|\bsortie\b/, q)) {
    const s = trouverSalle(q); const l = trouverLieu(q);
    const cible = s ? `${s.nom} (salle ${s.numero}, pôle ${nomPole(s.pole)})` : l ? D.musee.lieux[l].nom : null;
    return `${cible ? `${cible} : ouvrez` : 'Ouvrez'} le Plan (touche P) et cliquez ${cible ? 'dessus' : 'une salle ou une œuvre'} : le musée vous y conduit. Vous pouvez aussi suivre le fil de laiton au sol.\nParcours conseillé : Hall → Le Vivant → Le Cosmos → La Planète → Nef du Temps → Les Savoirs → La Dignité → Ensemble → L'Agora.`;
  }

  // 5. Vue d'ensemble
  // La plus ancienne ou la plus récente : du musée, ou d'une salle si elle est nommée
  const salleCitee = trouverSalle(q);
  const extreme = (plusTot) => {
    const pool = salleCitee ? oeuvresDe(salleCitee.id) : D.oeuvres;
    const cible = plusTot ? Math.min(...pool.map((o) => o.annee)) : Math.max(...pool.map((o) => o.annee));
    const liste = parDate(pool.filter((o) => o.annee === cible));
    const ou = salleCitee ? `de la salle ${salleCitee.nom}` : 'du musée';
    return avecNoteFutur([`L'œuvre ${plusTot ? 'la plus ancienne' : 'la plus récente'} ${ou} date de ${cible} :`, ...liste.map((o) => ligneOeuvre(o, { salle: !salleCitee }))], liste).join('\n');
  };
  if (a(/\b(premiere|plus ancienne|plus vieille|plus tot)\b.{0,15}\boeuvres?\b|\boeuvres? (la )?plus (ancienne|vieille)\b|\b(la |le )?plus (ancien|ancienne|vieux|vieille)\b/, q)) return extreme(true);
  if (a(/\b(derniere|plus recente|plus tard)\b.{0,15}\boeuvres?\b|\boeuvres? (la )?plus recente\b|\b(la |le )?plus recente?\b/, q)) return extreme(false);
  if (a(/\bcombien (d |de )?salles?\b|^(les |toutes les |quelles sont les )?salles?$/, q)) return [`Le musée compte ${D.salles.length} salles, en trois pôles :`, ...D.musee.poles.map((x) => `• ${x.nom} : ${D.salles.filter((s) => s.pole === x.id).map((s) => `${s.nom} (salle ${s.numero})`).join(', ')}`)].join('\n');
  if (a(/\bcombien (d |de )?oeuvres?\b/, q)) {
    if (salleCitee) return texteSalle(salleCitee);
    const hz = trouverHorizon(q);
    if (hz) return texteHorizon(hz);
    const an = annees(q);
    if (an) return texteAnnees(an);
    return `Le musée présente ${D.total} œuvres réparties dans 7 salles : six par salle, cinq à l'Agora.`;
  }
  if (a(/\b(toutes? les|liste des?|la liste)\b.*\boeuvres?\b/, q)) return texteListe();
  const autresMots = motsDe(question).filter((m) => !/^(relais|quoi|parler|presente|presentation)$/.test(m));
  if (a(/\b(musee|relais)\b/, q) && !autresMots.length) return texteMusee();
  if (a(/\bseuil\b|\b2026 2027\b/, q)) return 'Dans chaque salle et dans la Nef du Temps, un seuil de laiton au sol marque le passage de 2026 à 2027 : d\'un côté l\'Horizon I (2006–2026, les fondations, des faits sourcés), de l\'autre l\'Horizon II (2027–2046, les prolongements imaginés par le musée).';

  // 6. Une salle ou un pôle désignés comme tels passent avant une œuvre.
  //    Le nom de la salle seul (« La Planète ») désigne la salle, pas l'œuvre « 30 % de la planète protégés ».
  const salle = trouverSalle(q);
  const motsSalle = salle ? motsDe(`${salle.nom} ${salle.sous}`) : [];
  if (salle && a(/\bsources?\b/, q)) return texteSourcesSalle(salle);
  if (salle && (a(/\bsalles?\b/, q) || !trouverOeuvre(question, { ignorer: motsSalle }))) return texteSalle(salle);
  if (a(/\b(pole|aile)\b/, q) && trouverPole(q)) return textePole(trouverPole(q));

  // 7. Une œuvre nommée (titre exact, ou mots du titre, ou mot rare de son texte)
  const oeuvre = parTitre || trouverOeuvre(question);
  if (oeuvre) return texteOeuvre(oeuvre, q);

  // 8. Années, horizons, salles, pôles, lieux
  const an = annees(q);
  if (an) return texteAnnees(an);
  const h = trouverHorizon(q);
  if (h !== null) return texteHorizon(h);
  if (salle) return texteSalle(salle);
  const p = trouverPole(q);
  if (p) return textePole(p);
  if (a(/\bpoles?\b|\bailes?\b|\bsalles\b/, q)) return D.musee.poles.map((x) => `• ${x.nom} : ${D.salles.filter((s) => s.pole === x.id).map((s) => `${s.nom} (salle ${s.numero})`).join(', ')}. ${x.desc}`).join('\n');
  const l = trouverLieu(q);
  if (l) return texteLieu(l);

  // L'œuvre affichée : « cette œuvre », « elle », « ça », « explique », « quand », « qui »…
  const designe = /\b(cette|cet) oeuvre\b|\bexplique|\bresume|\bsimple|\brepete|\bredis|\bpas compris\b|\bc est quoi\b|\bsources?\b|\bchiffre\b|\bpourquoi\b|\breussite\b|\bplus loin\b|\bdetail|\bexemple\b|\bquand\b|\bdate\b|\bannee\b|\bechos?\b/;
  // Pronoms (« elle sert à quoi ? », « qui a fait ça ? ») : seulement pour une question courte, sinon « il fait beau ? » parlerait de l'œuvre
  const pronom = /\belle\b|\bil\b|\bca\b|\bcela\b|\bqui\b|\bsert\b|\bcombien\b/;
  const parPronom = a(pronom, q) && q.split(' ').length <= 6;
  // « C'est quoi un trou de ver ? » ne vise pas l'œuvre ouverte : il faut une question sans autre sujet
  const deictique = (a(designe, q) || parPronom) && (!mots.length || a(/\b(cette|cet) oeuvre\b/, q));

  // 9. Un thème présent dans plusieurs œuvres (« le climat », « l'espace »), sauf « elle parle de quoi ? » sur l'œuvre ouverte
  const theme = focus && parPronom ? null : trouverTheme(question);
  if (theme) return texteTheme(theme);

  // 10. L'œuvre affichée
  if (deictique) {
    if (focus) {
      if (a(/\b(cout|coute|prix|budget|argent|euros?|dollars?)\b/, q)) return texteCout(focus);
      if (a(/\bqui\b/, q)) return texteQui(focus);
      if (a(/\bsert\b|\ba quoi\b/, q)) return texteOeuvre(focus, 'pourquoi');
      return texteOeuvre(focus, q);
    }
    return AUCUN_CARTEL;
  }

  // 11. Rien de reconnu
  if (a(/\b(what|who|where|when|how|why|tell me|please|museum|is this|can you)\b|\ben anglais\b|\bin english\b/, q)) return 'Je réponds en français uniquement : posez-moi votre question sur le musée en français. (I only answer in French: please ask your question about the museum in French.)';
  if (parleDuMusee(question) && q.split(' ').length <= 3) return 'De quelle œuvre, de quelle salle ou de quelle année parlez-vous ?';
  // Une question en anglais : on le dit, au lieu de refuser comme si c'était hors sujet
  // Tous les mots sont étrangers au musée (« Qui est Elon Musk ? ») : hors sujet. Sinon, on ne devine pas : on le dit.
  const contenu = motsDe(question).filter((m) => !/^\d+$/.test(m));
  if (contenu.length && contenu.every((m) => !vocabulaire().has(m))) return REFUS;
  return PAS_COMPRIS;
}

/**
 * Réponse hors ligne et boutons d'action : { texte, actions }.
 * Les actions viennent de la réponse (« Aller à Le Cosmos ») et de ce qu'elle nomme (une seule œuvre, une salle conseillée).
 */
export function repondre(question, contexte = {}) {
  actionsEnPlus = [];
  const texte = repondreHorsLigne(question, contexte);
  const explicites = actionsEnPlus;
  actionsEnPlus = [];
  return { texte, actions: fusionner([...explicites, ...actionsDe(texte, contexte)]) };
}

const fusionner = (liste) => liste.filter((x, i) => x && liste.findIndex((y) => y && y.label === x.label) === i).slice(0, 3);

/** L'œuvre dont parle une réponse : la seule nommée par son titre (pas une liste). */
export function oeuvreDeLaReponse(texte) {
  const t = normaliser(texte);
  const nommees = D.oeuvres.filter((o) => t.includes(normaliser(o.titre)));
  return nommees.length === 1 ? nommees[0] : null;
}

/** Boutons utiles pour une réponse, quelle que soit sa source (IA ou cartels). */
export function actionsDe(texte, { lieu = null, oeuvreOuverte = null } = {}) {
  const actions = [];
  const o = oeuvreDeLaReponse(texte);
  if (o && o !== oeuvreOuverte) actions.push(actionCartel(o));
  // Une salle mise en avant (**Le Cosmos**) ou la fiche d'une salle (« Le Cosmos · salle 2 »)
  const enGras = [...texte.matchAll(/\*\*([^*\n]+)\*\*/g)].map((m) => normaliser(m[1]));
  const salles = D.salles.filter((s) => s.id !== lieu && (enGras.includes(normaliser(s.nom)) || texte.startsWith(`${s.nom} · salle`)));
  if (salles.length <= 2) for (const s of salles) actions.push(actionAller(s.id));
  return fusionner(actions);
}
