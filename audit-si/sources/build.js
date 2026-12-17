// Génère le rapport d'audit SI (docx) – MBOKA Audit & Conseil SARL (entreprise fictive)
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, Header, Footer,
  AlignmentType, HeadingLevel, BorderStyle, WidthType, ShadingType, VerticalAlign, PageNumber,
  TabStopType, LevelFormat, PageBreak, TableLayoutType,
} = require('docx');

const OUTFILE = process.argv[2];
const PAGES = fs.existsSync(path.join(__dirname, 'pages.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'pages.json'))) : {};

const BLUE = '1F3864', RED = '8B1A1A', BT = 'DCE4F0', BTT = 'F2F5FA', RT = 'F4DADA', GREY = '595959';
const FONT = 'Arial';
const W = 9638; // largeur utile (A4, marges 2 cm)
const BODY = 21; // 10,5 pt
const TB = 17;   // 8,5 pt dans les tableaux

// ---------- texte enrichi : **gras**, __rouge gras__, //italique// ----------
function runs(text, o = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|__[^_]+__|\/\/[^/]+\/\/)/g;
  let last = 0, m;
  const base = { font: FONT, size: o.size || BODY, color: o.color || '000000', bold: o.bold, italics: o.italics };
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ ...base, text: text.slice(last, m.index) }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new TextRun({ ...base, text: t.slice(2, -2), bold: true }));
    else if (t.startsWith('__')) out.push(new TextRun({ ...base, text: t.slice(2, -2), bold: true, color: RED }));
    else out.push(new TextRun({ ...base, text: t.slice(2, -2), italics: true }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ ...base, text: text.slice(last) }));
  return out;
}
const P = (text, o = {}) => new Paragraph({
  alignment: o.align || AlignmentType.JUSTIFIED,
  spacing: { before: o.before ?? 0, after: o.after ?? 110, line: o.line || 264 },
  keepNext: o.keepNext, indent: o.indent,
  children: runs(text, o),
});
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t })] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t })] });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: t })] });
const bullet = (text, o = {}) => new Paragraph({
  numbering: { reference: 'puces', level: 0 }, alignment: AlignmentType.JUSTIFIED,
  spacing: { after: o.after ?? 50, line: 259 }, children: runs(text, o),
});
// encadré (note méthodologique / alerte)
const callout = (text, o = {}) => new Paragraph({
  alignment: AlignmentType.JUSTIFIED,
  spacing: { before: 60, after: 140, line: 259 },
  shading: { type: ShadingType.CLEAR, fill: o.fill || BTT, color: 'auto' },
  border: { left: { style: BorderStyle.SINGLE, size: 24, color: o.bar || RED, space: 6 } },
  indent: { left: 120, right: 60 },
  children: runs(text, { size: 19 }),
});
const caption = (t) => new Paragraph({
  alignment: AlignmentType.CENTER, keepNext: t.startsWith('Tableau'), spacing: t.startsWith('Tableau') ? { before: 140, after: 60 } : { before: 40, after: 160 },
  children: [new TextRun({ text: t, font: FONT, size: 17, italics: true, color: BLUE })],
});
function figure(file, widthPx, cap) {
  const [w, h] = fs.readFileSync(path.join(__dirname, 'img', file + '.size'), 'utf8').split('x').map(Number);
  return [new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 60, after: 0 }, keepNext: true,
    children: [new ImageRun({ type: 'png', data: fs.readFileSync(path.join(__dirname, 'img', file + '.png')), transformation: { width: widthPx, height: Math.round(widthPx * h / w) } })],
  }), caption(cap)];
}

// ---------- tableaux ----------
const border = { style: BorderStyle.SINGLE, size: 4, color: 'A6B4CC' };
const borders = { top: border, bottom: border, left: border, right: border };
function cell(content, width, o = {}) {
  const paras = (Array.isArray(content) ? content : [content]).map(c => (c instanceof Paragraph) ? c : new Paragraph({
    alignment: o.align || (o.header ? AlignmentType.CENTER : AlignmentType.LEFT),
    spacing: { before: 0, after: 0, line: 240 },
    children: runs(String(c), { size: o.size || TB, color: o.color || (o.header ? 'FFFFFF' : '000000'), bold: o.bold || o.header }),
  }));
  return new TableCell({
    width: { size: width, type: WidthType.DXA }, borders, columnSpan: o.span,
    shading: o.fill ? { type: ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined,
    margins: { top: 45, bottom: 45, left: 80, right: 80 },
    verticalAlign: o.valign || VerticalAlign.CENTER,
    children: paras,
  });
}
// cols : largeurs ; header : libellés ; rows : tableaux de valeurs ou {cells:[...]} ; opts.align par colonne
function table(cols, header, rows, opts = {}) {
  const trs = [];
  if (header) trs.push(new TableRow({ tableHeader: true, cantSplit: true, children: header.map((h, i) => cell(h, cols[i], { header: true, fill: BLUE })) }));
  rows.forEach((r, ri) => {
    if (r.section) { trs.push(new TableRow({ cantSplit: true, children: [cell(r.section, W, { span: cols.length, fill: r.fill || BT, bold: true, color: r.color || BLUE })] })); return; }
    const fill = opts.zebra === false ? undefined : (ri % 2 ? BTT : undefined);
    trs.push(new TableRow({
      cantSplit: true,
      children: r.map((v, i) => {
        if (v && typeof v === 'object' && !(v instanceof Paragraph)) return cell(v.t, cols[i], { fill: v.fill || fill, color: v.color, bold: v.bold, align: v.align || (opts.align && opts.align[i]) });
        return cell(v, cols[i], { fill, align: opts.align && opts.align[i], bold: opts.boldCol === i, color: opts.boldCol === i ? BLUE : undefined });
      }),
    }));
  });
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: cols, layout: TableLayoutType.FIXED, rows: trs });
}
const after = (n = 120) => new Paragraph({ spacing: { before: 0, after: n, line: 120, lineRule: 'exact' }, run: { size: 4 }, children: [] });
const C = AlignmentType.CENTER, J = AlignmentType.JUSTIFIED;
const lvl = (l) => {
  if (l === 'Élevé' || l === 'Élevée') return { t: l, fill: RED, color: 'FFFFFF', bold: true, align: C };
  if (l === 'Moyen' || l === 'Moyenne') return { t: l, fill: RT, color: RED, bold: true, align: C };
  return { t: l, fill: BT, color: BLUE, bold: true, align: C };
};
const app = (l) => {
  if (l === 'Insuffisant') return { t: l, fill: RT, color: RED, bold: true, align: C };
  if (l === 'Point fort') return { t: l, fill: BT, color: BLUE, bold: true, align: C };
  return { t: l, color: BLUE, bold: true, align: C };
};

// ======================= CONTENU =======================
const body = [];
const add = (...x) => x.flat().forEach(e => body.push(e));

