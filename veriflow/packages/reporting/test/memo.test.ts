import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { buildMemo, DEFAULT_TEMPLATE, OPTIONAL_SECTIONS, type OptionalSection } from '../src';
import { sampleMemo } from './fixture';

const OUT = path.resolve(__dirname, '../../../test-output/reporting');
const REF = path.resolve(__dirname, '../../../reference/Memo_Audit_Projet app.docx');
const hasSoffice = (() => { try { execFileSync('soffice', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } })();

async function docXml(buf: Buffer) { return (await JSZip.loadAsync(buf)).file('word/document.xml')!.async('string'); }

function toPdf(docx: string): { pages: number; text: string; pdf: string } {
  const dir = path.dirname(docx);
  execFileSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', dir, docx], { stdio: 'ignore', timeout: 120000 });
  const pdf = docx.replace(/\.docx$/, '.pdf');
  const info = execFileSync('pdfinfo', [pdf]).toString();
  const text = execFileSync('pdftotext', ['-layout', pdf, '-']).toString();
  return { pages: Number(/Pages:\s+(\d+)/.exec(info)![1]), text, pdf };
}

describe('mémorandum Word', () => {
  mkdirSync(OUT, { recursive: true });

  it('structure fidèle au modèle de référence', async () => {
    const { buffer, warnings } = await buildMemo(sampleMemo(), { ...DEFAULT_TEMPLATE, firmName: 'CABINET FICTIF' });
    expect(warnings).toEqual([]);
    const x = await docXml(buffer);
    // pages paysage A4, titlePg, marges du modèle
    expect(x).toContain('<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>');
    expect(x).toContain('<w:pgMar w:top="600" w:right="700" w:bottom="600" w:left="700"');
    expect(x).toContain('<w:titlePg/>');
    // textes et rubriques du modèle
    for (const s of ['MÉMORANDUM D\'AUDIT', 'Projets audités', 'Période contractuelle : 01 Janvier 2026 – 30 Septembre 2026 | Devise : USD', 'DOCUMENT PROVISOIRE — DIFFUSION RESTREINTE',
      'Directeur Pays', 'Concerne : Transmission du mémo de l&apos;audit'.replace('&apos;', '\''), 'Kinshasa, le 03 Novembre 2026', 'Monsieur,', 'Managing Director', 'Expert-comptable',
      'Constats d\'audit', 'I. CONSTATATIONS FINANCIÈRES – Opérations non justifiées', 'II. CONSTATS LIÉS AUX FAIBLESSES DU CONTRÔLE INTERNE', 'Total constatations financières',
      'les impacts financiers de la section II ne sont donc pas cumulables', 'ANALYSE COMPLÉMENTAIRE DU DISPOSITIF DE CONTRÔLE INTERNE']) expect(x, s).toContain(s.replace(/'/g, '\''));
    // 8 colonnes, grille exacte, en-têtes répétés, lignes insécables
    expect(x).toContain('<w:gridCol w:w="500"/><w:gridCol w:w="2300"/><w:gridCol w:w="1300"/><w:gridCol w:w="2300"/><w:gridCol w:w="2200"/><w:gridCol w:w="2200"/><w:gridCol w:w="2600"/><w:gridCol w:w="2038"/>');
    for (const h of ['N°', 'Observations', 'Impact financier (USD)', 'Causes / sources du problème', 'Risques', 'Conséquences', 'Recommandations', 'Commentaire du management']) expect(x).toContain(`>${h}<`);
    expect((x.match(/<w:tblHeader\/>/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(x).toContain('<w:cantSplit/>');
    expect(x).toContain('w:fill="182232"'); expect(x).toContain('w:fill="D9D9D9"'); expect(x).toContain('w:color="C91B2C"');
    expect(x).toContain('Dépenses non justifiées (32 opération(s) – cf. Annexe 1)');
    // total = section I seulement
    expect(x).toMatch(/Total constatations financières[\s\S]{0,400}?\d/);
    // pied : champ PAGE
    const zip = await JSZip.loadAsync(buffer);
    expect(await zip.file('word/footer1.xml')!.async('string')).toContain('PAGE');
    expect(await zip.file('word/header1.xml')!.async('string')).toContain('Mémorandum d\'audit — Partenaire');
    writeFileSync(path.join(OUT, 'memo-reference.docx'), buffer);
  });

  it('colonne management masquable, sections et ordre configurables, quatrième de couverture optionnelle', async () => {
    const sections = Object.keys(OPTIONAL_SECTIONS).reverse() as OptionalSection[];
    const { buffer } = await buildMemo(sampleMemo(3), { showManagementComment: false, sections, backCover: true, backCoverColor: '123456', title: 'MÉMO PERSONNALISÉ' });
    const x = await docXml(buffer);
    expect(x).not.toContain('>Commentaire du management<');
    expect(x).toContain('MÉMO PERSONNALISÉ');
    expect(x.indexOf('ANALYSE COMPLÉMENTAIRE')).toBeLessThan(x.indexOf('>Synthèse exécutive<'));
    expect(x).toContain('Quatrième de couverture');
    expect(x).toContain('<w:pgSz w:w="11906" w:h="16838"/>');
    writeFileSync(path.join(OUT, 'memo-options.docx'), buffer);
  });

  it('échappe le contenu (pas d\'injection XML)', async () => {
    const m = sampleMemo(1); m.findings[0].title = '<w:p>Injection & "test"</w:p>';
    const x = await docXml((await buildMemo(m, {})).buffer);
    expect(x).toContain('&lt;w:p&gt;Injection &amp; &quot;test&quot;&lt;/w:p&gt;');
  });

  it('modèle .docx importé : styles/en-tête repris, original jamais modifié', async () => {
    const before = createHash('sha256').update(readFileSync(REF)).digest('hex');
    const { buffer, warnings } = await buildMemo(sampleMemo(2), {}, { docx: readFileSync(REF) });
    expect(createHash('sha256').update(readFileSync(REF)).digest('hex')).toBe(before);
    const zip = await JSZip.loadAsync(buffer);
    expect(await zip.file('word/header1.xml')!.async('string')).toContain('Partenaire');
    expect(Object.keys(zip.files).some((f) => f.startsWith('word/media/image'))).toBe(true);
    expect(warnings.filter((w) => /illisible/.test(w))).toEqual([]);
    writeFileSync(path.join(OUT, 'memo-imported-template.docx'), buffer);
  });

  it.runIf(hasSoffice)('s\'ouvre dans un traitement de texte, en-têtes répétés sur plusieurs pages, rendu PNG', async () => {
    const file = path.join(OUT, 'memo-reference.docx');
    if (!existsSync(file)) writeFileSync(file, (await buildMemo(sampleMemo(), { firmName: 'CABINET FICTIF' })).buffer);
    const { pages, text, pdf } = toPdf(file);
    expect(pages).toBeGreaterThanOrEqual(5);
    expect(text).toContain('MÉMORANDUM D\'AUDIT');
    expect(text).toContain('Constats d\'audit');
    // la ligne d'en-tête du tableau apparaît sur plusieurs pages (répétition)
    expect((text.match(/Causes \/ sources du problème/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(text).toMatch(/Page 2/);
    const pngDir = path.join(OUT, 'png'); rmSync(pngDir, { recursive: true, force: true }); mkdirSync(pngDir);
    execFileSync('pdftoppm', ['-r', '60', '-png', pdf, path.join(pngDir, 'page')]);
    // débordement : le texte ne doit pas dépasser la largeur de page (pdftotext -bbox)
    const bbox = execFileSync('pdftotext', ['-bbox', pdf, '-']).toString();
    const pageW = Number(/<page width="([\d.]+)"/.exec(bbox)![1]);
    const xMax = Math.max(...[...bbox.matchAll(/xMax="([\d.]+)"/g)].map((m) => Number(m[1])));
    expect(xMax).toBeLessThanOrEqual(pageW);
  });
});
