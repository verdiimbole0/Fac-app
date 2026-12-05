// Construit le processus principal et le preload (esbuild), et copie l'interface web compilée.
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(import.meta.dirname, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const alias = {
  '@veriflow/core': path.join(root, 'packages/core/src/index.ts'),
  '@veriflow/reporting': path.join(root, 'packages/reporting/src/index.ts'),
  '@veriflow/services': path.join(root, 'packages/services/src/index.ts'),
};
const common = { bundle: true, platform: 'node', target: 'node22', format: 'cjs', sourcemap: false, legalComments: 'none', alias, logLevel: 'warning' };
await build({ ...common, entryPoints: [path.join(import.meta.dirname, 'src/main.ts')], outfile: path.join(out, 'main.cjs'), external: ['electron', 'better-sqlite3-multiple-ciphers', '@node-rs/argon2'] });
await build({ ...common, entryPoints: [path.join(import.meta.dirname, 'src/preload.ts')], outfile: path.join(out, 'preload.cjs'), external: ['electron'] });
const web = path.join(root, 'apps/web/dist');
if (!existsSync(path.join(web, 'index.html'))) throw new Error('Interface web absente : lancez d\'abord npm run build:web');
cpSync(web, path.join(out, 'web'), { recursive: true });
console.log('desktop build OK →', out);
