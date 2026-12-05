import { describe, expect, it } from 'vitest';
import { DEFAULT_PARAMS, RULES, runRules, type DataRow, type RuleContext } from '../src';

let seq = 0;
function rows(dataset: string, list: Record<string, any>[]): DataRow[] {
  return list.map((data, i) => ({ id: `${dataset}-${++seq}`, op_uid: `OP-${seq}`, dataset, data, source: { file: 'test.xlsx', sheet: 'S1', row: i + 2 } }));
}
function ctx(datasets: Record<string, Record<string, any>[]>, params: Partial<typeof DEFAULT_PARAMS> = {}): RuleContext {
  const r: Record<string, DataRow[]> = {};
  for (const [k, v] of Object.entries(datasets)) r[k] = rows(k, v);
  return {
    rows: r,
    params: { ...DEFAULT_PARAMS, ...params },
    mission: { period_start: '2026-01-01', period_end: '2026-03-31', currency: 'USD', materiality: 10000, fx_rates: [{ currency: 'CDF', rate: 0.0004 }], as_of: '2026-03-31' },
  };
}
function run(code: string, c: RuleContext) {
  const rule = RULES.find((r) => r.code === code)!;
  expect(rule, code).toBeTruthy();
  return runRules([rule], c).anomalies;
}
const op = (o: Record<string, any>) => ({ ref: 'P1', date: '2026-02-01', amount: 500, currency: 'USD', third_party: 'ACME', supporting_doc: true, approved_by: 'DG', prepared_by: 'COMPTA', paid_by: 'CAISSE', ...o });

