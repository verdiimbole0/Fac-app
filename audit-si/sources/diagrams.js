// Génère les figures du rapport (SVG -> PNG via Chromium)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'img');
const B = '#1F3864', R = '#8B1A1A', BT = '#DCE4F0', RT = '#F4DADA', G = '#555555';
const F = "font-family:Arial,'Liberation Sans',sans-serif";

function box(x, y, w, h, lines, o = {}) {
  const fill = o.fill || '#FFFFFF', stroke = o.stroke || B, color = o.color || '#000';
  const dash = o.dash ? 'stroke-dasharray="5,3"' : '';
  const fs_ = o.fs || 11, lh = o.lh || fs_ + 3;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx ?? 3}" fill="${fill}" stroke="${stroke}" stroke-width="${o.sw || 1.3}" ${dash}/>`;
  const n = lines.length;
  const y0 = o.top ? y + o.top : y + h / 2 - ((n - 1) * lh) / 2 + fs_ * 0.35;
  lines.forEach((l, i) => {
    let txt = l, weight = 'normal', c = color, size = fs_;
    if (typeof l === 'object') { txt = l.t; weight = l.b ? 'bold' : 'normal'; c = l.c || color; size = l.s || fs_; }
    const anchor = o.left ? 'start' : 'middle';
    const tx = o.left ? x + 8 : x + w / 2;
    s += `<text x="${tx}" y="${y0 + i * lh}" text-anchor="${anchor}" style="${F};font-size:${size}px;font-weight:${weight}" fill="${c}">${txt}</text>`;
  });
  return s;
}
const line = (pts, o = {}) => `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${o.c || B}" stroke-width="${o.w || 1.4}" ${o.dash ? 'stroke-dasharray="5,3"' : ''} ${o.arrow ? `marker-end="url(#a${o.c === R ? 'r' : 'b'})"` : ''} ${o.arrowS ? `marker-start="url(#s${o.c === R ? 'r' : 'b'})"` : ''}/>`;
const label = (x, y, t, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'middle'}" style="${F};font-size:${o.s || 9.5}px;font-style:${o.i ? 'italic' : 'normal'};font-weight:${o.b ? 'bold' : 'normal'}" fill="${o.c || G}">${t}</text>`;
const defs = `<defs>
<marker id="ab" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="${B}"/></marker>
<marker id="ar" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="${R}"/></marker>
<marker id="sb" markerWidth="8" markerHeight="8" refX="1" refY="4" orient="auto"><path d="M8,0 L0,4 L8,8 z" fill="${B}"/></marker>
<marker id="sr" markerWidth="8" markerHeight="8" refX="1" refY="4" orient="auto"><path d="M8,0 L0,4 L8,8 z" fill="${R}"/></marker></defs>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}<rect width="${w}" height="${h}" fill="#fff"/>${body}</svg>`;

// ---------- Figure 1 : organigramme ----------
function organigramme() {
  let s = '';
  s += box(280, 6, 260, 30, [{ t: 'Assemblée des associés (2 associés)', b: true, c: B }], { fs: 11 });
  s += line([[410, 36], [410, 58]]);
  s += box(250, 58, 320, 44, [{ t: 'Gérant – Directeur général', b: true, c: '#fff' }, { t: 'expert-comptable, associé majoritaire', c: '#fff', s: 10 }], { fill: B, fs: 12 });
  s += box(72, 122, 262, 44, [{ t: 'Associé – Directeur technique', b: true }, { t: 'qualité et supervision des missions', s: 10 }], { fs: 11.5 });
  s += line([[250, 80], [203, 80], [203, 122]]);
  s += line([[203, 166], [203, 190]]); s += line([[105, 190], [310, 190]]);
  s += line([[105, 190], [105, 205]]); s += line([[310, 190], [310, 205]]);
  s += line([[410, 102], [410, 190], [720, 190]]); s += line([[515, 190], [515, 205]]); s += line([[720, 190], [720, 205]]);
  const poles = [
    { x: 10, t: ['Pôle Audit', '3 personnes'], l: ['Chef de mission audit (1)', 'Auditeurs juniors (2)'] },
    { x: 215, t: ['Pôle Conseil financier', '2 personnes'], l: ['Consultant senior (1)', 'Analyste financier junior (1)'] },
    { x: 420, t: ['Pôle Expertise comptable', 'et fiscalité – 4 personnes'], l: ['Chef de mission expertise (1)', 'Comptables (3)'] },
    { x: 625, t: ['Administration et finances', '4 personnes'], l: ['RAF – référent informatique (1)', 'Assistante de direction (1)', 'Assistante administrative –', 'archives (1)', 'Coursier (1)'] },
  ];
  poles.forEach(p => {
    s += box(p.x, 205, 190, 40, [{ t: p.t[0], b: true, c: '#fff' }, { t: p.t[1], c: '#fff', s: 10 }], { fill: B, fs: 11.5, rx: 0 });
    s += box(p.x, 245, 190, 88, p.l, { fs: 10.5, lh: 15, top: 18, rx: 0, left: true });
  });
  s += line([[720, 333], [720, 350]], { c: R, dash: true });
  s += box(600, 350, 240, 40, [{ t: 'Prestataire informatique externe', b: true, c: R }, { t: 'interventions ponctuelles, sans contrat écrit', c: R, s: 9.5 }], { stroke: R, dash: true, fs: 10.5 });
  s += label(10, 372, 'Effectif total : 15 personnes (direction 2, pôles opérationnels 9, administration 4)', { a: 'start', s: 10, c: B, b: true });
  s += label(10, 388, 'Trait continu : lien hiérarchique – Trait pointillé rouge : relation externe non formalisée', { a: 'start', s: 9, i: true });
  return svg(850, 398, s);
}

