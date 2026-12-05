// Primitives cryptographiques (Node uniquement) : AES-256-GCM, HKDF, Argon2id, aléa.
// Aucune clé n'est journalisée ni sérialisée en clair hors des appels explicites.
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { hash as argonHash, hashRaw as argonHashRaw, verify as argonVerify } from '@node-rs/argon2';
const ARGON2ID = 2; // Algorithm.Argon2id (const enum non exporté à l'exécution)

export const KEY_BYTES = 32;
export const randomKey = (): Buffer => randomBytes(KEY_BYTES);
export const randomId = (): string => randomBytes(16).toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
export const sha256 = (b: Buffer | string): string => createHash('sha256').update(b).digest('hex');

/** Paramètres Argon2id (OWASP : m ≥ 19 MiB, t ≥ 2). Valeurs plus fortes pour la dérivation de clé locale. */
export interface KdfParams { alg: 'argon2id'; m: number; t: number; p: number; salt: string }
export const KDF_DEFAULT = { m: 65536, t: 3, p: 1 };
export const KDF_TEST = { m: 8192, t: 2, p: 1 }; // utilisé uniquement par les tests (VERIFLOW_FAST_KDF=1)

function kdfCost() { return process.env.VERIFLOW_FAST_KDF === '1' ? KDF_TEST : KDF_DEFAULT; }

export function newKdf(): KdfParams { return { alg: 'argon2id', ...kdfCost(), salt: randomBytes(16).toString('base64') }; }

/** Dérive une clé de 256 bits à partir d'un secret (mot de passe, clé de récupération) avec Argon2id. */
export async function deriveKey(secret: string, kdf: KdfParams): Promise<Buffer> {
  if (kdf.alg !== 'argon2id') throw new Error('KDF non prise en charge');
  return argonHashRaw(secret.normalize('NFC'), {
    algorithm: ARGON2ID as any, memoryCost: kdf.m, timeCost: kdf.t, parallelism: kdf.p,
    salt: Buffer.from(kdf.salt, 'base64'), outputLen: KEY_BYTES,
  });
}

/** Hachage de mot de passe (stockage) — Argon2id, chaîne PHC auto-décrite. */
export async function hashPassword(pw: string): Promise<string> {
  const c = kdfCost();
  return argonHash(pw.normalize('NFC'), { algorithm: ARGON2ID as any, memoryCost: c.m, timeCost: c.t, parallelism: c.p });
}
export async function verifyPassword(phc: string, pw: string): Promise<boolean> {
  try { return await argonVerify(phc, pw.normalize('NFC')); } catch { return false; }
}

export const hkdf = (key: Buffer, info: string, len = KEY_BYTES): Buffer => Buffer.from(hkdfSync('sha256', key, Buffer.alloc(0), info, len));

/** Chiffrement authentifié : iv(12) | tag(16) | données. `aad` lie le chiffré à son contexte. */
export function seal(key: Buffer, plain: Buffer, aad?: Buffer): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  if (aad) c.setAAD(aad);
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}
export function open(key: Buffer, sealed: Buffer, aad?: Buffer): Buffer {
  if (sealed.length < 28) throw new Error('Données chiffrées tronquées');
  const d = createDecipheriv('aes-256-gcm', key, sealed.subarray(0, 12));
  if (aad) d.setAAD(aad);
  d.setAuthTag(sealed.subarray(12, 28));
  return Buffer.concat([d.update(sealed.subarray(28)), d.final()]); // lève une erreur si altéré / mauvaise clé
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Clé de récupération lisible : 6 groupes de 5 caractères (alphabet sans ambiguïté), ~150 bits. */
export function newRecoveryKey(): string {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = randomBytes(30);
  const s = [...b].map((x) => A[x % 32]).join('');
  return s.match(/.{5}/g)!.join('-');
}
export const normalizeRecoveryKey = (k: string) => k.toUpperCase().replace(/[^A-Z0-9]/g, '').match(/.{1,5}/g)?.join('-') ?? '';

/** TOTP RFC 6238 (SHA-1, 30 s, 6 chiffres) — pour la MFA du serveur. */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Encode(b: Buffer): string {
  let bits = 0, val = 0, out = '';
  for (const x of b) { val = (val << 8) | x; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
export function base32Decode(s: string): Buffer {
  const clean = s.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0, val = 0; const out: number[] = [];
  for (const c of clean) { val = (val << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
export function totp(secretB32: string, at = Date.now(), step = 30): string {
  const counter = Math.floor(at / 1000 / step);
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', base32Decode(secretB32)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const code = ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
  return code;
}
export function verifyTotp(secretB32: string, code: string, at = Date.now()): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  return [-1, 0, 1].some((w) => safeEqual(totp(secretB32, at + w * 30000), code));
}