// ---------- Page de couverture ----------
add(
  new Paragraph({ spacing: { before: 600, after: 80 }, children: [new TextRun({ text: 'TRAVAIL ACADÉMIQUE – AUDIT DES SYSTÈMES D’INFORMATION', font: FONT, size: 20, bold: true, color: RED, characterSpacing: 20 })] }),
  new Paragraph({ spacing: { after: 360 }, border: { bottom: { style: BorderStyle.SINGLE, size: 24, color: BLUE, space: 4 } }, children: [] }),
  new Paragraph({ spacing: { after: 160 }, children: [new TextRun({ text: 'RAPPORT D’AUDIT DU SYSTÈME D’INFORMATION', font: FONT, size: 50, bold: true, color: BLUE })] }),
  new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: 'MBOKA Audit & Conseil SARL', font: FONT, size: 34, bold: true, color: '000000' })] }),
  new Paragraph({ spacing: { after: 360 }, children: [new TextRun({ text: 'Cabinet d’audit, d’expertise comptable et de conseil financier – Ngaliema, Kinshasa (RDC)', font: FONT, size: 22, color: GREY })] }),
  new Paragraph({ spacing: { after: 600 }, border: { left: { style: BorderStyle.SINGLE, size: 24, color: RED, space: 10 } }, indent: { left: 200 }, children: runs('Audit organisationnel, audit d’infrastructure, audit technique, constats, matrice des risques et plan d’amélioration sur six mois', { size: 24, color: BLUE, italics: true }) }),
);
const coverInfo = [
  ['Réalisé par', '[Nom et prénom de l’étudiant(e)]'],
  ['Sous la direction de', '[Nom de l’enseignant(e)]'],
  ['Établissement', '[Université / Institut – Faculté – Promotion]'],
  ['Année académique', '2026 – 2027'],
  ['Période d’audit (simulée)', 'du 2 au 27 novembre 2026'],
  ['Version du rapport', '1.0 – 17 décembre 2026'],
];
add(new Table({
  width: { size: 7000, type: WidthType.DXA }, columnWidths: [2600, 4400], layout: TableLayoutType.FIXED,
  rows: coverInfo.map(([a, b]) => new TableRow({ children: [
    new TableCell({ width: { size: 2600, type: WidthType.DXA }, borders: { top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'A6B4CC' } }, margins: { top: 70, bottom: 70, left: 0, right: 80 }, children: [new Paragraph({ children: [new TextRun({ text: a, font: FONT, size: 20, bold: true, color: BLUE })] })] }),
    new TableCell({ width: { size: 4400, type: WidthType.DXA }, borders: { top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'A6B4CC' } }, margins: { top: 70, bottom: 70, left: 80, right: 0 }, children: [new Paragraph({ children: [new TextRun({ text: b, font: FONT, size: 20 })] })] }),
  ] })),
}));
add(
  new Paragraph({ spacing: { before: 1500, after: 0 }, children: [] }),
  new Paragraph({
    alignment: J, spacing: { after: 0, line: 259 },
    shading: { type: ShadingType.CLEAR, fill: RT, color: 'auto' },
    border: { top: { style: BorderStyle.SINGLE, size: 6, color: RED, space: 4 }, left: { style: BorderStyle.SINGLE, size: 6, color: RED, space: 6 }, bottom: { style: BorderStyle.SINGLE, size: 6, color: RED, space: 4 }, right: { style: BorderStyle.SINGLE, size: 6, color: RED, space: 6 } },
    children: runs('**Avertissement.** L’entreprise, ses collaborateurs, ses clients et ses données sont entièrement fictifs. Les entretiens, observations et tests présentés sont des simulations réalisées dans un cadre pédagogique : ils ne constituent pas des preuves d’audit réelles. Aucun test d’intrusion ni scan de vulnérabilités n’a été effectué.', { size: 18 }),
  }),
  new Paragraph({ children: [new PageBreak()] }),
);

// ---------- Sommaire ----------
const toc = [
  [1, '1. Introduction générale', 'h_intro'],
  [1, '2. Présentation de l’entreprise', 'h_ent'],
  [1, '3. Le système d’information existant', 'h_si'],
  [2, '3.1 Infrastructure et applications', 'h_si1'],
  [2, '3.2 Gestion des données et organisation informatique', 'h_si2'],
  [2, '3.3 Cartographie du SI et flux d’information', 'h_si3'],
  [1, '4. Objectifs, périmètre et méthodologie de l’audit', 'h_meth'],
  [1, '5. Résultats de l’audit organisationnel', 'h_org'],
  [1, '6. Résultats de l’audit d’infrastructure', 'h_inf'],
  [1, '7. Résultats de l’audit technique', 'h_tech'],
  [1, '8. Synthèse des constats et matrice des risques', 'h_syn'],
  [2, '8.1 Fiches de constats', 'h_syn1'],
  [2, '8.2 Matrice des risques', 'h_syn2'],
  [1, '9. Recommandations', 'h_reco'],
  [1, '10. Plan d’action sur six mois', 'h_plan'],
  [1, '11. Conclusion générale', 'h_concl'],
  [1, 'Annexes et références méthodologiques', 'h_annex'],
];
add(new Paragraph({ spacing: { before: 0, after: 160 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: BLUE, space: 4 } }, children: [new TextRun({ text: 'SOMMAIRE', font: FONT, size: 28, bold: true, color: BLUE })] }));
toc.forEach(([l, t, k]) => add(new Paragraph({
  tabStops: [{ type: TabStopType.RIGHT, position: W, leader: 'dot' }],
  spacing: { before: l === 1 ? 70 : 0, after: 30 }, indent: { left: l === 1 ? 0 : 400 },
  children: [new TextRun({ text: t, font: FONT, size: l === 1 ? 20 : 19, bold: l === 1, color: l === 1 ? BLUE : '000000' }), new TextRun({ text: '\t' + (PAGES[t] || '..'), font: FONT, size: 20, bold: l === 1, color: l === 1 ? BLUE : '000000' })],
})));
if (false) add(P('**Liste Figure 1 – Organigramme ; Figure 2 – Cartographie du SI ; Figure 3 – Flux d’information ; Figure 4 – Carte des risques ; Tableau 8 – Tests simulés ; Tableau 9 – Synthèse des constats ; Tableau 11 – Matrice des risques ; Tableau 13 – Plan d’action.', { size: 18, before: 160, color: GREY }));

// ---------- 1. Introduction ----------
add(H1('1. Introduction générale'));
add(P('Un cabinet d’audit et d’expertise comptable vit de la confiance de ses clients. Il manipule chaque jour des balances, des relevés bancaires, des bulletins de paie ou des contrats qui ne lui appartiennent pas. Son système d’information (SI) – l’ensemble des personnes, matériels, logiciels, données et règles qui produisent et font circuler l’information – conditionne donc la confidentialité et la qualité de ses travaux.'));
add(P('Ce travail porte sur **MBOKA Audit & Conseil SARL**, une entreprise fictive créée il y a un an à Kinshasa. Son informatique s’est construite au fil des besoins, avec des choix souvent pertinents mais rarement documentés. L’objectif est double : reconstituer un SI réaliste pour une structure de quinze personnes, puis l’auditer selon une démarche en quatre étapes inspirée de l’article d’Eleven Labs consacré aux étapes de l’audit SI (audit organisationnel, audit d’infrastructure, audit technique, rapport et recommandations), complétée par les référentiels COBIT 2019, ISO/IEC 27001 et 27002 et ITIL 4.'));
add(P('Le rapport présente l’entreprise et son SI (sections 2 et 3), la démarche (section 4), les résultats des trois étapes d’analyse (sections 5 à 7), puis les constats, risques, recommandations et plan d’action (sections 8 à 10).'));
add(callout('**Lecture des sources.** Pour distinguer la nature des éléments, chaque information est repérée par un code : **[D]** déclaration d’un collaborateur lors d’un entretien ; **[O]** observation simulée de l’auditeur ; **[T]** résultat d’un test de contrôle simulé (voir Tableau 8). Une déclaration non corroborée a moins de force probante qu’une observation ou un test.'));

// ---------- 2. Entreprise ----------
add(H1('2. Présentation de l’entreprise'));
add(H3('Historique, vision et mission'));
add(P('MBOKA Audit & Conseil SARL a été créée en novembre 2025 par deux associés : le gérant, expert-comptable ayant exercé une douzaine d’années dans un cabinet de la Gombe, et un associé ancien auditeur de projets financés par des bailleurs. Installé sur un plateau de quatre bureaux dans un immeuble de la commune de Ngaliema, le cabinet a démarré avec six personnes et compte aujourd’hui quinze collaborateurs et 38 clients actifs.'));
add(P('**Vision :** devenir d’ici 2030 un cabinet de référence pour les PME et les organisations de Kinshasa, reconnu pour la fiabilité de ses travaux. **Mission :** aider les entreprises à produire une information financière fiable, à respecter leurs obligations comptables (SYSCOHADA révisé) et fiscales, et à prendre de meilleures décisions de gestion.'));
add(caption('Tableau 1 – Services du cabinet (source : entretien avec le gérant [D])'));
add(table([2300, 5538, 1800], ['Ligne de services', 'Contenu principal', 'Part estimée du CA'], [
  ['Expertise comptable et fiscalité', 'Tenue et révision des comptes, états financiers SYSCOHADA, déclarations fiscales et sociales', '45 %'],
  ['Audit', 'Audits contractuels, audits de projets financés par des bailleurs, revues limitées', '30 %'],
  ['Conseil financier', 'Diagnostics financiers, plans d’affaires, dossiers de financement bancaire', '15 %'],
  ['Accompagnement', 'Création d’entreprise, mise en place de procédures, formation de comptables clients', '10 %'],
], { boldCol: 0, align: [null, J, C] }));
add(after(80));
add(P('La **clientèle** se compose de PME commerciales et de services (environ 60 %, souvent en tenue comptable mensuelle), d’ONG et de projets financés par des bailleurs (25 %) et de jeunes entreprises ou entrepreneurs individuels (15 %).'));