// ---------- Figure 2 : cartographie du SI ----------
function cartographie() {
  let s = '';
  s += `<rect x="8" y="8" width="525" height="452" rx="6" fill="#F7F9FC" stroke="${B}" stroke-width="1.6"/>`;
  s += label(20, 28, 'LOCAUX DU CABINET – Ngaliema (1er étage, 4 bureaux)', { a: 'start', s: 11, b: true, c: B });
  s += box(22, 42, 225, 92, [{ t: '14 postes utilisateurs', b: true, c: B }, '11 portables du cabinet', '(8 sous Windows 11, 3 sous Windows 10)', { t: '2 portables personnels (BYOD)', c: R }, '1 PC fixe à l’accueil'], { fs: 10, lh: 14 });
  s += box(22, 156, 225, 52, [{ t: 'Poste « serveur » comptable', b: true, c: B }, 'PC fixe – base du logiciel comptable', '(bureau du RAF, sur onduleur)'], { fs: 10, lh: 14 });
  s += box(22, 232, 225, 46, [{ t: 'Disque dur externe USB 2 To', b: true, c: B }, { t: 'sauvegarde hebdomadaire – rangé sur place', c: R }], { fs: 10, lh: 14 });
  s += box(22, 302, 225, 46, [{ t: 'Imprimante multifonction réseau', b: true, c: B }, 'impression, numérisation vers e-mail'], { fs: 10, lh: 14 });
  s += box(22, 372, 225, 46, [{ t: 'Supports amovibles', b: true, c: B }, { t: 'clés USB personnelles (non inventoriées)', c: R }], { fs: 10, lh: 14 });
  s += box(305, 50, 200, 50, [{ t: 'Point d’accès Wi-Fi', b: true, c: B }, { t: 'SSID unique WPA2, partagé', c: R }, { t: 'avec les visiteurs', c: R }], { fs: 10, lh: 13 });
  s += box(390, 126, 115, 34, [{ t: 'Visiteurs / clients', c: R }], { stroke: R, dash: true, fs: 10 });
  s += box(305, 190, 200, 40, [{ t: 'Commutateur 8 ports', b: true, c: B }, 'non administrable'], { fs: 10, lh: 13 });
  s += box(305, 300, 200, 50, [{ t: 'Routeur du FAI', b: true, c: B }, 'fibre optique 50 Mbit/s', 'routeur + switch + AP sur onduleur'], { fs: 10, lh: 13 });
  // liens LAN
  s += line([[247, 88], [305, 75]], { dash: true });
  s += line([[247, 100], [305, 205]]);
  s += line([[247, 182], [305, 212]]);
  s += line([[247, 325], [290, 325], [290, 222], [305, 222]]);
  s += line([[135, 232], [135, 208]], { dash: true, c: R });
  s += label(170, 224, 'USB', { s: 9, c: R });
  s += line([[447, 126], [447, 100]], { dash: true, c: R });
  s += line([[350, 100], [350, 190]]);
  s += line([[405, 230], [405, 300]]);
  s += line([[505, 325], [575, 325]], { arrow: true, arrowS: true });
  // Externe
  s += box(575, 296, 250, 58, [{ t: 'INTERNET', b: true, c: '#fff' }, { t: 'secours : clé 4G prépayée', c: '#fff', s: 10 }, { t: '(bascule manuelle)', c: '#fff', s: 10 }], { fill: B, rx: 18, fs: 12, lh: 14 });
  s += box(575, 14, 250, 108, [{ t: 'Microsoft 365 (cloud)', b: true, c: B }, 'Messagerie professionnelle (Exchange)', 'SharePoint « Dossiers clients »', 'OneDrive (fichiers personnels de travail)', 'Teams (peu utilisé)', 'Applications Office'], { fs: 10, lh: 14, fill: BT });
  s += box(575, 140, 250, 56, [{ t: 'Services grand public non maîtrisés', b: true, c: R }, { t: 'WhatsApp (groupes internes et clients)', c: R }, { t: 'messageries personnelles (occasionnel)', c: R }], { stroke: R, dash: true, fs: 10, lh: 14, fill: RT });
  s += box(575, 214, 120, 52, [{ t: 'Clients', b: true, c: B }, 'pièces, échanges', 'livrables'], { fs: 10, lh: 13 });
  s += box(705, 214, 120, 52, [{ t: 'Prestataire', b: true, c: R }, { t: 'prise en main', c: R }, { t: 'à distance', c: R }], { stroke: R, dash: true, fs: 10, lh: 13 });
  s += line([[700, 296], [700, 282], [635, 282], [635, 266]]);
  s += line([[700, 282], [765, 282], [765, 266]], { c: R, dash: true });
  s += line([[575, 312], [560, 312], [560, 68], [575, 68]], { arrow: true });
  s += line([[560, 168], [575, 168]], { c: R, dash: true, arrow: true });
  // légende
  s += line([[560, 392], [590, 392]]); s += label(596, 396, 'liaison filaire / flux officiel', { a: 'start', s: 9.5 });
  s += line([[560, 410], [590, 410]], { dash: true }); s += label(596, 414, 'liaison sans fil', { a: 'start', s: 9.5 });
  s += line([[560, 428], [590, 428]], { dash: true, c: R }); s += label(596, 432, 'point de vigilance relevé par l’audit', { a: 'start', s: 9.5 });
  s += label(560, 452, 'Source : reconstitution par l’auditeur (novembre 2026)', { a: 'start', s: 9, i: true });
  return svg(835, 468, s);
}

