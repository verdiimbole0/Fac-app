import { describe, expect, it } from 'vitest';
import {
  applyMapping, can, checkFile, CONTROLS, controlsForProfile, DATASETS, DOMAINS_COMMUN, formatAmount, getDataset, matrixCells,
  parseAmount, parseDate, proposeResidual, pseudonymize, restore, riskLevel, ROLES, suggestFramework, suggestMapping, summarizeImpacts, type Table,
} from '../src';

describe('format', () => {
  it('montants', () => {
    expect(parseAmount('43 026,49')).toBe(43026.49);
    expect(parseAmount('1,234.56')).toBe(1234.56);
    expect(parseAmount('(1 000)')).toBe(-1000);
    expect(parseAmount('12,5 USD')).toBe(12.5);
    expect(parseAmount('abc')).toBeNull();
    expect(formatAmount(43026.49)).toBe('43 026,49');
  });
  it('dates', () => {
    expect(parseDate('03/11/2026')).toBe('2026-11-03');
    expect(parseDate('2026-02-30')).toBeNull();
    expect(parseDate(45658)).toBe('2025-01-01');
  });
});

describe('bibliothèque de contrôles', () => {
  it('couvre les 12 domaines du socle commun', () => {
    for (const d of DOMAINS_COMMUN) expect(CONTROLS.some((c) => c.library === 'commun' && c.domain === d), d).toBe(true);
  });
  it('chaque contrôle a tous les attributs exigés', () => {
    const codes = new Set<string>();
    for (const c of CONTROLS) {
      expect(codes.has(c.code)).toBe(false); codes.add(c.code);
      for (const k of ['code', 'domain', 'objective', 'risk', 'activity', 'owner', 'frequency', 'criteria', 'riskLevel', 'coso', 'source', 'effectiveDate', 'version'] as const) expect(c[k], `${c.code}.${k}`).toBeTruthy();
      expect(c.evidence.length).toBeGreaterThan(0);
      expect(c.testMethod.length).toBeGreaterThan(0);
      expect(c.questions.length).toBeGreaterThan(0);
      for (const q of c.questions) { expect(q.text).toMatch(/\?$/); expect(q.help).toBeTruthy(); }
    }
  });
  it('bibliothèques distinctes ASBL et entreprise', () => {
    const asbl = controlsForProfile('asbl'); const ent = controlsForProfile('entreprise');
    expect(asbl.some((c) => c.library === 'entreprise')).toBe(false);
    expect(ent.some((c) => c.library === 'asbl')).toBe(false);
    expect(asbl.filter((c) => c.library === 'asbl').length).toBeGreaterThanOrEqual(15);
    expect(ent.filter((c) => c.library === 'entreprise').length).toBeGreaterThanOrEqual(10);
  });
  it('référentiel proposé, jamais imposé', () => {
    expect(suggestFramework('RD Congo', 'asbl').framework).toBe('SYCEBNL');
    expect(suggestFramework('RD Congo', 'asbl').note).toMatch(/confirmer/);
    expect(suggestFramework('Belgique', 'asbl').framework).toBe('AUTRE');
  });
});

