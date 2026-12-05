// Génération du mémorandum d'audit au format DOCX natif, reproduisant le modèle de référence
// (cf. docs/ANALYSE_MODELE_MEMO.md : géométrie, couleurs, colonnes, en-têtes répétés, note de non-cumulabilité).
import JSZip from 'jszip';
import { formatAmount, formatDateLong, formatDateShort, type ImpactSummary } from '@veriflow/core';
import { normalizeTemplate, OPTIONAL_SECTIONS, type OptionalSection, type TemplateSettings } from './template';
import { anchoredFullPageImage, cell, esc, imageSize, inlineImage, pageField, para, row, run, solidPng, table, W_NS } from './xml';

export interface MemoOperation { op_uid: string; ref: string; date: string | null; third_party: string; description: string; amount: number | null; source: string }
export interface MemoFinding {
  id: string;
  number: number;
  section: 'I' | 'II';
  title: string;
  category: string;
  process: string;
  operations_count: number;
  impact_amount: number | null;
  impact_status: 'valide' | 'non_valide' | 'non_quantifie';
  causes: string[];
  risks: string[];
  consequences: string[];
  recommendations: { text: string; priority?: string }[];
  management_comment: string;
  management_response?: string;
  criteria?: string;
  inherent_risk_level?: string | null;
  residual_risk_level?: string | null;
  owner?: string;
  due_date?: string | null;
  action_status?: string;
  operations: MemoOperation[];
}
export interface MemoProcess {
  name: string;
  objectives: string[];
  expected: string[];
  observed: string[];
  tests: string[];
  weaknesses: string[];
  risks: string[];
  improvements: string[];
  ratings: Record<string, number>;
}
export interface MemoInput {
  organization: { name: string; typeLabel: string };
  mission: { reference: string; title: string; period_start: string | null; period_end: string | null; currency: string; objectives?: string; scope?: string; exclusions?: string; methodology?: string };
  projects: string[];
  findings: MemoFinding[];
  impact: ImpactSummary;
  processes?: MemoProcess[];
  actions?: { finding: number; action: string; owner: string; due: string | null; status: string; priority: string }[];
  previousRecommendations?: { text: string; status: string; comment: string }[];
  limitations?: string[];
  documentsNotReceived?: string[];
  executiveSummary?: string;
  overallAssessment?: string;
  attentionPoints?: string[];
  riskSummary?: { level: string; count: number }[];
  generatedAt?: string;
}

export interface ImportedTemplate { docx: Buffer }

const LANDSCAPE_W = 15438;
const SZ = 15;            // 7,5 pt dans les tableaux, comme le modèle
const EMU_PER_TWIP = 635;

function lines(items: string[], prefix = true): string[] {
  const clean = items.map((x) => String(x ?? '').trim()).filter(Boolean);
  return clean.map((t, i) => para(run(prefix && clean.length > 0 ? `${i + 1}. ${t}` : t, { sz: SZ }), { after: 50 }));
}

function colWidths(showMgmt: boolean): number[] {
  const base = [500, 2300, 1300, 2300, 2200, 2200, 2600, 2038];
  if (showMgmt) return base;
  // Répartit la colonne « Commentaire du management » sur Observations et Recommandations.
  return [500, 2300 + 1019, 1300, 2300, 2200, 2200, 2600 + 1019];
}

