const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../theme.js');

test('thèmes : textes et couleurs lisibles (contraste AA) pour chaque thème et couleur de zone', () => {
  for (const theme of Object.keys(T.THEMES)) for (const accent of T.ACCENTS) {
    const v = T.resolve({ theme, accent }).vars, n = `${theme} ${accent}`;
    for (const bg of ['--bg', '--surface']) { assert.ok(T.contrast(v['--ink'], v[bg]) >= 7, n); assert.ok(T.contrast(v['--muted'], v[bg]) >= 4.5, n + ' muted ' + bg); }
    assert.ok(T.contrast(v['--on-accent'], v['--accent']) >= 4.5, n + ' bouton');
    for (const k of ['--accent-text', '--up', '--down']) assert.ok(T.contrast(v[k], v['--surface']) >= 4.4, `${n} ${k}`);
    assert.ok(T.contrast(v['--mine'], v['--bg']) >= 4, n + ' vos trades');
  }
});

test('thème inconnu ou d\'avant la v23 : repli propre ; vos trades restent distincts des bougies', () => {
  assert.equal(T.resolve({ theme: 'x' }).vars['--bg'], T.THEMES.abysse.bg);
  assert.equal(T.resolve({ theme: 'light' }).scheme, 'light');
  assert.equal(T.resolve(null).scheme, 'dark');
  const c = T.resolve({ candles: 'blueOrange' }).chart;
  assert.ok(T.distance(c.mine, c.up) > 60);
  assert.equal(T.resolve({ up: '#123456', theme: 'clair' }).chart.up, '#123456');
});
