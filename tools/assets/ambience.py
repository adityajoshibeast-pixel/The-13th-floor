#!/usr/bin/env python3
"""One seamless stereo bed per kind of room. Field recordings (Moodist, Blanket) under filters, plus synthesised hum, air and machinery.
usage: ambience.py [name ...]"""
import sys
from dsp import *
import sfx
M = 'gh_moodist/public/sounds/'; B = 'gh_blanket/data/resources/sounds/'
def st(x, d=0.011): n = secs(d); return np.stack([x, np.concatenate([x[n:], x[:n]])], 1) if x.ndim == 1 else x
def bed(path, t, a=0.0, ch=2):
    """a recording stretched to any length by cross-fading copies of itself"""
    x = load(path, ch, a); f = min(secs(2.5), len(x) // 4); y = loopable(x, f / SR); n = int(np.ceil(secs(t) / len(y))); y = np.concatenate([y] * n)[:secs(t)]; return y / (np.sqrt((y ** 2).mean()) + 1e-9)
def tone(t, seed, a=60, b=420): x = np.stack([pink(t, seed), pink(t, seed + 50)], 1); y = bp(x, a, b); return y / np.sqrt((y ** 2).mean())
def air(t, seed, a=700, b=5200): x = np.stack([noise(t, seed), noise(t, seed + 50)], 1); y = bp(x, a, b, 1); return y / np.sqrt((y ** 2).mean())
def hum(t, f=100.0, parts=((1, 1), (2, 0.45), (3, 0.3), (5, 0.12)), seed=0): r = np.random.default_rng(seed); x = sum(g * np.sin(2 * np.pi * round(f * k * t) / t * T(t) + r.random() * 6) for k, g in parts); return st(x * (1 + 0.06 * np.sin(2 * np.pi * T(t) * 3 / t)), 0.0017)
def lfo(t, n, lo_, hi_, ph=0.0): return (lo_ + (hi_ - lo_) * (0.5 + 0.5 * np.sin(2 * np.pi * n * T(t) / t + ph)))[:, None]
def spots(t, items, seed, n, g=(0.3, 1.0), room_=None):
    """scattered details, panned, never on the seam"""
    r = np.random.default_rng(seed); out = np.zeros((secs(t), 2))
    for i in range(n):
        x = items[i % len(items)]; x = x if x.ndim == 1 else x.mean(1); at = secs(1 + (t - 2 - len(x) / SR) * (i + 0.2 + 0.6 * r.random()) / n); p = r.random(); k = g[0] + (g[1] - g[0]) * r.random(); q = min(len(x), len(out) - at); out[at:at + q, 0] += x[:q] * k * np.cos(p * 1.57); out[at:at + q, 1] += x[:q] * k * np.sin(p * 1.57)
    return room(out, room_, 0.8, tail=0)[:len(out)] if room_ else out
def ticks(t, per, f, seed, pan, g=1.0):
    n = round(t / per); per = t / n; a = mix(0.1, (sfx.click(0.02, f, seed), 0, 0.7), (modal([f * 0.55, f * 1.2], [1, 0.4], [80, 100], 0.08, seed), 0, 0.5)); x = np.zeros(secs(t) + secs(0.2))
    for i in range(n): s = secs(i * per); x[s:s + len(a)] += a * (1 if i % 2 else 0.72) * g
    x = x[:secs(t)]; return np.stack([x * np.cos(pan * 1.57), x * np.sin(pan * 1.57)], 1)
A = {}
def amb(db, t=44):
    def d(f): A[f.__name__.rstrip('_')] = (f, db, t); return f
    return d
@amb(-34, 30)
def lift(t): return hum(t, 49, ((1, 1), (2, 0.5), (3, 0.2))) * 0.6 + tone(t, 1, 60, 320) * 0.5 + air(t, 2) * 0.12 + hum(t, 120, ((1, 0.2), (2, 0.12), (8, 0.012)))
@amb(-24, 60)
def rain(t): return bed(B + 'rain.ogg', t, 4) * 0.8 + bed(M + 'rain/light-rain.mp3', t, 10) * 0.35 + lo(bed(M + 'urban/road.mp3', t), 420) * 0.35 + spots(t, [load(M + 'nature/droplets.mp3', 1, a, 1.0) * 2 for a in (3, 9, 17)], 3, 12, (0.1, 0.3))
@amb(-32, 60)
def lobby(t): return lo(bed(M + 'rain/rain-on-window.mp3', t), 900) * 0.7 + tone(t, 5, 50, 260) * 0.7 + hum(t, 100, ((1, 0.12), (2, 0.1), (3, 0.04))) + ticks(t, 1.0, 1900, 3, 0.7, 0.9)
@amb(-33)
def office(t): return bp(bed(M + 'things/ceiling-fan.mp3', t, 0, 1)[:, None] * np.ones((1, 2)), 90, 1800) * 0.6 + tone(t, 7, 90, 700) * 0.45 + hum(t, 100, ((1, 0.2), (2, 0.2), (4, 0.06))) + st(np.sin(2 * np.pi * 15625 * T(t))) * 0.004 + lo(bed(M + 'rain/rain-on-window.mp3', t), 500) * 0.25
@amb(-37)
def corridor(t): return tone(t, 11, 55, 300) * 0.8 * lfo(t, 3, 0.8, 1.1) + hum(t, 100, ((1, 0.16), (2, 0.14), (3, 0.05), (6, 0.015))) + air(t, 12, 500, 2600) * 0.14 + lo(bed(M + 'rain/rain-on-window.mp3', t, 5), 380) * 0.35
@amb(-31, 60)
def apartment(t): return lo(bed(M + 'rain/rain-on-window.mp3', t), 2600) * 0.75 + tone(t, 14, 50, 240) * 0.45 + hum(t, 50, ((1, 0.18), (2, 0.16), (3, 0.05))) * lfo(t, 1, 0.3, 1.0) + lo(bed(M + 'nature/wind.mp3', t, 8), 300) * 0.2
@amb(-31, 36)
def clocks(t): return tone(t, 17, 60, 300) * 0.35 + ticks(t, 0.5, 2700, 1, 0.15, 1.4) + ticks(t, 0.571, 2100, 2, 0.8, 1.2) + ticks(t, 0.75, 1500, 3, 0.45, 1.5) + ticks(t, 0.4615, 3300, 4, 0.95, 0.9) + ticks(t, 1.0, 1100, 5, 0.3, 1.3) + st(bp(noise(t, 18), 800, 2400)) * 0.02
@amb(-33)
def stairwell(t): return bp(bed(M + 'nature/howling-wind.mp3', t, 2), 80, 700) * 0.6 * lfo(t, 2, 0.6, 1.1) + tone(t, 21, 35, 160) * 0.8 + spots(t, [sfx.drip()[i] * 0.8 for i in range(3)], 22, 7, (0.4, 1.0), 3.2)
@amb(-36)
def mirrors(t): g = sum(np.repeat(pad(sfx.glass(n, 12), 14)[:, None], 2, 1) * 0 for n in ()) if False else np.zeros((secs(t), 2)); L = [sfx.glass(n, 9) for n in ('D5', 'A5', 'E6', 'C#5')]; return tone(t, 25, 70, 420) * 0.35 + spots(t, L, 26, 9, (0.5, 1.0), 3.0) * 1.6 + air(t, 27, 3000, 9000) * 0.08 + g
@amb(-32, 60)
def corridor13(t):
    w = lo(bp(np.tile(sfx.radio_music(), 8)[:secs(t)], 180, 900), 700); w = np.interp(T(t) * 0.94 % (t - 1), T(t), w); far = room(st(norm(w)), 3.0, 1.2, tail=0)[:secs(t)] * lfo(t, 1, 0.0, 1.0, -1.57); return tone(t, 31, 38, 190) * 1.0 + hum(t, 50, ((1, 0.5), (2, 0.24), (3, 0.16), (7, 0.02))) * lfo(t, 5, 0.75, 1.05) + far * 0.55 + air(t, 32, 400, 1500) * 0.10
@amb(-32, 60)
def altered(t): return lo(bed(M + 'things/vinyl-effect.mp3', t), 4200) * 0.16 + tone(t, 34, 45, 210) * 0.7 + lo(bed(M + 'rain/rain-on-window.mp3', t), 900)[::-1] * 0.5 + hum(t, 50, ((1, 0.3), (2, 0.2), (3, 0.12))) + ticks(t, 1.111, 1700, 9, 0.4, 0.7)
@amb(-30)
def basement(t): return lo(bed(M + 'transport/submarine.mp3', t), 420) * 0.55 + tone(t, 41, 40, 240) * 0.8 + bp(bed(M + 'things/boiling-water.mp3', t), 60, 420) * 0.35 + spots(t, sfx.drip() + [q * 0.5 for q in sfx.pipe()], 42, 8, (0.25, 0.8), 1.9)
@amb(-29)
def laundry(t): return bed(M + 'places/laundry-room.mp3', t) * 0.6 + lo(np.repeat(bed(M + 'things/dryer.mp3', t, 0, 1)[:, None], 2, 1), 1400) * 0.4 + tone(t, 44, 60, 400) * 0.3
@amb(-32)
def workshop(t): return hum(t, 100, ((0.5, 0.3), (1, 0.5), (2, 0.3), (3, 0.14))) + tone(t, 47, 70, 500) * 0.55 + bp(np.repeat(bed(M + 'things/ceiling-fan.mp3', t, 0, 1)[:, None], 2, 1), 80, 900) * 0.3 + spots(t, [sfx.relay()[0] * 0.5, sfx.settle()[1] * 0.4], 48, 5, (0.2, 0.5), 0.9)
@amb(-29)
def electrical(t): r = np.abs(lo(noise(t, 52), 9)); c = hi(noise(t, 51), 2600) * (r / r.max()) ** 6; return hum(t, 50, ((1, 0.5), (2, 1.0), (4, 0.5), (6, 0.35), (10, 0.1), (14, 0.05))) + tone(t, 53, 60, 300) * 0.35 + st(c) * 1.6
@amb(-38)
def archive(t): return tone(t, 55, 80, 520) * 0.6 + air(t, 56, 900, 4200) * 0.2 + hum(t, 100, ((1, 0.12), (2, 0.14), (12, 0.02))) + spots(t, [sfx.paper_far() * 0.6, sfx.settle()[0] * 0.5], 57, 4, (0.2, 0.6))
@amb(-25, 60)
def roof(t): return bed(M + 'nature/howling-wind.mp3', t) * 0.6 * lfo(t, 3, 0.7, 1.15) + bed(M + 'rain/rain-on-tent.mp3', t) * 0.45 + lo(bed(M + 'urban/traffic.mp3', t), 300) * 0.35 + bed(B + 'wind.ogg', t) * 0.2
@amb(-32)
def lab(t): return bp(bed(M + 'places/laboratory.mp3', t), 60, 2400) * 0.35 + tone(t, 61, 45, 260) * 0.9 + hum(t, 60, ((1, 0.4), (2, 0.3), (3, 0.16), (5, 0.06))) + air(t, 62, 600, 3000) * 0.18 + spots(t, [q * 0.5 for q in sfx.relay()], 63, 6, (0.2, 0.6), 1.4)
@amb(-29)
def data(t): return lo(bed(M + 'things/slide-projector.mp3', t, 20), 1500) * 0.3 + tone(t, 65, 90, 900) * 0.7 + hum(t, 120, ((0.5, 0.3), (1, 0.45), (2, 0.25), (4, 0.10))) + air(t, 66, 1200, 5200) * 0.2 + spots(t, [q * 0.6 for q in sfx.relay()] + [sfx.tape_start() * 0.4], 67, 11, (0.15, 0.6), 0.8)
@amb(-29, 60)
def chamber(t): x = hum(t, 36.7, ((1, 1), (1.5, 0.45), (2, 0.5), (3, 0.24))) * lfo(t, 4, 0.6, 1.1) + tone(t, 71, 30, 140) * 0.9; L = [sfx.glass(n, 10) for n in ('C5', 'G5', 'D6')]; return x + spots(t, L, 72, 8, (0.4, 0.8), 3.8) * 0.9 + lo(bed(M + 'things/singing-bowl.mp3', t), 600) * 0.4 + bp(bed(M + 'nature/howling-wind.mp3', t), 120, 500) * 0.2
@amb(-29, 60)
def final(t):
    r = room(lo(st(norm(np.tile(sfx.radio_music(), 8)[:secs(t)])), 800), 3.4, 1.2, tail=0)[:secs(t)]; return lo(bed(M + 'rain/rain-on-window.mp3', t), 1100) * 0.35 * lfo(t, 2, 0.2, 1) + tone(t, 75, 32, 170) * 0.8 + hum(t, 43.65, ((1, 0.8), (1.5, 0.3), (2, 0.35), (3, 0.14))) * lfo(t, 3, 0.7, 1.1) + ticks(t, 1.0, 1500, 7, 0.5, 0.6) + r * 0.35 * lfo(t, 1, 0.1, 1) + spots(t, [sfx.glass(n, 9) for n in ('G4', 'C5', 'E5', 'D5')], 76, 8, (0.4, 0.8), 3.4) * 0.8
def tame(x, k=2.6):
    """pull down the odd bump in a field recording so that a bed never jumps out"""
    e = np.abs(x).max(1); n = secs(0.05); m = len(e) // n; q = e[:m * n].reshape(m, n).max(1); lim = np.median(q) * k; g = np.minimum(1, lim / np.maximum(q, 1e-9)); g = np.minimum(g, np.minimum(np.roll(g, 1), np.roll(g, -1))); return x * np.interp(np.arange(len(x)), (np.arange(m) + 0.5) * n, g)[:, None]
def main():
    for n in sys.argv[1:] or list(A):
        f, db, t = A[n]; x = loopable(tame(f(t + 2)), 2.0); x = hi(x, 24); q = 10 ** (db / 20) / np.sqrt((x ** 2).mean()); x *= q; m = np.abs(x).max(); x = np.tanh(x / 0.9) * 0.9 if m > 0.9 else x; write(f'amb/{n}', x, 88); print(n, f'{len(x) / SR:.1f}s peak {m:.2f}', flush=True)
if __name__ == '__main__': main()