// [code, datasets positifs, datasets négatifs, params]
const CASES: [string, Record<string, Record<string, any>[]>, Record<string, Record<string, any>[]>, Partial<typeof DEFAULT_PARAMS>?][] = [
  ['T01', { operations: [op({ ref: 'A' }), op({ ref: 'B', date: '2026-02-03' })] }, { operations: [op({ ref: 'A' }), op({ ref: 'B', date: '2026-02-20' })] }],
  ['T02', { operations: [op({ ref: 'A', invoice_no: 'F-1' }), op({ ref: 'B', invoice_no: 'F 1', amount: 700 })] }, { operations: [op({ ref: 'A', invoice_no: 'F-1', invoice_amount: 1000 }), op({ ref: 'B', invoice_no: 'F-1', amount: 500, invoice_amount: 1000 })] }],
  ['T03', { ventes: [{ invoice_no: 'FV-001', date: '2026-01-02', amount: 1 }, { invoice_no: 'FV-004', date: '2026-01-03', amount: 1 }] }, { ventes: [{ invoice_no: 'FV-001', date: '2026-01-02', amount: 1 }, { invoice_no: 'FV-002', date: '2026-01-03', amount: 1 }] }],
  ['T04', { operations: [op({ ref: 'A', amount: 600 }), op({ ref: 'B', amount: 600, date: '2026-02-04' })] }, { operations: [op({ ref: 'A', amount: 600 }), op({ ref: 'B', amount: 600, date: '2026-03-04' })] }],
  ['T05', { operations: [op({ amount: 5000, approved_by: '' })] }, { operations: [op({ amount: 5000 })] }],
  ['T06', { operations: [op({ supporting_doc: false })] }, { operations: [op({})] }],
  ['T07', { operations: [op({ amount: 1000, po_amount: 800 })] }, { operations: [op({ amount: 1000, po_amount: 1000, invoice_amount: 1000 })] }],
  ['T08', { tiers: [{ id: '1', name: 'Société Alpha SARL' }, { id: '2', name: 'SOCIETE ALPHA' }] }, { tiers: [{ id: '1', name: 'Alpha' }, { id: '2', name: 'Omega Services' }] }],
  ['T09', { tiers: [{ id: '1', name: 'Alpha', bank_account: 'CD00 1111' }, { id: '2', name: 'Beta', bank_account: 'CD001111' }] }, { tiers: [{ id: '1', name: 'Alpha', bank_account: '1' }, { id: '2', name: 'Beta', bank_account: '2' }] }],
  ['T10', { operations: [op({ prepared_by: 'Jean', approved_by: 'jean' })] }, { operations: [op({})] }],
  ['T11', { rapprochements: [{ bank_account: 'B1', period_end: '2026-01-31', reconciliation_date: '2026-04-15', prepared_by: 'A', reviewed_by: 'B' }] },
    { rapprochements: ['01-31', '02-28', '03-31'].map((d) => ({ bank_account: 'B1', period_end: `2026-${d}`, reconciliation_date: `2026-${d}`, prepared_by: 'A', reviewed_by: 'B', unexplained_difference: 0 })) }],
  ['T12', { avances: [{ ref: 'AV1', date: '2026-01-01', amount: 1000, justified_amount: 200 }] }, { avances: [{ ref: 'AV1', date: '2026-01-01', amount: 1000, justified_amount: 1000 }] }],
  ['T13', { operations: [op({ date: '2025-12-15' })] }, { operations: [op({})] }],
  ['T14', { operations: [op({ amount: 10000, approved_by: 'DG' })] }, { operations: [op({ amount: 10123.5, posting_date: '2026-02-02' })] }],
  ['T15', { operations: [op({ category: 'perdiem', attendance_list: false, id_document: true, voucher: true })] }, { operations: [op({ category: 'perdiem', attendance_list: true, id_document: true, voucher: true })] }],
  ['T16', { paie: [{ employee_id: 'E9', period: '2026-01', gross: 100 }], employes: [{ employee_id: 'E1', name: 'X', contract_ref: 'C1' }] },
    { paie: [{ employee_id: 'E1', period: '2026-01', gross: 100, days_present: 20 }], employes: [{ employee_id: 'E1', name: 'X', contract_ref: 'C1', contract_start: '2025-01-01' }] }],
  ['T17', { operations: [op({ currency: 'EUR' })] }, { operations: [op({ currency: 'CDF', amount: 1000000, fx_rate: 0.0004, amount_converted: 400 })] }],
  ['T18', { soldes: [{ account: '401', gl_balance: 1000, sub_balance: 900 }] }, { soldes: [{ account: '401', gl_balance: 1000, sub_balance: 1000 }] }],
  ['A01', { operations: [op({ project: 'PX', budget_line: 'L1' })], budget: [{ budget_line: 'L1', project: 'P1', amount: 1000 }] }, { operations: [op({ project: 'P1', budget_line: 'L1' })], budget: [{ budget_line: 'L1', project: 'P1', amount: 1000 }] }],
  ['A02', { operations: [op({ project: 'P1', budget_line: 'L1', date: '2026-03-15' })], budget: [{ budget_line: 'L1', project: 'P1', amount: 1000, period_start: '2026-01-01', period_end: '2026-02-28' }] },
    { operations: [op({ project: 'P1', budget_line: 'L1' })], budget: [{ budget_line: 'L1', project: 'P1', amount: 1000, period_start: '2026-01-01', period_end: '2026-02-28' }] }],
  ['A03', { operations: [op({ project: 'P1', budget_line: 'L1', amount: 900 }), op({ ref: 'P2', project: 'P1', budget_line: 'L1', amount: 300 })], budget: [{ budget_line: 'L1', project: 'P1', amount: 1000 }] },
    { operations: [op({ project: 'P1', budget_line: 'L1', amount: 900 })], budget: [{ budget_line: 'L1', project: 'P1', amount: 1000 }] }],
  ['A04', { operations: [op({ invoice_no: 'F9', project: 'P1', funder: 'B1' }), op({ ref: 'X', invoice_no: 'F9', project: 'P2', funder: 'B2' })] }, { operations: [op({ invoice_no: 'F9', project: 'P1' }), op({ ref: 'X', invoice_no: 'F10', project: 'P2' })] }],
  ['A05', { operations: [op({ voucher: false })] }, { operations: [op({ voucher: true })] }],
  ['A06', { operations: [op({ category: 'perdiem', id_document: false })] }, { operations: [op({ category: 'perdiem', id_document: true })] }],
  ['A07', { operations: [op({ category: 'personnel', employee_id: 'E1', date: '2026-02-01' })], employes: [{ employee_id: 'E1', name: 'X', contract_ref: 'C', contract_start: '2025-01-01', contract_end: '2025-12-31' }] },
    { operations: [op({ category: 'personnel', employee_id: 'E1' })], employes: [{ employee_id: 'E1', name: 'X', contract_ref: 'C', contract_start: '2025-01-01', contract_end: '2026-12-31' }] }],
  ['A08', { operations: [op({ category: 'achat', invoice_no: '' })] }, { operations: [op({ category: 'achat', invoice_no: 'F1', invoice_date: '2026-01-30' })] }],
  ['A09', { tiers: [{ id: '1', name: 'Alpha', tax_id: 'N1' }] }, { tiers: [{ id: '1', name: 'Alpha', tax_id: 'N1', rccm: 'R', address: 'Kin' }] }],
  ['A10', { operations: [op({ category: 'achat', amount: 6000, quotes_count: 1 })] }, { operations: [op({ category: 'achat', amount: 6000, quotes_count: 3, procurement_pv: true, po_ref: 'BC', delivery_ref: 'BL' })] }],
  ['A11', { operations: [op({ category: 'location' })] }, { operations: [op({ category: 'location', contract_ref: 'BAIL-1' })] }],
  ['A12', { operations: [op({ category: 'atelier', tdr: false })] }, { operations: [op({ category: 'atelier', tdr: true })] }],
  ['A13', { operations: [op({ category: 'mission', activity_report: false })] }, { operations: [op({ category: 'mission', activity_report: true })] }],
  ['A14', { operations: [op({ category: 'mission', mission_order: false })] }, { operations: [op({ category: 'mission', mission_order: true })] }],
  ['A15', { operations: [op({ category: 'formation', attendance_list: false })] }, { operations: [op({ category: 'formation', attendance_list: true })] }],
  ['A16', { operations: [op({ category: 'voyage', transport_proof: false })] }, { operations: [op({ category: 'voyage', transport_proof: true })] }],
  ['A17', { avances: [{ ref: 'AV', date: '2026-01-10', amount: 300, kind: 'mission' }] }, { avances: [{ ref: 'AV', date: '2026-01-10', amount: 300, kind: 'mission', justification_date: '2026-01-20', justified_amount: 300 }] }],
  ['A18', { operations: [op({ category: 'perdiem', participants_count: 10, perdiem_rate: 20, amount: 260 })] }, { operations: [op({ category: 'perdiem', participants_count: 10, perdiem_rate: 20, amount: 200 })] }],
  ['E01', { ventes: [{ invoice_no: 'V1', date: '2026-01-01', amount: 10, order_ref: 'C1' }] }, { ventes: [{ invoice_no: 'V1', date: '2026-01-01', amount: 10, order_ref: 'C1', delivery_ref: 'BL' }] }],
  ['E02', { ventes: [{ invoice_no: 'V1', date: '2026-01-01', amount: 100, customer: 'K' }, { invoice_no: 'AV1', date: '2026-01-02', amount: -20, customer: 'K', is_credit_note: true }] },
    { ventes: [{ invoice_no: 'V1', date: '2026-01-01', amount: 1000, customer: 'K' }, { invoice_no: 'AV1', date: '2026-01-02', amount: -1, customer: 'K', is_credit_note: true }] }],
  ['E03', { operations: [op({ category: 'achat' })] }, { operations: [op({ category: 'achat', delivery_ref: 'BL1' })] }],
  ['E05', { dettes: [{ ref: 'D1', supplier: 'S', date: '2025-10-01', amount: 50 }] }, { dettes: [{ ref: 'D1', supplier: 'S', date: '2026-03-01', amount: 50 }] }],
  ['E06', { tiers: [{ id: 'C', name: 'Client', credit_limit: 100, balance: 150 }] }, { tiers: [{ id: 'C', name: 'Client', credit_limit: 100, balance: 50 }] }],
  ['E07', { stocks: [{ item: 'I1', qty_book: -3 }] }, { stocks: [{ item: 'I1', qty_book: 10, qty_counted: 10 }] }],
  ['E08', { immobilisations: [{ asset_id: 'IM1', cost: 1000, card: false, last_inventory_date: '2026-01-01' }] }, { immobilisations: [{ asset_id: 'IM1', cost: 1000, card: true, last_inventory_date: '2026-01-01' }] }],
  ['E09', { immobilisations: [{ asset_id: 'IM1', cost: 1000, useful_life_years: 5, acquisition_date: '2024-03-31', accumulated_depreciation: 100 }] },
    { immobilisations: [{ asset_id: 'IM1', cost: 1000, useful_life_years: 5, acquisition_date: '2024-03-31', accumulated_depreciation: 400 }] }],
  ['E10', { paie: [{ employee_id: 'E1', period: '2026-01', gross: 1000 }, { employee_id: 'E1', period: '2026-02', gross: 1500 }] }, { paie: [{ employee_id: 'E1', period: '2026-01', gross: 1000 }, { employee_id: 'E1', period: '2026-02', gross: 1050 }] }],
  ['E11', { habilitations: [{ user: 'u1', right: 'creation_fournisseur' }, { user: 'u1', right: 'paiement' }] }, { habilitations: [{ user: 'u1', right: 'creation_fournisseur' }, { user: 'u2', right: 'paiement' }] }],
  ['E12', { operations: [op({ closing_entry: true, justification: '' })] }, { operations: [op({ closing_entry: true, justification: 'Provision congés' })] }],
];

