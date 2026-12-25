// Sucht ungültige Bildpunkte (NaN/Unendlich) im Szenenbild. Schon ein einziger wird vom Leuchteffekt zu einem schwarzen Rechteck. Der Software-Grafikprozessor verzeiht pow() mit negativer Basis, echte Grafikkarten nicht: deshalb wird pow() hier streng ersetzt.
// Aufruf: node bildpunkte.cjs <Adresse> 0 1 … [ohneflamme]
const { chromium } = require('playwright'); const [url, ...rest] = process.argv.slice(2), ohne = rest.includes('ohneflamme'), which = rest.filter((x) => x !== 'ohneflamme');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => { bad++; console.log('FEHLER', e.message); });
  await p.goto(url + '?debug=1'); await p.waitForFunction(() => window.__nova && Object.keys(__nova.detailModels).length > 15, null, { timeout: 40000 });
  console.log('streng geprüfte Shader:', await p.evaluate(() => { let k = 0; __nova.scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.isShaderMaterial && !m.userData.streng && /pow\(/.test(m.fragmentShader)) { m.userData.streng = 1; k++; const f = m.fragmentShader.replace(/\bpow\(/g, 'spow('); m.fragmentShader = 'float spow(float a,float b){ return a<0.0 ? uintBitsToFloat(0x7fc00000u) : pow(a,b); }\n' + f.replace(/precision highp float;/g, ''); m.needsUpdate = true; } }); return k; }));
  for (const w of which) {
    const r = await p.evaluate(async ([w, ohne]) => {
      const n = __nova, wait = (ms) => new Promise((r) => setTimeout(r, ms)); n.AQ.off = true; n.startMission(n.MISSIONS[+w]); await wait(400); if (ohne) n.plume.mesh.visible = false;
      const out = { bilder: 0, mitFehler: 0, nan: 0, unendlich: 0, samples: 0, ort: null }, t0 = performance.now();
      while (performance.now() - t0 < 7000) {
        await new Promise((r) => requestAnimationFrame(r)); n.input.fire = true; n.P.weapon = (out.bilder >> 3) % 5; const c = n.getComposer(); if (!c) return 'kein Composer'; let f = 0;
        for (const rt of [c.readBuffer]) { const a = new Uint16Array(rt.width * rt.height * 4); out.samples = rt.samples; n.renderer.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, a);
          for (let i = 0; i < a.length; i++) if ((a[i] & 0x7c00) === 0x7c00) { if (a[i] & 0x3ff) out.nan++; else out.unendlich++; f = 1; out.ort ||= [((i >> 2) % rt.width) / rt.width, ((i >> 2) / rt.width | 0) / rt.height].map((x) => +x.toFixed(2)); } }
        out.bilder++; out.mitFehler += f;
      } n.input.fire = false; if (ohne) n.plume.mesh.visible = true; n.toHangar(); await wait(150); return out;
    }, [w, ohne]);
    if (!r.samples || r.nan || r.unendlich) bad++; console.log(r.nan || r.unendlich || !r.samples ? 'FEHLER' : 'ok    ', w, JSON.stringify(r));
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
