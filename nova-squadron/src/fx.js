// Effekte: Partikel (ein Points-Objekt), Laserbolzen (ein InstancedMesh), Blitze, Schockringe, Sternenstaub.
import * as THREE from '../vendor/three.module.min.js';

function dotTexture(hard = 0.0) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25 + hard, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _c = new THREE.Color(), _z = new THREE.Vector3(0, 0, 1);

export class FX {
  constructor(scene, quality) {
    this.scene = scene; this.tex = dotTexture();
    const N = this.N = quality === 'low' ? 1500 : 4500; this.i = 0;
    this.pos = new Float32Array(N * 3); this.vel = new Float32Array(N * 3); this.col = new Float32Array(N * 3);
    this.life = new Float32Array(N); this.max = new Float32Array(N).fill(1); this.size = new Float32Array(N); this.drag = new Float32Array(N); this.alpha = new Float32Array(N);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1)); geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.tex }, scale: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float aSize; attribute float aAlpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float scale; void main(){ vC=color; vA=aAlpha; if(aAlpha<=0.0){ gl_Position=vec4(0.0,0.0,-9.0,1.0); gl_PointSize=0.0; return; } vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=min(400.0, aSize*scale/max(1.0,-mv.z)); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ float a=texture2D(map,gl_PointCoord).a*vA; gl_FragColor=vec4(vC*a,a); }',
    });
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5; scene.add(this.points);
    // Blitze
    this.flashes = [];
    for (let i = 0; i < 28; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); s.visible = false; s.renderOrder = 6; scene.add(s); this.flashes.push({ s, t: 0, dur: 1, size: 1 }); }
    // Druckwellen großer Explosionen: flache Scheibe in zufälliger Neigung, heller Rand, weiches Inneres
    this.shocks = []; const sg = new THREE.PlaneGeometry(2, 2);
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, c: { value: new THREE.Color() }, seed: { value: i * 7.3 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'uniform float k,seed; uniform vec3 c; varying vec2 vP; void main(){ float r=length(vP); if(r>1.0) discard; float a=atan(vP.y,vP.x); float w=0.5+0.25*sin(a*9.0+seed)+0.25*sin(a*23.0-seed*3.0+r*9.0); float edge=smoothstep(1.0,0.965,r)*smoothstep(0.80,0.965,r); float body=smoothstep(0.35,0.95,r)*smoothstep(1.0,0.9,r)*0.22*w; float f=(1.0-k)*(1.0-k); gl_FragColor=vec4((c*(body+edge*0.7)+vec3(1.0)*edge*0.5)*f*(0.65+0.35*w),1.0); }' }));
      m.visible = false; m.renderOrder = 6; scene.add(m); this.shocks.push({ m, t: 0, dur: 1, size: 1 });
    }
    this.streaks = new Streaks(scene, quality === 'low' ? 260 : 700);
    this.rings = [];
    const rg = new THREE.RingGeometry(0.95, 1, 64);
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false })); m.visible = false; scene.add(m); this.rings.push({ m, t: 0, dur: 1, size: 1 }); }
    // Sternenstaub: füllt einen Würfel um die Kamera und wickelt sich im Shader herum
    const D = 900, dg = new THREE.BufferGeometry(), dp = new Float32Array(D * 3); for (let i = 0; i < D * 3; i++) dp[i] = Math.random() * 500;
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    this.dust = new THREE.Points(dg, new THREE.ShaderMaterial({
      uniforms: { cam: { value: new THREE.Vector3() }, map: { value: this.tex } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'uniform vec3 cam; varying float vA; void main(){ vec3 p=mod(position-cam+250.0,500.0)-250.0; float d=length(p); vA=smoothstep(250.0,150.0,d)*smoothstep(8.0,40.0,d); vec4 mv=viewMatrix*vec4(p+cam,1.0); gl_PointSize=clamp(900.0/max(1.0,-mv.z),1.0,5.0); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D map; varying float vA; void main(){ float a=texture2D(map,gl_PointCoord).a*vA*0.8; gl_FragColor=vec4(vec3(0.75,0.85,1.0)*a,a); }',
    }));
    this.dust.frustumCulled = false; scene.add(this.dust);
  }
  p(x, y, z, vx, vy, vz, life, size, r, g, b, drag = 0.96) {
    const i = this.i; this.i = (i + 1) % this.N; const j = i * 3;
    this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = z; this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
    this.col[j] = r; this.col[j + 1] = g; this.col[j + 2] = b; this.life[i] = this.max[i] = life; this.size[i] = size; this.drag[i] = drag;
  }
  spark(pos, n, speed, life, size, r, g, b, inherit) {
    for (let k = 0; k < n; k++) {
      _v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      if (inherit) _v.add(inherit);
      this.p(pos.x, pos.y, pos.z, _v.x, _v.y, _v.z, life * (0.5 + Math.random() * 0.5), size * (0.6 + Math.random() * 0.8), r, g, b);
    }
  }
  burst(pos, n, speed, life, w, r, g, b, inherit, stretch = 0.05) { for (let k = 0; k < n; k++) { _v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.25 + Math.random() * 0.85)); if (inherit) _v.addScaledVector(inherit, 0.7); this.streaks.spark(pos, _v.x, _v.y, _v.z, life * (0.4 + Math.random() * 0.7), w * (0.6 + Math.random() * 0.7), r, g, b, stretch); } }
  shock(pos, size, c, dur = 1.1) { const s = this.shocks.find((s) => s.t <= 0) || this.shocks[0]; s.t = s.dur = dur; s.size = size; s.m.position.copy(pos); s.m.rotation.set(1.571 + (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, 0); s.m.material.uniforms.c.value.setRGB(c[0], c[1], c[2]); s.m.visible = true; }
  flash(pos, size, c, dur = 0.3) { const f = this.flashes.find((f) => f.t <= 0) || this.flashes[0]; f.t = f.dur = dur; f.size = size; f.s.position.copy(pos); f.s.material.color.setRGB(c[0], c[1], c[2]); f.s.visible = true; }
  ring(pos, size, c, dur = 0.7) { const r = this.rings.find((r) => r.t <= 0) || this.rings[0]; r.t = r.dur = dur; r.size = size; r.m.position.copy(pos); r.m.material.color.setRGB(c[0] * 1.2, c[1] * 1.2, c[2] * 1.2); r.m.visible = true; }
  update(dt, camera) {
    for (const s of this.shocks) { if (s.t <= 0) continue; s.t -= dt; const k = 1 - Math.max(0, s.t / s.dur); s.m.scale.setScalar(s.size * (1 - Math.pow(1 - k, 2.6)) + 0.1); s.m.material.uniforms.k.value = k; if (s.t <= 0) s.m.visible = false; }
    this.streaks.update(dt);
    const { pos, vel, life, max, alpha, drag, N } = this;
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue;
      const l = (life[i] -= dt), j = i * 3;
      if (l <= 0) { alpha[i] = 0; continue; }
      const d = Math.pow(drag[i], dt * 60); vel[j] *= d; vel[j + 1] *= d; vel[j + 2] *= d;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      const k = l / max[i]; alpha[i] = k * k * (3 - 2 * k);
    }
    const a = this.points.geometry.attributes; a.position.needsUpdate = a.color.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = true;
    this.mat.uniforms.scale.value = innerHeight * 0.9;
    for (const f of this.flashes) { if (f.t <= 0) continue; f.t -= dt; const k = Math.max(0, f.t / f.dur); f.s.scale.setScalar(f.size * (1.6 - k * 0.8)); f.s.material.opacity = k * k; if (f.t <= 0) f.s.visible = false; }
    for (const r of this.rings) { if (r.t <= 0) continue; r.t -= dt; const k = Math.max(0, r.t / r.dur); r.m.scale.setScalar(r.size * (1 - k * k) + 0.1); r.m.material.opacity = k * 0.7; r.m.quaternion.copy(camera.quaternion); if (r.t <= 0) r.m.visible = false; }
    this.dust.material.uniforms.cam.value.copy(camera.position);
  }
}

