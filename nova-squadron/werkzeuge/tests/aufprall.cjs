// Fliegt gezielt gegen Station, Satellit, Frachter, großen und kleinen Felsen und den Kreuzer. Erwartet: Abprall, Drehung vom Hindernis weg, Steuerung danach frei.
// Aufruf: node serve.mjs &  node werkzeuge/tests/aufprall.cjs   (Playwright nötig)
const { chromium } = require('playwright'); const nur = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 260, height: 170 } }); let bad = 0;
  p.on('pageerror', (e) => { bad++; console.log('FEHLER', e.message); });
  await p.goto('http://localhost:8188/index.html?debug=1'); await p.waitForTimeout(6000);
  for (const [kind, mi] of [['station', 1], ['sat', 1], ['rock', 1], ['fels-klein', 1], ['transport', null], ['kreuzer', null]]) { if (nur.length && !nur.includes(kind)) continue;
    const r = await p.evaluate(async ([kind, mi]) => {
      const n = __nova, M = n.MISSIONS; n.AQ.off = true; const m = mi !== null ? M[mi] : kind === 'transport' ? M.find((x) => x.convoy) : M.find((x) => x.phases.some((f) => (f.spawn || []).some(([k]) => k === 'cruiser')));
      n.startMission(m); const P = n.P, G = n.G, wait = (ms) => new Promise((r) => setTimeout(r, ms)); await wait(2200);
      if (kind === 'kreuzer') { while (!G.cap && G.phase < 9) { for (const e of G.ents) if (e.team === 1) n.kill(e); n.nextPhase(); await wait(300); } }
      const e = kind === 'kreuzer' ? { pos: G.cap.hull[3].c, br: G.cap.hull[3].r } : G.ents.filter((x) => x.kind === (kind === 'fels-klein' ? 'rock' : kind) && (kind === 'rock' ? x.r > 20 : kind === 'fels-klein' ? x.r < 10 : true))[0]; if (!e) return 'nicht gefunden';
      for (const x of G.ents) if (x !== e && (x.team === 1 && !x.cap || x.kind === 'rock' || x.kind === 'ally')) { x.pos.y += 3000; x.speed = 0; }
      if (e.vel) e.vel.set(0, 0, 0); const d0 = e.br + 35, a = 0.4; P.pos.set(e.pos.x - Math.sin(a) * d0, e.pos.y, e.pos.z - Math.cos(a) * d0); P.yaw = a; P.pitch = 0; P.hullCd = 0; G.center.copy(P.pos);
      let min = 1e9, turned = 0, maxStep = 0, ly = P.yaw, t0 = performance.now(), end = 0, hitAt = 0, done = 0; const y0 = P.yaw;
      const g0 = G.t; while (performance.now() - t0 < 25000 && (done ? G.t - done < 0.8 : G.t - g0 < (kind === 'station' ? 6 : 3.5))) { await new Promise((r) => requestAnimationFrame(r)); const d = P.pos.distanceTo(e.pos); min = Math.min(min, d); if (P.auto) { hitAt ||= G.t; maxStep = Math.max(maxStep, Math.abs(P.yaw - ly)); } else if (hitAt && !done) { done = G.t; turned = Math.abs(Math.atan2(Math.sin(P.yaw - y0), Math.cos(P.yaw - y0))) * 57.3; } ly = P.yaw; end = d; }
      return { umkreis: +e.br.toFixed(0), naechster: +min.toFixed(0), endAbstand: +end.toFixed(0), gedreht: +turned.toFixed(0), dauer: +(done - hitAt).toFixed(2), groessterSprung: +(maxStep * 57.3).toFixed(1), lebt: e.alive, schild: +P.shield.toFixed(0) };
    }, [kind, mi]);
    const ok = typeof r === 'object' && (kind === 'fels-klein' ? r.lebt === false && r.gedreht === 0 : r.gedreht > 40 && r.endAbstand > r.naechster); if (!ok) bad++; console.log(ok ? 'ok    ' : 'FEHLER', kind, JSON.stringify(r));
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
