import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { createLocalUser, DEMO_NAME, demoOperationsCsv, type Session } from '../src';
import { b64, setup, STRONG } from './helpers';

async function users(env: Awaited<ReturnType<typeof setup>>) {
  const mk = async (username: string) => env.session(await createLocalUser({ svc: env.svc }, { username, display_name: username.toUpperCase(), password: STRONG }));
  return { chef: await mk('chef'), auditeur: await mk('auditeur'), reviseur: await mk('reviseur'), mgmt: await mk('mgmt'), lecteur: await mk('lecteur'), etranger: await mk('etranger') };
}

describe('flux complet : organisation → mission → import → règles → anomalies → constats → plan d\'action → mémorandum', () => {
  it('fonctionne de bout en bout avec séparation des rôles', async () => {
    const env = await setup();
    const u = await users(env);
    const call = (s: Session, m: string, p: unknown) => env.svc.invoke(m, p, s);
    const chefOrg = await call(u.chef, 'org.create', { data: { name: 'ASBL Test', type: 'asbl_ong', profile: 'asbl', country: 'RD Congo', currency: 'USD' } });
    const orgId = chefOrg.id;
    for (const [n, r] of [['auditeur', 'auditeur'], ['reviseur', 'reviseur'], ['mgmt', 'contributeur_management'], ['lecteur', 'lecteur']] as const) await call(u.chef, 'members.add', { orgId, username: n, role: r });

    // isolation : un non-membre ne voit rien
    await expect(call(u.etranger, 'org.get', { orgId })).rejects.toMatchObject({ code: 'forbidden' });
    await expect(call(u.etranger, 'mission.list', { orgId })).rejects.toMatchObject({ code: 'forbidden' });
    // lecteur : lecture seule
    await expect(call(u.lecteur, 'mission.create', { orgId, data: { reference: 'X', title: 'X', type: 'revue_ci' } })).rejects.toMatchObject({ code: 'forbidden' });

    const mission = await call(u.chef, 'mission.create', { orgId, data: { reference: 'M-2026-01', title: 'Audit projet', type: 'audit_projet', period_start: '2026-01-01', period_end: '2026-09-30', currency: 'USD', materiality: 5000 } });
    await expect(call(u.chef, 'mission.create', { orgId, data: { reference: 'M-2026-01', title: 'Doublon', type: 'audit_projet' } })).rejects.toMatchObject({ code: 'conflict' });
    await expect(call(u.chef, 'mission.setStatus', { missionId: mission.id, status: 'finalisee' })).rejects.toThrow(/Transition non autorisée/);
    await call(u.chef, 'mission.setStatus', { missionId: mission.id, status: 'en_cours' });

    // validation stricte des entrées
    await expect(call(u.chef, 'mission.update', { missionId: mission.id, data: { titre_injecte: 'x' } })).rejects.toMatchObject({ code: 'invalid' });
    await expect(call(u.chef, 'mission.update', { missionId: mission.id, data: { period_end: '2025-01-01' } })).rejects.toThrow(/précède/);

    // import (auditeur), re-import sans doublon
    const csv = demoOperationsCsv();
    const prev = await call(u.auditeur, 'import.preview', { missionId: mission.id, fileName: 'gl.csv', contentBase64: b64(csv) });
    expect(prev.sheets[0].totalRows).toBeGreaterThan(40);
    const an = await call(u.auditeur, 'import.analyze', { id: prev.id, sheet: 'CSV', dataset: 'operations' });
    expect(an.mapping.amount).toBe(2); expect(an.counts.rejected).toBe(0);
    const c1 = await call(u.auditeur, 'import.commit', { id: prev.id, sheet: 'CSV', dataset: 'operations' });
    const n1 = c1.data.stats.created;
    expect(n1).toBe(an.counts.accepted);
    const prev2 = await call(u.auditeur, 'import.preview', { missionId: mission.id, fileName: 'gl.csv', contentBase64: b64(csv) });
    expect(prev2.warnings.join(' ')).toMatch(/déjà été importé/);
    const c2 = await call(u.auditeur, 'import.commit', { id: prev2.id, sheet: 'CSV', dataset: 'operations' });
    expect(c2.data.stats).toMatchObject({ created: 0, unchanged: n1 });
    const summary = await call(u.lecteur, 'records.summary', { missionId: mission.id });
    expect(summary).toEqual([{ dataset: 'operations', n: n1 }]);
    // un contributeur management ne peut pas importer
    await expect(call(u.mgmt, 'import.preview', { missionId: mission.id, fileName: 'gl.csv', contentBase64: b64(csv) })).rejects.toMatchObject({ code: 'forbidden' });

    // règles
    const run = await call(u.auditeur, 'rules.run', { missionId: mission.id });
    expect(run.created).toBeGreaterThan(0);
    const run2 = await call(u.auditeur, 'rules.run', { missionId: mission.id });
    expect(run2.created).toBe(0); expect(run2.still).toBe(run.total); // relance idempotente, aucune perte d'historique
    const anomalies = await call(u.auditeur, 'anomaly.list', { missionId: mission.id });
    expect(anomalies.every((a: any) => a.status === 'nouvelle')).toBe(true);
    expect(JSON.stringify(anomalies)).not.toMatch(/fraude/i);
    const t06 = anomalies.filter((a: any) => a.rule_code === 'T06');
    expect(t06.length).toBeGreaterThan(0);

    // triage : justification obligatoire, transitions contrôlées, historique conservé
    await expect(call(u.auditeur, 'anomaly.setStatus', { id: t06[0].id, status: 'confirmee' })).rejects.toThrow(/justification/);
    await expect(call(u.auditeur, 'anomaly.setStatus', { id: t06[0].id, status: 'cloturee', justification: 'xxxxxxxxxxxx' })).rejects.toThrow(/Transition/);
    for (const a of t06) await call(u.auditeur, 'anomaly.setStatus', { id: a.id, status: 'confirmee', justification: 'Pièce absente du dossier physique.' });
    await expect(call(u.lecteur, 'anomaly.setStatus', { id: t06[0].id, status: 'en_verification' })).rejects.toMatchObject({ code: 'forbidden' });

    // correction en couche séparée → l'anomalie n'est plus redétectée mais reste tracée
    const rec = (await call(u.auditeur, 'anomaly.get', { id: t06[0].id })).records[0];
    await call(u.auditeur, 'corrections.add', { id: rec.id, field: 'supporting_doc', value: 'oui', reason: 'Pièce retrouvée au siège' });
    const corrected = await call(u.auditeur, 'records.get', { id: rec.id });
    expect(corrected.values.supporting_doc).toBe(true);
    expect(corrected.data.values.supporting_doc).toBe(false); // donnée importée intacte
    const run3 = await call(u.auditeur, 'rules.run', { missionId: mission.id });
    expect(run3.not_redetected).toBeGreaterThan(0);
    const again = await call(u.auditeur, 'anomaly.get', { id: t06[0].id });
    expect(again.data.history.length).toBeGreaterThanOrEqual(3);

    // constat depuis anomalies confirmées
    const nonConf = anomalies.find((a: any) => a.rule_code !== 'T06');
    await expect(call(u.auditeur, 'anomaly.toFinding', { missionId: mission.id, ids: [nonConf.id], section: 'II', title: 'Test' })).rejects.toThrow(/non confirmée/);
    const f1 = await call(u.auditeur, 'anomaly.toFinding', { missionId: mission.id, ids: t06.map((a: any) => a.id), section: 'I', title: 'Dépenses non justifiées' });
    expect(f1.data.impact_status).toBe('non_valide');
    expect(f1.data.record_ids.length).toBeGreaterThan(0);
    // second constat partageant une opération → chevauchement signalé
    const f2 = await call(u.auditeur, 'finding.create', { missionId: mission.id, data: { section: 'II', title: 'Faiblesse d\'archivage', impact_amount: 100, record_ids: [f1.data.record_ids[0]], recommendations: [{ text: 'Centraliser l\'archivage' }] } });
    const imp = await call(u.lecteur, 'finding.impacts', { missionId: mission.id });
    expect(imp.sharedOperations.length).toBe(1);
    expect(imp.uniqueAll).toBeLessThan(imp.gross);

    // seul le réviseur valide un impact / un constat, jamais le rédacteur
    await expect(call(u.auditeur, 'finding.update', { id: f1.id, data: { impact_status: 'valide' } })).rejects.toMatchObject({ code: 'forbidden' });
    await call(u.auditeur, 'finding.update', { id: f1.id, data: { recommendations: [{ text: 'Archiver toutes les pièces', priority: 'haute' }], causes: ['Archivage défaillant'] } });
    await call(u.auditeur, 'finding.setStatus', { id: f1.id, status: 'en_revue' });
    await expect(call(u.auditeur, 'finding.setStatus', { id: f1.id, status: 'valide' })).rejects.toMatchObject({ code: 'forbidden' });
    await expect(call(u.reviseur, 'finding.setStatus', { id: f1.id, status: 'valide' })).rejects.toThrow(/impact financier/);
    await call(u.reviseur, 'finding.update', { id: f1.id, data: { impact_status: 'valide' } });
    const v = await call(u.reviseur, 'finding.setStatus', { id: f1.id, status: 'valide' });
    expect(v.data.reviewer).toBe('REVISEUR');
    await expect(call(u.auditeur, 'finding.update', { id: f1.id, data: { title: 'modifié' } })).rejects.toThrow(/validé/);

    // management : uniquement ses champs
    await call(u.mgmt, 'finding.update', { id: f1.id, data: { management_comment: 'Nous allons réorganiser l\'archivage.' } });
    await expect(call(u.mgmt, 'finding.update', { id: f1.id, data: { title: 'pirate' } })).rejects.toMatchObject({ code: 'forbidden' });

    // plan d'action et retest
    const act = await call(u.auditeur, 'action.create', { missionId: mission.id, findingId: f1.id, data: { action: 'Mettre en place un archivage centralisé', owner: 'RAF', due_date: '2026-12-31', priority: 'haute' } });
    await call(u.auditeur, 'action.setStatus', { id: act.id, status: 'planifiee' });
    await call(u.mgmt, 'action.setStatus', { id: act.id, status: 'en_cours', note: 'Démarré' });
    await call(u.mgmt, 'action.setStatus', { id: act.id, status: 'realisee_attente' });
    await expect(call(u.mgmt, 'action.setStatus', { id: act.id, status: 'validee_cloturee', retest_result: 'Contrôlé sur 10 pièces' })).rejects.toMatchObject({ code: 'forbidden' });
    const done = await call(u.reviseur, 'action.setStatus', { id: act.id, status: 'validee_cloturee', retest_result: 'Retest sur 10 pièces : conforme.' });
    expect(done.data.retest_by).toBe('REVISEUR');

    // mémorandum Word
    const rep = await call(u.auditeur, 'report.generate', { missionId: mission.id, overrides: { firmName: 'CABINET TEST' } });
    expect(rep.warnings.join(' ')).toMatch(/non encore validé/); // f2 en brouillon
    const xml = await (await JSZip.loadAsync(Buffer.from(rep.contentBase64, 'base64'))).file('word/document.xml')!.async('string');
    expect(xml).toContain('Dépenses non justifiées');
    expect(xml).toContain('I. CONSTATATIONS FINANCIÈRES');
    const dl = await call(u.lecteur, 'report.download', { id: rep.id });
    expect(dl.contentBase64).toBe(rep.contentBase64);

    // finalisation bloquée tant qu'un constat n'est pas validé
    await call(u.chef, 'mission.setStatus', { missionId: mission.id, status: 'revue' });
    await expect(call(u.chef, 'mission.setStatus', { missionId: mission.id, status: 'finalisee' })).rejects.toThrow(/non validé/);
    expect(f2.id).toBeTruthy();

    // tableau de bord
    const dash = await call(u.lecteur, 'dashboard.mission', { missionId: mission.id });
    expect(dash.findings.total).toBe(2); expect(dash.anomalies.total).toBeGreaterThan(0);

    // journal d'audit : chaque mutation tracée, chaîne valide, lecture réservée
    const log = await call(u.chef, 'audit.list', { orgId, limit: 500 });
    expect(log.some((l: any) => l.action === 'finding.setStatus')).toBe(true);
    expect(JSON.stringify(log)).not.toContain(b64(csv).slice(0, 60));
    expect(JSON.stringify(log)).toContain('[contenu]');
    expect((await call(u.chef, 'audit.verify', { orgId })).ok).toBe(true);
    await expect(call(u.auditeur, 'audit.list', { orgId })).rejects.toMatchObject({ code: 'forbidden' });
    env.close();
  });

  it('conflit de version (édition concurrente) : pas d\'écrasement silencieux', async () => {
    const env = await setup();
    const org = await env.svc.invoke('org.create', { data: { name: 'Org', type: 'asbl_ong', profile: 'asbl' } }, env.admin);
    const a = await env.svc.invoke('org.update', { orgId: org.id, version: org.version, data: { city: 'A' } }, env.admin);
    await expect(env.svc.invoke('org.update', { orgId: org.id, version: org.version, data: { city: 'B' } }, env.admin)).rejects.toMatchObject({ code: 'conflict' });
    const after = await env.svc.invoke('org.get', { orgId: org.id }, env.admin);
    expect(after.city).toBe('A');
    expect(after.name).toBe('Org'); // régression : une modification partielle ne réinitialise pas les autres champs
    expect(after.profile).toBe('asbl');
    expect(a.version).toBe(org.version + 1);
    env.close();
  });

  it('corbeille : suppression logique, restauration, purge avec ré-authentification', async () => {
    const env = await setup();
    const org = await env.svc.invoke('org.create', { data: { name: 'Org', type: 'asbl_ong', profile: 'asbl' } }, env.admin);
    const p = await env.svc.invoke('projects.create', { orgId: org.id, data: { code: 'P1', name: 'Projet' } }, env.admin);
    await env.svc.invoke('projects.delete', { id: p.id }, env.admin);
    expect(await env.svc.invoke('projects.list', { orgId: org.id }, env.admin)).toHaveLength(0);
    const trash = await env.svc.invoke('trash.list', { orgId: org.id }, env.admin);
    expect(trash.map((t: any) => t.id)).toContain(p.id);
    await env.svc.invoke('trash.restore', { orgId: org.id, table: 'projects', id: p.id }, env.admin);
    expect(await env.svc.invoke('projects.list', { orgId: org.id }, env.admin)).toHaveLength(1);
    await env.svc.invoke('projects.delete', { id: p.id }, env.admin);
    await expect(env.svc.invoke('trash.purge', { orgId: org.id, table: 'projects', id: p.id, password: 'faux' }, env.admin)).rejects.toMatchObject({ code: 'reauth_required' });
    await env.svc.invoke('trash.purge', { orgId: org.id, table: 'projects', id: p.id, password: STRONG }, env.admin);
    expect(await env.svc.invoke('trash.list', { orgId: org.id }, env.admin)).toHaveLength(0);
    env.close();
  });

  it('données de démonstration fictives, clairement marquées et supprimables', async () => {
    const env = await setup();
    const d = await env.svc.invoke('demo.create', {}, env.admin);
    expect(d.findings).toBeGreaterThan(0);
    const org = await env.svc.invoke('org.get', { orgId: d.orgId }, env.admin);
    expect(org.name).toBe(DEMO_NAME); expect(org.is_demo).toBe(true);
    await expect(env.svc.invoke('demo.create', {}, env.admin)).rejects.toMatchObject({ code: 'conflict' });
    const rep = await env.svc.invoke('report.generate', { missionId: d.missionId }, env.admin);
    expect(rep.file_name).toMatch(/^Memo_DEMO-2026-01_/);
    await env.svc.invoke('demo.delete', { orgId: d.orgId }, env.admin);
    for (const t of ['organizations', 'missions', 'records', 'anomalies', 'findings', 'attachments']) expect((env.svc.db.prepare(`SELECT count(*) n FROM ${t}`).get() as any).n, t).toBe(0);
    const real = await env.svc.invoke('org.create', { data: { name: 'Vraie org', type: 'asbl_ong', profile: 'asbl' } }, env.admin);
    await expect(env.svc.invoke('demo.delete', { orgId: real.id }, env.admin)).rejects.toThrow(/démonstration/);
    env.close();
  });

  it('erreurs publiques sans détail technique ; opération inconnue refusée ; session requise', async () => {
    const env = await setup();
    expect(await env.svc.call('nope', {}, env.admin)).toMatchObject({ ok: false, error: { code: 'not_found' } });
    expect(await env.svc.call('__proto__', {}, env.admin)).toMatchObject({ ok: false });
    expect(await env.svc.call('session.me', {}, null)).toMatchObject({ ok: false, error: { code: 'forbidden' } });
    const r = await env.svc.call('org.get', { orgId: "1' OR '1'='1" }, env.admin);
    expect(r).toMatchObject({ ok: false, error: { code: 'invalid' } });
    env.close();
  });
});
