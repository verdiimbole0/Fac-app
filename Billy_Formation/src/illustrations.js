// Illustrations vectorielles isométriques (pseudo-3D) créées sur mesure pour la formation de Billy.
// Palette de marque uniquement : rouge #801F2B, bleu #10243A, noir #151515, blanc et gris neutres.
// Chaque illustration est écrite en SVG (conservé dans assets/illustrations) puis rastérisée en PNG.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const OUT = path.join(__dirname, "..", "assets", "illustrations");
fs.mkdirSync(OUT, { recursive: true });

// Nuances dérivées des 4 couleurs de marque (éclaircies/assombries) pour modeler les faces 3D
const P = {
  navy: "#10243A", navyMid: "#1C3654", navyLight: "#2C4A6E", navyPale: "#C9D3DF",
  red: "#801F2B", redMid: "#97303D", redLight: "#B04A57", redPale: "#E9C9CE",
  black: "#151515", white: "#FFFFFF",
  g1: "#F4F5F7", g2: "#E4E7EB", g3: "#CBD1D8", g4: "#9AA3AE", g5: "#6B7480",
};

const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
function iso(cx, cy, S) {
  const pt = (x, y, z) => [cx + (x - y) * C30 * S, cy + (x + y) * S30 * S - z * S];
  const poly = (pts, fill, extra = "") =>
    `<polygon points="${pts.map(p => pt(...p).map(v => v.toFixed(1)).join(",")).join(" ")}" fill="${fill}" ${extra}/>`;
  // Boîte : faces visibles = dessus, face droite (x+w), face gauche (y+d)
  const box = (x, y, z, w, d, h, c, stroke = "") => {
    const s = stroke ? `stroke="${stroke}" stroke-width="1" stroke-linejoin="round"` : "";
    return [
      poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], c.right, s),
      poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], c.left, s),
      poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], c.top, s),
    ].join("");
  };
  const line = (a, b, color, wdt = 3, extra = "") => {
    const [x1, y1] = pt(...a), [x2, y2] = pt(...b);
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${wdt}" stroke-linecap="round" ${extra}/>`;
  };
  return { pt, poly, box, line };
}
const NAVY = { top: P.navyLight, left: P.navy, right: P.navyMid };
const RED = { top: P.redLight, left: P.red, right: P.redMid };
const WHITE = { top: P.white, left: P.g2, right: P.g1 };
const GREY = { top: P.g2, left: P.g4, right: P.g3 };
const DARK = { top: "#2B2B2B", left: P.black, right: "#202020" };
const PARCEL = { top: P.g1, left: P.g3, right: P.g2 };

