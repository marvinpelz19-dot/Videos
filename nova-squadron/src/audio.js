// Klang: vorberechnete Geräusche aus eigener Synthese (klang.js, erzeugt von werkzeuge/klang/effekte.py), dazu kleine Live-Töne und Musik.
import { KLANG } from './klang.js';

let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null, reverb = null;
let musicOn = false, musicTimer = 0, step = 0, intensity = 0, nextT = 0;
export const audioState = { sound: true, music: true };
const bank = {}, loops = {};   // bank: Name ohne Ziffer -> Varianten; loops: nahtlose Schleifen

export function initAudio() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }   // iPad meldet nach Anruf oder Sperre „interrupted“
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC({ latencyHint: 'interactive' });
  master = ctx.createDynamicsCompressor(); master.threshold.value = -12; master.knee.value = 12; master.ratio.value = 5; master.attack.value = 0.002; master.release.value = 0.16; master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.5; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.5; musicBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // Hall: künstliche Impulsantwort (2,4 s abklingendes Rauschen), nur für Fanfare und erzeugte Musik; die Geräusche bringen ihren Raum mit
  const ir = ctx.createBuffer(2, ctx.sampleRate * 2.4, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3.2); }
  reverb = ctx.createConvolver(); reverb.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.5; reverb.connect(rg).connect(sfxBus);
  applyAudioState();
  for (const [k, b64] of Object.entries(KLANG)) {
    try {
      const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      ctx.decodeAudioData(u.buffer, (buf) => { if (k.startsWith('L_')) loops[k.slice(2)] = buf; else { const x = buf.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]) < 0.004) i++; buf.t0 = Math.max(0, i / buf.sampleRate - 0.001); (bank[k.replace(/\d+$/, '')] ||= []).push(buf); } }, () => {});   // t0: Vorlauf des MP3 überspringen, damit der Schuss sofort kommt
    } catch { /* ohne diesen Klang weiter */ }
  }
}
export function applyAudioState() {
  if (!ctx) return;
  sfxBus.gain.value = audioState.sound ? 0.5 : 0; musicBus.gain.value = audioState.music ? 0.5 : 0;
}
function env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
function tone(type, f0, f1, dur, vol, bus = sfxBus, when = 0, attack = 0.005) {
  if (!ctx) return; const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, attack, vol, dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, f0, f1, q = 0.8, type = 'lowpass') {
  if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  env(g, t, 0.004, vol, dur); s.connect(f).connect(g).connect(sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
// Ein Geräusch abspielen: Variante wechselt, Tonhöhe schwankt leicht. cut = Tiefpass für entfernte Quellen. Höchstens 26 Stimmen zugleich.
let voices = 0; const lastVar = {};
function play(name, vol = 1, rate = 1, pan = 0, cut = 0, when = 0) {
  const list = bank[name]; if (!ctx || !list || !list.length || voices > 26 || vol < 0.01) return null;
  let i = (Math.random() * list.length) | 0; if (list.length > 1 && i === lastVar[name]) i = (i + 1) % list.length; lastVar[name] = i;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = list[i]; s.playbackRate.value = rate * (0.955 + Math.random() * 0.09); g.gain.value = vol;
  let out = s; if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; out = out.connect(f); }
  out = out.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); out = out.connect(p); }
  out.connect(sfxBus); voices++; s.onended = () => { voices--; }; s.start(ctx.currentTime + when, list[i].t0); return s;
}
// Schleife (Triebwerk, Lanze): eine Periode ist genau 1 s, wiederholt wird die Mitte der Datei
function loop(name) { if (!ctx || !loops[name]) return null; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = loops[name]; s.loop = true; s.loopStart = 1; s.loopEnd = 2; g.gain.value = 0; s.connect(g).connect(sfxBus); s.start(0, 1); return { s, g }; }
const far = (near) => 900 + near * near * 15000;   // weit weg klingt dumpf
let lastShot = 0, lastHit = 0, lastBoom = 0, lastRock = 0, lastFoe = 0, eng = null, lance = null;
export const sfx = {
  laser() { if (!ctx || ctx.currentTime - lastShot < 0.05) return; lastShot = ctx.currentTime; play('laser', 0.5); },
  spread() { play('faecher', 0.75); },
  missile() { play('rakete', 0.75); },
  orb() { play('torpedo', 0.95); },
  enemyShot(pan = 0, near = 1) { if (!ctx || ctx.currentTime - lastFoe < 0.045) return; lastFoe = ctx.currentTime; play('feind', 0.12 + near * 0.3, 1, pan, far(near)); },
  hit(pan = 0) { if (!ctx || ctx.currentTime - lastHit < 0.04) return; lastHit = ctx.currentTime; play('blech', 0.4, 1, pan); },
  shieldHit() { play('schild', 0.85); },
  rockHit(near = 1, pan = 0, big = 0) { if (!ctx || ctx.currentTime - lastRock < 0.06) return; lastRock = ctx.currentTime; play('fels', (0.25 + near * 0.6) * (1 + big * 0.3), 1 - big * 0.25, pan, far(near)); },
  rockBreak(size = 1, near = 1, pan = 0) { play('bruch', 0.35 + near * 0.75, 1.25 / Math.pow(size, 0.35), pan, far(near)); if (size > 1.6) play('boomS', 0.4 * near, 0.6, pan, 1400); },
  crash(hard = 1) { play('rums', 0.95 * hard, 1); },
  smash() { play('rums', 0.4, 1.5); },
  boom(size = 1, pan = 0, near = 1) {
    if (!ctx || ctx.currentTime - lastBoom < 0.05) return; lastBoom = ctx.currentTime; const v = 0.3 + near * 0.75;
    play(size < 0.9 ? 'boomS' : size < 2.3 ? 'boomM' : 'boomL', v, Math.pow(size < 0.9 ? 0.55 / size : size < 2.3 ? 1.4 / size : 3 / size, 0.22), pan, far(near));
  },
  // Jeder Gegnertyp stirbt mit eigenem Klang: Grundexplosion plus Beiklang
  death(kind, size = 1, pan = 0, near = 1) {
    if (!ctx) return; const v = Math.min(1, 0.3 + near * 0.7); sfx.boom(size, pan, near);
    if (kind === 'drone' || kind === 'target' || kind === 'turret') play('blech', 0.35 * v, 0.55, pan, 0, 0.05);
    else if (kind === 'inter') play('vorbei', 0.3 * v, 1.7, pan);
    else if (kind === 'kami') for (let i = 1; i < 4; i++) play('boomS', 0.4 * v, 1.3 + i * 0.1, pan, 0, i * 0.07);
    else if (kind === 'bomber') play('boomM', 0.7 * v, 0.75, pan, 0, 0.26);
    else if (kind === 'jammer' || kind === 'gen' || kind === 'buoy') play('schild', 0.6 * v, 0.55, pan, 0, 0.04);
    else if (kind === 'shielder') { play('schild', 0.8 * v, 0.8, pan); for (const f of [3100, 2300, 1700]) tone('sine', f, f * 0.5, 0.6, 0.04 * v); }
    else if (kind === 'ace') { play('vorbei', 0.8 * v, 0.7, pan); play('boomL', 0.8 * v, 1, pan, 0, 0.35); }
    else if (kind === 'corvette' || kind === 'hauler' || kind === 'core') { play('rums', 0.7 * v, 0.45, pan, 0, 0.1); for (let i = 1; i <= 4; i++) play(i % 2 ? 'boomL' : 'boomM', 0.7 * v, 0.7, pan, 0, i * 0.36); }
  },
  overheat() { noise(1.3, 0.3, 7000, 2500, 0.8, 'highpass'); play('boot', 0.5, 0.45); },
  cooled() { play('boot', 0.35, 1.1); },
  heavy(vol = 0.5, rate = 1, pan = 0) { play('schwer', Math.min(1, vol * 1.6), rate > 1.9 ? 1.35 : rate > 1.4 ? 1 : 0.85, pan); },
  // Triebwerk: läuft durch, Tonhöhe und Lautstärke folgen dem Tempo (0 = Bremse, 1 = Reise, 2 = Schub)
  engine(k) {
    if (!ctx) return; const tt = ctx.currentTime; if (k < 0) { if (eng) eng.g.gain.setTargetAtTime(0, tt, 0.1); return; }
    if (!eng && !(eng = loop('triebwerk'))) return;
    eng.s.playbackRate.setTargetAtTime(0.62 + k * 0.42, tt, 0.18); eng.g.gain.setTargetAtTime(0.05 + k * 0.075, tt, 0.18);
  },
  jump() { play('sprung', 0.9); },
  alarm() { play('alarm', 0.4); },
  robot() { play('robo', 0.32); },
  // Erfolgsfanfare: Blechbläser in D-Dur, Pauke, Becken. big = Bosssieg (länger, mit Schlussakkord)
  fanfare(big) {
    if (!ctx) return; duck(big ? 4.5 : 3); const t0 = ctx.currentTime + 0.05, seq = big ? [[62, 0, 0.22], [66, 0.22, 0.22], [69, 0.44, 0.22], [74, 0.66, 0.5], [71, 1.16, 0.22], [74, 1.38, 0.22], [78, 1.6, 1.6]] : [[62, 0, 0.16], [66, 0.16, 0.16], [69, 0.32, 0.16], [74, 0.48, 1.1]];
    const brass = (m, t, d, v) => { for (const [det, oc] of [[-7, 0], [6, 0], [0, -12], [3, 12]]) { const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 440 * Math.pow(2, (m + oc - 69) / 12); o.detune.value = det; f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(2600, t + 0.06); f.frequency.linearRampToValueAtTime(1500, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * (oc === 12 ? 0.4 : 1), t + 0.03); g.gain.setValueAtTime(v * (oc === 12 ? 0.4 : 1), t + d * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.12); o.connect(f).connect(g).connect(sfxBus); g.connect(reverb); o.start(t); o.stop(t + d + 0.2); } };
    for (const [m, at, d] of seq) brass(m, t0 + at, d, 0.07);
    const last = seq[seq.length - 1]; for (const iv of [4, 7]) brass(last[0] - 12 + iv, t0 + last[1], last[2], 0.045);        // Schlussakkord
    for (const at of big ? [0, 0.66, 1.6] : [0, 0.48]) setTimeout(() => { tone('sine', 110, 40, 0.6, 0.7); noise(0.08, 0.3, 900, 300); }, (at + 0.05) * 1000);   // Pauke
    setTimeout(() => noise(big ? 2.4 : 1.4, 0.22, 9000, 5000, 0.5, 'highpass'), (last[1] + 0.05) * 1000);                         // Becken
  },
  jam() { play('schild', 0.8, 0.5); tone('square', 1400, 200, 0.35, 0.08); },
  pick() { tone('triangle', 587, 587, 0.12, 0.2); tone('triangle', 880, 880, 0.16, 0.2, sfxBus, 0.1); tone('triangle', 1175, 1175, 0.4, 0.2, sfxBus, 0.2); },
  loop() { play('vorbei', 0.35, 0.6); noise(1.3, 0.25, 300, 2600, 1.1, 'bandpass'); },
  nova() { duck(1.6); play('nova', 1, 1, 0, 0, 0.12); },
  down() { play('boomM', 0.8, 0.9); play('schild', 0.9, 0.5); play('alarm', 0.35, 1, 0, 0, 0.3); },
  boost() { play('rakete', 0.45, 0.8); },
  roll() { noise(0.35, 0.2, 1400, 380, 1.5, 'bandpass'); },
  flyby(kind, pan = 0) { play('vorbei', kind === 'bomber' ? 0.75 : 0.6, kind === 'ace' ? 1.3 : kind === 'bomber' ? 0.62 : 1, pan); },
  click() { tone('sine', 1319, 1319, 0.05, 0.1); tone('sine', 1976, 1976, 0.06, 0.07, sfxBus, 0.045); },
  radio() { play('boot', 0.28); },
  buy() { tone('sine', 660, 660, 0.1, 0.16); tone('sine', 990, 990, 0.16, 0.16, sfxBus, 0.09); tone('sine', 1320, 1320, 0.26, 0.14, sfxBus, 0.18); },
  deny() { tone('square', 180, 120, 0.16, 0.12); },
  warn() { play('alarm', 0.6); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, 0.5, 0.2, sfxBus, i * 0.13)); },
  phase() { tone('triangle', 440, 440, 0.2, 0.15); tone('triangle', 660, 660, 0.3, 0.15, sfxBus, 0.14); },
  beam(on) {
    if (!ctx) return; const t = ctx.currentTime;
    if (on && !lance) { lance = loop('lanze'); if (lance) { lance.s.playbackRate.setValueAtTime(1.7, t); lance.s.playbackRate.exponentialRampToValueAtTime(1, t + 0.12); lance.g.gain.setTargetAtTime(0.34, t, 0.015); } play('laser', 0.35, 0.6); }
    else if (!on && lance) { const b = lance; lance = null; b.g.gain.setTargetAtTime(0, t, 0.05); b.s.playbackRate.setTargetAtTime(0.5, t, 0.08); b.s.stop(t + 0.35); }
  },
};

