// La couche Ocean's Eleven : catalogue et déblocage des références
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

let H;
before(async () => {
  // heist.js touche au DOM seulement à l'usage : un document minimal suffit pour l'importer
  globalThis.document ??= { getElementById: () => null, querySelector: () => null };
  H = await import('../js/ui/heist.js');
});

test('onze références, onze places dans l\'équipe, identifiants uniques', () => {
  assert.equal(H.REFERENCES.length, 11);
  assert.equal(H.EQUIPE.length, 11);
  assert.equal(new Set(H.REFERENCES.map((r) => r.id)).size, 11);
  for (const r of H.REFERENCES) for (const k of ['titre', 'fr', 'quand', 'clin']) assert.ok(r[k], `${r.id}.${k}`);
});

test('chaque événement débloque la bonne référence', () => {
  assert.deepEqual(H.refsPour('casse', { id: 'crispr', trouve: true, mise: 0, delta: 1 }), ['rusty-bluff']);
  assert.deepEqual(H.refsPour('casse', { id: 'crispr', trouve: false, mise: 2, delta: -2 }), ['house-wins']);
  assert.deepEqual(H.refsPour('casse', { salle: 'vivant', carte: 'b', delta: -2 }), ['inside-man']);
  assert.deepEqual(H.refsPour('casse', { salle: 'vivant', juste: true, delta: 3 }), ['pinch']);
  assert.deepEqual(H.refsPour('casse', { salle: 'vivant', juste: false, delta: 0 }), []);
  assert.deepEqual(H.refsPour('casse', { salle: 'vivant', mise: 2, juste: true, delta: 4 }), ['bellagio-vault']);
  assert.deepEqual(H.refsPour('casse', { salle: 'vivant', mise: 0, juste: true, delta: 1 }), []);
  assert.deepEqual(H.refsPour('casse', { salle: 'vivant', mise: 3, juste: false, delta: -3 }), ['house-wins']);
  assert.deepEqual(H.refsPour('profil', { profil: 'cerveau' }), ['crew']);
  assert.deepEqual(H.refsPour('profil', { profil: null }), []);
  assert.deepEqual(H.refsPour('profil', { highRoller: true }), ['high-roller']);
  assert.deepEqual(H.refsPour('final', {}, { final: { savoirs: [] } }), ['clair-de-lune']);
  assert.deepEqual(H.refsPour('transmis', {}, { authentifies: 11 }), ['eleven']);
  assert.deepEqual(H.refsPour('transmis', {}, { authentifies: 10 }), []);
});
