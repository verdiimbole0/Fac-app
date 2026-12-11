// Rend des pages HTML en PNG avec Chromium (Playwright).
// Usage : node render_shots.js jobs.json
// jobs.json : [{"html": "/chemin/page.html", "png": "/chemin/sortie.png", "w": 800, "h": 800, "scale": 2}]
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const browser = await chromium.launch();
  for (const j of jobs) {
    const page = await browser.newPage({
      viewport: { width: j.w, height: j.h },
      deviceScaleFactor: j.scale || 1,
    });
    await page.goto('file://' + j.html);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    await page.screenshot({ path: j.png, clip: { x: 0, y: 0, width: j.w, height: j.h } });
    await page.close();
    console.log('rendu', j.png);
  }
  await browser.close();
})();
