// HINWEIS: Pfade und Adressen (localhost:8188, file:///home/user/...) an den eigenen Rechner anpassen. Braucht: npm i playwright
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text().slice(0, 220)); });
  await p.goto(process.argv[2]); await p.waitForTimeout(10000);
  console.log(JSON.stringify(await p.evaluate(() => { const n = window.__nova, f = (t) => t ? (t.isCompressedTexture ? 'komprimiert:' + t.format : 'unkomprimiert') + ' ' + t.image.width : '-'; return { models: Object.keys(n.detailModels).length, rocks: n.rockModels.length, tex: Object.fromEntries(Object.entries(n.detailModels).map(([k, v]) => [k, f(v.mat.map)])), rock: n.rockModels.map((m) => f(m.mat.map)) }; })));
  await p.evaluate(() => { window.__nova.save.ship = 'pfeil'; window.__nova.toHangar(); }); await p.waitForTimeout(2500); await p.screenshot({ path: process.argv[3] });
  console.log('errs', errs.slice(0, 6)); await b.close();
})();
