import { describe, expect, it } from 'vitest';
import { applyPull, applyPushResult, collectChanges, listConflicts, resolveConflict, serverApplyPush, serverPull, pendingCount, type Change } from '../src';
import { setup } from './helpers';

/** Simule un aller-retour HTTP : sérialisation JSON comme sur le réseau. */
const wire = <T>(x: T): T => JSON.parse(JSON.stringify(x));

async function pair() {
  const client = await setup('client');
  const server = await setup('server');
  const org = await client.svc.invoke('org.create', { data: { name: 'Org synchronisée', type: 'asbl_ong', profile: 'asbl' } }, client.admin);
  client.svc.db.prepare('INSERT INTO sync_state(org_id, server_url) VALUES (?, ?)').run(org.id, 'https://exemple.invalid');
  const push = (role: any = 'admin_org') => {
    const sent = collectChanges(client.svc.db, org.id);
    const res = wire(serverApplyPush(server.svc.db, org.id, role, wire(sent)));
    applyPushResult(client.svc.db, org.id, sent, res);
    return res;
  };
  const pull = () => { const since = (client.svc.db.prepare('SELECT last_pull_seq s FROM sync_state WHERE org_id = ?').get(org.id) as any).s; const r = wire(serverPull(server.svc.db, org.id, since)); return applyPull(client.svc.db, org.id, r.rows, r.lastSeq); };
  return { client, server, org, push, pull };
}

describe('synchronisation poste ↔ serveur', () => {
  it('envoi puis réception sans perte, versions alignées, file vidée', async () => {
    const { client, server, org, push, pull } = await pair();
    const m = await client.svc.invoke('mission.create', { orgId: org.id, data: { reference: 'S-1', title: 'Mission sync', type: 'revue_ci' } }, client.admin);
    expect(pendingCount(client.svc.db, org.id)).toBe(2); // organisation + mission (l'adhésion n'est jamais synchronisée)
    const r = push();
    expect(r.conflicts).toEqual([]); expect(r.accepted.length).toBe(2);
    expect(pendingCount(client.svc.db, org.id)).toBe(0);
    expect((server.svc.db.prepare('SELECT count(*) n FROM missions').get() as any).n).toBe(1);
    expect((server.svc.db.prepare('SELECT count(*) n FROM memberships').get() as any).n).toBe(0);
    // modification côté serveur → réception
    server.svc.repo.update('missions', m.id, { data: { title: 'Titre modifié en ligne' } }, 'srv');
    expect(pull().applied).toBeGreaterThan(0);
    expect((client.svc.repo.get('missions', m.id) as any).data.title).toBe('Titre modifié en ligne');
    // nouvelle modification locale basée sur la version serveur → acceptée
    const cur = client.svc.repo.get('missions', m.id)!;
    await client.svc.invoke('mission.update', { missionId: m.id, version: cur.version, data: { scope: 'Périmètre' } }, client.admin);
    expect(push().conflicts).toEqual([]);
    client.close(); server.close();
  });

  it('modification concurrente : conflit enregistré, jamais d\'écrasement silencieux, résolution explicite', async () => {
    const { client, server, org, push, pull } = await pair();
    const m = await client.svc.invoke('mission.create', { orgId: org.id, data: { reference: 'S-2', title: 'Original', type: 'revue_ci' } }, client.admin);
    push();
    server.svc.repo.update('missions', m.id, { data: { title: 'Version serveur' } }, 'srv');
    const cur = client.svc.repo.get('missions', m.id)!;
    await client.svc.invoke('mission.update', { missionId: m.id, version: cur.version, data: { title: 'Version poste' } }, client.admin);
    const res = push();
    expect(res.conflicts.length).toBe(1);
    expect((server.svc.repo.get('missions', m.id) as any).data.title).toBe('Version serveur'); // serveur intact
    expect((client.svc.repo.get('missions', m.id) as any).data.title).toBe('Version poste');   // poste intact
    pull();
    expect((client.svc.repo.get('missions', m.id) as any).data.title).toBe('Version poste');   // réception n'écrase pas
    const conflicts = listConflicts(client.svc.db, org.id);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].remote.row.data.title).toBe('Version serveur');
    resolveConflict(client.svc.db, conflicts[0].id, 'keep_local', client.admin.userId);
    expect(push().conflicts).toEqual([]);
    expect((server.svc.repo.get('missions', m.id) as any).data.title).toBe('Version poste');
    expect(listConflicts(client.svc.db, org.id)).toEqual([]);
    client.close(); server.close();
  });

  it('résolution « garder la version serveur »', async () => {
    const { client, server, org, push } = await pair();
    const m = await client.svc.invoke('mission.create', { orgId: org.id, data: { reference: 'S-3', title: 'Original', type: 'revue_ci' } }, client.admin);
    push();
    server.svc.repo.update('missions', m.id, { data: { title: 'Serveur' } }, 'srv');
    const cur = client.svc.repo.get('missions', m.id)!;
    await client.svc.invoke('mission.update', { missionId: m.id, version: cur.version, data: { title: 'Poste' } }, client.admin);
    push();
    const [c] = listConflicts(client.svc.db, org.id);
    resolveConflict(client.svc.db, c.id, 'keep_remote', client.admin.userId);
    expect((client.svc.repo.get('missions', m.id) as any).data.title).toBe('Serveur');
    expect(pendingCount(client.svc.db, org.id)).toBe(0);
    client.close(); server.close();
  });

  it('le serveur refuse : rôle insuffisant, autre organisation, adhésions, données invalides', async () => {
    const { client, server, org } = await pair();
    await client.svc.invoke('mission.create', { orgId: org.id, data: { reference: 'S-4', title: 'X', type: 'revue_ci' } }, client.admin);
    const sent = wire(collectChanges(client.svc.db, org.id));
    const lect = serverApplyPush(server.svc.db, org.id, 'lecteur', sent);
    expect(lect.accepted).toEqual([]); expect(lect.conflicts.every((c) => /Permission/.test(c.reason))).toBe(true);
    const other = serverApplyPush(server.svc.db, '00000000-0000-0000-0000-000000000000', 'admin_org', sent);
    expect(other.accepted).toEqual([]);
    const forged: Change[] = [
      { tbl: 'memberships' as any, row: { id: '11111111-1111-1111-1111-111111111111', org_id: org.id, version: 1, user_id: 'x', role: 'admin_org', data: {} } as any, base: null },
      { tbl: 'users' as any, row: { id: '22222222-2222-2222-2222-222222222222', org_id: org.id, version: 1 } as any, base: null },
      { tbl: 'projects', row: { id: '33333333-3333-3333-3333-333333333333', org_id: org.id, version: 1, data: '[1,2]' } as any, base: null },
    ];
    const f = serverApplyPush(server.svc.db, org.id, 'admin_org', forged);
    expect(f.accepted).toEqual([]);
    expect(f.conflicts.map((c) => c.reason)).toEqual(['Table non synchronisable', 'Table non synchronisable', 'Données JSON invalides']);
    // une ligne reçue d'une autre organisation est ignorée par le poste
    const r = applyPull(client.svc.db, org.id, [{ tbl: 'projects', row: { id: '44444444-4444-4444-4444-444444444444', org_id: 'autre', version: 1, data: {} } as any }], 0);
    expect(r.applied).toBe(0);
    client.close(); server.close();
  });
});
