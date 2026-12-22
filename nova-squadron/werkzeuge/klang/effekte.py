#!/usr/bin/env python3
"""Rechnet alle Spielgeräusche von Trade Force und schreibt sie als MP3 (Base64) nach src/klang.js.
Eigene Klangsynthese (Physik gespannter Drähte, Rauschen, Resonanzen), keine Aufnahmen aus Filmen oder Serien.
Aufruf: python3 effekte.py [Ordner für WAV-Dateien]   Braucht: numpy, scipy, ffmpeg"""
import base64, os, subprocess, sys, tempfile
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100
rng = np.random.default_rng(7)
T = lambda d: np.arange(int(SR * d)) / SR
N = lambda n: rng.standard_normal(n)
def filt(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo / (SR / 2), 'high', output='sos'), x)
    if hi: x = sosfilt(butter(o, min(.98, hi / (SR / 2)), 'low', output='sos'), x)
    return x
def swept(x, f0, f1, q=.35, steps=48):          # Rauschen durch ein wanderndes Bandfilter
    out = np.zeros_like(x); L = len(x); h = L // steps; w = np.hanning(2 * h)
    for i in range(steps + 1):
        f = f0 * (f1 / f0) ** (i / steps); y = filt(x[max(0, i*h-h):i*h+h], f * (1 - q), f * (1 + q)); a = max(0, i*h-h); ww = w[-len(y):] if i == 0 else w[:len(y)]
        out[a:a+len(y)] += y * ww
    return out
def ph(f): return 2 * np.pi * np.cumsum(f) / SR
def dec(t, tau): return np.exp(-t / tau)
def att(x, ms=2): n = int(SR * ms / 1000); x[:n] *= np.linspace(0, 1, n); return x
def end(x, ms=30): n = int(SR * ms / 1000); x[-n:] *= np.linspace(1, 0, n) ** 2; return x
def norm(x, p=.92): return x / (np.abs(x).max() + 1e-9) * p
def sat(x, k): return np.tanh(norm(x, 1) * k)
def hall(x, sec, mix, bright=5000):
    t = T(sec); ir = filt(N(len(t)) * np.exp(-t * 6.9 / sec), 120, bright); ir /= np.sqrt((ir ** 2).sum())
    w = fftconvolve(x, ir); y = np.concatenate([x, np.zeros(len(w) - len(x))]); return y + w * mix * np.abs(x).max() / (np.abs(w).max() + 1e-9)

# Angeschlagener Spanndraht: hohe Töne laufen schneller als tiefe, daher der fallende „Piu“. f(t) = K/t^2, Echos an den Enden.
def draht(d, K, t0, refl=5, drop=.55, gain=1.9):
    t = T(d) + t0; x = np.zeros(len(t))
    for n in range(refl):
        k = K * (2 * n + 1) ** 2; f = k / t ** 2; ok = np.clip((15000 - f) / 4000, 0, 1) * np.clip((f - 70) / 90, 0, 1)
        x += drop ** n * ok * np.sin(-2 * np.pi * k / t)
    return x
def laser(v):
    d = .42; t = T(d); K = [2.6, 3.0, 2.3, 2.8][v]
    x = draht(d, K, .016) * dec(t, .1); x += .5 * draht(d, K * 1.07, .0165) * dec(t, .08)
    x += .5 * np.sin(ph(70 + 260 * dec(t, .03))) * dec(t, .06); x += .5 * filt(N(len(t)), 2500) * dec(t, .006)
    return end(att(hall(sat(x, 2.4), .5, .16), .5))
def feindlaser(v):
    d = .46; t = T(d); K = [1.5, 1.8, 1.3][v]; x = draht(d, K, .013, 6, .7) * dec(t, .13)
    x = x * (.65 + .35 * np.sign(np.sin(2 * np.pi * (95 + 20 * v) * t))); x += .35 * draht(d, K * .5, .012) * dec(t, .12)
    return end(att(hall(filt(sat(x, 3.2), 180, 7500), .6, .22), .5))
def schwer(v):
    d = .9; t = T(d); K = [1.5, 1.2][v]; x = draht(d, K, .02, 7, .75) * dec(t, .22) + .9 * np.sin(ph(42 + 190 * dec(t, .05))) * dec(t, .2) + .4 * filt(N(len(t)), 300, 2500) * dec(t, .05)
    return end(att(hall(sat(x, 3), 1.2, .3, 3000), .5))
def faecher():
    d = .6; t = T(d); x = np.zeros(len(t))
    for i, k in enumerate([2.2, 2.6, 3.1, 1.8, 3.5]): s = int(i * .011 * SR); y = draht(d, k, .017) * dec(t, .13); x[s:] += y[:len(x) - s]
    return end(att(hall(sat(x + .8 * np.sin(ph(50 + 200 * dec(t, .05))) * dec(t, .12), 2), .8, .25), .5))