// Leuchtstriche: Laserbolzen, Funken und Sprunglinien. Jeder Strich ist eine zur Kamera gedrehte Kapsel mit weißglühendem Kern und farbigem Schein; alles in einem Zeichenaufruf.
export class Streaks {
  constructor(scene, cap = 700) {
    this.cap = cap; this.n = 0; this.a = new Float32Array(cap * 4); this.b = new Float32Array(cap * 3); this.c = new Float32Array(cap * 3);
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = [['iA', this.a, 4], ['iB', this.b, 3], ['iC', this.c, 3]].map(([k, arr, n]) => { const t = new THREE.InstancedBufferAttribute(arr, n); t.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, t); return t; });
    geo.instanceCount = 0; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); this.geo = geo;
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 iA; attribute vec3 iB; attribute vec3 iC; varying vec3 vC; varying float vX, vS, vL;
        void main(){ vec4 a=viewMatrix*vec4(iA.xyz,1.0), b=viewMatrix*vec4(iB,1.0); const float nz=-1.2;
          if(a.z>nz&&b.z>nz){ gl_Position=vec4(0.0,0.0,-9.0,1.0); return; } if(a.z>nz) a=mix(a,b,(nz-a.z)/(b.z-a.z)); else if(b.z>nz) b=mix(b,a,(nz-b.z)/(a.z-b.z));   // hinter der Kamera abschneiden
          vec2 d=b.xy/-b.z-a.xy/-a.z; float l=length(d); vec2 ax=l>1e-5?d/l:vec2(0.0,1.0), pr=vec2(-ax.y,ax.x); float e=position.y;
          vec4 p=mix(a,b,e); float w=max(iA.w,-p.z*0.0021);                                     // in der Ferne nie dünner als etwa ein Bildpunkt
          p.xy+=pr*position.x*w+ax*(e*2.0-1.0)*w; vL=l*-p.z/w; vS=e>0.5?vL+1.0:-1.0; vX=position.x; vC=iC*(iA.w/w); gl_Position=projectionMatrix*p; }`,
      fragmentShader: `varying vec3 vC; varying float vX, vS, vL; void main(){ float y=vS<0.0?vS:(vS>vL?vS-vL:0.0); float r=length(vec2(vX,y)); if(r>1.0) discard;
          float g=(1.0-r)*(1.0-r); float core=smoothstep(0.36,0.16,r); float m=max(vC.r,max(vC.g,vC.b)); gl_FragColor=vec4(vC*g*0.5+mix(vC,vec3(m),0.62)*core,1.0); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    this.S = Math.min(420, cap - 40); this.si = 0; this.sp = new Float32Array(this.S * 3); this.sv = new Float32Array(this.S * 3); this.sc = new Float32Array(this.S * 3); this.sl = new Float32Array(this.S); this.sm = new Float32Array(this.S).fill(1); this.sw = new Float32Array(this.S); this.ss = new Float32Array(this.S);
  }
  add(ax, ay, az, bx, by, bz, w, r, g, b) { const n = this.n; if (n >= this.cap) return; this.n++; const i = n * 3, j = n * 4; this.a[j] = ax; this.a[j + 1] = ay; this.a[j + 2] = az; this.a[j + 3] = w; this.b[i] = bx; this.b[i + 1] = by; this.b[i + 2] = bz; this.c[i] = r; this.c[i + 1] = g; this.c[i + 2] = b; }
  // Funke: fliegt, wird langsamer, kühlt ab; stretch = Länge in Sekunden Flugweg
  spark(p, vx, vy, vz, life, w, r, g, b, stretch = 0.05) { const i = this.si; this.si = (i + 1) % this.S; const j = i * 3; this.sp[j] = p.x; this.sp[j + 1] = p.y; this.sp[j + 2] = p.z; this.sv[j] = vx; this.sv[j + 1] = vy; this.sv[j + 2] = vz; this.sc[j] = r; this.sc[j + 1] = g; this.sc[j + 2] = b; this.sl[i] = this.sm[i] = life; this.sw[i] = w; this.ss[i] = stretch; }
  update(dt) {
    const { sp, sv, sc, sl, sm, sw, ss, S } = this, dr = Math.pow(0.3, dt);
    for (let i = 0; i < S; i++) {
      if (sl[i] <= 0) continue; if ((sl[i] -= dt) <= 0) continue; const j = i * 3, k = sl[i] / sm[i], q = ss[i];
      sv[j] *= dr; sv[j + 1] *= dr; sv[j + 2] *= dr; sp[j] += sv[j] * dt; sp[j + 1] += sv[j + 1] * dt; sp[j + 2] += sv[j + 2] * dt;
      this.add(sp[j] - sv[j] * q, sp[j + 1] - sv[j + 1] * q, sp[j + 2] - sv[j + 2] * q, sp[j], sp[j + 1], sp[j + 2], sw[i] * (0.4 + 0.6 * k), sc[j] * k, sc[j + 1] * k * k, sc[j + 2] * k * k * k);
    }
  }
  bolts(list, time) {
    for (const b of list) {
      if (b.kind === 1) continue; const p = b.pos, v = b.vel, c = b.c;   // Raketen zeichnet MissileMesh
      if (b.kind === 2) {   // Plasmakugel: Ball mit umlaufenden Strahlen
        const f = 1 + Math.sin(time * 31 + b.w) * 0.12; this.add(p.x, p.y, p.z, p.x + 0.01, p.y, p.z, b.w * 1.9 * f, c[0], c[1], c[2]);
        for (let i = 0; i < 3; i++) { const a = time * (5 + i * 1.7) + i * 2.1, u = b.w * (2.6 + Math.sin(time * 19 + i * 2) * 0.8); _v.set(Math.cos(a), Math.sin(a) * Math.cos(i), Math.sin(a) * Math.sin(i + 0.6)).multiplyScalar(u); this.add(p.x - _v.x, p.y - _v.y, p.z - _v.z, p.x + _v.x, p.y + _v.y, p.z + _v.z, b.w * 0.22, c[0] * 0.8, c[1] * 0.8, c[2] * 0.8); }
        continue;
      }
      const k = b.len * 0.5 / (v.length() || 1); this.add(p.x - v.x * k, p.y - v.y * k, p.z - v.z * k, p.x + v.x * k, p.y + v.y * k, p.z + v.z * k, b.w * 1.9, c[0], c[1], c[2]);
    }
  }
  flush() { this.geo.instanceCount = this.n; for (const t of this.at) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * t.itemSize); t.needsUpdate = this.n > 0; } this.n = 0; }
}

