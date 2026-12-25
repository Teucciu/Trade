const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('hors ligne : chaque script de la page est dans le cache du service worker', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), V = require('../scripts/version.js');
  assert.equal(V.current(), V.block(), 'fichiers modifiés : lancez node scripts/version.js');
  assert.ok(String(fs.readFileSync(__dirname + '/../feed.js')).includes(`const ENGINE = '${V.engine()}'`), 'calcul des zones modifié : lancez node scripts/version.js');
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  assert.ok(scripts.length >= 8);
  for (const s of scripts) {
    assert.ok(sw.includes(`'${s}'`), `${s} absent de sw.js`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', s)), `${s} introuvable`);
  }
});
