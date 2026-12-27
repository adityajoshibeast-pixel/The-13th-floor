#!/usr/bin/env python3
"""Builds every sound effect of the game out of CC0 recordings (Kenney, VCSL, VSCO 2), Pixabay-licensed field recordings (via Moodist) and synthesis, and writes src/data/audio.json.
usage: sfx.py [name ...]   (no names = everything)"""
import json, sys
from dsp import *
K = 'gh_kenney/'; IM = K + 'kenney_impactsounds/Audio/'; RP = K + 'kenney_rpgaudio/Audio/'; IF = K + 'kenney_interfacesounds/Audio/'; UI = K + 'kenney_uiaudio/Audio/'; M = 'gh_moodist/public/sounds/'; V = 'gh_VCSL/'
KN = V + 'Chordophones/Zithers/Upright Piano, Knight/Sustains/Player_vl{}_rr1_{}.wav'; HC = V + 'Idiophones/Struck Idiophones/Hand Chimes/sus_{}_r01_main.wav'; GL = V + 'Idiophones/Struck Idiophones/Glockenspiel/glock_{}.wav'; WG = V + 'Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow/{}_Main.wav'; GO = V + 'Idiophones/Struck Idiophones/Gong 1/{}.wav'; RT = V + 'Idiophones/Struck Idiophones/Ratchet/'
NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def midi(n): return NOTE[n[:-1]] + 12 * (int(n[-1]) + 1)
def im(n, i=0): return load(f'{IM}{n}_{i:03d}.ogg')
def rp(n): return load(f'{RP}{n}.ogg')
def ui(n): return load(f'{UI}{n}.ogg')
def fi(n): return load(f'{IF}{n}.ogg')
def near(tpl, names, note, off=12):
    m = midi(note); b = min(names, key=lambda n: abs(midi(n) + off - m)); return pitch(load(tpl(b)), m - midi(b) - off)
def piano(note, t=3.0, soft=True): return env(near(lambda n: KN.format(1 if soft else 2, n), ['A1', 'B1', 'C#2', 'D#2', 'F2', 'G2', 'A2', 'B2', 'C#3', 'D#3', 'F3', 'G3', 'A3', 'B3', 'C#4', 'D#4', 'F4', 'G4', 'A4'], note)[:secs(t)], 0.002, 0.4)
def chime(note, t=3.0): return env(near(lambda n: HC.format(n), ['C3', 'D3', 'E3', 'F#3', 'G#3', 'A#3', 'C4', 'D4', 'E4', 'F#4', 'G#4', 'A4', 'C5', 'D5', 'E5'], note)[:secs(t)], 0.002, 0.5)
def glass(note, t=6.0): m = midi(note); b = min([('glass1_D#4_Slow_1', 75.28), ('glass2_F#4_Slow_1', 78.3), ('glass3_A#4_Slow_1', 82.55), ('glass4_D5_Slow_2', 86.2)], key=lambda q: abs(q[1] - m)); return env(pitch(load(WG.format(b[0]), 1, 1.0, t + 2), m - b[1])[:secs(t)], 1.2, 1.6)
def click(t=0.03, f=2500, s=1): return decay(bp(noise(t, s), f * 0.6, min(20000, f * 1.6)), 160)
def thud(f=70, t=0.35, k=14, s=2): x = osc(curve([(0, f * 1.7), (0.04, f), (t, f * 0.85)], t), t); return decay(x, k) + 0.25 * decay(lo(noise(t, s), 420), 34)
def creak(t=0.9, f=310, seed=1, rate=38, wob=0.35):
    """stick-slip friction: a train of little impulses exciting a wooden body"""
    r = np.random.default_rng(seed); x = np.zeros(secs(t)); p = 0.0
    while p < t: k = p / t; x[min(len(x) - 1, secs(p))] += (0.4 + 0.6 * r.random()) * np.sin(np.pi * min(1, k * 1.05)) ** 0.7; p += 1 / (rate * (1 + wob * np.sin(k * 7 + seed) + 0.25 * r.random()))
    b = sum(sg.fftconvolve(x, decay(np.sin(2 * np.pi * f * m * T(0.09) + m), d))[:len(x)] * g for m, d, g in ((1, 60, 1), (1.83, 75, 0.7), (2.71, 90, 0.5), (4.3, 120, 0.3))); return norm(hi(b, 150))
def slide(t, a=300, b=2600, seed=1, shape=None): x = bp(noise(t, seed), a, b) * (0.75 + 0.25 * np.sin(T(t) * 61 + 3 * np.sin(T(t) * 17))); return x * curve(shape or [(0, 0), (0.12 * t, 1), (0.8 * t, 0.7), (t, 0)], t)
def tear(t, seed=1): r = np.random.default_rng(seed); g = lo(np.abs(noise(t, seed + 5)) ** 6, 260); g /= g.max(); return hi(noise(t, seed), 1300) * (0.18 + g) * curve([(0, 0), (0.05, 1), (t * 0.7, 0.8), (t, 0)], t) + 0.3 * bp(noise(t, seed + 1), 300, 1500) * g * r.random()
def motor(t, f, seed=1, buzz=0.3): v = osc(f, t, 'saw'); return lo(v, 900) * buzz + bp(noise(t, seed), 140, 900) * 0.25 + osc(np.asarray(f) * 0.5, t) * 0.5
S = {}
def sfx(g=1.0, r=None, bus=None, loop=False, db=-20, kbps=None):
    def deco(f): S[f.__name__.rstrip('_')] = (f, dict(g=g, r=r, bus=bus, loop=loop), db, kbps); return f
    return deco