// Raketen als kleine 3D-Modelle: Rumpf, Spitze, vier Leitflossen, Düse und Triebwerksflamme
function mergeColored(parts) {
  const pos = [], nor = [], col = [];
  for (const [g, c] of parts) { const n = g.toNonIndexed(); pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); for (let i = 0; i < n.attributes.position.count; i++) col.push(c[0], c[1], c[2]); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return out;
}
export class MissileMesh {
  constructor(scene, cap = 96) {
    this.cap = cap; const X = Math.PI / 2, parts = [
      [new THREE.CylinderGeometry(0.5, 0.5, 4, 12).rotateX(X), [0.86, 0.87, 0.9]],
      [new THREE.CylinderGeometry(0.53, 0.53, 0.45, 12).rotateX(X).translate(0, 0, 1.2), [1, 0.42, 0.08]],
      [new THREE.CylinderGeometry(0.53, 0.53, 0.22, 12).rotateX(X).translate(0, 0, -0.6), [0.1, 0.16, 0.38]],
      [new THREE.ConeGeometry(0.5, 1.5, 12).rotateX(X).translate(0, 0, 2.75), [1, 0.42, 0.08]],
      [new THREE.CylinderGeometry(0.3, 0.44, 0.6, 10).rotateX(X).translate(0, 0, -2.3), [0.13, 0.13, 0.15]],
    ];
    for (let i = 0; i < 4; i++) parts.push([new THREE.BoxGeometry(0.09, 1.25, 1.3).translate(0, 0.85, -1.45).rotateZ(i * X), [0.1, 0.16, 0.38]]);
    this.mesh = new THREE.InstancedMesh(mergeColored(parts), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.38, emissive: 0x222222 }), cap);
    const fg = new THREE.ConeGeometry(0.42, 3.4, 8).rotateX(-X).translate(0, 0, -4.2);
    this.flame = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 2.2, 0.5), toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), cap);
    for (const m of [this.mesh, this.flame]) { m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  }
  draw(bolts) {
    let n = 0;
    for (const b of bolts) {
      if (b.kind !== 1 || n >= this.cap) continue;
      _v.copy(b.vel).normalize(); _q.setFromUnitVectors(_z, _v); _s.set(1.5, 1.5, 1.5); _m.compose(b.pos, _q, _s); this.mesh.setMatrixAt(n, _m);
      const f = 1.2 + Math.random() * 0.7; _s.set(1.5, 1.5, 1.5 * f); _m.compose(b.pos, _q, _s); this.flame.setMatrixAt(n, _m); n++;
    }
    for (const m of [this.mesh, this.flame]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
  }
}