function findingsTable(t: TemplateSettings, list: MemoFinding[], currency: string, total: number | null, annexEnabled: boolean, annexIndex: Map<string, number>): string {
  const c = t.colors; const widths = colWidths(t.showManagementComment);
  const heads = ['N°', 'Observations', `Impact financier (${currency})`, 'Causes / sources du problème', 'Risques', 'Conséquences', 'Recommandations', ...(t.showManagementComment ? ['Commentaire du management'] : [])];
  const header = row(heads.map((h, i) => cell(para(run(h, { b: true, color: 'FFFFFF', sz: SZ }), { jc: 'center' }), { w: widths[i], fill: c.primary, vAlign: 'center' })), { header: true });
  const body = list.map((f) => {
    const annex = annexEnabled ? annexIndex.get(f.id) : undefined;
    const obs = f.operations_count > 0 ? `${f.title} (${f.operations_count} opération(s)${annex ? ` – cf. Annexe ${annex}` : ''})` : f.title;
    const amount = f.impact_status === 'non_quantifie' || f.impact_amount === null ? 'Non quantifié' : formatAmount(f.impact_amount, t.locale);
    const cells = [
      cell(para(run(String(f.number), { b: true, color: c.primary, sz: SZ }), { jc: 'center' }), { w: widths[0] }),
      cell(para(run(obs, { b: true, color: c.primary, sz: SZ }), { after: 40 }), { w: widths[1] }),
      cell(para(run(amount, { b: true, color: c.primary, sz: SZ }), { jc: 'right' }), { w: widths[2] }),
      cell(lines(f.causes), { w: widths[3] }),
      cell(lines(f.risks), { w: widths[4] }),
      cell(lines(f.consequences), { w: widths[5] }),
      cell(lines(f.recommendations.map((r) => r.text)), { w: widths[6] }),
    ];
    if (t.showManagementComment) cells.push(cell(f.management_comment ? lines([f.management_comment], false) : [], { w: widths[7] }));
    return row(cells);
  });
  if (total !== null) {
    body.push(row([
      cell(para(run('Total constatations financières', { b: true, color: c.primary, sz: SZ })), { w: widths[0] + widths[1], span: 2, fill: c.total }),
      cell(para(run(formatAmount(total, t.locale), { b: true, color: c.primary, sz: SZ }), { jc: 'right' }), { w: widths[2], fill: c.total }),
      cell([], { w: widths.slice(3).reduce((a, b) => a + b, 0), span: widths.length - 3, fill: c.total }),
    ]));
  }
  return table(widths, [header, ...body], { borders: c.border, width: LANDSCAPE_W });
}

function simpleTable(t: TemplateSettings, heads: string[], widths: number[], data: string[][], alignRight: number[] = []): string {
  const total = widths.reduce((a, b) => a + b, 0);
  const scaled = widths.map((w) => Math.round(w / total * LANDSCAPE_W));
  scaled[scaled.length - 1] += LANDSCAPE_W - scaled.reduce((a, b) => a + b, 0);
  const header = row(heads.map((h, i) => cell(para(run(h, { b: true, color: 'FFFFFF', sz: SZ }), { jc: 'center' }), { w: scaled[i], fill: t.colors.primary, vAlign: 'center' })), { header: true });
  const rows = data.map((r) => row(r.map((v, i) => cell(String(v ?? '').split('\n').map((x) => para(run(x, { sz: SZ }), { jc: alignRight.includes(i) ? 'right' : undefined, after: 30 })), { w: scaled[i] }))));
  if (!data.length) rows.push(row([cell(para(run('Aucune donnée saisie dans Veriflow pour cette rubrique.', { i: true, color: t.colors.muted, sz: SZ })), { w: LANDSCAPE_W, span: heads.length })]));
  return table(scaled, [header, ...rows], { borders: t.colors.border, width: LANDSCAPE_W });
}

const h1 = (t: TemplateSettings, text: string, pageBreak = true) => para(run(text, { b: true, color: t.colors.accent, sz: 30 }), { style: 'Titre1', before: 240, after: 120, pageBreakBefore: pageBreak, keepNext: true, outline: 0 });
const h2 = (t: TemplateSettings, text: string) => para(run(text, { b: true, color: t.colors.accent }), { keepNext: true, before: 200, after: 100, outline: 1 });
const txt = (t: TemplateSettings, s: string) => para(run(s, { sz: 18 }), { jc: 'both', after: 80 });
const none = (t: TemplateSettings) => para(run('Aucune information saisie dans Veriflow pour cette rubrique.', { i: true, color: t.colors.muted, sz: 18 }));

export interface BuildResult { buffer: Buffer; warnings: string[]; pagesHint: number }