add(H3('Organisation et répartition des effectifs'));
add(figure('organigramme', 640, 'Figure 1 – Organigramme de MBOKA Audit & Conseil SARL (novembre 2026)'));
add(caption('Tableau 2 – Répartition des 15 collaborateurs et responsabilités'));
add(table([2500, 700, 4238, 2200], ['Fonction', 'Eff.', 'Responsabilités principales', 'Rôle dans le SI'], [
  ['Gérant – Directeur général', '1', 'Stratégie, grands clients, signature des rapports d’expertise', 'Décide des achats ; administrateur Microsoft 365'],
  ['Associé – Directeur technique', '1', 'Qualité des missions d’audit et de conseil, signature des rapports d’audit', 'Utilisateur avancé'],
  ['Pôle Audit', '3', 'Exécution des missions, feuilles de travail, rapports', 'Travail fréquent chez les clients'],
  ['Pôle Expertise comptable', '4', 'Saisie, révision, états financiers, déclarations', 'Principaux utilisateurs du logiciel comptable'],
  ['Pôle Conseil financier', '2', 'Modèles financiers, plans d’affaires, dossiers bancaires', 'Utilisateurs intensifs d’Excel'],
  ['RAF', '1', 'Facturation, trésorerie, paie, achats, relations fournisseurs', 'Référent informatique informel (environ 10 % du temps)'],
  ['Assistantes (direction, administration)', '2', 'Accueil, courrier, registre des pièces, archives', 'Numérisation des pièces'],
  ['Coursier', '1', 'Dépôts administratifs, collecte de pièces chez les clients', 'Pas de poste informatique'],
], { boldCol: 0, align: [null, C, J, null] }));
add(after(80));
add(H3('Fonctionnement quotidien et objectifs'));
add(P('Les chefs de mission répartissent le travail lors d’une réunion le lundi. Les auditeurs passent une partie de la semaine chez les clients, avec leur portable et une connexion 4G. Les coupures du réseau électrique sont fréquentes ; le groupe électrogène de l’immeuble prend le relais après une à trois minutes. Pour 2027, la direction vise 55 clients, cinq recrutements et l’accès à davantage de missions financées par des bailleurs, qui demandent de plus en plus de garanties sur la confidentialité des données. C’est l’une des raisons de cet audit, avec un incident d’hameçonnage survenu en juin 2026.'));

// ---------- 3. SI existant ----------
add(H1('3. Le système d’information existant'));
add(H2('3.1 Infrastructure et applications'));
add(caption('Tableau 3 – Infrastructure informatique (inventaire reconstitué par l’auditeur)'));
add(table([2000, 4338, 3300], ['Composant', 'Description', 'Utilisation et limites'], [
  ['Ordinateurs', '11 portables du cabinet (7 achetés neufs sous Windows 11 Pro ; 4 reconditionnés, dont 3 restés sous Windows 10 Pro) ; 1 PC fixe d’accueil ; 1 PC fixe « serveur » ; 2 portables personnels', 'Un poste par collaborateur, sauf le coursier. Les 2 portables personnels (un consultant, un comptable) ne sont pas gérés par le cabinet [D]'],
  ['Internet', 'Fibre optique 50 Mbit/s (abonnement professionnel) ; clé 4G prépayée en secours', 'Bascule manuelle par le RAF ; débit 4G insuffisant pour la synchronisation de gros fichiers [D]'],
  ['Réseau local', 'Routeur du fournisseur d’accès (FAI), commutateur 8 ports, un point d’accès Wi-Fi', 'Un seul réseau Wi-Fi (WPA2) pour le personnel et les visiteurs [O]'],
  ['Impression', '1 multifonction laser en réseau ; 1 jet d’encre à l’accueil', 'Numérisation des pièces envoyée par e-mail'],
  ['Stockage', '1 disque dur externe USB de 2 To ; clés USB personnelles', 'Le disque sert à la sauvegarde de la base comptable'],
  ['Énergie', '3 onduleurs : poste serveur ; routeur, commutateur et Wi-Fi ; poste d’accueil', 'Autonomie d’environ 15 minutes ; multifonction non protégée [O]'],
], { boldCol: 0, align: [null, J, J] }));
add(after(80));
add(caption('Tableau 4 – Applications et logiciels utilisés'));
add(table([2300, 4038, 3300], ['Application', 'Usage', 'Limites relevées'], [
  ['Microsoft 365 (10 licences Business Standard, 7 Business Basic)', 'Messagerie au nom de domaine du cabinet, Word/Excel, OneDrive, SharePoint, Teams', 'SharePoint utilisé seulement depuis juin 2026 ; Teams peu adopté au profit de WhatsApp [D]'],
  ['Logiciel comptable (licence réseau 5 postes)', 'Tenue des comptes clients selon le SYSCOHADA révisé ; base installée sur le poste serveur', 'Accessible uniquement depuis le réseau du bureau ; pas d’accès en mission'],
  ['Excel (modèles internes)', 'Feuilles de travail d’audit, suivi des temps, facturation, paie, registre du courrier', 'Fichiers multiples, formules non protégées, versions difficiles à suivre'],
  ['WhatsApp', 'Groupes internes par pôle ; échanges rapides avec les clients', 'Outil non officiel mais central ; documents clients échangés hors du SI [D][O]'],
  ['Microsoft Defender Antivirus', 'Protection intégrée à Windows, active sur les postes du cabinet', 'État inconnu sur les 2 portables personnels'],
  ['Prise en main à distance (version gratuite)', 'Dépannage par le prestataire', 'Usage professionnel d’une version gratuite ; accès non tracé'],
], { boldCol: 0, align: [null, J, J] }));
add(after(80));

add(H2('3.2 Gestion des données et organisation informatique'));
add(bullet('**Constitution des dossiers :** code client (CLT-001 à CLT-038, depuis juin 2026), dossier permanent (statuts, contrats) et dossier annuel (pièces, feuilles de travail, rapports).'));
add(bullet('**Stockage :** la bibliothèque SharePoint « Dossiers clients » est le référentiel officiel depuis juin 2026, mais environ 40 % des dossiers antérieurs sont encore sur les postes ou les OneDrive individuels [D].'));
add(bullet('**Échanges :** pièces reçues sur papier, par e-mail, WhatsApp ou clé USB ; en interne, fichiers partagés par lien SharePoint, pièce jointe ou WhatsApp.'));
add(bullet('**Validation :** revue par le chef de mission (commentaires Word ou Excel) ; signature du rapport papier par l’associé, puis envoi en PDF par e-mail.'));
add(bullet('**Sauvegarde et accès :** OneDrive synchronise les documents ; la base comptable est copiée « chaque vendredi » par le RAF sur le disque externe, conservé dans son bureau [D]. Tous les collaborateurs ont accès à l’ensemble de la bibliothèque SharePoint.'));
add(bullet('**Archivage :** archives papier dans une pièce dédiée (4 armoires, dont une sans serrure fonctionnelle [O]) ; aucune règle de durée ni de classement pour l’archivage numérique.'));
add(P('**Organisation informatique.** Le cabinet n’a ni service informatique ni responsable de la sécurité. Le gérant décide des achats et détient le compte d’administration Microsoft 365. Le RAF, sans formation informatique, crée les comptes, gère les sauvegardes et appelle le prestataire. Ce dernier, technicien indépendant, est intervenu six fois en 2026, payé à l’intervention et sans contrat écrit ; il connaît le mot de passe administrateur [D]. Les collaborateurs installent eux-mêmes leurs logiciels, car ils sont administrateurs de leur poste [O].', { before: 60 }));

add(H2('3.3 Cartographie du SI et flux d’information'));
add(figure('cartographie', 640, 'Figure 2 – Cartographie simplifiée du système d’information'));
add(figure('flux', 640, 'Figure 3 – Flux d’information entre clients, collaborateurs, applications et espaces de stockage'));
add(P('Le SI est simple, appuyé sur Microsoft 365, avec un seul élément critique sur site : le poste qui héberge la base comptable. Le circuit prévu des documents coexiste avec des circuits informels (WhatsApp, clés USB, copies locales) qui échappent à tout contrôle.'));