// ---------- Figure 3 : flux d'information ----------
function flux() {
  let s = '';
  const W = 146, y = 70, H = 74, xs = [8, 176, 344, 512, 680];
  const steps = [
    [{ t: 'CLIENT', b: true, c: '#fff' }, { t: 'pièces comptables,', c: '#fff' }, { t: 'informations', c: '#fff' }],
    [{ t: '1. Réception', b: true, c: B }, 'accueil (registre Excel)', 'ou collaborateur', 'directement'],
    [{ t: '2. Traitement', b: true, c: B }, 'saisie logiciel comptable,', 'feuilles de travail', 'Excel'],
    [{ t: '3. Revue et validation', b: true, c: B }, 'chef de mission', '(commentaires),', 'associé (signature)'],
    [{ t: '4. Livraison', b: true, c: B }, 'rapport ou états', 'financiers en PDF', 'par e-mail'],
  ];
  steps.forEach((st, i) => s += box(xs[i], y, W, H, st, { fill: i === 0 ? B : '#fff', fs: 10, lh: 14 }));
  for (let i = 0; i < 4; i++) s += line([[xs[i] + W, y + H / 2], [xs[i + 1] - 2, y + H / 2]], { arrow: true });
  s += label(10, y + H + 18, 'Canaux d’entrée :', { a: 'start', s: 9.5, b: true, c: B });
  s += label(10, y + H + 32, 'papier, e-mail,', { a: 'start', s: 9.5 });
  s += label(10, y + H + 46, 'WhatsApp, clé USB', { a: 'start', s: 9.5, c: R, b: true });
  s += line([[753, y], [753, 22], [81, 22], [81, y - 2]], { arrow: true });
  s += label(417, 16, 'Retour au client : livrables, questions, demandes de pièces complémentaires', { s: 9.5 });
  // stockage
  const sy = 214, SH = 56;
  s += box(150, sy, 250, SH, [{ t: 'SharePoint « Dossiers clients »', b: true, c: B }, 'référentiel officiel depuis juin 2026', '(environ 60 % des dossiers migrés)'], { fill: BT, fs: 10, lh: 14 });
  s += box(430, sy, 200, SH, [{ t: 'Postes locaux / OneDrive', b: true, c: R }, { t: 'copies de travail et anciens', c: R }, { t: 'dossiers (pratique réelle)', c: R }], { fill: RT, stroke: R, dash: true, fs: 10, lh: 14 });
  s += box(660, sy, 170, SH, [{ t: 'Archives papier', b: true, c: B }, 'dossiers signés,', '4 armoires (1 sans serrure)'], { fs: 10, lh: 14 });
  s += line([[249, y + H], [249, sy - 2]], { arrow: true });
  s += line([[417, y + H], [417, 180], [330, 180], [330, sy - 2]], { arrow: true });
  s += line([[430, y + H], [430, 196], [500, 196], [500, sy - 2]], { c: R, dash: true, arrow: true });
  s += line([[620, y + H], [620, 196], [720, 196], [720, sy - 2]], { arrow: true });
  s += line([[600, y + H], [600, 180], [560, 180], [560, sy - 2]], { c: R, dash: true, arrow: true });
  s += line([[20, 296], [50, 296]], { arrow: true }); s += label(56, 300, 'flux prévu par l’organisation', { a: 'start', s: 9.5 });
  s += line([[250, 296], [280, 296]], { c: R, dash: true, arrow: true }); s += label(286, 300, 'flux informel observé (risque de dispersion ou de fuite)', { a: 'start', s: 9.5 });
  return svg(840, 308, s);
}

