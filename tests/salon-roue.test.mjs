// Le Salon Souterrain, v2 : roue du Sablier, relance audacieuse, Plan B, historique, regard
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aleatoire } from '../js/casse/moteur.js';
import { ADVERSAIRES, repondreRelance, repliqueRegard } from '../js/salon/bots.js';
import { creerPartie, HISTORIQUE_MAX, CONSIGNES } from '../js/salon/partie.js';
import {
  CASES, ROUGES, PARIS, TYPES_PARIS, couleur, coteRoue, gagnant, gainRoue, pariValide, tirage, nomPari, decrireNumero,
} from '../js/salon/roue.js';

const main = (faux = 1) => ({ oeuvre: 'x', titre: 'X', cartes: [0, 1, 2].map((i) => ({ texte: `carte ${i}`, faux: i === faux, verite: i === faux ? 'vrai' : undefined })) });
const parId = Object.fromEntries(ADVERSAIRES.map((b) => [b.id, b]));
const paris = () => TYPES_PARIS.map((type) => (type === 'plein' ? { type, numero: 17 } : { type }));

test('la roue : 37 cases, 18 rouges, le 0 est d\'or', () => {
  assert.equal(CASES, 37);
  assert.equal(ROUGES.size, 18);
  assert.equal(couleur(0), 'or');
  assert.equal(couleur(1), 'rouge');
  assert.equal(couleur(2), 'noir');
  for (const p of paris()) assert.ok(pariValide(p), p.type);
  assert.equal(pariValide({ type: 'plein', numero: 0 }), false, 'on ne joue pas le 0 en plein');
  assert.equal(pariValide({ type: 'jaune' }), false);
});

test('chaque pari de la roue est à cote juste : espérance nulle sur les 37 cases', () => {
  for (const p of paris()) {
    let total = 0, gagnants = 0;
    for (let n = 0; n < CASES; n++) { total += gainRoue(p, 3, n); if (gagnant(p, n)) gagnants++; }
    assert.equal(total, 0, `${p.type} : espérance nulle`);
    assert.equal(gagnants, PARIS[p.type].cases, `${p.type} : ${PARIS[p.type].cases} cases gagnantes`);
  }
  assert.equal(coteRoue('rouge'), 1);
  assert.equal(coteRoue('zone2'), 2);
  assert.equal(coteRoue('plein'), 35);
  assert.equal(gainRoue({ type: 'rouge' }, 4, 0), 0, 'le 0 rend la mise');
  assert.equal(gainRoue({ type: 'plein', numero: 17 }, 1, 17), 35);
});

test('le tirage reste dans la roue, les libellés sont clairs', () => {
  const rnd = aleatoire('roue');
  const vus = new Set();
  for (let i = 0; i < 3000; i++) { const n = tirage(rnd); assert.ok(n >= 0 && n < CASES); vus.add(n); }
  assert.equal(vus.size, CASES, 'toutes les cases sortent');
  assert.equal(tirage(() => 0.99999999), 36);
  assert.equal(nomPari({ type: 'plein', numero: 7 }), 'Numéro 7');
  assert.match(decrireNumero(17), /17 · noir · impair · zone 13 à 24/);
  assert.match(decrireNumero(0), /rend les mises/);
});

test('la relance : la Calculatrice ne suit que si elle a vu, le Flambeur suit et rajoute', () => {
  const rnd = aleatoire('relance');
  assert.equal(repondreRelance(parId.calculatrice, { mise: 2, sur: false }, { rnd }).suit, false);
  assert.equal(repondreRelance(parId.calculatrice, { mise: 2, sur: true }, { rnd }).suit, true);
  const f = repondreRelance(parId.flambeur, { mise: 2 }, { miseMax: 3, rnd });
  assert.equal(f.suit, true);
  assert.equal(f.mise, 3);
  let suit = 0;
  for (let i = 0; i < 400; i++) if (repondreRelance(parId.miroir, { mise: 1 }, { rnd }).suit) suit++;
  assert.ok(suit > 140 && suit < 260, 'le Miroir suit une fois sur deux');
  for (const b of ADVERSAIRES) assert.ok(repliqueRegard(b, rnd).length > 5);
});

/** Une partie de test : un état partagé minimal qui applique les mêmes règles que etat.js */
function partieTest({ solde = 11, rnd = aleatoire('v2'), faux = 2 } = {}) {
  const ev = [];
  const etat = { solde, reglements: [], plans: 0 };
  const p = creerPartie({
    regles: () => ({ miseMax: 3, securite: 1, courtoisie: 1, plans: { b: 2 } }),
    solde: () => etat.solde,
    donner: async () => main(faux),
    regler: ({ mise, trouve, nbCartes, bonus, roue }) => {
      const cartes = trouve ? (mise ? mise * (nbCartes - 1) : 1) + bonus : -mise;
      const r = roue ? { numero: roue.numero, mise: roue.mise, delta: gainRoue(roue.pari, roue.mise, roue.numero) } : null;
      const delta = cartes + (r?.delta || 0);
      etat.solde += delta;
      etat.reglements.push({ mise, trouve, nbCartes, bonus, roue: r });
      return { delta, offert: 0, roue: r };
    },
    payerPlan: () => { if (etat.solde < 2) return null; etat.solde -= 2; etat.plans++; return 2; },
    rnd,
    attendre: async () => {},
    surEvenement: (type, d) => ev.push([type, d]),
  });
  return { p, ev, etat };
}

