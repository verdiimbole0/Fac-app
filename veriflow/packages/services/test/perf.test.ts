import { describe, expect, it } from 'vitest';
import { b64, setup } from './helpers';

describe('performance', () => {
  it('import et analyse de 20 000 opérations dans un délai raisonnable', async () => {
    const env = await setup();
    const org = await env.svc.invoke('org.create', { data: { name: 'Perf', type: 'asbl_ong', profile: 'asbl' } }, env.admin);
    const m = await env.svc.invoke('mission.create', { orgId: org.id, data: { reference: 'P', title: 'Perf', type: 'audit_financier', period_start: '2025-01-01', period_end: '2025-12-31', materiality: 10000 } }, env.admin);
    const lines = ['ref;date;amount;currency;description;category;third_party;supporting_doc;approved_by;prepared_by;paid_by;project'];
    for (let i = 0; i < 20000; i++) {
      const d = `2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`;
      lines.push(`OP-${i};${d};${(100 + (i % 997) * 3.7).toFixed(2)};USD;Dépense ${i};fourniture;Fournisseur ${i % 300};${i % 50 ? 'oui' : 'non'};${i % 40 ? 'Dir' : ''};Compta;Caisse;PRJ-1`);
    }
    const t0 = Date.now();
    const prev = await env.svc.invoke('import.preview', { missionId: m.id, fileName: 'big.csv', contentBase64: b64(lines.join('\n')) }, env.admin);
    const c = await env.svc.invoke('import.commit', { id: prev.id, sheet: 'CSV', dataset: 'operations' }, env.admin);
    const tImport = Date.now() - t0;
    expect(c.data.stats.created).toBe(20000);
    const t1 = Date.now();
    const run = await env.svc.invoke('rules.run', { missionId: m.id }, env.admin);
    const tRules = Date.now() - t1;
    expect(run.total).toBeGreaterThan(0);
    const t2 = Date.now();
    const page = await env.svc.invoke('records.list', { missionId: m.id, dataset: 'operations', limit: 100 }, env.admin);
    const tList = Date.now() - t2;
    expect(page.total).toBe(20000);
    console.log(`[perf] import 20k: ${tImport} ms · règles: ${tRules} ms (${run.total} alertes) · page: ${tList} ms`);
    expect(tImport).toBeLessThan(60000);
    expect(tRules).toBeLessThan(60000);
    env.close();
  }, 180000);
});