describe('import : correspondance et validation', () => {
  const ds = getDataset('operations');
  const table: Table = {
    fileName: 'ops.csv', sheet: null,
    headers: ['N° pièce', 'Date', 'Montant', 'Fournisseur', 'Devise', 'Piece justificative'],
    rows: [['P1', '01/02/2026', '1 000,00', 'Alpha', 'USD', 'oui'], ['', '', '', '', '', ''], ['P2', '31/02/2026', '50', 'B', 'USD', 'oui'], ['P3', '02/02/2026', 'abc', 'B', 'USD', 'non'], ['P1', '01/02/2026', '1000', 'Alpha', 'USD', 'oui'], ['P4', '03/02/2026', '=cmd()', '=HYPERLINK("x")', 'usd', 'peut-être']],
    rowNumbers: [2, 3, 4, 5, 6, 7],
  };
  it('mapping automatique', () => {
    const m = suggestMapping(table.headers, ds);
    expect(m.ref).toBe(0); expect(m.date).toBe(1); expect(m.amount).toBe(2); expect(m.third_party).toBe(3); expect(m.currency).toBe(4); expect(m.supporting_doc).toBe(5);
  });
  it('lignes rejetées avec raisons, lignes vides, doublons internes conservés, provenance', () => {
    const r = applyMapping(table, ds, suggestMapping(table.headers, ds));
    expect(r.emptyRows).toBe(1);
    expect(r.rejected.map((x) => x.sourceRow).sort()).toEqual([4, 5, 7]);
    expect(r.rejected.find((x) => x.sourceRow === 4)!.reasons[0]).toMatch(/date valide/);
    expect(r.accepted.length).toBe(2);
    expect(r.duplicateRowsInFile).toBe(1);
    expect(new Set(r.accepted.map((x) => x.rowKey)).size).toBe(2);
    expect(r.accepted[0].sourceRow).toBe(2);
  });
  it('neutralise les formules et refuse une colonne obligatoire absente', () => {
    const t2: Table = { ...table, rows: [['P9', '03/02/2026', '5', '=HYPERLINK("x")', 'USD', 'oui']], rowNumbers: [2] };
    const r = applyMapping(t2, ds, suggestMapping(t2.headers, ds));
    expect(String(r.accepted[0].data.third_party).startsWith("'")).toBe(true);
    expect(() => applyMapping(table, ds, { ...suggestMapping(table.headers, ds), amount: null })).toThrow(/obligatoire/);
  });
  it('tous les jeux de données ont des identités valides', () => {
    for (const d of DATASETS) for (const k of d.identity) expect(d.fields.some((f) => f.key === k), `${d.key}.${k}`).toBe(true);
  });
});

describe('sécurité des fichiers', () => {
  const zipWith = (names: string[]) => {
    // archive ZIP minimale (entrées vides, stockées) construite à la main
    const parts: Buffer[] = []; const central: Buffer[] = []; let offset = 0;
    for (const n of names) {
      const nb = Buffer.from(n);
      const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(nb.length, 26);
      parts.push(lh, nb);
      const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(offset, 42);
      central.push(ch, nb); offset += 30 + nb.length;
    }
    const cd = Buffer.concat(central);
    const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(names.length, 8); eocd.writeUInt16LE(names.length, 10); eocd.writeUInt32LE(cd.length, 12); eocd.writeUInt32LE(offset, 16);
    return Buffer.concat([...parts, cd, eocd]);
  };
  it('accepte un xlsx sain, refuse macros, chemins dangereux, exécutable renommé, extensions actives', () => {
    expect(checkFile('a.xlsx', zipWith(['[Content_Types].xml', 'xl/workbook.xml'])).ok).toBe(true);
    expect(checkFile('a.xlsx', zipWith(['[Content_Types].xml', 'xl/workbook.xml', 'xl/vbaProject.bin'])).reason).toMatch(/macros/);
    expect(checkFile('a.docx', zipWith(['[Content_Types].xml', '../../evil.txt'])).reason).toMatch(/chemin dangereux/);
    expect(checkFile('facture.pdf', Buffer.from('MZ\x90\x00')).reason).toMatch(/exécutable/);
    expect(checkFile('x.xlsm', Buffer.from('PK')).ok).toBe(false);
    expect(checkFile('x.exe', Buffer.from('MZ')).ok).toBe(false);
    expect(checkFile('x.xls', Buffer.from([0xd0, 0xcf])).reason).toMatch(/xlsx/);
    expect(checkFile('x.csv', Buffer.from('a;b\n1;2')).ok).toBe(true);
    expect(checkFile('x.csv', Buffer.from([0x61, 0x00, 0x62])).ok).toBe(false);
    expect(checkFile('x.pdf', Buffer.from('%PDF-1.7 /JavaScript')).warnings.length).toBe(1);
    expect(checkFile('big.csv', Buffer.alloc(30 * 1024 * 1024, 0x41)).reason).toMatch(/volumineux/);
  });
  it('détecte une zip bomb (ratio anormal)', () => {
    const z = zipWith(['[Content_Types].xml', 'xl/a.xml']);
    // falsifie la taille décompressée de la 2e entrée : 1 octet compressé → 500 Mo
    const cdStart = z.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    const second = z.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), cdStart + 4);
    z.writeUInt32LE(1, second + 20); z.writeUInt32LE(500 * 1024 * 1024, second + 24);
    expect(checkFile('a.xlsx', z).reason).toMatch(/zip bomb|excessive/);
  });
});

