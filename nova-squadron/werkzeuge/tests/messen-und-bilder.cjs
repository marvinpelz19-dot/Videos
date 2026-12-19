// HINWEIS: Pfade und Adressen (localhost:8188, file:///home/user/...) an den eigenen Rechner anpassen. Braucht: npm i playwright
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    window.__dc = { calls: 0, tris: 0, frames: 0 }; const P = WebGL2RenderingContext.prototype;
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = P[f]; P[f] = function (...a) { window.__dc.calls++; const n = f.startsWith('drawE') ? a[1] : a[2]; const inst = f.endsWith('Instanced') ? a[a.length - 1] : 1; if (a[0] === 4) window.__dc.tris += n / 3 * inst; return o.apply(this, a); }; }
    const raf = window.requestAnimationFrame; window.requestAnimationFrame = (cb) => raf((t) => { window.__dc.frames++; cb(t); });
  });
  await p.goto('http://localhost:8188/index.html?debug=1'); await p.waitForTimeout(7000);
  const out = process.argv[2];
  for (const mi of [1, 3, 6]) {
    await p.evaluate((i) => window.__nova.startMission(window.__nova.MISSIONS[i]), mi); await p.waitForTimeout(6000);
    await p.evaluate(() => { const d = window.__dc; d.calls = d.tris = d.frames = 0; }); await p.waitForTimeout(3000);
    console.log(mi, JSON.stringify(await p.evaluate(() => { const d = window.__dc; return { calls: Math.round(d.calls / d.frames), tris: Math.round(d.tris / d.frames), ents: window.__nova.G.ents.length }; })));
    if (mi === 1) {
      await p.screenshot({ path: out + '_fly.png' });
      await p.evaluate(() => { const n = window.__nova; n.spawn(['inter', 'bomber', 'drone']); });
      await p.waitForTimeout(400);
      await p.evaluate(() => { const n = window.__nova, P = n.P; let k = 0; for (const e of n.G.ents) if (e.alive && e.team === 1 && e.fighter && k < 3) { e.pos.copy(P.pos).addScaledVector(P.fwd, 60 + k * 25); e.pos.x += (k - 1) * 22; e.mesh.position.copy(e.pos); k++; } });
      await p.waitForTimeout(250); await p.screenshot({ path: out + '_enemies.png' });
      await p.evaluate(() => { const n = window.__nova; let k = 0; for (const e of n.G.ents) if (e.alive && e.team === 1 && e.fighter && k < 2) { n.kill(e); k++; } });
      await p.waitForTimeout(220); await p.screenshot({ path: out + '_boom1.png' }); await p.waitForTimeout(450); await p.screenshot({ path: out + '_boom2.png' });
      await p.keyboard.down('Shift'); await p.waitForTimeout(1200); await p.screenshot({ path: out + '_boost.png' }); await p.keyboard.up('Shift');
    }
  }
  console.log('errs', errs.slice(0, 4)); await b.close();
})();
