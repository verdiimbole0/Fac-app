// Rendu des visuels marketing (Chromium/Playwright) : node render.js fichier.html largeur hauteur sortie.png
const { chromium } = require('playwright');
(async () => {
  const [,, html, w, h, out] = process.argv;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  await page.goto('file://' + require('path').resolve(html));
  await page.waitForTimeout(400);
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: +w, height: +h } });
  await browser.close();
})();
