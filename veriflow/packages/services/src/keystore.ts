// Coffre de clé local. La clé maître de la base (256 bits, aléatoire) n'est jamais écrite en clair :
//  - pour chaque utilisateur local : chiffrée par une clé dérivée du mot de passe (Argon2id), puis, si disponible,
//    protégée par le coffre du système (DPAPI sous Windows, Trousseau sous macOS, libsecret sous Linux) ;
//  - une clé de récupération (affichée une seule fois) permet de rouvrir la base si le poste ou le mot de passe est perdu.
// Si le coffre système requis n'est pas disponible, l'ouverture échoue de manière sûre (aucune donnée lue).
import { deriveKey, newKdf, newRecoveryKey, normalizeRecoveryKey, open, randomKey, seal, type KdfParams } from './crypto';

export interface OsProtector {
  name: string;
  available(): boolean;
  encrypt(b: Buffer): Buffer;
  decrypt(b: Buffer): Buffer;
}

export interface KeyEntry { username: string; kdf: KdfParams; wrapped: string; os: boolean }
export interface KeystoreFile {
  format: 1;
  created_at: string;
  os_protection: string | null;     // nom du coffre utilisé, ou null (mode mot de passe seul, documenté)
  users: KeyEntry[];
  recovery: { kdf: KdfParams; wrapped: string };
  throttle: Record<string, { failures: number; until: string | null }>;
}

export class KeystoreError extends Error {
  constructor(msg: string, public code: 'bad_credentials' | 'locked' | 'os_unavailable' | 'unknown_user' | 'corrupt') { super(msg); this.name = 'KeystoreError'; }
}

const aadFor = (u: string) => Buffer.from(`veriflow-keystore|${u.toLowerCase()}`);

async function wrap(key: Buffer, secret: string, aadName: string, os: OsProtector | null) {
  const kdf = newKdf();
  let blob = seal(await deriveKey(secret, kdf), key, aadFor(aadName));
  if (os) blob = os.encrypt(blob);
  return { kdf, wrapped: blob.toString('base64') };
}

async function unwrap(e: { kdf: KdfParams; wrapped: string; os?: boolean }, secret: string, aadName: string, os: OsProtector | null): Promise<Buffer> {
  let blob: Buffer = Buffer.from(e.wrapped, 'base64');
  if (e.os) {
    if (!os || !os.available()) throw new KeystoreError('Le coffre de sécurité du système n\'est pas disponible pour cette session. Utilisez votre clé de récupération.', 'os_unavailable');
    try { blob = os.decrypt(blob); } catch { throw new KeystoreError('Le coffre de sécurité du système refuse de déverrouiller la clé (autre utilisateur ou poste ?). Utilisez votre clé de récupération.', 'os_unavailable'); }
  }
  const k = await deriveKey(secret, e.kdf);
  try { return open(k, blob, aadFor(aadName)); } catch { throw new KeystoreError('Identifiant ou mot de passe incorrect.', 'bad_credentials'); }
}

export async function createKeystore(username: string, password: string, os: OsProtector | null, now = new Date()): Promise<{ file: KeystoreFile; key: Buffer; recoveryKey: string }> {
  const key = randomKey();
  const useOs = os && os.available() ? os : null;
  const recoveryKey = newRecoveryKey();
  const u = await wrap(key, password, username, useOs);
  const r = await wrap(key, normalizeRecoveryKey(recoveryKey), '#recovery', null);
  return {
    key, recoveryKey,
    file: { format: 1, created_at: now.toISOString(), os_protection: useOs?.name ?? null, users: [{ username, ...u, os: !!useOs }], recovery: r, throttle: {} },
  };
}

const MAX_FREE = 5;
export function throttleDelayMs(failures: number): number {
  if (failures < MAX_FREE) return 0;
  return Math.min(15 * 60_000, 30_000 * 2 ** (failures - MAX_FREE));
}

/** Déverrouillage par mot de passe, avec temporisation progressive après 5 échecs. Modifie `file.throttle` (à persister). */
export async function unlockWithPassword(file: KeystoreFile, username: string, password: string, os: OsProtector | null, now = new Date()): Promise<Buffer> {
  const id = username.toLowerCase();
  const t = file.throttle[id] ?? { failures: 0, until: null };
  if (t.until && new Date(t.until) > now) throw new KeystoreError(`Trop de tentatives. Réessayez après ${new Date(t.until).toLocaleTimeString('fr-FR')}.`, 'locked');
  const entry = file.users.find((u) => u.username.toLowerCase() === id);
  try {
    if (!entry) { await deriveKey(password, newKdf()); throw new KeystoreError('Identifiant ou mot de passe incorrect.', 'bad_credentials'); } // temps constant approx.
    const key = await unwrap(entry, password, entry.username, os);
    delete file.throttle[id];
    return key;
  } catch (e) {
    if (e instanceof KeystoreError && e.code === 'bad_credentials') {
      t.failures++;
      const d = throttleDelayMs(t.failures);
      t.until = d ? new Date(now.getTime() + d).toISOString() : null;
      file.throttle[id] = t;
    }
    throw e;
  }
}

export async function unlockWithRecovery(file: KeystoreFile, recoveryKey: string): Promise<Buffer> {
  try { return await unwrap(file.recovery, normalizeRecoveryKey(recoveryKey), '#recovery', null); }
  catch { throw new KeystoreError('Clé de récupération invalide.', 'bad_credentials'); }
}

/** Ajoute ou remplace l'entrée d'un utilisateur (nouvel utilisateur local, changement / réinitialisation de mot de passe). */
export async function setUserPassword(file: KeystoreFile, key: Buffer, username: string, password: string, os: OsProtector | null) {
  const useOs = os && os.available() && file.os_protection ? os : null;
  const w = await wrap(key, password, username, useOs);
  file.users = file.users.filter((u) => u.username.toLowerCase() !== username.toLowerCase());
  file.users.push({ username, ...w, os: !!useOs });
  delete file.throttle[username.toLowerCase()];
}

export function removeUser(file: KeystoreFile, username: string) {
  if (file.users.length <= 1) throw new Error('Impossible de retirer le dernier utilisateur du coffre.');
  file.users = file.users.filter((u) => u.username.toLowerCase() !== username.toLowerCase());
}

/** Régénère la clé de récupération (l'ancienne devient inutilisable). */
export async function rotateRecoveryKey(file: KeystoreFile, key: Buffer): Promise<string> {
  const rk = newRecoveryKey();
  file.recovery = await wrap(key, normalizeRecoveryKey(rk), '#recovery', null);
  return rk;
}

export function validateKeystore(x: any): KeystoreFile {
  if (!x || x.format !== 1 || !Array.isArray(x.users) || !x.recovery?.wrapped) throw new KeystoreError('Fichier de clé illisible ou corrompu.', 'corrupt');
  x.throttle ??= {};
  return x as KeystoreFile;
}