// ---- Musik: eigene Filmmusik in d-Moll, live erzeugt. Schichten je nach Lage: Chorfläche und Hornthema (immer),
// Streicher-Ostinato und Taikos (Gefecht), hohe Spiccato-Streicher (hitziges Gefecht), Blech-„Braam“ (Großkampfschiff).
const PROG = [[38, 0], [38, 0], [34, 1], [34, 1], [41, 1], [41, 1], [36, 1], [33, 1]];        // Dm Dm B B F F C A  (0 = Moll, 1 = Dur)
const THEME = [[62, 0, 8], [69, 8, 8], [65, 16, 12], [64, 28, 4], [62, 32, 8], [70, 40, 8], [69, 48, 16], [72, 64, 8], [69, 72, 8], [65, 80, 12], [67, 92, 4], [64, 96, 8], [67, 104, 8], [69, 112, 8], [73, 120, 8]];   // Ton, Start, Länge in Sechzehnteln
const OST = [0, 0, 7, 0, 12, 0, 7, 0, 0, 0, 7, 0, 12, 7, 3, 7];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
let mVerb = null;
function voice(type, f, t, dur, vol, cut, att = 0.01, det = 0, wet = 0.3, cutEnd = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter(); o.type = type; o.frequency.value = f; o.detune.value = det;
  fl.type = 'lowpass'; fl.frequency.setValueAtTime(cut, t); if (cutEnd) fl.frequency.exponentialRampToValueAtTime(cutEnd, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setValueAtTime(vol, t + Math.max(att, dur * 0.6)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(fl).connect(g).connect(musicBus); if (wet && mVerb) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(mVerb); }
  o.start(t); o.stop(t + dur + 0.05);
}
function drum(t, vol, f0 = 95, len = 0.5) {   // Taiko: Fell (Sinus mit Tonhöhenfall) plus Schlägel (Rauschen)
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(34, t + len * 0.6); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(musicBus); if (mVerb) g.connect(mVerb); o.start(t); o.stop(t + len + 0.05);
  const n = ctx.createBufferSource(), ng = ctx.createGain(), nf = ctx.createBiquadFilter(); n.buffer = noiseBuf; nf.type = 'lowpass'; nf.frequency.value = 900; ng.gain.setValueAtTime(vol * 0.5, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); n.connect(nf).connect(ng).connect(musicBus); n.start(t, Math.random()); n.stop(t + 0.12);
}
function musicStep(t) {
  if (orchestra()) { step++; return; }
  if (!mVerb) { mVerb = ctx.createConvolver(); mVerb.buffer = reverb.buffer; const g = ctx.createGain(); g.gain.value = 0.7; mVerb.connect(g).connect(musicBus); }
  const I = intensity, bar = Math.floor(step / 16) % 8, s = step % 16, [root, maj] = PROG[bar], third = maj ? 4 : 3, ch = [0, third, 7], sp = 60 / (84 + Math.min(1, I) * 30) / 4;
  if (s === 0) {   // Chorfläche: Akkord in zwei Oktaven, leicht verstimmt
    for (const iv of ch) for (const oc of [12, 24]) voice('sawtooth', hz(root + oc + iv), t, sp * 17, 0.035, 420 + I * 500, sp * 5, (Math.random() - 0.5) * 16, 0.6);
    voice('sine', hz(root - 12), t, sp * 17, 0.22, 200, 0.2, 0, 0);
    if (I > 0.9 && bar % 4 === 0) for (const d of [-14, -5, 6, 13]) voice('sawtooth', hz(root - 12), t, sp * 30, 0.085, 150, 0.12, d, 0.5, 1300);   // Braam
  }
  for (const [note, st, len] of THEME) if (st === bar * 16 + s) { const v = 0.05 + (1 - Math.min(1, I)) * 0.05; voice('sawtooth', hz(note - 12), t, sp * len * 1.05, v, 950, 0.07, -6, 0.7); voice('sawtooth', hz(note - 12), t, sp * len * 1.05, v, 950, 0.07, 7, 0.7); voice('triangle', hz(note), t, sp * len, v * 0.5, 1800, 0.09, 0, 0.7); }   // Hörner
  if (I > 0.25) {
    if (s % 2 === 0 || I > 0.75) { const n = root + (OST[s] === 3 ? third : OST[s]); voice('sawtooth', hz(n), t, sp * 1.5, (s % 4 === 0 ? 0.11 : 0.07) * Math.min(1, I + 0.3), 500 + I * 900, 0.004, 0, 0.15, 220); voice('sawtooth', hz(n + 12), t, sp * 1.2, 0.03 * I, 1400, 0.004, 9, 0.15, 300); }   // tiefe Streicher
    if (s === 0) drum(t, 0.7 * Math.min(1, I + 0.2), 105, 0.7); else if (s === 8) drum(t, 0.5 * I, 90, 0.5);
    if (bar % 2 === 1 && s >= 12) drum(t, (0.2 + (s - 12) * 0.09) * I, 120 + (s - 12) * 8, 0.25);                       // Auftakt-Wirbel
    if (I > 0.6 && (s === 6 || s === 14)) drum(t, 0.3 * I, 150, 0.2);
  }
  if (I > 0.55) { const iv = ch[[0, 1, 2, 1, 2, 1, 0, 1, 2, 0, 1, 2, 1, 0, 2, 1][s]]; voice('sawtooth', hz(root + 36 + iv), t, sp * 0.9, 0.028 * I, 2600, 0.003, 0, 0.35, 700); }   // hohe Spiccato-Streicher
  if (bar === 7 && s === 8) { const n = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); n.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(5000, t + sp * 8); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 + I * 0.1, t + sp * 7.6); g.gain.exponentialRampToValueAtTime(0.0001, t + sp * 8.4); n.connect(f).connect(g).connect(musicBus); if (mVerb) g.connect(mVerb); n.start(t, 0); n.stop(t + sp * 9); }   // Anschwellen vor der Eins
  step++;
}
export function setIntensity(v) { intensity = v; }
// Orchesterstücke (Dateien in assets/, Lizenz siehe README). Läuft eines, schweigt die erzeugte Musik; sie bleibt als Ersatz.
const tracks = {}; let scene = '';
function track(name) {
  if (!tracks[name]) {
    const el = new Audio(); el.loop = true; el.preload = 'auto'; el.src = globalThis.NOVA_MUSIC?.[name] || `./assets/${name}.mp3`;
    const tr = (tracks[name] = { el, g: ctx.createGain(), ok: true }); tr.g.gain.value = 0; el.addEventListener('error', () => { tr.ok = false; });
    try { ctx.createMediaElementSource(el).connect(tr.g).connect(musicBus); } catch { tr.ok = false; }
  }
  return tracks[name];
}
const orchestra = () => { const t = tracks[scene]; return !!(t && t.ok && !t.el.paused && t.el.readyState >= 2); };
const LEVEL = { music_battle: 0.8, music_boss: 0.62, music_theme: 0.62, music_hangar: 0.55 };
export function setScene(name) {   // music_theme (Titel, Hangar, Sieg), music_hangar (Comic), music_battle, music_boss
  if (!ctx || scene === name) return; scene = name; const now = ctx.currentTime;
  for (const k in tracks) { tracks[k].g.gain.setTargetAtTime(0, now, 0.5); const el = tracks[k].el; if (k !== name) setTimeout(() => { if (scene !== k) el.pause(); }, 2500); }
  const t = track(name); if (name !== 'music_battle' || t.el.ended) { try { t.el.currentTime = 0; } catch { /* egal */ } } t.g.gain.cancelScheduledValues(now); t.g.gain.setTargetAtTime(LEVEL[name], now, 0.6); t.el.play().catch(() => { t.ok = t.ok && true; });
}
export const musicInfo = () => { const t = tracks[scene]; return { scene, ok: !!t?.ok, paused: t?.el.paused, time: +(t?.el.currentTime || 0).toFixed(1), orchestra: orchestra() }; };
export const klangInfo = () => ({ varianten: Object.fromEntries(Object.entries(bank).map(([k, v]) => [k, v.length])), vorlauf: Object.values(bank).flat().map((b) => +b.t0.toFixed(3)).sort().pop(), schleifen: Object.keys(loops), stimmen: voices });
export function duck(sec = 3) { const t = tracks[scene]; if (!t || !ctx) return; const now = ctx.currentTime, v = LEVEL[scene]; t.g.gain.cancelScheduledValues(now); t.g.gain.setTargetAtTime(0.18, now, 0.15); t.g.gain.setTargetAtTime(v, now + sec, 0.7); }
export function startMusic() {
  if (!ctx || musicOn) return; musicOn = true; nextT = ctx.currentTime + 0.1;
  musicTimer = setInterval(() => { if (!ctx || ctx.state !== 'running') return; const sp = 60 / (84 + Math.min(1, intensity) * 30) / 4; if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.05; while (nextT < ctx.currentTime + 0.25) { musicStep(nextT); nextT += sp; } }, 60);
}
export function suspendAudio(s) { if (ctx) (s ? ctx.suspend() : ctx.resume()); }
// Ton kommt nach einer Unterbrechung mit dem nächsten Tippen zurück
for (const ev of ['touchend', 'pointerup', 'keydown']) addEventListener(ev, () => { if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume(); }, { capture: true, passive: true });
