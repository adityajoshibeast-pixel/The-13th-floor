#!/usr/bin/env python3
"""The score. Twelve original cues built around the five notes the lift plays (G E C D, low G), performed with CC0 samples from VSCO 2 Community Edition and VCSL.
usage: music.py [cue ...]"""
import sys
from dsp import *
import sfx
VS = 'gh_VSCO-2-CE/Strings/'; TP = 'gh_VSCO-2-CE/Percussion/Timpani/'; CY = 'gh_VSCO-2-CE/VSCO 1 Percussion/varMetal/Cymbals/susp/'
def m(n): return n if isinstance(n, (int, float)) else sfx.midi(n)
SETS = {  # name: (template, notes, offset in semitones)
    'vln': (VS + 'Violin Section/susVib/VlnEns_susVib_{}_v1.wav', ['G2', 'A2', 'B2', 'D3', 'F#3', 'A3', 'C4', 'E4', 'G4', 'B4', 'D5'], 12),
    'vlnt': (VS + 'Violin Section/Trem/VlnEns_Trem_{}_v1.wav', ['G2', 'A2', 'B2', 'D3', 'F#3', 'A3', 'C4', 'E4', 'G4', 'B4', 'D5'], 12),
    'vla': (VS + 'Viola Section/susvib/ViolaEns_susvib_{}_v1_1.wav', ['C2', 'D2', 'E2', 'G2', 'B2', 'D3', 'F3', 'A3', 'C4', 'E4', 'G4', 'B4', 'D5'], 12),
    'vc': (VS + 'Cello Section/susvib/susvib_{}_v1_1.wav', ['C1', 'E1', 'G1', 'B1', 'D2', 'F2', 'A2', 'C3', 'E3', 'G3', 'B3', 'D4', 'F4'], 12),
    'vct': (VS + 'Cello Section/trem/trem_{}_v1_1.wav', ['E1', 'G1', 'B1', 'D2', 'F2', 'A2', 'C3', 'E3', 'G3', 'B3', 'D4'], 12),
    'cb': (VS + 'Solo Contrabass/SusVib/BKCtbss_SusVib_{}_v1_rr1.wav', ['F#0', 'G0', 'A#0', 'C1', 'D1', 'E1', 'F#1', 'G#1', 'A1', 'C#2', 'E2'], 12),
    'pz': (VS + 'Cello Section/pizzT/pizzT_{}_v1_RR1.wav', ['C1', 'E1', 'G1', 'B1', 'D2', 'F2', 'A2', 'C3', 'E3', 'G3', 'B3'], 12),
    'hp': (VS + 'Harp/KSHarp_{}_mf.wav', ['D2', 'F2', 'A2', 'C3', 'E3', 'G3', 'B3', 'D4', 'F4', 'A4', 'C5', 'E5', 'G5', 'B5'], 0)}
_c = {}
def raw(s, note):
    tpl, names, off = SETS[s]; n = m(note); b = min(names, key=lambda q: abs(m(q) + off - n)); k = (s, b)
    if k not in _c: x = load(tpl.format(b)); e = np.abs(x); on = max(0, int(np.argmax(e > e.max() * 0.05)) - secs(0.02)); x = x[on:]; r = np.sqrt((x[:secs(3)] ** 2).mean()); _c[k] = x / r * (0.1 if s not in ('pz', 'hp') else 0.07)
    return pitch(_c[k], n - m(b) - off)
def bow(s, note, d, v=1.0, a=0.5, r=1.3, shape=(0.55, 1.0, 0.6)):
    """a sustained string note of any length with its own small swell"""
    x = raw(s, note); need = secs(d + r); y = x[:min(len(x), need)]
    if len(x) < need:
        body = x[secs(0.6):-secs(1.6)] if len(x) > secs(4) else x; f = secs(0.9); out = np.concatenate([x[:-secs(1.4)] if len(x) > secs(4) else x]); g = np.sin(np.linspace(0, np.pi / 2, f))
        while len(out) < need: q = body.copy(); q[:f] = q[:f] * g + out[-f:] * g[::-1]; out = np.concatenate([out[:-f], q])
        y = out[:need]
    t = np.linspace(0, 1, len(y)); y = y * np.interp(t, [0, 0.5, 1], shape); return env(y, a, r) * v
