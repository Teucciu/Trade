const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../theme.js');

test('réglages par défaut : thème Graphite, bougies classiques', () => {
  const r = T.resolve({});
  assert.equal(r.scheme, 'dark');
  assert.equal(r.vars['--bg'], T.THEMES.graphite.bg);
  assert.equal(r.chart.up, T.CANDLES.classic.up);
  assert.equal(r.vars['--accent'], T.DEFAULT.accent);
});

test('thème clair et préréglage de bougies', () => {
  const r = T.resolve({ theme: 'light', candles: 'blueOrange' });
  assert.equal(r.scheme, 'light');
  assert.equal(r.chart.bg, T.THEMES.light.bg);
  assert.equal(r.chart.down, T.CANDLES.blueOrange.down);
});

test('couleurs personnalisées : utilisées si valides, ignorées sinon', () => {
  const r = T.resolve({ accent: '#123ABC', up: '#00ff00', down: 'rouge' });
  assert.equal(r.vars['--accent'], '#123abc');
  assert.equal(r.chart.up, '#00ff00');
  assert.equal(r.chart.down, T.CANDLES.classic.down);
  assert.equal(T.resolve({ theme: 'inconnu' }).vars['--bg'], T.THEMES.graphite.bg);
});

test('rgba() depuis une couleur hexadécimale', () => {
  assert.equal(T.rgba('#ff8000', 0.5), 'rgba(255,128,0,0.5)');
});

test('texte lisible sur la couleur d\'accent', () => {
  assert.equal(T.resolve({ accent: '#e9ecf1' }).vars['--on-accent'], '#0b0d11');
  assert.equal(T.resolve({ accent: '#4f7cff' }).vars['--on-accent'], '#ffffff');
  assert.equal(T.resolve({ accent: '#f59e0b' }).vars['--on-accent'], '#0b0d11');
});

test('thème Clair : accent blanc et bougies « mono » restent visibles', () => {
  const r = T.resolve({ theme: 'light', accent: '#e9ecf1', candles: 'mono' });
  assert.equal(r.vars['--accent'], T.THEMES.light.ink);
  assert.notEqual(r.chart.up, '#c9ced8');
  assert.equal(T.resolve({ theme: 'graphite', accent: '#e9ecf1' }).vars['--accent'], '#e9ecf1');
});

test('thème Clair « mono » : hausse et baisse restent distinctes', () => {
  const r = T.resolve({ theme: 'light', candles: 'mono' });
  assert.ok(T.contrast(r.chart.up, r.chart.down) > 2, `${r.chart.up} / ${r.chart.down}`);
});

test('toutes les couleurs de l\'app viennent du thème : long terme, alerte, EMA, vos trades, dégradé du score', () => {
  const r = T.resolve({});
  for (const k of ['--lt', '--lt-soft', '--warn', '--mine', '--mine-soft', '--app', '--ema10', '--ema20', '--ema50', '--score-grad']) assert.ok(r.vars[k], k);
  assert.equal(r.chart.mine, T.MINE); // vos trades : bleu électrique
  assert.equal(r.chart.app, r.chart.up); // conseils de l'app : couleur de hausse (vert par défaut)
  assert.deepEqual(Object.keys(r.chart.ema), ['10', '20', '50', '200']);
  assert.equal(r.chart.ema[200], r.chart.ink);
  assert.equal(r.chart.score[0][1], r.chart.down);
  assert.equal(r.chart.score[r.chart.score.length - 1][1], r.chart.up);
  assert.ok(r.vars['--score-grad'].startsWith('linear-gradient(90deg, ' + r.chart.down));
});

test('le dégradé du score et les zones suivent les couleurs des bougies', () => {
  const r = T.resolve({ candles: 'blueOrange' });
  assert.equal(r.chart.score[0][1], T.CANDLES.blueOrange.down);
  assert.equal(r.chart.score.at(-1)[1], T.CANDLES.blueOrange.up);
  // bougies bleues : vos trades ne peuvent pas être du même bleu que ceux de l'app
  assert.notEqual(r.chart.mine, T.MINE);
  assert.ok(T.distance(r.chart.mine, r.chart.app) > 120);
});

test('thème Clair : couleurs long terme / alerte / vos trades assez contrastées', () => {
  const r = T.resolve({ theme: 'light' });
  for (const k of ['lt', 'warn', 'mine']) assert.ok(T.contrast(r.chart[k], T.THEMES.light.bg) >= 2.5, k + ' ' + r.chart[k]);
});
