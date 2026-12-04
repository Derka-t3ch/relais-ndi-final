/* =========================================================
   RELAIS — Le Salon Souterrain : les personnages et leur IA
   Fonctions pures (ni DOM, ni Three.js, ni réseau) : chaque adversaire
   a une personnalité, une mémoire de la partie et une façon de miser.
   Ils jouent la même main que le visiteur (trois cartes, une ment) avec
   la même cote équitable que la Table de Casse : personne ne triche,
   la maison non plus. Leurs piles sont fictives et restent dans le salon ;
   seuls les jetons du visiteur sont ceux du musée.
   ========================================================= */

import { gainCoup, borner, tirer } from '../casse/moteur.js';

export const ENSEIGNES = Object.freeze(['♠', '♥', '♦']);
export const NOMS_ENSEIGNES = Object.freeze(['pique', 'cœur', 'carreau']);

/** Pile de départ des adversaires (comme le visiteur : onze jetons) */
export const PILE_BOT = 11;

/* ---------- La distribution ----------
   Personnages originaux, inspirés de l'Art Déco et du film de casse :
   aucun n'est repris d'un jeu ou d'un film existant. */

export const CROUPIER = Object.freeze({
  id: 'croupier',
  nom: 'AURUM-7',
  surnom: 'Le croupier automate',
  role: 'Distribue, compte, ne mise jamais.',
  teinte: 'ambre',
  repliques: Object.freeze({
    accueil: [
      'Bienvenue au Salon. Ici, on ne mise que des jetons et du savoir.',
      'Le Salon vous attendait. Asseyez-vous : la table est chaude.',
    ],
    donne: [
      'Trois cartes. Deux disent vrai, une ment.',
      'Cartes sur la vitre. L\'une d\'elles est un souvenir abîmé.',
      'Je distribue. Lisez bien : l\'Oubli sait mentir.',
    ],
    fin: [
      'La maison paie à la cote juste. Toujours.',
      'Les comptes sont faits. Une autre main ?',
    ],
  }),
});

/**
 * Les adversaires. Paramètres de jeu :
 *   flair      : chance de repérer le bluff (avant ajustements)
 *   prudence   : 0 = fonce, 1 = ne mise que sûr d'elle
 *   ruse       : chance d'annoncer une autre carte que celle jouée (bluff de table)
 *   imite      : copie la mise du visiteur
 */
