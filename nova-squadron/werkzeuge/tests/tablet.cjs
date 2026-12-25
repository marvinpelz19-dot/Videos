// Tablet mit echten Mehrfinger-Eingaben: Tasten, Stick, Anordnung, Drehen, Unterbrechung, Grafikverlust, Weg durch die Menüs.
// Aufruf: node tablet.cjs <Adresse> bedienung|stoerung|menue|lage:<BreitexHöhe>[@Pixeldichte] … [--bild Ordner]
const { chromium } = require('playwright'); const args = process.argv.slice(2), bi = args.indexOf('--bild'), out = bi > 0 ? args.splice(bi, 2)[1] : null, [url, ...teile] = args; let bad = 0;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const teil of teile) {
    const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok    ' : 'FEHLER', teil, n, x); };
    const [w, h, d] = teil.startsWith('lage:') ? teil.slice(5).split(/[x@]/).map(Number) : [1180, 820, 1];
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d || 1, hasTouch: true, isMobile: true }), p = await c.newPage(); p.on('pageerror', (e) => ok('Seitenfehler', 0, e.message.slice(0, 200)));
    const cdp = await c.newCDPSession(p), finger = new Map(), send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...finger].map(([id, [x, y]]) => ({ x, y, id })) });
    const ab = (id, x, y) => { finger.set(id, [x, y]); return send('touchStart'); }, zu = (id, x, y) => { finger.set(id, [x, y]); return send('touchMove'); }, auf = (id) => { const [x, y] = finger.get(id); finger.delete(id); return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x, y, id }] }); };
    const mitte = (s) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, s), warte = (t) => p.waitForTimeout(t);
    const st = () => p.evaluate(() => { const n = __nova, P = n.P, i = n.input; return { mode: n.G.mode, yaw: P.yaw, pitch: P.pitch, sp: P.speed, roll: P.rollT, man: P.man, w: P.weapon, fire: i.fire, boost: i.boost, brake: i.brake, jx: i.jx, jy: i.jy, id: i.stickId, nova: P.nova }; });
    await p.goto(url + '?debug=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__nova && Object.keys(__nova.detailModels).length > 17, null, { timeout: 45000 });
    const start = async (m = 0) => { await p.evaluate((m) => { const n = __nova; n.AQ.off = true; n.save.set.quality = 'medium'; n.startMission(n.MISSIONS[m]); }, m); await p.waitForFunction(() => __nova.G.jump <= 0 && __nova.G.t > 1, null, { timeout: 30000 }); };
    const bereit = () => p.waitForFunction(() => { const P = __nova.P; return !(P.rollCd > 0) && !P.man && !(P.manCd > 0) && !P.auto && !(P.rollT > 0); }, null, { timeout: 25000 });   // Abklingzeit in Spielzeit, nicht nach der Uhr
    if (teil === 'menue') {
      ok('Vorgabe Mittel und Auto-Feuer', await p.evaluate(() => __nova.save.set.quality === 'medium' && __nova.save.set.autofire === true)); const weg = [];
      for (let i = 0; i < 90; i++) {   // nur Tippen, wie Marc: immer die auffälligste Taste
        const s = await p.evaluate(() => { if (__nova.G.mode === 'play') return { play: 1 }; const e = [...document.querySelectorAll('#c-next,.playtile,.htile.main,#screen .btn.big,#screen .btn')].find((x) => { const r = x.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 0 && !x.disabled; }); if (!e) return {}; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, n: e.id || e.className, sicht: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1 }; });
        if (s.play) { weg.push('EINSATZ'); break; } if (s.n) { if (weg.at(-1) !== s.n) weg.push(s.n); if (!s.sicht) ok('Taste ganz sichtbar', 0, s.n); await p.touchscreen.tap(s.x, s.y); } await warte(220);
      }
      ok('nur mit Tippen vom Titel bis in den Einsatz', weg.at(-1) === 'EINSATZ', weg.join(' > '));
    } else if (teil === 'bedienung') {
      await start(); const F = {}; for (const k of ['fire', 'boost', 'brake', 'rl', 'rr', 'loop', 'turn', 'nova']) F[k] = await mitte('#t-' + k);
      let a = await st(); await ab(1, 260, 600); await zu(1, 330, 600); await warte(700); let z = await st(); ok('Stick lenkt', Math.abs(z.yaw - a.yaw) > 0.05 && z.jx > 0.9, (z.yaw - a.yaw).toFixed(2));
      await ab(2, ...F.fire); await warte(80); await ab(3, ...F.boost); a = await st(); ok('Lenken, Feuer und Schub gleichzeitig', a.fire && a.boost && a.jx > 0.9); await warte(900); z = await st(); ok('Schub wirkt beim Lenken', z.sp > a.sp + 3, `${a.sp.toFixed(0)} auf ${z.sp.toFixed(0)}`);
      await auf(3); await auf(2); z = await st(); ok('Loslassen beendet nur Feuer und Schub', !z.fire && !z.boost && z.jx > 0.9 && z.id !== null); await warte(900);
      a = await st(); await ab(2, ...F.brake); await warte(1100); z = await st(); ok('Bremse', z.brake && z.sp < a.sp - 3, `${a.sp.toFixed(0)} auf ${z.sp.toFixed(0)}`); await auf(2);
      await zu(1, 260, 530); await warte(500); z = await st(); ok('Stick nach oben', z.jy < -0.9); a = z; await warte(400); z = await st(); ok('Nase folgt', Math.abs(z.pitch - a.pitch) > 0.02, (z.pitch - a.pitch).toFixed(2));
      await ab(2, ...F.rr); z = await st(); await auf(2); ok('Rolle rechts beim Lenken', z.roll > 0); await bereit(); await ab(2, ...F.rl); z = await st(); await auf(2); ok('Rolle links', z.roll > 0); await bereit();
      const chips = await p.locator('.wchip').count(); for (let i = 0; i < chips; i++) { const m = await p.evaluate((i) => { const r = document.querySelectorAll('.wchip')[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, i); await ab(2, ...m); await auf(2); await warte(150); ok('Waffe ' + (i + 1) + ' beim Lenken', await p.evaluate((i) => { const c = document.querySelectorAll('.wchip')[i]; return +c.dataset.w === __nova.P.weapon && __nova.input.jy < -0.9; }, i)); }
      await ab(2, ...F.loop); await warte(60); z = await st(); await auf(2); ok('Looping', !!z.man); await bereit(); await ab(2, ...F.turn); await warte(60); z = await st(); await auf(2); ok('Wende', !!z.man); await bereit();
      await p.evaluate(() => { __nova.P.nova = 100; }); await ab(2, ...F.nova); await warte(60); z = await st(); await auf(2); ok('Nova-Welle', z.nova < 100); await auf(1); z = await st(); ok('Daumen weg, Stick aus', z.id === null && z.jx === 0);
      await ab(1, 260, 600); await ab(2, ...(await mitte('#b-pause'))); await auf(2); await auf(1); await warte(200); ok('Pause mit Daumen am Stick', (await st()).mode === 'pause'); if (out) await p.screenshot({ path: `${out}/pause.png` });
      const r = await mitte('#p-res'); await p.touchscreen.tap(...r); await warte(300); z = await st(); ok('weiter, Stick frei', z.mode === 'play' && z.id === null);
    } else if (teil === 'fingernummer') {   // iPad vergibt beliebige, auch negative Nummern
      await start(1); for (const id of [0, 7, 1735190423, -1, -1735190423]) for (const [n, dx, dy, k] of [['rechts', 70, 0, 'yaw'], ['hoch', 0, -70, 'pitch']]) { const r = await p.evaluate(async ([id, dx, dy, k]) => { const n = __nova, cv = n.renderer.domElement, w = (t) => new Promise((r) => setTimeout(r, t)), f = (type, x, y, ids = [id]) => { const T = ids.map((i) => new Touch({ identifier: i, target: cv, clientX: x, clientY: y })); cv.dispatchEvent(new TouchEvent(type, { changedTouches: T, touches: type === 'touchend' ? [] : T, bubbles: true, cancelable: true })); };
        n.P.invuln = 99; n.P.pitch = 0; const a = n.P[k]; f('touchstart', 260, 600); f('touchmove', 260 + dx, 600 + dy); await w(500); const d = n.P[k] - a; f('touchend', 260 + dx, 600 + dy); return { d, frei: n.input.stickId === null && document.getElementById('stick').hidden }; }, [id, dx, dy, k]); ok(`Finger ${id} lenkt ${n}`, Math.abs(r.d) > 0.04 && r.frei, r.d.toFixed(2)); await warte(250); }
    } else if (teil === 'stoerung') {
      await start(); await ab(1, 260, 600); await zu(1, 330, 600); await warte(100);
      await p.evaluate(() => { __nova.input.boost = true; dispatchEvent(new Event('blur')); }); await warte(150); let z = await st(); ok('Unterbrechung hält an und löst alles', z.mode === 'pause' && !z.boost && z.id === null && z.jx === 0, JSON.stringify({ boost: z.boost, id: z.id, jx: z.jx }));
      finger.clear(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await p.touchscreen.tap(...(await mitte('#p-res'))); await warte(300); await p.evaluate(() => { __nova.input.stickId = 99; });   // verlorenes Fingerende, wie nach einer Systemgeste
      await ab(4, 300, 600); await zu(4, 240, 600); z = await st(); ok('Stick lebt nach verlorenem Finger', z.jx < -0.9, z.jx.toFixed(2)); await auf(4);
      for (const [x, y, n] of [[820, 1180, 'hoch'], [1180, 820, 'quer']]) { await p.setViewportSize({ width: x, height: y }); await warte(500); ok('Drehen ' + n, await p.evaluate(() => { const c = __nova.renderer.domElement, r = c.getBoundingClientRect(); return Math.abs(r.width - innerWidth) < 2 && Math.abs(r.height - innerHeight) < 2 && Math.abs(__nova.camera.aspect - innerWidth / innerHeight) < 0.01; })); }
      const hell = () => p.evaluate(() => new Promise((ja) => requestAnimationFrame(() => { const n = __nova, s = document.createElement('canvas'); s.width = 118; s.height = 82; const g = s.getContext('2d'); n.renderer.render(n.scene, n.camera); g.drawImage(n.renderer.domElement, 0, 0, 118, 82); const q = g.getImageData(44, 38, 30, 30).data; let m = 0; for (let i = 0; i < q.length; i += 4) m += q[i] + q[i + 1] + q[i + 2]; ja(m / (q.length / 4) / 3); })));
      await p.evaluate(() => { __nova.P.invuln = 99; }); const vor = await hell(); if (out) await p.screenshot({ path: `${out}/verlust_vorher.png` });
      await p.evaluate(() => { window.__x = __nova.renderer.getContext().getExtension('WEBGL_lose_context'); __x.loseContext(); }); await warte(500); const m1 = (await st()).mode; await p.evaluate(() => __x.restoreContext()); await warte(2500);
      ok('Grafikverlust hält an', m1 === 'pause', m1); if (await p.locator('#p-res').isVisible().catch(() => false)) await p.touchscreen.tap(...(await mitte('#p-res'))); await warte(1500); const nach = await hell(); if (out) await p.screenshot({ path: `${out}/verlust_nachher.png` });
      ok('Bild nach Grafikverlust gleich hell', Math.abs(nach - vor) < vor * 0.35 + 4, `${vor.toFixed(0)} zu ${nach.toFixed(0)}`);
    } else {
      await start(1); await p.evaluate(() => { const c = document.getElementById('comms'); c.classList.add('show'); }); await warte(300);
      const r = await p.evaluate(() => { const B = (e) => { const r = e.getBoundingClientRect(); return { n: e.id || e.className, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, rund: +getComputedStyle(e).borderRadius.replace('%', '') === 50 }; }; const vis = (e) => e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
        const T = [...document.querySelectorAll('#touch button,.wchip,#b-pause')].filter(vis).map(B), I = ['comms', 'obj', 'obj-n'].map((i) => document.getElementById(i)).filter(vis).map(B), f = [];
        for (const a of T) { if (a.l < 0 || a.t < 0 || a.r > innerWidth || a.b > innerHeight) f.push(a.n + ' ragt hinaus'); if (Math.min(a.w, a.h) < 44) f.push(`${a.n} nur ${Math.min(a.w, a.h).toFixed(0)} px`); const x = (a.l + a.r) / 2, y = (a.t + a.b) / 2, e = document.elementFromPoint(x, y); if (!e || !(e.id === a.n || e.closest('#' + CSS.escape(a.n)) || e.closest('.wchip'))) f.push(a.n + ' verdeckt von ' + (e && (e.id || e.className))); }
        T.forEach((a, i) => { for (const b of [...T.slice(i + 1), ...I]) { const dx = Math.min(a.r, b.r) - Math.max(a.l, b.l), dy = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (dx <= 1 || dy <= 1) continue; if (a.rund && b.rund && Math.hypot((a.l + a.r - b.l - b.r) / 2, (a.t + a.b - b.t - b.b) / 2) >= (a.w + b.w) / 2 - 1) continue; f.push(a.n + ' über ' + b.n); } });
        return { f, tasten: T.length, kleinste: Math.round(Math.min(...T.map((a) => Math.min(a.w, a.h)))) }; });
      ok('Tasten sichtbar, groß genug, ohne Überlappung', !r.f.length, r.f.join(', ') || `${r.tasten} Tasten, kleinste ${r.kleinste} px`); if (out) await p.screenshot({ path: `${out}/lage_${w}x${h}.png` });
    }
    await c.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FEHLER', e.message.slice(0, 400)); process.exit(1); });
