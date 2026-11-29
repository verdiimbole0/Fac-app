// Capture d'une page HTML locale en PNG à la taille exacte : node shot.js page.html sortie.png largeur hauteur
const { chromium } = require('playwright');
(async () => {
  const [, , src, out, w, h] = process.argv;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  await p.goto('file://' + src); await p.waitForTimeout(700);
  await p.screenshot({ path: out });
  await b.close();
})();