describe('impacts financiers sans double comptage', () => {
  it('opération commune à deux constats : non cumulée', () => {
    const s = summarizeImpacts([
      { id: 'F1', section: 'I', impact_amount: 1000, impact_status: 'valide', operations: [{ op_uid: 'OP1', amount: 600 }, { op_uid: 'OP2', amount: 400 }] },
      { id: 'F2', section: 'II', impact_amount: 600, impact_status: 'valide', operations: [{ op_uid: 'OP1', amount: 600 }] },
      { id: 'F3', section: 'II', impact_amount: 250, impact_status: 'non_valide', operations: [{ op_uid: 'OP3', amount: 250 }] },
      { id: 'F4', section: 'II', impact_amount: null, impact_status: 'non_quantifie', operations: [] },
    ]);
    expect(s.gross).toBe(1850);
    expect(s.uniqueAll).toBe(1250);
    expect(s.overlapping).toBe(600);
    expect(s.uniqueConfirmed).toBe(1000);
    expect(s.unquantifiedCount).toBe(1);
    expect(s.sectionITotal).toBe(1000);
    expect(s.sharedOperations).toEqual([{ op_uid: 'OP1', findings: ['F1', 'F2'], amount: 600 }]);
    expect(s.warnings.join(' ')).toMatch(/pas cumulables/);
  });
});

describe('risques et permissions', () => {
  it('matrice configurable et résiduel proposé avec méthode', () => {
    expect(riskLevel(5, 5)).toBe('critique'); expect(riskLevel(1, 1)).toBe('faible');
    expect(matrixCells().length).toBe(25);
    const r = proposeResidual(4, 4, 'efficace');
    expect(r.probability).toBe(2); expect(r.method).toMatch(/valider/);
    expect(proposeResidual(4, 4, 'non_teste').probability).toBe(4);
    expect(riskLevel(2, 2, { probabilityLabels: [], impactLabels: [], thresholds: { critique: 4, elevee: 3, moderee: 2 }, controlReduction: {} })).toBe('critique');
  });
  it('rôles : moindre privilège', () => {
    expect(Object.keys(ROLES).length).toBe(7);
    expect(can('lecteur', 'finding.edit')).toBe(false);
    expect(can('contributeur_management', 'management.respond')).toBe(true);
    expect(can('contributeur_management', 'finding.edit')).toBe(false);
    expect(can('auditeur', 'finding.validate')).toBe(false);
    expect(can('reviseur', 'finding.validate')).toBe(true);
    expect(can('admin_org', 'trash.purge')).toBe(false);
    expect(can(undefined, 'org.read')).toBe(false);
  });
  it('pseudonymisation réversible', () => {
    const t = 'Paiement de 1 250,00 USD à Jean Mukendi (jean@x.cd), compte CD12345678901234';
    const p = pseudonymize(t, ['Jean Mukendi']);
    expect(p.text).not.toMatch(/Mukendi|jean@x|1 250|CD1234/);
    expect(restore(p.text, p.map)).toBe(t);
  });
});
