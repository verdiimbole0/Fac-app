import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createLocalUser, createVeriflow, openDatabase, randomKey, type Session, type Veriflow } from '../src';

process.env.VERIFLOW_FAST_KDF = '1';
export const STRONG = 'Correct-Horse-Battery-9';

export function tmp(prefix = 'vf-') { return mkdtempSync(path.join(tmpdir(), prefix)); }

export interface Env { dir: string; key: Buffer; svc: Veriflow; admin: Session; close(): void; session(u: { id: string; username: string; display_name: string }, admin?: boolean): Session }

export async function setup(mode: 'client' | 'server' = 'client'): Promise<Env> {
  const dir = tmp();
  const key = randomKey();
  const db = openDatabase(path.join(dir, 'veriflow.db'), key);
  const svc = createVeriflow({ db, mode, attachmentsDir: path.join(dir, 'attachments'), host: { appVersion: 'test' } });
  const u = await createLocalUser({ svc }, { username: 'admin', display_name: 'Admin Test', password: STRONG, is_system_admin: true });
  const session = (x: { id: string; username: string; display_name: string }, admin = false): Session => ({ userId: x.id, username: x.username, displayName: x.display_name, isSystemAdmin: admin });
  return { dir, key, svc, admin: session(u, true), session, close: () => { db.close(); rmSync(dir, { recursive: true, force: true }); } };
}

export const b64 = (s: string | Buffer) => Buffer.from(s).toString('base64');
