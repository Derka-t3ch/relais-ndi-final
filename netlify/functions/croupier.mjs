/* =========================================================
   RELAIS — fonction serveur du croupier (Netlify Functions)
   POST /api/croupier : écrit un bluff ou des cartes de plan avec Claude.

   Garde-fous :
     · la clé (ANTHROPIC_API_KEY) reste ici, jamais dans le navigateur ;
     · le navigateur n'envoie que des identifiants (œuvre, salle, savoirs
       reçus) et un niveau : aucun texte libre n'atteint le modèle ;
     · les textes de référence viennent des fichiers data/*.json du site ;
     · la réponse est contrainte par un schéma JSON, puis revalidée côté
       navigateur (js/casse/croupier.js) avant d'être posée sur le tapis.
   Sans clé, la fonction répond 503 et la table joue avec son jeu préparé.
   ========================================================= */

import Anthropic from '@anthropic-ai/sdk';
import oeuvresJSON from '../../data/oeuvres.json' with { type: 'json' };
import museeJSON from '../../data/musee.json' with { type: 'json' };
import bluffsJSON from '../../data/bluffs.json' with { type: 'json' };

export const MODELE = 'claude-opus-5-5';
const MAX_CORPS = 2048;   // octets : une requête du croupier tient en quelques dizaines

const OEUVRES = new Map(oeuvresJSON.oeuvres.map((o) => [o.id, o]));
const SALLES = new Map(museeJSON.salles.map((s) => [s.id, s]));

/* ---------- Lecture de la demande (fonction pure, testée) ---------- */

/** Renvoie { genre, ... } ou { erreur } : tout ce qui n'est pas attendu est refusé */
export function lireDemande(corps) {
  if (!corps || typeof corps !== 'object' || Array.isArray(corps)) return { erreur: 'corps invalide' };
  const niveau = Number.isInteger(corps.niveau) && corps.niveau >= 1 && corps.niveau <= 3 ? corps.niveau : 2;
  if (corps.genre === 'bluff') {
    const o = OEUVRES.get(corps.oeuvre);
    if (!o) return { erreur: 'œuvre inconnue' };
    const essai = Number.isInteger(corps.essai) && corps.essai >= 0 && corps.essai < 100 ? corps.essai : 0;
    return { genre: 'bluff', oeuvre: o, niveau, essai };
  }
  if (corps.genre === 'plan') {
    const s = SALLES.get(corps.salle);
    if (!s || s.quiz?.ouverte || !Array.isArray(s.quiz?.choix)) return { erreur: 'salle inconnue' };
    const recus = Array.isArray(corps.recus)
      ? [...new Set(corps.recus.filter((id) => OEUVRES.get(id)?.salle === s.id))]
      : [];
    return { genre: 'plan', salle: s, recus };
  }
  return { erreur: 'genre inconnu' };
}

/* ---------- Consignes ---------- */

const SYSTEME = `Tu es le croupier d'un musée pédagogique en français, « Relais ». Un Voyageur venu de 2046 abat des cartes sur les réussites humaines ; le visiteur doit repérer celle qui ment.
Règles absolues :
- Tu n'écris qu'à partir de la fiche fournie. Tu n'inventes aucune source ni aucun fait vrai nouveau.
- Une affirmation fausse (bluff) ne modifie qu'un seul fait vérifiable dans la fiche (date, nombre, lieu, nom, nature), reste plausible et ne contredit aucune des affirmations vraies listées.
- Une phrase courte par champ, ton sobre, sans moquerie, sans emoji, sans guillemets superflus.
- Réponds uniquement avec l'objet JSON demandé.`;

const SUBTILITE = {
  1: 'Niveau 1 : le bluff peut être assez visible pour un lecteur attentif du cartel.',
  2: 'Niveau 2 : le bluff est plausible ; il faut avoir lu le cartel pour le voir.',
  3: 'Niveau 3 : le bluff est subtil (un écart de date ou de chiffre modeste), mais il reste faux et vérifiable dans la fiche.',
};

function fiche(o) {
  return [
    `Titre : ${o.titre} (${o.annee})`,
    `Chapeau : ${o.chapo}`,
    `Chiffre clé : ${o.chiffre.valeur}, ${o.chiffre.legende}`,
    `Pourquoi c'est une réussite : ${o.pourquoi}`,
    `Ce que le Voyageur transmet : ${o.transmission}`,
  ].join('\n');
}

export function consigneBluff({ oeuvre, niveau, essai }) {
  const banque = bluffsJSON[oeuvre.id] || {};
  const vrais = (banque.vrais || []).map((v) => `- ${v}`).join('\n') || '- (aucune)';
  const deja = (banque.faux || []).map((f) => `- ${f.texte}`).join('\n') || '- (aucun)';
  return `Fiche de l'œuvre :
${fiche(oeuvre)}

Affirmations vraies qui seront posées à côté de ton bluff (ne les contredis pas, ne les répète pas) :
${vrais}

Bluffs déjà utilisés (écris-en un différent) :
${deja}

${SUBTILITE[niveau]} Variante n° ${essai + 1}.
Écris :
- texte : le bluff, une phrase de 12 à 200 caractères ;
- verite : la correction exacte tirée de la fiche, 12 à 240 caractères ;
- indice : où regarder dans le cartel, sans donner la réponse, 12 à 150 caractères.`;
}

