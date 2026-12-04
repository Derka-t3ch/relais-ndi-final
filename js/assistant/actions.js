/* =========================================================
   RELAIS — l'assistant : exécuter une action du site
   Rien n'est recréé ni simulé : chaque action appelle une fonction
   existante. La plupart passent par executerCommande (js/ia.js), les
   mêmes commandes que le serveur MCP, donc les mêmes déplacements,
   cartels, boutons et demandes d'accord qu'un clic du visiteur.
   ========================================================= */

import { D, voisine, texteOral, oeuvresDe } from '../donnees.js';
import { etat, stats } from '../etat.js';
import { panneauCourant } from '../ui/cartel.js';
import { accueilVisible } from '../ui/accueil.js';
import { etatGuide } from '../ui/guide.js';
import { parler, arreterParole, peutParler } from '../outils.js';
import { FRISE } from '../plan-musee.js';
import { executerCommande } from '../ia.js';

const AUTEUR = 'Assistant';
let app = null;

export function initActions(application) { app = application; }

/* ---------- Noms de lieux, avec la bonne préposition ---------- */
export function nomSalle(id) {
  const s = D.salleParId.get(id);
  return s ? `la salle ${s.numero}, ${s.nom}` : '';
}
export function dansLieu(id) {
  if (D.salleParId.has(id)) return `dans ${nomSalle(id)}`;
  return { parvis: 'sur le Parvis, à l\'entrée du musée', hall: 'dans le Hall', nef: 'dans la Nef du Temps', socle: 'au socle du témoin, au centre de l\'Agora' }[id] || '';
}
export const titre = (id) => D.parId.get(id)?.titre || id;

