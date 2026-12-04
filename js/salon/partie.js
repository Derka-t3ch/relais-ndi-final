/* =========================================================
   RELAIS — Le Salon Souterrain : le déroulé d'une main
   Machine à états sans DOM ni Three.js : elle annonce chaque étape
   par des événements, que la vue (3D ou texte) met en scène.

     attente → mise → donne → adversaires → choix → revelation → resultat → mise …

   Pendant la mise : la mise principale (le bluff) et, en option, un pari
   sur la roue du Sablier (couleur, parité, zone, numéro plein).
   Pendant le choix : deux coups tactiques, une fois par main chacun,
   la relance audacieuse (la mise double, la table suit ou se couche)
   et le Plan B (une carte vraie écartée contre des jetons).

   Les cartes viennent du croupier de la Table de Casse (mainPour) et
   les jetons du visiteur sont réglés par l'état partagé (reglerSalon) :
   le salon n'a pas de monnaie à lui.
   ========================================================= */

import { borner, tirer, signe } from '../casse/moteur.js';
import {
  ADVERSAIRES, CROUPIER, ENSEIGNES, NOMS_ENSEIGNES, PILE_BOT,
  memoireVierge, reagirMise, deciderBot, deltaBot, nouvellePile, memoriser, repliqueFin, repondreRelance, repliqueRegard,
} from './bots.js';
import { tirage, couleur, pariValide, nomPari, decrireNumero } from './roue.js';

const pluriel = (n, un, plusieurs = `${un}s`) => `${n} ${Math.abs(n) > 1 ? plusieurs : un}`;

export const PHASES = Object.freeze(['attente', 'mise', 'donne', 'adversaires', 'choix', 'revelation', 'resultat']);

/** Textes des consignes holographiques (titre court + sous-titre) */
export const CONSIGNES = Object.freeze({
  mise: { titre: 'Placez votre mise', sous: 'Zéro = sécurité (+{securite}). Bonne carte avec mise : 2 contre 1. Pari de la roue en option.', teinte: 'ambre' },
  donne: { titre: 'Le croupier distribue', sous: 'Trois cartes. Deux disent vrai, une ment.', teinte: 'cyan' },
  adversaires: { titre: 'Tour des adversaires', sous: 'Écoutez-les… sans forcément les croire.', teinte: 'cyan' },
  choix: { titre: 'Quelle carte ment ?', sous: 'Désignez le bluff. Ou tentez une relance audacieuse, ou un Plan B.', teinte: 'ambre' },
  relance: { titre: 'Relance audacieuse', sous: 'Votre mise double. Qui suit, qui se couche ?', teinte: 'rouge' },
  planB: { titre: 'Plan B', sous: 'L\'homme de l\'intérieur écarte une carte vraie. Cote : 1 contre 1.', teinte: 'cyan' },
  trouve: { titre: 'Bluff détecté', sous: 'Vous avez démasqué la carte qui mentait.', teinte: 'cyan' },
  rate: { titre: 'L\'Oubli marque un point', sous: 'Ce n\'était pas celle-là.', teinte: 'rouge' },
  roue: { titre: 'La roue du Sablier tourne', sous: '', teinte: 'ambre' },
  resultat: { titre: 'Résultat', sous: '', teinte: 'ambre' },
});

/**
 * Les règles du salon en quatre points courts (hologramme 3D et vue texte).
 * Les nombres viennent des règles effectives (rôle, High Roller…).
 */
export function reglesSalon(R) {
  const b = R.plans?.b ?? 2;
  return [
    { cle: 'objectif', titre: 'Objectif', texte: 'Trois cartes sur un savoir du musée : deux disent vrai, une ment. Désignez celle qui ment.' },
    { cle: 'miser', titre: 'Comment miser', texte: `Choisissez 0 à ${R.miseMax} jetons avant la donne (0 = sécurité, +${R.securite} si vous trouvez). En option : un pari sur la roue.` },
    { cle: 'risque', titre: 'Bluff et risque', texte: `Relance audacieuse : votre mise double, les automates suivent ou se couchent (+${PRIME_COUCHE} par couché). Plan B (${b} jetons) : une carte vraie disparaît.` },
    { cle: 'gains', titre: 'Gains de jetons', texte: 'Bonne carte : 2 contre 1 (1 contre 1 après un Plan B). Roue : couleur ou parité 1 contre 1, zone 2 contre 1, plein 35 contre 1 ; le 0 rend la mise.' },
  ];
}