// ---------- 4. Méthodologie ----------
add(H1('4. Objectifs, périmètre et méthodologie de l’audit'));
add(P('**Objectifs.** Apprécier si le SI répond aux besoins du cabinet, s’il protège correctement les données des clients et s’il permet de poursuivre l’activité après un incident ; identifier les risques principaux ; proposer des mesures proportionnées aux moyens d’une entreprise de quinze personnes.'));
add(P('**Périmètre.** Inclus : organisation et gouvernance du SI, parc informatique, réseau local, Microsoft 365, logiciel comptable, gestion documentaire, sauvegardes et continuité. Exclus : audit de code (le cabinet ne développe aucune application), test d’intrusion, analyse juridique détaillée, systèmes d’information des clients.'));
add(caption('Tableau 5 – Démarche d’audit en quatre étapes et travaux associés'));
add(table([1900, 3700, 4038], ['Étape', 'Questions principales', 'Travaux réalisés (simulés)'], [
  ['1. Audit organisationnel', 'Qui décide, qui fait quoi, quelles règles existent ?', '8 entretiens (gérant, associé, RAF, 2 chefs de mission, 2 collaborateurs, prestataire) ; revue des contrats de travail et du projet de charte'],
  ['2. Audit d’infrastructure', 'Le matériel et le réseau sont-ils adaptés, maintenus et protégés ?', 'Inventaire physique des 16 équipements principaux ; visite des locaux ; examen de la configuration du routeur et du Wi-Fi avec le RAF'],
  ['3. Audit technique', 'Les accès, les sauvegardes et les données sont-ils maîtrisés ?', '8 tests de contrôle simulés (Tableau 8) sur les comptes, l’authentification, les mises à jour, la sauvegarde et les dossiers clients'],
  ['4. Rapport et recommandations', 'Quels risques prioritaires, quelles actions ?', 'Fiches de constats, matrice des risques, plan d’action sur six mois, restitution au gérant'],
], { boldCol: 0, align: [null, J, J] }));
add(after(80));
add(P('Les référentiels servent de **grille de lecture**, non de cadre de certification : COBIT 2019 (gouvernance), ISO/IEC 27001 et 27002 (mesures de sécurité), ITIL 4 (incidents) et guides de l’ANSSI (hygiène informatique). **Limites :** éléments probants simulés, aucun outil de scan, tests sur échantillons et non sur des populations complètes.'));

// ---------- 5. Audit organisationnel ----------
add(H1('5. Résultats de l’audit organisationnel'));
add(caption('Tableau 6 – Synthèse de l’audit organisationnel'));
add(table([2000, 5838, 1800], ['Domaine examiné', 'Situation observée et source', 'Appréciation'], [
  ['Organisation du SI', 'Pas de fonction informatique ; le RAF joue le rôle de référent informel, le gérant décide [D]. C’est cohérent avec la taille du cabinet, mais rien n’est écrit.', app('À améliorer')],
  ['Répartition des responsabilités', 'Aucune fiche de rôle ; pas de suppléant du RAF : pendant ses congés d’août 2026, aucune sauvegarde n’a été faite pendant trois semaines [D]. Prestataire sans contrat ni engagement de confidentialité.', app('Insuffisant')],
  ['Gouvernance et pilotage', 'Pas de budget informatique ; achats au cas par cas. Point positif : depuis octobre 2026, un point « informatique » figure à l’ordre du jour de la réunion mensuelle de direction [D].', app('À améliorer')],
  ['Politiques et procédures', 'Pas de politique de sécurité écrite ; projet de charte informatique (3 pages) rédigé par le RAF, non validé. Clause de confidentialité présente dans les 15 contrats de travail [O].', app('Insuffisant')],
  ['Gestion des utilisateurs', 'Création des comptes par le RAF sur demande écrite du gérant (bonne pratique spontanée) ; aucune procédure de départ [D][T1].', app('À améliorer')],
  ['Gestion des habilitations', 'Tous les membres accèdent à toute la bibliothèque SharePoint ; tous les utilisateurs sont administrateurs de leur poste ; aucune revue périodique [T1].', app('Insuffisant')],
  ['Sensibilisation', 'Aucune formation. Après l’incident de juin, le gérant a envoyé un message d’alerte sur WhatsApp. L’équipe audit verrouille spontanément ses sessions [O]. Quiz simulé : 7 participants sur 12 repèrent les e-mails frauduleux [T7].', app('À améliorer')],
  ['Gestion des incidents', 'Signalement oral ou par WhatsApp au RAF, qui appelle le prestataire ; aucun registre. L’incident de juin a été résolu en une journée, sans analyse des données consultées [D].', app('Insuffisant')],
  ['Alignement sur les besoins', 'Microsoft 365 et le logiciel comptable couvrent l’essentiel des besoins [D]. Manques : accès au logiciel comptable en mission ; suivi des temps sur Excel qui retarde la facturation.', app('Point fort')],
], { boldCol: 0, align: [null, J, null] }));
add(after(80));
add(P('**Forces :** direction impliquée depuis l’incident de juin, outils adaptés aux métiers, réflexes sains (demande écrite de création de compte, clause de confidentialité, verrouillage des sessions). **Faiblesses :** dépendance à une seule personne, absence de règles écrites, droits trop larges, incidents sans trace. Fréquentes dans une structure d’un an, ces faiblesses deviennent plus risquées à mesure que l’effectif et la clientèle augmentent.'));

// ---------- 6. Audit d'infrastructure ----------
add(H1('6. Résultats de l’audit d’infrastructure'));
add(caption('Tableau 7 – Principaux constats de l’audit d’infrastructure'));
add(table([2000, 5038, 2600], ['Élément examiné', 'Constat', 'Conséquence potentielle'], [
  ['Inventaire et état du parc', 'Le fichier d’inventaire Excel du RAF recense 10 équipements sur 16 ; il n’a pas été mis à jour depuis mars 2026 et ne mentionne ni numéros de série ni dates d’achat pour 4 portables [O]. Les postes neufs sont en bon état ; 2 portables reconditionnés ont une batterie usée.', 'Perte ou vol non détecté ; budget de renouvellement impossible à prévoir'],
  ['Systèmes d’exploitation et mises à jour', '8 portables sous Windows 11 se mettent à jour automatiquement [T5]. 3 portables sous Windows 10, dont le support a pris fin le 14 octobre 2025, ne reçoivent plus de correctifs de sécurité ; leur matériel ne permet pas la migration vers Windows 11.', 'Exposition à des failles connues et non corrigées'],
  ['Logiciels installés', 'Logiciels gratuits installés librement (convertisseurs PDF, lecteurs vidéo) sur au moins 5 postes [O].', 'Introduction de logiciels malveillants'],
  ['Réseau et Wi-Fi', 'Configuration du routeur inchangée depuis l’installation en décembre 2025. Un seul réseau Wi-Fi, en WPA2, dont le mot de passe, jamais modifié, est donné aux clients en réunion [D][O]. Le mot de passe d’administration du routeur n’a pas pu être confirmé comme personnalisé.', 'Un visiteur accède au même réseau que le poste serveur'],
  ['Connexion Internet', 'Fibre stable ; 4 coupures de plus de 2 heures en 2026, compensées par la 4G [D]. Débit de secours limité.', 'Retards de synchronisation et d’envoi'],
  ['Stockage et sauvegarde', 'Un seul disque externe, rangé dans le même bureau que le poste serveur ; aucune copie hors site pour la base comptable. Les fichiers bureautiques sont dans le cloud (OneDrive/SharePoint).', 'Incendie, vol ou rançongiciel : perte simultanée de l’original et de la copie'],
  ['Sécurité physique', 'Bureau du RAF (poste serveur) non fermé à clé en journée ; accueil contrôlé par l’assistante ; armoire d’archives sans serrure [O]. Onduleurs fonctionnels lors de la visite.', 'Accès non autorisé ; vol de matériel'],
  ['Maintenance', 'Uniquement curative, sur appel ; aucune fiche d’intervention [D].', 'Délais de remise en service incertains'],
], { boldCol: 0, align: [null, J, J] }));
add(after(80));
add(P('L’infrastructure est **modeste mais globalement adaptée** : le cloud limite le matériel sur site et les onduleurs protègent les équipements critiques. Les insuffisances portent sur trois postes obsolètes, le Wi-Fi et l’emplacement de la sauvegarde.'));

