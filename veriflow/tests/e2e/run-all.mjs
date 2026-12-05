// Exécute toute la chaîne de preuve : construction, typage, tests unitaires/intégration, puis les deux scénarios
// de bout en bout. Sous Linux, si `unshare` est disponible, les E2E tournent dans un espace réseau ISOLÉ
// (aucune interface hormis la boucle locale) : preuve que l'application fonctionne sans Internet.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const shots = process.env.VERIFLOW_SHOTS ?? path.join(root, 'tests/e2e/screenshots');
mkdirSync(shots, { recursive: true });
const summary = [];

function run(name, cmd, args, extraEnv = {}) {
  const t = Date.now();
  console.log(`\n▶ ${name}`);
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', env: { ...process.env, VERIFLOW_SHOTS: shots, ...extraEnv } });
  const ok = r.status === 0;
  summary.push({ name, ok, seconds: Math.round((Date.now() - t) / 1000) });
  if (!ok) { console.error(`✘ ${name} (code ${r.status})`); finish(1); }
}
function finish(code) {
  writeFileSync(path.join(shots, 'run-all-summary.json'), JSON.stringify({ at: new Date().toISOString(), summary }, null, 2));
  console.log('\nRésumé :'); for (const s of summary) console.log(`  ${s.ok ? '✔' : '✘'} ${s.name} (${s.seconds} s)`);
  process.exit(code);
}

const linux = process.platform === 'linux';
const isolated = linux && spawnSync('unshare', ['-rn', 'true']).status === 0;
const headless = linux && !process.env.DISPLAY ? ['xvfb-run', '-a'] : [];
const inNetns = (script) => isolated
  ? ['unshare', ['-rn', 'sh', '-c', `python3 tests/e2e/lo-up.py && ${headless.join(' ')} node ${script}`]]
  : headless.length ? [headless[0], [...headless.slice(1), 'node', script]] : [process.execPath, [script]];

run('Construction (web, bureau, serveur)', 'npm', ['run', '-s', 'build']);
run('Vérification des types', 'npm', ['run', '-s', 'typecheck']);
run('Tests unitaires et d\'intégration', 'npx', ['vitest', 'run']);
run(`E2E bureau${isolated ? ' — réseau coupé' : ''}`, ...inNetns('tests/e2e/desktop.e2e.mjs'));
run(`E2E en ligne + synchronisation${isolated ? ' — boucle locale uniquement' : ''}`, ...inNetns('tests/e2e/web-sync.e2e.mjs'));
finish(0);
