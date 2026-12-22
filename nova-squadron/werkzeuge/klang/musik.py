#!/usr/bin/env python3
"""Eigene Orchesterstücke für Trade Force: Heldenmarsch (Titel, Hangar, Sieg) und Marsch der Gegenseite (Großkampfschiffe, Bosse).
Beide Melodien sind für dieses Spiel komponiert. Klang: FluidSynth mit FluidR3 GM (MIT-Lizenz).
Aufruf: python3 musik.py   Braucht: mido, numpy, scipy, fluidsynth, ffmpeg"""
import os, subprocess, sys, tempfile
import numpy as np, mido
from scipy.signal import fftconvolve, butter, sosfilt
rng = np.random.default_rng(3); SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'; TPB = 480
P = dict(trp=56, trb=57, tub=58, hrn=60, brs=61, str=48, trem=44, cb=43, vc=42, tim=47, cho=52, pic=72, fl=73, glk=9, hrp=46)
PAN = dict(trp=78, trb=88, tub=92, hrn=40, brs=70, str=50, trem=44, cb=98, vc=84, tim=60, cho=64, pic=56, fl=58, glk=36, hrp=26); VOL = dict(trp=96, trb=94, tub=92, hrn=108, brs=80, str=100, trem=84, cb=104, vc=100, tim=112, cho=70, pic=66, fl=74, glk=62, hrp=70)
class Stück:
    def __init__(s, bpm): s.ev = []; s.bpm = bpm; s.ch = {}
    def note(s, ins, m, t, d, v, leg=.96):
        c = 9 if ins == 'drm' else s.ch.setdefault(ins, len(s.ch) + (1 if len(s.ch) >= 9 else 0)); h = rng.normal(0, .008); a = max(0, t + h); v = int(np.clip(v + rng.normal(0, 4), 8, 127)); s.ev += [(a, 1, c, int(m), v), (a + max(.05, d * leg), 0, c, int(m), 0)]
    def mel(s, inss, seq, t0, v, oct=0, leg=.96):
        t = t0
        for m, d in seq:
            if m: [s.note(i, m + 12 * oct + o, t, d, v + (6 if d >= 2 else 0), leg) for i, o in inss]
            t += d
    def render(s, beats, tail, out, kbps):
        mf = mido.MidiFile(ticks_per_beat=TPB); tr = mido.MidiTrack(); mf.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(s.bpm)))
        for i, c in s.ch.items(): tr += [mido.Message('program_change', channel=c, program=P[i]), mido.Message('control_change', channel=c, control=10, value=PAN[i]), mido.Message('control_change', channel=c, control=7, value=VOL[i])]
        tr.append(mido.Message('program_change', channel=9, program=48)); last = 0
        for t, on, c, m, v in sorted(s.ev): k = int(t * TPB); tr.append(mido.Message('note_on' if on else 'note_off', channel=c, note=m, velocity=v, time=max(0, k - last))); last = max(last, k)
        d = tempfile.mkdtemp(); mf.save(d + '/a.mid'); subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.5', '-r', '44100', '-F', d + '/a.wav', SF, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', d + '/a.wav', '-f', 'f32le', '-ac', '2', d + '/a.raw'], check=True); x = np.fromfile(d + '/a.raw', '<f4').reshape(-1, 2).astype(float)
        n = int(2.6 * 44100); tt = np.arange(n) / 44100; wet = []                                                                  # Konzertsaal
        for c in range(2): ir = rng.standard_normal(n) * np.exp(-tt * 2.9) * np.clip(tt / .02, 0, 1); ir = sosfilt(butter(1, [180 / 22050, 4200 / 22050], 'band', output='sos'), ir); ir /= np.sqrt((ir ** 2).sum()); wet.append(fftconvolve(x[:, c], ir))
        w = np.stack(wet, 1); y = np.zeros_like(w); y[:len(x)] = x; y += w * .55; L = int(beats * 60 / s.bpm * 44100)
        if len(y) > L: r = y[L:L + int(tail * 44100)]; y = y[:L]; y[:len(r)] += r                                                   # Nachhall an den Anfang falten: nahtlose Schleife
        y = np.tanh(y / np.abs(y).max() * 1.9); y *= .89 / np.abs(y).max(); y.astype('<f4').tofile(d + '/b.raw')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', d + '/b.raw', '-b:a', f'{kbps}k', out], check=True); print(os.path.basename(out), round(L / 44100, 1), 's', os.path.getsize(out) // 1024, 'KB')