/** Nombre de coups gardés dans l'historique */
export const HISTORIQUE_MAX = 8;

/** Prime de relance : un jeton par adversaire couché qui misait, si le visiteur trouve le bluff */
export const PRIME_COUCHE = 1;

const nomCarte = (i) => `${ENSEIGNES[i]} ${NOMS_ENSEIGNES[i]}`;
const surnom = (id) => ADVERSAIRES.find((x) => x.id === id).surnom;

/**
 * Crée une partie.
 * deps :
 *   regles()      → règles effectives de la Table de Casse (miseMax, securite, courtoisie, plans…)
 *   solde()       → jetons du visiteur
 *   donner(n)     → Promise<{ oeuvre, cartes:[{ texte, faux, verite? }], titre? }> : la n-ième main
 *   regler({ mise, trouve, oeuvre, nbCartes, bonus, roue }) → détail renvoyé par l'état partagé (delta, offert, roue…)
 *   payerPlan()   → prix payé pour le Plan B, ou null si le solde ne suffit pas
 *   niveau()      → difficulté des bluffs (1 à 3)
 *   rapide()      → vrai : enchaînement rapide (pauses de mise en scène raccourcies)
 *   rnd()         → nombre aléatoire [0, 1[
 *   attendre(ms)  → Promise : pauses de mise en scène (0 dans les tests)
 *   surEvenement(type, donnees)
 */