export async function buildMemo(input: MemoInput, settings: Partial<TemplateSettings>, imported?: ImportedTemplate): Promise<BuildResult> {
  const t = normalizeTemplate(settings);
  const c = t.colors; const cur = input.mission.currency;
  const warnings: string[] = [];
  const fill = (s: string) => s.replace(/\{\{DEVISE\}\}/g, cur).replace(/\{\{AUTORITE\}\}/g, t.validatingAuthority || '…');

  const sec1 = input.findings.filter((f) => f.section === 'I').sort((a, b) => a.number - b.number);
  const sec2 = input.findings.filter((f) => f.section === 'II').sort((a, b) => a.number - b.number);
  const annexEnabled = t.sections.includes('annexes_operations');
  const annexIndex = new Map<string, number>();
  let k = 0;
  for (const f of [...sec1, ...sec2]) if (f.operations.length) annexIndex.set(f.id, ++k);

  const body: string[] = [];
  // ---------- Page 1 : identification ----------
  body.push('<w:p/>', para('', { after: 200, jc: 'center' }), para('', { borderTop: { sz: 24, color: c.accent }, after: 240 }));
  body.push(para(run(t.title, { b: true, color: c.primary, sz: 46 }), { after: 120, jc: 'center' }));
  body.push(para(run(t.coverSubtitle, { b: true, color: c.accent, sz: 24 }), { after: 120, jc: 'center' }));
  const projects = input.projects.length ? [...input.projects] : [input.organization.name];
  const perCol = Math.ceil(projects.length / 5);
  const coverRows: string[] = [];
  for (let r = 0; r < perCol; r++) {
    coverRows.push(row(Array.from({ length: 5 }, (_, col) => {
      const p = projects[col * perCol + r];
      return cell(p ? para(`${run('▪ ', { color: c.accent, sz: SZ })}${run(p, { sz: SZ })}`, { before: 20, after: 20 }) : para('', { before: 20, after: 20 }), { w: 3000 });
    })));
  }
  body.push(table([3000, 3000, 3000, 3000, 3000], coverRows, { borders: null, width: 15000 }));
  body.push(para('', { after: 160 }));
  const period = input.mission.period_start && input.mission.period_end ? `${formatDateLong(input.mission.period_start)} – ${formatDateLong(input.mission.period_end)}` : 'non renseignée';
  body.push(para(run(`Période contractuelle : ${period} | Devise : ${cur}`, { color: c.muted }), { after: 80, jc: 'center' }));
  body.push(para(run(t.confidentialityNotice, { b: true, color: c.accent, sz: 18 }), { before: 200, jc: 'center' }));
  body.push(para('', { after: 60, jc: 'center' }));
  body.push(para(run(t.provisionalNotice, { i: true, color: '808080', sz: 17 }), { jc: 'center' }));

  // ---------- Page 2 : transmission ----------
  const date = t.letterDate ?? (input.generatedAt ?? new Date().toISOString()).slice(0, 10);
  body.push(para('', { pageBreakBefore: true }), para('', { after: 20 }));
  body.push(para(run(t.recipient, { b: true, sz: 21 }), { after: 20 }), para('', { after: 20 }));
  body.push(para(`${run(t.subject, { b: true, u: true, sz: 21 })}${run('\t', { sz: 21 })}${run(`${t.place}, le ${formatDateLong(date)}`, { b: true, sz: 21 })}`, { tabs: [{ val: 'right', pos: LANDSCAPE_W }], after: 60 }));
  body.push(para('', { after: 400 }), para(run(t.salutation, { sz: 21 }), { after: 120 }), para('', { after: 300 }));
  body.push(para(run(fill(t.transmissionText), { sz: 21 }), { after: 120, jc: 'both' }));
  body.push(para('', { after: 500 }), para('', { after: 20 }));
  for (const s of t.signatories) body.push(para(run(s, { b: true, sz: 21 }), { after: 20 }));
  if (t.firmName) body.push(para(run(t.firmName, { b: true, sz: 21 }), { after: 20 }));

  // ---------- Constats ----------
  body.push(para('', { pageBreakBefore: true }));
  body.push(h1(t, t.findingsTitle, false));
  body.push(h2(t, t.sectionITitle));
  if (sec1.length) body.push(findingsTable(t, sec1, cur, input.impact.sectionITotal, annexEnabled, annexIndex));
  else body.push(none(t));
  body.push(h2(t, t.sectionIITitle));
  if (sec2.length) body.push(findingsTable(t, sec2, cur, null, annexEnabled, annexIndex));
  else body.push(none(t));
  body.push(para(run(fill(t.nonCumulativeNote), { i: true, color: c.muted, sz: SZ }), { before: 120, jc: 'both' }));
  if (input.impact.sharedOperations.length || Math.abs(input.impact.sectionITotal - input.impact.sectionIUnique) > 0.01) {
    body.push(para(run(`Avertissement : ${input.impact.warnings.join(' ')}`, { i: true, color: c.accent, sz: SZ }), { jc: 'both' }));
  }

  // ---------- Sections optionnelles, dans l'ordre choisi ----------
  for (const s of t.sections) body.push(...renderSection(s, t, input, annexIndex));

  // ---------- Section 1 (paysage) ----------
  const sect1 = `<w:sectPr><w:headerReference w:type="default" r:id="rIdHdr"/><w:footerReference w:type="default" r:id="rIdFtr"/><w:headerReference w:type="first" r:id="rIdHdrFirst"/><w:footerReference w:type="first" r:id="rIdFtrFirst"/><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="600" w:right="700" w:bottom="600" w:left="700" w:header="708" w:footer="708" w:gutter="0"/><w:cols w:space="720"/><w:titlePg/><w:docGrid w:linePitch="360"/></w:sectPr>`;
  let finalSect: string;
  if (t.backCover) {
    body.push(`<w:p><w:pPr>${sect1}</w:pPr></w:p>`);
    body.push(`<w:p>${anchoredFullPageImage('rIdBack', 7560310, 10692130, 901, 'Quatrième de couverture')}</w:p>`);
    finalSect = `<w:sectPr><w:headerReference w:type="default" r:id="rIdHdrFirst"/><w:footerReference w:type="default" r:id="rIdFtrFirst"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="900" w:bottom="400" w:left="900" w:header="0" w:footer="0" w:gutter="0"/><w:cols w:space="720"/><w:docGrid w:linePitch="360"/></w:sectPr>`;
  } else finalSect = sect1;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document ${W_NS}><w:body>${body.join('')}${finalSect}</w:body></w:document>`;

  // ---------- En-têtes / pieds ----------
  const zip = new JSZip();
  const rels: string[] = [
    '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
    '<Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>',
    '<Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>',
    '<Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>',
    '<Relationship Id="rIdHdrFirst" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header2.xml"/>',
    '<Relationship Id="rIdFtrFirst" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer2.xml"/>',
  ];
  const ctypes: string[] = [];
  let stylesXml = STYLES_XML;
  let header1 = '';
  let footer1 = '';
  const placeholders: Record<string, string> = {
    CABINET: t.firmName, TITRE: t.title, ORGANISATION: input.organization.name, MISSION: `${input.mission.reference} — ${input.mission.title}`,
    PERIODE: period, DATE: formatDateLong(date), DEVISE: cur, ENTETE: t.headerText, PIED: t.footerText,
  };

  if (imported) {
    const r = await adoptImportedTemplate(imported.docx, zip, placeholders, warnings);
    if (r.styles) stylesXml = r.styles;
    if (r.header) header1 = r.header;
    if (r.footer) footer1 = r.footer;
    if (r.extraContentTypes) ctypes.push(...r.extraContentTypes);
  }
  if (!header1) {
    let logoRun = '';
    if (t.logoPng) {
      const buf = Buffer.from(t.logoPng, 'base64');
      const size = imageSize(buf);
      if (size && buf.length < 5 * 1024 * 1024) {
        const cy = 304800; const cx = Math.round(cy * size.w / size.h);
        zip.file(`word/media/logo.${size.ext === 'png' ? 'png' : 'jpeg'}`, buf);
        zip.file('word/_rels/header1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.${size.ext === 'png' ? 'png' : 'jpeg'}"/></Relationships>`);
        logoRun = inlineImage('rIdLogo', Math.min(cx, 2400000), cy, 1001, 'Logo');
      } else warnings.push('Logo ignoré : image PNG/JPEG invalide ou trop volumineuse.');
    }
    const left = logoRun || run(t.firmName || '', { b: true, color: c.primary, sz: 22 });
    header1 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:hdr ${W_NS}>${para(`${left}${run('\t', { sz: 18 })}${run(t.headerText, { i: true, color: c.muted, sz: 16 })}`, { borderBottom: { sz: 4, color: c.accent }, tabs: [{ val: 'right', pos: LANDSCAPE_W }], after: 100 })}</w:hdr>`;
  }
  if (!footer1) {
    footer1 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:ftr ${W_NS}>${para(`${run(`${t.footerText}  |  Page `, { color: '808080', sz: 15 })}${pageField({ color: '808080', sz: 15 })}`, { borderTop: { sz: 4, color: c.accent }, before: 60, jc: 'center' })}</w:ftr>`;
  }
  const emptyHdr = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:hdr ${W_NS}><w:p/></w:hdr>`;
  const emptyFtr = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:ftr ${W_NS}><w:p/></w:ftr>`;

  if (t.backCover) {
    zip.file('word/media/backcover.png', solidPng(t.backCoverColor));
    rels.push('<Relationship Id="rIdBack" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/backcover.png"/>');
  }

  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/header2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/word/footer2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${ctypes.join('')}</Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`);
  zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
  zip.file('word/document.xml', documentXml);
  zip.file('word/styles.xml', stylesXml);
  zip.file('word/settings.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:settings ${W_NS}><w:zoom w:percent="100"/><w:defaultTabStop w:val="708"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat><w:themeFontLang w:val="fr-FR"/></w:settings>`);
  zip.file('word/header1.xml', header1);
  zip.file('word/footer1.xml', footer1);
  zip.file('word/header2.xml', emptyHdr);
  zip.file('word/footer2.xml', emptyFtr);
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(`${t.title} — ${input.mission.reference}`)}</dc:title><dc:creator>VERIFLOW</dc:creator><dc:language>fr-FR</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`);
  zip.file('docProps/app.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>VERIFLOW</Application></Properties>`);
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  return { buffer, warnings, pagesHint: 3 + Math.ceil(input.findings.length / 4) };
}

