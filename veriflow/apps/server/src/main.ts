// Point d'entrée du serveur. Toute la configuration sensible vient de l'environnement (voir .env.example).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createServer as createHttps } from 'node:https';
import { bootstrapAdmin, buildServer } from './server';

function env(name: string, required = false): string | undefined {
  const v = process.env[name];
  if (required && !v) { console.error(`Variable d'environnement manquante : ${name}`); process.exit(2); }
  return v;
}

const keyHex = env('VERIFLOW_SERVER_MASTER_KEY', true)!;
if (!/^[0-9a-fA-F]{64,}$/.test(keyHex)) { console.error('VERIFLOW_SERVER_MASTER_KEY : 64 caractères hexadécimaux minimum (openssl rand -hex 32).'); process.exit(2); }
const certFile = env('VERIFLOW_TLS_CERT'); const keyFile = env('VERIFLOW_TLS_KEY');
const behindProxy = env('VERIFLOW_TRUST_PROXY') === '1';
const allowHttp = env('VERIFLOW_ALLOW_INSECURE_HTTP') === '1';
if (!(certFile && keyFile) && !behindProxy && !allowHttp) {
  console.error('TLS requis : définissez VERIFLOW_TLS_CERT et VERIFLOW_TLS_KEY, ou VERIFLOW_TRUST_PROXY=1 derrière un proxy HTTPS.');
  process.exit(2);
}

async function main() {
const s = await buildServer({
  dataDir: env('VERIFLOW_DATA_DIR') ?? path.resolve('veriflow-data'),
  masterKey: Buffer.from(keyHex, 'hex'),
  webDir: env('VERIFLOW_WEB_DIR') ?? path.join(__dirname, 'web'),
  secureCookies: !allowHttp,
  trustProxy: behindProxy,
  logger: env('VERIFLOW_LOG') !== '0',
  appVersion: process.env.npm_package_version ?? '1.0.0',
  rateLimit: env('VERIFLOW_E2E') === '1' ? { max: 100000, loginMax: 1000 } : undefined,
});
const adminUser = env('VERIFLOW_BOOTSTRAP_ADMIN'); const adminPw = env('VERIFLOW_BOOTSTRAP_PASSWORD');
if (adminUser && adminPw) {
  const u = await bootstrapAdmin(s, adminUser, adminUser, adminPw);
  if (u) console.log(`Administrateur initial créé : ${u.username} (retirez VERIFLOW_BOOTSTRAP_PASSWORD de l'environnement).`);
}
const port = Number(env('VERIFLOW_PORT') ?? 8443);
const hostName = env('VERIFLOW_HOST') ?? '127.0.0.1';
if (certFile && keyFile) {
  const https = createHttps({ cert: readFileSync(certFile), key: readFileSync(keyFile), minVersion: 'TLSv1.2' }, (req, res) => s.app.routing(req, res));
  await s.app.ready();
  https.listen(port, hostName, () => console.log(`VERIFLOW (HTTPS) : https://${hostName}:${port}`));
} else {
  await s.app.listen({ port, host: hostName });
  console.log(`VERIFLOW : http://${hostName}:${port}${allowHttp ? ' — HTTP NON CHIFFRÉ (tests locaux uniquement)' : ' (derrière un proxy HTTPS)'}`);
}
const stop = async () => { await s.close(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
}
main().catch((e) => { console.error('Démarrage impossible :', e instanceof Error ? e.message : e); process.exit(1); });