# ---- interface ------------------------------------------------------------------------------------------------------------------
@sfx(0.35, db=-27)
def ui_hover(): return env(lo(ui('rollover2'), 5200), 0.001, 0.03)
@sfx(0.75, db=-23)
def ui_click(): return mix(0.22, (lo(ui('switch3'), 7000), 0, 0.8), (thud(150, 0.12, 40), 0.004, 0.35))
@sfx(0.7, db=-24)
def ui_back(): return mix(0.24, (pitch(lo(ui('switch3'), 5000), -5), 0, 0.8), (thud(105, 0.14, 34), 0.004, 0.4))
@sfx(0.7, db=-25)
def ui_open(): return mix(0.6, (rp('cloth2'), 0, 0.5), (rp('bookOpen'), 0.03, 0.8))
@sfx(0.75, db=-24)
def ui_page(): return [env(rp(f'bookFlip{i}'), 0.002, 0.05) for i in (1, 2, 3)]
@sfx(0.7, db=-24)
def ui_error(): return room(mix(0.4, (thud(98, 0.2, 22), 0, 1), (thud(92, 0.22, 20), 0.13, 1), (im('impactWood_light', 1), 0, 0.25), (im('impactWood_light', 3), 0.13, 0.25)), 0.4, 0.2)
@sfx(0.7, db=-24)
def ui_ok(): return room(mix(1.4, (chime('G5', 1.3), 0, 0.6), (chime('C6', 1.3), 0.11, 0.6)), 1.2, 0.35)
# ---- progress -------------------------------------------------------------------------------------------------------------------
@sfx(0.8, db=-22)
def evidence(): return room(mix(2.6, (slide(0.24, 1800, 6500, 3), 0, 0.10), (slide(0.2, 1800, 6500, 4), 0.21, 0.10), (piano('A3', 2.4), 0.36, 0.7), (piano('E4', 2.2), 0.40, 0.5), (chime('A5', 2.2), 0.52, 0.22)), 1.8, 0.4)
@sfx(0.8, db=-23)
def pickup(): return mix(0.5, (rp('handleSmallLeather'), 0, 0.7), (rp('cloth1'), 0.03, 0.5))
@sfx(0.9, db=-20)
def puzzle_solved(): return room(mix(5, *[(chime(n, 3.4), 0.1 + i * 0.17, 0.55) for i, n in enumerate(['G4', 'C5', 'D5', 'E5', 'G5'])], (piano('C3', 4), 0.1, 0.5), (piano('G3', 4), 0.12, 0.4), (glass('E5', 4), 0.2, 0.10)), 2.6, 0.5, stereo=True)
@sfx(0.8, db=-22)
def puzzle_wrong(): return room(mix(1.8, (im('impactWood_heavy', 2), 0, 0.5), (piano('C3', 1.6), 0.02, 0.55), (piano('C#3', 1.6), 0.03, 0.4), (piano('F#3', 1.5), 0.03, 0.25)), 0.9, 0.35)
@sfx(0.95, db=-19, kbps=112)
def chapter(): return room(mix(8, (lo(load(GO.format('gong_p')), 1800), 0, 0.8), (pitch(load(GO.format('gong_mf')), -9), 0.0, 0.35), (piano('C2', 6, False), 0.05, 0.8), (piano('G2', 6), 0.06, 0.4), (chime('G4', 4), 1.4, 0.35), (chime('E4', 4), 1.75, 0.35), (chime('C4', 4), 2.1, 0.35), (glass('G5', 6), 0.6, 0.12)), 3.4, 0.5, stereo=True)
@sfx(0.7, db=-24)
def insight(): return room(mix(3.2, (glass('D5', 3), 0, 0.4), (piano('A4', 2.4), 0.25, 0.5), (piano('D5', 2.4), 0.42, 0.4)), 2.2, 0.45, stereo=True)
@sfx(0.9, db=-21)
def memory():
    p = mix(2.2, (piano('F3', 2.2), 0, 1), (piano('C4', 2.2), 0, 0.7), (piano('A4', 2.2), 0, 0.5))[::-1]; return room(mix(7, (p, 0, 0.7), (glass('F5', 5), 1.0, 0.22), (glass('C6', 5), 1.6, 0.14), (piano('F4', 3), 2.25, 0.6), (piano('A4', 3), 2.6, 0.5), (piano('C5', 3), 2.95, 0.5), (piano('G4', 3), 3.45, 0.45)), 3, 0.55, stereo=True)
# ---- paper ----------------------------------------------------------------------------------------------------------------------
@sfx(0.8, db=-23)
def paper(): return [env(load(M + 'things/paper.mp3', 1, a, 0.85), 0.03, 0.2) for a in (1.0, 4.2, 8.1)]
@sfx(0.8, db=-24)
def paper_slide(): return [env(slide(0.32, 900, 7000, s) + 0.4 * pad(load(M + 'things/paper.mp3', 1, a, 0.3), 0.32), 0.02, 0.1) for s, a in ((5, 2.2), (9, 6.1))]
@sfx(0.9, db=-22)
def paper_snap(): return mix(0.4, (slide(0.12, 900, 7000, 7), 0, 0.6), (im('impactGeneric_light', 1), 0.1, 0.5), (click(0.03, 3200, 4), 0.1, 0.5))
@sfx(0.8, db=-23)
def photo_slide(): return mix(0.45, (slide(0.3, 1400, 9000, 21), 0, 0.5), (click(0.02, 5200, 4), 0.29, 0.3))
@sfx(0.7, db=-25)
def pencil():
    r = np.random.default_rng(4); return mix(0.95, *[(slide(0.05 + 0.08 * r.random(), 1700, 6200, 30 + i), 0.02 + i * 0.105 + r.random() * 0.03, 0.4 + 0.5 * r.random()) for i in range(8)])