// ---------- Figure 4 : carte de chaleur des risques ----------
function heatmap() {
  let s = '';
  const x0 = 120, y0 = 20, cw = 170, ch = 62;
  const cells = { '3,3': ['R2'], '2,3': ['R1', 'R3', 'R4'], '2,2': ['R5', 'R6', 'R8'], '3,1': ['R7'], '1,2': ['R9'], '2,1': ['R10'] };
  for (let p = 3; p >= 1; p--) for (let i = 1; i <= 3; i++) {
    const c = p * i; const fill = c >= 6 ? R : c >= 3 ? RT : BT; const tc = c >= 6 ? '#fff' : c >= 3 ? R : B;
    const x = x0 + (i - 1) * cw, y = y0 + (3 - p) * ch;
    s += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="${fill}" stroke="#fff" stroke-width="3"/>`;
    s += `<text x="${x + 8}" y="${y + 15}" style="${F};font-size:9px" fill="${tc}">${c}</text>`;
    const ids = cells[`${p},${i}`]; if (ids) s += `<text x="${x + cw / 2}" y="${y + ch / 2 + 6}" text-anchor="middle" style="${F};font-size:15px;font-weight:bold" fill="${tc}">${ids.join('   ')}</text>`;
  }
  ['3 – Forte', '2 – Moyenne', '1 – Faible'].forEach((t, k) => s += label(x0 - 8, y0 + k * ch + ch / 2 + 4, t, { a: 'end', s: 10.5, c: '#000' }));
  ['1 – Limité', '2 – Significatif', '3 – Grave'].forEach((t, k) => s += label(x0 + k * cw + cw / 2, y0 + 3 * ch + 18, t, { s: 10.5, c: '#000' }));
  s += label(x0 + 1.5 * cw, y0 + 3 * ch + 38, 'IMPACT', { s: 11, b: true, c: B });
  s += `<text x="22" y="${y0 + 1.5 * ch}" text-anchor="middle" transform="rotate(-90 22 ${y0 + 1.5 * ch})" style="${F};font-size:11px;font-weight:bold" fill="${B}">PROBABILITÉ</text>`;
  const ly = y0 + 3 * ch + 54;
  [[BT, 'Faible (1–2)'], [RT, 'Moyen (3–4)'], [R, 'Élevé (6–9)']].forEach(([c, t], k) => { s += `<rect x="${x0 + k * 150}" y="${ly}" width="14" height="12" fill="${c}"/>`; s += label(x0 + k * 150 + 20, ly + 10, t, { a: 'start', s: 10, c: '#000' }); });
  return svg(640, ly + 22, s);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 3 });
  for (const [name, fn] of Object.entries({ organigramme, cartographie, flux, heatmap })) {
    const content = fn();
    const m = content.match(/width="(\d+)" height="(\d+)"/);
    await page.setViewportSize({ width: +m[1], height: +m[2] });
    await page.setContent(`<html><body style="margin:0">${content}</body></html>`);
    await page.screenshot({ path: path.join(OUT, name + '.png'), clip: { x: 0, y: 0, width: +m[1], height: +m[2] } });
    fs.writeFileSync(path.join(OUT, name + '.size'), `${m[1]}x${m[2]}`);
    console.log(name, m[1], m[2]);
  }
  await browser.close();
})();