// ---------- 7. Audit technique ----------
add(H1('7. Résultats de l’audit technique'));
add(P('Les tests ci-dessous sont des **scénarios simulés** construits pour ce cas fictif. Ils décrivent ce qu’un auditeur pourrait réaliser avec les droits de consultation accordés par le gérant, sans outil intrusif.'));
add(caption('Tableau 8 – Synthèse des tests de contrôle simulés'));
add(table([500, 2400, 3538, 3200], ['Réf.', 'Test de contrôle', 'Résultat simulé', 'Conclusion'], [
  ['T1', 'Rapprochement des comptes Microsoft 365 avec la liste du personnel', '17 comptes actifs pour 15 salariés : 1 compte d’un auditeur parti en août 2026 (encore actif, licence payée) ; 1 compte générique « compta@ » utilisé par 3 comptables', 'Gestion des départs défaillante ; responsabilité individuelle impossible'],
  ['T2', 'Vérification de l’authentification multifacteur (MFA)', 'MFA activée pour 4 comptes sur 17 (gérant, associé, RAF, assistante de direction)', 'Protection insuffisante contre le vol de mot de passe'],
  ['T3', 'Observation des règles de mot de passe (postes et M365)', 'Aucune règle de longueur ; 5 collaborateurs sur 12 déclarent n’avoir jamais changé leur mot de passe ; 2 mots de passe notés sur papier près de l’écran', 'Mots de passe faibles probables'],
  ['T4', 'Test de restauration de la base comptable sur un poste de test', 'Dernière sauvegarde datée de 12 jours (et non 7) ; restauration réussie en 2 h 30, avec l’aide du prestataire', 'La sauvegarde fonctionne mais n’est ni régulière ni maîtrisée en interne'],
  ['T5', 'Contrôle de l’état des mises à jour sur 12 postes', '9 postes à jour (moins de 30 jours) ; 3 postes Windows 10 sans correctif de sécurité', 'Risque concentré sur 3 postes'],
  ['T6', 'Revue de 10 dossiers clients tirés au hasard', '6 dossiers complets dans SharePoint ; 4 dossiers partiellement stockés sur un poste ou un OneDrive individuel, dont 2 avec des pièces reçues uniquement par WhatsApp', 'Dossiers dispersés ; traçabilité incomplète'],
  ['T7', 'Quiz de sensibilisation (5 e-mails fictifs à classer)', '12 participants : 7 identifient correctement les messages frauduleux ; 3 cliqueraient sur un faux lien « Microsoft »', 'Vigilance inégale face à l’hameçonnage'],
  ['T8', 'Vérification de la licence des logiciels sur 6 postes', '1 suite bureautique ancienne sans justificatif de licence ; outil de prise en main à distance en version gratuite', 'Risque de non-conformité limité'],
], { align: [C, null, J, J] }));
add(after(80));

add(H3('A. Sécurité des accès'));
add(P('Les comptes sont créés proprement, mais leur cycle de vie n’est pas suivi : un ancien collaborateur pourrait encore, trois mois après son départ, consulter la messagerie et SharePoint [T1]. Le compte partagé « compta@ » empêche de savoir qui a fait quoi, alors que le dossier de travail doit justifier les diligences. L’authentification multifacteur (MFA : un second facteur, par exemple un code sur téléphone, en plus du mot de passe) n’est active que pour 4 comptes [T2], alors que Microsoft 365 permet de l’imposer sans coût supplémentaire. Enfin, l’accès de tous à tous les dossiers clients contredit le principe du « besoin d’en connaître » (ISO/IEC 27002, mesure 5.15 sur le contrôle d’accès).'));
add(H3('B. Cybersécurité'));
add(P('Microsoft Defender, actif sur les postes du cabinet, constitue une base correcte. Les faiblesses sont ailleurs : trois postes sans correctifs [T5], deux ordinateurs personnels dont l’état est inconnu, des clés USB utilisées pour récupérer des pièces chez les clients, un Wi-Fi partagé avec les visiteurs et une sensibilité inégale à l’hameçonnage (pratique frauduleuse consistant à imiter un expéditeur de confiance pour obtenir des identifiants) [T7]. L’incident de juin 2026 montre que ce dernier risque n’est pas théorique.'));
add(H3('C. Sauvegarde et continuité'));
add(P('La synchronisation OneDrive n’est pas une vraie sauvegarde : un fichier supprimé ou chiffré par un rançongiciel l’est aussi dans le cloud, même si la corbeille et l’historique des versions limitent temporairement les dégâts. La base comptable, actif le plus critique, ne dispose que d’une copie hebdomadaire, irrégulière [T4], sur un support unique conservé sur place. Le test simulé est néanmoins **encourageant** : la restauration fonctionne. Le cabinet n’a pas de plan de reprise, même simple : en cas de panne du poste serveur, personne ne sait combien de temps la tenue comptable serait arrêtée.'));
add(H3('D. Sécurité applicative et gestion documentaire'));
add(P('Les licences Microsoft 365 sont à jour, mais 2 licences sont mal attribuées (compte d’un ancien collaborateur, compte générique) et une suite bureautique ancienne n’a pas de justificatif [T8]. Le classement progresse (codes clients, bibliothèque SharePoint), mais la dispersion de 4 dossiers sur 10 [T6] et l’absence de convention de nommage (par exemple « Rapport_final_v3_DEF2.docx ») exposent au risque d’envoyer au client une version non validée.'));
add(H3('E. Performance et disponibilité'));
add(P('Les performances sont jugées satisfaisantes au bureau [D]. Les difficultés viennent de la dépendance à Internet (le logiciel comptable reste disponible sur le réseau local, mais la messagerie et SharePoint ne le sont plus en cas de coupure) et de l’impossibilité d’accéder au logiciel comptable en mission. Ces limites ralentissent les missions plus qu’elles ne les bloquent.'));

// ---------- 8. Synthèse ----------
add(H1('8. Synthèse des constats et matrice des risques'));
add(P('Onze constats ont été retenus. Le niveau de priorité combine la gravité du risque, sa probabilité et la facilité de correction : quatre constats sont jugés **élevés**, six **moyens** et un **faible**.'));
add(caption('Tableau 9 – Tableau de synthèse des constats'));
add(table([800, 1900, 5338, 1600], ['Réf.', 'Domaine', 'Intitulé du constat', 'Priorité'], [
  ['C01', 'Gouvernance', 'Absence de politique de sécurité et de procédures écrites', lvl('Moyen')],
  ['C02', 'Organisation', 'Responsabilités informatiques informelles, prestataire sans contrat', lvl('Moyen')],
  ['C03', 'Accès', 'Comptes non désactivés, compte partagé et droits d’accès trop larges', lvl('Élevé')],
  ['C04', 'Accès', 'Authentification faible : MFA partielle, mots de passe non encadrés', lvl('Élevé')],
  ['C05', 'Sauvegarde', 'Sauvegarde irrégulière de la base comptable, copie unique sur site', lvl('Élevé')],
  ['C06', 'Données', 'Dossiers clients dispersés et échangés par des canaux non maîtrisés', lvl('Élevé')],
  ['C07', 'Infrastructure', 'Postes Windows 10 non maintenus et ordinateurs personnels non encadrés', lvl('Moyen')],
  ['C08', 'Réseau', 'Wi-Fi unique partagé avec les visiteurs, configuration non revue', lvl('Moyen')],
  ['C09', 'Incidents', 'Gestion informelle des incidents et sensibilisation insuffisante', lvl('Moyen')],
  ['C10', 'Continuité', 'Dépendance à un poste serveur non protégé physiquement', lvl('Moyen')],
  ['C11', 'Inventaire', 'Inventaire du matériel et des licences incomplet', lvl('Faible')],
], { align: [C, null, null, null], boldCol: 0 }));
add(after(80));

