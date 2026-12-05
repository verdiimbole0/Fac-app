// Vérifie l'application EMPAQUETÉE (release/linux-unpacked) : fusibles et refus du débogage à distance actifs,
// démarrage réel de l'interface (capture de l'écran virtuel), modules natifs chargés.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '../..');
const bin = path.join(root, 'release/linux-unpacked/veriflow');
const shots = process.env.VERIFLOW_SHOTS ?? path.join(root, 'tests/e2e/screenshots');
const ok = (m) => console.log(`  ✔ ${m}`);
const tmp = () => mkdtempSync(path.join(tmpdir(), 'vf-pk-'));

const r = spawnSync(bin, ['-e', 'console.log("NODE-EXEC")', '--no-sandbox'], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', VERIFLOW_USER_DATA: tmp() }, timeout: 10000, encoding: 'utf8' });
assert.ok(!String(r.stdout).includes('NODE-EXEC'));
ok('ELECTRON_RUN_AS_NODE sans effet (fusible runAsNode)');

for (const flag of ['--remote-debugging-port=9333', '--inspect=9229']) {
  const t = spawnSync(bin, ['--no-sandbox', flag], { env: { ...process.env, VERIFLOW_USER_DATA: tmp() }, timeout: 15000, encoding: 'utf8' });
  assert.notEqual(t.status, 0, `${flag} doit être refusé`); assert.equal(t.signal, null, `${flag} : arrêt immédiat attendu`);
  ok(`option ${flag.split('=')[0]} refusée (code ${t.status})`);
}

const ud = tmp();
const p = spawn(bin, ['--no-sandbox'], { env: { ...process.env, VERIFLOW_USER_DATA: ud }, stdio: 'ignore' });
await new Promise((x) => setTimeout(x, 6000));
assert.equal(p.exitCode, null, 'l\'application doit rester ouverte');
const png = path.join(shots, '30-packaged.png');
assert.equal(spawnSync('import', ['-window', 'root', png]).status, 0);
assert.ok(statSync(png).size > 10_000, 'capture non vide');
ok('application empaquetée démarrée et affichée (capture 30-packaged.png)');
assert.ok(readdirSync(path.join(ud)).length > 0, 'dossier de données initialisé');
p.kill('SIGTERM');
console.log('Application empaquetée : vérifications réussies.');