@sfx(0.4, db=-30)
def look(): return env(rp('cloth3'), 0.02, 0.1)
@sfx(0.85, db=-22)
def microfilm(): return mix(1.3, (load(M + 'things/slide-projector.mp3', 1, 6.0, 1.2), 0, 0.8), (motor(1.0, curve([(0, 60), (0.2, 190), (0.8, 180), (1, 40)], 1.0), 3), 0.02, 0.12), (rp('metalClick'), 0, 0.4), (rp('metalClick'), 1.05, 0.5))
# ---- footsteps ------------------------------------------------------------------------------------------------------------------
def steps(f, n=5): return [env(f(i), 0.001, 0.05) for i in range(n)]
@sfx(0.5, db=-24)
def step_wood(): return steps(lambda i: mix(0.4, (lo(im('footstep_wood', i), 5200), 0, 0.9), (thud(82, 0.18, 26, i), 0, 0.22)))
@sfx(0.42, db=-25)
def step_carpet(): return steps(lambda i: mix(0.4, (lo(im('footstep_carpet', i), 2600), 0, 0.9), (thud(64, 0.16, 28, i), 0, 0.25)))
@sfx(0.5, db=-24)
def step_concrete(): return steps(lambda i: im('footstep_concrete', i))
@sfx(0.52, db=-24)
def step_stone(): return steps(lambda i: mix(0.4, (hi(im('footstep_concrete', i), 220), 0, 0.8), (bp(im('impactPlate_light', i), 900, 5000), 0.004, 0.10)))
@sfx(0.52, db=-24)
def step_tile(): return steps(lambda i: mix(0.4, (hi(im('footstep_concrete', (i + 2) % 5), 420), 0, 0.8), (bp(im('impactPlate_light', i), 1400, 7500), 0.003, 0.16)))
@sfx(0.45, db=-25)
def step_lino(): return steps(lambda i: mix(0.4, (lo(im('footstep_concrete', i), 2300), 0, 0.9), (creak(0.06, 900, i + 3, 120), 0.05, 0.05 if i % 2 else 0)))
@sfx(0.5, db=-24)
def step_metal(): return steps(lambda i: room(mix(0.6, (im('footstep_concrete', i), 0, 0.5), (lo(im('impactMetal_light', i), 3400), 0.002, 0.35), (modal([182, 311, 467, 742], [1, 0.7, 0.4, 0.2], [14, 18, 25, 34], 0.5, i), 0, 0.12)), 0.7, 0.15))
@sfx(0.5, db=-24)
def step_gravel(): return [env(rp(f'footstep0{i}'), 0.002, 0.05) for i in (0, 2, 4, 6, 8)]
# ---- torch, keys, things --------------------------------------------------------------------------------------------------------
@sfx(0.7, db=-23)
def torch_on(): return mix(0.2, (lo(ui('switch12'), 8000), 0, 0.8), (click(0.03, 2100, 3), 0.02, 0.5))
@sfx(0.7, db=-24)
def torch_off(): return mix(0.2, (pitch(lo(ui('switch12'), 7000), -3), 0, 0.8), (click(0.03, 1700, 5), 0.015, 0.5))
def jingle(seed, t=0.5, n=7): r = np.random.default_rng(seed); return hi(mix(t, *[(modal([2100 + 2600 * r.random(), 5200 + 2500 * r.random(), 7900 + 2500 * r.random()], [1, 0.6, 0.35], [30, 38, 50], 0.22, seed + i), r.random() ** 1.6 * max(0.0, t - 0.22), 0.3 + r.random() * 0.7) for i in range(n)]), 900)
@sfx(0.7, db=-25)
def key_pick(): return [mix(0.5, (jingle(s, 0.42, 6), 0, 0.7), (rp('metalClick'), 0.02, 0.3)) for s in (3, 8)]
@sfx(0.8, db=-23)
def key_take(): return mix(0.75, (jingle(5, 0.6, 11), 0, 0.8), (rp('handleSmallLeather'), 0.15, 0.5))
@sfx(0.8, db=-22)
def coin(): return mix(0.9, (rp('handleCoins'), 0, 0.5), (im('impactMetal_light', 2), 0.32, 0.35), (im('impactTin_medium', 1), 0.5, 0.35))
@sfx(0.8, db=-23)
def box_open(): return mix(0.95, (slide(0.5, 200, 2400, 41, [(0, 0), (0.05, 1), (0.3, 0.5), (0.5, 0)]), 0, 0.7), (im('impactPunch_medium', 1), 0.02, 0.25), (tear(0.35, 9), 0.1, 0.25), (im('impactPunch_medium', 3), 0.55, 0.3), (load(M + 'things/paper.mp3', 1, 5.0, 0.4), 0.5, 0.5))
@sfx(0.8, db=-22)
def mail_open(): return room(mix(0.7, (jingle(2, 0.2, 3), 0, 0.3), (rp('metalLatch'), 0.08, 0.7), (im('impactTin_medium', 2), 0.2, 0.3), (creak(0.3, 900, 5, 70), 0.24, 0.12)), 0.5, 0.18)
@sfx(0.8, db=-22)
def drawer_open(): return mix(0.75, (slide(0.5, 160, 1500, 51), 0, 0.8), (im('impactWood_light', 0), 0, 0.3), (im('impactWood_medium', 2), 0.47, 0.35))
@sfx(0.8, db=-22)
def drawer_close(): return mix(0.65, (slide(0.35, 160, 1500, 52), 0, 0.7), (im('impactWood_medium', 0), 0.33, 0.7), (thud(88, 0.2, 24), 0.33, 0.3))
@sfx(0.8, db=-23)
def cupboard_open(): return mix(0.8, (rp('metalLatch'), 0, 0.3), (im('impactWood_light', 1), 0.02, 0.4), (creak(0.5, 420, 7, 44), 0.12, 0.14))
@sfx(0.8, db=-22)
def cupboard_close(): return mix(0.6, (creak(0.2, 420, 8, 60), 0, 0.08), (im('impactWood_medium', 3), 0.18, 0.8), (rp('metalClick'), 0.2, 0.25))
@sfx(0.8, db=-23)
def curtain(): r = np.random.default_rng(6); return mix(1.1, (rp('cloth4'), 0, 0.7), (slide(0.8, 500, 5200, 61), 0.05, 0.35), *[(modal([3100 + 900 * r.random(), 6100], [1, 0.5], [60, 80], 0.1, i), 0.08 + i * 0.075, 0.16) for i in range(9)])
@sfx(0.8, db=-22)
def switch(): return [mix(0.22, (lo(ui(f'switch{i}'), 7500), 0, 0.8), (thud(210, 0.08, 60), 0.003, 0.25)) for i in (7, 10)]
# ---- doors ----------------------------------------------------------------------------------------------------------------------
@sfx(0.85, 1.8, db=-21)
def door_open(): return [room(mix(1.3, (rp('doorOpen_1'), 0, 0.8), (creak(0.75, 260, 11, 34), 0.2, 0.10)), 0.5, 0.12), room(mix(1.3, (rp('doorOpen_2'), 0, 0.8), (creak(0.8, 230, 15, 30), 0.22, 0.08)), 0.5, 0.12)]
@sfx(0.85, 1.8, db=-21)
def door_close(): return [room(mix(0.9, (rp(f'doorClose_{i}'), 0, 0.85), (thud(78, 0.3, 18, i), 0.06, 0.3)), 0.5, 0.14) for i in (1, 2, 4)]
@sfx(0.85, 1.6, db=-21)
def door_locked(): return [mix(0.7, (rp('metalLatch'), 0, 0.7), (im('impactWood_light', a), 0.03, 0.4), (pitch(rp('metalLatch'), -2), 0.19, 0.7), (im('impactWood_light', b), 0.22, 0.45), (thud(105, 0.12, 40), 0.22, 0.25)) for a, b in ((1, 3), (2, 4))]
@sfx(0.8, 2.0, db=-22)
def door_glass(): return room(mix(1.4, (rp('metalLatch'), 0, 0.5), (slide(0.8, 120, 900, 71), 0.1, 0.5), (creak(0.6, 520, 21, 52), 0.15, 0.06), (im('impactGlass_light', 1), 0.04, 0.08)), 0.9, 0.2)
@sfx(0.95, 2.2, db=-20)
def door_metal(): return room(mix(1.7, (rp('metalLatch'), 0, 0.7), (im('impactMetal_medium', 1), 0.03, 0.4), (creak(1.0, 340, 31, 41), 0.22, 0.17), (slide(1.0, 90, 520, 73), 0.2, 0.5)), 1.2, 0.25)
@sfx(0.95, 2.2, db=-19)
def door_metal_close(): return room(mix(1.3, (creak(0.25, 340, 33, 60), 0, 0.09), (im('impactMetal_heavy', 1), 0.24, 0.55), (thud(58, 0.6, 9), 0.24, 0.8), (rp('metalLatch'), 0.3, 0.5)), 1.5, 0.3)
@sfx(1.0, 3.0, db=-15)
def door_slam(): return room(mix(1.4, (im('impactWood_heavy', 1), 0, 0.9), (pitch(rp('doorClose_3'), -4), 0, 1), (thud(52, 0.8, 7), 0, 1.1), (rp('metalLatch'), 0.05, 0.4)), 1.7, 0.34)
@sfx(0.85, 1.6, db=-22)
def unlock(): return mix(0.75, (jingle(14, 0.25, 4), 0, 0.35), (rp('metalClick'), 0.14, 0.7), (click(0.05, 1400, 8), 0.3, 0.5), (rp('metalLatch'), 0.32, 0.9), (thud(130, 0.12, 40), 0.33, 0.3))
@sfx(1.0, 2.4, db=-18)
def knock(): return room(mix(1.35, *[(mix(0.35, (im('impactWood_medium', i), 0, 0.6), (thud(165, 0.16, 34, i), 0, 0.5)), at, g) for i, (at, g) in enumerate(((0, 0.9), (0.24, 0.8), (0.5, 1.0)))]), 0.7, 0.2)
# ---- lift -----------------------------------------------------------------------------------------------------------------------
LIFT = ['G4', 'E4', 'C4', 'D4', 'G3']
def lifttune(gap=0.42, f=chime): return mix(gap * 5 + 2.6, *[(norm(f(n, 0.75 if i < 4 else 2.8)), i * gap, g) for i, (n, g) in enumerate(zip(LIFT, (0.62, 0.62, 0.58, 0.7, 0.9)))])
@sfx(0.75, 2.6, db=-21, kbps=80)
def lift_chime(): x = lifttune(); return room(bp(x, 160, 6200) * 0.8 + x * 0.3, 1.1, 0.25)
@sfx(0.85, 2.2, db=-21)
def lift_doors():
    t = 1.9; f = curve([(0, 30), (0.2, 118), (1.3, 124), (1.7, 50), (t, 25)], t); a = curve([(0, 0), (0.12, 1), (1.4, 0.9), (1.75, 0)], t); return room(mix(2.1, (motor(t, f, 81) * a, 0, 0.5), (slide(1.6, 200, 1700, 82), 0.1, 0.35), (im('impactMetal_medium', 2), 0, 0.12), (im('impactMetal_medium', 0), 1.66, 0.35), (thud(72, 0.4, 14), 1.66, 0.6)), 0.7, 0.18)
