// Le jeu préparé : la banque relue doit toujours permettre une main jouable
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { composerMain, entreeBanque, planLocal, jokerLocal } from '../js/casse/repli.js';

const lire = async (f) => JSON.parse(await readFile(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const { oeuvres } = await lire('oeuvres.json');
const musee = await lire('musee.json');
const bluffs = await lire('bluffs.json');
const casse = await lire('casse.json');
const parId = new Map(oeuvres.map((o) => [o.id, o]));

test('chaque main compte trois cartes, dont un seul bluff, quelle que soit l\'œuvre', () => {
  for (const o of oeuvres) {
    for (const essai of [0, 1, 2]) {
      const m = composerMain(o, { banque: bluffs, essai });
      assert.equal(m.cartes.length, 3, o.id);
      assert.equal(m.cartes.filter((c) => c.faux).length, 1, o.id);
      const faux = m.cartes.find((c) => c.faux);
      assert.ok(faux.verite && faux.verite.length >= 8, `${o.id} : vérité manquante`);
      assert.ok(!m.cartes.filter((c) => !c.faux).some((c) => c.texte === faux.texte), `${o.id} : bluff identique à une carte vraie`);
    }
  }
});

test('la banque couvre toutes les œuvres', () => {
  const manquantes = oeuvres.filter((o) => !entreeBanque(bluffs, o.id)).map((o) => o.id);
  assert.deepEqual(manquantes, []);
});

test('le Plan B n\'écarte jamais la bonne réponse', () => {
  for (const s of musee.salles.filter((x) => !x.quiz.ouverte)) {
    const p = planLocal(s, { parId, recus: new Set(), plans: casse.plans });
    assert.notEqual(p.b.ecarte, s.quiz.bonne, s.id);
    assert.ok(p.b.ecarte >= 0 && p.b.ecarte < s.quiz.choix.length, s.id);
  }
});

test('le Wildcard porte sur une œuvre de la salle', () => {
  for (const s of musee.salles) {
    const liste = oeuvres.filter((o) => o.salle === s.id);
    const j = jokerLocal(s, { oeuvres: liste, banque: bluffs });
    assert.ok(liste.some((o) => o.id === j.oeuvre), s.id);
    assert.equal(typeof j.vraie, 'boolean');
    if (!j.vraie) assert.ok(j.verite);
  }
});
