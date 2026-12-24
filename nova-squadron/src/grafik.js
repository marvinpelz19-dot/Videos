// Zusatzgrafik: Lichtblitze, Schatten, Schildwellen, Druckwellen-Verzerrung, Planeten mit Wolken und Nachtlichtern, zweite Sternebene, Positionslichter.
import * as THREE from '../vendor/three.module.min.js';
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), V0 = new THREE.Vector3();

// Feste Zahl von Punktlichtern, damit die Shader nie neu übersetzt werden müssen. Explosionen, Treffer und Mündungsfeuer leihen sich eines.
export class Lichter {
  constructor(scene) { this.scene = scene; this.l = []; this.gain = 1; }
  setze(n) {
    while (this.l.length > n) this.scene.remove(this.l.pop().p);
    while (this.l.length < n) { const p = new THREE.PointLight(0xffffff, 0, 100, 2); this.scene.add(p); this.l.push({ p, t: 0, dur: 1, s: 0 }); }
  }
  zeige(pos, c, stark, dur, weit) {
    let b = null; for (const x of this.l) if (!b || x.p.intensity < b.p.intensity) b = x;
    if (!b || b.p.intensity > stark * this.gain) return; const m = Math.max(c[0], c[1], c[2], 0.01);
    b.p.color.setRGB(c[0] / m, c[1] / m, c[2] / m); b.p.position.copy(pos); b.p.distance = weit; b.s = stark * this.gain; b.t = b.dur = dur; b.p.intensity = b.s;
  }
  update(dt) { for (const x of this.l) { if (x.t <= 0) continue; x.t -= dt; const k = Math.max(0, x.t / x.dur); x.p.intensity = x.s * k * k; } }
}

// Schild: durchsichtige Hülle, sichtbar nur nach Treffern. Vom Einschlag läuft eine Welle über die Fläche.
export class Schilde {
  constructor(scene) {
    const geo = new THREE.SphereGeometry(1, 40, 28);
    this.s = [0, 1, 2].map((i) => {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { h: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 1)) }, c: { value: new THREE.Color(0.35, 0.8, 1.8) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP=position; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
        fragmentShader: `uniform vec4 h[4]; uniform vec3 c; varying vec3 vP, vN, vV;
          float wabe(vec2 p){ p.x*=1.1547; vec2 g=vec2(p.x,p.y+0.5*mod(floor(p.x),2.0)), f=abs(fract(g)-0.5); return smoothstep(0.10,0.0,abs(max(f.x*1.5+f.y,f.y*2.0)-1.0)); }   // Sechseckgitter
          void main(){ vec3 n=normalize(vP); float w=0.0, g=0.0;
            for(int i=0;i<4;i++){ float a=h[i].w; if(a>=1.0) continue; float an=acos(clamp(dot(n,h[i].xyz),-0.9999,0.9999)), f=(1.0-a)*(1.0-a), d=(an-a*3.2)/0.11, e=(an-a*3.2+0.35)/0.3; w+=exp(-d*d)*f*0.55+exp(-an*an*14.0)*f*f*0.8+step(an,a*3.2)*exp(-e*e)*f*0.12; g+=f; }
            float r=1.0-clamp(abs(dot(normalize(vN),normalize(vV))),0.0,1.0), net=wabe(vec2(atan(n.z,abs(n.x)<1e-4?1e-4:n.x)*5.1,n.y*7.0));
            gl_FragColor=vec4(c*(w*(0.35+1.3*net)+r*r*r*r*min(g,1.0)*0.4),1.0); }` }));
      m.visible = false; m.renderOrder = 5; m.frustumCulled = false; scene.add(m); return { m, u: m.material.uniforms, n: 0, frei: i > 0, folgt: null };
    });
  }
  // folgt = Objekt mit pos; quat = Lage der Hülle; radien = Halbachsen; von = Weltpunkt des Einschlags
  treffer(folgt, quat, radien, von, c, eigen) {
    let s = this.s[0]; if (!eigen) { s = this.s.slice(1).find((x) => x.folgt === folgt) || this.s.slice(1).find((x) => !x.m.visible); if (!s) return; }
    s.folgt = folgt; s.quat = quat; s.m.scale.set(radien[0], radien[1], radien[2]); s.u.c.value.setRGB(c[0], c[1], c[2]);
    const h = s.u.h.value[s.n = (s.n + 1) % 4]; _v.copy(von).sub(folgt.pos); if (quat) _v.applyQuaternion(_q.copy(quat).invert()); _v.divide(s.m.scale).normalize(); if (!(_v.lengthSq() > 0.5)) _v.set(0, 0, 1); h.set(_v.x, _v.y, _v.z, 0); s.m.visible = true;
  }
  update(dt) {
    for (const s of this.s) { if (!s.m.visible) continue; let on = false; for (const h of s.u.h.value) if (h.w < 1) { h.w = Math.min(1, h.w + dt / 0.7); on = true; } if (!on || s.folgt.alive === false) { s.m.visible = false; for (const h of s.u.h.value) h.w = 1; s.folgt = null; continue; } s.m.position.copy(s.folgt.pos); if (s.quat) s.m.quaternion.copy(s.quat); else s.m.quaternion.identity(); }
  }
  aus() { for (const s of this.s) { s.m.visible = false; for (const h of s.u.h.value) h.w = 1; } }
}

