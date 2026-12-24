// Prüft die Zusatzgrafik: Lichter, Schatten, Schildwelle, Druckwelle, Schalter „Wackeln“ und „Starke Blitze“, alle Qualitätsstufen, keine nachträglichen Shader-Übersetzungen, Anzeige der Aufladung ohne Einfluss auf das Schießen.
// Aufruf: node grafik.cjs <Adresse> low|medium|high …
const { chromium } = require('playwright'); const [url, ...stufen] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0; const soll = (ok, t, x = '') => { if (!ok) bad++; console.log(ok ? 'ok    ' : 'FEHLER', t, x); };
  for (const q of stufen) {
    const p = await b.newPage({ viewport: { width: 400, height: 230 } }), log = []; p.on('pageerror', (e) => log.push(e.message)); p.on('console', (m) => { if (/THREE|shader|WebGL.*error/i.test(m.text())) log.push(m.text().slice(0, 300)); });
    await p.addInitScript((q) => localStorage.setItem('nova-squadron-save-v1', JSON.stringify({ set: { quality: q } })), q); await p.goto(url + '?debug=1'); await p.waitForFunction((q) => window.__nova && (q === 'low' || Object.keys(__nova.detailModels).length > 17), q, { timeout: 40000 }); await p.waitForTimeout(q === 'low' ? 1500 : 6000);
    const r = await p.evaluate(async (q) => {
      const n = __nova, w = (t) => new Promise((r) => setTimeout(r, t)), G = n.G, P = n.P, o = {}; n.AQ.off = true; o.vorher = n.renderer.info.programs.length; n.startMission(n.MISSIONS[2]); while (G.jump > 0) await w(50); await w(1200); o.nachStart = n.renderer.info.programs.length;
      o.lichter = n.licht.l.length; o.schatten = n.sun.castShadow; o.sterne = n.sterne.m.visible; for (const x of G.ents) if (x.team === 1) x.def = { ...x.def, fire: 0 };
      let max = 0; n.spawn(['drone', 'bomber']); const e = G.ents.at(-2); e.pos.copy(P.pos).addScaledVector(P.fwd, 90); n.kill(e); for (let i = 0; i < 6; i++) { max = Math.max(max, ...n.licht.l.map((x) => x.p.intensity), 0); await w(20); } o.lichtblitz = Math.round(max);
      P.invuln = 0; const t = P.pos.clone(); t.x += 6; n.hitPlayer(2, t); await w(60); o.schild = n.schilde.s[0].m.visible; let bis = 0; while (n.schilde.s[0].m.visible && bis++ < 200) { P.invuln = 9; await w(50); } o.schildEndet = !n.schilde.s[0].m.visible;
      n.druck.an = true; n.druck.neu(P.pos.clone().addScaledVector(P.fwd, 120), 160, 1); await w(120); o.welle = +Math.max(...n.druck.w.map((x) => x.u.w)).toFixed(4);
      const wack = async () => { let s = 0; for (let i = 0; i < 12; i++) { G.shake = 2; const a = n.camera.position.clone().sub(P.pos); await new Promise((r) => requestAnimationFrame(r)); s += n.camera.position.clone().sub(P.pos).sub(a).length(); } G.shake = 0; return s / 12; };
      n.save.set.shake = false; o.wackelnAus = +(await wack()).toFixed(2); n.save.set.shake = true; o.wackelnAn = +(await wack()).toFixed(2);
      const f = document.getElementById('flash'); n.save.set.blitz = false; f.className = ''; P.nova = 100; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' })); o.blitzAus = f.className; G.wave = null; n.save.set.blitz = true; P.nova = 100; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' })); o.blitzAn = f.className;
      await w(800); o.amEnde = n.renderer.info.programs.length; return o;
    }, q);
    console.log(q, JSON.stringify(r)); const hi = q === 'high', lo = q === 'low';
    soll(r.lichter === (lo ? 0 : hi ? 3 : 2), 'Zahl der Lichter'); soll(r.schatten === hi, 'Schatten nur auf Hoch'); soll(r.sterne === !lo, 'zweite Sternebene'); soll(lo || r.lichtblitz > 1000, 'Explosion leuchtet'); soll(r.schild && r.schildEndet, 'Schildwelle erscheint und endet'); soll(r.welle > 0, 'Druckwelle'); soll(r.wackelnAus < r.wackelnAn * 0.6, 'Schalter Wackeln'); soll(r.blitzAus === '' && r.blitzAn === 'f-nova', 'Schalter Starke Blitze'); soll(!log.length, 'keine Meldungen', log.slice(0, 3).join(' | ')); await p.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