def torpedo():                                  # Plasmakugel: kurzer Anlauf, singender Ton, Echo-Schimmer
    d = 1.1; t = T(d); f = 240 + 900 * np.exp(-((t - .07) / .05) ** 2) + 330 * dec(t, .5); x = np.sin(ph(f)) + .5 * np.sin(ph(f * 1.503)) + .3 * np.sin(ph(f * 2.01) + 2 * np.sin(2*np.pi*23*t))
    x = x * dec(t, .28) * (1 - .4 * np.sin(2 * np.pi * 17 * t) ** 2); y = x.copy()
    for i in range(1, 6): s = int(.043 * i * SR); y[s:] += .5 ** i * 1.3 * x[:-s]
    y += 1.2 * np.sin(ph(38 + 120 * dec(t, .06))) * dec(t, .22); return end(att(hall(sat(y, 1.8), 1.4, .35), 1))
def rakete():
    d = 1.5; t = T(d); e = (1 - np.exp(-t / .03)) * dec(t, .5); x = swept(N(len(t)), 500, 3600, .5) * e * 1.6 + filt(N(len(t)), 40, 260) * e * 1.6
    x += 1.4 * np.sin(ph(45 + 160 * dec(t, .04))) * dec(t, .12) + .5 * filt(N(len(t)), 3000) * dec(t, .02); return end(att(hall(sat(x, 2), 1, .2), 1))
def explosion(size, v):
    d = 1.1 + size * .8; t = T(d); n = len(t); z = 1 + size * .35
    x = 1.5 * filt(N(n), 900, 9000) * dec(t, .018) + 3.4 * filt(N(n), 200, 2600 / z) * dec(t, .13 * z) + 1.8 * filt(N(n), 60, 520 / z) * dec(t, .34 * z)
    x += .95 * np.sin(ph(26 + (95 - v * 8) / z * dec(t, .09 * z))) * dec(t, .28 * z)
    s = int((.09 + .03 * v) * SR); y = 2.0 * filt(N(n), 160, 1500 / z) * dec(t, .22 * z); x[s:] += y[:-s]                       # zweiter Schlag
    for _ in range(int(14 + size * 14)):                                                                                   # Trümmer prasseln
        a = int((.12 + rng.random() ** 1.5 * (d - .3)) * SR); m = int(SR * rng.uniform(.012, .05)); g = rng.uniform(.05, .3) * (1 - a / n)
        if a + m < n: x[a:a+m] += g * filt(N(m), 700 * rng.uniform(.7, 3)) * np.exp(-np.arange(m) / (m / 4))
    return end(att(hall(sat(x, 3.2 + size * .4), 1.2 + size * .7, .32, 2600), .5), 200)
def nova():                                     # Druckwelle: kurze Stille, dann tief gezupfte Stahlsaite mit langem Nachklang
    d = 3.6; t = T(d); x = np.zeros(len(t))
    for k, a in zip([1, 2.02, 3.05, 4.13, 5.22, 6.4, 8.1, 9.7], [1, .9, .8, .6, .55, .4, .3, .25]): f = 47 * k * (1 + .35 * dec(t, .05)); x += a * np.sin(ph(f) + k) * dec(t, 1.5 / k ** .55) * (1 + .3 * np.sin(2 * np.pi * (3.1 + k * .4) * t))
    x += .9 * draht(d, 5, .02, 5, .7) * dec(t, .35) + 1.6 * filt(N(len(t)), 90, 700) * dec(t, .5); x = sat(x, 2.6)
    pre = np.zeros(int(.16 * SR)); return end(att(hall(np.concatenate([pre, x]), 2.8, .4, 3500), 1), 400)
def felstreffer(v):
    d = .55; t = T(d); n = len(t); x = 1.7 * filt(N(n), 700, 5200) * dec(t, .009) + 2.2 * filt(N(n), 220, 1500) * dec(t, .035) + .8 * np.sin(ph(60 + (150 - 20 * v) * dec(t, .02))) * dec(t, .07)
    for _ in range(26):
        a = int((.03 + rng.random() ** 1.7 * .42) * SR); m = int(SR * rng.uniform(.004, .016)); f = rng.uniform(900, 3400)
        if a + m < n: x[a:a+m] += rng.uniform(.08, .4) * (1 - a / n) * filt(N(m), f * .6, f * 1.5) * np.exp(-np.arange(m) / (m / 4)) * 2
    return end(att(hall(sat(x, 1.9), .5, .15, 3000), .3))