@sfx(0.75, 1.6, db=-23)
def lift_deny(): x = lo(osc(196, 0.13, 'sq'), 1700); return mix(0.5, (env(x, 0.004, 0.02), 0, 0.5), (env(pitch(x, -2), 0.004, 0.02), 0.18, 0.5), (rp('metalClick'), 0, 0.2))
@sfx(0.85, 1.4, db=-22)
def lift_button(): return mix(0.3, (lo(ui('switch20'), 6500), 0, 0.8), (thud(180, 0.1, 45), 0.004, 0.4), (rp('metalClick'), 0.06, 0.25))
@sfx(0.95, 3.0, db=-19)
def lift_start(): t = 2.4; return room(mix(t, (rp('metalLatch'), 0, 0.4), (im('impactMetal_heavy', 3), 0.1, 0.18), (thud(48, 0.9, 6), 0.1, 0.9), (motor(2.2, curve([(0, 18), (0.9, 62), (2.2, 66)], 2.2), 85) * curve([(0, 0), (0.6, 1), (1.6, 0.7), (2.2, 0)], 2.2), 0.15, 0.6)), 0.9, 0.2)
@sfx(0.95, 3.0, db=-19)
def lift_stop(): t = 1.8; return room(mix(t, (motor(1.0, curve([(0, 66), (0.8, 24), (1.0, 18)], 1.0), 86) * curve([(0, 0), (0.1, 1), (0.8, 0.5), (1, 0)], 1.0), 0, 0.5), (creak(0.4, 610, 87, 80), 0.5, 0.07), (thud(44, 0.9, 7), 0.86, 1.0), (im('impactMetal_medium', 3), 0.86, 0.2), (rp('metalLatch'), 1.0, 0.3)), 0.9, 0.2)
@sfx(0.5, 3.0, 'ambience', True, db=-24, kbps=72)
def lift_hum(): t = 9; b = osc(49.2, t) * 0.6 + osc(98.4, t) * 0.35 + osc(147.8, t) * 0.12; r = brown(t, 90) * 0.5 + bp(noise(t, 91), 180, 700) * 0.10 * (1 + 0.5 * np.sin(T(t) * 2 * np.pi * 1.33)); w = mix(t, *[(thud(66, 0.25, 22, i), 0.6 + i * 1.12, 0.2) for i in range(7)]); return loopable(b * 0.4 + r + w, 1.0)
# ---- bells, telephones, intercoms -----------------------------------------------------------------------------------------------
@sfx(0.75, 2.0, db=-22)
def bell(): return room(mix(2.6, (rp('metalClick'), 0, 0.25), (modal([2093, 4310, 5640, 8390, 11200], [1, 0.5, 0.35, 0.2, 0.1], [2.1, 3.2, 4.4, 6, 9], 2.4, 3), 0.01, 0.6)), 1.2, 0.25)
@sfx(0.8, 2.0, db=-22)
def buzzer(): t = 0.9; x = osc(118, t, 'saw') * (0.8 + 0.2 * osc(23, t)); return room(env(bp(x, 220, 2600), 0.01, 0.04), 0.4, 0.15)
@sfx(0.75, 1.6, db=-23)
def intercom(): return mix(0.6, (rp('metalClick'), 0, 0.5), (env(bp(noise(0.5, 95), 500, 3000), 0.01, 0.2), 0.03, 0.16), (env(osc(880, 0.12), 0.01, 0.06), 0.1, 0.2))
@sfx(0.8, 2.2, None, True, db=-22)
def intercom_buzz(): t = 3.0; p = env(bp(osc(412, 0.42, 'sq') + 0.6 * osc(521, 0.42, 'sq'), 330, 2900), 0.01, 0.06); return mix(t, (p, 0.05, 0.5), (p, 0.6, 0.5), (pad(np.zeros(2), 0.1), 2.8, 0))
@sfx(0.9, 2.6, None, True, db=-19, kbps=80)
def phone_ring():
    a = modal([1290, 2650, 3480, 5160], [1, 0.55, 0.4, 0.2], [9, 12, 15, 20], 0.35, 5); b = modal([1530, 3110, 4040, 6000], [1, 0.55, 0.4, 0.2], [9, 12, 15, 20], 0.35, 6); r = np.random.default_rng(7); one = lambda s: mix(1.35, *[((a if i % 2 else b), i / 21.5, 0.4 + 0.12 * r.random()) for i in range(21)], (thud(240, 0.05, 90), 0, 0.3)); return room(mix(3.9, (one(0), 0.02, 1), (one(1), 1.55, 1)), 0.6, 0.12, tail=0.01)[:secs(3.9)]