export function consignePlan({ salle, recus }) {
  const q = salle.quiz;
  const cle = OEUVRES.get(q.indice);
  const choix = q.choix.map((c, i) => `${i}. ${c}${i === q.bonne ? ' (bonne réponse, ne la révèle pas)' : ''}`).join('\n');
  const lus = recus.map((id) => OEUVRES.get(id).titre).join(' ; ') || 'aucun';
  return `Salle « ${salle.nom} ». Question du pupitre : ${q.question}
Réponses proposées :
${choix}

Fiche du cartel qui contient la réponse :
${cle ? fiche(cle) : '(non précisée)'}

Cartels déjà reçus par le visiteur dans cette salle : ${lus}.

Écris :
- a (« Plan A, le repérage ») : où trouver la réponse dans le musée, en nommant le cartel, sans jamais donner la réponse ni un chiffre qui la trahit, 12 à 300 caractères ;
- ecarte : l'indice d'une mauvaise réponse à rayer (jamais ${q.bonne}) ;
- b (« Plan B, l'homme de l'intérieur ») : pourquoi cette réponse-là ne tient pas, sans révéler la bonne, 12 à 240 caractères.`;
}

/* ---------- Schémas de sortie ---------- */

const chaine = { type: 'string' };
export const SCHEMAS = {
  bluff: {
    type: 'object',
    properties: { texte: chaine, verite: chaine, indice: chaine },
    required: ['texte', 'verite', 'indice'],
    additionalProperties: false,
  },
  plan: {
    type: 'object',
    properties: { a: chaine, ecarte: { type: 'integer' }, b: chaine },
    required: ['a', 'ecarte', 'b'],
    additionalProperties: false,
  },
};

/** Vérifie la réponse du modèle avant de la renvoyer (le navigateur revérifie) */
export function verifierSortie(genre, sortie, demande) {
  const ok = (t, max) => typeof t === 'string' && t.trim().length >= 12 && t.length <= max;
  if (!sortie || typeof sortie !== 'object') return null;
  if (genre === 'bluff') {
    if (!ok(sortie.texte, 220) || !ok(sortie.verite, 260)) return null;
    return { texte: sortie.texte.trim(), verite: sortie.verite.trim(), indice: ok(sortie.indice, 160) ? sortie.indice.trim() : null };
  }
  const q = demande.salle.quiz;
  const fausses = q.choix.map((_, i) => i).filter((i) => i !== q.bonne);
  if (!ok(sortie.a, 320) || !ok(sortie.b, 260) || !fausses.includes(sortie.ecarte)) return null;
  // Le Plan A ne doit pas recopier la bonne réponse
  if (sortie.a.toLowerCase().includes(String(q.choix[q.bonne]).toLowerCase())) return null;
  return { a: sortie.a.trim(), ecarte: sortie.ecarte, b: sortie.b.trim() };
}

/* ---------- Appel au modèle ---------- */

export async function demanderAuModele(client, demande) {
  const consigne = demande.genre === 'bluff' ? consigneBluff(demande) : consignePlan(demande);
  const reponse = await client.beta.messages.create({
    model: MODELE,
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMAS[demande.genre] } },
    system: SYSTEME,
    messages: [{ role: 'user', content: consigne }],
  });
  if (reponse.stop_reason === 'refusal' || reponse.stop_reason === 'max_tokens') return { sortie: null, modele: reponse.model };
  const texte = reponse.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  let brut = null;
  try { brut = JSON.parse(texte); } catch { brut = null; }
  return { sortie: verifierSortie(demande.genre, brut, demande), modele: reponse.model };
}

/* ---------- Point d'entrée HTTP ---------- */

const json = (corps, status = 200) => new Response(JSON.stringify(corps), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

export async function traiter(req, { client = null, cle = process.env.ANTHROPIC_API_KEY } = {}) {
  if (req.method !== 'POST') return json({ erreur: 'POST attendu' }, 405);
  if (!cle && !client) return json({ erreur: 'croupier hors ligne' }, 503);
  const texte = await req.text();
  if (texte.length > MAX_CORPS) return json({ erreur: 'demande trop longue' }, 413);
  let corps;
  try { corps = JSON.parse(texte); } catch { return json({ erreur: 'JSON invalide' }, 400); }
  const demande = lireDemande(corps);
  if (demande.erreur) return json({ erreur: demande.erreur }, 400);
  try {
    const { sortie, modele } = await demanderAuModele(client || new Anthropic({ apiKey: cle, maxRetries: 1, timeout: 6000 }), demande);
    if (!sortie) return json({ erreur: 'réponse écartée' }, 502);
    return json(demande.genre === 'bluff' ? { bluff: sortie, modele } : { plan: sortie, modele });
  } catch (e) {
    console.error('croupier', e?.status || '', e?.message || e);
    return json({ erreur: 'croupier indisponible' }, 502);
  }
}

export default (req) => traiter(req);

export const config = { path: '/api/croupier' };