def felsbruch(v):
    d = 2.0; t = T(d); n = len(t); x = 1.6 * filt(N(n), 400, 4200) * dec(t, .025) + 2.8 * filt(N(n), 160, 1200) * dec(t, .2) + .8 * np.sin(ph(30 + 80 * dec(t, .06))) * dec(t, .3)
    for _ in range(120):
        a = int((.05 + rng.random() ** 1.6 * 1.6) * SR); m = int(SR * rng.uniform(.006, .05)); f = rng.uniform(250, 2600)
        if a + m < n: x[a:a+m] += rng.uniform(.1, .6) * (1 - a / n) ** 1.5 * filt(N(m), f * .6, f * 1.6) * np.exp(-np.arange(m) / (m / 4)) * 2
    return end(att(hall(sat(x, 2.3), 1.4, .22, 2400), .3), 150)
def metall(v, big=False):
    d = 1.6 if big else .4; t = T(d); x = np.zeros(len(t)); b = 95 if big else 620 + 160 * v
    for k in [1, 1.51, 2.28, 2.94, 3.87, 5.03, 6.41, 8.2]: x += np.sin(2 * np.pi * b * k * t + k * 3) * dec(t, (.6 if big else .09) / k ** .7) / k ** .4
    x += (2.2 if big else 1.6) * filt(N(len(t)), 300, 4500) * dec(t, .03 if big else .01) + (1.0 if big else .5) * np.sin(ph(45 + 110 * dec(t, .04))) * dec(t, .16 if big else .04)
    if big: x += .7 * swept(N(len(t)), 1900, 420, .15) * np.clip(t / .06, 0, 1) * dec(t, .28)                                 # Blech schrammt
    return end(att(hall(sat(x, 2.2), 1.3 if big else .4, .25), .3))
def schild():
    d = .8; t = T(d); f = 330 + 260 * dec(t, .12); x = sum(np.sin(ph(f * k) + 1.5 * np.sin(2 * np.pi * 31 * t)) / k for k in [1, 1.5, 2.67, 4.1]) * dec(t, .2)
    x += 1.2 * swept(N(len(t)), 5200, 500, .3) * dec(t, .16) + 1.3 * np.sin(ph(48 + 130 * dec(t, .04))) * dec(t, .13); return end(att(hall(sat(x, 1.8), .9, .3), .5))
def vorbei(v):                                  # Doppeltriebwerk heult vorbei: rauer Doppelton, Formanten, nasses Zischen, Dopplerfall
    d = 1.7; t = T(d); m = .62; dop = 1 - .3 * np.tanh((t - m) / .12); amp = 1 / (1 + ((t - m) / .2) ** 2); b = [168, 196, 128][v]
    f = b * dop * (1 + .03 * np.sin(2 * np.pi * 5.3 * t) + .012 * filt(N(len(t)), None, 60) * 8)
    p, q = ph(f), ph(f * 1.489); saw = lambda a: 2 * ((a / (2 * np.pi)) % 1) - 1
    s = saw(p) + .8 * saw(q) + .5 * saw(p * 2.02); s *= .6 + .4 * np.sin(ph(np.full(len(t), 37.) * dop)) ; s = np.tanh(s * 1.6)
    y = filt(s, 420, 900) * 1.5 + filt(s, 1050, 1700) * 1.8 + filt(s, 2400, 3600) * 1.1 + filt(s, None, 220) * .5
    y += .55 * filt(N(len(t)), 1800, 8000) * (.6 + .4 * np.sin(p)); return end(att(hall(sat(y * amp, 2.2), .9, .25), 60), 200)
def sprung():                                   # Sprung: ansteigendes Heulen, Schlag, Nachhall
    a = 1.15; t = T(a); e = (t / a) ** 2.2; f = 70 * 2 ** (4.2 * (t / a) ** 1.8); x = (np.sin(ph(f)) + .6 * np.sin(ph(f * 1.5)) + .4 * np.sin(ph(f * 2.02))) * e + 1.4 * swept(N(len(t)), 300, 6500, .4) * e
    b = T(1.6); y = 2.6 * np.sin(ph(28 + 110 * dec(b, .07))) * dec(b, .4) + 1.8 * filt(N(len(b)), 40, 900) * dec(b, .2) + 1.2 * swept(N(len(b)), 6000, 300, .5) * dec(b, .35)
    return end(att(hall(sat(np.concatenate([x, y]), 2.2), 2, .3), 20), 300)
def alarm():
    d = 2.1; t = T(d); c = (t % .7) / .7; f = 415 + 420 * np.clip(c / .75, 0, 1) ** 1.4; x = np.tanh(2.2 * np.sin(ph(f)) + 1.0 * np.sin(ph(f * 2.005))) * (c < .82) ; x = filt(x, 250, 2600)
    return end(att(hall(norm(x, .8), .8, .3, 2500), 8))
