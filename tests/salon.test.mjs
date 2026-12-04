// Le Salon Souterrain : IA des adversaires, déroulé d'une main, portraits (fonctions pures)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aleatoire, esperance } from '../js/casse/moteur.js';
import {
  ADVERSAIRES, memoireVierge, deciderBot, deltaBot, nouvellePile, categorieMise, reagirMise, memoriser, formuler,
} from '../js/salon/bots.js';
import { creerPartie, oeuvrePourMain, CONSIGNES } from '../js/salon/partie.js';
import { portraitSVG, IDS_PORTRAITS, portraitPour, enregistrerSource } from '../js/salon/portraits.js';

const main = (faux = 1) => ({ oeuvre: 'x', cartes: [0, 1, 2].map((i) => ({ texte: `carte ${i}`, faux: i === faux, verite: i === faux ? 'la vérité' : undefined })) });
const parId = Object.fromEntries(ADVERSAIRES.map((b) => [b.id, b]));

test('trois adversaires aux personnalités distinctes', () => {
  assert.equal(ADVERSAIRES.length, 3);
  assert.equal(new Set(ADVERSAIRES.map((b) => b.id)).size, 3);
  const flairs = ADVERSAIRES.map((b) => b.flair);
  assert.ok(parId.calculatrice.flair > parId.flambeur.flair, 'la Calculatrice lit mieux que le Flambeur');
  assert.ok(parId.flambeur.ruse > 0 && parId.calculatrice.ruse === 0, 'seul le Flambeur bluffe ses annonces');
  assert.ok(flairs.every((f) => f > 0 && f < 1));
});

test('la Calculatrice repère le bluff plus souvent que le hasard, le Flambeur mise toujours', () => {
  const rnd = aleatoire('salon-test');
  let vus = 0, misesFlambeur = 0, annoncesFausses = 0;
  const N = 2000;
  for (let n = 0; n < N; n++) {
    const m = main(n % 3);
    const c = deciderBot(parId.calculatrice, { main: m, rnd, miseMax: 3 });
    if (c.choix === n % 3) vus++;
    assert.equal(c.annonce, c.choix, 'la Calculatrice annonce toujours la vérité');
    const f = deciderBot(parId.flambeur, { main: m, rnd, miseJoueur: 1, miseMax: 3 });
    if (f.mise >= 2) misesFlambeur++;
    if (f.bluffe) { annoncesFausses++; assert.notEqual(f.annonce, f.choix); }
  }
  assert.ok(vus / N > 0.6, `taux de la Calculatrice : ${vus / N}`);
  assert.equal(misesFlambeur, N);
  assert.ok(annoncesFausses / N > 0.15 && annoncesFausses / N < 0.5, `bluffs du Flambeur : ${annoncesFausses / N}`);
});

test('le Miroir copie la mise du visiteur, dans les limites de la table', () => {
  const rnd = aleatoire('miroir');
  for (const mise of [0, 1, 3]) assert.equal(deciderBot(parId.miroir, { main: main(), rnd, miseJoueur: mise, miseMax: 3 }).mise, mise);
  assert.equal(deciderBot(parId.miroir, { main: main(), rnd, miseJoueur: 5, miseMax: 3, pile: 2 }).mise, 2);
});

test('les adversaires jouent à la cote juste, comme le visiteur', () => {
  assert.equal(deltaBot({ choix: 1, mise: 2 }, 1), 4);
  assert.equal(deltaBot({ choix: 0, mise: 2 }, 1), -2);
  assert.equal(deltaBot({ choix: 1, mise: 0 }, 1), 1);
  assert.ok(Math.abs(esperance(2, 3, 1 / 3)) < 1e-12);
  assert.equal(nouvellePile(2, -2), 1, 'à zéro, la maison offre un jeton');
  assert.equal(nouvellePile(5, 4), 9);
});

test('les réactions suivent la mise posée', () => {
  assert.equal(categorieMise(0, 3, 11), 'securite');
  assert.equal(categorieMise(1, 3, 11), 'petite');
  assert.equal(categorieMise(3, 3, 11), 'grosse');
  assert.equal(categorieMise(4, 4, 4), 'tapis');
  const r = reagirMise(parId.flambeur, { mise: 3, miseMax: 3, solde: 11, rnd: () => 0 });
  assert.ok(r && r.texte.length > 5);
  assert.match(formuler('{carte}, {mise} jetons', { carte: 1, mise: 2 }), /♥ cœur, 2 jetons/);
});