export function creerPartie(deps) {
  const {
    regles, solde, donner, regler, payerPlan = () => null, niveau = () => 2, rapide = () => false, rnd = Math.random,
    attendre = (ms) => new Promise((r) => setTimeout(r, ms)), surEvenement = () => {},
  } = deps;

  const E = {
    phase: 'attente',
    numero: 0,
    mise: 0,
    pari: null,               // pari de la roue : { type, numero?, mise }
    main: null,
    choix: null,
    relance: false,           // relance audacieuse jouée sur cette main
    miseAvant: 0,             // la mise d'avant la relance (reproposée à la main suivante)
    couches: [],              // adversaires couchés après la relance
    planB: null,              // index de la carte écartée par le Plan B
    prixPlan: 0,
    decisions: {},            // botId → décision de la main en cours
    piles: Object.fromEntries(ADVERSAIRES.map((b) => [b.id, PILE_BOT])),
    memoire: memoireVierge(),
    dernier: null,            // résultat de la dernière main
    historique: [],           // derniers coups, du plus récent au plus ancien
    occupe: false,            // une étape mise en scène est en cours
    ferme: false,
  };

  const emettre = (type, d = {}) => { if (!E.ferme) surEvenement(type, d); };
  const consigne = (cle, extra = {}) => {
    const c = CONSIGNES[cle];
    const R = regles();
    emettre('consigne', { cle, teinte: extra.teinte || c.teinte, titre: extra.titre || c.titre, sous: (extra.sous ?? c.sous).replace('{securite}', R.securite) });
  };
  const phase = (p) => { E.phase = p; emettre('phase', { phase: p }); };
  const pause = (ms) => attendre(rapide() ? Math.round(ms * 0.3) : ms);
  const misePari = () => E.pari?.mise || 0;
  // ce que le visiteur engage au total (mise + pari + Plan B) ne dépasse jamais son solde
  const miseMax = () => Math.max(0, Math.min(regles().miseMax, solde() - misePari()));
  const pariMax = () => Math.max(0, Math.min(regles().miseMax, solde() - E.mise));
  const nbCartes = () => (E.main ? E.main.cartes.length - (E.planB !== null ? 1 : 0) : 3);
  const infoMise = () => ({ mise: E.mise, max: miseMax(), pari: E.pari ? { ...E.pari } : null, pariMax: pariMax(), piles: { ...E.piles } });

  /* ---------- Étapes ---------- */

  function commencer() {
    if (E.phase !== 'attente') return;
    emettre('replique', { qui: CROUPIER.id, texte: tirer(CROUPIER.repliques.accueil, rnd) });
    ouvrirMise();
  }

  function ouvrirMise() {
    E.numero++;
    E.main = null;
    E.choix = null;
    E.decisions = {};
    E.relance = false;
    E.couches = [];
    E.planB = null;
    E.prixPlan = 0;
    // la mise et le pari d'avant sont reproposés (enchaînement instantané), bornés au nouveau solde
    E.mise = borner(E.memoire.derniereMiseJoueur || 0, 0, Math.max(0, Math.min(regles().miseMax, solde())));
    if (E.pari) {
      E.pari.mise = borner(E.pari.mise, 0, pariMax());
      if (!E.pari.mise) E.pari = null;
    }
    phase('mise');
    consigne('mise');
    emettre('mise', infoMise());
  }

  /** Change la mise (valeur absolue). Les adversaires réagissent, sans saturer la table. */
  function miser(valeur) {
    if (E.phase !== 'mise') return E.mise;
    const v = borner(Math.floor(Number(valeur) || 0), 0, miseMax());
    if (v === E.mise) return v;
    E.mise = v;
    emettre('mise', infoMise());
    return v;
  }

  /**
   * Pose, change ou retire le pari de la roue : { type, numero?, mise } ou null.
   * Renvoie le pari retenu (ou null).
   */
  function parier(p) {
    if (E.phase !== 'mise') return E.pari;
    if (!p || !pariValide(p)) { E.pari = null; emettre('mise', infoMise()); return null; }
    const mise = borner(Math.floor(Number(p.mise ?? E.pari?.mise ?? 1) || 0), 0, pariMax());
    E.pari = mise > 0 ? { type: p.type, ...(p.type === 'plein' ? { numero: p.numero } : {}), mise } : null;
    emettre('mise', infoMise());
    return E.pari;
  }

  /** Une réaction d'adversaire à la mise posée (appelée par la vue après un court délai) */
  function reaction() {
    if (E.phase !== 'mise') return null;
    const bot = tirer(ADVERSAIRES, rnd);
    const r = reagirMise(bot, { mise: E.mise, miseMax: regles().miseMax, solde: solde(), rnd });
    if (r) emettre('replique', { qui: bot.id, texte: r.texte, humeur: r.cat });
    return r;
  }

  /** Un adversaire commente quand le visiteur tourne la tête loin de la table */
  function regard() {
    if (E.ferme) return null;
    const bot = tirer(ADVERSAIRES, rnd);
    const texte = repliqueRegard(bot, rnd);
    emettre('replique', { qui: bot.id, texte, humeur: 'regard' });
    return { qui: bot.id, texte };
  }

  async function validerMise() {
    if (E.phase !== 'mise' || E.occupe) return false;
    E.occupe = true;
    try {
      phase('donne');
      consigne('donne');
      emettre('replique', { qui: CROUPIER.id, texte: tirer(CROUPIER.repliques.donne, rnd) });
      const [main] = await Promise.all([donner(E.numero), pause(900)]);
      if (E.ferme) return false;
      E.main = main;
      emettre('donne', { oeuvre: main.oeuvre, titre: main.titre || '', cartes: main.cartes.map((c) => ({ texte: c.texte })) });
      await pause(700);

      phase('adversaires');
      consigne('adversaires');
      for (const bot of ADVERSAIRES) {
        if (E.ferme) return false;
        const d = deciderBot(bot, { main, niveau: niveau(), miseJoueur: E.mise, miseMax: regles().miseMax, pile: E.piles[bot.id], memoire: E.memoire, rnd });
        E.decisions[bot.id] = d;
        emettre('replique', { qui: bot.id, texte: d.texte, annonce: d.annonce, mise: d.mise });
        emettre('miseBot', { qui: bot.id, mise: d.mise, annonce: d.annonce });
        await pause(1100);
      }

      phase('choix');
      consigne('choix');
      emettre('tactique', tactiques());
      return true;
    } finally {
      E.occupe = false;
    }
  }

  /** Les coups tactiques encore possibles pendant le choix */
  function tactiques() {
    const R = regles();
    const libre = solde() - E.mise - misePari();
    const relanceVers = Math.min(E.mise * 2, R.miseMax, solde() - misePari());
    return {
      relance: E.phase === 'choix' && !E.relance && E.mise > 0 && relanceVers > E.mise,
      relanceVers,
      planB: E.phase === 'choix' && E.planB === null && libre >= (R.plans?.b ?? 2),
      prixPlan: R.plans?.b ?? 2,
      carteEcartee: E.planB,
    };
  }

  /**
   * Relance audacieuse : la mise double (dans les limites de la table et du solde).
   * Chaque adversaire suit ou se couche ; un adversaire couché qui misait vaut une prime
   * d'un jeton au visiteur s'il trouve le bluff.
   */
  async function relancer() {
    const t = tactiques();
    if (E.occupe || !t.relance) return null;
    E.occupe = true;
    try {
      E.relance = true;
      E.miseAvant = E.mise;
      E.mise = t.relanceVers;
      emettre('relance', { mise: E.mise });
      emettre('mise', infoMise());
      consigne('relance', { sous: `Votre mise passe à ${E.mise}. Qui suit, qui se couche ?` });
      for (const bot of ADVERSAIRES) {
        if (E.ferme) return null;
        const d = E.decisions[bot.id];
        const r = repondreRelance(bot, d, { miseMax: regles().miseMax, pile: E.piles[bot.id], rnd });
        if (r.suit) d.mise = r.mise;
        else { d.couche = true; E.couches.push(bot.id); }
        emettre('replique', { qui: bot.id, texte: r.texte, humeur: r.suit ? 'suit' : 'couche' });
        emettre('miseBot', { qui: bot.id, mise: d.mise, couche: !r.suit });
        await pause(700);
      }
      const prime = E.couches.filter((id) => E.decisions[id].mise > 0).length * PRIME_COUCHE;
      consigne('choix', { sous: prime ? `${pluriel(E.couches.length, 'adversaire couché', 'adversaires couchés')} : +${prime} de prime si vous trouvez le bluff.` : 'Toute la table suit. À vous de désigner le bluff.' });
      emettre('tactique', tactiques());
      return { mise: E.mise, couches: [...E.couches], prime };
    } finally {
      E.occupe = false;
    }
  }

  /** Plan B : payer pour qu'une carte vraie soit écartée. Il reste deux cartes : cote 1 contre 1. */
  function planB() {
    const t = tactiques();
    if (E.occupe || !t.planB) return null;
    const prix = payerPlan();
    if (prix === null || prix === undefined) return null;
    const vraies = E.main.cartes.map((c, i) => (c.faux ? -1 : i)).filter((i) => i >= 0);
    E.planB = tirer(vraies, rnd);
    E.prixPlan = prix;
    emettre('planB', { index: E.planB, prix });
    consigne('planB', { sous: `${nomCarte(E.planB)} était vraie : écartée (−${prix}). Il reste deux cartes, cote 1 contre 1.` });
    emettre('mise', infoMise());
    emettre('tactique', tactiques());
    return { index: E.planB, prix };
  }

  async function choisir(index) {
    if (E.phase !== 'choix' || E.occupe || !E.main) return null;
    const i = Number(index);
    if (!Number.isInteger(i) || i < 0 || i >= E.main.cartes.length || i === E.planB) return null;
    E.occupe = true;
    try {
      E.choix = i;
      const indexFaux = E.main.cartes.findIndex((c) => c.faux);
      const trouve = i === indexFaux;
      const R = regles();
      emettre('selection', { index: i });

      // La roue est tirée maintenant, mais ne s'affiche qu'après les cartes
      const numero = E.pari ? tirage(rnd) : null;
      const prime = trouve ? E.couches.filter((id) => E.decisions[id].mise > 0).length * PRIME_COUCHE : 0;

      // Le visiteur : réglé par l'état partagé du musée (mêmes jetons que la Table de Casse)
      const detail = regler({
        mise: E.mise, trouve, oeuvre: E.main.oeuvre, nbCartes: nbCartes(), bonus: prime,
        roue: E.pari ? { pari: { type: E.pari.type, numero: E.pari.numero }, mise: E.pari.mise, numero } : null,
      }) || { delta: 0, offert: 0 };
      const deltaRoue = detail.roue?.delta ?? 0;
      const deltaCartes = detail.delta - deltaRoue;

      // Les adversaires : même règle, piles fictives (un adversaire couché perd sa mise)
      const bots = ADVERSAIRES.map((b) => {
        const d = E.decisions[b.id];
        const delta = d.couche ? -d.mise : deltaBot(d, indexFaux, { securite: R.securite, nbCartes: E.main.cartes.length });
        E.piles[b.id] = nouvellePile(E.piles[b.id], delta, R.courtoisie);
        return { id: b.id, choix: d.choix, annonce: d.annonce, bluffe: d.bluffe, mise: d.mise, couche: !!d.couche, delta, juste: !d.couche && d.choix === indexFaux, pile: E.piles[b.id] };
      });

      phase('revelation');
      const faux = E.main.cartes[indexFaux];
      emettre('revelation', { indexFaux, choix: i, trouve, verite: faux.verite || '', indice: faux.indice || null });
      consigne(trouve ? 'trouve' : 'rate', trouve ? {} : { sous: `Le bluff était ${nomCarte(indexFaux)}.` });
      await pause(1400);

      // Les bluffs de table (annonce ≠ carte jouée) sont démasqués à la révélation
      const demasques = bots.filter((b) => b.bluffe && !b.couche);
      for (const b of demasques) {
        emettre('bluffBot', { qui: b.id, annonce: b.annonce, choix: b.choix });
        consigne('trouve', { titre: 'Bluff détecté', sous: `${surnom(b.id)} annonçait ${nomCarte(b.annonce)}, il jouait ${nomCarte(b.choix)}.` });
        await pause(1300);
      }

      // La roue du Sablier, si un pari a été posé
      let roue = null;
      if (E.pari) {
        roue = { numero, couleur: couleur(numero), pari: { ...E.pari }, delta: deltaRoue, gagne: deltaRoue > 0 };
        emettre('roue', roue);
        consigne('roue', { sous: `${nomPari(E.pari)}, ${pluriel(E.pari.mise, 'jeton')}…` });
        await pause(2600);
        consigne('roue', {
          titre: `La roue s'arrête : ${numero}`,
          sous: `${decrireNumero(numero)}. ${nomPari(E.pari)} : ${numero === 0 ? 'mise rendue' : signe(deltaRoue)}.`,
          teinte: numero === 0 ? 'ambre' : deltaRoue > 0 ? 'cyan' : 'rouge',
        });
        await pause(1500);
      }

      // Le gagnant de la main (pour le Miroir) : le plus gros gain, le visiteur l'emporte à égalité
      const candidats = [{ id: 'joueur', delta: deltaCartes, choix: i }, ...bots.filter((b) => !b.couche).map((b) => ({ id: b.id, delta: b.delta, choix: b.choix }))];
      const gagnantMain = candidats.reduce((a, b) => (b.delta > a.delta ? b : a));
      E.memoire = memoriser(E.memoire, { joueurJuste: trouve, miseJoueur: E.relance ? E.miseAvant : E.mise, gagnant: gagnantMain.id, choixGagnant: gagnantMain.choix, flambeurDemasque: demasques.some((b) => b.id === 'flambeur') });

      phase('resultat');
      // calcul détaillé, ligne par ligne : ce que rapportent les cartes, la roue, ce qu'a coûté le Plan B
      const lignes = [];
      lignes.push(`Cartes ${signe(deltaCartes)}${prime ? ` (dont +${prime} de prime)` : ''}`);
      if (roue) lignes.push(`Roue ${numero === 0 ? '±0' : signe(deltaRoue)}`);
      if (E.prixPlan) lignes.push(`Plan B −${E.prixPlan}`);
      const net = detail.delta - E.prixPlan;
      const sous = `${lignes.join(' · ')}${detail.offert ? ` · +${detail.offert} offert par la maison` : ''} — ${bots.map((b) => `${surnom(b.id)} ${b.couche ? 'couché ' : ''}${signe(b.delta)}`).join(' · ')}`;
      consigne('resultat', { titre: `Résultat : ${signe(net)} jeton${Math.abs(net) > 1 ? 's' : ''}`, sous, teinte: net > 0 ? 'cyan' : net < 0 ? 'rouge' : 'ambre' });

      E.dernier = {
        trouve, mise: E.mise, delta: detail.delta, deltaCartes, net, offert: detail.offert || 0, prime,
        indexFaux, bots, roue, relance: E.relance, planB: E.planB, prixPlan: E.prixPlan,
      };
      E.historique.unshift({
        main: E.numero, oeuvre: E.main.oeuvre, titre: E.main.titre || '', trouve, mise: E.mise, net,
        relance: E.relance, planB: E.planB !== null, roue: roue ? { numero, couleur: roue.couleur, pari: nomPari(roue.pari), delta: deltaRoue } : null,
      });
      if (E.historique.length > HISTORIQUE_MAX) E.historique.length = HISTORIQUE_MAX;
      emettre('resultat', { ...E.dernier, piles: { ...E.piles }, solde: solde(), historique: E.historique.map((h) => ({ ...h })) });

      for (const b of bots) {
        const bot = ADVERSAIRES.find((x) => x.id === b.id);
        if (rnd() < 0.55 || b.bluffe) emettre('replique', { qui: b.id, texte: repliqueFin(bot, { juste: b.juste, joueurJuste: trouve, demasque: b.bluffe && !b.couche, rnd }) });
      }
      emettre('replique', { qui: CROUPIER.id, texte: tirer(CROUPIER.repliques.fin, rnd) });
      return E.dernier;
    } finally {
      E.occupe = false;
    }
  }

  function mainSuivante() {
    if (E.phase !== 'resultat' || E.occupe) return false;
    ouvrirMise();
    return true;
  }

  /** Enchaînement instantané : nouvelle main avec la même mise et le même pari, donnée tout de suite */
  async function rejouer() {
    if (!mainSuivante()) return false;
    return validerMise();
  }

  function fermer() { E.ferme = true; }

  return {
    commencer, miser, parier, reaction, regard, validerMise, relancer, planB, choisir, mainSuivante, rejouer, fermer, tactiques,
    etat: () => ({
      phase: E.phase, numero: E.numero, mise: E.mise, max: miseMax(), pari: E.pari ? { ...E.pari } : null, pariMax: pariMax(),
      choix: E.choix, piles: { ...E.piles }, occupe: E.occupe, dernier: E.dernier, cartes: E.main?.cartes.map((c) => c.texte) || [],
      relance: E.relance, couches: [...E.couches], planB: E.planB, historique: E.historique.map((h) => ({ ...h })),
    }),
  };
}

/**
 * Quelle œuvre pour la n-ième main : d'abord les savoirs reçus (le visiteur a lu
 * leur cartel), sinon tout le musée. `decalage` est tiré une fois par partie.
 */
export function oeuvrePourMain(oeuvres, transmis, n, decalage = 0) {
  const recues = oeuvres.filter((o) => transmis.has(o.id));
  const pool = recues.length >= 3 ? recues : oeuvres;
  if (!pool.length) return null;
  // pas de 7 : premier avec la plupart des tailles de pool, on fait le tour avant de revoir une œuvre
  const pas = pool.length % 7 === 0 ? 5 : 7;
  return pool[(Math.abs(Math.floor(decalage)) + n * pas) % pool.length];
}