export const ADVERSAIRES = Object.freeze([
  Object.freeze({
    id: 'calculatrice',
    nom: 'Véra Lindqvist',
    surnom: 'La Calculatrice',
    style: 'Prudente, précise, ne mise que ce qu\'elle a compté.',
    teinte: 'ambre',
    flair: 0.74, prudence: 0.8, ruse: 0, imite: false,
    repliques: Object.freeze({
      securite: ['La sécurité. Sage. Ennuyeux, mais sage.', 'Zéro jeton ? Vous apprenez vite.'],
      petite: ['Une mise mesurée. J\'approuve.', 'Raisonnable. Les chiffres vous aiment.'],
      grosse: ['Tant que ça ? J\'espère que vous avez lu le cartel.', 'Audacieux. Statistiquement discutable.'],
      tapis: ['Tapis ? Je note. Dans mon carnet des imprudents.'],
      annonce: ['Je mise {mise} sur {carte}. Calcul fait.', '{carte}. {mise}. Pas d\'émotion.'],
      annonceSure: ['{carte}, et j\'en mets {mise}. J\'ai compté deux fois.'],
      gagne: ['Prévisible. Pour moi.', 'Le calcul paie, encore.'],
      perd: ['Une erreur d\'arrondi. Ça n\'arrivera plus.', 'Hm. Variance.'],
      joueurGagne: ['Joli. Vous avez lu, vous.', 'Vous comptez presque aussi bien que moi.'],
      joueurPerd: ['Il fallait relire la deuxième ligne.', 'L\'Oubli vous a eu. Pas moi.'],
      suit: ['Je suis. J\'avais compté large.', 'Relance couverte. Mes chiffres tiennent.'],
      couche: ['Je me couche. Les chiffres ne suivent pas.', 'Trop cher pour une intuition. Je passe.'],
      regard: ['Le bar ne vous dira pas quelle carte ment.', 'Vous comptez les lustres ? Ils sont huit.'],
    }),
  }),
  Object.freeze({
    id: 'flambeur',
    nom: 'Cassius Moreau',
    surnom: 'Le Flambeur',
    style: 'Agressif, bavard, bluffe ses annonces.',
    teinte: 'rouge',
    flair: 0.52, prudence: 0.1, ruse: 0.3, imite: false,
    repliques: Object.freeze({
      securite: ['Sécurité ? Allez, un peu de courage !', 'Zéro ? Vous êtes venu pour le buffet ?'],
      petite: ['Une mise de comptable. Je relance.', 'C\'est tout ? Le salon s\'endort.'],
      grosse: ['Ah ! Enfin quelqu\'un qui joue !', 'Voilà qui réveille la table.'],
      tapis: ['TAPIS ! J\'adore. Je suis.', 'Tout sur la table ? On est faits pour s\'entendre.'],
      annonce: ['{carte}, {mise} jetons. Suivez-moi si vous l\'osez.', 'Je mets {mise} sur {carte}. Évident.'],
      annonceSure: ['{carte}. {mise}. Je le sens dans mes bagues.'],
      gagne: ['Qui doutait de moi ?', 'Le Flambeur ne perd jamais. Presque.'],
      perd: ['Bah. La prochaine est pour moi.', 'J\'ai été trop généreux.'],
      joueurGagne: ['Chanceux. Ça ne durera pas.', 'Vous m\'avez suivi ? Non ? Dommage.'],
      joueurPerd: ['Vous auriez dû m\'écouter. Ou pas.', 'Bienvenue au club des perdants magnifiques.'],
      demasque: ['Quoi ? Un peu de théâtre, c\'est tout.', 'Bien vu. Mais je recommencerai.'],
      suit: ['Je suis, et j\'en remets un !', 'Une relance ? Enfin du spectacle !'],
      couche: ['Je… non. Même moi, je sais m\'arrêter.'],
      regard: ['Vous cherchez la sortie ? Elle est derrière la statue.', 'Hé ! La partie est par ici !'],
    }),
  }),
  Object.freeze({
    id: 'miroir',
    nom: 'Nox',
    surnom: 'Le Miroir',
    style: 'Imite votre mise, suit le dernier gagnant.',
    teinte: 'cyan',
    flair: 0.45, prudence: 0.5, ruse: 0, imite: true,
    repliques: Object.freeze({
      securite: ['Zéro. Je fais comme vous.', 'Votre prudence se reflète.'],
      petite: ['{mise}. Comme vous.', 'Je vous renvoie votre mise.'],
      grosse: ['{mise} ? Alors {mise}.', 'Je reflète. Même montant.'],
      tapis: ['Tapis pour vous, tapis pour moi.'],
      annonce: ['{carte}. Le reflet ne ment pas.', 'Je reflète : {carte}, {mise}.'],
      annonceSure: ['{carte}. Le reflet ne ment pas.'],
      annonceImite: ['{carte}, comme le dernier qui a gagné.', 'Je suis le gagnant d\'avant : {carte}.'],
      gagne: ['Le reflet a vu juste.', 'Merci du modèle.'],
      perd: ['Le miroir s\'est terni.', 'Mauvais reflet.'],
      joueurGagne: ['Je copierai cela.', 'Image enregistrée.'],
      joueurPerd: ['Je ne copierai pas cela.', 'Mauvaise image.'],
      suit: ['Vous relancez ? Je reflète.', 'Même montant, même audace.'],
      couche: ['Ce reflet-là est trop cher.', 'Je ne copie pas cette relance.'],
      regard: ['Je regarde où vous regardez.', 'Le reflet se retourne aussi.'],
    }),
  }),
]);

export const parId = new Map([[CROUPIER.id, CROUPIER], ...ADVERSAIRES.map((b) => [b.id, b])]);

/* ---------- Mémoire d'une partie ---------- */

/** Ce que chaque adversaire retient d'une main à l'autre */
export function memoireVierge() {
  return {
    mains: 0,
    serieJoueur: 0,        // > 0 : victoires d'affilée du visiteur ; < 0 : défaites
    derniereMiseJoueur: 0,
    dernierGagnant: null,  // id de celui qui a gagné le plus à la main d'avant (ou 'joueur')
    choixGagnantPrecedent: null, // carte jouée par ce gagnant
    flambeurDemasque: 0,   // fois où le bluff du Flambeur a été vu
  };
}