test('la mémoire retient la série du visiteur et le dernier gagnant', () => {
  let m = memoireVierge();
  m = memoriser(m, { joueurJuste: true, miseJoueur: 2, gagnant: 'joueur', choixGagnant: 1 });
  m = memoriser(m, { joueurJuste: true, miseJoueur: 3, gagnant: 'flambeur', choixGagnant: 2 });
  assert.equal(m.serieJoueur, 2);
  assert.equal(m.dernierGagnant, 'flambeur');
  assert.equal(m.choixGagnantPrecedent, 2);
  m = memoriser(m, { joueurJuste: false, miseJoueur: 0, gagnant: 'calculatrice', choixGagnant: 0 });
  assert.equal(m.serieJoueur, -1);
});

test('une main complète : mise, donne, adversaires, choix, révélation, résultat', async () => {
  let solde = 11;
  const evenements = [];
  const reglements = [];
  const p = creerPartie({
    regles: () => ({ miseMax: 3, securite: 1, courtoisie: 1 }),
    solde: () => solde,
    donner: async () => main(2),
    regler: ({ mise, trouve }) => { const delta = trouve ? mise * 2 || 1 : -mise; solde += delta; reglements.push({ mise, trouve }); return { delta, offert: 0 }; },
    rnd: aleatoire('main'),
    attendre: async () => {},
    surEvenement: (type, d) => evenements.push([type, d]),
  });
  p.commencer();
  assert.equal(p.etat().phase, 'mise');
  assert.equal(p.miser(9), 3, 'la mise est bornée par la table');
  assert.equal(p.miser(2), 2);
  assert.equal(await p.choisir(0), null, 'on ne choisit pas avant la donne');
  assert.equal(await p.validerMise(), true);
  assert.equal(p.etat().phase, 'choix');
  assert.equal(evenements.filter(([t]) => t === 'miseBot').length, 3, 'chaque adversaire mise');
  const r = await p.choisir(2);
  assert.equal(r.trouve, true);
  assert.equal(r.delta, 4);
  assert.equal(solde, 15);
  assert.deepEqual(reglements, [{ mise: 2, trouve: true }]);
  assert.equal(p.etat().phase, 'resultat');
  const titres = evenements.filter(([t]) => t === 'consigne').map(([, d]) => d.titre);
  for (const attendu of [CONSIGNES.mise.titre, CONSIGNES.adversaires.titre, CONSIGNES.choix.titre, CONSIGNES.trouve.titre]) assert.ok(titres.includes(attendu), attendu);
  assert.ok(titres.some((t) => t.startsWith('Résultat')));
  // la révélation ne fuit pas la bonne réponse avant le choix
  const donne = evenements.find(([t]) => t === 'donne')[1];
  assert.ok(donne.cartes.every((c) => !('faux' in c)));
  assert.equal(p.mainSuivante(), true);
  assert.equal(p.etat().phase, 'mise');
  assert.equal(p.etat().numero, 2);
});

test('les savoirs reçus passent d\'abord à la table', () => {
  const oeuvres = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
  const recus = new Set(['b', 'c', 'e']);
  for (let n = 0; n < 6; n++) assert.ok(recus.has(oeuvrePourMain(oeuvres, recus, n, 4).id));
  assert.ok(oeuvrePourMain(oeuvres, new Set(['a']), 0, 0), 'trop peu de savoirs reçus : tout le musée');
});

test('quatre portraits SVG autonomes, et repli sans réseau', async () => {
  assert.deepEqual([...IDS_PORTRAITS].sort(), ['calculatrice', 'croupier', 'flambeur', 'miroir']);
  for (const id of IDS_PORTRAITS) {
    const s = portraitSVG(id);
    assert.match(s, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    assert.ok(s.length > 3000, `${id} : portrait détaillé`);
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(s), `${id} : aucune ressource externe`);
  }
  // une source externe qui échoue ne casse rien : on revient au SVG
  enregistrerSource(async () => { throw new Error('pas de clé'); });
  const p = await portraitPour('flambeur');
  assert.equal(p.origine, 'svg');
  assert.match(p.url, /^data:image\/svg\+xml/);
});
