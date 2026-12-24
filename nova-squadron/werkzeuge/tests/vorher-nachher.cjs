// Drei feste Szenen (ruhiger Flug, großer Kampf, Raumstation) mit festem Zufall, zum Vergleich zweier Fassungen.
// Aufruf: node vorher-nachher.cjs <Adresse> <Bildvorsatz> [flug|kampf|station|hangar …]
const { chromium } = require('playwright'); const [url, out, ...nur] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const s of ['flug', 'kampf', 'station', 'hangar'].filter((x) => !nur.length || nur.includes(x))) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('FEHLER', s, e.message)); p.on('console', (m) => { if (m.type() === 'error' || /THREE|shader/i.test(m.text())) console.log('KONSOLE', s, m.text().slice(0, 700)); });
    await p.addInitScript(() => { let a = 4711; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
    await p.goto(url + '?debug=1'); await p.waitForFunction(() => window.__nova && Object.keys(__nova.detailModels).length > 17 && __nova.rockModels.length > 2, null, { timeout: 60000 });
    if (s === 'hangar') { await p.evaluate(() => { __nova.toHangar(); }); await p.waitForTimeout(500); await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => /Schiff/.test(x.textContent))?.click()); await p.waitForTimeout(300); await p.evaluate(() => [...document.querySelectorAll('[data-tab]')].find((x) => x.dataset.tab === 'ship')?.click()); await p.waitForTimeout(3000); }
    else await p.evaluate(async (s) => {
      const n = __nova, w = (t) => new Promise((r) => setTimeout(r, t)), P = n.P, G = n.G; n.AQ.off = true; n.startMission(n.MISSIONS[s === 'station' ? 1 : 2]);
      while (G.jump > 0 || G.t < 1.6) await w(60);
      { let a = 99; const R = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, md = [...n.rockModels].sort((x, y) => x.geo.attributes.position.count - y.geo.attributes.position.count); n.P.pos.set(0, 0, 0); n.P.yaw = n.P.pitch = 0;
        for (const e of n.G.ents) if (e.kind === 'rock') { const r = 7 + R() * 33, w = R() * 6.283, d = 130 + R() * 900, rm = md[(R() * 3) | 0]; e.pos.set(Math.cos(w) * d * 0.8, (R() - 0.5) * 400, 260 + Math.sin(w) * d); if (Math.hypot(e.pos.x, e.pos.y) < 45 + r) e.pos.x += 120 + r; e.r = r * 0.9; e.br = e.r * 1.3; e.vel.set(0, 0, 0); e.spin = 0; e.mesh.scale.setScalar(r); e.mesh.rotation.set(R() * 6, R() * 6, R() * 6); if (rm) { e.mesh.userData.rm = rm; e.mesh.geometry = rm.geo; e.mesh.material = rm.mat; } } }   // Felder in jeder Fassung gleich anordnen
      for (const e of G.ents) if (e.team === 1 && s !== 'kampf') { e.pos.set(0, 4000, 0); e.speed = e.baseSpeed = 0; e.def = { ...e.def, fire: 0 }; }
      if (s === 'station') { const st = G.ents.find((e) => e.kind === 'station'), d = st.pos.clone().sub(P.pos).normalize(); for (const e of G.ents) if (e.kind === 'rock' && e.pos.distanceTo(st.pos) < 520) e.pos.set(0, 3000, 0); P.pos.copy(st.pos).addScaledVector(d, -330); P.pos.y += 40; P.yaw = Math.atan2(d.x, d.z) + 0.12; P.pitch = 0.12; }
      if (s === 'kampf') { n.spawn(['corvette', 'bomber', 'inter', 'drone', 'ace', 'inter']); const f = P.fwd, l = G.ents.filter((e) => e.fighter && e.team === 1).slice(-6), o = [[-45, 18, 230], [34, 6, 95], [-26, -4, 80], [12, 16, 120], [52, 22, 140], [-60, 2, 130]];
        l.forEach((e, i) => { e.pos.copy(P.pos).addScaledVector(f, o[i][2]).addScaledVector(P.right, o[i][0]); e.pos.y += o[i][1]; e.dir.copy(P.pos).sub(e.pos).normalize(); e.speed = e.baseSpeed = 14; e.cd = 0.5; }); n.input.fire = true; n.P.invuln = 0; }
      const t0 = G.t; let boom = 0; while (G.t - t0 < (s === 'kampf' ? 0.55 : 1.4)) { await w(16); if (s === 'kampf' && !boom && G.t - t0 > 0.32) { boom = 1; const e = G.ents.filter((e) => e.fighter && e.team === 1 && e.alive).at(-4); if (e) n.kill(e); } }
      window.requestAnimationFrame = () => 0;
    }, s);
    await p.waitForTimeout(150); await p.screenshot({ path: `${out}_${s}.png`, timeout: 60000 }); console.log('Bild', s); await p.close();
  } await b.close();
})();
