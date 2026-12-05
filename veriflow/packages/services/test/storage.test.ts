import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  appendAudit, createBackup, createKeystore, DatabaseLockedError, integrityCheck, KeystoreError, migrate, openDatabase, randomKey, readBackupHeader,
  restoreBackup, schemaVersion, LATEST_SCHEMA, unlockWithPassword, unlockWithRecovery, verifyAudit, setUserPassword, totp, verifyTotp, base32Encode, type OsProtector,
} from '../src';
import { b64, setup, STRONG, tmp } from './helpers';

describe('base chiffrée (SQLCipher)', () => {
  it('chiffre au repos, refuse une mauvaise clé ou l\'absence de clé (fail-safe)', async () => {
    const env = await setup();
    const org = await env.svc.invoke('org.create', { data: { name: 'Organisation Secrète XYZ', type: 'asbl_ong', profile: 'asbl' } }, env.admin);
    expect(org.name).toBe('Organisation Secrète XYZ');
    env.svc.db.pragma('wal_checkpoint(TRUNCATE)');
    const file = path.join(env.dir, 'veriflow.db');
    const raw = readFileSync(file);
    expect(raw.includes(Buffer.from('Secrète'))).toBe(false);
    expect(raw.subarray(0, 15).toString()).not.toBe('SQLite format 3');
    expect(() => openDatabase(file, randomKey())).toThrow(DatabaseLockedError);
    expect(() => openDatabase(file, null)).toThrow(DatabaseLockedError);
    env.close();
  });
  it('refuse d\'ouvrir une base non chiffrée', () => {
    const d = tmp(); const f = path.join(d, 'plain.db');
    writeFileSync(f, Buffer.concat([Buffer.from('SQLite format 3\0'), Buffer.alloc(100)]));
    expect(() => openDatabase(f, randomKey())).toThrow(/non chiffrée/);
  });
  it('migrations idempotentes, intégrité, refus d\'une base plus récente', async () => {
    const env = await setup();
    expect(schemaVersion(env.svc.db)).toBe(LATEST_SCHEMA);
    expect(migrate(env.svc.db)).toEqual({ from: LATEST_SCHEMA, to: LATEST_SCHEMA });
    expect(integrityCheck(env.svc.db).ok).toBe(true);
    env.svc.db.prepare("UPDATE meta SET value = '999' WHERE key = 'schema_version'").run();
    expect(() => migrate(env.svc.db)).toThrow(/plus récente/);
    env.close();
  });
});

describe('journal d\'audit', () => {
  it('ajout seul (UPDATE/DELETE refusés) et chaîne d\'empreintes vérifiable', async () => {
    const env = await setup();
    await env.svc.invoke('org.create', { data: { name: 'Org A', type: 'asbl_ong', profile: 'asbl' } }, env.admin);
    appendAudit(env.svc.db, { user_id: null, org_id: null, action: 'test', details: { password: 'ne-doit-pas-apparaitre', note: 'ok' } });
    const v = verifyAudit(env.svc.db);
    expect(v.ok).toBe(true); expect(v.count).toBeGreaterThanOrEqual(2);
    expect(() => env.svc.db.prepare('UPDATE audit_log SET action = ?').run('x')).toThrow(/ajout seul/);
    expect(() => env.svc.db.prepare('DELETE FROM audit_log').run()).toThrow(/ajout seul/);
    const all = JSON.stringify(env.svc.db.prepare('SELECT * FROM audit_log').all());
    expect(all).not.toContain('ne-doit-pas-apparaitre');
    // falsification détectée (en contournant les déclencheurs)
    env.svc.db.exec('DROP TRIGGER audit_log_no_update');
    env.svc.db.prepare("UPDATE audit_log SET details = '{\"falsifie\":1}' WHERE seq = 1").run();
    expect(verifyAudit(env.svc.db)).toMatchObject({ ok: false, brokenAt: 1 });
    env.close();
  });
});

describe('pièces jointes chiffrées', () => {
  it('stockage chiffré, lecture vérifiée, fichier dangereux refusé, altération détectée', async () => {
    const env = await setup();
    const org = await env.svc.invoke('org.create', { data: { name: 'Org', type: 'asbl_ong', profile: 'asbl' } }, env.admin);
    const content = 'ref;montant\nPIECE-CONFIDENTIELLE;10';
    const a = await env.svc.invoke('attachment.add', { orgId: org.id, ownerType: 'org', fileName: 'piece.csv', contentBase64: b64(content) }, env.admin);
    const disk = readFileSync(env.svc.store.rawPath(a.id));
    expect(disk.includes(Buffer.from('CONFIDENTIELLE'))).toBe(false);
    const got = await env.svc.invoke('attachment.get', { id: a.id }, env.admin);
    expect(Buffer.from(got.contentBase64, 'base64').toString()).toBe(content);
    await expect(env.svc.invoke('attachment.add', { orgId: org.id, ownerType: 'org', fileName: 'virus.pdf', contentBase64: b64('MZ\x90\x00binaire') }, env.admin)).rejects.toThrow(/exécutable/);
    await expect(env.svc.invoke('attachment.add', { orgId: org.id, ownerType: 'org', fileName: 'macro.xlsm', contentBase64: b64('PK') }, env.admin)).rejects.toThrow(/refusé/);
    disk[disk.length - 1] ^= 0xff; writeFileSync(env.svc.store.rawPath(a.id), disk);
    await expect(env.svc.invoke('attachment.get', { id: a.id }, env.admin)).rejects.toThrow(/altéré/);
    env.close();
  });
});