// Petit carton avec ruban adhésif rouge
function parcel(I, x, y, z, w, d, h) {
  let s = I.box(x, y, z, w, d, h, PARCEL);
  s += I.poly([[x + w / 2 - 0.08, y, z + h], [x + w / 2 + 0.08, y, z + h], [x + w / 2 + 0.08, y + d, z + h], [x + w / 2 - 0.08, y + d, z + h]], P.red);
  s += I.poly([[x + w / 2 - 0.08, y + d, z + h], [x + w / 2 + 0.08, y + d, z + h], [x + w / 2 + 0.08, y + d, z + h - h * 0.35], [x + w / 2 - 0.08, y + d, z + h - h * 0.35]], P.redMid);
  return s;
}
// Pile de pièces (cylindres approximés par ellipses)
function coins(I, x, y, z, n, r = 0.32) {
  let s = "";
  for (let i = 0; i < n; i++) {
    const [cx, cy] = I.pt(x, y, z + i * 0.12);
    const rx = r * 60 * 1.22, ry = r * 60 * 0.7;
    s += `<ellipse cx="${cx}" cy="${cy + 5}" rx="${rx}" ry="${ry}" fill="${P.navy}"/>`;
    s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${i === n - 1 ? P.navyLight : P.navyMid}" stroke="${P.navyPale}" stroke-width="1.2"/>`;
  }
  const [tx, ty] = I.pt(x, y, z + (n - 1) * 0.12);
  s += `<text x="${tx}" y="${ty + 6}" font-family="Liberation Sans, Arial" font-weight="700" font-size="17" fill="${P.white}" text-anchor="middle">$</text>`;
  return s;
}
// Sac de shopping (2D posé en iso sur la face gauche)
function shoppingBag(I, x, y, z, w, h, c) {
  let s = I.box(x, y, z, w, 0.35, h, c);
  const [hx1, hy1] = I.pt(x + w * 0.28, y + 0.35, z + h);
  const [hx2, hy2] = I.pt(x + w * 0.72, y + 0.35, z + h);
  s += `<path d="M${hx1},${hy1} C${hx1},${hy1 - 38} ${hx2},${hy2 - 38} ${hx2},${hy2}" fill="none" stroke="${P.black}" stroke-width="3.5"/>`;
  return s;
}
// Portant à vêtements avec cintres et vêtements
function rack(I, x, y, z, len, h) {
  let s = "";
  s += I.line([x, y, z], [x, y, z + h], P.black, 4);
  s += I.line([x + len, y, z], [x + len, y, z + h], P.black, 4);
  s += I.line([x - 0.3, y, z], [x + 0.3, y, z], P.black, 4);
  s += I.line([x + len - 0.3, y, z], [x + len + 0.3, y, z], P.black, 4);
  s += I.line([x, y, z + h], [x + len, y, z + h], P.black, 4);
  const cols = [P.red, P.navyLight, P.white, P.redLight, P.navy, P.g3];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = x + 0.35 + i * (len - 0.7) / (n - 1);
    const [hx, hy] = I.pt(t, y, z + h);
    const c = cols[i % cols.length];
    const long = i % 2 === 0;
    const gh = long ? 125 : 92;
    // cintre
    s += `<path d="M${hx},${hy} l0,10 l-16,10 l32,0 z" fill="none" stroke="${P.g5}" stroke-width="2"/>`;
    // vêtement (silhouette de robe / chemise), légèrement cisaillé pour l'effet iso
    s += `<path d="M${hx - 15},${hy + 20} L${hx + 15},${hy + 21} L${hx + 24},${hy + 20 + gh} L${hx - 22},${hy + 18 + gh} Z" fill="${c}" stroke="${c === P.white ? P.g3 : "none"}" stroke-width="1.5"/>`;
    s += `<path d="M${hx - 15},${hy + 20} L${hx - 8},${hy + 34} L${hx + 8},${hy + 35} L${hx + 15},${hy + 21}" fill="none" stroke="${c === P.white ? P.g4 : "rgba(255,255,255,0.35)"}" stroke-width="1.5"/>`;
  }
  return s;
}
// Barres de croissance avec flèche
function growthBars(I, x, y, z, heights, colors) {
  let s = "";
  heights.forEach((h, i) => { s += I.box(x + i * 0.95, y, z, 0.7, 0.7, h, colors[i % colors.length]); });
  return s;
}
function svgWrap(w, h, body, bg = "none") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${bg !== "none" ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ""}${body}</svg>`;
}

// ---------- 1. Scène de couverture : boutique + portant + colis + croissance ----------
function coverScene() {
  const W = 1400, H = 1150;
  const I = iso(700, 330, 62);
  let b = "";
  // plateforme
  b += I.box(-1, -1, -0.5, 11.5, 9.5, 0.5, { top: "#1A3250", left: "#0B1A2B", right: "#0E2034" });
  // boutique (cube) au fond
  b += I.box(0.2, 0.2, 0, 5.2, 3.2, 4.2, WHITE);
  // vitrine sur la face gauche (y = 3.4)
  b += I.poly([[0.7, 3.4, 0.0], [3.4, 3.4, 0.0], [3.4, 3.4, 2.6], [0.7, 3.4, 2.6]], P.navy);
  b += I.poly([[0.85, 3.4, 0.15], [3.25, 3.4, 0.15], [3.25, 3.4, 2.45], [0.85, 3.4, 2.45]], "#22406A");
  b += I.line([2.05, 3.4, 0.15], [2.05, 3.4, 2.45], P.navyPale, 2);
  // reflet vitrine
  b += I.poly([[1.0, 3.4, 1.2], [1.6, 3.4, 2.3], [1.85, 3.4, 2.3], [1.25, 3.4, 1.2]], "rgba(255,255,255,0.18)");
  // porte sur la face gauche
  b += I.poly([[3.8, 3.4, 0], [4.9, 3.4, 0], [4.9, 3.4, 2.6], [3.8, 3.4, 2.6]], P.red);
  b += I.line([4.7, 3.4, 1.2], [4.7, 3.4, 1.5], P.white, 3);
  // enseigne
  b += I.poly([[0.7, 3.4, 3.0], [4.9, 3.4, 3.0], [4.9, 3.4, 3.8], [0.7, 3.4, 3.8]], P.navy);
  const [ex, ey] = I.pt(2.8, 3.4, 3.4);
  b += `<text x="${ex}" y="${ey + 9}" font-family="Liberation Sans, Arial" font-weight="700" font-size="30" letter-spacing="6" fill="${P.white}" text-anchor="middle" transform="rotate(30 ${ex} ${ey})">BILLY</text>`;
  // auvent rayé
  for (let i = 0; i < 7; i++) {
    const x0 = 0.5 + i * 0.64;
    b += I.poly([[x0, 3.4, 2.95], [x0 + 0.64, 3.4, 2.95], [x0 + 0.64, 4.2, 2.55], [x0, 4.2, 2.55]], i % 2 ? P.white : P.red);
  }
  // face droite : fenêtre ronde / affiche
  b += I.poly([[5.4, 0.9, 1.0], [5.4, 2.6, 1.0], [5.4, 2.6, 3.2], [5.4, 0.9, 3.2]], P.redPale);
  b += I.poly([[5.4, 1.2, 1.4], [5.4, 2.3, 1.4], [5.4, 2.3, 2.9], [5.4, 1.2, 2.9]], P.red);
  // barres de croissance à droite
  b += growthBars(I, 7.0, 0.6, 0, [1.2, 2.0, 2.9, 4.0], [GREY, NAVY, NAVY, RED]);
  // flèche de croissance
  const a1 = I.pt(6.8, 1.0, 2.4), a2 = I.pt(10.6, 1.0, 5.6);
  b += `<line x1="${a1[0]}" y1="${a1[1]}" x2="${a2[0]}" y2="${a2[1]}" stroke="${P.white}" stroke-width="6" stroke-linecap="round"/>`;
  b += `<polygon points="${a2[0] + 10},${a2[1] - 14} ${a2[0] - 22},${a2[1] - 6} ${a2[0] + 2},${a2[1] + 18}" fill="${P.white}"/>`;
  // portant de vêtements devant la boutique
  b += rack(I, 1.2, 5.6, 0, 3.6, 3.1);
  // colis empilés
  b += parcel(I, 6.4, 4.6, 0, 1.6, 1.4, 1.1);
  b += parcel(I, 6.7, 4.8, 1.1, 1.1, 1.0, 0.8);
  b += parcel(I, 8.3, 4.5, 0, 1.2, 1.2, 0.9);
  // sacs de shopping
  b += shoppingBag(I, 6.1, 7.4, 0, 1.0, 1.4, RED);
  b += shoppingBag(I, 7.3, 7.5, 0, 0.8, 1.1, NAVY);
  // pièces
  b += coins(I, 9.4, 7.2, 0, 5);
  b += coins(I, 9.9, 6.2, 0, 3);
  return svgWrap(W, H, b);
}

// ---------- 2. Colis 3D (livraisons) ----------
function parcelScene() {
  const W = 900, H = 760;
  const I = iso(470, 260, 70);
  let b = "";
  b += I.poly([[-1.6,-0.4,0],[5.8,-0.4,0],[5.8,4.6,0],[-1.6,4.6,0]], P.g2);
  b += parcel(I, 0, 0, 0, 3.2, 2.6, 2.4);
  // étiquette d'expédition sur face droite
  b += I.poly([[3.2, 0.3, 0.4], [3.2, 1.5, 0.4], [3.2, 1.5, 1.5], [3.2, 0.3, 1.5]], P.white, `stroke="${P.g3}" stroke-width="1.5"`);
  b += I.line([3.2, 0.45, 1.25], [3.2, 1.35, 1.25], P.navy, 4);
  b += I.line([3.2, 0.45, 1.0], [3.2, 1.2, 1.0], P.g4, 3);
  b += I.line([3.2, 0.45, 0.78], [3.2, 1.05, 0.78], P.g4, 3);
  // code-barres
  for (let i = 0; i < 9; i++) b += I.line([3.2, 0.5 + i * 0.1, 0.48], [3.2, 0.5 + i * 0.1, 0.64], P.black, i % 3 ? 1.5 : 3);
  // symboles "fragile" sur face gauche
  b += I.poly([[0.5, 2.6, 0.6], [1.5, 2.6, 0.6], [1.5, 2.6, 1.6], [0.5, 2.6, 1.6]], P.red);
  const [fx, fy] = I.pt(1.0, 2.6, 1.1);
  b += `<text x="${fx}" y="${fy + 8}" font-family="Liberation Sans, Arial" font-weight="700" font-size="22" fill="#fff" text-anchor="middle" transform="skewY(30) translate(0 ${(-fx * Math.tan(Math.PI / 6)).toFixed(1)})">B</text>`;
  b += parcel(I, 3.8, 1.8, 0, 1.6, 1.3, 1.1);
  b += parcel(I, -1.2, 3.2, 0, 1.4, 1.2, 0.9);
  return svgWrap(W, H, b);
}

// ---------- 3. Étagères de stock 3D ----------
function shelvesScene() {
  const W = 1000, H = 1000;
  const I = iso(470, 470, 62);
  let b = "";
  b += I.poly([[-0.6,-0.6,0],[6.4,-0.6,0],[6.4,2.6,0],[-0.6,2.6,0]], P.g2);
  const levels = [0, 1.6, 3.2, 4.8];
  // montants arrière
  b += I.box(0, 0, 0, 0.15, 0.15, 6.2, DARK);
  b += I.box(5.6, 0, 0, 0.15, 0.15, 6.2, DARK);
  levels.forEach((z, li) => {
    b += I.box(0, 0, z, 5.75, 1.8, 0.12, GREY);
    if (li === 3) return;
    // articles sur l'étagère
    if (li === 0) { // boîtes à chaussures
      b += I.box(0.3, 0.3, z + 0.12, 1.5, 1.2, 0.7, NAVY);
      b += I.box(2.0, 0.3, z + 0.12, 1.5, 1.2, 0.7, RED);
      b += I.box(3.7, 0.3, z + 0.12, 1.5, 1.2, 0.7, NAVY);
      b += I.box(0.4, 0.4, z + 0.82, 1.3, 1.0, 0.6, WHITE);
    } else if (li === 1) { // piles de vêtements pliés
      [[0.3, RED], [1.45, WHITE], [2.6, NAVY], [3.75, GREY]].forEach(([x, c]) => {
        for (let k = 0; k < 3; k++) b += I.box(x, 0.35, z + 0.12 + k * 0.28, 1.0, 1.1, 0.26, c);
      });
    } else { // sacs
      b += shoppingBag(I, 0.5, 0.6, z + 0.12, 1.3, 1.1, RED);
      b += shoppingBag(I, 2.2, 0.6, z + 0.12, 1.2, 1.0, DARK);
      b += shoppingBag(I, 3.8, 0.6, z + 0.12, 1.3, 1.1, NAVY);
    }
  });
  // montants avant
  b += I.box(0, 1.65, 0, 0.15, 0.15, 6.2, DARK);
  b += I.box(5.6, 1.65, 0, 0.15, 0.15, 6.2, DARK);
  // étiquette prix/valeur
  return svgWrap(W, H, b);
}

// ---------- 4. Croissance : barres + pièces + plante ----------
function growthScene() {
  const W = 900, H = 760;
  const I = iso(400, 300, 64);
  let b = "";
  b += I.box(-0.5, -0.5, -0.3, 6.5, 4.5, 0.3, { top: P.g1, left: P.g3, right: P.g2 });
  b += growthBars(I, 0.4, 0.6, 0, [1.0, 1.8, 2.7, 3.8, 5.0], [GREY, NAVY, NAVY, NAVY, RED]);
  b += coins(I, 1.2, 2.8, 0, 3);
  b += coins(I, 2.6, 3.0, 0, 5);
  b += coins(I, 4.2, 2.9, 0, 7);
  return svgWrap(W, H, b);
}

// ---------- 5. Billet de 100 USD stylisé (non réaliste, purement pédagogique) ----------
function billScene() {
  const W = 1000, H = 470;
  let b = "";
  b += `<rect x="18" y="26" width="950" height="420" rx="26" fill="#0A1726" opacity="0.35"/>`;
  b += `<rect x="10" y="10" width="950" height="420" rx="26" fill="${P.navy}"/>`;
  b += `<rect x="34" y="34" width="902" height="372" rx="16" fill="none" stroke="${P.navyPale}" stroke-width="2.5" stroke-dasharray="2 7"/>`;
  b += `<circle cx="485" cy="220" r="128" fill="${P.navyMid}" stroke="${P.navyPale}" stroke-width="2"/>`;
  b += `<circle cx="485" cy="220" r="104" fill="none" stroke="${P.navyLight}" stroke-width="10"/>`;
  b += `<text x="485" y="262" font-family="Liberation Sans, Arial" font-weight="700" font-size="118" fill="${P.white}" text-anchor="middle">$</text>`;
  b += `<text x="80" y="118" font-family="Liberation Sans, Arial" font-weight="700" font-size="76" fill="${P.white}">100</text>`;
  b += `<text x="890" y="380" font-family="Liberation Sans, Arial" font-weight="700" font-size="76" fill="${P.white}" text-anchor="end">100</text>`;
  b += `<text x="80" y="380" font-family="Liberation Sans, Arial" font-weight="700" font-size="26" letter-spacing="5" fill="${P.navyPale}">USD · ENCAISSÉ</text>`;
  b += `<rect x="760" y="70" width="130" height="58" rx="10" fill="${P.red}"/>`;
  b += `<text x="825" y="109" font-family="Liberation Sans, Arial" font-weight="700" font-size="26" fill="${P.white}" text-anchor="middle">VENTE</text>`;
  return svgWrap(W, H, b);
}

// ---------- 6. Boutique simple (pour la diapositive finale) ----------
function storeSmall() {
  const W = 800, H = 700;
  const I = iso(400, 200, 60);
  let b = "";
  b += I.box(-0.6, -0.6, -0.3, 6.6, 5.6, 0.3, { top: "#1A3250", left: "#0B1A2B", right: "#0E2034" });
  b += I.box(0, 0, 0, 4.6, 3.0, 3.6, WHITE);
  b += I.poly([[0.5, 3.0, 0], [2.9, 3.0, 0], [2.9, 3.0, 2.2], [0.5, 3.0, 2.2]], "#22406A");
  b += I.poly([[3.3, 3.0, 0], [4.2, 3.0, 0], [4.2, 3.0, 2.2], [3.3, 3.0, 2.2]], P.red);
  for (let i = 0; i < 6; i++) {
    const x0 = 0.3 + i * 0.68;
    b += I.poly([[x0, 3.0, 2.6], [x0 + 0.68, 3.0, 2.6], [x0 + 0.68, 3.8, 2.2], [x0, 3.8, 2.2]], i % 2 ? P.white : P.red);
  }
  b += parcel(I, 4.9, 3.4, 0, 1.0, 0.9, 0.8);
  b += shoppingBag(I, 1.0, 4.3, 0, 0.9, 1.1, RED);
  return svgWrap(W, H, b);
}

async function main() {
  const items = {
    cover_scene: coverScene(),
    colis_3d: parcelScene(),
    stock_etageres_3d: shelvesScene(),
    croissance_3d: growthScene(),
    billet_100: billScene(),
    boutique_3d: storeSmall(),
  };
  for (const [name, svg] of Object.entries(items)) {
    fs.writeFileSync(path.join(OUT, name + ".svg"), svg);
    await sharp(Buffer.from(svg), { density: 144 }).trim().png().toFile(path.join(OUT, name + ".png"));
    console.log("ok", name);
  }
}
if (require.main === module) main();
module.exports = { main };
