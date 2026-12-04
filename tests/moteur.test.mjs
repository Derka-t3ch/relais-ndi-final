// Règles et calculs de la Table de Casse (fonctions pures)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REGLES_DEFAUT, fusionRegles, cote, gainCoup, esperance, lecture, conseil, niveauPour,
  aleatoire, melanger, signe, appliquerProfil, PROFILS, HIGH_ROLLER_MAX,
} from '../js/casse/moteur.js';

test('la cote est équitable : espérance nulle au hasard', () => {
  for (const n of [2, 3, 4]) {
    for (const mise of [1, 2, 3]) assert.ok(Math.abs(esperance(mise, n, 1 / n)) < 1e-12);
  }
  assert.equal(cote(3), 2);
  assert.equal(gainCoup(3, 3), 6);
});

test('la lecture du croupier ne descend jamais sous le hasard ni ne dépasse 95 %', () => {
  const vide = lecture({ nbChoix: 3 });
  assert.equal(vide.estimee, 1 / 3);
  const plein = lecture({ nbChoix: 3, cleRecue: true, partRecus: 1, partAuthentifies: 1, planA: true });
  assert.equal(plein.estimee, 0.95);
  assert.equal(conseil(plein.estimee), 'coup');
  assert.equal(conseil(vide.estimee), 'securite');
});

test('le niveau des bluffs suit le bilan du joueur', () => {
  assert.equal(niveauPour(0, 0), 2);
  assert.equal(niveauPour(4, 0), 3);
  assert.equal(niveauPour(0, 4), 1);
});

test('les tirages sont reproductibles', () => {
  const a = melanger([1, 2, 3, 4, 5], aleatoire('x'));
  const b = melanger([1, 2, 3, 4, 5], aleatoire('x'));
  assert.deepEqual(a, b);
  assert.deepEqual([...a].sort(), [1, 2, 3, 4, 5]);
});

test('signe utilise le vrai signe moins', () => {
  assert.equal(signe(3), '+3');
  assert.equal(signe(-2), '−2');
  assert.equal(signe(0), '0');
});

test('fusionRegles complète sans écraser les plans', () => {
  const r = fusionRegles({ depart: 5, plans: { b: 4 } });
  assert.equal(r.depart, 5);
  assert.deepEqual(r.plans, { a: 1, b: 4, w: 1 });
});

test('chaque rôle change une seule règle, sans toucher aux cotes', () => {
  const base = fusionRegles();
  assert.equal(appliquerProfil(base, { profil: 'cerveau' }).plans.a, 0);
  assert.equal(appliquerProfil(base, { profil: 'stratege' }).plans.b, 1);
  assert.equal(appliquerProfil(base, { profil: 'prodige' }).securite, 2);
  assert.deepEqual(appliquerProfil(base, { profil: 'inconnu' }), base);
  for (const id of Object.keys(PROFILS)) {
    const r = appliquerProfil(base, { profil: id });
    assert.equal(r.miseMax, REGLES_DEFAUT.miseMax);
  }
  assert.equal(base.plans.a, 1, 'les règles de base ne sont pas modifiées');
});

test('le mode High Roller relève la mise maximale, et se cumule avec un rôle', () => {
  const r = appliquerProfil(fusionRegles(), { profil: 'cerveau', highRoller: true });
  assert.equal(r.miseMax, HIGH_ROLLER_MAX);
  assert.equal(r.plans.a, 0);
});