def boot(v):                                    # Bordcomputer
    seq = [[(1568, .05), (2093, .06)], [(1175, .045), (1568, .045), (1175, .07)], [(2349, .035), (1760, .06)]][v]; x = []
    for f, d in seq: t = T(d + .018); x.append((np.sin(2 * np.pi * f * t) + .25 * np.sin(4 * np.pi * f * t)) * np.clip((d - t) / .008, 0, 1) * np.clip(t / .003, 0, 1))
    return end(hall(norm(np.concatenate(x), .7), .35, .12), 10)
def robo(v):                                    # Mini pfeift: gleitende Töne mit Triller
    x = []
    for i in range(5 + v):
        d = rng.uniform(.05, .16); t = T(d); a, b = 2 ** rng.uniform(-.4, 1.5, 2) * 900; f = a + (b - a) * (t / d) + rng.choice([0, 0, 160]) * np.sin(2 * np.pi * rng.uniform(18, 34) * t)
        x.append((np.sin(ph(f)) + .3 * np.sin(ph(2 * f))) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** .35); x.append(np.zeros(int(SR * rng.uniform(.008, .05))))
    return end(att(hall(norm(np.concatenate(x), .7), .3, .1), 2), 10)
# Schleifen: genau 1 s periodisch, drei Perioden lang; das Spiel wiederholt die mittlere
def loop(fn): t = T(1.0); y = fn(t); return np.concatenate([y, y, y])
def pnoise(lo, hi):                             # periodisches Rauschen (nur ganzzahlige Frequenzen)
    t = T(1.0); S = np.zeros(SR // 2 + 1, complex); f = np.arange(len(S)); m = (f > lo) & (f < hi); S[m] = rng.standard_normal(m.sum()) + 1j * rng.standard_normal(m.sum()); return norm(np.fft.irfft(S, SR), 1)
def triebwerk(t): s = lambda f: 2 * ((f * t) % 1) - 1; x = s(55) + s(56) + .7 * s(83) + .5 * s(110); return norm(np.tanh(x) * (.8 + .2 * np.sin(2 * np.pi * 7 * t)) * .5 + pnoise(60, 900) * .9 + pnoise(1500, 5000) * .25, .8)
def lanze(t): w = 2 * np.pi; m = 3 * np.sin(w * 12 * t); return norm(np.sin(w * 220 * t + m) + .8 * np.sin(w * 331 * t - m) + .55 * np.sin(w * 887 * t + 2 * np.sin(w * 31 * t)) + .4 * np.sin(w * 1770 * t + m) + pnoise(1500, 6000) * .5 + .7 * np.sin(w * 55 * t), .8)
OUT = {f'laser{i}': laser(i) for i in range(4)} | {f'feind{i}': feindlaser(i) for i in range(3)} | {f'schwer{i}': schwer(i) for i in range(2)} | {'faecher0': faecher(), 'torpedo0': torpedo(), 'rakete0': rakete()} \
    | {f'boomS{i}': explosion(.4, i) for i in range(3)} | {f'boomM{i}': explosion(1.4, i) for i in range(2)} | {'boomL0': explosion(3, 0), 'nova0': nova()} | {f'fels{i}': felstreffer(i) for i in range(4)} | {f'bruch{i}': felsbruch(i) for i in range(2)} \
    | {f'blech{i}': metall(i) for i in range(3)} | {'rums0': metall(0, True), 'schild0': schild()} | {f'vorbei{i}': vorbei(i) for i in range(3)} | {'sprung0': sprung(), 'alarm0': alarm()} | {f'boot{i}': boot(i) for i in range(3)} | {f'robo{i}': robo(i) for i in range(3)} | {'L_triebwerk': loop(triebwerk), 'L_lanze': loop(lanze)}
def main():
    wd = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(); os.makedirs(wd, exist_ok=True); js = []; total = 0
    for k, x in OUT.items():
        x = norm(x, .9); assert np.isfinite(x).all(), k; p = f'{wd}/{k}.wav'; (x * 32767).astype('<i2').tofile(p + '.raw')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', p + '.raw', p], check=True); os.remove(p + '.raw')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-b:a', '64k', p[:-3] + 'mp3'], check=True); b = open(p[:-3] + 'mp3', 'rb').read(); total += len(b); js.append(f"  {k}: '{base64.b64encode(b).decode()}',")
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/klang.js')
    open(out, 'w').write('// Erzeugt von werkzeuge/klang/effekte.py (eigene Klangsynthese). Nicht von Hand ändern.\nexport const KLANG = {\n' + '\n'.join(js) + '\n};\n'); print(len(OUT), 'Klänge,', total // 1024, 'KB MP3')
main()