class Song:
    def __init__(s, bpm, beats, tail=5.0, seed=1): s.b = 60 / bpm; s.t = beats * s.b + tail; s.len = beats * s.b; s.bus = {}; s.r = np.random.default_rng(seed)
    def put(s, bus, x, at, v=1.0, pan=0.5, human=0.012):
        q = s.bus.setdefault(bus, np.zeros((secs(s.t), 2))); i = secs(max(0, at + (s.r.random() - 0.5) * 2 * human))
        if i >= len(q): return
        x = x[:len(q) - i]
        if x.ndim == 1: q[i:i + len(x), 0] += x * v * np.cos(pan * 1.5708); q[i:i + len(x), 1] += x * v * np.sin(pan * 1.5708)
        else: q[i:i + len(x)] += x * v
    def str(s, inst, notes, beat, dur, v=1.0, pan=None, **k):
        p = {'vln': 0.32, 'vlnt': 0.3, 'vla': 0.6, 'vc': 0.68, 'vct': 0.66, 'cb': 0.55}[inst] if pan is None else pan
        for n in (notes.split() if isinstance(notes, str) else notes if isinstance(notes, (list, tuple)) else [notes]): s.put('str', bow(inst, n, dur * s.b, **k), beat * s.b, v, p, 0.03)
    def pno(s, notes, beat, v=0.6, dur=4, hard=False, pan=None):
        for n in notes.split(): s.put('pno', sfx.piano(n, dur, not hard), beat * s.b, v, (0.62 - (m(n) - 36) / 48 * 0.24) if pan is None else pan)
    def line(s, f, seq, start=0.0, **k):
        at = start
        for q in seq: n, d = q[0], q[1]; at_ = at; (f(n, at_, **{**k, **(q[2] if len(q) > 2 else {})}) if n else None); at += d
        return at
    def one(s, bus, x, beat, v=1.0, pan=0.5): s.put(bus, x, beat * s.b, v, pan)
    def harp(s, notes, beat, step=0.25, v=0.5):
        for i, n in enumerate(notes.split()): s.put('hp', env(raw('hp', n)[:secs(5)], 0.002, 1.5), (beat + i * step) * s.b, v * (0.85 + 0.3 * s.r.random()), 0.3)
    def chime(s, n, beat, v=0.35): s.put('ch', sfx.chime(n, 4), beat * s.b, v, 0.42)
    def glass(s, n, beat, d=8, v=0.2, pan=0.5): s.put('gl', sfx.glass(n, d), beat * s.b, v, pan, 0.05)
    def pizz(s, n, beat, v=0.6): s.put('pz', env(raw('pz', n)[:secs(1.6)], 0.002, 0.5), beat * s.b, v, 0.62)
    def comb(s, n, beat, v=0.4): s.put('mb', sfx.comb(n, 2.6), beat * s.b, v, 0.45)
    def roll(s, beat, dur, v=0.4, i=3): x = load(TP + f'Rolls/Timpani{i}_Roll_v3_rr1_Sum.wav'); d = secs(dur * s.b); x = x[:d] if len(x) > d else x; x = lo(x, 900) * np.linspace(0.05, 1, len(x)) ** 1.6; s.put('pc', env(x / (np.abs(x).max() + 1e-9), 0.3, 0.8), beat * s.b, v, 0.5)
    def swell(s, beat, v=0.2): x = load(CY + 'susp_hit_softmall_roll2_cresc.wav'); s.put('pc', lo(x / np.abs(x).max(), 7000), beat * s.b, v, 0.55)
    def render(s, hall=3.2, wet=None, loop=True, db=-27, bright=5200):
        w = {'str': 0.42, 'pno': 0.4, 'hp': 0.5, 'ch': 0.7, 'gl': 0.8, 'pz': 0.4, 'mb': 0.55, 'pc': 0.45, 'fx': 0.6, 'syn': 0.45, **(wet or {})}; dry = sum(s.bus.values()); send = sum(b * w.get(k, 0.4) for k, b in s.bus.items()); h = ir(hall, bright, 170, 4, 0.024, 2); tail = secs(hall); send = np.concatenate([send, np.zeros((tail, 2))]); rv = np.stack([sg.fftconvolve(send[:, c], h[:, c])[:len(send)] for c in (0, 1)], 1); x = np.concatenate([dry, np.zeros((tail, 2))]) + rv * 0.85
        if loop:  # the reverb tail of the end sounds under the beginning
            n = secs(s.len); y = x[:n].copy(); t = x[n:]; k = min(len(t), n); y[:k] += t[:k]; x = y
        else: x = env(x, 0.02, 3.0)
        x = hi(x, 32); x *= 10 ** (db / 20) / np.sqrt((x ** 2).mean()); p = np.abs(x).max(); return np.tanh(x / 0.85) * 0.85 if p > 0.8 else x