@sfx(0.8, 1.4, db=-23)
def phone_up(): return mix(0.45, (im('impactPlank_medium', 1), 0, 0.3), (ui('switch15'), 0.03, 0.4), (click(0.03, 1900, 6), 0.14, 0.5), (env(osc(420, 0.2) + osc(350, 0.2), 0.02, 0.1), 0.2, 0.03))
@sfx(0.8, 1.4, db=-22)
def phone_down(): return mix(0.5, (im('impactPlank_medium', 3), 0, 0.5), (ui('switch15'), 0.05, 0.5), (modal([1290, 2650], [1, 0.4], [10, 14], 0.4, 5), 0.05, 0.08))
# ---- clocks, radio, television, tape --------------------------------------------------------------------------------------------
@sfx(0.7, 1.6, None, True, db=-25)
def clock_tick(): r = [mix(0.12, (click(0.02, 3300 if i % 2 else 2700, i), 0, 0.7), (modal([1450, 2900, 4700], [1, 0.5, 0.3], [90, 110, 140], 0.08, i), 0.002, 0.5)) for i in range(8)]; return mix(4.0, *[(q, i * 0.5 + 0.01, 1 if i % 2 else 0.8) for i, q in enumerate(r)])
@sfx(0.8, 1.6, db=-23)
def clock_wind(): r = np.random.default_rng(3); return mix(1.2, *[(mix(0.1, (click(0.02, 2400 + 500 * r.random(), i), 0, 0.8), (modal([1900, 3700], [1, 0.4], [80, 110], 0.06, i), 0, 0.3)), 0.02 + i * 0.062 + (0.18 if i > 7 else 0), 0.5 + 0.4 * r.random()) for i in range(16)])
@sfx(0.8, 1.6, db=-24)
def clock_set(): return [mix(0.16, (click(0.03, f, 4), 0, 0.8), (modal([1700, 3400], [1, 0.5], [70, 90], 0.1, 2), 0.004, 0.4)) for f in (2200, 2600)]
@sfx(1.0, 3.0, db=-19)
def clocks_sync():
    r = np.random.default_rng(9); L = []
    for c in range(4):
        off, per = r.random() * 0.4, 0.5 + 0.07 * (c - 1.5); t = off
        for i in range(8): L.append((mix(0.1, (click(0.02, 2300 + 380 * c, c), 0, 0.7), (modal([1300 + 170 * c, 2800], [1, 0.4], [80, 100], 0.08, c), 0, 0.5)), t, 0.5)); t += per * (1 - i / 8) + 0.5 * (i / 8) + (round(t / 0.5) * 0.5 - t) * (i / 9)
    for i in range(5): L.append((mix(0.14, (click(0.02, 2600, 1), 0, 1), (modal([1300, 1470, 2800], [1, 1, 0.5], [70, 70, 100], 0.1, 1), 0, 0.8)), 4.5 + i * 0.5, 0.95))
    return room(mix(8.5, *L, *[(modal([392 * k, 392 * 2.76 * k, 392 * 5.4 * k], [1, 0.4, 0.2], [0.9, 1.6, 3], 3.8, 4), 4.5, 0.25) for k in (1, 1.5)]), 1.6, 0.3)
