// Fonctions utilitaires du générateur : couleurs, icônes, cartes, tableaux, navigation, animations.
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const lu = require("react-icons/lu");
const fs = require("fs");
const path = require("path");

const COL = {
  red: "801F2B", navy: "10243A", black: "151515", white: "FFFFFF",
  // nuances discrètes dérivées (gris neutres et teintes très claires)
  g0: "F7F8FA", g1: "F1F3F6", g2: "E4E7EB", g3: "C9CFD6", g4: "8A929C", g5: "5A6470",
  navyTint: "E8EDF3", redTint: "F6E8EA", navyMid: "3E5873", navyLight: "2C4A6E", redLight: "B04A57",
  navyPale: "C9D3DF", redPale: "E9C9CE",
};
const FONT_HEAD = "Segoe UI Semibold";
const FONT_BODY = "Segoe UI";

// ---- Icônes Lucide (react-icons) → SVG → PNG, mis en cache et conservés dans assets/icons ----
const ICON_DIR = path.join(__dirname, "..", "assets", "icons");
fs.mkdirSync(ICON_DIR, { recursive: true });
const iconCache = {};
async function prepareIcons(list) {
  for (const [name, color] of list) await iconData(name, color);
}
async function iconData(name, color) {
  const key = name + "_" + color;
  if (iconCache[key]) return iconCache[key];
  const Comp = lu["Lu" + name];
  if (!Comp) throw new Error("Icône inconnue : " + name);
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(Comp, { size: 256, color: "#" + color, strokeWidth: 2 }));
  const svgFull = svg.includes("xmlns") ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  fs.writeFileSync(path.join(ICON_DIR, `lucide-${name}.svg`), svgFull.replace(new RegExp("#" + color, "g"), "currentColor"));
  const png = await sharp(Buffer.from(svgFull)).resize(256, 256).png().toBuffer();
  iconCache[key] = "image/png;base64," + png.toString("base64");
  return iconCache[key];
}
function iconSync(name, color) {
  const v = iconCache[name + "_" + color];
  if (!v) throw new Error(`Icône non préparée : ${name} ${color}`);
  return v;
}