/* ---------- Petites aides ---------- */

/** Remplit {carte} et {mise} dans une réplique */
export function formuler(modele, { carte = null, mise = 0 } = {}) {
  return String(modele)
    .replaceAll('{carte}', carte === null ? '' : `${ENSEIGNES[carte]} ${NOMS_ENSEIGNES[carte]}`)
    .replaceAll('{mise}', String(mise));
}

const choisirAutre = (exclu, nb, rnd) => {
  const autres = [];
  for (let i = 0; i < nb; i++) if (i !== exclu) autres.push(i);
  return tirer(autres, rnd);
};

/** Catégorie de la mise du visiteur : sécurité, petite, grosse ou tapis */
export function categorieMise(mise, miseMax, solde) {
  if (mise <= 0) return 'securite';
  if (mise >= solde || (miseMax > 3 && mise >= miseMax)) return 'tapis';
  return mise >= Math.max(2, Math.ceil(miseMax * 0.66)) ? 'grosse' : 'petite';
}

/**
 * Réaction d'un adversaire à la mise que le visiteur est en train de poser.
 * Renvoie null quand le personnage préfère se taire (pour ne pas saturer la table).
 */
export function reagirMise(bot, { mise, miseMax, solde, rnd }) {
  const cat = categorieMise(mise, miseMax, solde);
  // La Calculatrice ne commente que les extrêmes ; le Flambeur commente tout ; le Miroir, une fois sur deux
  if (bot.id === 'calculatrice' && cat === 'petite' && rnd() < 0.6) return null;
  if (bot.id === 'miroir' && rnd() < 0.5) return null;
  const liste = bot.repliques[cat];
  if (!liste?.length) return null;
  return { cat, texte: formuler(tirer(liste, rnd), { mise }) };
}

/**
 * Décision d'un adversaire sur une main.
 *   main       : { cartes: [{ faux }] } (l'IA connaît la main, mais ne « lit » la vérité qu'avec son flair)
 *   niveau     : 1 à 3, la difficulté des bluffs (des bluffs subtils trompent aussi les adversaires)
 *   miseJoueur : la mise que le visiteur vient de poser
 *   miseMax    : mise maximale de la table
 *   pile       : jetons fictifs de l'adversaire
 *   memoire    : memoireVierge() mise à jour
 *   choixGagnantPrecedent : carte jouée par le gagnant de la main d'avant (pour le Miroir), ou null
 * Renvoie { choix, annonce, mise, bluffe, sur, texte }.
 */
export function deciderBot(bot, { main, niveau = 2, miseJoueur = 0, miseMax = 3, pile = PILE_BOT, memoire = memoireVierge(), rnd }) {
  const nb = main.cartes.length;
  const indexFaux = main.cartes.findIndex((c) => c.faux);

  // 1. Le flair : un bluff subtil (niveau 3) trompe davantage, un bluff grossier (niveau 1) moins
  let flair = bot.flair - (niveau - 2) * 0.08;
  // Le Flambeur s'emballe quand le visiteur gagne : il joue plus vite, donc moins bien
  if (bot.id === 'flambeur' && memoire.serieJoueur >= 2) flair -= 0.06;
  // La Calculatrice se méfie quand le visiteur enchaîne : elle relit, donc lit mieux
  if (bot.id === 'calculatrice' && memoire.serieJoueur >= 2) flair += 0.05;
  flair = borner(flair, 0.34, 0.92);
  const voit = rnd() < flair;

  // 2. La carte jouée
  let choix = voit ? indexFaux : choisirAutre(indexFaux, nb, rnd);
  let imite = false;
  if (bot.imite && Number.isInteger(memoire.choixGagnantPrecedent) && rnd() < 0.5) { choix = memoire.choixGagnantPrecedent % nb; imite = true; }
  const sur = choix === indexFaux && voit;

  // 3. La mise
  let mise;
  if (bot.imite) mise = miseJoueur;
  else if (bot.id === 'calculatrice') {
    // ne mise gros que si elle « voit » ; sinon la sécurité ou un jeton
    mise = sur ? (rnd() < 1 - bot.prudence * 0.5 ? miseMax : Math.max(1, miseMax - 1)) : (rnd() < 0.5 ? 0 : 1);
  } else {
    // le Flambeur relance au-dessus du visiteur, et plus fort quand on le provoque
    const relance = miseJoueur + 1 + (memoire.serieJoueur >= 2 ? 1 : 0);
    mise = Math.max(2, relance);
  }
  mise = borner(Math.floor(mise), 0, Math.min(miseMax, pile));

  // 4. L'annonce : la vérité, sauf pour qui a de la ruse (plus encore s'il a déjà été démasqué… par fierté)
  const ruse = bot.ruse + (bot.id === 'flambeur' ? Math.min(0.2, memoire.serieJoueur * 0.05) : 0);
  const bluffe = ruse > 0 && rnd() < ruse;
  const annonce = bluffe ? choisirAutre(choix, nb, rnd) : choix;

  const modeles = imite && bot.repliques.annonceImite ? bot.repliques.annonceImite
    : sur && !bluffe && bot.repliques.annonceSure ? bot.repliques.annonceSure : bot.repliques.annonce;
  const texte = formuler(tirer(modeles, rnd), { carte: annonce, mise });
  return { choix, annonce, mise, bluffe, sur, texte };
}