C = {}
def cue(f): C[f.__name__] = f; return f
LIFT = [('G4', 1), ('E4', 1), ('C4', 1), ('D4', 1), ('G3', 4)]
def pad(s, chords, start=0, each=8, v=0.5, hi_v=0.35, sh=(0.6, 1.0, 0.7)):
    """chords: bass | tenor/alto | top line"""
    for i, c in enumerate(chords):
        b, mid, top = (c.split('|') + ['', ''])[:3]; at = start + i * each
        for n in b.split(): s.str('cb' if m(n) < 40 else 'vc', n, at, each, v, a=1.0, r=2.0, shape=sh)
        for n in mid.split(): s.str('vc' if m(n) < 55 else 'vla', n, at, each, v * 0.8, a=1.1, r=2.0, shape=sh)
        for n in top.split(): s.str('vln', n, at, each, hi_v, a=1.4, r=2.4, shape=sh)
@cue
def menu():
    s = Song(50, 96); pad(s, ['A1|E3 B3|', 'F1|A3 E4|', 'C2 G2|E3 D4|', 'G1|C4 D4|', 'A1|E3 C4|G4', 'F1|A3 C4|G4', 'D2|F3 C4|E4', 'E2|A3 B3|D4', 'A1|E3 B3|C5', 'F1|C4 E4|A4', 'D2 A2|F3 C4|', 'G1|C4 D4|'], 0, 8, 0.42, 0.24); s.line(s.pno, LIFT, 0, v=0.62); s.line(s.pno, LIFT, 16, v=0.5); s.pno('G5', 21, 0.24); s.pno('E5', 22, 0.2)
    s.line(s.pno, [('G4', 1), ('E4', 1), ('C4', 1), ('D4', 1), ('A3', 3), ('C4', .5), ('D4', .5), ('E4', 4), (None, 4)], 32, v=0.6); s.line(s.pno, [('G4', 1), ('E4', 1), ('C4', 1), ('B3', 1), ('A3', 2), ('E3', 2)], 48, v=0.55); s.pno('D5', 56, 0.35); s.pno('B4', 57, 0.32); s.pno('G#4', 58, 0.3); s.line(s.pno, LIFT, 64, v=0.62); s.line(s.pno, [('C5', 1.5), ('B4', .5), ('G4', 2), ('E4', 4)], 72, v=0.5); s.line(s.pno, [('F4', 1), ('E4', 1), ('D4', 1), ('C4', 1), ('D4', 6)], 80, v=0.5)
    for b, n in ((4, 'A2 E3'), (20, 'C3 G3'), (36, 'A2 E3'), (52, 'D3 A3'), (68, 'A2 E3'), (76, 'F2 C3'), (88, 'G2 D3')): s.pno(n, b, 0.3)
    for b in (28, 60, 92): s.chime('G4', b, 0.16)
    for b, n in ((8, 'E5'), (40, 'A5'), (66, 'G5'), (84, 'D5')): s.glass(n, b, 9, 0.10)
    return s.render(3.6, db=-26)