// Druckwellen großer Explosionen verzerren kurz das Bild. Liefert Mitte, Radius und Stärke für zwei Wellen an den Nachbearbeitungs-Shader.
export class Druck {
  constructor() { this.w = [0, 1].map(() => ({ p: new THREE.Vector3(), t: 0, dur: 1, r: 1, u: new THREE.Vector4() })); this.an = true; }
  neu(pos, r, dur = 0.8) { if (!this.an) return; const x = this.w[0].t <= this.w[1].t ? this.w[0] : this.w[1]; x.p.copy(pos); x.r = r; x.t = x.dur = dur; }
  update(dt, cam) {
    let on = false; for (const x of this.w) {
      x.u.w = 0; if (x.t <= 0) continue; x.t -= dt; if (x.t <= 0) continue; const k = 1 - x.t / x.dur; _v.copy(x.p).applyMatrix4(cam.matrixWorldInverse); const z = -_v.z; if (z < 5) continue;
      _v.copy(x.p).project(cam); const r = (x.r * (1 - (1 - k) * (1 - k))) / z / Math.tan((cam.fov * Math.PI) / 360) / 2; if (r > 1.6) continue; x.u.set(_v.x * 0.5 + 0.5, _v.y * 0.5 + 0.5, r, Math.min(0.03, 0.1 * r + 0.006) * (1 - k) * (1 - k)); on = true;
    } return on;
  }
  aus() { for (const x of this.w) x.t = 0; }
}

