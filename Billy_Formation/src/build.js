// Générateur de la présentation « Prends le contrôle de ton argent ! » — formation de Billy.
// node build.js  → output/Billy_Gestion_Financiere_Business_raw.pptx (puis postprocess.py ajoute liens + animations)
const pptxgen = require("pptxgenjs");
const fs = require("fs");
const path = require("path");
const { COL, FONT_HEAD, FONT_BODY, prepareIcons, fr, usd, pct, makeKit } = require("./lib");

const ROOT = path.join(__dirname, "..");
const ILL = (n) => path.join(ROOT, "assets", "illustrations", n + ".png");
const OUT_RAW = path.join(ROOT, "output", "_raw.pptx");

// Ordre des diapositives (sert à calculer les cibles des liens internes)
const ORDER = [
  "cover", "menu", "objectif", "competences", "diagnostic",
  "notions", "separer", "parcours", "journal",
  "couts", "coutreel", "prix", "erreursprix", "seuil", "quiz1",
  "argent100", "encaisse", "enveloppes", "repartition", "remuneration", "quiz2",
  "charges", "budget", "tresorerie", "cloture", "quiz3",
  "stockargent", "fichestock", "dormants", "fournisseurs",
  "cycle", "livraisons", "retours",
  "pertes", "risques", "urgence",
  "kpis", "dashboard", "croissance", "decision", "erreurscroissance",
  "routine", "casenonce", "cascorrection", "miroir", "final",
];
const idx = (k) => { const i = ORDER.indexOf(k); if (i < 0) throw new Error("slide inconnue " + k); return i + 1; };

const MODS = {
  1: { t: "MODULE 1 · COMPRENDRE LA GESTION FINANCIÈRE", first: "objectif", ex: "diagnostic" },
  2: { t: "MODULE 2 · COMPRENDRE TON ARGENT", first: "notions", ex: "journal" },
  3: { t: "MODULE 3 · MAÎTRISER TES COÛTS ET FIXER LES BONS PRIX", first: "couts", ex: "quiz1" },
  4: { t: "MODULE 4 · RÉPARTIR TON ARGENT ET TES BÉNÉFICES", first: "argent100", ex: "quiz2" },
  5: { t: "MODULE 5 · MAÎTRISER LES CHARGES ET LA TRÉSORERIE", first: "charges", ex: "quiz3" },
  6: { t: "MODULE 6 · GÉRER LES STOCKS ET LES FOURNISSEURS", first: "stockargent", ex: "dormants" },
  7: { t: "MODULE 7 · GÉRER LES COMMANDES ET LES LIVRAISONS", first: "cycle", ex: "retours" },
  8: { t: "MODULE 8 · IDENTIFIER ET LIMITER LES PERTES ET LES RISQUES", first: "pertes", ex: "pertes" },
  9: { t: "MODULE 9 · MESURER ET FAIRE GRANDIR TON BUSINESS", first: "kpis", ex: "decision" },
  10: { t: "MODULE 10 · TRANSFORMER LES INTENTIONS EN HABITUDES", first: "routine", ex: "casenonce" },
};

// Icônes utilisées (nom Lucide, couleur)
const W = COL.white, N = COL.navy, R = COL.red, B = COL.black, G = COL.g4;
const ICONS = [];
["ShoppingBag", "Shirt", "Package", "Truck", "Wallet", "Banknote", "Coins", "PiggyBank", "TrendingUp", "ShieldCheck", "Receipt",
  "Calculator", "ClipboardList", "Boxes", "Store", "Smartphone", "CalendarDays", "TriangleAlert", "Check", "X", "House", "PencilLine",
  "Target", "Gauge", "Users", "RefreshCw", "Search", "Lightbulb", "Lock", "HandCoins", "Sprout", "Scale", "Tags", "Percent",
  "ChartLine", "ChartPie", "ChartColumn", "Clock", "UserCheck", "MapPin", "RotateCcw", "Wifi", "Megaphone", "BadgeCheck", "Handshake",
  "FileText", "ListChecks", "Sun", "CalendarRange", "CalendarCheck", "Gem", "Layers", "CircleDollarSign", "ArrowLeftRight", "Zap",
  "MousePointerClick", "CircleHelp", "Sparkles", "Landmark", "Ban", "Eye", "Hourglass", "PackageOpen", "PackageCheck", "Archive",
  "Undo2", "ShieldAlert", "Building2", "Heart", "Rocket", "CreditCard", "ThumbsUp", "CircleCheck", "CircleX", "Footprints",
  "ArrowRight", "Navigation", "BookOpen", "Star", "Flame", "Scissors", "Gift", "GraduationCap"].forEach(n => {
  [W, N, R, B, G].forEach(c => ICONS.push([n, c]));
});