describe('moteur de règles — chaque règle déclenchée et non déclenchée', () => {
  it('toutes les règles ont un cas de test', () => {
    const tested = new Set(CASES.map((c) => c[0]));
    expect(RULES.map((r) => r.code).filter((c) => !tested.has(c))).toEqual([]);
  });
  for (const [code, pos, neg, params] of CASES) {
    it(`${code} : cas positif`, () => {
      const a = run(code, ctx(pos, params));
      expect(a.length).toBeGreaterThan(0);
      for (const x of a) {
        expect(x.explanation.length).toBeGreaterThan(10);
        expect(x.limits.length).toBeGreaterThan(0);
        expect(x.verification.length).toBeGreaterThan(0);
        expect(x.record_ids.length).toBeGreaterThan(0);
        expect(x.sources[0].file).toBe('test.xlsx');
        // jamais de vocabulaire accusatoire
        expect(`${x.description} ${x.explanation}`).not.toMatch(/fraude (avérée|établie|prouvée)|coupable|fraudeur/i);
      }
    });
    it(`${code} : cas négatif`, () => {
      expect(run(code, ctx(neg, params))).toEqual([]);
    });
  }
  it('empreinte stable entre deux exécutions (pas de doublon d\'alerte)', () => {
    const c = ctx({ operations: [op({ supporting_doc: false })] });
    expect(run('T06', c)[0].fingerprint).toBe(run('T06', c)[0].fingerprint);
  });
  it('règle ignorée et signalée si les données ne sont pas importées', () => {
    const res = runRules(RULES.filter((r) => r.code === 'T18'), ctx({}));
    expect(res.executed[0].skipped).toMatch(/non importées/);
  });
  it('sévérité relevée au-delà du seuil de signification', () => {
    const a = run('T06', ctx({ operations: [op({ supporting_doc: false, amount: 20000, approved_by: 'DG' })] }));
    expect(a[0].severity).toBe('critique');
  });
  it('conversion en devise de mission via le taux documenté', () => {
    const a = run('T06', ctx({ operations: [op({ supporting_doc: false, amount: 1000000, currency: 'CDF' })] }));
    expect(a[0].amount).toBe(400);
  });
});