add(H2('8.1 Fiches de constats'));
const fiches = [
  ['C03', 'Accès', 'Comptes non désactivés, compte partagé et droits d’accès trop larges', 'Élevée',
    '17 comptes actifs pour 15 salariés, dont celui d’un auditeur parti en août 2026 et un compte générique utilisé par 3 comptables [T1]. Tous les utilisateurs accèdent à tous les dossiers clients et sont administrateurs de leur poste.',
    'Gestion des droits d’accès et revue périodique (ISO/IEC 27002, mesures 5.15 à 5.18) ; un compte nominatif par personne.',
    'Absence de procédure d’arrivée et de départ ; facilité de gestion privilégiée au démarrage.',
    'Accès non autorisé à des données clients confidentielles.',
    'Fuite d’informations, atteinte au secret professionnel, perte de confiance d’un client ou d’un bailleur.',
    'Désactiver immédiatement le compte de l’ancien collaborateur ; remplacer « compta@ » par des comptes nominatifs (en gardant une boîte partagée si besoin) ; créer des groupes SharePoint par pôle ; retirer les droits d’administrateur local ; revoir les accès chaque trimestre.',
    'RAF (exécution), gérant (validation)'],
  ['C04', 'Accès', 'Authentification faible : MFA partielle, mots de passe non encadrés', 'Élevée',
    'MFA activée pour 4 comptes sur 17 [T2] ; aucune règle de mot de passe ; mots de passe notés sur papier [T3]. Un compte a déjà été compromis par hameçonnage en juin 2026 [D].',
    'Authentification sécurisée (ISO/IEC 27002, mesure 8.5) ; recommandations de l’ANSSI sur l’authentification multifacteur.',
    'Méconnaissance de la fonction MFA, crainte de compliquer le travail des collaborateurs.',
    'Prise de contrôle d’une messagerie après vol d’identifiants.',
    'Envoi de faux e-mails aux clients (fraude au virement), lecture de dossiers confidentiels.',
    'Imposer la MFA à tous les comptes (paramètres de sécurité par défaut de Microsoft 365, sans coût) ; adopter une règle simple : phrase de passe d’au moins 12 caractères, changement en cas de doute plutôt qu’à date fixe ; présenter la mesure en réunion.',
    'RAF avec le prestataire'],
  ['C05', 'Sauvegarde', 'Sauvegarde irrégulière de la base comptable, copie unique sur site', 'Élevée',
    'Sauvegarde hebdomadaire annoncée, mais dernière copie datée de 12 jours [T4] et aucune copie pendant 3 semaines en août [D] ; un seul disque, rangé près du poste serveur ; restauration réussie mais dépendante du prestataire.',
    'Règle « 3-2-1 » (3 copies, 2 supports, 1 hors site) ; sauvegarde et tests de restauration (ISO/IEC 27002, mesure 8.13).',
    'Tâche manuelle confiée à une seule personne, sans suppléant ni contrôle.',
    'Perte de la base comptable (panne, vol, rançongiciel, incendie).',
    'Ressaisie de plusieurs jours de travail, retard des déclarations fiscales des clients, pénalités et litiges.',
    'Programmer une sauvegarde automatique quotidienne ; acheter un second disque et en conserver un hors du bureau (rotation hebdomadaire) ou ajouter une copie chiffrée dans le cloud ; désigner un suppléant ; tester une restauration chaque trimestre et la consigner.',
    'RAF (suppléant : chef de mission expertise)'],
  ['C06', 'Données', 'Dossiers clients dispersés et échangés par des canaux non maîtrisés', 'Élevée',
    '4 dossiers sur 10 partiellement hors SharePoint, dont 2 avec des pièces reçues uniquement par WhatsApp [T6] ; clés USB personnelles ; messagerie personnelle utilisée ponctuellement [D].',
    'Classification et transfert de l’information (ISO/IEC 27002, mesures 5.12 et 5.14) ; documentation d’audit complète et conservée (norme ISA 230).',
    'Habitudes antérieures, rapidité de WhatsApp, migration SharePoint inachevée.',
    'Perte ou fuite de documents clients ; dossier de travail incomplet.',
    'Impossibilité de justifier une opinion d’audit, atteinte à la confidentialité, dépendance au téléphone d’un collaborateur.',
    'Achever la migration vers SharePoint d’ici trois mois ; interdire le stockage durable de pièces sur WhatsApp ou clé USB ; utiliser les liens de partage SharePoint avec les clients ; adopter une convention de nommage des versions.',
    'Chefs de mission (pilotage), tous les collaborateurs'],
];
fiches.forEach(f => {
  const [ref, dom, titre, prio, sit, crit, cause, risque, csq, reco, resp] = f;
  const lab = (t) => cell(t, 1900, { bold: true, color: BLUE, fill: BTT, valign: VerticalAlign.TOP });
  const txt = (t) => cell(t, 7738, { span: 2, align: J, valign: VerticalAlign.TOP });
  add(new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: [1900, 5938, 1800], layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({ cantSplit: true, children: [cell(`${ref} – ${dom}`, 1900, { fill: BLUE, color: 'FFFFFF', bold: true }), cell(titre, 5938, { fill: BT, color: BLUE, bold: true }), cell(`Priorité : ${prio}`, 1800, { ...lvl(prio), fill: lvl(prio).fill, color: lvl(prio).color, bold: true, align: C })] }),
      ...[['Situation constatée', sit], ['Critère de référence', crit], ['Cause probable', cause], ['Risque associé', risque], ['Conséquence potentielle', csq], ['Recommandation', reco], ['Responsable', resp]]
        .map(([a, b]) => new TableRow({ cantSplit: true, children: [lab(a), txt(b)] })),
    ],
  }));
  add(after(140));
});
add(P('Les constats de priorité moyenne et faible sont résumés ci-dessous selon la même logique (situation, critère, cause, risque et conséquence, recommandation, responsable).', { keepNext: true }));
add(caption('Tableau 10 – Fiches résumées des constats de priorité moyenne et faible'));
add(table([700, 3000, 1700, 2738, 1500], ['Réf.', 'Situation et cause probable', 'Critère', 'Risque, conséquence et recommandation', 'Responsable'], [
  ['C01', 'Aucune politique ni charte validée ; projet du RAF en attente. Cause : priorité donnée à la production.', 'ISO/IEC 27002, 5.1 ; COBIT APO01', 'Règles comprises différemment par chacun. Valider une charte de 3 à 4 pages signée par tous.', 'Gérant'],
  ['C02', 'Rôles non écrits, pas de suppléant, prestataire sans contrat. Cause : croissance rapide.', 'COBIT APO07 et APO10', 'Rupture en cas d’absence ; accès du prestataire non encadré. Fiche de rôle du référent ; contrat simple avec clause de confidentialité.', 'Gérant, RAF'],
  ['C07', '3 postes Windows 10 hors support ; 2 PC personnels non gérés [T5]. Cause : achat de matériel reconditionné.', 'ISO/IEC 27002, 8.8 et 8.1', 'Infection d’un poste puis propagation. Remplacer les 3 postes ; fournir un portable aux 2 utilisateurs ou fixer des conditions minimales.', 'Gérant, RAF'],
  ['C08', 'Wi-Fi unique WPA2, mot de passe donné aux visiteurs, configuration jamais revue. Cause : installation par le FAI non reprise.', 'ISO/IEC 27002, 8.20 à 8.22', 'Accès d’un tiers au réseau interne. Créer un réseau invité séparé, changer les mots de passe Wi-Fi et routeur, revue semestrielle.', 'RAF, prestataire'],
  ['C09', 'Pas de registre d’incidents ; incident de juin non analysé ; aucune formation [T7]. Cause : absence de procédure.', 'ITIL 4 (gestion des incidents) ; ISO/IEC 27002, 6.3 et 5.24 à 5.27', 'Incidents répétés, faute d’apprentissage. Registre simple, consigne « qui appeler », 2 sessions de sensibilisation par an.', 'RAF, gérant'],
  ['C10', 'Base comptable sur un seul PC, bureau ouvert en journée. Cause : solution la moins coûteuse au démarrage.', 'ISO/IEC 27002, 7.2 et 7.8', 'Arrêt de la tenue comptable en cas de panne ou de vol. Fermer le bureau, documenter la réinstallation, étudier une solution hébergée.', 'RAF'],
  ['C11', 'Inventaire limité à 10 équipements sur 16 ; licences non suivies [T8]. Cause : aucun responsable désigné.', 'ISO/IEC 27002, 5.9 ; ITIL 4 (gestion des actifs)', 'Coûts mal maîtrisés, licences non justifiées. Tenir un inventaire unique matériel et licences, revu deux fois par an.', 'RAF'],
], { align: [C, J, null, J, null], boldCol: 0 }));
add(after(80));

