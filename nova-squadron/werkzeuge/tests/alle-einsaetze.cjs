// HINWEIS: Pfade und Adressen (localhost:8188, file:///home/user/...) an den eigenen Rechner anpassen. Braucht: npm i playwright
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto('file:///home/user/Videos/nova-squadron/dist/Trade-Force.html?debug=1'); await p.waitForTimeout(9000);
  console.log('start', await p.locator('#b-start').count());
  const st = async (tag) => console.log(tag, JSON.stringify(await p.evaluate(() => { const n = window.__nova, h = n.getHeat(); return { mode: n.G.mode, atlas: !!n.blast.mesh.material.uniforms.atlas, plumes: n.plume.mesh.count, heat: h ? h.enabled : null, lo: Object.values(n.detailModels).filter((m) => m.lo).length + '/' + Object.keys(n.detailModels).length, rocksLo: n.rockModels.filter((m) => m.lo).length, ents: n.G.ents.length, far: n.G.ents.filter((e) => e.mesh.userData.lod && e.mesh.userData.lod.geometry === e.mesh.userData.lod.userData.m.lo).length }; })));
  await st('menu');
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) { await p.evaluate((i) => window.__nova.startMission(window.__nova.MISSIONS[i]), i); await p.waitForTimeout(3500); await p.evaluate(() => { const n = window.__nova; let k = 0; for (const e of n.G.ents) if (e.alive && e.team === 1 && k++ < 3) n.kill(e); }); await p.waitForTimeout(1200); await st('m' + i); }
  await p.evaluate(() => window.__nova.toHangar()); await p.waitForTimeout(1500); await st('hangar');
  await p.screenshot({ path: process.argv[2] });
  console.log('errs', errs.slice(0, 5)); await b.close();
})();