// ---- Formatage des nombres à la française (espace insécable, virgule décimale) ----
function fr(n, dec = 0) {
  const s = Number(n).toLocaleString("fr-FR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return s.replace(/[   ]/g, " ");
}
const usd = (n, dec = 0) => fr(n, dec) + " USD";
const pct = (n, dec = 1) => fr(n, dec) + " %";

const shadow = () => ({ type: "outer", color: "10243A", opacity: 0.13, blur: 10, offset: 2.5, angle: 90 });

function makeKit(pres, state) {
  const S = pres.shapes;
  let uid = 0;
  const id = (p) => `${p}_${++uid}`;

  // Texte sans marge par défaut
  function T(slide, text, o) {
    const opts = Object.assign({ margin: 0, fontSize: 14, color: COL.black, valign: "top", isTextBox: true, fontFace: FONT_BODY }, o);
    if (!opts.objectName) opts.objectName = id("txt");
    slide.addText(text, opts);
    return opts.objectName;
  }
  function box(slide, o) {
    const opts = Object.assign({ fill: { color: COL.g1 }, line: { type: "none" }, rectRadius: 0.08 }, o);
    if (o.shadow) opts.shadow = shadow();
    if (!opts.objectName) opts.objectName = id("box");
    slide.addShape(opts.rectRadius ? S.ROUNDED_RECTANGLE : S.RECTANGLE, opts);
    return opts.objectName;
  }
  // Rectangle arrondi contenant du texte (une seule forme : indispensable pour les déclencheurs)
  function card(slide, text, o) {
    const opts = Object.assign({
      shape: S.ROUNDED_RECTANGLE, rectRadius: 0.08, fill: { color: COL.g1 }, line: { type: "none" },
      margin: [0.12, 0.16, 0.12, 0.16], fontSize: 13, color: COL.black, valign: "top", fontFace: FONT_BODY,
    }, o);
    if (o.shadow) opts.shadow = shadow();
    if (o.margin !== undefined) opts.margin = o.margin;
    // Convention du projet : marges [haut, droite, bas, gauche] en pouces (comme les tableaux).
    // pptxgenjs attend pour les zones de texte [gauche, droite, bas, haut] en points : conversion ici.
    if (Array.isArray(opts.margin)) { const [t, r, b, l] = opts.margin; opts.margin = [l * 72, r * 72, b * 72, t * 72]; }
    else if (typeof opts.margin === "number") opts.margin = opts.margin * 72;
    if (!opts.objectName) opts.objectName = id("card");
    if (opts.rectRadius === 0) { opts.shape = S.RECTANGLE; delete opts.rectRadius; }
    slide.addText(text, opts);
    return opts.objectName;
  }
  function icon(slide, name, x, y, size, color, objectName) {
    const n = objectName || id("ico");
    slide.addImage({ data: iconSync(name, color), x, y, w: size, h: size, objectName: n, altText: name });
    return n;
  }
  // Icône dans un cercle coloré (motif graphique récurrent de la présentation)
  function iconCircle(slide, name, x, y, d, bg, fg, objectName) {
    const n = objectName || id("ic");
    slide.addShape(S.OVAL, { x, y, w: d, h: d, fill: { color: bg }, line: { type: "none" }, objectName: n + "_bg" });
    icon(slide, name, x + d * 0.24, y + d * 0.24, d * 0.52, fg, n + "_ic");
    return [n + "_bg", n + "_ic"];
  }
  function kicker(slide, text, dark) {
    T(slide, text, { x: 0.6, y: 0.3, w: 9.5, h: 0.3, fontSize: 11, bold: true, color: dark ? COL.redPale : COL.red, charSpacing: 1.5, fontFace: FONT_HEAD });
  }
  // Boutons de navigation en bas de page (liens internes réels, posés en post-traitement)
  function navButton(slide, label, target, x, y, w, o = {}) {
    const name = `nav_${target}_${++uid}`;
    slide.addText(label, {
      shape: S.ROUNDED_RECTANGLE, rectRadius: 0.16, x, y, w, h: o.h || 0.32,
      fill: { color: o.fill || COL.white }, line: { color: o.line || COL.g3, width: 0.75 },
      fontSize: o.fontSize || 10, color: o.color || COL.navy, bold: true, align: "center", valign: "middle",
      margin: 0, fontFace: FONT_BODY, objectName: name,
    });
    return name;
  }
  function footerNav(slide, meta, dark) {
    const y = 6.98;
    navButton(slide, "⌂  Menu", state.idx("menu"), 10.25, y, 0.98, dark ? { fill: COL.navyLight, line: COL.navyLight, color: COL.white } : {});
    if (meta && meta.ex) navButton(slide, "✎  Exercice", state.idx(meta.ex), 11.32, y, 1.05,
      dark ? { fill: COL.red, line: COL.red, color: COL.white } : { fill: COL.red, line: COL.red, color: COL.white });
  }
  // Tableau stylé : en-tête bleu, lignes alternées
  function table(slide, header, rows, o) {
    const fs_ = o.fontSize || 11;
    const head = header.map((h, i) => ({ text: h, options: { bold: true, color: COL.white, fill: { color: o.headFill || COL.navy }, fontSize: o.headSize || fs_, align: (o.align && o.align[i]) || "left", valign: "middle", fontFace: FONT_HEAD } }));
    const body = rows.map((r, ri) => r.map((c, ci) => {
      const cell = typeof c === "object" && c !== null && c.text !== undefined ? c : { text: String(c) };
      const base = { fontSize: fs_, color: COL.black, valign: "middle", align: (o.align && o.align[ci]) || "left", fill: { color: ri % 2 ? COL.g0 : COL.white }, fontFace: FONT_BODY };
      if (o.totalRow && ri === rows.length - 1) Object.assign(base, { bold: true, fill: { color: COL.navyTint } });
      return { text: cell.text, options: Object.assign(base, cell.options || {}) };
    }));
    slide.addTable([head, ...body], {
      x: o.x, y: o.y, w: o.w, colW: o.colW, rowH: o.rowH || 0.36, margin: o.margin || [0.03, 0.08, 0.03, 0.08],
      border: { type: "solid", pt: 0.75, color: COL.g2 }, autoPage: false, objectName: o.objectName || id("tbl"),
    });
  }
  return { T, box, card, icon, iconCircle, kicker, navButton, footerNav, table, id, S };
}

module.exports = { COL, FONT_HEAD, FONT_BODY, prepareIcons, iconData, iconSync, fr, usd, pct, shadow, makeKit };