@sfx(0.75, 1.8, None, True, db=-25)
def radio_static(): x = load(M + 'things/tuning-radio.mp3', 1, 20, 7); y = bp(noise(7, 101), 500, 5200) * (0.6 + 0.4 * lo(np.abs(noise(7, 102)), 5) / 0.8); return loopable(norm(y) * 0.6 + norm(bp(x, 300, 5000)) * 0.35, 1.2)
@sfx(0.6, 1.8, None, True, db=-26)
def radio_carrier(): t = 6; f = 760 + 14 * np.sin(T(t) * 2 * np.pi / 2.5) + 5 * np.sin(T(t) * 2 * np.pi * 2.0); return loopable(osc(f, t) * 0.5 + osc(np.asarray(f) * 2.01, t) * 0.08 + bp(noise(t, 105), 600, 2600) * 0.06, 1.0)
@sfx(0.7, 1.8, None, True, db=-25, kbps=72)
def radio_music():
    """a dance-band piano on a small loudspeaker: an original little waltz in F"""
    b = 0.46; L = []; bars = [('F2', 'A3 C4'), ('C2', 'G3 A#3'), ('D2', 'F3 A3'), ('A#2', 'F3 D4'), ('G2', 'A#3 D4'), ('C2', 'E3 A#3'), ('F2', 'A3 C4'), ('F2', 'A3 C4')]; tune = [('C5', 0, 2), ('A4', 2, 1), ('A#4', 3, 2), ('G4', 5, 1), ('A4', 6, 1.5), ('F4', 7.5, .5), ('D4', 8, 1), ('F4', 9, 2), ('A#4', 11, 1), ('D5', 12, 1.5), ('C5', 13.5, .5), ('A#4', 14, 1), ('G4', 15, 2), ('E4', 17, 1), ('F4', 18, 5)]
    for i, (lb, ch) in enumerate(bars):
        L.append((piano(lb, 1.2), i * 3 * b, 0.55))
        for q in (1, 2):
            for c in ch.split(): L.append((piano(c, 0.5), (i * 3 + q) * b, 0.28))
    for n, a, d in tune: L.append((piano(n, d * b + 0.5, False), a * b, 0.5))
    t = 24 * b; x = mix(t + 1.5, *L); w = T(t + 1.5); x = np.interp(w + 0.0016 * np.sin(w * 2 * np.pi * 0.55), w, x); x = bp(sat(norm(x), 1.6), 260, 3300) + bp(noise(t + 1.5, 109), 900, 4200) * 0.012; return loopable(x, 1.5)
@sfx(0.7, 1.8, None, True, db=-26, kbps=48)
def tv_murmur():
    """voices from the game's own recordings, played backwards behind the glass"""
    import glob; r = np.random.default_rng(13); f = sorted(glob.glob(f'{OUT}/voice/*.ogg')); f = [f[i] for i in r.permutation(len(f))[:14]] if f else []; x = np.concatenate([load(q)[::-1] for q in f]) if f else decay(noise(8, 3), 0); x = pad(x, 24); y = bp(x, 240, 2100); return loopable(norm(y) * 0.8 + bp(noise(24, 111), 1500, 6000) * 0.012 + osc(100, 24) * 0.012, 1.0)
@sfx(0.8, 1.6, db=-23)
def tape_start(): return mix(1.0, (pitch(ui('switch24'), -4), 0, 0.9), (thud(120, 0.12, 40), 0.01, 0.5), (motor(0.8, curve([(0, 20), (0.25, 92), (0.8, 96)], 0.8), 115, 0.2) * curve([(0, 0), (0.1, 1), (0.8, 0)], 0.8), 0.05, 0.25), (env(bp(noise(0.8, 116), 2000, 8000), 0.2, 0.4), 0.12, 0.05))
@sfx(0.8, 1.6, db=-23)
def tape_stop(): return mix(0.6, (motor(0.35, curve([(0, 96), (0.35, 20)], 0.35), 117, 0.2) * curve([(0, 1), (0.35, 0)], 0.35), 0, 0.25), (pitch(ui('switch24'), -6), 0.05, 0.9), (thud(110, 0.14, 36), 0.06, 0.6))
@sfx(0.75, 1.4, db=-24)
def terminal_key(): return [env(load(M + 'things/keyboard.mp3', 1, a, 0.14), 0.002, 0.05) for a in (0.5, 1.35, 2.2, 3.1)]
@sfx(0.7, 1.6, db=-24)
def terminal_ok(): return mix(0.55, *[(env(lo(osc(f, 0.09, 'sq'), 3600), 0.003, 0.02), a, 0.4) for f, a in ((740, 0), (988, 0.11), (1480, 0.22))])
@sfx(0.7, 1.6, db=-24)
def terminal_bad(): return mix(0.6, (env(lo(osc(220, 0.2, 'sq'), 2400), 0.003, 0.03), 0, 0.5), (env(lo(osc(208, 0.24, 'sq'), 2400), 0.003, 0.03), 0.24, 0.5))
@sfx(0.9, 2.4, None, True, db=-21, kbps=80)
def washer_run(): return loopable(load(M + 'things/washing-machine.mp3', 1, 2, 16) + 0.1 * osc(100, 16) * 0.1, 1.5)
@sfx(0.85, 2.0, db=-21)
def washer_end(): return mix(2.4, (lo(load(M + 'things/washing-machine.mp3', 1, 14, 1.3), 2500) * curve([(0, 1), (1.3, 0)], 1.3), 0, 0.9), (im('impactMetal_medium', 4), 1.2, 0.25), (rp('metalLatch'), 1.35, 0.7), (env(osc(1180, 0.16), 0.01, 0.05), 1.75, 0.15), (env(osc(1180, 0.16), 0.01, 0.05), 2.0, 0.15))
# ---- machines and puzzles -------------------------------------------------------------------------------------------------------
@sfx(0.75, 1.4, db=-24)
def dial_click(): return [mix(0.12, (rp('metalClick'), 0, 0.6), (click(0.02, f, 3), 0, 0.5)) for f in (2000, 2500)]
@sfx(0.85, 1.8, db=-22)
def mirror_turn(): return [mix(0.7, (creak(0.5, 380, s, 55), 0, 0.2), (slide(0.45, 200, 1600, s + 9), 0, 0.3), (rp('metalClick'), 0.45, 0.4)) for s in (121, 126)]
@sfx(0.8, 1.6, db=-22)
def lens_open(): return room(mix(1.0, (rp('drawKnife1'), 0, 0.2), (slide(0.4, 700, 4200, 131), 0.02, 0.3), (rp('metalLatch'), 0.38, 0.6), (modal([1240, 2310], [1, 0.4], [12, 18], 0.5, 1), 0.4, 0.08)), 0.7, 0.2)
@sfx(0.6, 2.2, None, True, db=-26)
def beam_hum(): t = 6; return loopable(osc(120, t) * 0.4 + osc(240.6, t) * 0.25 + osc(479, t) * 0.10 * (1 + 0.4 * osc(0.5, t)) + osc(1322, t) * 0.02 + bp(noise(t, 133), 900, 3200) * 0.05, 1.0)
@sfx(0.7, 1.4, db=-24)
def laser_beep(): return mix(0.4, (env(osc(2350, 0.06), 0.004, 0.02), 0, 0.4), (env(osc(2350, 0.06), 0.004, 0.02), 0.11, 0.4), (ui('switch3'), 0, 0.3))
@sfx(1.0, 2.0, db=-19)
def wallpaper_tear(): return mix(2.5, (tear(0.8, 141), 0, 0.5), (tear(1.2, 145), 0.85, 0.7), (load(M + 'things/paper.mp3', 1, 7.4, 0.7), 1.7, 0.7), (slide(0.5, 150, 900, 147), 1.8, 0.4))
@sfx(0.85, 1.4, db=-23)
def chess_move(): return mix(0.45, (slide(0.16, 300, 1900, 151), 0, 0.2), (im('impactWood_light', 2), 0.15, 0.8), (thud(210, 0.08, 60), 0.15, 0.3))
@sfx(0.9, 2.0, db=-22)
def aerial_turn(): return [mix(0.9, (creak(0.65, 720, s, 66), 0, 0.22), (slide(0.6, 250, 1800, s), 0, 0.2), (rp('metalClick'), 0.6, 0.5)) for s in (161, 164)]
def comb(n, t=2.2): return env(near(lambda q: GL.format(q), ['soft_G4_01', 'soft_C5_02', 'soft_G5_01', 'soft_C6_01'], n, 12) if False else pitch(load(GL.format('soft_C5_02')), midi(n) - 84.1)[:secs(t)], 0.001, 0.4)
@sfx(0.9, 1.6, db=-22, kbps=80)
def musicbox():
    r = np.random.default_rng(17); b = 0.3; tune = ['C6', 'G5', 'E5', 'G5', 'A5', 'F5', 'D5', 'F5', 'B5', 'G5', 'F5', 'D5', 'E5', 'C5', 'G5', 'E5', 'C6', 'A5', 'F5', 'A5', 'G5', 'E5', 'D5', 'B4', 'C5']; at = 0.5; L = [(mix(0.5, *[(click(0.02, 2700, i), i * 0.06, 0.4) for i in range(7)]), 0, 0.3)]
    for i, n in enumerate(tune): L.append((comb(n), at, 0.55 + 0.15 * r.random())); L.append((click(0.015, 3800, i), at - 0.004, 0.05)); at += b * (1 + 0.55 * max(0, (i - 15) / 9) ** 2)
    return room(mix(at + 2.4, *L), 0.9, 0.22)