function renderSection(s: OptionalSection, t: TemplateSettings, input: MemoInput, annexIndex: Map<string, number>): string[] {
  const out: string[] = [h1(t, OPTIONAL_SECTIONS[s])];
  const cur = input.mission.currency; const fa = (n: number) => formatAmount(n, t.locale);
  const all = [...input.findings].sort((a, b) => a.number - b.number);
  switch (s) {
    case 'synthese':
      out.push(input.executiveSummary ? txt(t, input.executiveSummary) : none(t));
      out.push(txt(t, `Mission ${input.mission.reference} — ${input.mission.title}. Organisation : ${input.organization.name} (${input.organization.typeLabel}). ${input.findings.length} constat(s) : ${input.findings.filter((f) => f.section === 'I').length} constatation(s) financière(s) et ${input.findings.filter((f) => f.section === 'II').length} faiblesse(s) de contrôle interne.`));
      if (input.mission.objectives) out.push(txt(t, `Objectifs : ${input.mission.objectives}`));
      if (input.mission.scope) out.push(txt(t, `Périmètre : ${input.mission.scope}`));
      if (input.mission.exclusions) out.push(txt(t, `Exclusions : ${input.mission.exclusions}`));
      if (input.mission.methodology) out.push(txt(t, `Méthodologie : ${input.mission.methodology}`));
      break;
    case 'appreciation_ci':
      out.push(input.overallAssessment ? txt(t, input.overallAssessment) : none(t));
      if (input.processes?.length) out.push(simpleTable(t, ['Processus', 'Efficace', 'Partiellement efficace', 'Inefficace', 'Inexistant', 'Non testé', 'Non applicable'], [4, 1, 1, 1, 1, 1, 1],
        input.processes.map((p) => [p.name, ...['efficace', 'partiellement_efficace', 'inefficace', 'inexistant', 'non_teste', 'non_applicable'].map((k) => String(p.ratings[k] ?? 0))]), [1, 2, 3, 4, 5, 6]));
      break;
    case 'matrice_risques':
      out.push(simpleTable(t, ['N°', 'Constat', 'Processus', 'Risque inhérent', 'Risque résiduel'], [1, 8, 4, 2, 2],
        all.map((f) => [String(f.number), f.title, f.process, f.inherent_risk_level ?? 'Non coté', f.residual_risk_level ?? 'Non coté (validation requise)'])));
      if (input.riskSummary?.length) out.push(txt(t, `Répartition : ${input.riskSummary.map((r) => `${r.level} : ${r.count}`).join(' ; ')}.`));
      break;
    case 'analyse_processus':
      for (const p of input.processes ?? []) {
        out.push(h2(t, p.name));
        out.push(simpleTable(t, ['Faiblesses relevées', 'Risques', 'Pistes d\'amélioration'], [1, 1, 1], [[p.weaknesses.join('\n') || '—', p.risks.join('\n') || '—', p.improvements.join('\n') || '—']]));
      }
      if (!input.processes?.length) out.push(none(t));
      break;
    case 'points_attention':
      if (input.attentionPoints?.length) out.push(...input.attentionPoints.map((x, i) => txt(t, `${i + 1}. ${x}`))); else out.push(none(t));
      break;
    case 'recommandations_prioritaires': {
      const recs = all.flatMap((f) => f.recommendations.filter((r) => r.priority === 'haute').map((r) => [String(f.number), f.title, r.text]));
      out.push(simpleTable(t, ['N° constat', 'Constat', 'Recommandation prioritaire'], [1, 5, 8], recs));
      break;
    }
    case 'plan_action':
      out.push(simpleTable(t, ['N° constat', 'Action corrective', 'Responsable', 'Échéance', 'Priorité', 'Statut'], [1, 7, 3, 2, 2, 3],
        (input.actions ?? []).map((a) => [String(a.finding), a.action, a.owner, formatDateShort(a.due), a.priority, a.status])));
      break;
    case 'suivi_anterieur':
      out.push(simpleTable(t, ['Recommandation antérieure', 'Statut', 'Commentaire'], [8, 2, 5], (input.previousRecommendations ?? []).map((r) => [r.text, r.status, r.comment])));
      break;
    case 'limites':
      out.push(h2(t, 'Limites de l\'examen'));
      if (input.limitations?.length) out.push(...input.limitations.map((x, i) => txt(t, `${i + 1}. ${x}`))); else out.push(none(t));
      out.push(h2(t, 'Documents demandés et non reçus'));
      if (input.documentsNotReceived?.length) out.push(...input.documentsNotReceived.map((x, i) => txt(t, `${i + 1}. ${x}`))); else out.push(none(t));
      break;
    case 'synthese_montants': {
      const i = input.impact;
      out.push(simpleTable(t, ['Indicateur', `Montant (${cur})`, 'Commentaire'], [5, 2, 8], [
        ['Montant brut des constats', fa(i.gross), 'Somme des impacts de tous les constats quantifiés — non cumulable.'],
        ['Montant potentiellement chevauchant', fa(i.overlapping), 'Part portant sur des opérations communes à plusieurs constats.'],
        ['Montant unique (toutes opérations distinctes)', fa(i.uniqueAll), 'Opérations distinctes, constats validés ou non.'],
        ['Montant unique confirmé', fa(i.uniqueConfirmed), 'Opérations distinctes des constats dont l\'impact est validé.'],
        ['Constats non quantifiés', String(i.unquantifiedCount), 'Nombre de constats sans montant.'],
      ], [1]));
      for (const w of i.warnings) out.push(para(run(w, { i: true, color: t.colors.accent, sz: SZ })));
      break;
    }
    case 'annexes_operations':
      for (const f of all) {
        const k = annexIndex.get(f.id); if (!k) continue;
        out.push(h2(t, `Annexe ${k} — Constat n° ${f.number} : ${f.title}`));
        out.push(simpleTable(t, ['Id. opération', 'Référence', 'Date', 'Tiers', 'Libellé', `Montant (${cur})`, 'Source'], [2, 2, 1.5, 3, 5, 2, 3],
          f.operations.map((o) => [o.op_uid, o.ref, formatDateShort(o.date), o.third_party, o.description, o.amount === null ? '' : fa(o.amount), o.source]), [5]));
      }
      if (!annexIndex.size) out.push(none(t));
      break;
    case 'analyse_complementaire':
      out[0] = h1(t, 'ANALYSE COMPLÉMENTAIRE DU DISPOSITIF DE CONTRÔLE INTERNE');
      if (input.processes?.length) {
        out.push(simpleTable(t, ['Processus', 'Objectifs', 'Contrôles attendus', 'Contrôles observés', 'Résultats des tests', 'Faiblesses', 'Risques', 'Pistes d\'amélioration'], [2, 2.5, 2.5, 2.5, 2.5, 2.5, 2, 2.5],
          input.processes.map((p) => [p.name, p.objectives.join('\n'), p.expected.join('\n'), p.observed.join('\n') || 'Non documenté', p.tests.join('\n') || 'Non testé', p.weaknesses.join('\n') || 'Aucune relevée', p.risks.join('\n'), p.improvements.join('\n')])));
      } else out.push(none(t));
      break;
  }
  return out;
}