/* ---------- Où en est le visiteur ? ---------- */
export function contextePage() {
  const ctx = { mode: app?.mode || null, lieu: app?.lieu || null, oeuvre: null, cartel: false, annee: null,
    accueil: accueilVisible(), guide: false, savoirs: etat().transmis.length };
  try { ctx.guide = !!etatGuide().visible; } catch { /* guide pas encore prêt */ }
  const pc = panneauCourant();
  if (pc?.type === 'oeuvre') { ctx.oeuvre = pc.id; ctx.cartel = true; }
  if (pc?.type === 'question') ctx.lieu = pc.id;
  if (app?.mode === '3d' && app.musee && !ctx.accueil) {
    try {
      ctx.lieu = app.musee.zone() || ctx.lieu;
      if (!ctx.oeuvre) ctx.oeuvre = app.musee.oeuvreProche() || null;
      if (ctx.lieu === 'nef') {
        const j = app.musee.joueur();
        ctx.annee = Math.max(2006, Math.min(2046, Math.round(2006 + (FRISE.z2006 - j.z) / FRISE.pas)));
      }
    } catch { /* scène en cours de construction */ }
  } else if (app?.mode === 'texte') {
    const m = location.hash.match(/^#\/salle\/([\w-]+)(?:\/([\w-]+))?/);
    if (m && D.salleParId.has(m[1])) {
      ctx.lieu = m[1];
      if (m[2] && D.parId.has(m[2])) { ctx.oeuvre = m[2]; ctx.cartel = true; }
    } else if (location.hash.startsWith('#/nef')) ctx.lieu = 'nef';
  }
  if (ctx.oeuvre && !D.parId.has(ctx.oeuvre)) ctx.oeuvre = null;
  return ctx;
}

/* ---------- Actions propres à l'assistant (fonctions existantes du site) ---------- */
class ErreurAction extends Error {}

const EXTRAS = {
  /** Le bouton « Écouter » du cartel : la même lecture à voix haute */
  async ecouter({ oeuvre }) {
    const o = D.parId.get(oeuvre);
    if (!o) throw new ErreurAction('Œuvre inconnue.');
    if (!peutParler()) throw new ErreurAction('la lecture à voix haute n\'est pas disponible dans ce navigateur');
    parler(texteOral(o));
    return { lu: o.id };
  },
  async arreter_lecture() { arreterParole(); return { arrete: true }; },
  /** Œuvre suivante ou précédente dans l'ordre du parcours (touches N et B) */
  async oeuvre_voisine({ sens = 1, depuis }) {
    const ref = depuis && D.parId.has(depuis) ? depuis : contextePage().oeuvre;
    const cible = ref ? voisine(ref, sens) : D.oeuvres[0];
    const r = await executerCommande('examiner_oeuvre', { oeuvre: cible.id }, { auteur: AUTEUR, journal: false });
    if (!r.ok) throw new ErreurAction(r.erreur.message);
    return { oeuvre: cible.id, ...r.resultat };
  },
  /** « Visite en texte seul » de l'accueil : la page se recharge dans l'autre mode */
  async changer_mode({ mode }) {
    if (mode !== 'texte' && mode !== '3d') throw new ErreurAction('Mode inconnu.');
    if (mode === app.mode) return { deja: true, mode };
    return { mode, _apres: () => app.changerMode(mode) };
  },
};

/** Exécute une étape { action, args } ; renvoie { ok, resultat | erreur, apres } */
export async function executer({ action, args = {} }) {
  if (Object.prototype.hasOwnProperty.call(EXTRAS, action)) {
    try {
      const resultat = (await EXTRAS[action](args)) || {};
      const apres = resultat._apres || null;
      delete resultat._apres;
      return { ok: true, resultat, apres };
    } catch (e) {
      return { ok: false, erreur: { message: String(e.message || e) } };
    }
  }
  return executerCommande(action, args, { auteur: AUTEUR, journal: false });
}

/** Pour l'IA du serveur : uniquement les commandes du site (celles du serveur MCP) */
export function executerPourIA(outil, args) {
  return executerCommande(outil, args, { auteur: AUTEUR, journal: false });
}

/* ---------- Ce que l'assistant dit après avoir agi ---------- */
const jalonsTexte = (ids) => {
  const noms = (ids || []).map((id) => D.musee.jalons.find((j) => j.id === id)?.nom).filter(Boolean);
  return noms.length ? ` Jalon atteint : ${noms.join(', ')}.` : '';
};

export function confirmation({ action, args = {} }, r) {
  if (!r.ok) return `Je n'ai pas pu le faire : ${r.erreur.message.replace(/[.\s]+$/, '')}.`;
  const res = r.resultat || {};
  switch (action) {
    case 'se_rendre':
      if (args.pupitre) {
        const s = D.salleParId.get(args.lieu);
        return `Nous voici devant le pupitre de ${nomSalle(args.lieu)}. Sa question : « ${s.quiz.question} »`;
      }
      return res.arrive === false ? `Je vous conduis ${dansLieu(args.lieu)} : vous y êtes presque.` : `Nous voici ${dansLieu(args.lieu)}.`;
    case 'examiner_oeuvre':
    case 'oeuvre_voisine': {
      const o = D.parId.get(res.oeuvre || args.oeuvre);
      return `Voici « ${o.titre} » (${o.annee}), ${dansLieu(o.salle)}. Son cartel est ouvert${res.recu ? ' : vous avez déjà reçu ce savoir' : ''}.`;
    }
    case 'voyager_dans_le_temps':
      return `Nous voici en ${res.annee_au_sol ?? args.annee}, sur la frise de la Nef du Temps : chaque pas est une année.`;
    case 'creer_parcours':
      return `Votre parcours « ${args.titre} » commence : ${res.etapes} étapes. Le Voyageur commente chaque œuvre en sous-titres ; avancez avec « Suivant », ou dites-moi « étape suivante ».`;
    case 'piloter_guide':
      if (args.action === 'masquer') return 'Le guide est masqué. Il reste disponible à tout moment.';
      return res.visible ? `Le guide est affiché : étape ${res.etape} sur ${res.total}.` : 'C\'est fait.';
    case 'ouvrir_interface':
      return {
        plan: 'Voici le plan du musée.', carnet: 'Voici votre carnet de transmission.',
        lettre: 'Voici votre lettre pour 2046 : choisissez trois savoirs reçus et écrivez votre message, puis gravez-la sur le socle.',
        menu: 'Voici le menu.', reglages: 'Voici les réglages d\'accessibilité.', sources: 'Voici les sources du musée.',
        a_propos: 'Voici la page « À propos ».', fermer: 'J\'ai refermé les fenêtres ouvertes.',
      }[args.element] || 'C\'est ouvert.';
    case 'regler_accessibilite': {
      const g = res.reglages || {};
      const taille = { normal: 'normale', grand: 'grande', 'tres-grand': 'très grande' }[g.taille_texte] || g.taille_texte;
      return `C'est réglé : taille du texte ${taille}, contraste ${g.contraste_eleve ? 'élevé' : 'normal'}, animations ${g.animations_reduites ? 'réduites' : 'normales'}.`;
    }
    case 'recevoir_savoir':
      if (res.deja) return `Vous aviez déjà reçu « ${titre(args.oeuvre)} ».`;
      return `Savoir reçu : « ${titre(args.oeuvre)} » passe du plâtre au bronze. Vous en avez ${res.n} sur ${D.total}.${jalonsTexte(res.jalons)}${res.nouveau_rang ? ` Nouveau rang : ${stats().actuel.nom} !` : ''}`;
    case 'recommencer_visite':
      return res.refuse ? 'C\'est noté : rien n\'a été effacé.' : 'Votre progression est effacée : retour au Parvis pour une nouvelle visite.';
    case 'ecouter': return `Je vous lis le cartel de « ${titre(args.oeuvre)} ». Dites « arrête la lecture » pour l'interrompre.`;
    case 'arreter_lecture': return 'Lecture arrêtée.';
    case 'changer_mode':
      if (res.deja) return `Vous êtes déjà en visite ${args.mode === 'texte' ? 'texte seul' : '3D'}.`;
      return args.mode === 'texte' ? 'Je passe en visite texte seul : la page se recharge, notre conversation est conservée.'
        : 'Je repasse en visite 3D : la page se recharge, notre conversation est conservée.';
    case 'regarder_autour': return decrireAutour(res);
    case 'ma_progression': return decrireProgression();
    default: return 'C\'est fait.';
  }
}

/* ---------- Descriptions ---------- */
export function decrireAutour(res) {
  const lieu = res.lieu;
  const l = [];
  if (res.accueil) return 'Vous êtes sur l\'écran d\'accueil du musée. Dites-moi où aller, ou demandez la visite guidée.';
  l.push(`Vous êtes ${dansLieu(lieu) || 'dans le musée'}${res.annee_au_sol ? `, en ${res.annee_au_sol} sur la frise` : ''}.`);
  if (res.panneau?.type === 'oeuvre') l.push(`Le cartel de « ${titre(res.panneau.id)} » est ouvert.`);
  const proches = (res.autour || []).filter((x) => x.type === 'oeuvre').slice(0, 4);
  if (proches.length) {
    l.push('Autour de vous :');
    for (const p of proches) {
      const ou = p.distance != null ? `${p.direction}, à ${Math.max(1, Math.round(p.distance))} m` : p.direction;
      l.push(`- ${ou} : « ${titre(p.id)} »${p.recu ? ' (reçu)' : ''}`);
    }
  } else if (D.salleParId.has(lieu)) {
    l.push(`Cette salle présente ${oeuvresDe(lieu).length} œuvres.`);
  }
  const pupitre = (res.autour || []).find((x) => x.type === 'pupitre');
  if (pupitre) l.push(`Le pupitre de la salle est ${pupitre.direction}${pupitre.scelle ? ' (salle déjà scellée)' : ''}.`);
  if (res.sorties?.length) l.push(`Sorties : ${res.sorties.map((s) => `${s.direction} vers ${dansLieu(s.vers).replace(/^(dans|sur|au) /, '')}`).join(' ; ')}.`);
  return l.join('\n');
}

export function decrireProgression() {
  const s = stats();
  const E = etat();
  const l = [`Vous avez reçu ${s.n} savoir${s.n > 1 ? 's' : ''} sur ${s.total}. Votre rang : ${s.actuel.nom}${s.suivant ? ` (prochain : ${s.suivant.nom}, à ${s.suivant.n} savoirs)` : ''}.`];
  l.push(`Salles scellées : ${s.sceaux} sur ${D.salles.length}. Pièces maîtresses reçues : ${s.cles.n} sur ${s.cles.total}.`);
  const aFinir = D.salles.filter((x) => s.parSalle[x.id].n < s.parSalle[x.id].total)
    .sort((a, b) => (s.parSalle[b.id].n / s.parSalle[b.id].total) - (s.parSalle[a.id].n / s.parSalle[a.id].total))[0];
  if (s.n && aFinir) l.push(`Salle la plus avancée à terminer : ${aFinir.nom} (${s.parSalle[aFinir.id].n}/${s.parSalle[aFinir.id].total}).`);
  if (E.final) l.push('Votre transmission est gravée sur le socle.');
  else if (s.n >= 3) l.push('Vous pouvez déjà écrire votre lettre pour 2046 avec trois savoirs reçus.');
  return l.join('\n');
}
