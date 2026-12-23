// Steuerung und Pausemenü mit echten Eingaben. Aufruf: node steuerung.cjs <Adresse> pc|tablet|handy|handyquer [Bildordner]
const { chromium } = require('playwright'); const [url, art, out] = process.argv.slice(2); let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok    ' : 'FEHLER', art, n, x); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const gr = { pc: [1280, 720], tablet: [1180, 820], handy: [390, 844], handyquer: [844, 390] }[art], touch = art !== 'pc';
  const c = await b.newContext({ viewport: { width: gr[0], height: gr[1] }, hasTouch: touch, isMobile: touch }), p = await c.newPage(); p.on('pageerror', (e) => ok('Seitenfehler', 0, e.message));
  await p.goto(url + '?debug=1'); await p.waitForFunction(() => window.__nova && Object.keys(__nova.detailModels).length > 15, null, { timeout: 45000 });
  const st = () => p.evaluate(() => ({ mode: __nova.G.mode, yaw: __nova.P.yaw, pitch: __nova.P.pitch, sp: __nova.P.speed, roll: __nova.P.rollT, w: __nova.P.weapon, fire: __nova.input.fire, set: { ...__nova.save.set }, comp: !!__nova.getComposer() }));
  await p.evaluate(() => { const n = __nova; n.AQ.off = true; n.save.set.quality = 'medium'; n.startMission(n.MISSIONS[0]); }); await p.waitForTimeout(3000);
  if (!touch) {
    await p.mouse.move(640, 360); await p.waitForTimeout(300); let a = await st(); await p.mouse.move(1200, 80); await p.waitForTimeout(1200); let z = await st();
    ok('Maus steuert nicht', Math.abs(z.yaw - a.yaw) < 1e-3 && Math.abs(z.pitch - a.pitch) < 1e-3, `${(z.yaw - a.yaw).toFixed(4)} / ${(z.pitch - a.pitch).toFixed(4)}`);
    await p.mouse.down({ button: 'right' }); await p.waitForTimeout(150); z = await st(); ok('rechte Taste tut nichts', !(z.roll > 0) && !z.fire); await p.mouse.up({ button: 'right' });
    await p.mouse.down(); ok('linke Taste schießt', (await st()).fire); await p.mouse.up(); ok('loslassen stoppt', !(await st()).fire);
    const w = (await st()).w; await p.mouse.wheel(0, 200); await p.waitForTimeout(150); ok('Mausrad tut nichts', (await st()).w === w);
    for (const [k, f, r] of [['KeyD', 'yaw', 0], ['ArrowLeft', 'yaw', 0], ['KeyW', 'pitch', 0], ['ArrowDown', 'pitch', 0]]) { a = await st(); await p.keyboard.down(k); await p.waitForTimeout(700); z = await st(); await p.keyboard.up(k); ok('Taste ' + k + ' steuert', Math.abs(z[f] - a[f]) > 0.02, (z[f] - a[f]).toFixed(2)); await p.waitForTimeout(300); }
    a = await st(); await p.keyboard.down('ShiftLeft'); await p.waitForTimeout(1200); z = await st(); await p.keyboard.up('ShiftLeft'); ok('Umschalt schneller', z.sp > a.sp + 3, `${a.sp.toFixed(0)} auf ${z.sp.toFixed(0)}`);
    await p.waitForTimeout(1500); a = await st(); await p.keyboard.down('KeyC'); await p.waitForTimeout(1200); z = await st(); await p.keyboard.up('KeyC'); ok('C langsamer', z.sp < a.sp - 3, `${a.sp.toFixed(0)} auf ${z.sp.toFixed(0)}`);
    await p.evaluate(() => document.documentElement.requestFullscreen()).catch(() => {}); await p.waitForTimeout(500); const fs = await p.evaluate(() => !!document.fullscreenElement);
    if (fs) { await p.evaluate(() => document.exitFullscreen()); await p.waitForTimeout(500); ok('Vollbild verlassen hält an', (await st()).mode === 'pause'); await p.keyboard.press('Escape'); await p.waitForTimeout(200); } else console.log('offen  Vollbild im Testbrowser nicht möglich');
    ok('fliegt wieder', (await st()).mode === 'play'); await p.keyboard.press('Escape');
  } else await p.locator('#b-pause').tap();
  await p.waitForTimeout(400); ok('Pause offen', (await st()).mode === 'pause');
  const t = await p.locator('#screen').innerText(); ok('Steuerung und Einstellungen im Menü', ['Schneller fliegen', 'Langsamer fliegen', 'Looping', 'Grafik', 'Effekte', 'Musik', 'Auto-Feuer', 'Spieltempo', 'Höhenruder'].every((x) => t.toLowerCase().includes(x.toLowerCase())));
  ok('nichts ragt seitlich heraus', await p.evaluate(() => { const s = document.getElementById('screen'); return s.scrollWidth <= s.clientWidth && [...s.querySelectorAll('button,dd,dt,kbd')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }); }));
  ok('Menü beginnt oben', await p.evaluate(() => { const s = document.getElementById('screen'); return s.scrollTop === 0 && s.querySelector('.modal').getBoundingClientRect().top >= 0; }));
  if (out) await p.screenshot({ path: `${out}/pm_${art}.png` });
  const v = await st(); const y0 = await p.evaluate(() => { const s = document.getElementById('screen'); document.querySelector('[data-set="invertY"]').scrollIntoView({ block: 'center' }); return s.scrollTop; });
  await p.click('[data-set="invertY"]'); let n = await st(); ok('Schalter wirkt, Einsatz bleibt angehalten', n.set.invertY === !v.set.invertY && n.mode === 'pause'); ok('Blätterstelle bleibt', Math.abs(await p.evaluate(() => document.getElementById('screen').scrollTop) - y0) < 4, y0); await p.click('[data-set="invertY"]');
  if (out) await p.screenshot({ path: `${out}/pm2_${art}.png` });
  await p.click('[data-v="low"]'); ok('Grafik niedrig', !(await st()).comp); await p.evaluate(() => document.querySelector('[data-v="high"]').click()); ok('Grafik hoch', (await st()).comp); await p.evaluate(() => document.querySelector('[data-v="low"]').click());   // „Hoch“ ist ohne Grafikkarte sehr langsam
 
  await p.click('#p-res'); await p.waitForTimeout(800); ok('Weiterfliegen', (await st()).mode === 'play' && !(await p.locator('#screen').isVisible()));
  if (touch) await p.locator('#b-pause').tap(); else await p.keyboard.press('Escape'); await p.waitForTimeout(200); await p.click('#p-quit'); await p.waitForTimeout(500); ok('Einsatz beenden', (await st()).mode === 'hangar');
  if (await p.locator('[data-go="settings"]').count()) await p.click('[data-go="settings"]'); else await p.click('[data-tab="settings"]'); await p.waitForTimeout(300); await p.click('[data-set="invertY"]'); await p.click('[data-set="invertY"]'); ok('Einstellungen im Hauptmenü', await p.locator('.ctl').count() === (art.startsWith('handy') ? 1 : 2) && await p.locator('#b-upd').count() === 1);
  if (out) await p.screenshot({ path: `${out}/ms_${art}.png` });
  await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FEHLER', art, e.message.slice(0, 400)); process.exit(1); });