/** Reprend styles, en-tête et pied par défaut d'un modèle .docx importé (le fichier source n'est jamais modifié). */
async function adoptImportedTemplate(docx: Buffer, out: JSZip, ph: Record<string, string>, warnings: string[]): Promise<{ styles?: string; header?: string; footer?: string; extraContentTypes?: string[] }> {
  const src = await JSZip.loadAsync(docx);
  const res: { styles?: string; header?: string; footer?: string; extraContentTypes?: string[] } = { extraContentTypes: [] };
  const styles = await src.file('word/styles.xml')?.async('string');
  if (styles) res.styles = styles; else warnings.push('Le modèle importé ne contient pas de styles : styles Veriflow utilisés.');
  const doc = await src.file('word/document.xml')?.async('string');
  const relsXml = await src.file('word/_rels/document.xml.rels')?.async('string');
  if (!doc || !relsXml) { warnings.push('Modèle importé illisible : en-tête et pied Veriflow utilisés.'); return res; }
  const sects = doc.match(/<w:sectPr[\s\S]*?<\/w:sectPr>/g) ?? [];
  const relTarget = (rid: string) => {
    const rel = new RegExp(`<Relationship[^>]*Id="${rid}"[^>]*Target="([^"]+)"|<Relationship[^>]*Target="([^"]+)"[^>]*Id="${rid}"`).exec(relsXml);
    return rel ? (rel[1] ?? rel[2]).replace(/^\/?word\//, '') : null;
  };
  // Choisit, parmi toutes les sections, le premier en-tête / pied « default » ayant un contenu (texte ou image).
  const target = async (kind: 'header' | 'footer') => {
    for (const sect of sects) {
      const id = new RegExp(`<w:${kind}Reference[^>]*w:type="default"[^>]*r:id="([^"]+)"|<w:${kind}Reference[^>]*r:id="([^"]+)"[^>]*w:type="default"`).exec(sect);
      const rid = id?.[1] ?? id?.[2];
      const name = rid ? relTarget(rid) : null;
      if (!name) continue;
      const xml = await src.file(`word/${name}`)?.async('string');
      if (xml && /<w:t[ >]|<w:drawing|<w:pict/.test(xml)) return name;
    }
    return null;
  };
  const replace = (xml: string) => xml.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in ph ? esc(ph[k]) : m));
  for (const kind of ['header', 'footer'] as const) {
    const name = await target(kind);
    if (!name || !/^[A-Za-z0-9_.-]+\.xml$/.test(name)) { warnings.push(`Le modèle importé n'a pas de ${kind === 'header' ? 'en-tête' : 'pied de page'} par défaut : version Veriflow utilisée.`); continue; }
    const xml = await src.file(`word/${name}`)?.async('string');
    if (!xml) continue;
    res[kind] = replace(xml);
    const partRels = await src.file(`word/_rels/${name}.rels`)?.async('string');
    if (partRels) {
      const outName = kind === 'header' ? 'header1.xml' : 'footer1.xml';
      let cleaned = partRels;
      for (const m of partRels.matchAll(/Target="([^"]+)"/g)) {
        const tgt = m[1];
        if (/^https?:|^\.\.|^\//i.test(tgt) || !/^media\/[A-Za-z0-9_.-]+\.(png|jpe?g|gif|emf|wmf)$/i.test(tgt)) { cleaned = cleaned.replace(m[0], 'Target="media/_ignored.png"'); warnings.push(`Ressource externe ou non supportée ignorée dans le modèle : ${tgt}`); continue; }
        const data = await src.file(`word/${tgt}`)?.async('nodebuffer');
        if (data) {
          out.file(`word/${tgt}`, data);
          const ext = tgt.split('.').pop()!.toLowerCase();
          if (['gif', 'emf', 'wmf'].includes(ext)) res.extraContentTypes!.push(`<Default Extension="${ext}" ContentType="image/${ext === 'emf' ? 'x-emf' : ext === 'wmf' ? 'x-wmf' : 'gif'}"/>`);
        }
      }
      out.file(`word/_rels/${outName}.rels`, cleaned);
    }
  }
  res.extraContentTypes = [...new Set(res.extraContentTypes)];
  return res;
}

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="fr-FR" w:eastAsia="fr-FR" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="paragraph" w:styleId="Titre1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="300" w:after="140"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:bCs/><w:color w:val="C91B2C"/><w:sz w:val="30"/><w:szCs w:val="30"/></w:rPr></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;