describe('coffre de clé local', () => {
  const fakeOs = (ok = true): OsProtector => ({ name: 'test-dpapi', available: () => ok, encrypt: (b) => Buffer.concat([Buffer.from('OS'), b.map((x) => x ^ 0x5a)]), decrypt: (b) => { if (!ok) throw new Error('no'); return Buffer.from(b.subarray(2).map((x) => x ^ 0x5a)); } });
  it('déverrouillage par mot de passe + coffre système, récupération, temporisation, fail-safe sans coffre', async () => {
    const { file, key, recoveryKey } = await createKeystore('alice', STRONG, fakeOs());
    expect(file.os_protection).toBe('test-dpapi');
    expect(JSON.stringify(file)).not.toContain(key.toString('hex'));
    expect((await unlockWithPassword(file, 'alice', STRONG, fakeOs())).equals(key)).toBe(true);
    await expect(unlockWithPassword(file, 'alice', 'mauvais', fakeOs())).rejects.toThrow(KeystoreError);
    await expect(unlockWithPassword(file, 'alice', STRONG, fakeOs(false))).rejects.toMatchObject({ code: 'os_unavailable' });
    expect((await unlockWithRecovery(file, recoveryKey.toLowerCase().replace(/-/g, ' '))).equals(key)).toBe(true);
    await expect(unlockWithRecovery(file, 'AAAAA-BBBBB')).rejects.toThrow(/invalide/);
    const now = new Date('2026-01-01T10:00:00Z');
    for (let i = 0; i < 5; i++) await unlockWithPassword(file, 'alice', 'x', fakeOs(), now).catch(() => null);
    await expect(unlockWithPassword(file, 'alice', STRONG, fakeOs(), now)).rejects.toMatchObject({ code: 'locked' });
    expect((await unlockWithPassword(file, 'alice', STRONG, fakeOs(), new Date('2026-01-01T11:00:00Z'))).equals(key)).toBe(true);
    await setUserPassword(file, key, 'bob', 'Another-Strong-Pass-7', fakeOs());
    expect((await unlockWithPassword(file, 'bob', 'Another-Strong-Pass-7', fakeOs())).equals(key)).toBe(true);
  });
  it('mode mot de passe seul lorsque le coffre système est indisponible (documenté)', async () => {
    const { file, key } = await createKeystore('carl', STRONG, fakeOs(false));
    expect(file.os_protection).toBeNull();
    expect((await unlockWithPassword(file, 'carl', STRONG, null)).equals(key)).toBe(true);
  });
});

describe('sauvegarde / restauration', () => {
  it('sauvegarde chiffrée portable, mauvais mot de passe refusé, altération détectée, restauration complète avec nouvelle clé', async () => {
    const env = await setup();
    const org = await env.svc.invoke('org.create', { data: { name: 'Org Sauvegardée', type: 'asbl_ong', profile: 'asbl' } }, env.admin);
    await env.svc.invoke('attachment.add', { orgId: org.id, ownerType: 'org', fileName: 'a.csv', contentBase64: b64('x;y\n1;2') }, env.admin);
    const out = path.join(env.dir, 'backups', 'test.vfbak');
    await expect(createBackup(env.svc.db, env.key, path.join(env.dir, 'attachments'), 'court', out, { appVersion: 't', tmpDir: path.join(env.dir, 'tmp') })).rejects.toThrow(/12 caractères/);
    const res = await createBackup(env.svc.db, env.key, path.join(env.dir, 'attachments'), 'Sauvegarde-Tres-Solide-1', out, { appVersion: 't', tmpDir: path.join(env.dir, 'tmp') });
    const buf = readFileSync(out);
    expect(buf.includes(Buffer.from('Sauvegardée'))).toBe(false);
    expect(buf.includes(Buffer.from(env.key.toString('hex')))).toBe(false);
    expect(readBackupHeader(buf).schema_version).toBe(LATEST_SCHEMA);
    const d2 = tmp();
    await expect(restoreBackup(buf, 'mauvais-mot-de-passe', path.join(d2, 'r.db'), path.join(d2, 'att'), randomKey())).rejects.toThrow(/incorrect ou fichier altéré/);
    const bad = Buffer.from(buf); bad[bad.length - 10] ^= 1;
    await expect(restoreBackup(bad, 'Sauvegarde-Tres-Solide-1', path.join(d2, 'r.db'), path.join(d2, 'att'), randomKey())).rejects.toThrow(/altéré/);
    expect(existsSync(path.join(d2, 'r.db'))).toBe(false);
    const newKey = randomKey();
    const r = await restoreBackup(buf, 'Sauvegarde-Tres-Solide-1', path.join(d2, 'r.db'), path.join(d2, 'att'), newKey);
    expect(r.attachments).toBe(1);
    expect(() => openDatabase(path.join(d2, 'r.db'), env.key)).toThrow(DatabaseLockedError); // ancienne clé refusée
    const db2 = openDatabase(path.join(d2, 'r.db'), newKey);
    expect((db2.prepare('SELECT data FROM organizations').get() as any).data).toContain('Org Sauvegardée');
    expect(integrityCheck(db2).ok).toBe(true);
    expect(verifyAudit(db2).ok).toBe(true);
    db2.close();
    expect(res.size).toBeGreaterThan(0);
    env.close();
  });
});

describe('TOTP (MFA)', () => {
  it('RFC 6238 : vecteur de test et fenêtre ±30 s', () => {
    const secret = base32Encode(Buffer.from('12345678901234567890'));
    expect(totp(secret, 59_000)).toBe('287082');
    expect(totp(secret, 1111111109_000)).toBe('081804');
    expect(verifyTotp(secret, totp(secret, 1000_000), 1000_000 + 25_000)).toBe(true);
    expect(verifyTotp(secret, '000000', 1000_000)).toBe(false);
    expect(verifyTotp(secret, 'abc', 1000_000)).toBe(false);
  });
});