// Planet mit eigener Beleuchtung: harte Tag-Nacht-Grenze, ziehende Wolken mit Schatten, Städte auf der Nachtseite
export function planetMat(map, extra, env, sd) {
  return new THREE.ShaderMaterial({ uniforms: { map: { value: map }, ex: { value: extra }, sd: { value: sd.clone() }, sc: { value: new THREE.Color(...env.sunCol) }, at: { value: new THREE.Color(...env.atmo) }, k: { value: new THREE.Vector3(env.clouds || 0, env.cities || 0, env.glow ? 1 : 0) }, time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vW=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D map, ex; uniform vec3 sd, sc, at, k; uniform float time; varying vec2 vUv; varying vec3 vW;
      void main(){ float s=dot(normalize(vW),sd), tag=smoothstep(-0.10,0.42,s), nacht=1.0-smoothstep(-0.16,0.10,s); vec3 b=texture2D(map,vUv).rgb; vec3 col=b*(sc*tag*1.05+at*0.10+0.07);
        vec2 cu=vUv+vec2(time*0.0011,0.0); float c=texture2D(ex,cu).r*k.x, cs=texture2D(ex,cu+vec2(0.004,0.003)).r*k.x;
        col*=1.0-0.5*cs*(1.0-c); col=mix(col,mix(vec3(0.95),at,0.25)*sc*(tag*0.95+0.012),c);
        float d=(s-0.05)/0.13; col+=at*vec3(0.5,0.28,0.16)*exp(-d*d)*0.16;                                     // Abendrot an der Tag-Nacht-Grenze
        col+=vec3(1.0,0.68,0.34)*texture2D(ex,vUv).g*k.y*nacht*(1.0-0.8*c)*2.2; col+=b*vec3(1.5,0.85,0.45)*k.z*(1.0-0.75*c);
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

// Zweite Sternebene: verschiebt sich beim Fliegen leicht gegen den Himmel und gibt Tiefe
export class Sterne {
  constructor(scene, n = 620) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), a = new Float32Array(n * 2); for (let i = 0; i < n * 3; i++) p[i] = Math.random() * 4200; for (let i = 0; i < n; i++) { a[i * 2] = Math.random() ** 3; a[i * 2 + 1] = Math.random(); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 2)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { cam: { value: new THREE.Vector3() }, px: { value: 1 }, time: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec2 a; uniform vec3 cam; uniform float px, time; varying vec3 vC; void main(){ vec3 p=mod(position-cam*0.22,4200.0)-2100.0; float d=length(p); float f=smoothstep(350.0,900.0,d)*smoothstep(2100.0,1500.0,d); f*=0.8+0.2*sin(time*(1.0+a.y*2.0)+a.y*40.0); vC=mix(vec3(1.0,0.82,0.66),vec3(0.7,0.84,1.0),a.y)*f*(0.35+1.1*a.x); gl_PointSize=px*(1.6+2.4*a.x); gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.0); gl_Position.z=gl_Position.w*0.99995; }',
      fragmentShader: 'varying vec3 vC; void main(){ float r=length(gl_PointCoord-0.5)*2.0; float g=max(0.0,1.0-r); gl_FragColor=vec4(vC*g*g*1.6,1.0); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = -5; scene.add(this.m);
  }
  update(cam, t, px) { const u = this.m.material.uniforms; u.cam.value.copy(cam.position); u.time.value = t; u.px.value = px; }
}

// Schatten nur um Marc herum: die Lichtkamera folgt dem Schiff und rastet auf ganze Bildpunkte ein, damit nichts flimmert
export class Schatten {
  constructor(scene, sun) { this.sun = sun; this.dir = new THREE.Vector3(0, 1, 0); scene.add(sun.target); const s = sun.shadow; s.mapSize.set(2048, 2048); s.bias = -0.0006; s.normalBias = 0.35; s.radius = 1.6; s.camera.near = 1; s.camera.far = 1100; this.half = 0; }
  setze(an) { if (this.sun.castShadow !== an) { this.sun.castShadow = an; if (!an && this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } } }
  sparen(ja) { this.sun.shadow.intensity = ja ? 0 : 1; this.sun.shadow.autoUpdate = !ja; }
  richte(mitte, half) {
    const c = this.sun.shadow.camera; if (this.half !== half) { this.half = half; c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix(); this.sun.shadow.normalBias = half > 60 ? 0.35 : 0.04; }
    const px = (half * 2) / 2048; _q.setFromUnitVectors(_w.set(0, 0, 1), this.dir); _v.copy(mitte).applyQuaternion(_q.invert()); _v.x = Math.round(_v.x / px) * px; _v.y = Math.round(_v.y / px) * px; _v.applyQuaternion(_q.invert());
    this.sun.target.position.copy(_v); this.sun.position.copy(_v).addScaledVector(this.dir, 550);
  }
  frei() { this.sun.target.position.copy(V0); this.sun.position.copy(this.dir); }
}

// Feste Leuchtfarbe je Gegnerart: Triebwerk, Augen, Positionslichter und Randlicht tragen dieselbe Farbe
export const ART = { drone: [3.0, 0.62, 0.16], inter: [2.3, 2.5, 0.3], bomber: [3.0, 1.5, 0.12], ace: [2.2, 0.5, 4.0], kami: [4.2, 0.16, 0.12], jammer: [3.4, 0.4, 2.2], shielder: [0.4, 1.7, 3.2], corvette: [3.2, 0.9, 0.3], hauler: [2.8, 1.8, 0.5] };
export const artVon = (id) => ART[id.replace(/\d$/, '')];
const glueh = {};
export function faerbe(mesh, kind) {
  const c = ART[kind]; if (!c) return; const m = (glueh[kind] ||= (() => { const x = new THREE.MeshBasicMaterial({ toneMapped: false }); x.color.setRGB(c[0], c[1], c[2]); return x; })());
  mesh.traverse((o) => { if (o.isMesh && o.material.isMeshBasicMaterial && !o.userData.keep && !o.material.transparent) o.material = m; });
}

// Anbaupunkte für Positionslichter: die äußersten Punkte des Modells in festen Richtungen
export function enden(geo, dirs) {
  const p = geo.attributes.position, best = dirs.map(() => -1e9), out = dirs.map(() => new THREE.Vector3());
  for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); for (let k = 0; k < dirs.length; k++) { const s = _v.x * dirs[k][0] + _v.y * dirs[k][1] + _v.z * dirs[k][2]; if (s > best[k]) { best[k] = s; out[k].copy(_v); } } }
  return out;
}

// Vorberechnete Abdunklung in Fugen und Nischen (werkzeuge/verdeckung-berechnen.cjs): ein Byte je Eckpunkt
export function verdeckung(geo, b64, k = 1) {
  if (!b64) return; const s = atob(b64); if (s.length !== geo.attributes.position.count) return; const a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i) * k; geo.setAttribute('aOcc', new THREE.BufferAttribute(a, 1, true));
}