/** Ce que gagne ou perd un adversaire : même règle que le visiteur (sécurité = +1, cote juste sinon) */
export function deltaBot({ choix, mise }, indexFaux, { securite = 1, nbCartes = 3 } = {}) {
  const juste = choix === indexFaux;
  if (!juste) return -mise;
  return mise > 0 ? gainCoup(mise, nbCartes) : securite;
}

/** Nouvelle pile d'un adversaire ; à zéro, la maison offre un jeton (comme au visiteur) */
export const nouvellePile = (pile, delta, courtoisie = 1) => {
  const p = Math.max(0, pile + delta);
  return p > 0 ? p : courtoisie;
};

/** Mise à jour de la mémoire après une main */
export function memoriser(memoire, { joueurJuste, miseJoueur, gagnant, choixGagnant, flambeurDemasque = false }) {
  const m = { ...memoire };
  m.mains++;
  m.serieJoueur = joueurJuste ? Math.max(1, m.serieJoueur + 1) : Math.min(-1, m.serieJoueur - 1);
  m.derniereMiseJoueur = miseJoueur;
  m.dernierGagnant = gagnant;
  m.choixGagnantPrecedent = Number.isInteger(choixGagnant) ? choixGagnant : null;
  if (flambeurDemasque) m.flambeurDemasque++;
  return m;
}

/** Réplique d'après-main d'un adversaire */
export function repliqueFin(bot, { juste, joueurJuste, demasque, rnd }) {
  if (demasque && bot.repliques.demasque) return tirer(bot.repliques.demasque, rnd);
  // un mot sur son propre sort, ou sur celui du visiteur
  if (rnd() < 0.5) return tirer(bot.repliques[juste ? 'gagne' : 'perd'], rnd);
  return tirer(bot.repliques[joueurJuste ? 'joueurGagne' : 'joueurPerd'], rnd);
}

/**
 * Réponse d'un adversaire à la relance audacieuse du visiteur (sa mise doublée) :
 *   · la Calculatrice ne suit que si elle a « vu » le bluff ;
 *   · le Flambeur suit toujours, et ajoute un jeton s'il le peut ;
 *   · le Miroir suit une fois sur deux.
 * Un adversaire couché abandonne sa mise (piles fictives) ; s'il misait,
 * le visiteur gagne un jeton de prime en trouvant le bluff (voir partie.js).
 * Renvoie { suit, mise, texte }.
 */
export function repondreRelance(bot, decision, { miseMax = 3, pile = PILE_BOT, rnd }) {
  let suit;
  if (bot.id === 'calculatrice') suit = !!decision.sur;
  else if (bot.id === 'flambeur') suit = true;
  else suit = rnd() < 0.5;
  const mise = suit && bot.id === 'flambeur' ? borner(decision.mise + 1, 0, Math.min(miseMax, pile)) : decision.mise;
  return { suit, mise, texte: tirer(bot.repliques[suit ? 'suit' : 'couche'], rnd) };
}

/** Ce que dit un adversaire quand le visiteur tourne la tête loin de la table */
export const repliqueRegard = (bot, rnd) => tirer(bot.repliques.regard, rnd);
