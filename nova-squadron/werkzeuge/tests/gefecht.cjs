// Ein einfacher Pilot spielt Einsätze selbst: fliegt auf den nächsten Gegner zu und schießt. Misst Dauer (Spielzeit), Abstände und Begleiter. Aufruf: node gefecht.cjs <Adresse> 1 2 … | wellen
const { chromium } = require('playwright'); const [url, ...which] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
  const p = await b.newPage({ viewport: { width: 420, height: 240 } }); p.on('pageerror', (e) => { bad++; console.log('FEHLER', e.message); });
  await p.goto(url + '?debug=1'); await p.waitForFunction(() => window.__nova && Object.keys(__nova.detailModels).length > 15, null, { timeout: 45000 });
  for (const w of which) console.log(w, JSON.stringify(await p.evaluate(async (w) => {
    const n = __nova, { P, G, input } = n; n.AQ.off = true; n.save.set.quality = 'low'; n.save.set.autofire = false; n.renderer.render = () => {}; n.startMission(w === 'wellen' ? n.ENDLESS : n.MISSIONS[+w]);
    const o = { begleiter: G.ents.filter((e) => e.kind === 'ally').length, phasen: [], start: [], naehe: 0, zeit: 0, notschild: 0 }, seen = new Set(), t0 = performance.now(); let ph = 0, pt = 0, near = 0, all = 0;
    while (performance.now() - t0 < 55000 && G.mode !== 'result') {
      await new Promise((r) => requestAnimationFrame(r)); const c = document.querySelector('#choice [data-c]'); if (G.mode === 'choice' && c) { c.click(); continue; } if (G.mode !== 'play') continue;
      if (G.phase !== ph) { o.phasen.push(+(G.stats.time - pt).toFixed(0)); pt = G.stats.time; ph = G.phase; }
      let T = null, bd = 1e9; for (const e of G.ents) if (e.alive && e.team === 1) { const d = e.pos.distanceTo(P.pos); if (!seen.has(e)) { seen.add(e); if (e.fighter) o.start.push(d | 0); } if (e.fighter && e.kind !== 'kami') { all++; if (d < 130) near++; } if (!e.shielded && d < bd) { bd = d; T = e; } }
      if (!T) { input.stickId = -1; input.fire = false; continue; }
      const v = T.pos.clone().sub(P.pos).normalize(), x = v.dot(P.right), y = v.y - P.fwd.y, f = v.dot(P.fwd); input.stickId = 9; input.jx = Math.max(-1, Math.min(1, x * 4 + (f < 0 ? Math.sign(x || 1) : 0))); input.jy = Math.max(-1, Math.min(1, -y * 4)); input.fire = f > 0.97 && bd < 620; input.boost = bd > 500 && f > 0.9;
    }
    input.stickId = -1; input.fire = input.boost = false; o.zeit = +G.stats.time.toFixed(0); o.fertig = G.mode === 'result'; o.phase = G.phase; o.notschild = G.stats.respawns; o.abschuesse = G.stats.kills; o.start = o.start.length ? [Math.min(...o.start), Math.max(...o.start)] : []; o.naehe = Math.round(100 * near / (all || 1)) + ' % näher als 130'; o.uebrig = G.ents.filter((e) => e.alive && e.team === 1).map((e) => e.kind + ' ' + (e.pos.distanceTo(P.pos) | 0) + ' hp' + (e.hp | 0)).slice(0, 6); n.toHangar(); return o;
  }, w)));
  await b.close(); process.exit(bad ? 1 : 0);
})();
