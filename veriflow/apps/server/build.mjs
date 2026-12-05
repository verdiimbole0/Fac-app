import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(import.meta.dirname, 'dist');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
await build({
  entryPoints: [path.join(import.meta.dirname, 'src/main.ts')], outfile: path.join(out, 'server.cjs'), bundle: true, platform: 'node', target: 'node22', format: 'cjs',
  external: ['better-sqlite3-multiple-ciphers', '@node-rs/argon2'], legalComments: 'none', logLevel: 'warning',
  alias: { '@veriflow/core': path.join(root, 'packages/core/src/index.ts'), '@veriflow/reporting': path.join(root, 'packages/reporting/src/index.ts'), '@veriflow/services': path.join(root, 'packages/services/src/index.ts') },
});
const web = path.join(root, 'apps/web/dist');
if (existsSync(path.join(web, 'index.html'))) cpSync(web, path.join(out, 'web'), { recursive: true });
console.log('server build OK →', out);
