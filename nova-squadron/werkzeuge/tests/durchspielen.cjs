// Spielt Einsätze bis zum Ergebnis durch (Gegner werden nach kurzer Zeit abgeräumt) und meldet Fehler. Aufruf: node durchspielen.cjs <Adresse> 0 1 2 | wellen
const { chromium } = require('playwright'); const [url, ...which] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 300, height: 200 } }); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto(url + '?debug=1'); await p.waitForFunction(() => window.__nova && Object.keys(__nova.detailModels).length > 15, null, { timeout: 40000 }); let bad = 0;
  for (const w of which) {
    const r = await p.evaluate(async (w) => {
      const n = __nova, G = n.G, wait = (ms) => new Promise((r) => setTimeout(r, ms)); n.AQ.off = true; n.startMission(w === 'wellen' ? n.ENDLESS : n.MISSIONS[+w]); const t0 = performance.now(), mus = new Set(); let mode = '', i = 0;
      while (performance.now() - t0 < 26000) { await wait(120); mus.add(n.musicInfo().scene); if (G.jump > 0) continue; n.input.fire = true; n.P.weapon = (i++ >> 3) % 5; if (G.mode === 'choice') { document.querySelector('#choice button, .choice button, [data-c]')?.click(); } if (w === 'wellen' && G.phase >= 5) break; if (G.mode === 'result') break;
        if (G.phaseT > 0.3 || G.phaseDef?.task) { for (const e of G.ents) if (e.alive && e.team === 1 && !e.cap) n.kill(e); for (const e of [...G.ents]) if (e.alive && e.cap && !e.shielded) { e.hp = 0; n.kill(e); } if (G.phaseDef?.task) { G.did = new Proxy({}, { get: () => true, set: () => true }); } } }
      mode = G.mode; n.input.fire = false; const z = n.P.inner?.position.z; const out = { modus: mode, phase: G.phase, sek: +((performance.now() - t0) / 1000).toFixed(0), musik: [...mus].join('+') }; n.toHangar(); await wait(150); return out;
    }, w);
    const ok = w === 'wellen' ? r.phase >= 3 : r.modus === 'result'; if (!ok) bad++; console.log(ok ? 'ok    ' : 'OFFEN ', w, JSON.stringify(r));
  }
  console.log('Klang', JSON.stringify(await p.evaluate(() => __nova.klangInfo()))); console.log('Meldungen', errs.length, errs.slice(0, 4)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