add(H2('8.2 Matrice des risques'));
add(P('**Critères de cotation.** Probabilité sur douze mois : 1 = faible (peu probable), 2 = moyenne (possible, déjà observé dans des structures comparables), 3 = forte (déjà survenu au cabinet ou très probable). Impact : 1 = limité (gêne de moins d’une journée), 2 = significatif (retard de mission, coût modéré), 3 = grave (atteinte aux données des clients, perte durable, conséquences juridiques ou d’image). Criticité = probabilité × impact : 1–2 faible, 3–4 moyen, 6–9 élevé.'));
add(caption('Tableau 11 – Matrice synthétique des risques informatiques'));
add(table([500, 2350, 1400, 500, 500, 900, 1688, 1800], ['N°', 'Risque identifié', 'Origine', 'P', 'I', 'Criticité', 'Contrôles existants', 'Mesures proposées'], [
  ['R1', 'Accès non autorisé aux données clients', 'C03', '2', '3', lvl('6 – Élevé'), 'Création de compte sur demande écrite', 'Revue des accès, groupes par pôle'],
  ['R2', 'Compromission d’une messagerie par hameçonnage', 'C04, C09', '3', '3', lvl('9 – Élevé'), 'Defender, filtrage Microsoft 365, MFA pour 4 comptes', 'MFA généralisée, sensibilisation'],
  ['R3', 'Perte de la base comptable sans sauvegarde exploitable', 'C05, C10', '2', '3', lvl('6 – Élevé'), 'Copie hebdomadaire manuelle, onduleur', 'Sauvegarde automatique, copie hors site, tests'],
  ['R4', 'Fuite de documents par WhatsApp, clé USB ou messagerie personnelle', 'C06', '2', '3', lvl('6 – Élevé'), 'Clause de confidentialité', 'Règles d’échange, SharePoint'],
  ['R5', 'Infection par logiciel malveillant', 'C07', '2', '2', lvl('4 – Moyen'), 'Defender, mises à jour automatiques (Windows 11)', 'Remplacement des postes, retrait des droits admin'],
  ['R6', 'Intrusion sur le réseau local via le Wi-Fi', 'C08', '2', '2', lvl('4 – Moyen'), 'Chiffrement WPA2', 'Réseau invité, nouveaux mots de passe'],
  ['R7', 'Indisponibilité d’Internet ou de l’électricité', 'Contexte local', '3', '1', lvl('3 – Moyen'), 'Clé 4G, groupe électrogène, onduleurs', 'Procédure de bascule, 2e clé 4G'],
  ['R8', 'Perte ou vol d’un portable en mission', 'C07, C11', '2', '2', lvl('4 – Moyen'), 'Données en partie dans le cloud', 'Chiffrement BitLocker, inventaire'],
  ['R9', 'Non-conformité des licences', 'C11', '1', '2', lvl('2 – Faible'), 'Licences Microsoft 365 souscrites', 'Inventaire des licences'],
  ['R10', 'Indisponibilité du prestataire informatique', 'C02', '2', '1', lvl('2 – Faible'), 'Contact connu du RAF', 'Contrat simple, second contact'],
].map(r => { const c = r[5].t.split(' – ')[1]; r[5] = { ...lvl(c), t: r[5].t }; return r; }), { align: [C, null, null, C, C, null, null, null], boldCol: 0 }));
add(after(80));
add(figure('heatmap', 390, 'Figure 4 – Carte de chaleur des risques (probabilité × impact)'));
add(P('Quatre risques sont prioritaires. **R2**, seul coté 9, s’est déjà produit et touche les clients, mais se traite à coût presque nul. R5 à R8 restent maîtrisables grâce aux protections existantes ; R9 et R10 ne justifient pas d’action urgente.'));

// ---------- 9. Recommandations ----------
add(H1('9. Recommandations'));
add(P('Trois principes guident les recommandations : **traiter d’abord les risques élevés**, **exploiter les outils déjà payés** (Microsoft 365 offre des fonctions de sécurité inutilisées) et **écrire des règles courtes** que chacun lira. Ce sont des bonnes pratiques, non des obligations légales, sauf mention contraire.'));
add(caption('Tableau 12 – Axes de recommandations (montants indicatifs, à confirmer par devis)'));
add(table([2400, 4838, 2400], ['Axe', 'Recommandations et justification', 'Constats traités / coût'], [
  ['1. Sécuriser les accès', 'MFA pour tous, comptes nominatifs, droits par pôle : la mesure la plus efficace contre R2, déjà survenu.', 'C03, C04 – coût nul (inclus dans Microsoft 365)'],
  ['2. Fiabiliser la sauvegarde', 'Copie automatique, règle 3-2-1, tests de restauration : une sauvegarde non testée n’offre qu’une sécurité supposée.', 'C05, C10 – environ 100 à 150 USD (2e disque)'],
  ['3. Centraliser les dossiers', 'SharePoint comme lieu unique des dossiers ; règles d’échange ; nommage des versions.', 'C06, C11 – temps interne'],
  ['4. Formaliser la gouvernance', 'Charte signée, rôle du référent et de son suppléant, contrat du prestataire, registre des incidents.', 'C01, C02, C09 – temps interne, contrat sur devis'],
  ['5. Mettre à niveau le parc et le réseau', 'Wi-Fi invité, remplacement des 3 postes Windows 10, chiffrement, inventaire.', 'C07, C08, C11 – environ 2 600 à 3 700 USD'],
], { boldCol: 0, align: [null, J, null] }));
add(after(80));
add(P('**Obligations et bonnes pratiques.** La conservation pendant dix ans des pièces justificatives comptables (Acte uniforme OHADA relatif au droit comptable, AUDCIF) et le secret professionnel propre à la profession comptable sont des obligations ; elles justifient l’importance donnée à la sauvegarde et à la confidentialité. Le Code du numérique de la RDC (ordonnance-loi n° 23/010 du 13 mars 2023) traite notamment de la protection des données personnelles ; sa portée pour le cabinet n’a pas été analysée ici et devrait être vérifiée avec un juriste. ISO/IEC 27001, COBIT et ITIL ne sont pas obligatoires : le cabinet n’est pas certifié et cet audit ne vaut pas attestation de conformité.'));

// ---------- 10. Plan d'action ----------
add(H1('10. Plan d’action sur six mois'));
add(caption('Tableau 13 – Plan d’action sur six mois (montants indicatifs en dollars américains, à confirmer par devis)'));
add(table([850, 3450, 1250, 950, 1450, 1688], ['N° / Réf.', 'Action', 'Responsable', 'Délai', 'Ressources', 'Indicateur de suivi'], [
  { section: 'COURT TERME (mois 1) – actions urgentes et peu coûteuses', fill: RED, color: 'FFFFFF' },
  ['1 (C03)', 'Désactiver le compte de l’ancien collaborateur ; créer 3 comptes nominatifs pour remplacer « compta@ »', 'RAF', 'Semaine 1', 'Temps interne', 'Comptes actifs = effectif'],
  ['2 (C04)', 'Activer la MFA pour tous les comptes ; expliquer la démarche en réunion', 'RAF, prestataire', 'Semaine 2', 'Inclus M365', '100 % des comptes avec MFA'],
  ['3 (C08)', 'Changer les mots de passe Wi-Fi et routeur ; créer un réseau invité', 'Prestataire', 'Semaine 2', 'Point d’accès : 80–150 USD', 'Réseau invité actif'],
  ['4 (C05)', 'Acheter un 2e disque ; sauvegarde automatique quotidienne ; rotation hors site', 'RAF', 'Semaine 4', '100–150 USD', 'Âge de la dernière sauvegarde < 2 jours'],
  ['5 (C10)', 'Fermer à clé le bureau du poste serveur et l’armoire d’archives', 'RAF', 'Semaine 1', '≈ 30 USD (serrure)', 'Contrôle visuel mensuel'],
  { section: 'MOYEN TERME (mois 2 à 4) – formalisation et amélioration des processus' },
  ['6 (C01)', 'Finaliser, valider et faire signer la charte informatique', 'Gérant, RAF', 'Mois 2', 'Temps interne', '15 chartes signées sur 15'],
  ['7 (C02)', 'Rédiger la fiche de rôle du référent et désigner un suppléant ; contrat avec le prestataire', 'Gérant', 'Mois 2', 'Selon devis', 'Contrat signé'],
  ['8 (C03)', 'Groupes SharePoint par pôle ; retrait des droits d’administrateur local ; procédure de départ', 'RAF, prestataire', 'Mois 3', 'Temps interne', 'Revue trimestrielle documentée'],
  ['9 (C06)', 'Terminer la migration vers SharePoint ; règles d’échange ; convention de nommage', 'Chefs de mission', 'Mois 3', 'Temps interne', '% de dossiers complets dans SharePoint (cible 100 %)'],
  ['10 (C09)', 'Registre des incidents ; 2 sessions de sensibilisation (supports gratuits de l’ANSSI)', 'RAF, gérant', 'Mois 2 et 4', 'Temps interne', '≥ 10 participants sur 12 au quiz'],
  ['11 (C05)', 'Premier test de restauration documenté, réalisé par le RAF et son suppléant', 'RAF', 'Mois 3', 'Temps interne', 'Fiche de test signée'],
  ['12 (C11)', 'Inventaire unique du matériel et des licences', 'RAF', 'Mois 3', 'Excel', 'Écart inventaire / constat physique = 0'],
  { section: 'LONG TERME (mois 4 à 6) – investissements et évolutions' },
  ['13 (C07)', 'Remplacer les 3 portables Windows 10 ; fournir un portable aux 2 utilisateurs de PC personnels', 'Gérant', 'Mois 5–6', '≈ 2 500 à 3 500 USD', 'Postes hors support = 0'],
  ['14 (C07)', 'Activer le chiffrement BitLocker sur tous les portables', 'Prestataire', 'Mois 5', 'Inclus Windows Pro', '% de portables chiffrés'],
  ['15 (C10)', 'Étudier une version hébergée du logiciel comptable (accès en mission, sauvegarde par l’éditeur)', 'Gérant, RAF', 'Mois 6', 'Étude interne', 'Note de décision'],
  ['16 (Tous)', 'Bilan du plan d’action en réunion de direction ; mise à jour de la matrice des risques', 'Gérant', 'Mois 6', 'Temps interne', 'Actions réalisées / prévues'],
], { align: [C, J, null, null, null, null], boldCol: 0 }));
add(after(80));
add(P('Le coût total est estimé entre **3 000 et 4 000 USD** hors contrat de maintenance, dont l’essentiel correspond au remplacement des postes, qui peut être étalé. Les actions de court terme, qui réduisent les risques les plus critiques, coûtent moins de 400 USD et demandent surtout du temps et de la discipline.'));

