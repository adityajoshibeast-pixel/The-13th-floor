"""Small sound workshop shared by sfx.py, ambience.py and music.py: loading, filters, rooms, envelopes, layering and export."""
import os, subprocess, functools
import numpy as np
import scipy.signal as sg
SR = 48000; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = f'{ROOT}/public/assets/audio'; DL = os.environ.get('T13_SOURCES', f'{ROOT}/sources')
def secs(t): return int(round(t * SR))
@functools.lru_cache(maxsize=400)
def _load(path, ch):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; a = np.frombuffer(r, np.float32).astype(np.float64); return a if ch == 1 else a.reshape(-1, 2)
def load(path, ch=1, a=0.0, d=None):
    x = _load(path if path.startswith('/') else f'{DL}/{path}', ch); s = secs(a); return x[s:s + secs(d)].copy() if d else x[s:].copy()
def filt(x, kind, f, order=2): return sg.sosfilt(sg.butter(order, f, {'lo': 'low', 'hi': 'high', 'bp': 'band'}[kind], fs=SR, output='sos'), x, axis=0)
def lo(x, f, o=2): return filt(x, 'lo', f, o)
def hi(x, f, o=2): return filt(x, 'hi', f, o)
def bp(x, a, b, o=2): return filt(x, 'bp', [a, b], o)
def noise(t, seed=0, ch=1): r = np.random.default_rng(seed); return r.standard_normal(secs(t)) if ch == 1 else r.standard_normal((secs(t), 2))
def brown(t, seed=0): x = np.cumsum(noise(t, seed)); x = hi(x, 18); return x / np.abs(x).max()
def pink(t, seed=0): n = secs(t); f = np.fft.rfftfreq(n, 1 / SR); s = np.fft.rfft(noise(t, seed)); s[1:] /= np.sqrt(f[1:]); s[0] = 0; x = np.fft.irfft(s, n); return x / np.abs(x).max()
def T(t): return np.arange(secs(t)) / SR
def osc(f, t, kind='sin', ph=0.0):
    f = np.broadcast_to(np.asarray(f, float), (secs(t),)); p = 2 * np.pi * np.cumsum(f) / SR + ph; return np.sin(p) if kind == 'sin' else sg.sawtooth(p) if kind == 'saw' else sg.square(p) if kind == 'sq' else sg.sawtooth(p, 0.5)
def env(x, a=0.005, r=0.05):
    x = x.copy(); n = len(x); i, j = min(n, secs(a)), min(n, secs(r)); s = (lambda q: q[:, None]) if x.ndim == 2 else (lambda q: q)
    if i: x[:i] *= s(np.sin(np.linspace(0, np.pi / 2, i)) ** 2)
    if j: x[-j:] *= s(np.cos(np.linspace(0, np.pi / 2, j)) ** 2)
    return x
def decay(x, k): d = np.exp(-k * np.arange(len(x)) / SR); return x * (d[:, None] if x.ndim == 2 else d)
def curve(pts, t): a = np.array(pts, float); return np.interp(T(t), a[:, 0], a[:, 1])
def pitch(x, semis):
    r = 2 ** (semis / 12); n = int(len(x) / r); i = np.arange(n) * r
    if x.ndim == 2: return np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
    return np.interp(i, np.arange(len(x)), x)
def pad(x, t): n = secs(t); return np.concatenate([x, np.zeros((n - len(x),) + x.shape[1:])]) if len(x) < n else x[:n]
def norm(x, pk=0.9): m = np.abs(x).max(); return x * (pk / m) if m > 0 else x
def mix(t, *layers):
    """layers are (sound, start seconds, gain)"""
    st = any(l[0].ndim == 2 for l in layers); out = np.zeros((secs(t), 2) if st else secs(t))
    for l in layers:
        x, at, g = l if len(l) == 3 else (l[0], l[1] if len(l) > 1 else 0.0, 1.0); s = max(0, secs(at))
        if s >= len(out): continue
        x = x[:len(out) - s]; x = np.repeat(x[:, None], 2, 1) if st and x.ndim == 1 else x; out[s:s + len(x)] += x * g
    return out
def ir(sec, bright=4500, low=160, seed=1, pre=0.012, ch=1):
    n = secs(sec); r = np.random.default_rng(seed); x = r.standard_normal((n, ch)) * np.exp(-np.linspace(0, 6.9, n))[:, None]; k = np.linspace(0, 1, n)[:, None]; a = lo(x, bright); b = lo(x, max(400, bright * 0.25)); y = a * (1 - k) + b * k; y = hi(y, low); y /= np.sqrt((y ** 2).sum(0)); y = np.concatenate([np.zeros((secs(pre), ch)), y]); return y[:, 0] if ch == 1 else y
def room(x, sec=0.8, wet=0.3, tail=None, stereo=False, **k):
    tail = sec * 0.8 if tail is None else tail; c = 2 if (stereo or x.ndim == 2) else 1; h = ir(sec, ch=c, **k); y = np.concatenate([x, np.zeros((secs(tail),) + x.shape[1:])])
    if c == 1: return y + wet * sg.fftconvolve(y, h)[:len(y)]
    y2 = y if y.ndim == 2 else np.repeat(y[:, None], 2, 1); return y2 + wet * np.stack([sg.fftconvolve(y2[:, i], h[:, i])[:len(y2)] for i in (0, 1)], 1)
def sat(x, k=2.0): return np.tanh(x * k) / np.tanh(k)
def loopable(x, x_s=1.0):
    """cross-fade the end into the beginning so it repeats without a seam"""
    n = secs(x_s); f = np.sin(np.linspace(0, np.pi / 2, n)); g = np.cos(np.linspace(0, np.pi / 2, n)); f, g = (f[:, None], g[:, None]) if x.ndim == 2 else (f, g); y = x[:-n].copy(); y[:n] = x[:n] * f + x[-n:] * g; return y
def modal(freqs, amps, decays, t, seed=0): r = np.random.default_rng(seed); s = np.zeros(secs(t)); tt = T(t); return sum((a * np.sin(2 * np.pi * f * tt + r.random() * 6.28) * np.exp(-d * tt) for f, a, d in zip(freqs, amps, decays)), s)
def loud(x, db): e = x if x.ndim == 1 else x.mean(1); f = secs(0.05); n = max(1, len(e) // f); q = (pad(e, n * 0.05)[:n * f].reshape(n, f) ** 2).mean(1); q = q[q > q.max() * 0.02]; r = np.sqrt(q.mean()); y = x * (10 ** (db / 20) / max(r, 1e-9)); m = np.abs(y).max(); return y if m < 0.93 else np.where(np.abs(y) > 0.7, np.sign(y) * (0.7 + 0.23 * np.tanh((np.abs(y) - 0.7) / 0.23)), y)
def write(name, x, kbps=None, db=None):
    if db is not None: x = loud(x, db)
    p = f'{OUT}/{name}.ogg'; os.makedirs(os.path.dirname(p), exist_ok=True); ch = 1 if x.ndim == 1 else 2; kbps = kbps or (64 if ch == 1 else 96); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'libopus', '-b:a', f'{kbps}k', p], input=np.clip(x, -1, 1).astype(np.float32).tobytes(), check=True); return f'{name}.ogg'