// Triebwerksstrahlen: ein Kegel je Düse, alle in einem Zeichenaufruf; flackert im Shader
export class PlumeMesh {
  constructor(scene, cap = 160) {
    this.cap = cap; this.n = 0;
    const geo = new THREE.CylinderGeometry(1, 0.1, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.5);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; varying vec3 vC; varying float vF; void main(){ vUv=uv; vC=instanceColor; mat4 mm=modelMatrix*instanceMatrix; vec4 wp=mm*vec4(position,1.0); vF=abs(dot(normalize(mat3(mm)*normal), normalize(cameraPosition-wp.xyz))); gl_Position=projectionMatrix*viewMatrix*wp; }',
      fragmentShader: 'uniform float time; varying vec2 vUv; varying vec3 vC; varying float vF; void main(){ float t=clamp(1.0-vUv.y,0.0,1.0); float fl=0.78+0.22*sin(t*24.0-time*40.0+vC.b*19.0); float a=pow(1.0-t,1.7)*(0.3+0.7*vF)*fl; vec3 c=mix(vC, vC+vec3(0.5), pow(1.0-t,5.0)); gl_FragColor=vec4(c*a,a); }',
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, cap); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 3;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.setColorAt(0, _c.setRGB(1, 1, 1)); scene.add(this.mesh);
  }
  add(pos, quat, w, len, r, g, b) { if (this.n >= this.cap) return; _s.set(w, w, len); _m.compose(pos, quat, _s); this.mesh.setMatrixAt(this.n, _m); this.mesh.setColorAt(this.n, _c.setRGB(r, g, b)); this.n++; }
  flush(time) { const m = this.mesh; m.count = this.n; this.n = 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; this.mat.uniforms.time.value = time; }
}