async function build() {
  await prepareIcons(ICONS);
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13,33 × 7,5 pouces (16:9)
  pres.author = "Équipe d'accompagnement — formation Billy";
  pres.company = "Formation personnalisée";
  pres.title = "Prends le contrôle de ton argent ! — Gestion financière d'un business de mode";
  pres.subject = "Formation en gestion financière et développement commercial";
  pres.theme = { headFontFace: FONT_HEAD, bodyFontFace: FONT_BODY };

  const state = { idx, anims: {} };
  const K = makeKit(pres, state);
  const { T, box, card, icon, iconCircle, kicker, navButton, footerNav, table, S } = K;

  const footer = (dark) => ({ text: { text: "Billy · Prends le contrôle de ton argent", options: { x: 0.6, y: 7.02, w: 6, h: 0.26, fontSize: 9, color: dark ? COL.navyPale : COL.g4, fontFace: FONT_BODY, margin: 0 } } });
  const titlePh = (dark) => ({ placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.6, w: 12.13, h: 0.8, fontSize: 26, color: dark ? COL.white : COL.navy, fontFace: FONT_HEAD, valign: "top", margin: 0 }, text: "" } });
  pres.defineSlideMaster({ title: "CONTENU_CLAIR", background: { color: COL.white }, objects: [footer(false), titlePh(false)], slideNumber: { x: 12.38, y: 7.02, w: 0.35, h: 0.26, fontSize: 9, color: COL.g4, align: "right", fontFace: FONT_BODY } });
  pres.defineSlideMaster({ title: "CONTENU_SOMBRE", background: { color: COL.navy }, objects: [footer(true), titlePh(true)], slideNumber: { x: 12.38, y: 7.02, w: 0.35, h: 0.26, fontSize: 9, color: COL.navyPale, align: "right", fontFace: FONT_BODY } });
  pres.defineSlideMaster({ title: "COUVERTURE", background: { color: COL.navy }, objects: [] });

  let count = 0;
  let curMod = 0;
  let curSection = null;
  function newSlide(key, mod, opts = {}) {
    count++;
    if (ORDER[count - 1] !== key) throw new Error(`Ordre incohérent : ${key} en position ${count}`);
    const sec = (t) => { curSection = t; pres.addSection({ title: t }); };
    if (mod && mod !== curMod) { curMod = mod; sec(`Module ${mod} · ${MODS[mod].t.split("· ")[1].toLowerCase().replace(/^./, c => c.toUpperCase())}`); }
    if (!mod && count === 1) sec("Ouverture et menu");
    if (key === "final") sec("Conclusion");
    const sl = pres.addSlide({ masterName: opts.master || (opts.dark ? "CONTENU_SOMBRE" : "CONTENU_CLAIR"), sectionTitle: curSection });
    if (opts.title) sl.addText(opts.title, { placeholder: "title" });
    if (mod) kicker(sl, MODS[mod].t, opts.dark);
    if (!opts.noNav) footerNav(sl, mod ? MODS[mod] : null, opts.dark || opts.master === "COUVERTURE");
    return sl;
  }
  const anim = (key) => (state.anims[idx(key)] = state.anims[idx(key)] || { triggers: [], main: [] });
  const quote = (sl, text, x, y, w, h, o = {}) => card(sl, [{ text: "« ", options: { color: COL.red, bold: true } }, { text, options: { italic: true } }, { text: " »", options: { color: COL.red, bold: true } }],
    Object.assign({ x, y, w, h, fill: { color: COL.navyTint }, fontSize: 15, color: COL.navy, valign: "middle", margin: [0.1, 0.3, 0.1, 0.3] }, o));
  const takeaway = (sl, label, text, x, y, w, h, o = {}) => card(sl, [{ text: label + "  ", options: { bold: true, color: o.labelColor || COL.red, fontFace: FONT_HEAD } }, { text }],
    Object.assign({ x, y, w, h, fill: { color: COL.redTint }, fontSize: 13, valign: "middle", margin: [0.08, 0.2, 0.08, 0.2] }, o));

  // ============ 1. COUVERTURE ============
  {
    const sl = newSlide("cover", 0, { master: "COUVERTURE", noNav: true });
    box(sl, { x: 6.35, y: 0, w: 6.98, h: 7.5, fill: { color: "0C1C2E" }, rectRadius: 0 });
    sl.addImage({ path: ILL("cover_scene"), x: 6.55, y: 1.35, w: 6.5, h: 6.5 * 1736 / 2256, objectName: "illustration_couverture", altText: "Illustration isométrique d'une boutique de mode avec portant, colis, sacs et graphique de croissance" });
    T(sl, "FORMATION PERSONNALISÉE · GESTION FINANCIÈRE & DÉVELOPPEMENT COMMERCIAL", { x: 0.7, y: 0.75, w: 5.6, h: 0.5, fontSize: 11, bold: true, color: COL.redPale, charSpacing: 1.5, fontFace: FONT_HEAD });
    T(sl, "PRENDS LE CONTRÔLE DE TON ARGENT !", { x: 0.7, y: 1.55, w: 5.6, h: 2.6, fontSize: 44, color: COL.white, fontFace: FONT_HEAD, bold: true, valign: "top", lineSpacingMultiple: 0.95 });
    T(sl, "Les clés pour mieux gérer, protéger et faire grandir ton business.", { x: 0.7, y: 4.25, w: 5.4, h: 0.9, fontSize: 18, color: COL.navyPale });
    box(sl, { x: 0.7, y: 5.35, w: 0.08, h: 0.95, fill: { color: COL.red }, rectRadius: 0, objectName: "repere" });
    T(sl, [{ text: "Préparée pour Billy", options: { bold: true, color: COL.white, breakLine: true } }, { text: "Vente et livraison de vêtements et d'accessoires de mode", options: { color: COL.navyPale } }], { x: 0.95, y: 5.35, w: 5.2, h: 0.95, fontSize: 13, valign: "middle" });
    navButton(sl, "Commencer la formation  →", idx("menu"), 0.7, 6.55, 3.0, { h: 0.45, fill: COL.red, line: COL.red, color: COL.white, fontSize: 12 });
    sl.addNotes(`OUVERTURE (2 min)
Objectif : poser le ton. Cette formation n'est pas un cours de comptabilité : c'est un accompagnement pour que Billy pilote son argent comme une vraie gestionnaire.
À dire : « Billy, tu sais déjà vendre. Aujourd'hui, on va apprendre à garder, protéger et faire grandir ce que tu gagnes. »
Navigation : le bouton « Commencer la formation » mène au menu général. Sur chaque diapositive, le bouton « Menu » ramène au sommaire et le bouton rouge « Exercice » ouvre l'exercice du module.
Hypothèse de travail : petit commerce de mode à Kinshasa (RDC), transactions en USD et en CDF, espèces et mobile money. Toutes les données chiffrées sont des exemples pédagogiques à remplacer par les vrais chiffres de Billy.`);
  }

  // ============ 2. MENU GÉNÉRAL ============
  {
    const sl = newSlide("menu", 0, { title: "Ton parcours : 10 modules pour piloter ton business" });
    kicker(sl, "MENU GÉNÉRAL · CLIQUE SUR UN MODULE OU UN EXERCICE");
    const mods = [
      ["Comprendre la gestion financière", "Vendre ≠ gagner", "Target"],
      ["Comprendre ton argent", "CA, charges, bénéfice, trésorerie", "Wallet"],
      ["Coûts et prix de vente", "Coût réel, marge, seuil", "Calculator"],
      ["Répartir ton argent", "Enveloppes et rémunération", "HandCoins"],
      ["Charges et trésorerie", "Budget, prévision, clôture", "ChartLine"],
      ["Stocks et fournisseurs", "Rotation, fiches, achats", "Boxes"],
      ["Commandes et livraisons", "Cycle, retours, échanges", "Truck"],
      ["Pertes et risques", "Fuites, risques, réserve", "ShieldCheck"],
      ["Mesurer et grandir", "Indicateurs, tableau de bord", "TrendingUp"],
      ["Routines et cas pratique", "Habitudes, étude de cas", "CalendarCheck"],
    ];
    mods.forEach(([t, sub, ic], i) => {
      const col = i < 5 ? 0 : 1, row = i % 5;
      const x = 0.6 + col * 3.92, y = 1.6 + row * 1.02;
      const tgt = idx(MODS[i + 1].first);
      const nm = `nav_${tgt}_m${i}`;
      card(sl, [{ text: `MODULE ${i + 1}`, options: { fontSize: 9.5, bold: true, color: COL.red, charSpacing: 1, breakLine: true } }, { text: t, options: { fontSize: 13.5, bold: true, color: COL.navy, fontFace: FONT_HEAD, breakLine: true } }, { text: sub, options: { fontSize: 10.5, color: COL.g5 } }],
        { x, y, w: 3.77, h: 0.9, fill: { color: COL.g1 }, margin: [0.06, 0.1, 0.06, 0.85], valign: "middle", objectName: nm });
      sl.addShape(S.OVAL, { x: x + 0.15, y: y + 0.17, w: 0.56, h: 0.56, fill: { color: i % 2 ? COL.red : COL.navy }, line: { type: "none" }, objectName: `nav_${tgt}_mc${i}` });
      icon(sl, ic, x + 0.285, y + 0.305, 0.29, COL.white, `nav_${tgt}_mi${i}`);
    });
    box(sl, { x: 8.6, y: 1.6, w: 4.13, h: 4.98, fill: { color: COL.navy }, objectName: "panneau_exercices" });
    T(sl, "EXERCICES & QUIZ", { x: 8.85, y: 1.78, w: 3.6, h: 0.3, fontSize: 11, bold: true, color: COL.redPale, charSpacing: 1.5, fontFace: FONT_HEAD });
    T(sl, "Accès direct aux mises en pratique", { x: 8.85, y: 2.08, w: 3.7, h: 0.35, fontSize: 14, color: COL.white, fontFace: FONT_HEAD });
    const ex = [["Diagnostic : la vente de 100 USD", "diagnostic"], ["Quiz 1 : le taux de marque", "quiz1"], ["Que devient ton argent ? (interactif)", "argent100"],
      ["Quiz 2 : 200 USD de recettes", "quiz2"], ["Quiz 3 : bénéfice ou trésorerie ?", "quiz3"], ["Décision : le lot de sacs", "decision"], ["Étude de cas complète", "casenonce"]];
    ex.forEach(([t, k], i) => {
      const tgt = idx(k);
      card(sl, [{ text: t, options: { color: COL.white } }, { text: `   p. ${tgt}`, options: { color: COL.navyPale, fontSize: 10 } }], { x: 8.85, y: 2.6 + i * 0.55, w: 3.63, h: 0.45, fill: { color: COL.navyLight }, fontSize: 12, valign: "middle", margin: [0, 0.1, 0, 0.45], objectName: `nav_${tgt}_e${i}` });
      icon(sl, i === 0 || i === 6 ? "PencilLine" : i === 2 || i === 5 ? "MousePointerClick" : "CircleHelp", 8.97, 2.6 + i * 0.55 + 0.1, 0.25, COL.white, `nav_${tgt}_ei${i}`);
    });
    sl.addNotes(`MENU GÉNÉRAL — mode d'emploi pour l'accompagnateur.
Chaque carte de module est un lien cliquable (en mode Diaporama) vers la première diapositive du module. Le panneau de droite donne un accès direct aux 7 mises en pratique : diagnostic, 3 quiz, diapositive interactive « Que devient ton argent ? », décision d'achat et étude de cas.
Conseil pédagogique : faire un module par séance de 45 à 60 minutes, en terminant toujours par l'exercice du module. Revenir à ce menu à la fin de chaque séance pour montrer le chemin parcouru.
Les 10 compétences visées (diapositive suivante) correspondent aux questions que Billy doit pouvoir résoudre seule à la fin : combien rapporte réellement l'activité, quel est le vrai coût d'un article, combien réserver au stock, combien se verser, comment anticiper les mois faibles, comment financer la croissance.`);
  }

  // ============ 3. OBJECTIF ============
  {
    const sl = newSlide("objectif", 1, { title: "Vendre beaucoup ne veut pas dire gagner beaucoup" });
    const steps = [
      ["Beaucoup de commandes", "Le téléphone sonne… mais combien en reste-t-il ?", "Smartphone", COL.g3, COL.black],
      ["Beaucoup d'encaissements", "L'argent entre, mais une partie appartient déjà au fournisseur.", "Banknote", COL.navyPale, COL.navy],
      ["Un vrai bénéfice", "Ce qui reste après TOUS les coûts et charges.", "Calculator", COL.navyMid, COL.white],
      ["Assez de liquidités", "De l'argent disponible au bon moment pour payer.", "Wallet", COL.navy, COL.white],
      ["Une entreprise solide", "Réserves, stock sain, croissance maîtrisée.", "Landmark", COL.red, COL.white],
    ];
    steps.forEach(([t, d, ic, bg, fg], i) => {
      const x = 0.6 + i * 2.45, h = 1.75 + i * 0.4, y = 5.55 - h;
      card(sl, [{ text: `NIVEAU ${i + 1}`, options: { fontSize: 9.5, bold: true, charSpacing: 1, color: fg === COL.white ? COL.navyPale : COL.g5, breakLine: true } }, { text: t, options: { fontSize: 15, bold: true, fontFace: FONT_HEAD, breakLine: true } }, { text: d, options: { fontSize: 11.5 } }],
        { x, y, w: 2.3, h, fill: { color: bg }, color: fg, margin: [0.15, 0.14, 0.1, 0.14], rectRadius: 0.06 });
      iconCircle(sl, ic, x + 0.05, y - 0.72, 0.6, i === 4 ? COL.red : COL.navy, COL.white);
    });
    quote(sl, "Le succès de ton business ne se mesure pas uniquement à ce que tu vends, mais aussi à ce que tu conserves et à ce que tu construis.", 0.6, 5.8, 12.13, 0.85, { fontSize: 15 });
    sl.addNotes(`OBJECTIF PÉDAGOGIQUE : faire comprendre que le volume de ventes n'est que le premier niveau de la réussite.
Explication : on lit l'escalier de gauche à droite.
1. Commandes : c'est l'activité, pas encore de l'argent.
2. Encaissements : l'argent est entré, mais il n'est pas tout à toi (fournisseur, transport, livreur, internet…).
3. Bénéfice : ce qui reste après TOUS les coûts. C'est un calcul.
4. Liquidités (trésorerie) : avoir l'argent au bon moment. On peut être rentable et manquer d'argent si tout est dans le stock ou dans des ventes à crédit.
5. Entreprise solide : réserves, stock qui tourne, croissance financée sans se mettre en danger.
Exemple Billy : 60 sacs vendus à 25 USD = 1 500 USD encaissés, mais seulement 420 USD d'excédent après coûts et charges (voir module 3).
Question à poser : « À quel niveau penses-tu être aujourd'hui ? Qu'est-ce qui t'empêche de monter d'une marche ? »
Bonne pratique : mesurer chaque niveau. Mauvaise pratique : juger sa réussite au nombre de messages reçus ou à l'argent présent dans la caisse un jour donné.
Message : « Ton chiffre d'affaires te montre combien tu vends. Ta gestion financière te montre ce que tu construis. »`);
  }

  // ============ 4. COMPÉTENCES ============
  {
    const sl = newSlide("competences", 1, { title: "Ce que tu vas maîtriser, Billy" });
    const c = [
      ["Comprendre tes recettes", "Savoir d'où vient chaque dollar", "Banknote"], ["Calculer tes coûts", "Le vrai coût de chaque article", "Calculator"],
      ["Fixer tes prix", "Couvrir les coûts et rester attractive", "Tags"], ["Gérer tes dépenses", "Chaque dépense justifiée", "Receipt"],
      ["Organiser ton stock", "Ni trop, ni trop peu", "Boxes"], ["Maîtriser ta trésorerie", "L'argent au bon moment", "Wallet"],
      ["Réduire les pertes", "Fermer les petites fuites", "ShieldAlert"], ["Sécuriser l'activité", "Réserve et prévention", "ShieldCheck"],
      ["Réinvestir intelligemment", "Chaque dollar a une mission", "Sprout"], ["Faire croître ton commerce", "Grandir sans se fragiliser", "TrendingUp"],
    ];
    c.forEach(([t, d, ic], i) => {
      const col = i % 5, row = Math.floor(i / 5);
      const x = 0.6 + col * 2.46, y = 1.65 + row * 2.3;
      box(sl, { x, y, w: 2.3, h: 2.1, fill: { color: row ? COL.white : COL.g1 }, line: row ? { color: COL.g2, width: 1 } : { type: "none" } });
      iconCircle(sl, ic, x + 0.2, y + 0.22, 0.7, i % 3 === 2 ? COL.red : COL.navy, COL.white);
      T(sl, `${String(i + 1).padStart(2, "0")}`, { x: x + 1.5, y: y + 0.25, w: 0.6, h: 0.4, fontSize: 20, bold: true, color: COL.g3, align: "right", fontFace: FONT_HEAD });
      T(sl, t, { x: x + 0.2, y: y + 1.05, w: 1.95, h: 0.5, fontSize: 14, bold: true, color: COL.navy, fontFace: FONT_HEAD });
      T(sl, d, { x: x + 0.2, y: y + 1.55, w: 1.95, h: 0.45, fontSize: 11, color: COL.g5 });
    });
    takeaway(sl, "OBJECTIF", "Passer d'une gestion approximative à une gestion organisée, disciplinée, mesurable et orientée vers la croissance.", 0.6, 6.3, 12.13, 0.5, { fill: { color: COL.navyTint }, labelColor: COL.navy, color: COL.navy });
    sl.addNotes(`Présenter les 10 compétences comme un contrat de formation. Demander à Billy de noter de 1 à 5 son niveau actuel pour chacune ; on refera l'exercice à la fin (diapositive « Grand miroir »).
Lien avec ses questions concrètes : « Combien mon activité rapporte-t-elle réellement ? » (compétences 1-2), « Comment fixer mes prix ? » (3), « Combien réserver au stock ? » (5-6), « Combien puis-je prendre pour moi ? » (module 4), « Comment anticiper les mois faibles ? » (6-8), « Comment financer la croissance ? » (9-10).`);
  }

  // ============ 5. DIAGNOSTIC (interactif) ============
  {
    const sl = newSlide("diagnostic", 1, { title: "Diagnostic : Billy vient d'encaisser 100 USD" });
    sl.addImage({ path: ILL("billet_100"), x: 0.6, y: 1.6, w: 3.6, h: 3.6 * 872 / 1916, objectName: "billet", altText: "Billet stylisé de 100 USD encaissé" });
    T(sl, "Une cliente vient de payer une robe et un sac : 100 USD arrivent sur ton compte mobile money.", { x: 0.6, y: 3.4, w: 3.6, h: 0.85, fontSize: 13 });
    T(sl, [{ text: "Réponds à voix haute avant de cliquer : ", options: { bold: true } }, { text: "oui, non ou ça dépend ?" }], { x: 0.6, y: 4.3, w: 3.6, h: 0.6, fontSize: 12, color: COL.g5 });
    icon(sl, "MousePointerClick", 0.6, 5.05, 0.32, COL.red);
    T(sl, "Clique sur chaque question pour révéler la réponse.", { x: 1.0, y: 5.05, w: 3.2, h: 0.45, fontSize: 11.5, color: COL.red, bold: true });
    takeaway(sl, "RETIENS", "Recette ≠ bénéfice. Les 100 USD traversent ta caisse ; seule une partie t'appartient.", 0.6, 5.75, 3.6, 0.85, { fontSize: 12 });
    const qs = [
      ["Ces 100 USD t'appartiennent-ils entièrement ?", "En partie seulement.", "Une grande part rembourse le stock vendu (≈ 64 USD dans notre exemple) et une autre couvre les charges."],
      ["Peux-tu les utiliser pour toi ?", "Pas directement.", "Seulement la part prévue pour ta rémunération, calculée en fin de mois, après les coûts."],
      ["Dois-tu en garder pour racheter des articles ?", "Oui, absolument.", "Au minimum le coût d'achat des articles vendus. Sinon, ton stock fond à chaque vente."],
      ["Comment savoir ce qui est ton bénéfice ?", "Par le calcul.", "Bénéfice = ventes − coût des articles vendus − frais − charges. Il se calcule, il ne se devine pas."],
    ];
    const a = anim("diagnostic");
    qs.forEach(([q, v, e], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 4.6 + col * 4.12, y = 1.6 + row * 2.55;
      const qn = card(sl, [{ text: `QUESTION ${i + 1}`, options: { fontSize: 9.5, bold: true, color: COL.redPale, charSpacing: 1, breakLine: true } }, { text: q, options: { bold: true, fontFace: FONT_HEAD } }],
        { x, y, w: 4.0, h: 0.95, fill: { color: COL.navy }, color: COL.white, fontSize: 13.5, valign: "middle", objectName: `trig_q${i}` });
      const an = card(sl, [{ text: v + " ", options: { bold: true, color: COL.red, fontFace: FONT_HEAD, breakLine: true } }, { text: e }],
        { x, y: y + 1.05, w: 4.0, h: 1.3, fill: { color: COL.g1 }, fontSize: 12, objectName: `rev_a${i}` });
      a.triggers.push({ trigger: [qn], show: [an], effect: "fade" });
    });
    sl.addNotes(`MISE EN SITUATION INTERACTIVE (diaporama) : chaque carte bleue « Question » est un déclencheur. Un clic sur la question fait apparaître sa réponse en dessous (animation d'apparition en fondu). Dans le PDF, toutes les réponses sont visibles.
Déroulé : lire la situation, laisser Billy répondre « oui / non / ça dépend » à chaque question AVANT de cliquer.
Réponses détaillées :
1. Non, pas entièrement. Dans l'exemple du mois type (sacs achetés 12 USD, revenus à 16 USD tous frais compris, vendus 25 USD), 64 % de chaque vente sert à remplacer l'article et payer ses frais directs, 8 % à couvrir les charges fixes. Le reste (28 %) seulement est l'excédent à répartir.
2. Elle peut utiliser la partie qui correspond à sa rémunération prévue, une fois les coûts couverts. Prendre directement dans la recette, c'est se payer avec l'argent du fournisseur.
3. Oui : si elle vend un sac revenu à 16 USD et ne remet pas ces 16 USD de côté, elle ne pourra pas racheter le sac suivant.
4. Le bénéfice se calcule : Ventes − coût d'achat des articles vendus − frais de transport, d'emballage, de paiement et de livraison − charges de fonctionnement.
Message clé : « Ne confonds jamais l'argent qui traverse tes mains avec l'argent qui t'appartient réellement. »`);
  }

  // ============ 6. NOTIONS ============
  {
    const sl = newSlide("notions", 2, { title: "Les quatre notions qui changent tout" });
    const n = [
      ["Chiffre d'affaires", "Le total des ventes réalisées sur une période, encaissées ou non.", "60 sacs × 25 USD = 1 500 USD", "ShoppingBag", COL.navy],
      ["Charges", "Tout ce que tu dépenses pour faire tourner l'activité : articles vendus, livraison, internet, publicité…", "960 USD de coûts variables + 120 USD de charges fixes", "Receipt", COL.navyMid],
      ["Bénéfice", "Ce qui reste quand on retire des ventes tous les coûts et charges du mois.", "1 500 − 960 − 120 = 420 USD", "Calculator", COL.red],
      ["Trésorerie", "L'argent réellement disponible aujourd'hui : caisse, mobile money, compte.", "Ce que tu peux payer ce soir, sans attendre.", "Wallet", COL.black],
    ];
    n.forEach(([t, d, ex, ic, c], i) => {
      const x = 0.6 + i * 3.08;
      box(sl, { x, y: 1.6, w: 2.93, h: 2.95, fill: { color: COL.white }, line: { color: COL.g2, width: 1 }, shadow: true });
      iconCircle(sl, ic, x + 0.2, y0(1.6) + 0.2, 0.62, c, COL.white);
      T(sl, `${i + 1}. ${t}`, { x: x + 0.95, y: 1.8, w: 1.9, h: 0.6, fontSize: 15, bold: true, color: COL.navy, fontFace: FONT_HEAD, valign: "middle" });
      T(sl, d, { x: x + 0.2, y: 2.55, w: 2.55, h: 1.15, fontSize: 12 });
      card(sl, [{ text: "Chez Billy : ", options: { bold: true, color: c === COL.black ? COL.navy : c } }, { text: ex }], { x: x + 0.15, y: 3.7, w: 2.63, h: 0.7, fill: { color: COL.g1 }, fontSize: 11, margin: [0.05, 0.1, 0.05, 0.1], valign: "middle" });
    });
    // Bénéfice ≠ trésorerie
    card(sl, [{ text: "BÉNÉFICE", options: { bold: true, color: COL.red, charSpacing: 1, breakLine: true, fontFace: FONT_HEAD } }, { text: "Un calcul sur le mois : ventes − coûts − charges.", options: { breakLine: true } }, { text: "Exemple : 420 USD.", options: { bold: true } }],
      { x: 0.6, y: 4.85, w: 5.2, h: 1.75, fill: { color: COL.redTint }, fontSize: 13, valign: "middle", margin: [0.1, 0.25, 0.1, 0.25] });
    sl.addShape(S.OVAL, { x: 6.05, y: 5.3, w: 0.85, h: 0.85, fill: { color: COL.red }, line: { type: "none" } });
    T(sl, "≠", { x: 6.05, y: 5.3, w: 0.85, h: 0.85, fontSize: 34, bold: true, color: COL.white, align: "center", valign: "middle" });
    card(sl, [{ text: "TRÉSORERIE", options: { bold: true, color: COL.navy, charSpacing: 1, breakLine: true, fontFace: FONT_HEAD } }, { text: "L'argent présent aujourd'hui. Il peut n'être que de 60 USD si tu as racheté du stock, vendu à crédit ou retiré de l'argent." }],
      { x: 7.13, y: 4.85, w: 5.6, h: 1.75, fill: { color: COL.navyTint }, fontSize: 13, valign: "middle", margin: [0.1, 0.25, 0.1, 0.25] });
    sl.addNotes(`OBJECTIF : distinguer les 4 notions et surtout bénéfice / trésorerie.
1. Chiffre d'affaires (CA) : montant total des ventes, qu'elles soient payées ou non. Attention : CA ≠ encaissements. Une robe vendue à crédit le 28 est dans le CA du mois, mais l'argent n'est pas encore dans la caisse.
2. Charges : coûts directement liés aux articles (achat, transport, emballage, frais de paiement, livraison payée par Billy) + charges de fonctionnement (internet, publicité, loyer…).
3. Bénéfice : 1 500 − 960 − 120 = 420 USD dans le cas du mois type. C'est un indicateur de performance, pas une somme qui « dort » forcément dans la caisse.
4. Trésorerie : ce qui est réellement disponible maintenant (espèces + mobile money + compte bancaire).
Pourquoi bénéfice ≠ trésorerie : l'argent du bénéfice peut être parti dans un réassort plus important, dans des ventes à crédit non encaissées, ou dans des retraits personnels. Inversement, on peut avoir de l'argent en caisse (acomptes reçus, dette fournisseur pas encore payée) tout en perdant de l'argent.
Question à Billy : « Si tu fais 420 USD de bénéfice mais qu'il ne reste que 60 USD sur ton mobile money, où est passé l'argent ? » (on y reviendra au quiz 3).
Message : « Ton stock est un investissement, ta trésorerie est ton oxygène et ton bénéfice est un indicateur de performance. »`);
  }

  // ============ 7. SÉPARER ============
  {
    const sl = newSlide("separer", 2, { title: "Sépare l'argent du business de ton argent personnel" });
    T(sl, "6 poches distinctes", { x: 0.6, y: 1.6, w: 3.8, h: 0.35, fontSize: 15, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    const p = [["Activité", "Store"], ["Personnel", "Heart"], ["Réassort", "Package"], ["Charges", "Receipt"], ["Imprévus", "ShieldCheck"], ["Croissance", "Sprout"]];
    p.forEach(([t, ic], i) => {
      const x = 0.6 + (i % 2) * 1.92, y = 2.05 + Math.floor(i / 2) * 1.12;
      box(sl, { x, y, w: 1.8, h: 1.0, fill: { color: i === 1 ? COL.redTint : COL.navyTint } });
      icon(sl, ic, x + 0.15, y + 0.3, 0.4, i === 1 ? COL.red : COL.navy);
      T(sl, t, { x: x + 0.65, y: y + 0.2, w: 1.1, h: 0.6, fontSize: 13, bold: true, color: i === 1 ? COL.red : COL.navy, valign: "middle" });
    });
    T(sl, "Bonnes pratiques", { x: 4.65, y: 1.6, w: 4.0, h: 0.35, fontSize: 15, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    const bp = ["Un compte ou un portefeuille mobile money dédié à l'activité", "Une caisse professionnelle distincte de ton porte-monnaie", "Aucun prélèvement personnel non enregistré", "Une rémunération personnelle fixée à l'avance", "Chaque retrait noté : date, montant, motif"];
    bp.forEach((t, i) => {
      const y = 2.05 + i * 0.68;
      iconCircle(sl, "Check", 4.65, y + 0.06, 0.4, COL.navy, COL.white);
      T(sl, t, { x: 5.2, y, w: 3.5, h: 0.6, fontSize: 12.5, valign: "middle" });
    });
    box(sl, { x: 9.0, y: 1.6, w: 3.73, h: 3.95, fill: { color: COL.redTint } });
    iconCircle(sl, "TriangleAlert", 9.2, 1.8, 0.55, COL.red, COL.white);
    T(sl, "Si tu mélanges…", { x: 9.9, y: 1.8, w: 2.7, h: 0.55, fontSize: 15, bold: true, color: COL.red, valign: "middle", fontFace: FONT_HEAD });
    T(sl, [
      { text: "Tu ne sais plus si tu gagnes de l'argent.", options: { bullet: true, breakLine: true } },
      { text: "Tu dépenses l'argent du stock sans t'en rendre compte.", options: { bullet: true, breakLine: true } },
      { text: "Impossible de fixer une rémunération juste.", options: { bullet: true, breakLine: true } },
      { text: "Les petites fuites deviennent invisibles.", options: { bullet: true, breakLine: true } },
      { text: "Aucun banquier ni partenaire ne peut te suivre.", options: { bullet: true } },
    ], { x: 9.2, y: 2.5, w: 3.35, h: 2.95, fontSize: 12.5, paraSpaceAfter: 6 });
    quote(sl, "Ne confonds jamais l'argent qui traverse tes mains avec l'argent qui t'appartient réellement.", 0.6, 5.8, 12.13, 0.8);
    sl.addNotes(`OBJECTIF : que Billy sépare physiquement et mentalement l'argent du business et le sien.
Explication simple : le business est comme une cliente à part entière. Billy en est la gérante ; elle reçoit un salaire, elle ne se sert pas dans la caisse.
Mise en pratique immédiate (hypothèse modifiable) : 1 numéro mobile money réservé aux encaissements clients ; 1 boîte ou pochette « caisse » pour les espèces ; des « poches » (sous-comptes, enveloppes physiques ou portefeuilles séparés) pour réassort, charges, imprévus, croissance ; le portefeuille personnel ne reçoit que la rémunération décidée.
Exemple : Billy prend 10 USD dans la caisse pour un repas de famille sans le noter. Le soir, la caisse ne correspond plus aux ventes ; en fin de mois, elle croit avoir gagné 420 USD alors que 60 USD sont déjà partis en petits retraits.
Bonne pratique : tout retrait personnel est écrit dans le journal de caisse avec la mention « Retrait personnel Billy ».
Mauvaise pratique : payer le loyer de la maison avec l'enveloppe stock « en attendant ».
Exercice : lister avec Billy tous les moyens de paiement qu'elle utilise aujourd'hui et décider lequel devient le compte « Activité ».`);
  }

  // ============ 8. PARCOURS DE L'ARGENT ============
  {
    const sl = newSlide("parcours", 2, { title: "Le parcours de ton argent : chaque étape se contrôle" });
    const st = [
      ["Approvision-nement", "Bon prix, bonne quantité, facture gardée", "Truck"], ["Stock", "Chaque article entré est noté (taille, couleur)", "Boxes"],
      ["Vente", "Prix correct, remise justifiée", "ShoppingBag"], ["Encaissement", "Paiement vu sur le compte, pas sur une capture", "Smartphone"],
      ["Couverture des coûts", "Remettre de côté le coût des articles vendus", "Package"], ["Charges", "Payer ce qui est prévu au budget", "Receipt"],
      ["Résultat", "Calculer ce qui reste vraiment", "Calculator"], ["Répartition", "Donner une mission à chaque dollar", "HandCoins"],
      ["Réinvestis-sement", "Investir selon les ventes, pas les envies", "Sprout"],
    ];
    st.forEach(([t, c, ic], i) => {
      const x = 0.6 + i * 1.36;
      if (i < 8) sl.addShape(S.LINE, { x: x + 0.98, y: 2.35, w: 0.72, h: 0, line: { color: COL.g3, width: 2, endArrowType: "triangle" } });
      iconCircle(sl, ic, x + 0.25, 1.95, 0.8, i >= 6 ? COL.red : COL.navy, COL.white);
      T(sl, String(i + 1), { x: x + 0.25, y: 1.62, w: 0.8, h: 0.3, fontSize: 11, bold: true, color: COL.g4, align: "center" });
      T(sl, t.replace("-", "­"), { x: x, y: 2.9, w: 1.3, h: 0.6, fontSize: 12.5, bold: true, color: COL.navy, align: "center", fontFace: FONT_HEAD });
      card(sl, c, { x: x + 0.02, y: 3.55, w: 1.26, h: 1.35, fill: { color: COL.g1 }, fontSize: 10.5, align: "center", valign: "middle", margin: [0.06, 0.06, 0.06, 0.06] });
    });
    box(sl, { x: 0.6, y: 5.15, w: 12.13, h: 0.65, fill: { color: COL.navyTint } });
    icon(sl, "RefreshCw", 0.8, 5.3, 0.35, COL.navy);
    T(sl, "Le cycle recommence : chaque tour doit laisser un peu plus d'argent dans l'activité qu'au tour précédent.", { x: 1.3, y: 5.15, w: 11.2, h: 0.65, fontSize: 14, color: COL.navy, valign: "middle" });
    quote(sl, "Chaque dollar doit avoir une mission.", 0.6, 6.0, 12.13, 0.65, { fill: { color: COL.white }, fontSize: 17, align: "center" });
    sl.addNotes(`OBJECTIF : montrer que l'argent suit un cycle et qu'une erreur à une étape se paie plus loin.
Lire le cycle avec un sac : Billy achète un lot de 20 sacs (approvisionnement) → les sacs entrent en stock → une cliente commande (vente) → le paiement arrive (encaissement) → Billy remet 16 USD de côté pour racheter le sac (couverture des coûts) → elle paie internet, publicité (charges) → en fin de mois elle calcule ce qui reste (résultat) → elle répartit (rémunération, réserve, croissance) → elle réinvestit dans un stock mieux choisi.
Contrôles clés : facture fournisseur conservée ; fiche de stock à jour ; paiement mobile money vérifié dans l'historique du compte (les fausses captures d'écran et faux SMS existent) ; enveloppe stock alimentée à chaque vente.
Question : « À quelle étape perds-tu le plus souvent le fil aujourd'hui ? »`);
  }

  // ============ 9. JOURNAL DE CAISSE (Outil 1) ============
  {
    const sl = newSlide("journal", 2, { title: "Outil 1 — Le journal de caisse quotidien" });
    const rows = [
      ["03/03", "Solde d'ouverture (espèces + mobile money)", "—", "", "", "120,00", "Espèces + MM"],
      ["03/03", "Vente robe wax M — Mme K.", "V-0141", "35,00", "", "155,00", "Mobile money"],
      ["03/03", "Vente 2 sacs cabas noirs", "V-0142", "50,00", "", "205,00", "Espèces"],
      ["03/03", "Paiement livreur (2 courses)", "L-031", "", "6,00", "199,00", "Espèces"],
      ["03/03", "Forfait internet / data", "C-012", "", "5,00", "194,00", "Mobile money"],
      ["03/03", "Achat de 10 emballages", "A-077", "", "4,00", "190,00", "Espèces"],
      ["03/03", "Retrait personnel Billy (noté !)", "P-009", "", "10,00", "180,00", "Espèces"],
      ["03/03", "Acompte commande sandales — M. B.", "V-0143", "9,00", "", "189,00", "Mobile money"],
      [{ text: "Total du jour", options: { bold: true } }, "", "", "94,00", "25,00", "189,00", ""],
    ];
    table(sl, ["Date", "Libellé", "Référence", "Entrée", "Sortie", "Solde", "Mode de paiement"], rows,
      { x: 0.6, y: 1.55, w: 12.13, colW: [0.85, 4.9, 1.1, 1.05, 1.05, 1.1, 2.08], align: ["left", "left", "left", "right", "right", "right", "left"], fontSize: 11.5, rowH: 0.35, totalRow: true });
    card(sl, [{ text: "Règle d'or", options: { bold: true, color: COL.navy, breakLine: true, fontFace: FONT_HEAD } }, { text: "Une opération = une ligne, le jour même. Une opération non enregistrée est une opération que tu risques d'oublier ou de mal contrôler." }],
      { x: 0.6, y: 5.25, w: 4.0, h: 1.4, fill: { color: COL.navyTint }, fontSize: 12 });
    card(sl, [{ text: "Le calcul", options: { bold: true, color: COL.navy, breakLine: true, fontFace: FONT_HEAD } }, { text: "Solde = solde précédent + entrée − sortie", options: { bold: true, breakLine: true } }, { text: "120 + 94 − 25 = 189 USD. Les ventes à crédit vont sur une liste « à encaisser », pas dans la caisse." }],
      { x: 4.75, y: 5.25, w: 4.0, h: 1.4, fill: { color: COL.g1 }, fontSize: 12 });
    card(sl, [{ text: "À toi, Billy", options: { bold: true, color: COL.white, breakLine: true, fontFace: FONT_HEAD } }, { text: "Reconstitue ta journée d'hier dans ce tableau : toutes les ventes, dépenses et retraits. Ton solde théorique correspond-il à ce que tu as ?" }],
      { x: 8.9, y: 5.25, w: 3.83, h: 1.4, fill: { color: COL.red }, color: COL.white, fontSize: 12 });
    sl.addNotes(`OUTIL 1 — JOURNAL DE CAISSE. Colonnes : Date | Libellé | Référence | Entrée | Sortie | Solde | Mode de paiement.
À suivre : entrées d'argent, sorties, ventes à crédit (sur une liste séparée des créances, et dans le journal seulement le jour où l'argent arrive), remboursements, frais de livraison, achats de marchandises, commissions mobile money, prélèvements personnels, pertes.
Méthode : la référence renvoie à une pièce (ticket, capture, message fournisseur, numéro de commande V-xxxx). Le solde est recalculé à chaque ligne : solde précédent + entrée − sortie. Vérification de l'exemple : 120 + 35 + 50 − 6 − 5 − 4 − 10 + 9 = 189 USD ; total entrées 94, total sorties 25.
Astuce : un journal pour les espèces et un pour le mobile money si les volumes augmentent ; le solde de chaque journal doit correspondre à ce que Billy compte (caisse) ou lit (historique mobile money).
Repère réglementaire (à faire confirmer par un professionnel) : la RDC applique le droit OHADA depuis 2012. L'Acte uniforme relatif au droit commercial général prévoit pour l'« entreprenant » la tenue au jour le jour d'un livre des recettes et des dépenses, et l'Acte uniforme relatif au droit comptable (AUDCIF, 2017) prévoit un « système minimal de trésorerie » pour les très petites entités. Ce journal en est l'esprit.
Bonne pratique : remplir le journal à chaque opération ou au plus tard lors de la clôture du soir. Mauvaise pratique : reconstituer le mois de mémoire.`);
  }

  // ============ 10. CATÉGORIES DE COÛTS ============
  {
    const sl = newSlide("couts", 3, { title: "Identifie tes différentes catégories de coûts" });
    const cols = [
      ["Coûts directs", "liés à chaque article", COL.navy, "Package", ["Prix d'achat des marchandises", "Transport d'approvisionnement", "Frais d'importation éventuels", "Emballage", "Frais de paiement (mobile money)", "Livraison payée par toi"], "Ils augmentent avec chaque vente."],
      ["Charges de fonctionnement", "pour faire tourner l'activité", COL.navyMid, "Store", ["Internet et communication", "Publicité sur les réseaux", "Loyer éventuel, électricité", "Rémunération du personnel", "Transport administratif", "Autres dépenses régulières"], "Elles tombent même sans vente."],
      ["Dépenses exceptionnelles", "et investissements", COL.black, "Zap", ["Étagère, portant, téléphone pro : investissement qui dure plusieurs années", "Réparation imprévue, perte exceptionnelle : charge exceptionnelle"], "À noter à part pour ne pas fausser ton mois."],
    ];
    cols.forEach(([t, s, c, ic, items, foot], i) => {
      const x = 0.6 + i * 4.1;
      box(sl, { x, y: 1.6, w: 3.93, h: 3.85, fill: { color: COL.white }, line: { color: COL.g2, width: 1 }, shadow: true });
      box(sl, { x, y: 1.6, w: 3.93, h: 0.95, fill: { color: c }, rectRadius: 0.08 });
      icon(sl, ic, x + 0.2, 1.85, 0.45, COL.white);
      T(sl, [{ text: t, options: { bold: true, fontSize: 15, breakLine: true, fontFace: FONT_HEAD } }, { text: s, options: { fontSize: 11 } }], { x: x + 0.8, y: 1.68, w: 3.0, h: 0.8, color: COL.white, valign: "middle" });
      T(sl, items.map((it, k) => ({ text: it, options: { bullet: { indent: 14 }, breakLine: k < items.length - 1 } })), { x: x + 0.2, y: 2.7, w: 3.55, h: 2.05, fontSize: 12.5, paraSpaceAfter: 4 });
      T(sl, foot, { x: x + 0.2, y: 4.85, w: 3.55, h: 0.45, fontSize: 11.5, italic: true, color: c === COL.black ? COL.g5 : c });
    });
    takeaway(sl, "ATTENTION", "Une dépense personnelle n'est jamais une charge du business : coiffure, repas de famille ou crédit téléphone personnel ne se cachent pas dans les charges.", 0.6, 5.7, 12.13, 0.9);
    sl.addNotes(`OBJECTIF : classer chaque dépense au bon endroit, condition pour calculer juste.
Coûts directs (ou variables) : ils existent parce qu'un article est acheté ou vendu. Si Billy vend 10 sacs de plus, ils augmentent.
Charges de fonctionnement (fixes) : elles tombent chaque mois, même si Billy ne vend rien (internet, publicité de base, loyer d'un petit espace de stockage…).
Dépenses exceptionnelles et investissements : un portant ou un téléphone professionnel n'est pas une charge du mois, c'est un investissement qui sert plusieurs années (en gestion, on étale son coût). Une réparation imprévue est une charge exceptionnelle : on la note à part pour ne pas conclure que le mois était mauvais.
Exemple : Billy achète un portant à 60 USD en mars. Si elle le met dans les charges de mars, son bénéfice de mars paraît faible ; or ce portant servira 2 ou 3 ans.
Mauvaise pratique : glisser dans les charges du business des dépenses personnelles. Cela fausse les prix (on croit que l'activité coûte plus cher) et masque la vraie rémunération.
Question : « Classe ces 5 dépenses : forfait internet, sac acheté au fournisseur, taxi pour aller chez le fournisseur, coiffure, étagère ».`);
  }

  // ============ 11. COÛT RÉEL (Outil 3) ============
  {
    const sl = newSlide("coutreel", 3, { title: "Le vrai coût d'un sac n'est pas 12 USD, c'est 16 USD" });
    const layers = [
      ["= Coût de revient unitaire", "16,00", COL.red, COL.white, 0.62],
      ["+ Livraison payée par toi", "1,00", COL.navyPale, COL.navy, 0.5],
      ["+ Frais de paiement", "0,50", COL.navyPale, COL.navy, 0.5],
      ["+ Emballage", "0,50", COL.navyPale, COL.navy, 0.5],
      ["+ Transport et acheminement", "2,00", COL.navyMid, COL.white, 0.62],
      ["Prix payé au fournisseur", "12,00", COL.navy, COL.white, 1.45],
    ];
    let y = 1.6;
    layers.forEach(([t, v, bg, fg, h], i) => {
      const inset = i === 0 ? 0 : 0.15;
      card(sl, [{ text: t, options: { bold: i === 0 || i === 5 } }], { x: 0.6 + inset, y, w: 4.4 - 2 * inset, h, fill: { color: bg }, color: fg, fontSize: i === 0 ? 15 : 13, valign: "middle", rectRadius: 0.04, margin: [0, 1.2, 0, 0.2], fontFace: i === 0 ? FONT_HEAD : FONT_BODY });
      T(sl, v + " USD", { x: 3.6 - inset, y, w: 1.25, h, fontSize: i === 0 ? 16 : 13, bold: true, color: fg, align: "right", valign: "middle" });
      y += h + 0.06;
    });
    T(sl, "Le prix d'achat est la base, pas le coût réel : chaque couche s'ajoute.", { x: 0.6, y: 6.25, w: 4.4, h: 0.45, fontSize: 11.5, italic: true, color: COL.g5 });
    T(sl, "Outil 3 — Fiche de calcul du coût de revient (lot de 20 sacs)", { x: 5.35, y: 1.6, w: 7.4, h: 0.35, fontSize: 14, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    table(sl, ["Élément", "Montant payé", "Nombre d'articles", "Par sac"], [
      ["Achat fournisseur", "240,00", "20", "12,00"], ["Transport et acheminement", "40,00", "20", "2,00"], ["Emballages", "10,00", "20", "0,50"],
      ["Frais de paiement mobile money", "10,00", "20", "0,50"], ["Livraison cliente (à chaque vente)", "1,00", "1", "1,00"], ["Coût de revient unitaire", "", "", "16,00"],
    ], { x: 5.35, y: 2.0, w: 7.38, colW: [3.0, 1.55, 1.63, 1.2], align: ["left", "right", "right", "right"], fontSize: 12, rowH: 0.37, totalRow: true });
    card(sl, [{ text: "Répartir sans compter deux fois", options: { bold: true, color: COL.navy, breakLine: true, fontFace: FONT_HEAD } }, { text: "Divise chaque frais du lot par le nombre d'articles qu'il concerne. Un frais déjà compté dans le coût de l'article ne se recompte pas dans les charges du mois.", options: {} }],
      { x: 5.35, y: 4.8, w: 3.6, h: 1.85, fill: { color: COL.navyTint }, fontSize: 12 });
    card(sl, [{ text: "Si tu oublies ces frais…", options: { bold: true, color: COL.red, breakLine: true, fontFace: FONT_HEAD } }, { text: "Tu crois qu'un sac vendu 15 USD te rapporte 3 USD. En réalité, tu perds 1 USD à chaque vente (15 − 16)." }],
      { x: 9.1, y: 4.8, w: 3.63, h: 1.85, fill: { color: COL.redTint }, fontSize: 12 });
    sl.addNotes(`NOTION ESSENTIELLE — COÛT DE REVIENT UNITAIRE.
Définition : tout ce que coûte un article jusqu'à ce qu'il soit entre les mains de la cliente, et pas seulement le prix payé au fournisseur.
Calcul pas à pas (sac) : 12,00 (achat) + 2,00 (transport et acheminement) + 0,50 (emballage) + 0,50 (frais de paiement) + 1,00 (livraison supportée par Billy) = 16,00 USD.
Répartition des frais d'un lot (Outil 3) : Billy paie 40 USD de transport pour un lot de 20 sacs → 40 ÷ 20 = 2 USD par sac. Même logique pour l'emballage (10 ÷ 20 = 0,50) et les frais de paiement du fournisseur (10 ÷ 20 = 0,50). La livraison cliente est payée à chaque vente : 1 USD par sac.
Si un lot mélange plusieurs articles (sacs + robes), répartir le transport au prorata du nombre d'articles ou de leur valeur d'achat — et s'y tenir.
Ne pas compter deux fois : si le transport est déjà dans le coût de revient du sac, il ne doit pas réapparaître dans les « charges de fonctionnement » du mois.
Taux de change : si le fournisseur est payé en USD et la cliente en CDF, convertir au taux réellement obtenu le jour de l'achat (taux illustratif utilisé dans cette formation : 2 800 CDF pour 1 USD, à remplacer par le taux du jour publié par la Banque Centrale du Congo ou celui obtenu auprès du changeur).
Exercice : calculer avec Billy le coût de revient d'une robe : achat 18, transport 2,50, emballage 0,50, frais de paiement 0,60, livraison 1,40 → 23,00 USD.`);
  }

  // ============ 12. PRIX DE VENTE (Outil 4) ============
  {
    const sl = newSlide("prix", 3, { title: "Fixer ton prix : coûts, marge et marché" });
    const f = [
      ["Prix de vente = Coût de revient + Marge", "25 = 16 + 9", "La marge est ce que tu gagnes sur l'article avant tes charges fixes."],
      ["Taux de marque = Marge ÷ Prix de vente", "9 ÷ 25 = 36 %", "La part du prix qui te reste : sur 25 USD encaissés, 9 sont à toi."],
      ["Taux de marge = Marge ÷ Coût de revient", "9 ÷ 16 = 56,25 %", "Ce que tu ajoutes au coût. Même 9 USD, autre façon de mesurer."],
      ["Prix visé = Coût ÷ (1 − taux de marque visé)", "16 ÷ 0,60 = 26,67 → 27 USD", "Pour garder 40 % du prix : 27 USD (marge 11 USD = 40,7 %)."],
    ];
    f.forEach(([form, ex, d], i) => {
      const y = 1.6 + i * 1.25;
      box(sl, { x: 0.6, y, w: 5.65, h: 1.13, fill: { color: i % 2 ? COL.white : COL.g1 }, line: i % 2 ? { color: COL.g2, width: 1 } : { type: "none" } });
      T(sl, String(i + 1), { x: 0.75, y: y + 0.12, w: 0.4, h: 0.45, fontSize: 22, bold: true, color: COL.red, fontFace: FONT_HEAD });
      T(sl, form, { x: 1.2, y: y + 0.1, w: 4.95, h: 0.35, fontSize: 13, bold: true, color: COL.navy, fontFace: FONT_HEAD });
      T(sl, ex, { x: 1.2, y: y + 0.45, w: 4.95, h: 0.3, fontSize: 13, bold: true, color: COL.red });
      T(sl, d, { x: 1.2, y: y + 0.76, w: 4.95, h: 0.32, fontSize: 11, color: COL.g5 });
    });
    T(sl, "Outil 4 — Tableau de fixation des prix", { x: 6.55, y: 1.6, w: 6.2, h: 0.35, fontSize: 14, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    table(sl, ["Article", "Coût de revient", "Prix de vente", "Marge", "Taux de marque", "Taux de marge", "Prix plancher"], [
      ["Sac cabas", "16,00", "25,00", "9,00", "36,0 %", "56,3 %", "16,00"],
      ["Robe wax", "23,00", "35,00", "12,00", "34,3 %", "52,2 %", "23,00"],
      ["Sandales", "11,00", "18,00", "7,00", "38,9 %", "63,6 %", "11,00"],
    ], { x: 6.55, y: 2.0, w: 6.18, colW: [1.1, 0.9, 0.82, 0.72, 0.9, 0.9, 0.84], align: ["left", "right", "right", "right", "right", "right", "right"], fontSize: 11.5, headSize: 10, rowH: 0.46 });
    const cards3 = [["Prix du marché", "Compare 3 vendeuses comparables avant de fixer ton prix.", "Search"], ["Positionnement", "Qualité, service et livraison justifient un prix plus élevé.", "Target"], ["Prix psychologique", "27 plutôt que 26,67 ; 25 plutôt que 24,30.", "Tags"]];
    cards3.forEach(([t, d, ic], i) => {
      const x = 6.55 + i * 2.1;
      box(sl, { x, y: 4.05, w: 1.98, h: 1.55, fill: { color: COL.navyTint } });
      icon(sl, ic, x + 0.15, 4.18, 0.35, COL.navy);
      T(sl, t, { x: x + 0.15, y: 4.58, w: 1.75, h: 0.3, fontSize: 12.5, bold: true, color: COL.navy, fontFace: FONT_HEAD });
      T(sl, d, { x: x + 0.15, y: 4.9, w: 1.75, h: 0.68, fontSize: 10.5 });
    });
    takeaway(sl, "PRIX PLANCHER", "Ne jamais vendre sous le coût de revient : en dessous, chaque vente te coûte de l'argent.", 6.55, 5.8, 6.18, 0.85, { fontSize: 12 });
    sl.addNotes(`OBJECTIF : savoir construire un prix et ne plus confondre taux de marge et taux de marque.
Définitions :
• Coût de revient : tout ce que coûte l'article (16 USD pour le sac).
• Marge (ici marge sur coût variable de l'article) : prix de vente − coût de revient = 25 − 16 = 9 USD.
• Taux de marque : marge ÷ prix de vente × 100 = 9 ÷ 25 × 100 = 36 %. Il répond à : « sur ce que j'encaisse, combien me reste-t-il ? »
• Taux de marge : marge ÷ coût de revient × 100 = 9 ÷ 16 × 100 = 56,25 %. Il répond à : « de combien ai-je augmenté mon coût ? »
• Coefficient multiplicateur : prix ÷ coût = 25 ÷ 16 = 1,5625.
Les deux taux décrivent la même marge de 9 USD : le taux de marque est toujours plus petit que le taux de marge. Confusion fréquente : vouloir « 50 % de marge » et calculer 16 × 1,5 = 24 USD → taux de marque réel = 8 ÷ 24 = 33,3 % seulement.
Partir d'un taux de marque visé : Prix = coût ÷ (1 − taux). Pour 40 % : 16 ÷ 0,60 = 26,67, arrondi au prix psychologique de 27 USD → marge 11 USD, taux de marque 11 ÷ 27 = 40,7 %.
Tableau (Outil 4) : robe 35 − 23 = 12 ; 12 ÷ 35 = 34,3 % ; 12 ÷ 23 = 52,2 %. Sandales 18 − 11 = 7 ; 7 ÷ 18 = 38,9 % ; 7 ÷ 11 = 63,6 %.
Prix plancher : le coût de revient. Une promotion ne descend jamais en dessous (sauf liquidation consciente d'un stock dormant, voir module 6).
Positionnement : Billy peut vendre plus cher qu'une concurrente si elle offre conseils, photos soignées, livraison rapide et échanges faciles. Le prix du marché est une information, pas une règle.`);
  }

  // ============ 13. ERREURS DE PRIX ============
  {
    const sl = newSlide("erreursprix", 3, { title: "Les erreurs de prix qui coûtent cher" });
    const pairs = [
      ["Copier simplement les prix des concurrents", "Calculer d'abord ton coût de revient"],
      ["Fixer ton prix selon le seul prix fournisseur", "Vérifier aussi les prix du marché"],
      ["Oublier transport, emballage et livraison", "Connaître ta marge sur chaque article"],
      ["Faire des réductions sans calcul", "Fixer un prix plancher par article"],
      ["Vendre beaucoup sans connaître ta rentabilité", "Calculer l'effet d'une promotion avant de la lancer"],
    ];
    T(sl, "À ÉVITER", { x: 0.6, y: 1.6, w: 3.4, h: 0.35, fontSize: 12, bold: true, color: COL.red, charSpacing: 1.5, fontFace: FONT_HEAD });
    T(sl, "À FAIRE", { x: 4.35, y: 1.6, w: 3.4, h: 0.35, fontSize: 12, bold: true, color: COL.navy, charSpacing: 1.5, fontFace: FONT_HEAD });
    pairs.forEach(([bad, good], i) => {
      const y = 2.0 + i * 0.93;
      card(sl, bad, { x: 0.6, y, w: 3.45, h: 0.8, fill: { color: COL.redTint }, fontSize: 12, valign: "middle", margin: [0.05, 0.1, 0.05, 0.5] });
      icon(sl, "X", 0.72, y + 0.25, 0.3, COL.red);
      icon(sl, "ArrowRight", 4.08, y + 0.27, 0.26, COL.g4);
      card(sl, good, { x: 4.37, y, w: 3.45, h: 0.8, fill: { color: COL.navyTint }, fontSize: 12, valign: "middle", margin: [0.05, 0.1, 0.05, 0.5] });
      icon(sl, "Check", 4.49, y + 0.25, 0.3, COL.navy);
    });
    // Exemple de conséquence
    box(sl, { x: 8.15, y: 1.6, w: 4.58, h: 2.6, fill: { color: COL.navy } });
    T(sl, "CE QUE BILLY CROIT… ET LA RÉALITÉ", { x: 8.35, y: 1.72, w: 4.2, h: 0.3, fontSize: 10.5, bold: true, color: COL.redPale, charSpacing: 1 });
    T(sl, [{ text: "Sac vendu 20 USD. Elle pense : 20 − 15 (prix fournisseur) = ", options: {} }, { text: "5 USD", options: { bold: true } }, { text: " de marge.", options: { breakLine: true } }, { text: "Coût réel : 18 USD → marge réelle ", options: {} }, { text: "2 USD", options: { bold: true, color: COL.redPale } }, { text: ".", options: {} }],
      { x: 8.35, y: 2.08, w: 4.2, h: 1.2, fontSize: 13, color: COL.white });
    T(sl, "−60 % de marge par rapport à ce qu'elle croyait", { x: 8.35, y: 3.35, w: 4.2, h: 0.7, fontSize: 16, bold: true, color: COL.white, fontFace: FONT_HEAD });
    box(sl, { x: 8.15, y: 4.4, w: 4.58, h: 2.25, fill: { color: COL.redTint } });
    T(sl, "UNE PROMO DE −20 % SUR LE SAC À 25 USD", { x: 8.35, y: 4.52, w: 4.2, h: 0.3, fontSize: 10.5, bold: true, color: COL.red, charSpacing: 1 });
    T(sl, [{ text: "Nouveau prix : 20 USD. Marge : 20 − 16 = 4 USD au lieu de 9.", options: { breakLine: true } }, { text: "Pour gagner autant qu'avant, il faut vendre ", options: {} }, { text: "2,25 fois plus", options: { bold: true, color: COL.red } }, { text: " de sacs (9 ÷ 4).", options: {} }],
      { x: 8.35, y: 4.88, w: 4.2, h: 1.65, fontSize: 13 });
    sl.addNotes(`OBJECTIF : montrer les conséquences chiffrées des erreurs de prix.
Exemple 1 (conséquence d'un coût mal calculé) : Billy vend un sac à 20 USD. Elle ne pense qu'au prix fournisseur de 15 USD et croit gagner 5 USD. Mais avec transport, emballage, frais et livraison, le sac lui revient à 18 USD : sa marge réelle n'est que de 2 USD, soit 60 % de moins que prévu ((5 − 2) ÷ 5).
Exemple 2 (promotion sans calcul) : remise de 20 % sur le sac à 25 USD → 20 USD. La marge passe de 9 à 4 USD. Pour retrouver la même marge totale, il faut vendre 9 ÷ 4 = 2,25 fois plus de sacs. Une promo de −20 % qui ne fait vendre que 50 % de plus fait donc perdre de l'argent.
Bonnes pratiques : coût de revient d'abord ; regarder le marché ensuite ; fixer un prix plancher ; simuler la promotion (nouvelle marge × volume attendu) avant de l'annoncer.
Question à Billy : « Quelle remise maximale peux-tu accorder sur la robe à 35 USD (coût 23) si tu veux garder au moins 7 USD de marge ? » Réponse : 35 − 23 − 7 = 5 USD de remise maximum (≈ 14 %).`);
  }

  // ============ 14. SEUIL DE RENTABILITÉ ============
  {
    const sl = newSlide("seuil", 3, { title: "Ton seuil de rentabilité : combien vendre pour ne pas perdre ?" });
    const q = [], ca = [], ct = [];
    for (let u = 0; u <= 30; u += 2) { q.push(String(u)); ca.push(25 * u); ct.push(120 + 16 * u); }
    sl.addChart(pres.charts.LINE, [{ name: "Chiffre d'affaires (25 × sacs)", labels: q, values: ca }, { name: "Coûts totaux (120 + 16 × sacs)", labels: q, values: ct }], {
      x: 0.6, y: 1.55, w: 7.2, h: 4.65, chartColors: [COL.navy, COL.red], lineSize: 3, lineDataSymbol: "none",
      showLegend: true, legendPos: "b", legendFontSize: 11, legendFontFace: "+mn-lt", legendColor: COL.g5,
      catAxisTitle: "Nombre de sacs vendus dans le mois", showCatAxisTitle: true, catAxisTitleFontSize: 11, catAxisTitleColor: COL.g5,
      valAxisTitle: "USD", showValAxisTitle: true, valAxisTitleFontSize: 11, valAxisTitleColor: COL.g5,
      catAxisLabelColor: COL.g5, valAxisLabelColor: COL.g5, catAxisLabelFontSize: 11, valAxisLabelFontSize: 11, catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
      valGridLine: { color: "E4E7EB", size: 0.75 }, catGridLine: { style: "none" }, valAxisMaxVal: 800, valAxisMajorUnit: 200,
      showTitle: true, title: "Les deux courbes se croisent entre 13 et 14 sacs", titleFontSize: 13, titleColor: COL.navy, titleFontFace: "+mn-lt",
    });
    box(sl, { x: 8.1, y: 1.55, w: 4.63, h: 3.35, fill: { color: COL.navyTint } });
    T(sl, [
      { text: "Le calcul pas à pas", options: { bold: true, color: COL.navy, fontSize: 15, breakLine: true, fontFace: FONT_HEAD } },
      { text: "Marge par sac : 25 − 16 = 9 USD", options: { breakLine: true } },
      { text: "Charges fixes du mois : 120 USD", options: { breakLine: true } },
      { text: "Seuil : 120 ÷ 9 = 13,33 → 14 sacs", options: { bold: true, color: COL.red, breakLine: true } },
      { text: "13 sacs : 117 − 120 = −3 USD", options: { breakLine: true } },
      { text: "14 sacs : 126 − 120 = +6 USD", options: { breakLine: true } },
      { text: "En CA : 120 ÷ 36 % = 333,33 USD", options: {} },
    ], { x: 8.3, y: 1.7, w: 4.3, h: 3.1, fontSize: 13, paraSpaceAfter: 5 });
    card(sl, [{ text: "Plusieurs produits ? ", options: { bold: true, color: COL.navy, fontFace: FONT_HEAD } }, { text: "Utilise la marge moyenne pondérée : 50 % de sacs (9), 30 % de robes (12), 20 % de sandales (7) → 9,50 USD. Seuil : 120 ÷ 9,50 ≈ 13 articles." }],
      { x: 8.1, y: 5.05, w: 4.63, h: 1.6, fill: { color: COL.g1 }, fontSize: 11.5 });
    T(sl, "Seuil simplifié : il suppose un prix et un coût stables et ne compte ni ta rémunération ni les réserves.", { x: 0.6, y: 6.3, w: 7.2, h: 0.4, fontSize: 11, italic: true, color: COL.g5 });
    sl.addNotes(`OBJECTIF : savoir combien vendre chaque mois pour couvrir les charges fixes.
Définition : le seuil de rentabilité est le niveau de ventes à partir duquel la marge de tous les articles vendus couvre exactement les charges fixes. En dessous, l'activité perd de l'argent ; au-dessus, chaque article supplémentaire rapporte sa marge entière.
Données : prix 25 USD, coût variable 16 USD, marge par sac 9 USD, charges fixes mensuelles 120 USD.
Calcul : 120 ÷ 9 = 13,33. On ne vend pas un tiers de sac : il faut 14 sacs. Vérification : 14 × 9 = 126 → +6 USD ; 13 × 9 = 117 → −3 USD.
Seuil en chiffre d'affaires : charges fixes ÷ taux de marque (taux de marge sur coût variable) = 120 ÷ 0,36 = 333,33 USD de ventes (= 13,33 sacs × 25).
Le graphique montre le croisement : CA = 25 × q ; coûts totaux = 120 + 16 × q.
Pourquoi « simplifié » : prix et coûts supposés constants ; ni rémunération de Billy ni réserves incluses. Pour un seuil « qui paie aussi Billy », ajouter sa rémunération aux charges fixes : (120 + 150) ÷ 9 = 30 sacs.
Plusieurs produits : utiliser la marge moyenne pondérée selon le mélange de ventes (ex. 0,5 × 9 + 0,3 × 12 + 0,2 × 7 = 9,50 USD) → 120 ÷ 9,50 = 12,6, donc 13 articles. Si le mélange change (plus de bijoux, moins de robes), le seuil change.
Exercice : « Si tes charges fixes passent à 165 USD (internet, pub, transport, local), combien de sacs faut-il vendre ? » → 165 ÷ 9 = 18,33 → 19 sacs.`);
  }

  // ============ 15. QUIZ 1 ============
  quizSlide("quiz1", 3, "Quiz 1 · Le taux de marque de la robe",
    "Une robe coûte réellement 23 USD à Billy. Elle la vend 35 USD. Quel est son taux de marque ?",
    [["A", "52,2 %"], ["B", "34,3 %"], ["C", "12 %"], ["D", "65,7 %"]], 1,
    [
      "Presque… mais c'est le taux de marge : 12 ÷ 23 (on divise par le coût). Le taux de marque se calcule sur le prix de vente.",
      "Bravo ! Marge = 35 − 23 = 12 USD. Taux de marque = 12 ÷ 35 = 34,3 %. Sur chaque dollar encaissé pour cette robe, environ 34 cents restent après le coût de revient.",
      "Attention : 12 USD est la marge en dollars, pas un pourcentage. Il faut la rapporter au prix de vente : 12 ÷ 35 = 34,3 %.",
      "Non : 23 ÷ 35 = 65,7 % est la part du prix qui sert à couvrir le coût de revient. Ce qui te reste, c'est le complément : 34,3 %.",
    ],
    `QUIZ 1 — réellement interactif en mode Diaporama : chaque bouton A, B, C, D est un déclencheur d'animation. Un clic affiche l'explication correspondante dans le panneau de droite (et masque les autres). Dans le PDF, c'est la correction (réponse B) qui est visible.
Bonne réponse : B. Marge = 35 − 23 = 12 USD ; taux de marque = 12 ÷ 35 × 100 = 34,29 % ≈ 34,3 %.
Pièges : A = taux de marge (12 ÷ 23 = 52,2 %) ; C = marge en USD ; D = part du coût dans le prix (23 ÷ 35).
Prolongement : « Quel prix faudrait-il pour un taux de marque de 40 % ? » → 23 ÷ 0,60 = 38,33, arrondi à 38 ou 39 USD selon le marché.`);

  function quizSlide(key, mod, title, question, options, correct, feedback, notes) {
    const sl = newSlide(key, mod, { title, dark: true });
    card(sl, question, { x: 0.6, y: 1.55, w: 12.13, h: 0.95, fill: { color: COL.navyLight }, color: COL.white, fontSize: 17, valign: "middle", fontFace: FONT_HEAD, margin: [0.05, 0.3, 0.05, 0.3] });
    const a = anim(key);
    const fbNames = options.map((_, i) => `rev_fb${i}`);
    const introName = "rev_intro";
    // panneau de retour : intro d'abord, puis réponses fausses, puis la bonne (au-dessus dans le PDF)
    card(sl, [{ text: "Choisis une réponse, puis clique dessus.", options: { bold: true, breakLine: true, fontFace: FONT_HEAD } }, { text: "L'explication apparaîtra ici. Tu peux essayer plusieurs réponses.", options: { color: COL.g5 } }],
      { x: 6.85, y: 2.75, w: 5.88, h: 3.9, fill: { color: COL.white }, fontSize: 15, valign: "middle", margin: [0.2, 0.4, 0.2, 0.4], objectName: introName });
    const orderFb = options.map((_, i) => i).filter(i => i !== correct).concat([correct]);
    orderFb.forEach(i => {
      const ok = i === correct;
      card(sl, [{ text: ok ? "BONNE RÉPONSE" : "PAS TOUT À FAIT", options: { bold: true, charSpacing: 1.5, fontSize: 12, color: ok ? COL.navyPale : COL.redPale, breakLine: true } },
        { text: `Réponse ${options[i][0]} — ${options[i][1]}`, options: { bold: true, fontSize: 18, breakLine: true, fontFace: FONT_HEAD } },
        { text: feedback[i], options: { fontSize: 14.5 } }],
      { x: 6.85, y: 2.75, w: 5.88, h: 3.9, fill: { color: ok ? COL.black : COL.red }, color: COL.white, valign: "middle", margin: [0.2, 0.4, 0.2, 0.4], objectName: fbNames[i], paraSpaceAfter: 6 });
    });
    options.forEach(([l, t], i) => {
      const y = 2.75 + i * 1.0;
      const nm = card(sl, [{ text: `${l}   `, options: { bold: true, color: COL.red, fontSize: 20, fontFace: FONT_HEAD } }, { text: t }],
        { x: 0.6, y, w: 5.95, h: 0.85, fill: { color: COL.white }, color: COL.navy, fontSize: i >= 0 && t.length > 40 ? 13.5 : 16, valign: "middle", margin: [0.05, 0.2, 0.05, 0.3], objectName: `trig_opt${i}` });
      a.triggers.push({ trigger: [nm], show: [fbNames[i]], hide: fbNames.filter((_, k) => k !== i).concat([introName]), effect: "zoom" });
    });
    icon(sl, "MousePointerClick", 3.2, 6.99, 0.28, COL.white);
    T(sl, "Clique sur une réponse", { x: 3.55, y: 6.98, w: 3.0, h: 0.3, fontSize: 10.5, color: COL.navyPale, valign: "middle" });
    sl.addNotes(notes);
    return sl;
  }

  // ============ 16. QUE DEVIENT TON ARGENT (interactif) ============
  {
    const sl = newSlide("argent100", 4, { title: "QUE DEVIENT TON ARGENT APRÈS UNE VENTE ?" });
    sl.addImage({ path: ILL("billet_100"), x: 0.6, y: 1.55, w: 3.3, h: 3.3 * 872 / 1916, objectName: "billet100", altText: "Billet stylisé de 100 USD" });
    T(sl, [{ text: "100 USD viennent d'être encaissés.", options: { bold: true, fontSize: 18, color: COL.navy, breakLine: true, fontFace: FONT_HEAD } }, { text: "Avant de dépenser quoi que ce soit, chaque dollar reçoit une mission. Clique sur chaque destination pour découvrir sa part.", options: { fontSize: 13.5 } }],
      { x: 4.2, y: 1.6, w: 6.3, h: 1.35 });
    iconCircle(sl, "MousePointerClick", 10.85, 1.68, 0.62, COL.red, COL.white);
    T(sl, "6 clics", { x: 11.55, y: 1.68, w: 1.2, h: 0.62, fontSize: 15, bold: true, color: COL.red, valign: "middle" });
    const D = [
      ["Stock", "64", 64, COL.navy, "Package", "Renouvellement du stock — 64 USD", "Remets d'abord de côté le coût des articles vendus (achat, transport, emballage, frais de paiement et de livraison). Sans cela, ton stock fond à chaque vente."],
      ["Charges", "8", 8, COL.navyMid, "Receipt", "Charges — 8 USD", "Ta part d'internet, de publicité, de loyer et de transport. 120 USD de charges fixes ÷ 1 500 USD de ventes = 8 USD par tranche de 100 USD."],
      ["Obligations", "3,33", 3.33, COL.g5, "Landmark", "Obligations — 3,33 USD", "Provision pour impôts, taxes et engagements applicables. Montant purement illustratif : le montant réel se vérifie auprès de la DGI ou d'un professionnel."],
      ["Rémunération", "10", 10, COL.red, "Wallet", "Ta rémunération — 10 USD", "Ton salaire de gérante, prévu et régulier : 150 USD sur un mois de 1 500 USD de ventes. Pas plus, même si la caisse semble pleine."],
      ["Réserve", "4", 4, COL.redLight, "ShieldCheck", "Réserve de sécurité — 4 USD", "Pour les mois faibles, une livraison perdue, un imprévu. On n'y touche jamais pour une envie."],
      ["Croissance", "6,67", 6.67, COL.black, "Sprout", "Croissance — 6,67 USD", "Pour financer une nouvelle catégorie, plus de stock sur les best-sellers, une meilleure présentation. Les 4 USD restants restent dans la caisse comme fonds de roulement."],
    ];
    const a = anim("argent100");
    const cardNames = D.map((_, i) => `rev_dest${i}`);
    // Panneau d'explication : intro au-dessus dans l'ordre d'empilement
    D.forEach(([n, v, val, c, ic, t, d], i) => {
      card(sl, [{ text: t, options: { bold: true, fontSize: 16, color: c === COL.g5 ? COL.navy : c, breakLine: true, fontFace: FONT_HEAD } }, { text: d, options: { fontSize: 13.5 } }],
        { x: 0.6, y: 4.55, w: 12.13, h: 1.25, fill: { color: COL.g1 }, valign: "middle", margin: [0.1, 0.3, 0.1, 0.3], objectName: cardNames[i] });
    });
    const intro = card(sl, [{ text: "Exemple du mois type ramené à 100 USD : ", options: { bold: true, color: COL.navy } }, { text: "1 500 USD de ventes, 960 de coûts variables, 120 de charges fixes, 420 d'excédent réparti. Clique sur une destination." }],
      { x: 0.6, y: 4.55, w: 12.13, h: 1.25, fill: { color: COL.navyTint }, fontSize: 13.5, valign: "middle", margin: [0.1, 0.3, 0.1, 0.3], objectName: "rev_intro100" });
    // Barre de 100 USD (segments)
    let x = 0.6;
    const segNames = [];
    const total = 12.13;
    D.forEach(([n, v, val, c], i) => {
      const w = total * val / 100;
      const nm = `seg_${i}`;
      card(sl, val >= 6 ? v : "", { x, y: 6.0, w, h: 0.5, fill: { color: c }, color: COL.white, fontSize: 12, bold: true, align: "center", valign: "middle", margin: 0, rectRadius: 0, objectName: nm });
      segNames.push(nm); x += w;
    });
    card(sl, "", { x, y: 6.0, w: total * 4 / 100, h: 0.5, fill: { color: COL.navyPale }, rectRadius: 0, objectName: "seg_reste" });
    T(sl, "Barre des 100 USD — en clair : 4 USD restent en fonds de roulement dans la caisse.", { x: 0.6, y: 6.55, w: 9, h: 0.3, fontSize: 10.5, color: COL.g5 });
    D.forEach(([n, v, val, c, ic], i) => {
      const xx = 0.6 + i * 2.06;
      const nm = card(sl, [{ text: n, options: { bold: true, fontSize: 14, breakLine: true, fontFace: FONT_HEAD } }, { text: v + " USD", options: { fontSize: 13 } }],
        { x: xx, y: 3.1, w: 1.93, h: 1.2, fill: { color: c }, color: COL.white, valign: "bottom", margin: [0.08, 0.12, 0.1, 0.15], objectName: `trig_dest${i}`, shadow: true });
      const ic2 = icon(sl, ic, xx + 0.15, 3.2, 0.36, COL.white, `trigicon_dest${i}`);
      a.triggers.push({ trigger: [nm, ic2], show: [cardNames[i], segNames[i]], showEffects: { [segNames[i]]: "wipe" }, hide: cardNames.filter((_, k) => k !== i).concat(["rev_intro100"]), effect: "fade" });
    });
    sl.addNotes(`DIAPOSITIVE INTERACTIVE ET ANIMÉE (mode Diaporama).
Fonctionnement : les 6 tuiles colorées sont des déclencheurs. Chaque clic : (1) affiche l'explication de la destination dans le panneau central (fondu), (2) fait apparaître le segment correspondant dans la barre des 100 USD (balayage depuis la gauche). Les segments s'accumulent : après les 6 clics, la barre est complète. Le segment clair final (4 USD) est visible dès le départ : c'est le fonds de roulement conservé.
Dans le PDF, la barre est complète et l'introduction est visible ; la diapositive suivante détaille toutes les destinations.
Source des chiffres (cas pédagogique du mois type) : CA 1 500 ; coûts variables 960 (64 %) ; charges fixes 120 (8 %) ; excédent 420 réparti en rémunération 150 (10 %), provision illustrative pour obligations 50 (3,33 %), réserve 60 (4 %), croissance 100 (6,67 %), conservé 60 (4 %). Total : 64 + 8 + 3,33 + 10 + 4 + 6,67 + 4 = 100.
Ces proportions ne sont pas une règle : elles découlent des coûts et des choix de CE mois. Billy doit refaire le calcul avec ses propres chiffres.
À dire : « Chaque dollar doit avoir une mission. Celui qui n'en a pas finit toujours par disparaître. »`);
  }

  // ============ 17. ENCAISSÉ ≠ DISPONIBLE ============
  {
    const sl = newSlide("encaisse", 4, { title: "L'argent encaissé n'est pas l'argent disponible" });
    T(sl, [{ text: "Sur 100 USD encaissés, ", options: {} }, { text: "10 USD", options: { bold: true, color: COL.red } }, { text: " seulement sont pour toi ce mois-ci.", options: {} }], { x: 0.6, y: 1.55, w: 7.1, h: 0.5, fontSize: 18, color: COL.navy, fontFace: FONT_HEAD });
    table(sl, ["Destination", "Pour 100 USD", "Sur le mois (1 500 USD)"], [
      ["Stock et coûts directs des articles vendus", "64,00", "960"], ["Charges de fonctionnement", "8,00", "120"],
      ["Obligations (provision illustrative)", "3,33", "50"], ["Rémunération de Billy", "10,00", "150"], ["Réserve de sécurité", "4,00", "60"],
      ["Croissance", "6,67", "100"], ["Fonds de roulement conservé", "4,00", "60"], ["Total", "100,00", "1 500"],
    ], { x: 0.6, y: 2.15, w: 7.1, colW: [3.9, 1.4, 1.8], align: ["left", "right", "right"], fontSize: 12.5, rowH: 0.42, totalRow: true });
    box(sl, { x: 8.0, y: 1.55, w: 4.73, h: 4.25, fill: { color: COL.navy } });
    T(sl, "CALCULE TA PROPRE RÉPARTITION", { x: 8.25, y: 1.72, w: 4.3, h: 0.3, fontSize: 11, bold: true, color: COL.redPale, charSpacing: 1.2 });
    const st = [
      ["Ton taux de coûts variables", "960 ÷ 1 500 = 64 %"], ["Ton taux de charges fixes", "120 ÷ 1 500 = 8 %"],
      ["L'excédent est le seul argent à répartir", "100 − 64 − 8 = 28 %"], ["Décide sa répartition, puis révise-la chaque mois", "voir les enveloppes"],
    ];
    st.forEach(([t, d], i) => {
      const y = 2.15 + i * 0.9;
      sl.addShape(S.OVAL, { x: 8.25, y, w: 0.5, h: 0.5, fill: { color: COL.red }, line: { type: "none" } });
      T(sl, String(i + 1), { x: 8.25, y, w: 0.5, h: 0.5, fontSize: 15, bold: true, color: COL.white, align: "center", valign: "middle" });
      T(sl, [{ text: t, options: { bold: true, breakLine: true } }, { text: d, options: { color: COL.navyPale } }], { x: 8.9, y: y - 0.04, w: 3.7, h: 0.8, fontSize: 12.5, color: COL.white });
    });
    quote(sl, "On ne distribue jamais le chiffre d'affaires : on répartit l'excédent.", 0.6, 6.0, 12.13, 0.65);
    sl.addNotes(`MESSAGE LE PLUS IMPORTANT DE LA FORMATION : les recettes financent d'abord le remplacement du stock vendu, les dépenses de l'activité, les obligations applicables, puis seulement la rémunération, les réserves et la croissance.
Méthode pour calculer la répartition à partir des données réelles (et non d'un pourcentage universel) :
1. Taux de coûts variables = coûts variables du mois ÷ ventes du mois (960 ÷ 1 500 = 64 %).
2. Taux de charges fixes = charges fixes ÷ ventes (120 ÷ 1 500 = 8 %). Attention, ce taux baisse quand les ventes montent.
3. Excédent = 100 % − 64 % − 8 % = 28 % des ventes (420 USD).
4. Répartir l'excédent selon les besoins du moment : obligations à provisionner, rémunération supportable, réserve jusqu'au palier visé, projets de croissance.
Si Billy vend des articles à marges différentes, le taux de coûts variables change avec le mélange des ventes : on le recalcule chaque mois.
Mauvaise pratique : « J'ai reçu 100 USD, j'en dépense 50 pour moi. » Elle se paie alors avec l'argent du fournisseur.
Question : « Avec tes chiffres du mois dernier, quel est ton taux de coûts variables ? »`);
  }

  // ============ 18. ENVELOPPES ============
  {
    const sl = newSlide("enveloppes", 4, { title: "La méthode des 6 enveloppes financières" });
    const E = [
      ["STOCK", "Package", COL.navy, "Racheter les articles vendus.", "À chaque vente : le coût de l'article.", "Achats fournisseurs, transport d'appro.", "Payer une dépense perso « en attendant »."],
      ["CHARGES", "Receipt", COL.navyMid, "Faire tourner l'activité.", "Chaque semaine, selon le budget.", "Internet, publicité, livraison, loyer.", "Les abonnements et achats inutiles."],
      ["OBLIGATIONS", "Landmark", COL.g5, "Impôts, taxes et engagements applicables.", "Chaque mois, avant de répartir.", "Paiements aux administrations, dettes.", "L'oublier jusqu'à l'échéance."],
      ["RÉMUNÉRATION", "Wallet", COL.red, "Ton salaire de gérante.", "Une fois par mois, après la clôture.", "Tes dépenses personnelles.", "Les retraits au fil de l'eau."],
      ["SÉCURITÉ", "ShieldCheck", COL.redLight, "Épargne pour les imprévus.", "Chaque mois, un montant fixe.", "Urgences réelles de l'activité.", "Les achats impulsifs."],
      ["CROISSANCE", "Sprout", COL.black, "Financer les opportunités.", "Quand l'excédent le permet.", "Nouveau produit, matériel, formation.", "Investir sans calcul de retour."],
    ];
    E.forEach(([n, ic, c, u, q, ok, ko], i) => {
      const x = 0.6 + (i % 3) * 4.1, y = 1.55 + Math.floor(i / 3) * 2.27;
      box(sl, { x, y, w: 3.93, h: 2.1, fill: { color: COL.white }, line: { color: COL.g2, width: 1 }, shadow: true });
      iconCircle(sl, ic, x + 0.15, y + 0.15, 0.55, c, COL.white);
      T(sl, `${i + 1}. ENVELOPPE ${n}`, { x: x + 0.8, y: y + 0.15, w: 3.05, h: 0.55, fontSize: 13, bold: true, color: c === COL.g5 ? COL.navy : c, valign: "middle", fontFace: FONT_HEAD });
      T(sl, [
        { text: "Utilité : ", options: { bold: true } }, { text: u, options: { breakLine: true } },
        { text: "Quand : ", options: { bold: true } }, { text: q, options: { breakLine: true } },
        { text: "Autorisé : ", options: { bold: true } }, { text: ok, options: { breakLine: true } },
        { text: "À éviter : ", options: { bold: true, color: COL.red } }, { text: ko, options: {} },
      ], { x: x + 0.18, y: y + 0.8, w: 3.62, h: 1.25, fontSize: 11, paraSpaceAfter: 2 });
    });
    takeaway(sl, "PAS DE POURCENTAGE UNIVERSEL", "Les montants viennent de tes chiffres réels (diapositive précédente). En pratique : un portefeuille mobile money, une pochette ou une ligne de tableau par enveloppe.", 0.6, 6.12, 12.13, 0.6, { fontSize: 11.5, fill: { color: COL.navyTint }, labelColor: COL.navy });
    sl.addNotes(`MÉTHODE DES ENVELOPPES — système pratique pour organiser l'argent.
1. STOCK : alimentée à chaque vente du coût de revient de l'article (16 USD pour un sac vendu 25). Sert uniquement au réassort.
2. CHARGES : alimentée chaque semaine du montant prévu au budget (≈ 30 USD/semaine pour 120 USD/mois).
3. OBLIGATIONS : provision pour impôts, taxes, patente, cotisations ou dettes applicables. Le montant réel dépend du statut et du régime de Billy : à confirmer auprès de la Direction Générale des Impôts (DGI), de l'administration provinciale ou d'un professionnel. Aucun taux n'est donné ici.
4. RÉMUNÉRATION : versée une fois par mois, après la clôture, d'un montant fixé à l'avance.
5. SÉCURITÉ : montant fixe chaque mois jusqu'au palier visé (voir fonds d'urgence, module 8).
6. CROISSANCE : alimentée seulement si l'excédent le permet, pour des projets dont le retour est mesuré.
Comment déterminer les montants : partir des données réelles — coûts variables (enveloppe stock), budget des charges, obligations connues, rémunération supportable (voir diapositive « Te rémunérer »), puis réserve et croissance avec le solde. Revoir chaque mois.
Pourquoi pas de pourcentage universel : une boutique de bijoux (taux de marque 69 %) et une boutique de robes (34 %) n'ont pas du tout les mêmes besoins pour l'enveloppe stock.
Concrètement à Kinshasa (hypothèse) : plusieurs portefeuilles mobile money, ou un compte + des pochettes étiquetées pour les espèces, ou un simple tableau avec une colonne par enveloppe.`);
  }

  // ============ 19. RÉPARTITION 420 (Outil 11) ============
  {
    const sl = newSlide("repartition", 4, { title: "Répartir concrètement un bénéfice : l'exemple de 420 USD" });
    const chips = [["Chiffre d'affaires", "1 500", COL.navy], ["− Coûts variables", "960", COL.navyMid], ["− Charges fixes", "120", COL.g5], ["= Excédent à répartir", "420", COL.red]];
    chips.forEach(([t, v, c], i) => {
      const x = 0.6 + i * 3.08;
      card(sl, [{ text: t + "   ", options: { fontSize: 12.5 } }, { text: v + " USD", options: { bold: true, fontSize: 17, fontFace: FONT_HEAD } }], { x, y: 1.55, w: 2.93, h: 0.75, fill: { color: c }, color: COL.white, valign: "middle", align: "center" });
    });
    T(sl, "60 sacs × 25 USD ; 60 × 16 USD de coûts variables ; excédent avant rémunération de Billy, provisions et réserves.", { x: 0.6, y: 2.38, w: 12.13, h: 0.3, fontSize: 11, color: COL.g5 });
    sl.addChart(pres.charts.DOUGHNUT, [{ name: "Répartition", labels: ["Rémunération", "Obligations", "Réserve", "Croissance", "Conservé"], values: [150, 50, 60, 100, 60] }], {
      x: 0.6, y: 2.75, w: 4.4, h: 3.15, holeSize: 55, chartColors: [COL.red, COL.g4, COL.redLight, COL.black, COL.navyPale],
      showLegend: true, legendPos: "r", legendFontSize: 11, legendFontFace: "+mn-lt", legendColor: COL.g5, showValue: false, showPercent: true, dataLabelColor: COL.white, dataLabelFontSize: 10, dataLabelFontFace: "+mn-lt",
      showTitle: false,
    });
    T(sl, "Outil 11 — Tableau de répartition des bénéfices", { x: 5.3, y: 2.75, w: 7.4, h: 0.32, fontSize: 14, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    table(sl, ["Destination", "Montant", "% de l'excédent", "Où va l'argent ?"], [
      ["Rémunération de Billy", "150", "35,7 %", "Portefeuille personnel"], ["Provision pour obligations", "50", "11,9 %", "Enveloppe obligations"],
      ["Réserve de sécurité", "60", "14,3 %", "Enveloppe sécurité"], ["Fonds de croissance", "100", "23,8 %", "Enveloppe croissance"],
      ["Conservé dans l'activité", "60", "14,3 %", "Fonds de roulement"], ["Total", "420", "100 %", ""],
    ], { x: 5.3, y: 3.12, w: 7.43, colW: [2.55, 1.0, 1.45, 2.43], align: ["left", "right", "right", "left"], fontSize: 12, rowH: 0.38, totalRow: true });
    takeaway(sl, "ILLUSTRATIF", "Ces montants sont pédagogiques : ni taux fiscal, ni règle universelle. À adapter à ta situation réelle.", 0.6, 6.0, 5.95, 0.68, { fontSize: 11.5 });
    takeaway(sl, "POURQUOI C'EST SAIN", "Retirer dès que le compte semble plein, c'est consommer sans le savoir l'argent du stock et des charges.", 6.78, 6.0, 5.95, 0.68, { fontSize: 11.5, fill: { color: COL.navyTint }, labelColor: COL.navy });
    sl.addNotes(`OUTIL 11 — RÉPARTITION DES BÉNÉFICES (cas pédagogique mensuel).
Données : 60 sacs vendus × 25 USD = 1 500 USD ; coûts variables 60 × 16 = 960 USD ; charges fixes 120 USD ; excédent avant rémunération de Billy, provisions fiscales et réserves = 1 500 − 960 − 120 = 420 USD.
Décision illustrative : rémunération 150 ; provision pour obligations 50 ; réserve de sécurité 60 ; fonds de croissance 100 ; conservé dans l'activité 60. Vérification : 150 + 50 + 60 + 100 + 60 = 420. Pourcentages de l'excédent : 35,7 / 11,9 / 14,3 / 23,8 / 14,3 = 100 %.
AVERTISSEMENT : ces montants sont purement pédagogiques ; ils ne correspondent à aucun taux fiscal et ne constituent pas une règle universelle. La provision pour obligations doit être calculée selon la situation réelle de Billy (statut, régime fiscal, taxes locales) avec un professionnel.
Pourquoi c'est plus sain que les retraits au fil de l'eau : Billy décide une fois par mois, sur des chiffres complets. Les retraits « parce que le compte semble approvisionné » se font souvent avec l'argent qui doit racheter le stock ou payer les charges de la semaine suivante.
Ordre de priorité conseillé : 1) obligations, 2) rémunération supportable, 3) réserve jusqu'au palier visé, 4) croissance, 5) le reste en fonds de roulement.
Exercice : « Si l'excédent n'était que de 250 USD, comment répartirais-tu ? »`);
  }

  // ============ 20. RÉMUNÉRATION ============
  {
    const sl = newSlide("remuneration", 4, { title: "Te rémunérer sans affaiblir ton business" });
    const bars = [["Chiffre d'affaires", 1500, COL.navy], ["Excédent du mois", 420, COL.navyMid], ["Ta rémunération", 150, COL.red]];
    bars.forEach(([t, v, c], i) => {
      const y = 1.7 + i * 1.05, w = 4.5 * v / 1500;
      T(sl, t, { x: 0.6, y, w: 5.6, h: 0.3, fontSize: 13, bold: true, color: COL.navy });
      box(sl, { x: 0.6, y: y + 0.33, w: Math.max(w, 0.3), h: 0.48, fill: { color: c }, rectRadius: 0.04 });
      T(sl, usd(v), { x: 0.6 + w + 0.12, y: y + 0.33, w: 1.6, h: 0.48, fontSize: 15, bold: true, color: c, valign: "middle" });
    });
    T(sl, "Trois montants différents : ne les confonds jamais.", { x: 0.6, y: 4.85, w: 6.0, h: 0.35, fontSize: 12, italic: true, color: COL.g5 });
    box(sl, { x: 7.0, y: 1.55, w: 5.73, h: 3.75, fill: { color: COL.g1 } });
    T(sl, "Fixer une rémunération supportable", { x: 7.25, y: 1.7, w: 5.3, h: 0.35, fontSize: 15, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    const m = [
      "Regarde ton excédent des 3 derniers mois : 420, 310 et 380 USD.",
      "Base-toi sur le mois le plus faible (310), jamais sur le meilleur.",
      "Fixe un montant mensuel régulier, nettement inférieur : 150 USD.",
      "Bon mois ? Un complément après la clôture, jamais avant.",
      "Note chaque retrait dans le journal (P-009, P-010…).",
    ];
    m.forEach((t, i) => {
      const y = 2.18 + i * 0.6;
      T(sl, String(i + 1), { x: 7.25, y, w: 0.35, h: 0.5, fontSize: 18, bold: true, color: COL.red, fontFace: FONT_HEAD });
      T(sl, t, { x: 7.65, y, w: 4.95, h: 0.55, fontSize: 12.5, valign: "middle" });
    });
    quote(sl, "La caisse du commerce n'est pas ton portefeuille personnel.", 0.6, 5.5, 6.15, 1.15, { fontSize: 16 });
    takeaway(sl, "PIÈGE", "Si tu prends dans l'enveloppe stock, tu te paies avec ton propre stock : la boutique rétrécit à chaque retrait.", 7.0, 5.5, 5.73, 1.15, { fontSize: 12.5 });
    sl.addNotes(`OBJECTIF : que Billy se verse un revenu régulier sans mettre l'activité en danger.
Différence : chiffre d'affaires (1 500) = ce qui est vendu ; excédent (420) = ce qui reste après coûts et charges ; rémunération (150) = la part que Billy décide de se verser sur cet excédent.
Méthode : prendre l'historique des excédents (420, 310, 380 dans l'exemple), retenir le mois le plus faible (310), fixer un montant régulier nettement inférieur (150), compléter seulement après une clôture favorable (par exemple si l'excédent dépasse 400 et que la réserve a atteint son palier).
Pourquoi suivre les retraits : sans trace, Billy croit se payer 150 USD alors qu'elle en a pris 230 en petites sommes. Chaque retrait porte la référence P-xxx dans le journal de caisse.
Comment éviter de consommer le fonds de renouvellement du stock : séparer physiquement l'enveloppe stock ; si elle est entamée, la reconstituer avant toute nouvelle rémunération.
Exercice : « Quels ont été tes excédents des trois derniers mois ? Quelle rémunération fixe pourrais-tu te verser sans risque ? »
Message : « Un bon commerçant sait vendre. Une bonne gestionnaire sait aussi préserver ce qu'elle gagne. »`);
  }

  // ============ 21. QUIZ 2 ============
  quizSlide("quiz2", 4, "Quiz 2 · 200 USD de recettes et un achat personnel",
    "Billy reçoit 200 USD de recettes. Elle souhaite immédiatement s'acheter un nouvel article personnel. Que devrait-elle faire ?",
    [["A", "Utiliser l'argent : les ventes ont été réalisées"], ["B", "Tout retirer et remplacer le stock plus tard"], ["C", "Vérifier d'abord coûts, obligations et trésorerie réelle"], ["D", "Distribuer l'argent entre ses proches"]], 2,
    [
      "Non. Une partie de ces 200 USD doit racheter le stock vendu (environ 128 USD si ton coût variable est de 64 %) et payer les charges.",
      "Dangereux. « Remplacer le stock plus tard » veut souvent dire ne jamais le remplacer : moins d'articles, donc moins de ventes le mois suivant.",
      "Exactement ! D'abord le coût des articles vendus, les charges et les obligations ; ensuite ta part prévue. Si l'achat ne rentre pas dans ta rémunération du mois, il attend.",
      "Non. Aider tes proches est humain, mais avec TA rémunération, jamais avec l'argent du stock ou des charges.",
    ],
    `QUIZ 2 — déclencheurs réels en mode Diaporama (clic sur A, B, C ou D).
Bonne réponse : C. Raisonnement : 200 USD de recettes avec un coût variable de 64 % → 128 USD à remettre dans l'enveloppe stock ; environ 8 % (16 USD) pour les charges ; une provision pour les obligations ; le reste n'est pas encore « à elle » : sa rémunération se décide en fin de mois.
Mise en situation et conséquence : si Billy dépense 60 USD pour elle tout de suite, son enveloppe stock n'a plus que 140 − 60… elle ne pourra racheter que 4 sacs au lieu de 8 (à 16 USD) ; le mois suivant, elle aura moins d'articles à vendre.
Question de prolongement : « Comment vas-tu faire pour que cet achat personnel soit possible sans toucher au business ? » (réponse : le prévoir dans sa rémunération du mois).`);

  // ============ 22. CHARGES (Outil 5) ============
  {
    const sl = newSlide("charges", 5, { title: "Gérer tes charges : indispensable, optimisable, non prioritaire" });
    const cat = [
      ["Indispensables", "Sans elles, tu ne vends pas : internet, livraisons, emballage de base.", COL.navy, "CircleCheck"],
      ["Utiles mais optimisables", "À négocier ou mesurer : publicité, emballage premium, transport.", COL.g5, "Gauge"],
      ["Non prioritaires", "À supprimer ou reporter : abonnements peu utilisés, taxis évitables.", COL.red, "Ban"],
    ];
    cat.forEach(([t, d, c, ic], i) => {
      const x = 0.6 + i * 4.1;
      card(sl, [{ text: t, options: { bold: true, fontSize: 15, breakLine: true, fontFace: FONT_HEAD } }, { text: d, options: { fontSize: 12 } }], { x, y: 1.55, w: 3.93, h: 1.35, fill: { color: c }, color: COL.white, margin: [0.12, 0.15, 0.1, 0.8], valign: "middle" });
      icon(sl, ic, x + 0.2, 1.55 + 0.45, 0.42, COL.white);
    });
    T(sl, "Outil 5 — Tableau de suivi des charges (mars)", { x: 0.6, y: 3.1, w: 8.4, h: 0.32, fontSize: 14, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    const tag = (t, c) => ({ text: t, options: { color: c, bold: true } });
    table(sl, ["Charge", "Catégorie", "Montant", "Justificatif", "Action"], [
      ["Forfait internet et data", tag("Indispensable", COL.navy), "30,00", "Reçu mobile money", "Comparer 2 offres"],
      ["Publicité sponsorisée", tag("Optimisable", COL.g5), "55,00", "Facture plateforme", "Mesurer les ventes générées"],
      ["Courses de livraison", tag("Indispensable", COL.navy), "78,00", "Carnet du livreur", "Regrouper par zone"],
      ["Emballages premium", tag("Optimisable", COL.g5), "22,00", "Ticket", "Réserver aux grosses commandes"],
      ["Appli de retouche photo", tag("Non prioritaire", COL.red), "12,00", "Relevé", "Résilier"],
      ["Taxi de prospection", tag("Non prioritaire", COL.red), "8,00", "—", "Combiner avec les achats"],
      ["Total du mois", "", "205,00", "", ""],
    ], { x: 0.6, y: 3.47, w: 8.4, colW: [2.1, 1.45, 0.9, 1.7, 2.25], align: ["left", "left", "right", "left", "left"], fontSize: 11.5, rowH: 0.37, totalRow: true });
    box(sl, { x: 9.25, y: 3.1, w: 3.48, h: 3.55, fill: { color: COL.redTint } });
    T(sl, "Pièges à éviter", { x: 9.45, y: 3.25, w: 3.1, h: 0.35, fontSize: 15, bold: true, color: COL.red, fontFace: FONT_HEAD });
    T(sl, [
      { text: "Achats impulsifs « pour la boutique »", options: { bullet: true, breakLine: true } },
      { text: "Abonnements oubliés", options: { bullet: true, breakLine: true } },
      { text: "Livraisons non regroupées ni contrôlées", options: { bullet: true, breakLine: true } },
      { text: "Petites dépenses répétées sans valeur ajoutée", options: { bullet: true, breakLine: true } },
      { text: "Payer sans justificatif", options: { bullet: true } },
    ], { x: 9.45, y: 3.7, w: 3.1, h: 2.85, fontSize: 12.5, paraSpaceAfter: 6 });
    sl.addNotes(`OUTIL 5 — SUIVI DES CHARGES. Colonnes : charge | catégorie | montant | justificatif | action.
Méthode de classement : pour chaque dépense, demander « Si je la supprime demain, est-ce que je vends moins ? » Oui → indispensable. Un peu → optimisable. Non → non prioritaire.
Exemples propres à l'activité : internet et data (indispensable : les ventes passent par WhatsApp/Instagram/Facebook), livraisons (indispensables mais à regrouper par commune : Gombe, Lemba, Ngaliema, Limete…), publicité (utile si elle génère des ventes mesurées : demander aux clientes « comment m'avez-vous trouvée ? »), emballages premium (à réserver aux commandes importantes), abonnements d'applications peu utilisées (à résilier).
Total de l'exemple : 30 + 55 + 78 + 22 + 12 + 8 = 205 USD. Ces chiffres sont cohérents avec le budget réel de mars de la diapositive suivante (livraison 78, publicité 55, communication 30, autres 22 + 12 + 8 = 42).
Bonne pratique : revoir la liste chaque mois et supprimer une dépense non prioritaire par mois. Mauvaise pratique : payer « juste cette fois » sans justificatif.
Exercice : classer avec Billy ses 10 dernières dépenses dans les trois catégories.`);
  }

  // ============ 23. BUDGET (Outil 6) ============
  {
    const sl = newSlide("budget", 5, { title: "Construire et suivre ton budget mensuel" });
    const red = (t) => ({ text: t, options: { color: COL.red, bold: true } });
    const nav = (t) => ({ text: t, options: { color: COL.navy, bold: true } });
    table(sl, ["Poste (mars)", "Prévu", "Réel", "Écart", "Commentaire"], [
      [{ text: "Ventes prévues (entrées)", options: { bold: true } }, "1 500", "1 380", red("−120"), "Semaine 3 très calme"],
      ["Achats de marchandises", "850", "870", red("+20"), "Réassort de robes"],
      ["Frais de transport", "90", "105", red("+15"), "Hausse du carburant"],
      ["Frais de livraison", "60", "78", red("+18"), "2 courses ratées"],
      ["Publicité", "40", "55", red("+15"), "Campagne prolongée"],
      ["Communication", "30", "30", "0", "—"],
      ["Autres charges", "50", "42", nav("−8"), "Abonnement résilié"],
      ["Rémunération de Billy", "150", "150", "0", "Conforme"],
      ["Réserves (sécurité + obligations)", "110", "80", "−30", "Réduites faute de trésorerie"],
      ["Investissements (croissance)", "100", "0", "−100", "Reporté au mois suivant"],
      [{ text: "Total des sorties", options: { bold: true } }, "1 480", "1 410", "−70", ""],
      [{ text: "Solde (entrées − sorties)", options: { bold: true } }, "+20", "−30", red("−50"), ""],
    ], { x: 0.6, y: 1.55, w: 8.3, colW: [2.75, 0.9, 0.9, 0.85, 2.9], align: ["left", "right", "right", "right", "left"], fontSize: 11.5, rowH: 0.36, totalRow: true });
    const c = [
      ["Prévisionnel", "Ce que tu décides AVANT le mois.", COL.navy],
      ["Réel", "Ce que montre ton journal de caisse APRÈS.", COL.navyMid],
      ["Écart = Réel − Prévu", "Explique chaque écart de plus de 10 %.", COL.red],
    ];
    c.forEach(([t, d, col], i) => {
      card(sl, [{ text: t, options: { bold: true, breakLine: true, fontFace: FONT_HEAD } }, { text: d }], { x: 9.15, y: 1.55 + i * 1.08, w: 3.58, h: 0.95, fill: { color: col }, color: COL.white, fontSize: 12.5, valign: "middle" });
    });
    card(sl, [{ text: "La leçon de mars", options: { bold: true, color: COL.navy, breakLine: true, fontFace: FONT_HEAD } }, { text: "Ventes en baisse + dépassements sur la livraison et la publicité : Billy a eu raison de reporter l'investissement de 100 USD plutôt que de puiser dans le stock." }],
      { x: 9.15, y: 4.85, w: 3.58, h: 1.8, fill: { color: COL.g1 }, fontSize: 12 });
    T(sl, "Outil 6 — Budget mensuel de trésorerie : entrées et sorties d'argent prévues, puis réelles.", { x: 0.6, y: 6.35, w: 8.3, h: 0.3, fontSize: 11, italic: true, color: COL.g5 });
    sl.addNotes(`OUTIL 6 — BUDGET MENSUEL (budget de trésorerie : il suit les entrées et sorties d'argent du mois).
Prévisionnel : rempli le dernier jour du mois précédent, à partir des ventes habituelles et des achats nécessaires. Réel : rempli à la clôture du mois avec le journal de caisse.
Vérifications : sorties prévues = 850 + 90 + 60 + 40 + 30 + 50 + 150 + 110 + 100 = 1 480 ; solde prévu = 1 500 − 1 480 = +20. Sorties réelles = 870 + 105 + 78 + 55 + 30 + 42 + 150 + 80 + 0 = 1 410 ; solde réel = 1 380 − 1 410 = −30 (comblé par la trésorerie de départ). Écarts : réel − prévu.
Lecture : un écart positif sur une sortie = dépassement ; un écart négatif sur les ventes = manque à gagner. Chaque écart de plus de 10 % s'explique en une phrase.
Remarque : les « achats de marchandises » du budget sont des sorties d'argent (réassort) ; ils ne sont pas égaux au coût des articles vendus du mois (si Billy achète plus qu'elle ne vend, son stock augmente).
Décision illustrée : face à des ventes plus faibles, Billy reporte l'investissement et réduit la dotation aux réserves plutôt que de sacrifier l'enveloppe stock. Le mois suivant, elle devra compléter la réserve.
Exercice : préparer avec Billy le budget du mois prochain, ligne par ligne.`);
  }

  // ============ 24. TRÉSORERIE (Outil 7) ============
  {
    const sl = newSlide("tresorerie", 5, { title: "Anticiper ta trésorerie sur 4 semaines" });
    const b = (t) => ({ text: t, options: { bold: true } });
    table(sl, ["Outil 7 — Prévision", "Sem. 1", "Sem. 2", "Sem. 3", "Sem. 4"], [
      [b("Solde de début"), b("300"), b("560"), b("195"), b("410")],
      ["+ Ventes encaissées (espèces, MM)", "340", "320", "300", "400"],
      ["+ Créances clientes encaissées", "0", "40", "0", "60"],
      ["− Achats de marchandises", "0", "620", "0", "150"],
      ["− Transport et livraison", "40", "70", "45", "50"],
      ["− Publicité et communication", "25", "20", "25", "20"],
      ["− Rémunération de Billy", "0", "0", "0", "150"],
      ["− Autres charges", "15", "15", "15", "25"],
      [b("Solde de fin"), b("560"), { text: "195", options: { bold: true, color: COL.red } }, b("410"), b("475")],
    ], { x: 0.6, y: 1.55, w: 7.3, colW: [3.3, 1.0, 1.0, 1.0, 1.0], align: ["left", "right", "right", "right", "right"], fontSize: 11.5, rowH: 0.37, totalRow: true });
    sl.addChart(pres.charts.LINE, [{ name: "Solde de fin de semaine", labels: ["Sem. 1", "Sem. 2", "Sem. 3", "Sem. 4"], values: [560, 195, 410, 475] }, { name: "Seuil d'alerte (150)", labels: ["Sem. 1", "Sem. 2", "Sem. 3", "Sem. 4"], values: [150, 150, 150, 150] }], {
      x: 8.15, y: 1.5, w: 4.6, h: 3.5, chartColors: [COL.navy, COL.red], lineSize: 3, lineDataSymbol: "circle", lineDataSymbolSize: 8,
      showValue: true, dataLabelPosition: "t", dataLabelFontSize: 10, dataLabelColor: COL.g5, dataLabelFontFace: "+mn-lt",
      showLegend: true, legendPos: "b", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: COL.g5,
      catAxisLabelColor: COL.g5, valAxisLabelColor: COL.g5, catAxisLabelFontSize: 11, valAxisLabelFontSize: 11, catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
      valGridLine: { color: "E4E7EB", size: 0.75 }, catGridLine: { style: "none" }, valAxisMinVal: 0, valAxisMaxVal: 700, valAxisMajorUnit: 100,
      showTitle: true, title: "Semaine 2 : le réassort creuse la caisse", titleFontSize: 13, titleColor: COL.navy, titleFontFace: "+mn-lt",
    });
    const r = [
      ["Le stock immobilise l'argent", "620 USD de réassort en semaine 2.", "Boxes"], ["Les ventes à crédit retardent", "100 USD de créances arrivent en semaines 2 et 4.", "Hourglass"],
      ["Les dépenses doivent être planifiées", "La rémunération tombe en semaine 4, pas en semaine 2.", "CalendarDays"], ["Un commerce rentable peut manquer d'argent", "Bénéfice ≠ argent disponible au bon moment.", "TriangleAlert"],
    ];
    r.forEach(([t, d, ic], i) => {
      const x = 0.6 + i * 3.08;
      box(sl, { x, y: 5.2, w: 2.93, h: 1.45, fill: { color: i === 3 ? COL.redTint : COL.g1 } });
      icon(sl, ic, x + 0.15, 5.33, 0.36, i === 3 ? COL.red : COL.navy);
      T(sl, t, { x: x + 0.6, y: 5.28, w: 2.25, h: 0.55, fontSize: 12, bold: true, color: i === 3 ? COL.red : COL.navy, valign: "middle" });
      T(sl, d, { x: x + 0.15, y: 5.9, w: 2.68, h: 0.7, fontSize: 11 });
    });
    sl.addNotes(`OUTIL 7 — PRÉVISION DE TRÉSORERIE SUR 4 SEMAINES.
Principe : partir de l'argent disponible aujourd'hui (300 USD), ajouter les encaissements attendus, retirer les décaissements prévus, semaine par semaine.
Vérification : S1 : 300 + 340 − (40 + 25 + 15) = 560. S2 : 560 + 320 + 40 − (620 + 70 + 20 + 15) = 195. S3 : 195 + 300 − (45 + 25 + 15) = 410. S4 : 410 + 400 + 60 − (150 + 50 + 20 + 150 + 25) = 475. Total encaissé 1 460, total décaissé 1 285, variation +175 = 475 − 300.
Lecture : la semaine 2 est la plus risquée car le gros réassort (620 USD) tombe en même temps. Le solde reste au-dessus du seuil d'alerte fixé à 150 USD (hypothèse : environ une semaine de dépenses courantes et un petit réassort d'urgence). Si Billy avait aussi pris sa rémunération et lancé une campagne de 100 USD en semaine 2, elle serait passée à −55 USD : impossible de payer le livreur.
Pourquoi un commerce rentable peut manquer d'argent : l'argent part dans le stock avant de revenir par les ventes ; les clientes qui paient plus tard retardent les encaissements ; une dépense importante mal placée crée un trou.
Bonne pratique : déplacer ce qui peut l'être (rémunération en fin de mois, réassort fractionné, acompte demandé). Mauvaise pratique : découvrir le trou le jour où il faut payer.`);
  }

  // ============ 25. CLÔTURE QUOTIDIENNE ============
  {
    const sl = newSlide("cloture", 5, { title: "Ta clôture de caisse, chaque soir en 15 minutes" });
    const s = [
      ["Compter les espèces reçues", "Coins"], ["Vérifier les paiements électroniques", "Smartphone"], ["Comparer encaissements et ventes enregistrées", "Scale"], ["Enregistrer les dépenses", "Receipt"],
      ["Identifier les commandes non payées", "Hourglass"], ["Documenter les anomalies", "FileText"], ["Calculer le solde disponible", "Calculator"], ["Ranger les justificatifs", "Archive"],
    ];
    s.forEach(([t, ic], i) => {
      const col = Math.floor(i / 4), row = i % 4;
      const x = 0.6 + col * 3.5, y = 1.6 + row * 1.25;
      box(sl, { x, y, w: 3.35, h: 1.1, fill: { color: COL.g1 } });
      T(sl, String(i + 1), { x: x + 0.15, y: y + 0.1, w: 0.45, h: 0.45, fontSize: 20, bold: true, color: COL.red, fontFace: FONT_HEAD });
      icon(sl, ic, x + 0.17, y + 0.6, 0.34, COL.navy);
      T(sl, t, { x: x + 0.7, y: y + 0.1, w: 2.55, h: 0.9, fontSize: 13, valign: "middle" });
    });
    // Fiche de contrôle
    box(sl, { x: 7.85, y: 1.55, w: 4.88, h: 5.1, fill: { color: COL.white }, line: { color: COL.g3, width: 1 }, shadow: true });
    box(sl, { x: 7.85, y: 1.55, w: 4.88, h: 0.6, fill: { color: COL.navy }, rectRadius: 0.08 });
    T(sl, "Fiche de contrôle quotidien — 05/03", { x: 8.05, y: 1.55, w: 4.5, h: 0.6, fontSize: 13.5, bold: true, color: COL.white, valign: "middle", fontFace: FONT_HEAD });
    const lines = [
      ["Ventes enregistrées du jour", "245,00"], ["Espèces encaissées (comptées)", "142,00"], ["Mobile money (vu sur le compte)", "96,00"], ["À reverser par le livreur Jules", "7,00"],
      ["Écart inexpliqué", "0,00"], ["Dépenses du jour", "18,00"], ["Solde début → solde fin", "180 → 400"],
    ];
    lines.forEach(([l, v], i) => {
      const y = 2.3 + i * 0.42;
      T(sl, l, { x: 8.05, y, w: 3.3, h: 0.38, fontSize: 12, valign: "middle", color: i === 4 ? COL.navy : COL.black, bold: i === 4 });
      T(sl, v, { x: 11.2, y, w: 1.35, h: 0.38, fontSize: 12, bold: true, align: "right", valign: "middle", color: i === 4 ? COL.navy : COL.black });
      sl.addShape(S.LINE, { x: 8.05, y: y + 0.4, w: 4.5, h: 0, line: { color: COL.g2, width: 0.75 } });
    });
    card(sl, [{ text: "Non payé : ", options: { bold: true } }, { text: "CMD-223 (9 USD restants)", options: { breakLine: true } }, { text: "Anomalie : ", options: { bold: true, color: COL.red } }, { text: "Jules reverse 7 USD avant demain midi." }],
      { x: 8.05, y: 5.3, w: 4.5, h: 0.85, fill: { color: COL.redTint }, fontSize: 11.5, valign: "middle", margin: [0.05, 0.12, 0.05, 0.12] });
    T(sl, "☐ Justificatifs rangés     ☐ Signature", { x: 8.05, y: 6.2, w: 4.5, h: 0.35, fontSize: 11.5, color: COL.g5 });
    sl.addNotes(`CLÔTURE QUOTIDIENNE — la routine qui empêche les fuites.
Les 8 gestes : compter les espèces ; vérifier chaque paiement mobile money dans l'historique officiel du compte (pas sur une capture ni un SMS transféré) ; comparer avec les ventes notées ; enregistrer les dépenses ; lister les commandes non payées ; écrire les anomalies ; calculer le solde ; ranger les justificatifs (une boîte ou un dossier par mois).
Exemple de la fiche : ventes enregistrées 245 = espèces 142 + mobile money 96 + 7 à reverser par le livreur → écart inexpliqué 0. Solde : 180 (début) + 142 + 96 − 18 (dépenses) = 400 USD en fin de journée ; les 7 USD du livreur s'ajouteront quand il les reversera.
Bonne pratique : faire la clôture même les jours sans vente. Mauvaise pratique : « Je ferai les comptes à la fin du mois » : un écart de 7 USD se règle le lendemain, pas trois semaines plus tard.
Exercice : faire la clôture de ce soir avec Billy, en direct, avec ses vrais chiffres.`);
  }

  // ============ 26. QUIZ 3 ============
  quizSlide("quiz3", 5, "Quiz 3 · Bénéfice ou trésorerie ?",
    "Ce mois-ci, Billy a réalisé 420 USD de bénéfice. Pourtant, sa trésorerie n'a augmenté que de 60 USD. Est-ce possible ?",
    [["A", "Non, c'est forcément une erreur de calcul"], ["B", "Oui : stock acheté, ventes à crédit ou retraits"], ["C", "Oui, mais seulement en cas de vol"], ["D", "Non : bénéfice et trésorerie, c'est pareil"]], 1,
    [
      "Pas forcément. Le bénéfice est un calcul sur le mois ; la trésorerie est l'argent présent aujourd'hui. Ils ne bougent pas au même rythme.",
      "Bravo ! Exemple : 420 de bénéfice − 200 de stock supplémentaire − 60 de ventes à crédit non encaissées − 100 de retraits = +60 USD en caisse.",
      "Un vol est possible, mais ce n'est pas la seule explication. Vérifie d'abord le stock, les créances clientes et tes retraits.",
      "Non ! C'est la confusion la plus coûteuse : on peut être rentable et manquer d'argent, ou avoir de l'argent en caisse en perdant de l'argent.",
    ],
    `QUIZ 3 — déclencheurs réels en mode Diaporama.
Bonne réponse : B. Le bénéfice (420) mesure la performance du mois ; la variation de trésorerie (+60) mesure l'argent réellement gagné en caisse. L'écart s'explique par : l'augmentation du stock (l'argent est sur les étagères : 200), les ventes à crédit non encore payées (60), les retraits personnels (100). 420 − 200 − 60 − 100 = 60.
Prolongement : « Parmi ces trois causes, laquelle est la plus fréquente chez toi ? » On retrouvera ce mécanisme dans l'étude de cas (466 USD de résultat, +86,50 USD de trésorerie).`);

  // ============ 27. STOCK = ARGENT ============
  {
    const sl = newSlide("stockargent", 6, { title: "Ton stock, c'est de l'argent qui dort sur une étagère" });
    sl.addImage({ path: ILL("stock_etageres_3d"), x: 0.7, y: 1.55, w: 3.95 * 1094 / 1327, h: 3.95, objectName: "etageres", altText: "Étagères 3D de vêtements, sacs et boîtes à chaussures" });
    card(sl, [{ text: "436 USD", options: { bold: true, fontSize: 30, color: COL.red, breakLine: true, fontFace: FONT_HEAD } }, { text: "immobilisés dans 35 articles (fiche de stock du 31/03) : autant d'argent qui n'est pas dans ta caisse.", options: { fontSize: 12.5 } }],
      { x: 0.6, y: 5.6, w: 4.0, h: 1.1, fill: { color: COL.white }, margin: [0, 0, 0, 0], valign: "top" });
    const d = [
      ["Achats excessifs", "La caisse se vide pour remplir les étagères.", "Boxes"], ["Articles invendus", "Ils perdent de la valeur avec les saisons.", "Archive"],
      ["Mauvaise estimation de la demande", "On achète ce qu'on aime, pas ce qui se vend.", "Search"], ["Tailles ou couleurs peu demandées", "Le L et le bordeaux restent, le M et le noir manquent.", "Shirt"],
      ["Articles endommagés", "Humidité, poussière, mauvais pliage.", "PackageOpen"], ["Disparition de marchandises", "Sans comptage, impossible de le voir.", "Eye"],
    ];
    d.forEach(([t, dd, ic], i) => {
      const x = 5.0 + (i % 2) * 3.9, y = 1.55 + Math.floor(i / 2) * 1.42;
      box(sl, { x, y, w: 3.73, h: 1.27, fill: { color: i % 3 === 0 ? COL.redTint : COL.g1 } });
      iconCircle(sl, ic, x + 0.15, y + 0.2, 0.55, i % 3 === 0 ? COL.red : COL.navy, COL.white);
      T(sl, [{ text: t, options: { bold: true, breakLine: true, color: COL.navy } }, { text: dd, options: { fontSize: 11.5 } }], { x: x + 0.85, y: y + 0.12, w: 2.8, h: 1.05, fontSize: 13, valign: "middle" });
    });
    quote(sl, "Ton stock est un investissement, ta trésorerie est ton oxygène et ton bénéfice est un indicateur de performance.", 5.0, 5.9, 7.73, 0.78, { fontSize: 13.5 });
    sl.addNotes(`OBJECTIF : changer le regard de Billy sur son stock : chaque article sur l'étagère est de l'argent qui ne travaille pas tant qu'il n'est pas vendu.
Chiffre clé : 436 USD de stock (fiche de la diapositive suivante) = 436 USD qui ne sont pas disponibles pour payer, se rémunérer ou saisir une opportunité.
Dangers : achats excessifs (« le fournisseur faisait une promo ») ; invendus (fin de saison, mode qui passe) ; demande mal estimée (on achète selon ses goûts) ; tailles et couleurs peu demandées ; articles abîmés (humidité de la saison des pluies, poussière) ; disparitions (prêts, vols, erreurs de livraison).
Conséquence chiffrée : si 20 % du stock ne se vend jamais, ce sont 87 USD de perte sèche (20 % de 436) et autant d'argent bloqué jusque-là.
Question : « Quels articles sont chez toi depuis plus de deux mois ? Combien valent-ils au prix d'achat ? »`);
  }

  // ============ 28. FICHE DE STOCK (Outil 8) ============
  {
    const sl = newSlide("fichestock", 6, { title: "Outil 8 — Ta fiche de suivi des stocks" });
    const hl = (t) => ({ text: t, options: { fill: { color: COL.redTint }, color: COL.red, bold: true } });
    const hlr = (row) => row.map((c, i) => (i === 0 || i === 7 ? hl(c) : { text: c, options: { fill: { color: COL.redTint } } }));
    table(sl, ["Réf.", "Désignation", "Catégorie", "Taille", "Couleur", "Qté init.", "Entrées", "Sorties", "Stock", "Coût unit.", "Prix vente", "Valeur"], [
      ["R-101", "Robe wax cintrée", "Robe", "M", "Bleu", "6", "4", "7", "3", "23,00", "35,00", "69,00"],
      hlr(["R-102", "Robe wax cintrée", "Robe", "L", "Bleu", "5", "0", "1", "4", "23,00", "35,00", "92,00"]),
      ["S-210", "Sac cabas", "Sac", "U", "Noir", "8", "10", "12", "6", "16,00", "25,00", "96,00"],
      hlr(["S-211", "Sac cabas", "Sac", "U", "Bordeaux", "6", "0", "1", "5", "16,00", "25,00", "80,00"]),
      ["C-305", "Sandales tressées", "Chaussure", "38", "Camel", "4", "6", "8", "2", "11,00", "18,00", "22,00"],
      ["C-306", "Sandales tressées", "Chaussure", "41", "Camel", "4", "0", "0", "4", "11,00", "18,00", "44,00"],
      ["B-401", "Boucles d'oreilles", "Bijou", "U", "Doré", "20", "0", "9", "11", "3,00", "8,00", "33,00"],
      ["", "Total au 31/03", "", "", "", "53", "20", "38", "35", "", "", "436,00"],
    ], { x: 0.6, y: 1.55, w: 12.13, colW: [0.75, 1.9, 1.05, 0.65, 0.95, 0.85, 0.8, 0.8, 0.7, 0.88, 0.88, 0.92], align: ["left", "left", "left", "center", "left", "right", "right", "right", "right", "right", "right", "right"], fontSize: 11.5, headSize: 10.5, rowH: 0.38, totalRow: true });
    card(sl, [{ text: "Stock restant = Quantité initiale + Entrées − Sorties", options: { bold: true, breakLine: true } }, { text: "Valeur = Stock restant × Coût unitaire de revient", options: { bold: true } }],
      { x: 0.6, y: 5.15, w: 5.4, h: 1.5, fill: { color: COL.navyTint }, color: COL.navy, fontSize: 13, valign: "middle" });
    card(sl, [{ text: "Pourquoi distinguer tailles et couleurs ?", options: { bold: true, color: COL.red, breakLine: true, fontFace: FONT_HEAD } }, { text: "Même robe : la M s'est vendue 7 fois, la L une seule fois. Même sac : le noir 12 fois, le bordeaux une fois. Sans ce détail, Billy aurait racheté les mauvais articles." }],
      { x: 6.2, y: 5.15, w: 6.53, h: 1.5, fill: { color: COL.redTint }, fontSize: 12.5 });
    sl.addNotes(`OUTIL 8 — FICHE DE STOCK. Colonnes : référence, désignation, catégorie, taille, couleur, quantité initiale, entrées, sorties, stock restant, coût unitaire, prix de vente, valeur du stock.
Formules : stock restant = initial + entrées − sorties ; valeur = stock restant × coût unitaire de revient (on valorise au coût, pas au prix de vente : le stock n'est pas encore vendu).
Vérifications : R-101 6 + 4 − 7 = 3 → 3 × 23 = 69 ; R-102 5 − 1 = 4 → 92 ; S-210 8 + 10 − 12 = 6 → 96 ; S-211 6 − 1 = 5 → 80 ; C-305 4 + 6 − 8 = 2 → 22 ; C-306 4 → 44 ; B-401 20 − 9 = 11 → 33. Total : 53 + 20 − 38 = 35 articles ; 69 + 92 + 96 + 80 + 22 + 44 + 33 = 436 USD.
Une référence par combinaison modèle × taille × couleur : c'est la seule façon de voir que la robe L et le sac bordeaux ne tournent pas (lignes surlignées).
Bonne pratique : compter physiquement le stock chaque semaine et comparer à la fiche ; tout écart est une perte ou une erreur à expliquer. Mauvaise pratique : estimer le stock « à l'œil ».
Exercice : créer la fiche de 5 articles de Billy avec ses vraies quantités.`);
  }

  // ============ 29. DORMANTS ET RUPTURES ============
  {
    const sl = newSlide("dormants", 6, { title: "Éviter les stocks dormants et les ruptures" });
    // matrice 2x2
    const qx = 1.15, qy = 1.6, qw = 2.9, qh = 2.25;
    const Q = [
      ["Très rentable, se vend peu", "Robe wax taille L", "Commander à l'unité ou en précommande.", COL.navyTint, COL.navy, 0, 0],
      ["Très rentable, se vend vite", "Sac cabas noir", "Ne jamais être en rupture : stock minimum.", COL.navy, COL.white, 1, 0],
      ["Peu rentable, se vend peu", "Sandales pointure 41", "Écouler au prix plancher, puis arrêter.", COL.redTint, COL.red, 0, 1],
      ["Peu rentable, se vend vite", "Bijoux d'entrée de gamme", "Revoir le prix ou le fournisseur.", COL.g1, COL.black, 1, 1],
    ];
    Q.forEach(([t, ex, a, bg, fg, cx, cy]) => {
      card(sl, [{ text: t, options: { bold: true, fontSize: 13, breakLine: true, fontFace: FONT_HEAD } }, { text: "Ex. : " + ex, options: { fontSize: 11.5, italic: true, breakLine: true } }, { text: a, options: { fontSize: 12 } }],
        { x: qx + cx * (qw + 0.1), y: qy + cy * (qh + 0.1), w: qw, h: qh, fill: { color: bg }, color: fg, valign: "middle", margin: [0.12, 0.18, 0.12, 0.18], rectRadius: 0.05 });
    });
    T(sl, "RENTABILITÉ", { x: 0.6, y: 1.6, w: 0.4, h: 4.6, fontSize: 11, bold: true, color: COL.g5, align: "center", valign: "middle", vert: "vert270", charSpacing: 2 });
    T(sl, "Forte", { x: 0.55, y: 1.65, w: 0.55, h: 0.3, fontSize: 9.5, color: COL.g4, align: "center" });
    T(sl, "Faible", { x: 0.55, y: 5.8, w: 0.55, h: 0.3, fontSize: 9.5, color: COL.g4, align: "center" });
    T(sl, "Faible rotation", { x: 1.15, y: 6.25, w: 2.9, h: 0.3, fontSize: 11, bold: true, color: COL.g5, align: "center" });
    T(sl, "Forte rotation", { x: 4.15, y: 6.25, w: 2.9, h: 0.3, fontSize: 11, bold: true, color: COL.g5, align: "center" });
    // Stock minimum
    box(sl, { x: 7.45, y: 1.55, w: 5.28, h: 2.6, fill: { color: COL.navy } });
    T(sl, [
      { text: "STOCK MINIMUM (POINT DE COMMANDE)", options: { bold: true, fontSize: 11, color: COL.redPale, charSpacing: 1, breakLine: true } },
      { text: "Ventes par jour × délai fournisseur + stock de sécurité", options: { bold: true, fontSize: 14, breakLine: true, fontFace: FONT_HEAD } },
      { text: "Sac noir : 12 vendus en 30 jours = 0,4/jour. Délai 10 jours → 4 sacs, + 2 de sécurité = ", options: { fontSize: 12.5 } },
      { text: "recommander quand il en reste 6.", options: { fontSize: 12.5, bold: true, color: COL.redPale } },
    ], { x: 7.7, y: 1.72, w: 4.85, h: 2.3, color: COL.white, paraSpaceAfter: 6 });
    card(sl, [{ text: "Repérer un article dormant", options: { bold: true, color: COL.navy, breakLine: true, fontFace: FONT_HEAD } }, { text: "Aucune vente depuis 60 jours (hypothèse à adapter) ou moins d'une vente pour 5 pièces en stock." }],
      { x: 7.45, y: 4.3, w: 2.57, h: 1.55, fill: { color: COL.g1 }, fontSize: 11.5 });
    card(sl, [{ text: "Promo sans perte", options: { bold: true, color: COL.red, breakLine: true, fontFace: FONT_HEAD } }, { text: "Prix promo ≥ coût de revient. En dessous, seulement pour libérer un stock dormant, en connaissance de cause." }],
      { x: 10.16, y: 4.3, w: 2.57, h: 1.55, fill: { color: COL.redTint }, fontSize: 11.5 });
    card(sl, [{ text: "À toi : ", options: { bold: true } }, { text: "place tes 10 articles principaux dans la matrice." }], { x: 7.45, y: 6.0, w: 5.28, h: 0.62, fill: { color: COL.red }, color: COL.white, fontSize: 12.5, valign: "middle" });
    sl.addNotes(`OBJECTIF : savoir quoi racheter, quoi écouler, quoi arrêter.
Rotation : vitesse à laquelle un article se vend (nombre de ventes sur la période / quantité moyenne en stock). Rentabilité : marge unitaire ou taux de marque.
Matrice : forte rotation + rentable → priorité absolue, jamais de rupture (sac noir) ; forte rotation + peu rentable → produit d'appel utile mais prix ou fournisseur à revoir (bijoux d'entrée de gamme) ; faible rotation + rentable → commander petit, en précommande (robe L) ; faible rotation + peu rentable → écouler et arrêter (sandales 41).
Stock minimum : ventes moyennes par jour × délai d'approvisionnement + stock de sécurité. Sac noir : 12 ÷ 30 = 0,4 par jour ; délai 10 jours → 4 ; sécurité 2 → point de commande 6. Le stock de sécurité couvre un retard ou une hausse de ventes.
Promotions : calculer la nouvelle marge ; ne pas descendre sous le coût de revient, sauf décision consciente de liquider un dormant (mieux vaut récupérer 9 USD que garder un article invendable qui en a coûté 11).
Exercice : classer les 10 articles principaux de Billy dans la matrice et fixer un point de commande pour les 3 best-sellers.`);
  }

  // ============ 30. FOURNISSEURS ============
  {
    const sl = newSlide("fournisseurs", 6, { title: "Choisir et gérer tes fournisseurs" });
    T(sl, "Grille de comparaison (notes de 1 à 5, pondérées)", { x: 0.6, y: 1.55, w: 7.6, h: 0.32, fontSize: 14, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    const best = (t) => ({ text: t, options: { bold: true, color: COL.navy } });
    table(sl, ["Critère (poids)", "A · Grossiste local", "B · Importateur via intermédiaire", "C · Atelier local"], [
      ["Prix (25 %)", "3", best("5"), "3"], ["Qualité (25 %)", "4", "3", best("5")], ["Délai de livraison (15 %)", best("5"), "2", "4"],
      ["Fiabilité des quantités (15 %)", "4", "3", best("5")], ["Conditions de paiement (10 %)", "3", "2", best("4")], ["Retours et SAV (10 %)", "4", "2", best("5")],
      ["Note pondérée", "3,80", "3,15", { text: "4,25", options: { bold: true, color: COL.red } }],
    ], { x: 0.6, y: 1.95, w: 7.6, colW: [2.5, 1.55, 2.1, 1.45], align: ["left", "center", "center", "center"], fontSize: 12, headSize: 11, rowH: 0.42, totalRow: true });
    takeaway(sl, "LEÇON", "Le moins cher (B) n'est pas le meilleur : délais, qualité et retours coûtent aussi de l'argent.", 0.6, 5.45, 7.6, 0.9, { fontSize: 12.5 });
    box(sl, { x: 8.5, y: 1.55, w: 4.23, h: 5.1, fill: { color: COL.g1 } });
    T(sl, "Bonnes pratiques", { x: 8.7, y: 1.7, w: 3.9, h: 0.35, fontSize: 15, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    const bp = [["Comparer au moins 3 fournisseurs", "Scale"], ["Négocier : volume, paiement, retours", "Handshake"], ["Vérifier la qualité sur un échantillon", "BadgeCheck"], ["Compter les quantités à la réception", "ListChecks"], ["Évaluer les délais réels", "Clock"], ["Garder factures et preuves d'achat", "FileText"], ["2 fournisseurs par catégorie clé", "Users"]];
    bp.forEach(([t, ic], i) => {
      const y = 2.2 + i * 0.62;
      icon(sl, ic, 8.75, y + 0.08, 0.32, COL.red);
      T(sl, t, { x: 9.2, y, w: 3.4, h: 0.5, fontSize: 12.5, valign: "middle" });
    });
    sl.addNotes(`OBJECTIF : acheter mieux, pas seulement moins cher.
Grille : chaque critère est noté de 1 à 5 puis pondéré. Calculs : A = 3×0,25 + 4×0,25 + 5×0,15 + 4×0,15 + 3×0,10 + 4×0,10 = 0,75 + 1 + 0,75 + 0,6 + 0,3 + 0,4 = 3,80. B = 1,25 + 0,75 + 0,3 + 0,45 + 0,2 + 0,2 = 3,15. C = 0,75 + 1,25 + 0,6 + 0,75 + 0,4 + 0,5 = 4,25.
Les fournisseurs A, B, C sont fictifs. Les poids sont à adapter : si la trésorerie est tendue, les conditions de paiement pèsent plus ; si les retours clientes sont fréquents, la qualité pèse plus.
Bonnes pratiques : comparer au moins 3 offres ; négocier (remise sur volume, paiement en deux fois, reprise des articles défectueux) ; commander un échantillon avant un gros lot ; compter et vérifier devant le livreur ; noter les délais réellement constatés ; conserver factures et preuves de paiement (indispensables en cas de litige et pour calculer le coût de revient) ; garder un fournisseur de secours pour éviter la dépendance.
Exercice : remplir la grille pour les 2 ou 3 fournisseurs actuels de Billy.`);
  }

  // ============ 31. CYCLE DE COMMANDE (animé) ============
  {
    const sl = newSlide("cycle", 7, { title: "Le cycle d'une commande, étape par étape" });
    const st = [
      ["Commande reçue", "Noter cliente, article, taille, prix, adresse.", "MessageCircle"], ["Confirmation", "Confirmer par écrit le prix total + livraison.", "CircleCheck"],
      ["Vérification du paiement", "Voir l'argent sur ton compte, pas une capture.", "Smartphone"], ["Préparation", "Sortie de stock notée sur la fiche.", "PackageOpen"],
      ["Emballage", "Coût d'emballage compté dans le coût de revient.", "Package"], ["Livraison", "Bon de livraison : montant à encaisser, livreur.", "Truck"],
      ["Confirmation de réception", "Message ou photo de la cliente.", "UserCheck"], ["Clôture", "Argent reversé et rapproché le soir.", "Lock"],
    ];
    const a = anim("cycle");
    st.forEach(([t, c, ic], i) => {
      const x = 0.6 + i * 1.53;
      const names = [];
      if (i < 7) { const ln = `step_line${i}`; sl.addShape(S.LINE, { x: x + 1.12, y: 2.1, w: 0.7, h: 0, line: { color: COL.g3, width: 2, endArrowType: "triangle" }, objectName: ln }); names.push(ln); }
      const icn = iconCircle(sl, ic === "MessageCircle" ? "Smartphone" : ic, x + 0.33, 1.7, 0.8, i === 2 || i === 7 ? COL.red : COL.navy, COL.white, `step_ic${i}`);
      names.push(...icn);
      names.push(T(sl, `${i + 1}. ${t}`, { x: x - 0.02, y: 2.62, w: 1.48, h: 0.62, fontSize: 12, bold: true, color: COL.navy, align: "center", fontFace: FONT_HEAD, objectName: `step_t${i}` }));
      names.push(card(sl, c, { x: x + 0.02, y: 3.3, w: 1.4, h: 1.35, fill: { color: COL.g1 }, fontSize: 10.5, align: "center", valign: "middle", margin: [0.06, 0.06, 0.06, 0.06], objectName: `step_c${i}` }));
      a.main.push(names);
    });
    sl.addImage({ path: ILL("colis_3d"), x: 0.6, y: 4.95, w: 1.65 * 1502 / 1064, h: 1.65, objectName: "colis", altText: "Colis 3D prêt à être livré" });
    card(sl, [{ text: "Le contrôle financier ne s'arrête qu'à la clôture. ", options: { bold: true, color: COL.navy } }, { text: "Une commande livrée mais non encaissée n'est pas une vente terminée : elle reste dans ta liste « à encaisser » jusqu'au rapprochement du soir." }],
      { x: 3.2, y: 4.95, w: 9.53, h: 1.0, fill: { color: COL.navyTint }, fontSize: 13, valign: "middle" });
    icon(sl, "MousePointerClick", 3.2, 6.17, 0.3, COL.red);
    T(sl, "En diaporama, chaque clic fait avancer la commande d'une étape.", { x: 3.6, y: 6.15, w: 8, h: 0.35, fontSize: 12, color: COL.red, bold: true, valign: "middle" });
    sl.addNotes(`ANIMATION DU PARCOURS D'UNE COMMANDE (mode Diaporama) : chaque clic fait apparaître l'étape suivante (icône, titre, contrôle et flèche) en fondu. Huit clics pour arriver à la clôture. Dans le PDF, les huit étapes sont visibles.
Contrôle financier à chaque étape :
1. Commande reçue : la noter dans le tableau des commandes (Outil 9) dès réception.
2. Confirmation : répéter par écrit l'article, la taille, la couleur, le prix, les frais de livraison et l'adresse → moins d'annulations et de litiges.
3. Vérification du paiement : regarder l'historique du compte mobile money ou du compte bancaire ; ne jamais se fier à une capture d'écran ou un SMS transféré. Pour une première commande d'une cliente inconnue, demander un acompte.
4. Préparation : sortie de stock enregistrée (fiche de stock).
5. Emballage : son coût est déjà dans le coût de revient (0,50 USD par sac).
6. Livraison : remettre au livreur un bon (n° de commande, montant à encaisser).
7. Confirmation de réception : message ou photo de la cliente → preuve en cas de contestation.
8. Clôture : le livreur reverse l'argent le jour même ; rapprochement lors de la clôture du soir ; la commande passe en « soldée ».
Question : « À quelle étape as-tu déjà perdu de l'argent ? »`);
  }

  // ============ 32. LIVRAISONS (Outil 9) ============
  {
    const sl = newSlide("livraisons", 7, { title: "Les livraisons peuvent devenir une source de pertes" });
    T(sl, "7 situations à risque", { x: 0.6, y: 1.55, w: 4.2, h: 0.32, fontSize: 14, bold: true, color: COL.red, fontFace: FONT_HEAD });
    const sit = [["Cliente absente", "UserCheck"], ["Annulation après préparation", "Ban"], ["Adresse incorrecte", "MapPin"], ["Livraison non payée", "CircleX"], ["Livreur qui ne reverse pas tout", "HandCoins"], ["Article perdu ou endommagé", "PackageOpen"], ["Frais de livraison plus élevés que prévu", "Truck"]];
    sit.forEach(([t, ic], i) => {
      const y = 1.95 + i * 0.66;
      box(sl, { x: 0.6, y, w: 4.25, h: 0.56, fill: { color: COL.redTint } });
      icon(sl, ic, 0.75, y + 0.12, 0.32, COL.red);
      T(sl, t, { x: 1.2, y, w: 3.55, h: 0.56, fontSize: 12.5, valign: "middle" });
    });
    T(sl, "6 règles de livraison", { x: 5.15, y: 1.55, w: 7.5, h: 0.32, fontSize: 14, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    const rules = ["Confirmer chaque commande avant le départ", "Acompte pour les nouvelles clientes et les grosses commandes", "Tarif de livraison clair, par zone", "Preuve de livraison (message, photo)", "Livreur : reversement le jour même, noté", "Procédure de retour écrite et annoncée"];
    rules.forEach((t, i) => {
      const x = 5.15 + (i % 3) * 2.55, y = 1.95 + Math.floor(i / 3) * 0.98;
      card(sl, [{ text: `${i + 1}  `, options: { bold: true, color: COL.red, fontSize: 14 } }, { text: t }], { x, y, w: 2.43, h: 0.86, fill: { color: COL.navyTint }, fontSize: 11.5, valign: "middle", margin: [0.04, 0.1, 0.04, 0.12] });
    });
    T(sl, "Outil 9 — Suivi des commandes et livraisons", { x: 5.15, y: 4.0, w: 7.5, h: 0.32, fontSize: 13, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    table(sl, ["N°", "Cliente (commune)", "Article", "Montant", "Paiement", "Livreur", "Frais", "Statut"], [
      ["CMD-221", "Mme K. (Gombe)", "Robe R-101", "35", "Payé MM", "Patrick", "3", "Livrée · soldée"],
      ["CMD-222", "Mme N. (Lemba)", "2 sacs S-210", "50", "À la livraison", "Patrick", "4", "Livrée · 50 reversés"],
      ["CMD-223", "M. B. (Ngaliema)", "Sandales C-305", "18", "Acompte 9", "Jules", "4", { text: "Absent · 9 dus", options: { color: COL.red, bold: true } }],
      ["CMD-224", "Mme T. (Limete)", "2 boucles B-401", "16", "À la livraison", "Jules", "3", { text: "13 reversés · écart 3", options: { color: COL.red, bold: true } }],
    ], { x: 5.15, y: 4.37, w: 7.58, colW: [0.82, 1.4, 1.15, 0.7, 1.05, 0.65, 0.5, 1.31], align: ["left", "left", "left", "right", "left", "left", "right", "left"], fontSize: 10, headSize: 10, rowH: 0.38 });
    takeaway(sl, "À FAIRE", "Régler l'écart de 3 USD avec Jules avant toute nouvelle course.", 5.15, 6.35, 7.58, 0.38, { fontSize: 11 });
    T(sl, "", { x: 0.6, y: 6.6, w: 0.1, h: 0.1 });
    sl.addNotes(`OBJECTIF : transformer la livraison, source fréquente de pertes, en processus contrôlé.
Situations et coûts : cliente absente (course payée pour rien : 2 à 4 USD) ; annulation après préparation (temps + emballage) ; adresse incorrecte (deuxième course) ; livraison non payée (article perdu de vue) ; livreur qui ne reverse pas tout (écart de 3 USD sur CMD-224) ; article perdu ou endommagé (perte de son coût de revient) ; frais supérieurs aux prévisions (embouteillages, carburant, zones éloignées).
Règles : confirmation systématique ; acompte pour les nouvelles clientes, les grosses commandes et les zones éloignées (par exemple 30 à 50 % — hypothèse à adapter) ; grille tarifaire de livraison par commune ; preuve de livraison ; reversement le jour même avec un bon signé ; procédure de retour écrite (délai, état de l'article, frais).
Outil 9 : une ligne par commande, mise à jour à chaque étape. Statuts possibles : reçue, confirmée, payée/acompte, préparée, en livraison, livrée, soldée, annulée, retour.
Lecture de l'exemple : CMD-223 → la cliente était absente, 9 USD restent à encaisser et la deuxième course doit être facturée selon la règle annoncée ; CMD-224 → écart de 3 USD à régler.
Exercice : remplir l'outil 9 pour les commandes de la semaine.`);
  }

  // ============ 33. RETOURS (Outil 10) ============
  {
    const sl = newSlide("retours", 7, { title: "Retours et échanges : connaître leur vrai coût" });
    const types = [["Défaut de qualité", "Échange ou remboursement + réclamation au fournisseur."], ["Erreur de taille", "Échange ; frais de livraison selon ta politique annoncée."], ["Erreur de commande (la tienne)", "Échange à tes frais, rapidement."], ["Retour commercial (changement d'avis)", "Avoir plutôt que remboursement, si annoncé."], ["Échange", "Vérifier l'état de l'article avant d'accepter."]];
    types.forEach(([t, d], i) => {
      const y = 1.55 + i * 0.58;
      T(sl, [{ text: t + " — ", options: { bold: true, color: COL.navy } }, { text: d }], { x: 0.6, y, w: 5.6, h: 0.52, fontSize: 12, valign: "middle" });
      sl.addShape(S.LINE, { x: 0.6, y: y + 0.55, w: 5.6, h: 0, line: { color: COL.g2, width: 0.75 } });
    });
    card(sl, [{ text: "ARTICLE REVENDABLE", options: { bold: true, fontSize: 11, charSpacing: 1, color: COL.navyPale, breakLine: true } }, { text: "Perte : 2,50 USD", options: { bold: true, fontSize: 20, breakLine: true, fontFace: FONT_HEAD } }, { text: "Livraison aller 1 + retour 1 + frais de paiement 0,50. Le sac revient en stock à 14,50.", options: { fontSize: 11.5 } }],
      { x: 6.5, y: 1.55, w: 3.05, h: 2.85, fill: { color: COL.navy }, color: COL.white, valign: "top" });
    card(sl, [{ text: "ARTICLE PERDU OU ABÎMÉ", options: { bold: true, fontSize: 11, charSpacing: 1, color: COL.redPale, breakLine: true } }, { text: "Perte : 17,00 USD", options: { bold: true, fontSize: 20, breakLine: true, fontFace: FONT_HEAD } }, { text: "Sac perdu (12 + 2 + 0,50 = 14,50) + 2,50 de frais. Il faut vendre 2 sacs pour le compenser.", options: { fontSize: 11.5 } }],
      { x: 9.68, y: 1.55, w: 3.05, h: 2.85, fill: { color: COL.red }, color: COL.white, valign: "top" });
    T(sl, "Outil 10 — Fiche de suivi des retours et pertes", { x: 0.6, y: 4.55, w: 8, h: 0.32, fontSize: 13, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    table(sl, ["Date", "Commande", "Article", "Motif", "État", "Décision", "Coût pour Billy"], [
      ["07/03", "CMD-219", "Robe wax L (R-102)", "Erreur de taille", "Revendable", "Échange contre la taille M", "4,00 (2 courses)"],
      ["08/03", "CMD-215", "Sac cabas noir (S-210)", "Fermeture défectueuse", { text: "Non revendable", options: { color: COL.red, bold: true } }, "Remboursé 25 · réclamation fournisseur", "17,00 si refus du fournisseur"],
      ["09/03", "CMD-226", "Sandales 38 (C-305)", "Changement d'avis", "Revendable", "Avoir de 18 USD", "2,00"],
    ], { x: 0.6, y: 4.92, w: 12.13, colW: [0.75, 1.05, 2.0, 1.8, 1.4, 2.95, 2.18], align: ["left", "left", "left", "left", "left", "left", "right"], fontSize: 11, rowH: 0.42 });
    sl.addNotes(`OBJECTIF : traiter les retours avec méthode et en connaître le coût.
Effets financiers d'un retour (sac vendu 25, coût de revient 16 = 14,50 de stock + 0,50 frais de paiement + 1 livraison) :
• Article revendable : Billy rembourse 25 USD (ou fait un avoir), le chiffre d'affaires est annulé, le sac revient en stock pour 14,50. Les frais non récupérables sont perdus : livraison aller 1 + retour 1 + frais de paiement 0,50 = 2,50 USD.
• Article perdu ou abîmé : en plus des 2,50 de frais, Billy perd la valeur du sac en stock (12 + 2 + 0,50 = 14,50) → 17,00 USD. Avec une marge de 9 USD par sac, il faut près de 2 ventes (17 ÷ 9 = 1,9) pour compenser.
Traitement : défaut de qualité → réclamer au fournisseur (garder la facture et des photos) ; erreur de taille → échange, d'où l'importance du guide des tailles et de la confirmation ; erreur de Billy → échange à ses frais ; changement d'avis → politique claire annoncée avant l'achat (par exemple avoir sous 48 h, article non porté) ; échange → contrôler l'état.
Outil 10 : une ligne par retour ou perte, pour mesurer chaque mois le taux de retour et le coût total des pertes.
Exercice (exercice du module 7) : « Une cliente renvoie une robe à 35 USD (coût 23 : 21 de stock + 0,60 de frais de paiement + 1,40 de livraison) parce que la taille ne va pas ; la robe est revendable et la course retour coûte 1,40. Quelle est la perte ? » → 0,60 + 1,40 + 1,40 = 3,40 USD.`);
  }

  // ============ 34. PERTES INVISIBLES ============
  {
    const sl = newSlide("pertes", 8, { title: "Les petites fuites qui vident ta caisse" });
    const L = [["Petits retraits non notés (2 USD × 26 jours)", 52], ["Conversion USD/CDF au mauvais taux", 21], ["Frais oubliés dans les prix", 20], ["Faux paiement mobile money non vérifié", 18], ["Réductions accordées sans calcul", 15], ["Article endommagé ou manquant", 15], ["Écarts non reversés par le livreur", 12]];
    sl.addChart(pres.charts.BAR, [{ name: "USD par mois", labels: L.map(l => l[0]), values: L.map(l => l[1]) }], {
      x: 0.6, y: 1.5, w: 7.6, h: 4.3, barDir: "bar", chartColors: [COL.red], barGapWidthPct: 45,
      catAxisOrientation: "maxMin", showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 11, dataLabelColor: COL.black, dataLabelFontFace: "+mn-lt", dataLabelFormatCode: "0\" USD\"",
      catAxisLabelColor: COL.black, catAxisLabelFontSize: 11.5, catAxisLabelFontFace: "+mn-lt", valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" },
      showLegend: false, showTitle: true, title: "Estimation illustrative d'un mois de fuites (USD)", titleFontSize: 13, titleColor: COL.navy, titleFontFace: "+mn-lt", valAxisMaxVal: 65,
    });
    box(sl, { x: 8.5, y: 1.55, w: 4.23, h: 2.6, fill: { color: COL.navy } });
    T(sl, [{ text: "153 USD", options: { bold: true, fontSize: 40, breakLine: true, fontFace: FONT_HEAD } }, { text: "par mois, soit 36 % de l'excédent de 420 USD", options: { fontSize: 14, breakLine: true } }, { text: "≈ 1 836 USD par an", options: { fontSize: 16, bold: true, color: COL.redPale } }],
      { x: 8.75, y: 1.7, w: 3.85, h: 2.35, color: COL.white, valign: "middle" });
    card(sl, [{ text: "Autres fuites à surveiller : ", options: { bold: true, color: COL.navy } }, { text: "erreurs de calcul des prix, dépenses personnelles prises dans la caisse, retours mal gérés, clientes qui ne paient jamais." }],
      { x: 8.5, y: 4.3, w: 4.23, h: 1.5, fill: { color: COL.g1 }, fontSize: 12 });
    card(sl, [{ text: "À toi, Billy : ", options: { bold: true } }, { text: "pendant 7 jours, note chaque petite sortie non prévue et chaque écart de caisse, même de 1 USD. Fais le total : multiplie par 4 pour le mois, par 52 pour l'année." }],
      { x: 0.6, y: 5.95, w: 12.13, h: 0.72, fill: { color: COL.red }, color: COL.white, fontSize: 12.5, valign: "middle" });
    sl.addNotes(`OBJECTIF : rendre visibles les pertes invisibles. Les montants sont des estimations illustratives pour un mois.
Détail : retraits non notés 2 USD × 26 jours ouvrés = 52 ; conversion : une cliente paie 50 000 CDF un article de 20 USD calculé à 2 500 CDF/USD alors que le taux réel est de 2 800 (taux illustratif) → 50 000 ÷ 2 800 = 17,86 USD, perte 2,14 USD ; sur 10 ventes ≈ 21 USD ; frais oubliés : 20 articles vendus avec 1 USD de frais non intégrés = 20 ; faux SMS de paiement : 1 article de 18 USD livré sans paiement réel ; remises « pour faire plaisir » : 3 × 5 = 15 ; article abîmé ou manquant ≈ 15 ; écarts livreur : 4 × 3 = 12. Total : 52 + 21 + 20 + 18 + 15 + 15 + 12 = 153 USD par mois ; 153 ÷ 420 = 36 % ; 153 × 12 = 1 836 USD par an.
Parades : retraits notés ; prix en USD avec conversion au taux du jour affiché ; coût de revient complet ; vérification de chaque paiement sur le compte ; prix plancher ; inventaire hebdomadaire ; reversement livreur quotidien ; liste des créances clientes suivie chaque semaine (clientes insolvables : ne plus vendre à crédit au-delà d'un plafond).
Message : les petites pertes répétées représentent des sommes importantes — ici plus d'un tiers de l'excédent.`);
  }

  // ============ 35. MATRICE DES RISQUES ============
  {
    const sl = newSlide("risques", 8, { title: "Ta matrice des risques" });
    const lvl = (t) => ({ text: t, options: { bold: true, align: "center", color: t === "Élevé" || t === "Élevée" ? COL.white : COL.black, fill: { color: t === "Élevé" || t === "Élevée" ? COL.red : t === "Moyen" || t === "Moyenne" ? COL.navyPale : COL.g1 } } });
    const R = [
      ["Financier", "Retraits imprévus, achats excessifs", "Impossible de réassortir", "Moyenne", "Élevé", "Enveloppes, budget, seuil d'alerte", "Geler les dépenses, écouler le stock"],
      ["Vol", "Stock non compté, caisse ouverte", "Perte d'argent ou d'articles", "Moyenne", "Moyen", "Inventaire hebdo, caisse fermée", "Inventaire immédiat, revoir les accès"],
      ["Fraude", "Faux SMS, fausses captures", "Article livré non payé", "Élevée", "Moyen", "Vérifier le paiement sur le compte", "Bloquer le numéro, signaler"],
      ["Fournisseur", "Un seul fournisseur", "Rupture, hausse de prix", "Moyenne", "Élevé", "2 fournisseurs par catégorie clé", "Activer le fournisseur de secours"],
      ["Qualité", "Lot non vérifié", "Retours, réputation abîmée", "Moyenne", "Moyen", "Échantillon, contrôle à réception", "Réclamer, échanger vite"],
      ["Change", "Achats en USD, ventes en CDF", "Marge qui fond", "Élevée", "Moyen", "Prix en USD, taux du jour", "Réviser les prix en CDF"],
      ["Livraison", "Absence, livreur peu fiable", "Frais perdus, argent non reversé", "Élevée", "Moyen", "Confirmation, acompte, bon signé", "Facturer la 2e course, régulariser"],
      ["Destruction du stock", "Humidité, inondation, feu", "Valeur du stock perdue", "Faible", "Élevé", "Rangement surélevé, bâches", "Trier, puiser dans la réserve"],
      ["Numérique", "Compte piraté, téléphone perdu", "Clientes et données perdues", "Moyenne", "Élevé", "Double authentification, sauvegardes", "Récupérer le compte, prévenir"],
      ["Interruption", "Maladie, coupures, troubles", "Plus de ventes, charges qui restent", "Faible", "Élevé", "Fonds d'urgence, relais formé", "Utiliser la réserve, réduire les charges"],
    ].map(r => [{ text: r[0], options: { bold: true, color: COL.navy } }, r[1], r[2], lvl(r[3]), lvl(r[4]), r[5], r[6]]);
    table(sl, ["Risque", "Cause", "Conséquence", "Probabilité", "Impact", "Mesure préventive", "Si le risque se réalise"], R,
      { x: 0.6, y: 1.45, w: 12.13, colW: [1.5, 2.15, 2.05, 1.0, 0.8, 2.4, 2.23], fontSize: 10.5, headSize: 10.5, rowH: 0.46, margin: [0.02, 0.06, 0.02, 0.06] });
    sl.addNotes(`MATRICE DES RISQUES — 10 risques, chacun avec cause, conséquence, probabilité, impact, prévention et conduite à tenir. Les niveaux sont des estimations pour un petit commerce de mode à Kinshasa : Billy doit les réévaluer pour sa situation.
Lecture : on traite en priorité les risques à probabilité élevée (fraude au paiement, change, livraison) et ceux à impact élevé (financier, fournisseur, destruction, numérique, interruption).
Détails utiles :
• Fraude : faux SMS de crédit mobile money ou captures retouchées — règle absolue : ne livrer qu'après avoir vu le crédit dans l'historique officiel du compte.
• Change : si les achats se font en USD et certaines ventes en CDF, afficher les prix en USD et convertir au taux du jour (publié par la Banque Centrale du Congo ; le taux pratiqué par les changeurs peut différer).
• Numérique : activer la vérification en deux étapes sur WhatsApp, Instagram et Facebook ; sauvegarder la liste des clientes et les fiches (cloud ou carnet).
• Destruction : stock surélevé (palettes), housses ou bâches pendant la saison des pluies ; envisager une assurance si la valeur du stock devient importante (à étudier avec un assureur).
• Interruption : fonds d'urgence (diapositive suivante) et une personne de confiance capable d'assurer les livraisons.
Exercice : noter avec Billy les 3 risques les plus probables pour elle et décider d'une mesure préventive pour chacun cette semaine.`);
  }

  // ============ 36. FONDS D'URGENCE ============
  {
    const sl = newSlide("urgence", 8, { title: "Constituer ton fonds d'urgence, palier par palier" });
    const m = [], v = [];
    for (let i = 1; i <= 14; i++) { m.push("M" + i); v.push(60 * i); }
    sl.addChart(pres.charts.BAR, [{ name: "Réserve cumulée", labels: m, values: v }], {
      x: 0.6, y: 1.5, w: 6.6, h: 3.6, barDir: "col", chartColors: [COL.navy], barGapWidthPct: 40,
      showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 9, dataLabelColor: COL.g5, dataLabelFontFace: "+mn-lt",
      catAxisLabelColor: COL.g5, valAxisLabelColor: COL.g5, catAxisLabelFontSize: 10, valAxisLabelFontSize: 10, catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
      valGridLine: { color: "E4E7EB", size: 0.75 }, catGridLine: { style: "none" }, valAxisMaxVal: 900, valAxisMajorUnit: 300, showLegend: false,
      showTitle: true, title: "60 USD par mois : réserve cumulée (USD)", titleFontSize: 13, titleColor: COL.navy, titleFontFace: "+mn-lt",
    });
    T(sl, "Elle te protège en cas de :", { x: 0.6, y: 5.3, w: 6.6, h: 0.3, fontSize: 13, bold: true, color: COL.navy });
    const p = [["Baisse des ventes", "ChartLine"], ["Retard d'appro", "Hourglass"], ["Incident de livraison", "Truck"], ["Dépense imprévue", "Zap"], ["Période difficile", "ShieldAlert"]];
    p.forEach(([t, ic], i) => {
      const x = 0.6 + i * 1.33;
      box(sl, { x, y: 5.7, w: 1.25, h: 0.95, fill: { color: COL.g1 } });
      icon(sl, ic, x + 0.47, 5.78, 0.3, COL.navy);
      T(sl, t, { x: x + 0.04, y: 6.13, w: 1.17, h: 0.48, fontSize: 10, align: "center", valign: "middle" });
    });
    const st = [
      ["Palier 1 · 120 USD", "1 mois de charges fixes", "atteint au mois 2"],
      ["Palier 2 · 270 USD", "1 mois de charges fixes + rémunération", "atteint au mois 5"],
      ["Palier 3 · 810 USD", "3 mois de charges fixes + rémunération", "atteint au mois 14"],
    ];
    st.forEach(([t, d, w], i) => {
      const y = 1.55 + i * 1.18;
      card(sl, [{ text: t, options: { bold: true, fontSize: 15, breakLine: true, fontFace: FONT_HEAD } }, { text: d + " — ", options: { fontSize: 12 } }, { text: w, options: { fontSize: 12, bold: true, color: i === 2 ? COL.redPale : COL.navyPale } }],
        { x: 7.5, y, w: 5.23, h: 1.05, fill: { color: i === 2 ? COL.red : i === 1 ? COL.navyMid : COL.navy }, color: COL.white, valign: "middle" });
    });
    card(sl, [{ text: "Jamais pour : ", options: { bold: true, color: COL.red } }, { text: "achats impulsifs, dépenses personnelles, « bonne affaire » fournisseur. Si tu l'utilises, reconstitue-la en priorité dès le mois suivant." }],
      { x: 7.5, y: 5.2, w: 5.23, h: 1.45, fill: { color: COL.redTint }, fontSize: 12.5, valign: "middle" });
    sl.addNotes(`OBJECTIF : construire progressivement une réserve financière qui protège l'activité.
Méthode progressive : verser un montant fixe chaque mois dans l'enveloppe sécurité (60 USD dans le cas pédagogique), sur un support séparé, jusqu'à atteindre des paliers :
• Palier 1 = 1 mois de charges fixes (120 USD) → atteint au 2e mois (2 × 60).
• Palier 2 = 1 mois de charges fixes + rémunération minimale (120 + 150 = 270 USD) → atteint au 5e mois (300 ≥ 270 ; au 4e mois on n'a que 240).
• Palier 3 = 3 mois de charges fixes + rémunération (3 × 270 = 810 USD) → atteint au 14e mois (840 ≥ 810 ; 13 × 60 = 780 ne suffit pas).
Ces paliers sont des repères pédagogiques : plus l'activité est irrégulière (saisonnalité, fêtes, rentrée scolaire), plus la réserve doit être élevée.
Usage : baisse des ventes, retard d'approvisionnement, incident de livraison, dépense imprévue, période commerciale difficile. Interdits : achats impulsifs, dépenses personnelles, opportunités d'achat (elles relèvent de l'enveloppe croissance).
Règle : après utilisation, la reconstitution passe avant la croissance.
Exercice : « Quel est ton palier 1 ? Combien peux-tu verser chaque mois ? Dans combien de mois l'atteindras-tu ? »`);
  }

  // ============ 37. INDICATEURS ============
  {
    const sl = newSlide("kpis", 9, { title: "Les 12 indicateurs de Billy (exemple : avril)" });
    const K12 = [
      ["Chiffre d'affaires", "Somme des ventes nettes du mois", "1 730 USD", "Suivre la tendance mois par mois.", 1],
      ["Marge sur coût variable", "CA − coûts variables", "671 USD · 38,8 %", "Si elle baisse : prix, fournisseurs, livraison.", 1],
      ["Résultat opérationnel", "Marge − charges fixes − pertes", "466 USD", "Base de la répartition du mois.", 1],
      ["Trésorerie disponible", "Caisse + mobile money + compte", "366,50 USD", "Sous le seuil d'alerte : geler les dépenses.", 1],
      ["Charges mensuelles", "Total des charges fixes", "165 USD", "Chaque charge doit se justifier.", 0],
      ["Valeur du stock", "Σ quantités × coût unitaire", "659,50 USD", "Stock qui gonfle = caisse qui baisse.", 1],
      ["Rotation du stock", "Coût d'achat des ventes ÷ stock moyen", "1,6 fois/mois", "≈ 19 jours de stock : plus vite = mieux.", 0],
      ["Panier moyen", "CA ÷ commandes livrées", "37,61 USD", "Proposer un accessoire pour l'augmenter.", 0],
      ["Taux de retour", "Articles retournés ÷ articles vendus", "2,3 %", "Au-delà de 5 % : tailles et qualité.", 0],
      ["Livraisons réussies", "Réussies ÷ courses effectuées", "95,8 %", "Confirmer chaque commande avant départ.", 0],
      ["Commandes annulées", "Annulées ÷ commandes reçues", "8 %", "Acompte sur les commandes à risque.", 0],
      ["Rentabilité (catégorie)", "Marge de la catégorie ÷ ses ventes", "Bijoux 68,8 % · robes 40 %", "Mettre en avant ce qui rapporte.", 1],
    ];
    K12.forEach(([t, f, v, d, ess], i) => {
      const x = 0.6 + (i % 4) * 3.07, y = 1.5 + Math.floor(i / 4) * 1.72;
      box(sl, { x, y, w: 2.92, h: 1.6, fill: { color: ess ? COL.white : COL.g1 }, line: ess ? { color: COL.navy, width: 1.25 } : { type: "none" } });
      T(sl, `${i + 1}. ${t}`, { x: x + 0.14, y: y + 0.1, w: 2.3, h: 0.28, fontSize: 12, bold: true, color: COL.navy, fontFace: FONT_HEAD });
      if (ess) { box(sl, { x: x + 2.28, y: y + 0.1, w: 0.52, h: 0.24, fill: { color: COL.red }, rectRadius: 0.05 }); T(sl, "CLÉ", { x: x + 2.28, y: y + 0.1, w: 0.52, h: 0.24, fontSize: 8.5, bold: true, color: COL.white, align: "center", valign: "middle" }); }
      T(sl, f, { x: x + 0.14, y: y + 0.4, w: 2.66, h: 0.32, fontSize: 10, color: COL.g5, italic: true });
      T(sl, v, { x: x + 0.14, y: y + 0.72, w: 2.66, h: 0.36, fontSize: 15, bold: true, color: ess ? COL.red : COL.navy, fontFace: FONT_HEAD });
      T(sl, d, { x: x + 0.14, y: y + 1.1, w: 2.66, h: 0.44, fontSize: 10.5 });
    });
    sl.addNotes(`LES 12 INDICATEURS — valeurs calculées sur le mois d'avril de l'étude de cas. Les 6 indicateurs « CLÉ » sont prioritaires pour une petite activité ; les autres se suivent une fois la routine installée.
Calculs :
1. CA = 770 + 450 + 270 + 240 = 1 730 USD (ventes nettes des retours).
2. Marge sur coût variable = 1 730 − (945 coût d'achat + 96 livraisons + 18 frais mobile money) = 671 USD ; 671 ÷ 1 730 = 38,8 %.
3. Résultat opérationnel = 671 − 165 (charges fixes) − 40 (pertes) = 466 USD, avant rémunération de Billy et obligations.
4. Trésorerie disponible au 30 avril = 366,50 USD.
5. Charges fixes = 30 + 60 + 25 + 50 = 165 USD.
6. Valeur du stock fin avril = 659,50 USD (520 début + 139,50 d'augmentation).
7. Rotation = 945 ÷ stock moyen ((520 + 659,50) ÷ 2 = 589,75) = 1,60 fois par mois → 30 ÷ 1,6 ≈ 19 jours de stock.
8. Panier moyen = 1 730 ÷ 46 commandes livrées = 37,61 USD.
9. Taux de retour = 2 robes retournées ÷ 87 articles vendus (bruts) = 2,3 %.
10. Livraisons réussies = 46 ÷ 48 courses = 95,8 %.
11. Annulations = 4 ÷ 50 commandes reçues = 8 %.
12. Rentabilité par catégorie (marge sur coût d'achat ÷ ventes) : bijoux 165 ÷ 240 = 68,8 % ; sandales 123 ÷ 270 = 45,6 % ; sacs 189 ÷ 450 = 42 % ; robes 308 ÷ 770 = 40 %.
Interprétation : un indicateur seul ne dit rien ; on compare au mois précédent et à l'objectif. Chaque indicateur doit déboucher sur une décision.`);
  }

  // ============ 38. TABLEAU DE BORD (Outil 12) ============
  {
    const sl = newSlide("dashboard", 9, { title: "Outil 12 — Ton tableau de bord du mois (avril)" });
    const tiles = [["Ventes du mois", "1 730", "+25 % vs mars", COL.navy], ["Charges fixes", "165", "9,5 % du CA", COL.navyMid], ["Bénéfice estimé", "466", "avant rémunération", COL.red], ["Trésorerie", "366,50", "seuil d'alerte : 250", COL.black], ["Valeur du stock", "659,50", "+139,50 sur le mois", COL.g5]];
    tiles.forEach(([t, v, s, c], i) => {
      const x = 0.6 + i * 2.46;
      card(sl, [{ text: t, options: { fontSize: 11, breakLine: true, color: COL.navyPale } }, { text: v + " USD", options: { fontSize: 20, bold: true, breakLine: true, fontFace: FONT_HEAD } }, { text: s, options: { fontSize: 10, color: COL.navyPale } }],
        { x, y: 1.5, w: 2.31, h: 1.15, fill: { color: c }, color: COL.white, valign: "middle", margin: [0.06, 0.15, 0.06, 0.18] });
    });
    const chartBase = { catAxisLabelColor: COL.g5, valAxisLabelColor: COL.g5, catAxisLabelFontSize: 10, valAxisLabelFontSize: 10, catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", valGridLine: { color: "E4E7EB", size: 0.75 }, catGridLine: { style: "none" }, showLegend: false, showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 10, dataLabelColor: COL.black, dataLabelFontFace: "+mn-lt", titleFontSize: 12, titleColor: COL.navy, titleFontFace: "+mn-lt", showTitle: true, barGapWidthPct: 50 };
    sl.addChart(pres.charts.BAR, [{ name: "Ventes", labels: ["Janv.", "Févr.", "Mars", "Avril"], values: [1320, 1410, 1380, 1730] }], Object.assign({}, chartBase, { x: 0.6, y: 2.85, w: 3.95, h: 2.65, barDir: "col", chartColors: [COL.navy], title: "Ventes des 4 derniers mois (USD)", valAxisMaxVal: 2000, valAxisMajorUnit: 500 }));
    sl.addChart(pres.charts.BAR, [{ name: "Marge", labels: ["Robes", "Sacs", "Bijoux", "Sandales"], values: [308, 189, 165, 123] }], Object.assign({}, chartBase, { x: 4.72, y: 2.85, w: 3.95, h: 2.65, barDir: "col", chartColors: [COL.red], title: "Marge par catégorie (USD)", valAxisMaxVal: 400, valAxisMajorUnit: 100 }));
    card(sl, [{ text: "Les plus vendus (unités)", options: { bold: true, color: COL.navy, breakLine: true } }, { text: "Bijoux 30 · Robes 22 · Sacs 18 · Sandales 15" }], { x: 0.6, y: 5.65, w: 3.95, h: 1.0, fill: { color: COL.g1 }, fontSize: 11.5, valign: "middle" });
    card(sl, [{ text: "Les plus rentables (taux)", options: { bold: true, color: COL.navy, breakLine: true } }, { text: "Bijoux 68,8 % · Sandales 45,6 % · Sacs 42 % · Robes 40 %" }], { x: 4.72, y: 5.65, w: 3.95, h: 1.0, fill: { color: COL.g1 }, fontSize: 11.5, valign: "middle" });
    box(sl, { x: 8.85, y: 2.85, w: 3.88, h: 3.8, fill: { color: COL.white }, line: { color: COL.g2, width: 1 } });
    T(sl, "Risques et alertes", { x: 9.05, y: 2.95, w: 3.5, h: 0.35, fontSize: 14, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    const al = [
      [COL.red, "Stock dormant : 142,80 USD (sandales 41, robes XL)"], [COL.red, "Retraits personnels : 200 USD pour 150 prévus"],
      [COL.g4, "Créances clientes : 80 USD à encaisser"], [COL.g4, "Achats > coût des ventes : stock +139,50 USD"],
      [COL.g4, "Livraison : 100,50 USD, soit 5,8 % du CA"], [COL.navy, "Trésorerie au-dessus du seuil d'alerte"],
    ];
    al.forEach(([c, t], i) => {
      const y = 3.42 + i * 0.52;
      sl.addShape(S.OVAL, { x: 9.05, y: y + 0.12, w: 0.2, h: 0.2, fill: { color: c }, line: { type: "none" } });
      T(sl, t, { x: 9.4, y, w: 3.2, h: 0.46, fontSize: 11, valign: "middle" });
    });
    sl.addNotes(`OUTIL 12 — TABLEAU DE BORD MENSUEL : une seule page, lisible sans formation financière, mise à jour à la clôture du mois.
Contenu : ventes du mois, charges, bénéfice estimé, trésorerie disponible, valeur du stock, dépenses de livraison, articles les plus vendus, articles les plus rentables, risques et alertes.
Sources (étude de cas d'avril) : ventes 1 730 (+25 % : (1 730 − 1 380) ÷ 1 380 = 25,4 %) ; charges fixes 165 (165 ÷ 1 730 = 9,5 %) ; bénéfice estimé 466 avant rémunération et obligations ; trésorerie 366,50 ; stock 659,50 ; livraison 96 + 4,50 = 100,50 USD (5,8 % du CA).
Marge par catégorie (prix de vente − coût d'achat rendu boutique) : robes 770 − 462 = 308 ; sacs 450 − 261 = 189 ; bijoux 240 − 75 = 165 ; sandales 270 − 147 = 123.
Codes couleur des alertes : rouge = action immédiate ; gris = à surveiller ; bleu = situation saine. Seuil d'alerte de trésorerie fixé ici à 250 USD (hypothèse).
Lecture avec Billy : « Les ventes progressent fortement, mais l'argent est parti dans le stock et dans tes retraits. Ton prochain objectif n'est pas de vendre plus : c'est d'écouler le stock dormant et de respecter ta rémunération prévue. »
Version pratique : ce tableau peut être reproduit dans un cahier ou dans un tableur (une ligne par indicateur, une colonne par mois).`);
  }

  // ============ 39. CROISSANCE ============
  {
    const sl = newSlide("croissance", 9, { title: "Faire croître ton activité intelligemment" });
    sl.addImage({ path: ILL("croissance_3d"), x: 0.6, y: 1.55, w: 3.7, h: 3.7 * 1012 / 1220, objectName: "croissance", altText: "Barres de croissance 3D et piles de pièces" });
    quote(sl, "Le véritable objectif n'est pas seulement de vendre davantage, mais de construire une activité plus rentable, plus solide et plus autonome.", 0.6, 4.85, 3.7, 1.8, { fontSize: 12.5 });
    const L = [["Réinvestir une part des bénéfices", "Sprout"], ["Augmenter le stock progressivement", "Boxes"], ["Diversifier les produits", "Gem"], ["Améliorer l'expérience cliente", "Heart"], ["Fidéliser les clientes", "Users"],
      ["Promotions calculées", "Percent"], ["Optimiser les coûts d'approvisionnement", "Truck"], ["Développer les ventes en ligne", "Smartphone"], ["Améliorer la livraison", "PackageCheck"], ["Constituer un capital", "PiggyBank"]];
    L.forEach(([t, ic], i) => {
      const x = 4.6 + (i % 2) * 4.1, y = 1.55 + Math.floor(i / 2) * 0.6;
      box(sl, { x, y, w: 3.98, h: 0.5, fill: { color: COL.g1 } });
      icon(sl, ic, x + 0.12, y + 0.1, 0.3, COL.navy);
      T(sl, t, { x: x + 0.55, y, w: 3.35, h: 0.5, fontSize: 12.5, valign: "middle" });
    });
    box(sl, { x: 4.6, y: 4.65, w: 8.13, h: 2.0, fill: { color: COL.navy } });
    T(sl, "INVESTIR OU SIMPLEMENT DÉPENSER ? LE TEST EN 3 QUESTIONS", { x: 4.85, y: 4.78, w: 7.7, h: 0.3, fontSize: 11, bold: true, color: COL.redPale, charSpacing: 1 });
    const q = ["Est-ce que cela va générer des ventes ou des économies mesurables ?", "Puis-je le payer avec l'enveloppe croissance, sans toucher au stock ni à la réserve ?", "Comment saurai-je dans 30 à 60 jours si cela a rapporté ?"];
    q.forEach((t, i) => {
      T(sl, [{ text: `${i + 1}   `, options: { bold: true, color: COL.redPale } }, { text: t }], { x: 4.85, y: 5.15 + i * 0.47, w: 7.7, h: 0.42, fontSize: 12.5, color: COL.white, valign: "middle" });
    });
    sl.addNotes(`OBJECTIF : grandir sans se fragiliser.
Leviers : réinvestir une part des bénéfices (enveloppe croissance) ; augmenter le stock par paliers, sur les best-sellers d'abord ; diversifier vers des produits à forte marge (les bijoux d'avril : 68,8 %) ; améliorer l'expérience cliente (photos, conseils de taille, emballage) ; fidéliser (liste de diffusion, offre pour la 3e commande) ; promotions calculées ; optimiser l'approvisionnement (regrouper les achats, négocier) ; développer les ventes sur les réseaux sociaux (régularité des publications, statuts WhatsApp, lives) ; améliorer la livraison (délais, zones, suivi) ; constituer progressivement un capital (laisser chaque mois une part de l'excédent dans l'activité).
Investir vs dépenser : un investissement a un objectif chiffré et un retour mesurable (ex. 50 USD de publicité ciblée → combien de commandes ?). Une dépense « parce que l'argent est là » n'en a pas.
Exemple : Billy hésite entre un nouveau téléphone à 250 USD et un stock de bijoux à 100 USD. Le test : le téléphone actuel l'empêche-t-il de vendre ? Les bijoux ont-ils déjà prouvé qu'ils se vendent ? Lequel se paie avec l'enveloppe croissance sans toucher au reste ?`);
  }

  // ============ 40. DÉCISION (interactif) ============
  {
    const sl = newSlide("decision", 9, { title: "Mise en situation : Billy doit décider" });
    card(sl, [{ text: "LA SITUATION", options: { bold: true, fontSize: 11, charSpacing: 1.2, color: COL.redPale, breakLine: true } },
      { text: "Un fournisseur propose 40 sacs cabas à 10 USD au lieu de 12, valable 48 heures (400 USD).", options: { bold: true, breakLine: true } },
      { text: "Caisse : 600 USD, dont 150 de réserve, 55 de provision pour obligations et 395 dans l'enveloppe stock. Billy vend 18 sacs par mois et doit réassortir ses robes, son best-seller, cette semaine." }],
    { x: 0.6, y: 1.55, w: 5.1, h: 2.3, fill: { color: COL.navy }, color: COL.white, fontSize: 12.5, valign: "middle", paraSpaceAfter: 6 });
    const O = [
      ["A", "Acheter les 40 sacs (400 USD)"], ["B", "Négocier 20 sacs à 10,50 USD (210 USD)"], ["C", "Refuser l'offre"],
    ];
    const C = [
      ["Risqué", COL.red, "L'enveloppe stock (395) ne suffit pas : 5 USD pris sur les provisions et plus rien pour les robes → rupture sur ton best-seller. Il reste 200 USD : la réserve (150) et 50 de provisions. 40 sacs ÷ 18 par mois = plus de 2 mois de stock immobilisé. Économie théorique : 80 USD (2 × 40), seulement si tout se vend."],
      ["La meilleure décision", COL.navy, "Payé avec l'enveloppe stock : il reste 185 USD pour réassortir les robes. Réserve et provisions intactes. 20 sacs ≈ 1 mois de ventes. Économie : 1,50 × 20 = 30 USD, sans mettre la trésorerie en danger."],
      ["Prudent, mais une occasion manquée", COL.g5, "Aucun risque : la trésorerie est préservée. Mais Billy renonce à une économie de 30 à 80 USD sur un produit qui se vend bien. Acceptable si le fournisseur est inconnu ou la qualité douteuse."],
    ];
    const a = anim("decision");
    const cn = C.map((_, i) => `rev_cons${i}`);
    card(sl, [{ text: "À toi de décider, Billy.", options: { bold: true, fontSize: 18, breakLine: true, color: COL.navy, fontFace: FONT_HEAD } }, { text: "Clique sur une option : ses conséquences financières s'affichent ici. Tu peux comparer les trois.", options: { fontSize: 14 } }],
      { x: 6.0, y: 1.55, w: 6.73, h: 5.1, fill: { color: COL.g1 }, valign: "middle", margin: [0.3, 0.5, 0.3, 0.5], objectName: "rev_intro_dec" });
    [0, 2, 1].forEach(i => {
      const [v, c, t] = C[i];
      card(sl, [{ text: `OPTION ${O[i][0]} — ${O[i][1]}`, options: { bold: true, fontSize: 12, charSpacing: 0.5, color: COL.white, breakLine: true } }, { text: v, options: { bold: true, fontSize: 24, breakLine: true, fontFace: FONT_HEAD } }, { text: t, options: { fontSize: 14.5 } }],
        { x: 6.0, y: 1.55, w: 6.73, h: 5.1, fill: { color: c }, color: COL.white, valign: "middle", margin: [0.3, 0.45, 0.3, 0.45], objectName: cn[i], paraSpaceAfter: 8 });
    });
    O.forEach(([l, t], i) => {
      const y = 4.05 + i * 0.88;
      const nm = card(sl, [{ text: `${l}   `, options: { bold: true, color: COL.red, fontSize: 18, fontFace: FONT_HEAD } }, { text: t }], { x: 0.6, y, w: 5.1, h: 0.76, fill: { color: COL.white }, line: { color: COL.navy, width: 1.25 }, color: COL.navy, fontSize: 14, valign: "middle", margin: [0.03, 0.15, 0.03, 0.25], objectName: `trig_dec${i}` });
      a.triggers.push({ trigger: [nm], show: [cn[i]], hide: cn.filter((_, k) => k !== i).concat(["rev_intro_dec"]), effect: "zoom" });
    });
    sl.addNotes(`MISE EN SITUATION AVEC CONSÉQUENCES (interactive en diaporama : un clic sur A, B ou C affiche ses conséquences ; dans le PDF, la meilleure option B est visible).
Calculs :
A. 400 USD > 395 de l'enveloppe stock : il faut prendre 5 USD sur la provision pour obligations (reste 50) ; il ne reste rien pour les robes. Caisse après achat : 600 − 400 = 200 USD (150 de réserve + 50 de provision). Stock de sacs : 40 ÷ 18 = 2,2 mois. Économie théorique : (12 − 10) × 40 = 80 USD, à condition de tout vendre ; risque de rupture sur les robes (marge 12 USD par robe perdue à chaque vente manquée).
B. 20 × 10,50 = 210 USD, payés par l'enveloppe stock : il reste 395 − 210 = 185 USD pour les robes. Économie : (12 − 10,50) × 20 = 30 USD. Stock de sacs : 20 ÷ 18 ≈ 1,1 mois. Réserve et provisions intactes.
C. Aucune dépense, aucune économie.
Ce qu'il faut retenir : une « bonne affaire » n'en est une que si elle se paie avec l'argent prévu pour cela et si le stock acheté se vend vite. Négocier un lot plus petit est souvent possible : il faut oser le demander.`);
  }

  // ============ 41. ERREURS DE CROISSANCE ============
  {
    const sl = newSlide("erreurscroissance", 9, { title: "Grandir sans se fragiliser : deux façons de faire" });
    const bad = [["Augmente ses achats sans étudier la demande", "stock dormant, caisse vide"], ["Dépense tout son bénéfice", "aucune réserve au premier coup dur"], ["Accumule les invendus", "argent bloqué, soldes à perte"], ["Néglige le suivi de sa trésorerie", "découvre les trous trop tard"], ["Baisse ses prix sans calcul", "travaille plus pour gagner moins"], ["Grandit sans organiser ses opérations", "erreurs de livraison, clientes perdues"]];
    const good = [["Analyse les ventes avant de réassortir", "achète ce qui se vend"], ["Suit ses marges", "sait où elle gagne vraiment"], ["Maintient une réserve", "traverse les mois faibles"], ["Contrôle ses dépenses", "garde ce qu'elle gagne"], ["Fidélise ses clientes", "ventes régulières, moins de pub"], ["Investit progressivement", "croissance financée sans dette"], ["Suit ses indicateurs", "décide sur des chiffres"]];
    box(sl, { x: 0.6, y: 1.55, w: 5.95, h: 5.1, fill: { color: COL.redTint } });
    box(sl, { x: 6.78, y: 1.55, w: 5.95, h: 5.1, fill: { color: COL.navyTint } });
    iconCircle(sl, "TriangleAlert", 0.8, 1.7, 0.5, COL.red, COL.white);
    T(sl, "Billy qui fragilise son business", { x: 1.45, y: 1.7, w: 5.0, h: 0.5, fontSize: 15, bold: true, color: COL.red, valign: "middle", fontFace: FONT_HEAD });
    iconCircle(sl, "Landmark", 6.98, 1.7, 0.5, COL.navy, COL.white);
    T(sl, "Billy qui construit un business solide", { x: 7.63, y: 1.7, w: 5.0, h: 0.5, fontSize: 15, bold: true, color: COL.navy, valign: "middle", fontFace: FONT_HEAD });
    bad.forEach(([t, c], i) => T(sl, [{ text: t, options: { bold: true, breakLine: true } }, { text: "→ " + c, options: { color: COL.red } }], { x: 0.85, y: 2.35 + i * 0.7, w: 5.5, h: 0.64, fontSize: 12.5 }));
    good.forEach(([t, c], i) => T(sl, [{ text: t, options: { bold: true, breakLine: true } }, { text: "→ " + c, options: { color: COL.navy } }], { x: 7.03, y: 2.35 + i * 0.6, w: 5.5, h: 0.56, fontSize: 12.5 }));
    sl.addNotes(`OBJECTIF : comparer deux trajectoires et faire choisir la sienne à Billy.
Lire chaque ligne avec sa conséquence. Exemples chiffrés tirés de la formation : achats sans analyse → 142,80 USD de stock dormant en avril ; baisse de prix sans calcul → une promo de −20 % sur le sac oblige à vendre 2,25 fois plus ; trésorerie non suivie → semaine 2 à 195 USD seulement après le réassort ; bénéfice entièrement dépensé → aucune réserve quand un fournisseur est en retard.
À l'inverse : analyser les ventes (fiche de stock par taille et couleur), suivre les marges (tableau de fixation des prix), garder une réserve (paliers), contrôler les dépenses (suivi des charges), fidéliser (une cliente fidèle coûte moins cher en publicité), investir par paliers, suivre les 6 indicateurs clés.
Question : « Dans quelle colonne te reconnais-tu aujourd'hui pour chaque ligne ? Quelle est la première habitude à changer ? »`);
  }

  // ============ 42. ROUTINE ============
  {
    const sl = newSlide("routine", 10, { title: "Ta routine financière" });
    const R = [
      ["Chaque jour", "15 minutes, le soir", "Sun", COL.navy, ["Enregistrer les ventes", "Enregistrer les dépenses", "Contrôler les paiements", "Vérifier la caisse", "Suivre les livraisons"]],
      ["Chaque semaine", "45 minutes, le dimanche", "CalendarRange", COL.navyMid, ["Faire le point sur les ventes", "Vérifier les dépenses", "Compter le stock", "Identifier les problèmes", "Anticiper les achats"]],
      ["Chaque mois", "2 heures, le dernier jour", "CalendarCheck", COL.red, ["Faire la clôture financière", "Calculer les marges", "Analyser les charges", "Évaluer le bénéfice", "Fixer ta rémunération", "Alimenter les réserves", "Préparer le budget suivant"]],
    ];
    R.forEach(([t, d, ic, c, items], i) => {
      const x = 0.6 + i * 4.1;
      box(sl, { x, y: 1.55, w: 3.93, h: 4.55, fill: { color: COL.white }, line: { color: COL.g2, width: 1 }, shadow: true });
      box(sl, { x, y: 1.55, w: 3.93, h: 1.05, fill: { color: c }, rectRadius: 0.08 });
      icon(sl, ic, x + 0.2, 1.8, 0.55, COL.white);
      T(sl, [{ text: t, options: { bold: true, fontSize: 17, breakLine: true, fontFace: FONT_HEAD } }, { text: d, options: { fontSize: 11.5 } }], { x: x + 0.95, y: 1.6, w: 2.9, h: 0.95, color: COL.white, valign: "middle" });
      items.forEach((it, k) => {
        const y = 2.8 + k * 0.46;
        sl.addShape(S.ROUNDED_RECTANGLE, { x: x + 0.22, y: y + 0.08, w: 0.24, h: 0.24, fill: { color: COL.white }, line: { color: c, width: 1.25 }, rectRadius: 0.04 });
        T(sl, it, { x: x + 0.6, y, w: 3.2, h: 0.4, fontSize: 12.5, valign: "middle" });
      });
    });
    takeaway(sl, "ASTUCE", "Bloque ces trois rendez-vous dans ton agenda comme des rendez-vous clientes : ils ne se déplacent pas.", 0.6, 6.25, 12.13, 0.45, { fontSize: 12, fill: { color: COL.navyTint }, labelColor: COL.navy });
    sl.addNotes(`OBJECTIF : transformer les bonnes intentions en habitudes.
Quotidien (15 min) : journal de caisse, dépenses, vérification des paiements, clôture de caisse, suivi des livraisons et des reversements.
Hebdomadaire (45 min) : total des ventes de la semaine vs objectif ; dépenses vs budget ; comptage du stock (au moins les best-sellers) ; problèmes de la semaine (retours, retards, écarts) ; achats de la semaine suivante (point de commande).
Mensuel (2 h) : clôture (ventes, coûts, charges, pertes, résultat) ; marges par catégorie ; analyse des charges ; bénéfice ; rémunération ; alimentation des enveloppes (obligations, réserve, croissance) ; budget du mois suivant ; mise à jour du tableau de bord.
Conseil : créer un petit classeur ou un fichier avec les 12 outils de cette formation, dans l'ordre de la routine. Les cases à cocher de la diapositive peuvent être imprimées.
Question : « À quelle heure feras-tu ta clôture quotidienne ? Quel jour pour le point hebdomadaire ? »`);
  }

  // ============ 43. ÉTUDE DE CAS — ÉNONCÉ ============
  {
    const sl = newSlide("casenonce", 10, { title: "Étude de cas : le mois d'avril de Billy" });
    T(sl, "Outil 2 — Tableau de suivi des ventes (avril)", { x: 0.6, y: 1.5, w: 7.7, h: 0.32, fontSize: 13, bold: true, color: COL.navy, fontFace: FONT_HEAD });
    table(sl, ["Catégorie", "Qté vendue (nette)", "Prix unitaire", "Chiffre d'affaires", "Coût d'achat unit.*", "Coût d'achat total"], [
      ["Robes", "22", "35,00", "770,00", "21,00", "462,00"], ["Sacs", "18", "25,00", "450,00", "14,50", "261,00"],
      ["Sandales", "15", "18,00", "270,00", "9,80", "147,00"], ["Bijoux", "30", "8,00", "240,00", "2,50", "75,00"], ["Total", "85", "", "", "", ""],
    ], { x: 0.6, y: 1.87, w: 7.7, colW: [1.3, 1.35, 1.1, 1.35, 1.35, 1.25], align: ["left", "right", "right", "right", "right", "right"], fontSize: 11, headSize: 10, rowH: 0.34, totalRow: true });
    T(sl, "* achat + transport + emballage, hors livraison et frais de paiement.", { x: 0.6, y: 3.95, w: 7.7, h: 0.25, fontSize: 9.5, italic: true, color: COL.g5 });
    card(sl, [
      { text: "Autres données du mois", options: { bold: true, color: COL.navy, breakLine: true, fontSize: 12.5, fontFace: FONT_HEAD } },
      { text: "Retours : 2 robes remboursées (70 USD) : 1 remise en stock, 1 abîmée.", options: { bullet: true, breakLine: true } },
      { text: "Livraisons payées : 96 USD (48 courses) + 4,50 pour les retours. Frais mobile money : 18 USD.", options: { bullet: true, breakLine: true } },
      { text: "Charges fixes : internet 30, publicité 60, transport 25, local de stockage 50.", options: { bullet: true, breakLine: true } },
      { text: "Un sac disparu pendant une livraison (coût d'achat 14,50).", options: { bullet: true, breakLine: true } },
      { text: "Caisse au 1er avril : 280. Encaissé : 1 720 sur les ventes + 40 de créances de mars. 80 USD de ventes d'avril restent dus.", options: { bullet: true, breakLine: true } },
      { text: "Décaissé : achats 1 120, livraisons 100,50, frais MM 18, charges fixes 165, remboursements 70, retraits de Billy 200.", options: { bullet: true, breakLine: true } },
      { text: "Invendus : 6 sandales pointure 41 et 4 robes XL depuis 60 jours (142,80 USD).", options: { bullet: true } },
    ], { x: 0.6, y: 4.25, w: 7.7, h: 2.42, fill: { color: COL.g1 }, fontSize: 10.5, paraSpaceAfter: 1, margin: [0.08, 0.14, 0.06, 0.14] });
    box(sl, { x: 8.55, y: 1.5, w: 4.18, h: 5.17, fill: { color: COL.navy } });
    T(sl, "TA MISSION, BILLY", { x: 8.8, y: 1.65, w: 3.7, h: 0.3, fontSize: 11, bold: true, color: COL.redPale, charSpacing: 1.2 });
    const tasks = ["Détermine le chiffre d'affaires.", "Calcule les coûts variables.", "Identifie les charges fixes.", "Calcule le résultat.", "Détermine la trésorerie de fin de mois.", "Identifie les pertes.", "Propose une répartition de l'excédent.", "Formule trois décisions."];
    tasks.forEach((t, i) => {
      T(sl, [{ text: `${i + 1}  `, options: { bold: true, color: COL.redPale } }, { text: t }], { x: 8.8, y: 2.02 + i * 0.47, w: 3.75, h: 0.42, fontSize: 12.5, color: COL.white, valign: "middle" });
    });
    navButton(sl, "Voir la correction  →", idx("cascorrection"), 8.8, 5.95, 3.68, { h: 0.5, fill: COL.red, line: COL.red, color: COL.white, fontSize: 13 });
    sl.addNotes(`ÉTUDE DE CAS COMPLÈTE — données fictives mais réalistes, cohérentes entre elles (toutes les sommes ont été vérifiées).
Déroulé conseillé : 20 à 30 minutes. Billy travaille avec une calculatrice ; l'accompagnateur n'aide qu'à la lecture des données. Le bouton « Voir la correction » mène à la diapositive suivante.
Détail des données :
• Ventes brutes : 24 robes (840), 18 sacs (450), 15 sandales (270), 30 bijoux (240) = 1 800 USD ; 2 robes retournées et remboursées (70) → ventes nettes 1 730.
• Coût d'achat rendu boutique des articles vendus (net) : 462 + 261 + 147 + 75 = 945.
• Livraisons : 48 courses × 2 USD = 96 (46 commandes livrées + 2 échecs), plus 4,50 pour les retours. Frais mobile money : 18.
• Charges fixes : 30 + 60 + 25 + 50 = 165.
• Pertes : robe abîmée (coût d'achat 21), sac disparu (14,50), livraisons des retours (4,50).
• Trésorerie : solde initial 280 ; encaissements 1 720 (1 800 − 80 non encore payés) + 40 de créances de mars = 1 760 ; décaissements 1 120 + 100,50 + 18 + 165 + 70 + 200 = 1 673,50.
• Stock : 520 USD au 1er avril ; achats 1 120 ; coût d'achat des ventes 945 ; articles perdus 35,50 → stock fin = 520 + 1 120 − 945 − 35,50 = 659,50.
• Commandes : 50 reçues, 4 annulées, 46 livrées.`);
  }

  // ============ 44. CORRECTION ============
  {
    const sl = newSlide("cascorrection", 10, { title: "Étude de cas : la correction détaillée" });
    const A = [
      ["Chiffre d'affaires", "770 + 450 + 270 + 240 = 1 730 USD de ventes nettes (1 800 brutes − 70 de retours)."],
      ["Coûts variables", "945 (achats) + 96 (livraisons) + 18 (frais MM) = 1 059 USD. Marge : 671 USD, soit 38,8 %."],
      ["Charges fixes", "30 + 60 + 25 + 50 = 165 USD."],
      ["Résultat", "671 − 165 − 40 de pertes = 466 USD, avant rémunération et obligations."],
      ["Trésorerie", "280 + 1 760 − 1 673,50 = 366,50 USD. Seulement +86,50 : stock +139,50, créances +40, retraits 200."],
      ["Pertes", "Robe abîmée 21 + sac disparu 14,50 + livraisons 4,50 = 40 USD. À surveiller : 142,80 de stock dormant, 80 de créances."],
      ["Répartition (466)", "Rémunération 150 · obligations 55 · sécurité 60 · croissance 0 · reste dans l'activité 201. Les 50 USD retirés en trop manquent aux provisions."],
      ["3 décisions", "1. Limiter les achats au coût des ventes. 2. Écouler sandales 41 et robes XL au-dessus du coût. 3. Encaisser les 80 USD dus et exiger un acompte."],
    ];
    A.forEach(([t, d], i) => {
      const x = 0.6 + (i % 4) * 3.07, y = 1.5 + Math.floor(i / 4) * 2.6;
      box(sl, { x, y, w: 2.92, h: 2.45, fill: { color: i === 4 || i === 6 ? COL.navyTint : COL.g1 } });
      sl.addShape(S.OVAL, { x: x + 0.15, y: y + 0.15, w: 0.48, h: 0.48, fill: { color: i === 3 || i === 4 ? COL.red : COL.navy }, line: { type: "none" } });
      T(sl, String(i + 1), { x: x + 0.15, y: y + 0.15, w: 0.48, h: 0.48, fontSize: 15, bold: true, color: COL.white, align: "center", valign: "middle" });
      T(sl, t, { x: x + 0.75, y: y + 0.15, w: 2.1, h: 0.48, fontSize: 13.5, bold: true, color: COL.navy, valign: "middle", fontFace: FONT_HEAD });
      T(sl, d, { x: x + 0.15, y: y + 0.75, w: 2.65, h: 1.65, fontSize: 11.5 });
    });
    sl.addNotes(`CORRECTION DÉTAILLÉE (tous les calculs vérifiés).
1. CA net = 1 730 USD (brut 1 800 − retours 70).
2. Coûts variables = 945 + 96 + 18 = 1 059. Marge sur coût variable = 1 730 − 1 059 = 671 ; 671 ÷ 1 730 = 38,8 %.
3. Charges fixes = 165.
4. Résultat = 671 − 165 − 40 = 466 USD (avant rémunération de Billy et avant obligations fiscales).
5. Trésorerie fin = 280 + 1 760 − 1 673,50 = 366,50 USD. Rapprochement : 466 (résultat) − 139,50 (hausse du stock : 1 120 achetés − 945 vendus − 35,50 perdus) − 40 (hausse des créances : +80 − 40) − 200 (retraits) = +86,50 = 366,50 − 280. ✔
6. Pertes = 21 + 14,50 + 4,50 = 40 USD. Risques : 142,80 de stock dormant (6 × 9,80 + 4 × 21) et 80 de créances.
7. Répartition proposée de l'excédent de 466 : rémunération 150 (plan) ; obligations 55 (illustratif) ; sécurité 60 ; croissance 0 (la croissance a déjà été « financée » par la hausse du stock) ; restent dans l'activité 201 = 139,50 (stock) + 40 (créances) + 21,50 (caisse). Total : 150 + 55 + 60 + 0 + 201 = 466. Billy ayant retiré 200 au lieu de 150, les 50 USD en trop correspondent à ce qui manque pour financer les provisions en caisse (66,50 disponibles au lieu de 115) : à régulariser sur la rémunération de mai.
8. Décisions possibles : plafonner les achats de mai au coût des ventes (≈ 945) tant que le stock dormant n'est pas écoulé ; écouler sandales 41 et robes XL (ex. sandales à 12 USD > 9,80 + frais) ; relancer les 80 USD de créances et exiger un acompte des nouvelles clientes ; pousser les bijoux (68,8 % de taux de marque) ; respecter la rémunération de 150 USD.
Débriefing : « Ton mois a été très bon en ventes (+25 %), mais ta caisse n'en a presque pas profité. Pourquoi ? Que changes-tu dès lundi ? »`);
  }

  // ============ 45. GRAND MIROIR ============
  {
    const sl = newSlide("miroir", 10, { title: "Le grand miroir : ce qu'il faut faire et ne plus faire" });
    const M = [
      ["Mélanger argent personnel et professionnel", "Les séparer"], ["Dépenser les recettes immédiatement", "Calculer les coûts et le résultat"], ["Acheter selon tes envies", "Acheter selon les ventes et la demande"],
      ["Vendre sans connaître ton coût", "Connaître ton coût de revient"], ["Fixer les prix au hasard", "Fixer les prix à partir des coûts et du marché"], ["Oublier les dépenses", "Tout enregistrer"],
      ["Confondre stock et argent disponible", "Suivre la valeur et la rotation du stock"], ["Utiliser toute la caisse", "Préserver ta trésorerie"], ["Négliger les livraisons", "Contrôler chaque commande"],
      ["Consommer tous les bénéfices", "Répartir et réinvestir intelligemment"], ["Travailler sans objectifs", "Suivre des indicateurs"],
    ];
    card(sl, "LES PRATIQUES À ABANDONNER", { x: 0.6, y: 1.45, w: 5.75, h: 0.45, fill: { color: COL.red }, color: COL.white, fontSize: 13, bold: true, align: "center", valign: "middle", charSpacing: 1.5, margin: 0 });
    card(sl, "LES PRATIQUES À ADOPTER", { x: 6.98, y: 1.45, w: 5.75, h: 0.45, fill: { color: COL.navy }, color: COL.white, fontSize: 13, bold: true, align: "center", valign: "middle", charSpacing: 1.5, margin: 0 });
    M.forEach(([b, g], i) => {
      const y = 2.0 + i * 0.43;
      card(sl, b, { x: 0.6, y, w: 5.75, h: 0.37, fill: { color: i % 2 ? COL.white : COL.redTint }, fontSize: 12, valign: "middle", margin: [0, 0.15, 0, 0.45], rectRadius: 0.04 });
      icon(sl, "X", 0.72, y + 0.07, 0.23, COL.red);
      icon(sl, "ArrowRight", 6.52, y + 0.06, 0.25, COL.g4);
      card(sl, g, { x: 6.98, y, w: 5.75, h: 0.37, fill: { color: i % 2 ? COL.white : COL.navyTint }, fontSize: 12, bold: true, color: COL.navy, valign: "middle", margin: [0, 0.15, 0, 0.45], rectRadius: 0.04 });
      icon(sl, "Check", 7.1, y + 0.07, 0.23, COL.navy);
    });
    sl.addNotes(`LE GRAND MIROIR — synthèse à mémoriser. Lire chaque ligne avec Billy et lui demander de se positionner honnêtement : « Laquelle de ces pratiques fais-tu encore ? »
Proposer de choisir 3 lignes à corriger en priorité pendant les 30 prochains jours, et de les écrire sur une fiche collée près de la caisse.
Refaire l'auto-évaluation des 10 compétences de la diapositive 4 et comparer avec le début de la formation.
Messages à rappeler : « Chaque dollar doit avoir une mission. » — « Un bon commerçant sait vendre. Une bonne gestionnaire sait aussi préserver ce qu'elle gagne. »`);
  }

  // ============ 46. MESSAGE FINAL ============
  {
    const sl = newSlide("final", 0, { master: "COUVERTURE", noNav: true });
    box(sl, { x: 8.4, y: 0, w: 4.93, h: 7.5, fill: { color: "0C1C2E" }, rectRadius: 0 });
    sl.addImage({ path: ILL("boutique_3d"), x: 8.65, y: 2.0, w: 4.45, h: 4.45 * 1096 / 1268, objectName: "boutique_finale", altText: "Boutique 3D de Billy" });
    T(sl, "UN DERNIER MOT", { x: 0.8, y: 0.8, w: 7, h: 0.35, fontSize: 12, bold: true, color: COL.redPale, charSpacing: 2, fontFace: FONT_HEAD });
    T(sl, "Billy,", { x: 0.8, y: 1.3, w: 7, h: 0.8, fontSize: 40, bold: true, color: COL.white, fontFace: FONT_HEAD });
    T(sl, [
      { text: "ton business mérite mieux qu'une gestion approximative. À partir d'aujourd'hui, ", options: {} },
      { text: "chaque vente doit être suivie, chaque dépense doit être justifiée, chaque bénéfice doit avoir une destination", options: { bold: true, color: COL.white } },
      { text: " et chaque décision doit rapprocher ton activité de ses objectifs.", options: { breakLine: true } },
      { text: " ", options: { breakLine: true, fontSize: 8 } },
      { text: "Tu ne dois plus seulement travailler pour ton business : tu dois apprendre à le faire grandir.", options: { bold: true, color: COL.white, fontSize: 20 } },
    ], { x: 0.8, y: 2.2, w: 7.2, h: 3.4, fontSize: 18, color: COL.navyPale, lineSpacingMultiple: 1.1 });
    T(sl, "Ton chiffre d'affaires te montre combien tu vends. Ta gestion financière te montre ce que tu construis.", { x: 0.8, y: 5.75, w: 7.2, h: 0.7, fontSize: 13, italic: true, color: COL.redPale });
    navButton(sl, "⌂  Retour au menu", idx("menu"), 0.8, 6.65, 2.4, { h: 0.42, fill: COL.red, line: COL.red, color: COL.white, fontSize: 12 });
    sl.addNotes(`MESSAGE FINAL à lire lentement, en regardant Billy.
Puis conclure par un engagement concret : 1) la clôture de caisse dès ce soir ; 2) les enveloppes séparées cette semaine ; 3) la première clôture mensuelle à la fin du mois, avec le tableau de bord.
Proposer un rendez-vous de suivi dans 30 jours pour analyser ensemble le premier tableau de bord.`);
  }

  if (count !== ORDER.length) throw new Error(`Nombre de diapositives : ${count} ≠ ${ORDER.length}`);
  fs.mkdirSync(path.dirname(OUT_RAW), { recursive: true });
  await pres.writeFile({ fileName: OUT_RAW });
  fs.writeFileSync(path.join(ROOT, "output", "_anims.json"), JSON.stringify(state.anims, null, 1));
  console.log("Diapositives :", count, "→", OUT_RAW);

  function y0(v) { return v; }
}

build().catch(e => { console.error(e); process.exit(1); });