def key(n): return room(mix(2.6, (piano(n, 2.4, False), 0, 0.8), (comb(n[:-1] + str(int(n[-1]) + 1), 1.2), 0, 0.05)), 0.8, 0.18)
for _n in ('G3', 'A3', 'B3', 'C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'): S['note_' + _n] = ((lambda n: lambda: key(n))(_n), dict(g=0.85, r=1.8, bus=None, loop=False), -21, 72)
@sfx(1.0, 3.0, db=-19, kbps=96)
def wall_song():
    """the wall answers the five notes of the lift, a little late and from very far inside"""
    g = lambda n, t: env(near(lambda q: HC.format(q), ['C3', 'D3', 'E3', 'F#3', 'G#3', 'C4', 'D4', 'E4'], n)[:secs(t)], 0.25, 1.2); x = mix(9, *[(g(n, 3.4), 0.2 + i * 0.85, 0.7) for i, n in enumerate(LIFT)], *[(glass(n[:-1] + str(int(n[-1]) + 1), 3), 0.4 + i * 0.85, 0.12) for i, n in enumerate(LIFT)]); return room(lo(x, 1500), 3.6, 1.1, bright=2200, low=120, stereo=True)
@sfx(1.0, 3.0, db=-19)
def anchor_turn(): return room(mix(1.9, (motor(1.5, curve([(0, 14), (0.4, 38), (1.2, 36), (1.5, 12)], 1.5), 171) * curve([(0, 0), (0.2, 1), (1.3, 0.8), (1.5, 0)], 1.5), 0, 0.5), (creak(1.2, 190, 173, 27), 0.1, 0.2), (glass('C5', 1.8), 0, 0.08), (thud(50, 0.5, 11), 1.45, 0.6)), 1.6, 0.3)
@sfx(1.1, 3.0, db=-16)
def anchor_lock(): return room(mix(3.6, (im('impactMetal_heavy', 4), 0, 0.5), (thud(41, 1.4, 4), 0, 1.2), (rp('metalLatch'), 0.07, 0.6), (load(GO.format('gong_p')), 0.02, 0.3), (modal([130.8, 196, 261.6, 392], [1, 0.6, 0.5, 0.2], [1.1, 1.3, 1.6, 2.4], 3.4, 3), 0.04, 0.25)), 2.4, 0.4, stereo=True)
@sfx(1.0, 4.0, db=-16, kbps=112)
def run_resume():
    t = 6.5; f = curve([(0, 22), (4.8, 78), (6.5, 82)], t); r = np.random.default_rng(23); return room(mix(8, *[(rp('metalLatch'), 0.05 + 0.23 * i + 0.1 * r.random(), 0.25 + 0.3 * r.random()) for i in range(8)], (motor(t, f, 181, 0.4) * curve([(0, 0), (3.5, 0.8), (5.2, 1), (6.5, 0)], t), 0.2, 0.7), (osc(np.asarray(f) * 2, t) * curve([(0, 0), (4.8, 0.5), (6.5, 0)], t), 0.2, 0.5), (lo(load('gh_VSCO-2-CE/VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_roll2_cresc.wav'), 5200), 1.6, 0.28), (thud(38, 2.2, 2.6), 5.1, 1.2), (pitch(load(GO.format('gong_mf')), -7), 5.1, 0.35)), 3.0, 0.4, stereo=True)
