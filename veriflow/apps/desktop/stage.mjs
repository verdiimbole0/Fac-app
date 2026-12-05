// Prépare le dossier applicatif à empaqueter (apps/desktop/app) : code compilé + seules dépendances d'exécution
// (modules natifs N-API, binaires préconstruits pour la plateforme courante). À lancer SUR la plateforme cible
// (Windows pour l'installateur Windows) : les binaires natifs sont propres à chaque système.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const rootPkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const dist = path.join(here, 'dist');
if (!existsSync(path.join(dist, 'main.cjs'))) throw new Error('Lancez d\'abord npm run build.');
const out = path.join(here, 'app');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(dist, out, { recursive: true });

const RUNTIME = ['better-sqlite3-multiple-ciphers', '@node-rs/argon2'];
const pkg = {
  name: 'veriflow',
  productName: 'VERIFLOW',
  version: rootPkg.version,
  description: rootPkg.description,
  author: 'VERIFLOW',
  license: rootPkg.license,
  main: 'main.cjs',
  dependencies: Object.fromEntries(RUNTIME.map((d) => [d, rootPkg.dependencies[d]])),
};
writeFileSync(path.join(out, 'package.json'), JSON.stringify(pkg, null, 2));
// Versions exactes, SANS exécuter de scripts tiers : les modules natifs embarquent leurs binaires N-API préconstruits
// (better-sqlite3-multiple-ciphers : prebuilds/<plateforme>.node ; @node-rs/argon2 : paquet optionnel par plateforme).
execSync('npm install --omit=dev --ignore-scripts --no-audit --no-fund --no-package-lock', { cwd: out, stdio: 'inherit' });
console.log('dossier applicatif prêt →', out);
