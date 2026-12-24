// Berechnet je Eckpunkt der Detailmodelle, wie stark er von der Umgebung verdeckt ist, und schreibt src/verdeckung.js. Nach jeder Änderung an assets/models neu ausführen, dann npm run build.
// Aufruf: node serve.mjs &  node werkzeuge/verdeckung-berechnen.cjs
const { chromium } = require('playwright'), fs = require('node:fs'), path = require('node:path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), teile = 3;
  const res = await Promise.all(Array.from({ length: teile }, async (_, t) => {
    const p = await b.newPage({ viewport: { width: 200, height: 120 } }); p.on('pageerror', (e) => console.log('FEHLER', e.message));
    await p.goto('http://localhost:8188/index.html?debug=1'); await p.waitForFunction(() => window.__nova && Object.keys(__nova.detailModels).length > 17 && __nova.rockModels.length > 2, null, { timeout: 60000 });
    return p.evaluate(async ([t, teile]) => {
      window.requestAnimationFrame = () => 0; const T = await import('/vendor/three.module.min.js'), n = __nova, N = 512, DIR = 72;
      const r = new T.WebGLRenderer({ canvas: document.createElement('canvas') }), rt = new T.WebGLRenderTarget(N, N, { type: T.FloatType }), buf = new Float32Array(N * N * 4), cam = new T.OrthographicCamera(), sc = new T.Scene(), v = new T.Vector3();
      const mat = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float d; void main(){ vec4 m=modelViewMatrix*vec4(position,1.0); d=-m.z; gl_Position=projectionMatrix*m; }', fragmentShader: 'varying float d; void main(){ gl_FragColor=vec4(d,0.0,0.0,1.0); }' });
      const alle = [...Object.entries(n.detailModels).map(([k, m]) => [k, m.geo]), ...n.rockModels.map((m) => [m.id, m.geo])].filter((_, i) => i % teile === t), out = {};
      for (const [k, g] of alle) {
        const geo = new T.BufferGeometry(); geo.setAttribute('position', g.attributes.position); geo.setIndex(g.index); geo.computeBoundingSphere(); const S = geo.boundingSphere, R = S.radius, mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; sc.clear(); sc.add(mesh);
        const pos = g.attributes.position, nor = g.attributes.normal, c = pos.count, off = new Float32Array(c), all = new Float32Array(c); cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 0; cam.far = R * 4; cam.updateProjectionMatrix();
        for (let i = 0; i < DIR; i++) {
          const y = 1 - (2 * (i + 0.5)) / DIR, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y, Math.sin(a) * q]; cam.position.set(...d).multiplyScalar(R * 2).add(S.center); cam.lookAt(S.center); cam.updateMatrixWorld(); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, N, N, buf); const mv = cam.matrixWorldInverse;
          for (let j = 0; j < c; j++) { const w = nor.getX(j) * d[0] + nor.getY(j) * d[1] + nor.getZ(j) * d[2]; if (w <= 0.08) continue; v.fromBufferAttribute(pos, j); v.x += nor.getX(j) * R * 0.006; v.y += nor.getY(j) * R * 0.006; v.z += nor.getZ(j) * R * 0.006; v.applyMatrix4(mv); const px = Math.min(N - 1, Math.max(0, ((v.x / R + 1) * N / 2) | 0)), py = Math.min(N - 1, Math.max(0, ((v.y / R + 1) * N / 2) | 0)), z = buf[(py * N + px) * 4]; all[j] += w; if (z === 0 || z > -v.z - R * 0.008) off[j] += w; }
        }
        const a = new Uint8Array(c); let sum = 0; for (let j = 0; j < c; j++) { const o = all[j] ? 1 - off[j] / all[j] : 0; const x = Math.min(1, Math.max(0, (o - 0.12) / 0.88)); a[j] = Math.round(Math.min(0.9, x) * 255); sum += a[j]; }
        let s = ''; for (let j = 0; j < c; j += 8192) s += String.fromCharCode(...a.subarray(j, j + 8192)); out[k] = btoa(s); out[k + '#'] = [c, Math.round(sum / c)];
      } return out;
    }, [t, teile]);
  })); await b.close();
  const m = Object.assign({}, ...res), k = Object.keys(m).filter((x) => !x.endsWith('#')).sort(); for (const x of k) console.log(x, m[x + '#'].join(' Punkte, mittlere Abdunklung '));
  fs.writeFileSync(path.join(__dirname, '../src/verdeckung.js'), '// Erzeugt von werkzeuge/verdeckung-berechnen.cjs, nicht von Hand ändern\nexport const AO = ' + JSON.stringify(Object.fromEntries(k.map((x) => [x, m[x]]))) + ';\n');
})();