@sfx(1.0, 2.4, db=-17)
def breaker(): return room(mix(2.4, (im('impactMetal_heavy', 0), 0, 0.45), (pitch(ui('switch24'), -9), 0, 1), (thud(60, 0.8, 8), 0.01, 1), (osc(curve([(0, 100), (0.2, 96), (1.8, 22)], 1.8), 1.8) * curve([(0, 0.5), (1.8, 0)], 1.8), 0.03, 0.5), (lo(noise(0.05, 5), 6000) * 0.4, 0.0, 0.4)), 1.6, 0.3)
@sfx(0.9, None, db=-20)
def stair_fail(): return room(mix(2.6, (slide(1.2, 90, 900, 191, [(0, 0), (0.9, 1), (1.2, 0)]), 0, 0.7), (thud(46, 1.4, 4), 1.05, 1.1), (piano('A1', 1.6, False)[::-1], 0, 0.4), (im('impactMetal_medium', 0), 1.1, 0.12)), 3.0, 0.5, stereo=True)
@sfx(0.75, None, db=-23)
def stair_step(): return room(mix(1.8, (chime('D4', 1.7), 0, 0.5), (piano('D3', 1.6), 0, 0.4)), 2.4, 0.4)
# ---- the house at night ---------------------------------------------------------------------------------------------------------
@sfx(0.9, None, db=-21, kbps=96)
def presence(): t = 6; s = curve([(0, 0), (2.6, 1), (4, 0.7), (6, 0)], t); return room((osc(36.7, t) * 0.8 + osc(38.9, t) * 0.7 + osc(73.6, t) * 0.25) * s * 0.7 + bp(noise(t, 201), 90, 420) * s ** 2 * 0.35 + pad(glass('C#5', 5.5), t) * 0.05, 3.2, 0.4, stereo=True)
@sfx(0.9, 3.0, db=-23)
def furniture():
    out = []
    for s in (211, 216): r = np.random.default_rng(s); L = [(slide(0.7 + r.random() * 0.5, 60, 420, s + i, [(0, 0), (0.08, 1), (0.6, 0.8), (1.2, 0)]) * 1.3, 0.1 + i * (1.1 + 0.4 * r.random()), 0.8) for i in range(2)] + [(creak(0.6, 150, s + i, 22), 0.15 + i * 1.3, 0.3) for i in range(2)] + [(thud(55, 0.4, 13, s), 2.5, 0.8)]; out.append(room(lo(mix(3.2, *L), 650), 0.9, 0.3))
    return out
@sfx(0.9, 3.0, db=-24)
def steps_above(): return [room(lo(mix(4.2, *[(mix(0.35, (thud(74 + 6 * (i % 2), 0.28, 17, i), 0, 1), (im('footstep_carpet', i % 5), 0, 0.25)), 0.1 + i * p, 0.6 + 0.3 * ((i * 7) % 3) / 2) for i in range(n)]), 520), 0.8, 0.3) for n, p in ((6, 0.62), (4, 0.78))]
@sfx(0.75, 2.0, db=-24)
def relay(): return [room(mix(0.5, *[(pitch(rp('metalClick'), -2 - i), a, 0.8) for i, a in enumerate(at)]), 0.6, 0.2) for at in ((0, 0.09), (0, 0.16, 0.21))]
@sfx(0.8, 2.4, db=-25)
def pipe(): return [room(mix(2.6, *[(modal([f, f * 2.32, f * 3.9, f * 5.7], [1, 0.6, 0.35, 0.2], [9, 13, 18, 26], 0.6, i), a, g) for i, (a, g) in enumerate(((0, 0.7), (0.27, 0.5), (0.95, 0.35)))], (osc(curve([(0, 190), (0.8, 172), (1.4, 181)], 1.4), 1.4) * curve([(0, 0), (0.5, 0.3), (1.4, 0)], 1.4), 1.0, 0.15)), 1.4, 0.35) for f in (212, 268)]
@sfx(0.9, 3.0, db=-24)
def far_door(): return [room(lo(mix(1.0, (rp(f'doorClose_{i}'), 0, 1), (thud(60, 0.5, 10), 0.05, 0.8)), 900), 2.6, 0.9) for i in (2, 3)]
@sfx(0.8, 2.6, db=-26)
def settle(): return [room(lo(creak(t, f, s, r_), 1500), 0.9, 0.35) for t, f, s, r_ in ((0.7, 170, 221, 19), (1.1, 210, 224, 15), (0.45, 240, 227, 26))]
@sfx(0.8, 2.0, db=-25)
def drip(): return [room(mix(0.4, (osc(curve([(0, f), (0.035, f * 1.75), (0.12, f * 1.9)], 0.12), 0.12) * decay(np.ones(secs(0.12)), 32), 0, 0.8), (click(0.01, 5000, 3), 0, 0.12)), 2.2, 0.5) for f in (720, 910, 1130)]
@sfx(0.9, 4.0, db=-20, kbps=96)
def thunder(): x = [load(M + 'rain/thunder.mp3', 2, a, d) for a, d in ((8, 9), (34, 9))]; return [env(lo(q, 1800), 0.4, 3.0) for q in x]
@sfx(0.8, 4.0, db=-25, kbps=72)
def far_thunder(): return [env(lo(load(M + 'rain/thunder.mp3', 1, a, 8), 240), 1.2, 3.0) for a in (20, 48)]
@sfx(0.8, 3.0, db=-24, kbps=72)
def gust(): return [env(load(M + 'nature/howling-wind.mp3', 1, a, 5), 1.4, 2.0) for a in (6, 22)]
@sfx(0.7, 2.4, db=-27)
def paper_far(): return room(lo(env(load(M + 'things/paper.mp3', 1, 10.5, 1.1), 0.1, 0.3), 2200), 1.0, 0.4)
def main():
    p = f'{ROOT}/src/data/audio.json'; old = json.load(open(p)).get('sounds', {}); want = sys.argv[1:] or list(S); man = {k: v for k, v in old.items() if k in S}
    for n in want:
        f, o, db, kb = S[n]; x = f(); xs = x if isinstance(x, list) else [x]; fs = []
        for i, q in enumerate(xs): q = np.asarray(q); fs.append(write(f'sfx/{n}{i + 1 if len(xs) > 1 else ""}', q if o['loop'] else env(q, 0.0008, 0.02), kb, db))
        e = {'f': fs if len(fs) > 1 else fs[0], 'g': o['g']}
        if o['r']: e['r'] = o['r']
        if o['bus']: e['bus'] = o['bus']
        if o['loop']: e['loop'] = True
        man[n] = e; print(n, ' '.join(f'{len(q) / SR:.2f}s' for q in xs), flush=True)
    json.dump({'sounds': {k: man[k] for k in S if k in man}}, open(p, 'w'), indent=0); print(len(man), 'sounds')
if __name__ == '__main__': main()