test('le pari de la roue : borné par le solde, réglé avec la main, dans l\'historique', async () => {
  const { p, ev, etat } = partieTest({ solde: 4 });
  p.commencer();
  p.miser(3);
  assert.equal(p.parier({ type: 'rouge', mise: 3 }).mise, 1, 'mise + pari ne dépassent pas le solde');
  assert.equal(p.miser(3), 3);
  assert.equal(p.parier({ type: 'plein', numero: 0, mise: 1 }), null, 'pari invalide : retiré');
  p.parier({ type: 'pair', mise: 1 });
  assert.equal(p.etat().max, 3);
  await p.validerMise();
  const r = await p.choisir(2);
  assert.ok(r.roue, 'la roue a tourné');
  assert.ok(Number.isInteger(r.roue.numero));
  assert.equal(etat.reglements.length, 1, 'un seul règlement pour la main et la roue');
  assert.equal(etat.reglements[0].roue.mise, 1);
  assert.ok(ev.some(([t]) => t === 'roue'));
  const res = ev.find(([t]) => t === 'resultat')[1];
  assert.equal(res.historique.length, 1);
  assert.equal(res.historique[0].roue.numero, r.roue.numero);
  assert.ok(ev.filter(([t]) => t === 'consigne').some(([, d]) => d.sous.includes('Roue')), 'le calcul détaille la roue');
});

test('la relance audacieuse double la mise ; un adversaire couché vaut une prime', async () => {
  // rnd fixe : la Calculatrice voit mal (0.9 > flair), le Miroir se couche (0.9 ≥ 0.5)
  const { p, ev, etat } = partieTest({ rnd: () => 0.9 });
  p.commencer();
  p.miser(1);
  await p.validerMise();
  assert.equal(p.tactiques().relance, true);
  const r = await p.relancer();
  assert.equal(r.mise, 2);
  assert.ok(r.couches.includes('calculatrice'));
  assert.equal(await p.relancer(), null, 'une seule relance par main');
  assert.ok(ev.some(([t, d]) => t === 'consigne' && d.titre === CONSIGNES.relance.titre));
  const res = await p.choisir(2);
  assert.equal(res.mise, 2);
  assert.equal(res.prime, r.prime);
  assert.equal(etat.reglements[0].bonus, r.prime);
  assert.ok(res.bots.find((b) => b.id === 'calculatrice').couche);
  p.mainSuivante();
  assert.equal(p.etat().mise, 1, 'la main suivante repropose la mise d\'avant la relance');
});

test('pas de relance sans mise', async () => {
  const { p } = partieTest();
  p.commencer();
  p.miser(0);
  await p.validerMise();
  assert.equal(p.tactiques().relance, false);
  assert.equal(await p.relancer(), null);
});

test('le Plan B écarte une carte vraie : deux cartes, cote 1 contre 1', async () => {
  const { p, ev, etat } = partieTest({ faux: 1 });
  p.commencer();
  p.miser(2);
  await p.validerMise();
  const b = p.planB();
  assert.ok(b);
  assert.notEqual(b.index, 1, 'jamais la carte qui ment');
  assert.equal(etat.plans, 1);
  assert.equal(p.planB(), null, 'un seul Plan B par main');
  assert.equal(await p.choisir(b.index), null, 'la carte écartée ne se joue plus');
  const r = await p.choisir(1);
  assert.equal(r.trouve, true);
  assert.equal(etat.reglements[0].nbCartes, 2);
  assert.equal(r.deltaCartes, 2, '2 jetons misés, cote 1 contre 1');
  assert.equal(r.net, 0, 'moins les 2 jetons du Plan B');
  assert.ok(ev.some(([t]) => t === 'planB'));
});

test('le Plan B demande des jetons libres', async () => {
  const { p } = partieTest({ solde: 3 });
  p.commencer();
  p.miser(3);
  await p.validerMise();
  assert.equal(p.tactiques().planB, false);
  assert.equal(p.planB(), null);
});

test('enchaînement instantané et historique borné', async () => {
  const { p } = partieTest({ solde: 30 });
  p.commencer();
  p.miser(1);
  await p.validerMise();
  await p.choisir(0);
  for (let i = 0; i < HISTORIQUE_MAX + 2; i++) {
    assert.equal(await p.rejouer(), true);
    assert.equal(p.etat().phase, 'choix');
    assert.equal(p.etat().mise, 1, 'même mise');
    await p.choisir(i % 3);
  }
  assert.equal(p.etat().historique.length, HISTORIQUE_MAX);
  assert.equal(p.etat().historique[0].main, HISTORIQUE_MAX + 3);
  assert.ok(p.regard().texte, 'un adversaire commente le regard qui s\'égare');
});