@cue
def arrival():
    s = Song(66, 96); ch = [('F2', 'A3 E4'), ('E2', 'G3 D4'), ('A2', 'G3 C4'), ('D3', 'F3 C4'), ('G2', 'F3 C4'), ('G2', 'F3 B3'), ('C3', 'E3 B3'), ('C3', 'E3 A3')]
    for i in range(32):
        b, c = ch[(i // 2) % 8] if i < 16 else ch[i % 8]; at = i * 3; s.pno(b, at, 0.36); s.pno(c, at + 1, 0.2); s.pno(c.split()[-1], at + 2, 0.16)
    mel = [('A4', 2), ('C5', 1), ('E5', 3), ('D5', 2), ('B4', 1), ('G4', 3), ('C5', 2), ('B4', 1), ('A4', 3), ('F4', 1), ('A4', 1), ('C5', 1), ('E5', 3), ('D5', 2), ('C5', 1), ('A4', 3), ('B4', 1.5), ('A4', .5), ('B4', 1), ('D5', 3), ('G4', 1), ('E4', 1), ('C4', 1), ('D4', 1), ('G3', 5), (None, 3)]
    e = s.line(s.pno, mel, 0, v=0.5); s.line(s.pno, [(n, d) for n, d in mel[:10]], max(48, round(e / 3) * 3), v=0.42); pad(s, ['F2|A3 C4|', 'E2|G3 B3|', 'A2|G3 C4|E5', 'D2|F3 C4|', 'G2|F3 D4|', 'G2|F3 B3|D5', 'C2|E3 B3|', 'C2|E3 A3|'], 0, 6, 0.2, 0.12); pad(s, ['F2|A3 C4|', 'A2|G3 C4|E5', 'G2|F3 D4|', 'C2|E3 B3|G4', 'F2|A3 E4|', 'A2|E3 C4|A4', 'G2|F3 C4|B4', 'C2|E3 G3|G4'], 48, 6, 0.26, 0.16); s.harp('C4 E4 G4 B4 D5', 84, 0.5, 0.24); s.chime('G5', 93, 0.12); return s.render(2.8, db=-27)
@cue
def explore():
    s = Song(44, 80); pad(s, ['D2 A2||', 'D2|F3|', 'A#1|F3 D4|', 'A1|E3 C4|', 'D2|A3 E4|', 'G1|A#3 D4|', 'A#1|F3 C4|A4', 'A1|E3 C#4|'], 0, 10, 0.36, 0.16)
    for b, n, v in ((2, 'A4', .42), (4.5, 'F4', .3), (8, 'E4', .34), (13, 'D4', .4), (15.5, 'A3', .3), (22, 'G4', .42), (23, 'E4', .32), (24, 'C4', .32), (25, 'D4', .36), (33, 'C5', .36), (36, 'A4', .3), (42, 'E5', .3), (44.5, 'D5', .34), (47, 'A4', .28), (53, 'A#4', .36), (55, 'G4', .3), (57, 'D4', .32), (63, 'F4', .34), (65, 'C5', .3), (71, 'G4', .36), (72, 'E4', .32), (73, 'C#4', .32), (75, 'A3', .4)): s.pno(n, b, v, 5)
    for b, n in ((6, 'A5'), (19, 'D5'), (30, 'E5'), (49, 'F5'), (60, 'D6'), (69, 'A5')): s.glass(n, b, 9, 0.13, 0.3 + 0.4 * s.r.random())
    for b in (0, 20, 40, 60): s.pno('D2', b, 0.24, 6)
    s.harp('D3 A3 D4 F4', 50, 0.5, 0.16); s.chime('D5', 78, 0.10); return s.render(3.8, db=-29)
@cue
def unease():
    s = Song(60, 112, seed=5)
    for b, n in ((0, 'D2'), (14, 'D#2'), (28, 'D2'), (42, 'C#2'), (56, 'D2'), (70, 'D#2'), (84, 'D2'), (98, 'C#2')): s.str('cb', n, b, 15, 0.55, a=3, r=4)
    for b, n in ((6, 'A3 A#3'), (26, 'G#3 A3'), (50, 'A3 A#3'), (72, 'E3 F3'), (94, 'A3 G#3')): s.str('vct', n, b, 9, 0.2, a=3.5, r=4)
    for b, n in ((18, 'D5 D#5'), (62, 'C#5 D5'), (88, 'A4 A#4')): s.str('vlnt', n, b, 8, 0.09, a=4, r=4)
    rev = lambda n: sfx.piano(n, 3.4)[::-1]
    for b, n in ((10, 'D3'), (33, 'D#3'), (46, 'A3'), (66, 'D3'), (80, 'G#3'), (104, 'D3')): s.one('fx', rev(n), b, 0.32, s.r.random())
    slow = lambda n: pitch(sfx.chime(n, 4), -12.35)
    for i, n in enumerate(['G4', 'E4', 'C4', 'D4', 'G3']): s.one('ch', slow(n), 34 + i * 2.6, 0.26, 0.3 + 0.1 * i)
    for i, n in enumerate(['G3', 'D4', 'C4', 'E4', 'G4']): s.one('ch', slow(n)[::-1], 74 + i * 2.6, 0.22, 0.7 - 0.1 * i)
    for b, n in ((3, 'D#5'), (24, 'E5'), (40, 'D5'), (57, 'D#5'), (84, 'F5'), (100, 'E5')): s.glass(n, b, 10, 0.16, s.r.random())
    s.roll(48, 7, 0.12, 5); s.roll(96, 8, 0.12, 4); return s.render(4.6, db=-28, bright=3400)
@cue
def palisade():
    s = Song(84, 120, seed=7); t = secs(s.t); pat = ['C3', 'G3', 'C4', 'D4', 'G3']; roots = ['C2', 'C2', 'G#1', 'G#1', 'F1', 'F1', 'G1', 'G1']; alt = {'C2': ['C3', 'G3', 'C4', 'D4', 'G3'], 'G#1': ['G#2', 'D#3', 'G#3', 'C4', 'D#3'], 'F1': ['F2', 'C3', 'G#3', 'C4', 'G3'], 'G1': ['G2', 'D3', 'G3', 'C4', 'B3']}; void = pat; del void
    def syn(n, d, v): f = 440 * 2 ** ((m(n) - 69) / 12); x = osc(f, d) + 0.35 * osc(2 * f + 0.4, d, 'sin') * np.exp(-3 * T(d)) + 0.12 * osc(f * 1.003, d, 'tri'); return env(decay(x, 2.4), 0.008, 0.12) * v
    for bar in range(24):
        r = roots[(bar // 1) % 8] if bar >= 4 else 'C2'; p = alt[r]
        for i, n in enumerate(p):
            at = bar * 5 + i; s.one('syn', syn(n, 0.55, 0.05), at, 1.0, 0.35 + 0.08 * i)
            if bar % 2 == 0 or bar > 11: s.one('syn', syn(m(p[(i + 2) % 5]) + 12, 0.3, 0.018), at + 0.5, 1.0, 0.7 - 0.08 * i)
            if bar >= 2 and i in (0, 3): s.pizz(n, at, 0.32)
    pad(s, ['C2|G3|', 'C2|G3 D4|'], 0, 10, 0.26, 0.1); pad(s, ['G#1|D#3 C4|', 'F1|C4 G4|', 'G1|D3 C4|D5', 'C2|G3 D#4|', 'G#1|D#3 C4|G4', 'F1|G#3 C4|', 'G1|D3 B3|', 'C2|G3 D4|G5', 'G#1|D#3 G4|', 'G1|D3 C4|F5'], 20, 10, 0.3, 0.12)
    for b, n in ((40, 'G4'), (41, 'E4'), (42, 'C4'), (43, 'D4'), (45, 'G3'), (80, 'G4'), (81, 'D#4'), (82, 'C4'), (83, 'D4'), (85, 'G3')): s.chime(n, b, 0.26)
    for b, n in ((30, 'D5'), (55, 'G5'), (70, 'D#5'), (95, 'C6'), (108, 'D5')): s.glass(n, b, 8, 0.12, s.r.random())
    s.one('fx', env(pink(t / SR, 3)[:t] * 0.006, 1, 1), 0, 1.0); return s.render(2.4, db=-28)
@cue
def reconstruction():
    s = Song(72, 128, seed=9); pr = ['C2|G3 D#4|', 'G#1|D#3 C4|', 'D#2|A#3 G4|', 'A#1|F3 D4|', 'C2|G3 D#4|G4', 'G#1|C4 D#4|G4', 'F1|G#3 C4|G4', 'G1|D4 B3|F4']; pad(s, pr + ['C2|G3 D#4|G5', 'G#1|D#3 C4|D#5', 'D#2|A#3 G4|D5', 'A#1|F3 D4|A#4', 'F1|C4 G#4|C5', 'D2|C4 F4|G#4', 'G1|D4 F4|B4', 'G1|D4 G4|D5'], 0, 8, 0.34, 0.2)
    for i in range(128):
        r = m((pr[(i // 8) % 8]).split('|')[0]); s.one('str', env(bow('cb' if r < 40 else 'vc', r, 0.5 * s.b, 1, 0.02, 0.35), 0.01, 0.2), i, 0.30 if i % 4 == 0 else 0.17, 0.55) if i >= 32 or i % 2 == 0 else None
    mo = ['G4', 'D#4', 'C4', 'D4', 'G3']; [s.pno(n, 8 + i, 0.4) for i, n in enumerate(mo)]; [s.chime(n, 25 + i * 1.5, 0.2) for i, n in enumerate(mo)]
    for k, (st, f) in enumerate(((40, 1), (56, 1), (64, .5), (72, .5), (80, 1), (96, .5), (104, .5), (112, .5))):
        for i, n in enumerate(mo): s.pno(n, st + i * f, 0.42 + 0.03 * k, 3, k > 3); (s.pno(str(n[:-1]) + str(int(n[-1]) + 1), st + 4 + i * f, 0.24, 3) if k % 2 else None)
    for i, n in enumerate(['G5', 'D#5', 'C5', 'D5', 'G4']): s.str('vln', n, 88 + i * 3, 3.2, 0.26, a=0.5, r=1)
    for b, d in ((24, 8), (56, 8), (88, 8), (118, 10)): s.roll(b, d, 0.22, 3)
    s.swell(120, 0.10)
    for b, n in ((16, 'G5'), (48, 'D#5'), (76, 'C6'), (100, 'D5')): s.glass(n, b, 9, 0.12, s.r.random())
    return s.render(3.4, db=-26)
THEME = [('G4', 2), ('E4', 1), ('C4', 1), ('D4', 3), ('G3', 1), ('A3', 2), ('C4', 1), ('E4', 1), ('D4', 4), ('F4', 2), ('E4', 1), ('C4', 1), ('G4', 3), ('E4', 1), ('A4', 2), ('G4', 1), ('E4', 1), ('D4', 4)]
@cue
def finale():
    s = Song(56, 128, seed=11); pr = ['C2|G3 E4|', 'B1|G3 D4|', 'A1|E3 C4|', 'F1|A3 C4|', 'F1|C4 E4|', 'E2|G3 C4|', 'D2|F3 C4|', 'G1|C4 D4|']; tops = ['G4', 'D5', 'C5', 'A4', 'A4', 'G4', 'A4', 'D5']; pad(s, pr, 0, 4, 0.26, 0); pad(s, [p + t for p, t in zip(pr, tops)], 32, 4, 0.36, 0.2); pad(s, [p + t for p, t in zip(pr, tops)], 64, 4, 0.44, 0.28); pad(s, pr, 96, 4, 0.3, 0)
    s.line(s.pno, THEME, 0, v=0.5, dur=5); s.line(s.pno, THEME, 32, v=0.42, dur=5)
    s.line(lambda n, at, **k: s.str('vln', m(n) + 12, at, k['d'], 0.34, a=0.35, r=0.9), [(n, d, {'d': d}) for n, d in THEME], 64); s.line(lambda n, at, **k: s.str('vla', n, at, k['d'], 0.3, a=0.4, r=0.9), [(n, d, {'d': d}) for n, d in THEME], 64)
    for i in range(16, 32): b = i * 4; c = {0: 'C3 G3 E4', 1: 'B2 G3 D4', 2: 'A2 E3 C4', 3: 'F2 C3 A3', 4: 'F2 C3 E4', 5: 'E3 G3 C4', 6: 'D3 A3 F4', 7: 'G2 D3 C4'}[i % 8]; s.harp(' '.join(c.split() + c.split()[1:2]), b, 1, 0.3 if i < 24 else 0.2)
    s.line(s.pno, [('G4', 2), ('E4', 1), ('C4', 1), ('D4', 3), ('G3', 1), ('A3', 4), (None, 4), ('G4', 2), ('E4', 1), ('C4', 1), ('D4', 8)], 96, v=0.45, dur=5); s.roll(56, 8, 0.18, 3); s.swell(60, 0.08); s.chime('G5', 124, 0.14); s.glass('D5', 118, 9, 0.14); return s.render(3.8, db=-26)
@cue
def end_a():
    s = Song(54, 80, 6, 13); pr = ['C2|G3 E4|', 'B1|G3 D4|', 'A1|E3 C4|', 'F1|A3 C4|', 'F1|C4 E4|A4', 'E2|G3 C4|G4', 'D2|F3 C4|A4', 'G1|B3 D4|G4']; pad(s, pr, 8, 4, 0.34, 0.2); s.pno('C3 G3', 0, 0.3); s.line(s.pno, LIFT, 2, v=0.5); s.line(s.pno, THEME, 8, v=0.48, dur=5); s.line(lambda n, at, **k: s.str('vln', m(n) + 12, at, k['d'], 0.26, a=0.4, r=1.0), [(n, d, {'d': d}) for n, d in THEME[:9]], 40); pad(s, ['A1|E3 C4|E5', 'F1|A3 C4|D5', 'C2|G3 E4|C5', 'G1|C4 D4|B4'], 40, 4, 0.4, 0.24); pad(s, ['F1|A3 C4|G4', 'C2|G3 E4|G4'], 56, 8, 0.36, 0.2, (0.8, 1, 0.3)); s.line(s.pno, [('A4', 2), ('G4', 2), ('E4', 2), ('D4', 2), ('C4', 6)], 56, v=0.42, dur=6); s.chime('G4', 70, 0.3); s.chime('G5', 74, 0.12); return s.render(4.2, loop=False, db=-25)
@cue
def end_b():
    s = Song(84, 114, 6, 15); mel = [('G5', 1), ('E5', 1), ('C5', 1), ('D5', 2), ('G4', 1), ('C5', 1), ('E5', 1), ('A5', 1), ('G5', 3), ('F5', 1), ('D5', 1), ('B4', 1), ('C5', 2), ('E5', 1), ('D5', 1), ('C5', 1), ('A4', 1), ('B4', 3)]; e = s.line(s.comb, mel, 0, v=0.42); s.line(s.comb, mel, e, v=0.38); ch = ['C2|E3 G3|', 'G2|D3 B3|', 'A2|E3 C4|', 'E2|G3 B3|', 'F2|A3 C4|', 'C2|G3 E4|', 'D2|F3 A3|', 'G2|D3 B3|']; pad(s, ch, 24, 3, 0.26, 0); pad(s, [c + t for c, t in zip(ch, ['E5', 'D5', 'C5', 'B4', 'A4', 'G4', 'A4', 'B4'])], 48, 3, 0.34, 0.2); pad(s, ch, 72, 3, 0.34, 0.2); s.line(s.pno, [('G4', 3), ('E4', 3), ('C4', 3), ('D4', 3), ('G3', 6), (None, 6)], 48, v=0.4, dur=5); s.line(s.comb, mel[:9], 72, v=0.36)
    for i, n in enumerate(['G5', 'E5', 'C5', 'D5', 'G4']): s.comb(n, 90 + i * (1.6 + i * 0.35), 0.36)
    pad(s, ['F2|A3 E4|', 'C2|G3 B3|'], 90, 10, 0.32, 0, (0.7, 1, 0.2)); s.glass('F#5', 100, 9, 0.16); return s.render(3.4, loop=False, db=-25)
@cue
def end_c():
    s = Song(48, 60, 7, 17)
    for b, n in ((0, 'C2'), (12, 'C2'), (24, 'G#1'), (36, 'G1'), (48, 'C2')): s.str('cb', n, b, 13, 0.5, a=2, r=3)
    s.str('vc', 'G3 G#3', 6, 10, 0.16, a=3, r=3); s.str('vla', 'D#4 D4', 24, 10, 0.18, a=3, r=3); s.str('vlnt', 'G4 G#4', 36, 9, 0.09, a=3, r=3); s.line(s.pno, [('G4', 1.5), ('D#4', 1.5), ('C4', 1.5), ('D4', 6)], 4, v=0.5, dur=6); s.line(s.pno, [('G4', 2), ('D#4', 2), ('C4', 2), ('D4', 6)], 20, v=0.44, dur=6); s.line(s.pno, [('G3', 2.5), ('D#3', 2.5), ('C3', 2.5), ('D3', 6)], 36, v=0.44, dur=6); s.line(s.chime, [('G4', 1), ('E4', 1), ('C4', 1), ('D4', 3)], 50, v=0.26); s.one('fx', sfx.piano('C2', 5)[::-1], 44, 0.4); s.roll(28, 8, 0.14, 5); s.glass('D#5', 14, 10, 0.12); s.glass('D5', 46, 10, 0.12); return s.render(4.6, loop=False, db=-26, bright=3800)
@cue
def end_d():
    s = Song(60, 104, 7, 19); pr = ['C2|G3 E4|', 'B1|G3 D4|', 'A1|E3 C4|', 'F1|A3 C4|', 'F1|C4 E4|', 'E2|G3 C4|', 'D2|F3 C4|', 'G1|B3 D4|']; tops = ['G4', 'D5', 'C5', 'A4', 'A4', 'G4', 'A4', 'B4']; s.line(s.pno, LIFT[:4], 0, v=0.5); s.pno('G4', 4, 0.4); s.pno('G5', 5.5, 0.3); pad(s, pr, 8, 4, 0.3, 0); s.line(s.pno, THEME, 8, v=0.5, dur=5); pad(s, [p + t for p, t in zip(pr, tops)], 40, 4, 0.46, 0.3); mel = [(n, d, {'d': d}) for n, d in THEME[:-1]] + [('D4', 2, {'d': 2}), ('E4', 2, {'d': 2})]; s.line(lambda n, at, **k: s.str('vln', m(n) + 12, at, k['d'], 0.36, a=0.3, r=0.9), mel, 40); s.line(lambda n, at, **k: s.str('vla', n, at, k['d'], 0.3, a=0.35, r=0.9), mel, 40)
    for i in range(10, 18): c = {2: 'A2 E3 C4 E4', 3: 'F2 C3 A3 C4', 4: 'F2 C3 E4 A4', 5: 'E3 G3 C4 E4', 6: 'D3 A3 F4 A4', 7: 'G2 D3 B3 D4', 0: 'C3 G3 E4 G4', 1: 'B2 G3 D4 G4'}[(i - 10) % 8]; s.harp(c, i * 4, 1, 0.32)
    s.roll(34, 6, 0.2, 3); s.swell(36.5, 0.10); s.roll(66, 6, 0.24, 2); s.swell(68.5, 0.12); pad(s, ['F1|A3 C4|A5', 'C2|G3 E4|G5'], 72, 4, 0.46, 0.3); pad(s, ['F1|A3 D4|F5', 'C2 G2|C4 E4|G5'], 80, 8, 0.42, 0.26, (0.9, 1, 0.25)); s.line(s.pno, [('G4', 1), ('E4', 1), ('C4', 1), ('D4', 1), ('G4', 4), ('A4', 2), ('B4', 2), ('C5', 8)], 72, v=0.5, dur=6); s.harp('C3 G3 C4 E4 G4 C5 E5 G5', 88, 0.375, 0.34); s.chime('C5', 92, 0.22); s.chime('E5', 93, 0.18); s.chime('G5', 94.5, 0.18); return s.render(4.2, loop=False, db=-24)
@cue
def credits():
    s = Song(63, 120, 7, 21); pr = ['C2|G3 E4|', 'B1|G3 D4|', 'A1|E3 C4|', 'F1|A3 C4|', 'F1|C4 E4|', 'E2|G3 C4|', 'D2|F3 C4|', 'G1|C4 D4|']; s.line(s.pno, LIFT, 0, v=0.55); s.pno('C3 G3', 4, 0.3)
    for i in range(8): c = ['C3 G3 E4 G3', 'B2 G3 D4 G3', 'A2 E3 C4 E3', 'F2 C3 A3 C3', 'F2 C3 E4 C3', 'E3 G3 C4 G3', 'D3 A3 F4 A3', 'G2 D3 C4 D3'][i]; [s.pno(n, 8 + i * 4 + j, 0.24, 3) for j, n in enumerate(c.split())]
    s.line(s.pno, [(n, d) for n, d in THEME], 8, v=0.5, dur=5); pad(s, [p + t for p, t in zip(pr, ['G4', 'D5', 'C5', 'A4', 'A4', 'G4', 'A4', 'D5'])], 40, 4, 0.42, 0.24); s.line(lambda n, at, **k: s.str('vc', m(n), at, k['d'], 0.42, a=0.3, r=0.8), [(n, d, {'d': d}) for n, d in THEME], 40)
    for i in range(8): s.harp(['C3 G3 E4 G4', 'B2 G3 D4 G4', 'A2 E3 C4 E4', 'F2 C3 A3 C4', 'F2 C3 E4 A4', 'E3 G3 C4 E4', 'D3 A3 F4 A4', 'G2 D3 C4 D4'][i], 40 + i * 4, 1, 0.26)
    s.line(s.pno, [('G4', 1), ('A#4', 1), ('A4', 1), ('F4', 1), ('G4', 4), ('F4', 1), ('G4', 1), ('E4', 1), ('C4', 1), ('D4', 4)], 72, v=0.5, dur=5); pad(s, ['D#2|A#3 G4|', 'A#1|F3 D4|', 'F1|A3 C4|F5', 'G1|B3 D4|D5'], 72, 4, 0.4, 0.22); pad(s, ['C2|G3 E4|E5', 'F1|A3 C4|', 'C2|G3 E4|G4'], 88, 8, 0.4, 0.22, (0.9, 1, 0.3)); s.line(s.pno, [('G4', 1), ('E4', 1), ('C4', 1), ('D4', 1), ('G4', 6)], 88, v=0.45, dur=6); s.line(s.pno, [('A4', 2), ('G4', 2), ('E4', 2), ('C4', 6)], 98, v=0.4, dur=6); s.line(s.chime, LIFT, 110, v=0.26); return s.render(3.6, loop=False, db=-25)
def main():
    for n in sys.argv[1:] or list(C): x = C[n](); write(f'music/{n}', x, 112); print(n, f'{len(x) / SR:.1f}s peak {np.abs(x).max():.2f}', flush=True)
if __name__ == '__main__': main()
