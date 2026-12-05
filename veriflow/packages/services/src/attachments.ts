// Pièces jointes chiffrées au repos : AES-256-GCM, une clé par fichier dérivée (HKDF) d'une clé maître
// stockée DANS la base chiffrée (meta.attachment_key). Le nom de fichier sur disque ne révèle rien.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { DB } from './db';
import { getMeta, setMeta } from './db';
import { hkdf, open, randomKey, seal } from './crypto';

export function attachmentMasterKey(db: DB): Buffer {
  let hex = getMeta(db, 'attachment_key');
  if (!hex) { hex = randomKey().toString('hex'); setMeta(db, 'attachment_key', hex); }
  return Buffer.from(hex, 'hex');
}

const SAFE_ID = /^[0-9a-f-]{36}$/;

export class AttachmentStore {
  constructor(readonly dir: string, private readonly key: Buffer) { mkdirSync(dir, { recursive: true }); }

  private file(id: string) {
    if (!SAFE_ID.test(id)) throw new Error('Identifiant de pièce invalide');
    return path.join(this.dir, id.slice(0, 2), `${id}.vfa`);
  }
  put(id: string, content: Buffer) {
    const f = this.file(id);
    mkdirSync(path.dirname(f), { recursive: true });
    const tmp = f + '.tmp';
    writeFileSync(tmp, seal(hkdf(this.key, `attachment:${id}`), content, Buffer.from(id)), { mode: 0o600 });
    renameSync(tmp, f);
  }
  get(id: string): Buffer {
    const f = this.file(id);
    if (!existsSync(f)) throw new Error('Fichier de la pièce introuvable sur le disque');
    try { return open(hkdf(this.key, `attachment:${id}`), readFileSync(f), Buffer.from(id)); }
    catch { throw new Error('Pièce illisible : fichier altéré ou clé incorrecte'); }
  }
  has(id: string) { return existsSync(this.file(id)); }
  remove(id: string) { rmSync(this.file(id), { force: true }); }
  rawPath(id: string) { return this.file(id); }
}