// ---------- 11. Conclusion ----------
add(H1('11. Conclusion générale'));
add(P('MBOKA Audit & Conseil SARL dispose, après un an d’activité, d’un système d’information **cohérent avec sa taille** : des outils cloud adaptés, un matériel majoritairement récent, une direction attentive et quelques bonnes habitudes. L’audit montre cependant que la sécurité repose encore beaucoup sur la bonne volonté des personnes et sur la mémoire du RAF. Les faiblesses les plus importantes concernent la gestion des comptes, l’authentification, la sauvegarde de la base comptable et la dispersion des dossiers clients.'));
add(P('Ces faiblesses n’ont rien d’exceptionnel pour une jeune entreprise, et la plupart peuvent être corrigées rapidement avec des moyens limités. L’enjeu principal n’est pas technique : écrire quelques règles simples, désigner qui les applique et vérifier qu’elles le sont. Un audit de suivi, plus court, permettrait de mesurer les progrès à la fin du plan. Enfin, ce travail porte sur un cas fictif : ses conclusions dépendent des hypothèses retenues et devraient être confrontées à des preuves réelles en situation professionnelle.'));

// ---------- Annexes ----------
add(H1('Annexes et références méthodologiques'));
add(H3('Annexe 1 – Extrait du guide d’entretien'));
add(P('« Que se passe-t-il, concrètement, lorsqu’un collaborateur arrive ou quitte le cabinet ? » – « Quand avez-vous restauré une sauvegarde pour la dernière fois ? Qui sait le faire ? » – « Avez-vous déjà reçu un e-mail suspect ? À qui l’avez-vous signalé ? »', { italics: true }));
add(H3('Annexe 2 – Glossaire'));
add(table([1800, 7838], null, [
  ['BYOD', 'Bring Your Own Device : utilisation d’un équipement personnel pour le travail.'],
  ['MFA', 'Authentification multifacteur : vérification de l’identité par au moins deux éléments (mot de passe et code reçu sur un téléphone, par exemple).'],
  ['Rançongiciel', 'Logiciel malveillant qui chiffre les fichiers et exige une rançon pour les rendre lisibles.'],
  ['Règle 3-2-1', 'Trois copies des données, sur deux supports différents, dont une conservée hors site.'],
  ['SSID / WPA2', 'Nom d’un réseau Wi-Fi / protocole de chiffrement des échanges Wi-Fi.'],
  ['Onduleur', 'Appareil qui fournit une alimentation électrique de secours de courte durée et protège des variations de tension.'],
], { boldCol: 0, align: [null, J] }));
add(after(120));
add(H3('Annexe 3 – Références'));
[
  'Eleven Labs, article de blog sur les étapes de l’audit d’un système d’information, https://eleven-labs.com/blog/etapes-audit-si/ (source méthodologique principale).',
  'ISO/IEC 27001:2022, Sécurité de l’information, cybersécurité et protection de la vie privée – Systèmes de management de la sécurité de l’information – Exigences, ISO, 2022.',
  'ISO/IEC 27002:2022, Sécurité de l’information, cybersécurité et protection de la vie privée – Mesures de sécurité de l’information, ISO, 2022.',
  'ISACA, COBIT 2019 Framework: Introduction and Methodology, ISACA, 2018.',
  'AXELOS, ITIL Foundation, ITIL 4 Edition, TSO, 2019.',
  'ANSSI, Guide d’hygiène informatique : renforcer la sécurité de son système d’information en 42 mesures, 2017.',
  'NIST, The NIST Cybersecurity Framework (CSF) 2.0, NIST CSWP 29, 2024.',
  'IAASB, Norme internationale d’audit ISA 230, Documentation d’audit.',
  'OHADA, Acte uniforme relatif au droit comptable et à l’information financière (AUDCIF), 2017.',
  'République démocratique du Congo, Ordonnance-loi n° 23/010 du 13 mars 2023 portant Code du numérique.',
].forEach(r => add(bullet(r, { size: 18, after: 30 })));

// ======================= DOCUMENT =======================
const headerP = new Paragraph({
  tabStops: [{ type: TabStopType.RIGHT, position: W }],
  border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: BLUE, space: 4 } },
  spacing: { after: 0 },
  children: [new TextRun({ text: 'Rapport d’audit du système d’information', font: FONT, size: 16, color: BLUE }), new TextRun({ text: '\tMBOKA Audit & Conseil SARL', font: FONT, size: 16, bold: true, color: BLUE })],
});
const footerP = new Paragraph({
  tabStops: [{ type: TabStopType.RIGHT, position: W }],
  border: { top: { style: BorderStyle.SINGLE, size: 6, color: RED, space: 4 } },
  children: [
    new TextRun({ text: 'Cas fictif – travail académique – décembre 2026', font: FONT, size: 16, color: GREY }),
    new TextRun({ children: ['\tPage ', PageNumber.CURRENT, ' sur ', PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: BLUE, bold: true }),
  ],
});

const doc = new Document({
  creator: 'Étudiant(e)', title: 'Rapport d’audit du système d’information – MBOKA Audit & Conseil SARL',
  description: 'Audit pédagogique du SI d’une entreprise fictive',
  styles: {
    default: { document: { run: { font: FONT, size: BODY } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 28, bold: true, color: BLUE },
        paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, keepLines: true, outlineLevel: 0, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: BLUE, space: 3 } } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 24, bold: true, color: RED },
        paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, keepLines: true, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 21, bold: true, color: BLUE },
        paragraph: { spacing: { before: 140, after: 70 }, keepNext: true, keepLines: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [{ reference: 'puces', levels: [{ level: 0, format: LevelFormat.BULLET, text: '■', alignment: AlignmentType.LEFT, style: { run: { color: RED, size: 14 }, paragraph: { indent: { left: 360, hanging: 260 } } } }] }] },
  sections: [{
    properties: {
      titlePage: true,
      page: { size: { width: 11906, height: 16838 }, margin: { top: 1250, bottom: 1150, left: 1134, right: 1134, header: 560, footer: 520 } },
    },
    headers: { default: new Header({ children: [headerP] }), first: new Header({ children: [new Paragraph({ children: [] })] }) },
    footers: { default: new Footer({ children: [footerP] }), first: new Footer({ children: [new Paragraph({ children: [] })] }) },
    children: body,
  }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(OUTFILE, b); console.log('écrit', OUTFILE); });