A = [(62,1.5),(64,.5),(69,2),(67,1),(66,.5),(64,.5),(66,2),(62,1.5),(64,.5),(71,2),(72,1),(71,.5),(67,.5),(69,2),(74,1.5),(73,.5),(71,1),(69,1),(67,1),(69,.5),(71,.5),(66,2),(64,1),(66,1),(67,1),(71,1),(69,3),(69,.5),(71,.5)]
A2 = A[:-11] + [(67,1),(69,.5),(71,.5),(74,2),(76,1),(74,1),(71,1),(73,1),(74,4)]
CA = [[50,54,57],[43,50,55,59],[43,50,55,59],[48,52,55],[47,50,54],[43,47,50],[52,55,59],[45,49,52,57]]; CA2 = CA[:6] + [[45,49,52,57],[50,54,57]]
B = [(74,3),(72,1),(69,3),(72,1),(70,2),(74,2),(79,3),(77,1),(77,2),(74,2),(72,3),(69,1),(70,2),(67,2),(69,4)]; CB = [[46,50,53],[41,48,53,57],[43,50,55],[51,55,58],[46,50,53],[45,48,53],[43,46,50],[45,49,52,57]]
for q in (A, A2, B): assert abs(sum(d for _, d in q) - 32) < 1e-6
def held():
    s = Stück(112); t = 0
    def rhythm(t0, ch, lvl):
        for b, c in enumerate(ch):
            t = t0 + b * 4; r = c[0] - 12
            for i in range(8): s.note('vc', c[0] + (0, 12, 7, 12)[i % 4], t + i * .5, .5, 58 + lvl * 26 + (10 if i % 4 == 0 else 0), .6)
            s.note('cb', r, t, 1.8, 70 + lvl * 25); s.note('cb', r + 7 if b % 2 else r, t + 2, 1.8, 64 + lvl * 25)
            for x in (0, 2) if lvl < .8 else (0, 1.5, 2, 3, 3.5): s.note('tim', 36 + c[0] % 12, t + x, .5, 58 + lvl * 42)
            if lvl > .4:
                for x, v in ((0, 70), (1, 46), (1.25, 40), (1.5, 52), (2, 62), (3, 46), (3.25, 42), (3.5, 54), (3.75, 46)): s.note('drm', 38, t + x, .1, v * (.6 + lvl * .4))
            for m in c[1:]: s.note('str', m + 12, t, 4, 46 + lvl * 24, 1)
    def brass(t0, ch, v):
        for b, c in enumerate(ch):
            for x, d in ((0, 1.4), (1.5, .4), (2, 1.9)): [s.note('trb', m if m > 44 else m + 12, t0 + b * 4 + x, d, v, .85) for m in c[:3]]
            s.note('tub', c[0] - 12, t0 + b * 4, 3.6, v)
    for b in range(4):
        for i in range(8): s.note('vc', 38 + (0, 12, 7, 12)[i % 4], b * 4 + i * .5, .5, 50 + b * 8 + (10 if i % 4 == 0 else 0), .6)
        s.note('cb', 26, b * 4, 3.8, 70); [s.note('tim', 38, b * 4 + x, .5, 52 + b * 10) for x in (0, 1.5, 2, 3.5)]; [s.note('trem', m, b * 4, 4, 40 + b * 12, 1) for m in (62, 69, 74)]
    s.mel([('hrn', 0)], [(0, 8), (69, 1.5), (71, .5), (74, 2), (76, 1.5), (74, .5), (69, 2)], 0, 84); t = 16
    rhythm(t, CA, .35); s.mel([('hrn', 0), ('hrn', -12)], A, t, 92); t += 32
    rhythm(t, CA2, .7); brass(t, CA2, 70); s.mel([('trp', 0), ('hrn', 0), ('str', 12)], A2, t, 94); s.note('drm', 49, t, 2, 84); t += 32
    rhythm(t, CB, .3); s.mel([('str', 0), ('str', -12)], B, t, 92, 0, 1.02); [s.note('cho', m + 12, t + b * 4, 4, 58, 1) for b, c in enumerate(CB) for m in c[1:]]
    for b, c in enumerate(CB): [s.note('hrp', (c + [c[0] + 12])[i % 4] + 12 * (1 + i // 4), t + b * 4 + i * .5, .6, 56) for i in range(8)]
    s.mel([('hrn', 0)], [(0, 3), (65, .5), (67, .5), (69, 3), (0, 1), (62, 2), (65, 2), (67, 4), (0, 2), (65, 2), (65, 3), (0, 1), (62, 4), (64, 2), (61, 2)], t, 74); t += 32
    rhythm(t, CA2, 1); brass(t, CA2, 90); s.mel([('trp', 0), ('trp', 12), ('hrn', 0), ('brs', 0), ('str', 12)], A2, t, 104); s.mel([('pic', 24), ('fl', 12)], A2, t, 74); [s.note('drm', 49, t + x, 2, 98) for x in (0, 16)]; s.note('drm', 49, t + 28, 3, 104); [s.note('glk', m + 24, t + 28 + i * .25, 1, 70) for i, m in enumerate((62, 66, 69, 74))]; t += 32
    s.render(t, 3, sys_out('music_theme'), 112)
def gegner():
    s = Stück(96); M = [(60,1.5),(61,.5),(60,1),(56,1),(59,1.5),(60,.5),(55,2),(60,1.5),(61,.5),(64,1),(65,1),(63,1.5),(61,.5),(60,2),(65,1.5),(66,.5),(65,1),(61,1),(63,1),(61,.5),(60,.5),(58,2),(56,1),(58,1),(61,1),(63,1),(60,4)]
    assert sum(d for _, d in M) == 32
    C = [[48,51,55],[43,47,50],[48,52,55],[44,48,51],[41,44,48],[46,49,53],[44,49,53],[48,51,55]]; t = 0
    for rep in range(3):
        for b, c in enumerate(C):
            q = t + b * 4
            for x in (0, 1, 1.5, 2, 3, 3.25, 3.5, 3.75): s.note('vc', c[0] - 12, q + x, .3, 84 + (14 if x in (0, 2) else 0), .7); s.note('cb', c[0] - 24 if c[0] > 47 else c[0] - 12, q + x, .3, 84, .7)
            for x, v in ((0, 88), (.5, 40), (.75, 44), (1, 66), (1.5, 58), (2, 84), (2.5, 40), (2.75, 46), (3, 62), (3.25, 52), (3.5, 56), (3.75, 62)): s.note('drm', 38, q + x, .1, v * .8)
            for x in (0, 2) + ((3.5,) if b % 2 else ()): s.note('tim', 36 + c[0] % 12, q + x, .5, 98)
            s.note('drm', 35, q, .5, 100); [s.note('trem', m + 12, q, 4, 58 + rep * 8, 1) for m in c]
            if rep: [s.note('trb', m, q + x, d, 82, .8) for x, d in ((0, .9), (1.5, .4), (2, 1.6)) for m in c]
            if rep == 2: [s.note('cho', m + 12, q, 4, 74, 1) for m in c]
        s.mel([('trb', -12), ('hrn', 0), ('tub', -24)] if rep == 0 else [('trp', 0), ('hrn', 0), ('trb', -12)] if rep == 1 else [('trp', 12), ('trp', 0), ('hrn', 0), ('brs', -12), ('str', 12)], M, t, 96 + rep * 4, 0, .88); s.note('drm', 49, t, 2, 80 + rep * 10); t += 32
    s.render(t, 3, sys_out('music_boss'), 112)
def sys_out(n): return os.path.join(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets'), n + '.mp3')
held(); gegner()
