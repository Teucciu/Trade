const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const I = require('../i18n.js');
const root = path.join(__dirname, '..');
const views = fs.readdirSync(root).filter(f => /\.js$/.test(f) && !['i18n.js', 'sw.js', 'proof.js', 'patience.js', 'allin.js', 'model.js', 'evo.js'].includes(f));
const src = views.map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('FR et EN : mêmes clés, mêmes variables, aucune vide', () => {
  const fr = Object.keys(I.DICT.fr).sort(), vars = s => (s.match(/\{\w+\}/g) || []).sort().join();
  assert.deepEqual(fr, Object.keys(I.DICT.en).sort());
  for (const k of fr) { assert.ok(I.DICT.fr[k] && I.DICT.en[k], k); assert.equal(vars(I.DICT.fr[k]), vars(I.DICT.en[k]), k); }
});

test('t() : interpolation, langue, clé inconnue', () => {
  I.setLang('en'); assert.equal(I.t('dur.d', { n: 2 }), '2 days');
  I.setLang('fr'); assert.equal(I.t('dur.d', { n: 2 }), '2 jours');
  assert.equal(I.t('clé.inconnue'), 'clé.inconnue');
});

test('chaque clé utilisée dans la page et les scripts existe', () => {
  const used = [...html.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g), ...src.matchAll(/\bt\('([\w.]+)'/g), ...src.matchAll(/'((?:v|st|an|dk|ln|or|f|pf|pt|dw|ap|al|jr|ch|bt|sy)\.[\w.]+)'/g)].map(m => m[1]).filter(k => !k.endsWith('.'));
  assert.ok(used.length > 150);
  for (const k of new Set(used)) assert.ok(k in I.DICT.fr, `clé manquante : ${k}`);
});

test('aucune clé inutilisée', () => {
  const dyn = /^(w|x|pf|dw|an|stage|status|th|cd|iv|set)\./; // clés composées (t('w.' + k)…)
  const unused = Object.keys(I.DICT.fr).filter(k => !dyn.test(k) && !src.includes(`'${k}'`) && !html.includes(`"${k}"`));
  assert.deepEqual(unused, []);
});
