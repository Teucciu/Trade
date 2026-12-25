/*
 * Écrit dans sw.js l'empreinte de chaque fichier de l'app : node scripts/version.js [v51]
 * Sans argument, garde le numéro de version. L'empreinte suffit à créer une nouvelle version sur les appareils.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f));

/** Tous les fichiers dont l'app a besoin : ceux de la page, puis police, images et manifeste. */
function list() {
  const html = String(read('index.html')), scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  return ['index.html', 'style.css', 'manifest.webmanifest', 'vendor/archivo.woff2', ...scripts, 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
}
const hash = f => crypto.createHash('sha256').update(read(f)).digest('hex').slice(0, 12);
const block = () => 'const FILES = {\n' + list().map(f => `  '${f}': '${hash(f)}',\n`).join('') + '};';
const current = () => /const FILES = \{[\s\S]*?\n\};/.exec(String(read('sw.js')))[0];

if (require.main === module) {
  let s = String(read('sw.js')).replace(current(), block);
  if (process.argv[2]) s = s.replace(/const VERSION = '[^']+'/, `const VERSION = '${process.argv[2]}'`);
  fs.writeFileSync(path.join(ROOT, 'sw.js'), s);
  console.log(/const VERSION = '([^']+)'/.exec(s)[1], list().length, 'fichiers');
}
module.exports = { list, block, current };
