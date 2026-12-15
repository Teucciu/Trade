const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const I = require('../i18n.js');

test('FR et EN ont exactement les mêmes clés, aucune vide', () => {
  const fr = Object.keys(I.DICT.fr).sort(), en = Object.keys(I.DICT.en).sort();
  assert.deepEqual(fr, en);
  for (const l of ['fr', 'en']) for (const k of fr) assert.ok(I.DICT[l][k].length > 0, `${l}.${k} vide`);
});

test('t() : interpolation et langue', () => {
  I.setLang('en');
  assert.equal(I.t('list.tested', { n: 2 }), 'tested 2×');
  I.setLang('fr');
  assert.equal(I.t('list.tested', { n: 2 }), 'testée 2×');
  assert.equal(I.t('clé.inconnue'), 'clé.inconnue');
});

test('en français, les termes de trading restent en anglais', () => {
  const fr = I.DICT.fr;
  assert.equal(fr['zone.demand'], 'Demand zone');
  assert.equal(fr['zone.supply'], 'Supply zone');
  for (const k of ['f.timeframe', 's.winRate', 's.drawdown', 's.profitFactor', 'f.sl', 'f.tp', 'bt.run'])
    assert.match(fr[k], /Timeframe|Win rate|Drawdown|Profit factor|Stop loss|Take profit|Backtest/i);
});

test('chaque data-i18n de index.html existe dans le dictionnaire', () => {
  const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  const keys = [...html.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g)].map(m => m[1]);
  assert.ok(keys.length > 20);
  for (const k of keys) assert.ok(k in I.DICT.fr, `clé manquante : ${k}`);
});
