#!/usr/bin/env python3
"""Every spoken line, recorded once with Kokoro-82M (Apache 2.0) and stored as Ogg Opus with the mouth shapes that belong to it.
usage: voices.py --model kokoro-v1.0.onnx --voices voices-v1.0.bin [--only prefix] [--force]
Lines that did not change since the last run are kept. The model is only needed here, the game ships the finished recordings."""
import argparse, hashlib, json, os, re, subprocess, sys, tempfile, time
import numpy as np
import scipy.signal as sg
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = f'{ROOT}/public/assets/audio'
CAST = {  # voice, speed, language, semitones
    'alex': ('am_michael', 0.98, 'en-us', 0), 'amelia': ('af_heart', 0.98, 'en-us', 0), 'eleanor': ('bf_emma', 0.92, 'en-gb', 0), 'daniel': ('am_puck', 1.0, 'en-us', 0), 'arthur': ('bm_george', 0.86, 'en-gb', -1.2),
    'marcus': ('am_onyx', 0.98, 'en-us', 0), 'evelyn': ('af_nova', 1.02, 'en-us', 0), 'clara': ('af_bella', 0.9, 'en-us', 0), 'helen': ('bf_isabella', 0.9, 'en-gb', 0), 'thomas': ('bm_lewis', 0.93, 'en-gb', 0)}
DEVICE = {'buzzer': 'intercom', 'intercom_notice': 'intercom', 'helen_phone': 'phone', 'evelyn_call': 'phone', 'tape1': 'radio', 'tape2': 'radio', 'tape3': 'radio', 'thirteen_c5': 'radio', 'playback': 'tape', 'clara_choices': 'wall', 'helen_echo': 'chamber', 'helen_echo2': 'chamber', 'helen_final': 'chamber', 'helen_f2': 'chamber'}
MOOD = {'nervous': 1.05, 'sad': 0.93, 'think': 0.95, 'warm': 0.98}
WHO = {'alex': {'name': 'Alex', 'fullName': 'Alex Morgan', 'subjectPronoun': 'he', 'objectPronoun': 'him', 'possessivePronoun': 'his'}, 'amelia': {'name': 'Amelia', 'fullName': 'Amelia Morgan', 'subjectPronoun': 'she', 'objectPronoun': 'her', 'possessivePronoun': 'her'}}
VIS = {}
for v, s in {'PP': 'pbm', 'FF': 'fv', 'DD': 'tdnlɾkɡgŋθðʔ', 'CH': 'ʃʒʧʤ', 'SS': 'sz', 'aa': 'aæɑʌɐɒAIW', 'E_': 'eɛəɜɚᵊ', 'I_': 'iɪjᵻ', 'O_': 'oɔOYQ', 'U_': 'uʊwɹrh'}.items():
    for c in s: VIS[c] = v
def fill(t, who): return re.sub(r'\{(\w+)\}', lambda m: WHO[who].get(m[1], m[0]), t)
def lines():
    d = json.load(open(f'{ROOT}/src/data/dialogues.json'))
    for q in d.values():
        for n in q['nodes']:
            base = f"{q['id']}.{n['id']}"; dv = DEVICE.get(q['id'], ''); sp = n['speaker']; mood = n.get('mood', '')
            if q['id'].startswith('end_') and sp in ('helen',): dv = 'chamber'
            if sp == 'player':
                for w in WHO: yield f'protagonists/{w}/{base}', fill(n['text'], w), w, mood, dv
            elif '{' in n['text']:
                for w in WHO: yield f'voice/{base}.{w}', fill(n['text'], w), sp, mood, dv
            else: yield f'voice/{base}', n['text'], sp, mood, dv
            for k, r in enumerate(n.get('responses', [])):
                for w in WHO: yield f'protagonists/{w}/{base}.r{k}', fill(r['text'], w), w, '', ''
SR = 24000
def band(x, lo, hi, order=2): return sg.sosfilt(sg.butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)
def rms(x):
    f = 480; n = len(x) // f
    if not n: return 1e-6
    e = np.sqrt((x[:n * f].reshape(n, f) ** 2).mean(1)); e = e[e > e.max() * 0.12]; return float(np.sqrt((e ** 2).mean()))
def reverb(x, sec, wet, lo=250, hi=3800, seed=3):
    r = np.random.default_rng(seed); n = int(sec * SR); ir = r.standard_normal(n) * np.exp(-np.linspace(0, 6.5, n)); ir = band(ir, lo, hi); ir /= np.sqrt((ir ** 2).sum()); y = np.concatenate([x, np.zeros(int(n * 0.6))]); return y + wet * sg.fftconvolve(y, ir)[:len(y)]
def treat(x, dv, seed):
    r = np.random.default_rng(seed); nz = lambda n: r.standard_normal(n)
    if dv in ('intercom', 'phone'):
        y = band(x / (rms(x) * 6), *((380, 3300) if dv == 'intercom' else (300, 3500)), 3); y = np.tanh(y * (5 if dv == 'intercom' else 3.4)); y = band(y, 330, 3600); return y + band(nz(len(y)), 500, 3000) * 0.012
    if dv == 'radio':
        y = band(x / (rms(x) * 6), 260, 3100, 3); y = np.tanh(y * 4.2); t = np.arange(len(y)) / SR; f = 1 - 0.22 * np.clip(np.sin(t * 1.9 + seed) * np.sin(t * 0.73), 0, 1); return band(y * f, 240, 3300) + band(nz(len(y)), 400, 3600) * 0.03 * (1.6 - f)
    if dv == 'tape':
        t = np.arange(len(x)) / SR; w = t + 0.00055 * np.sin(t * 2 * np.pi * 0.9) + 0.00009 * np.sin(t * 2 * np.pi * 8.3); y = np.interp(w, t, x); y = np.tanh(band(y / (rms(y) * 6), 140, 5200) * 2.6); y = reverb(y, 0.7, 0.18); return y + band(nz(len(y)), 900, 7000) * 0.012
    if dv == 'wall': y = sg.sosfilt(sg.butter(2, 1500, 'low', fs=SR, output='sos'), x); return reverb(y, 1.1, 0.4, 150, 1800)
    if dv == 'chamber': return reverb(x, 1.9, 0.26, 220, 4200)
    return x
def main():
    a = argparse.ArgumentParser(); a.add_argument('--model'); a.add_argument('--voices'); a.add_argument('--only', default=''); a.add_argument('--force', action='store_true'); a.add_argument('--limit', type=int, default=0); o = a.parse_args()
    import onnx, onnxruntime as rt
    from kokoro_onnx import Kokoro
    timed = os.path.join(tempfile.gettempdir(), 'kokoro-timed.onnx')
    if not os.path.exists(timed):  # expose the length of every phoneme, which the published graph keeps to itself
        m = onnx.load(o.model); m.graph.output.append(onnx.helper.make_tensor_value_info('/encoder/Clip_output_0', onnx.TensorProto.FLOAT, None)); onnx.save(m, timed)
    so = rt.SessionOptions(); so.intra_op_num_threads = 2; k = Kokoro.from_session(rt.InferenceSession(timed, so, providers=['CPUExecutionProvider']), o.voices)
    ix = f'{OUT}/voice/index.json'; cache = f'{ROOT}/tools/assets/voices.cache.json'; os.makedirs(f'{OUT}/voice', exist_ok=True)
    index = json.load(open(ix)) if os.path.exists(ix) else {}; done = json.load(open(cache)) if os.path.exists(cache) else {}; todo = list(lines()); keys = {t[0] for t in todo}; t0 = time.time(); total = 0.0; made = 0
    def save(): json.dump({q: index[q] for q in sorted(index) if q in keys}, open(ix, 'w'), separators=(',', ':'), ensure_ascii=False); json.dump({q: done[q] for q in sorted(done) if q in keys}, open(cache, 'w'), indent=0)
    for i, (key, text, who, mood, dv) in enumerate(todo):
        voice, speed, lang, semi = CAST[who]; spoken = text.replace('PALISADE', 'Palisade').replace('B3', 'B three').replace('LED ', 'L.E.D. ').replace('Okafor', 'Okah-for'); speed *= MOOD.get(mood, 1); h = hashlib.sha1(json.dumps([spoken, voice, round(speed, 3), lang, semi, dv, 5]).encode()).hexdigest()[:12]
        if o.only and not key.split('/', 1)[1].startswith(o.only) and not key.startswith(o.only): continue
        if not o.force and done.get(key) == h and os.path.exists(f'{OUT}/{key}.ogg') and key in index: continue
        ph = ' '.join(k.tokenizer.phonemize(spoken, lang).split()); tok = k.tokenizer.tokenize(ph); st = k.get_voice_style(voice); parts, vis, off = [], [], 0.0
        chunks = [ph] if len(tok) <= 380 else [c.strip() for c in re.split(r'(?<=[.!?]) ', ph) if c.strip()]
        for c in chunks:
            chars = [q for q in c if q in k.tokenizer.vocab]; tk = [k.tokenizer.vocab[q] for q in chars]; audio, dur = k.sess.run(None, {'tokens': np.array([[0, *tk, 0]], np.int64), 'style': np.asarray(st[min(len(tk), len(st)) - 1], np.float32), 'speed': np.array([speed], np.float32)}); audio = audio.ravel().astype(np.float64); dur = np.asarray(dur).ravel(); fr = len(audio) / dur.sum() / SR; t = off + dur[0] * fr
            for q, dd in zip(chars, dur[1:-1]): vis.append((t, VIS.get(q, '__' if q in ' .,!?;:—…' else None))); t += dd * fr
            vis.append((t, '__')); parts.append(audio); off += len(audio) / SR
        x = np.concatenate(parts); e = np.abs(x); th = e.max() * 0.012; nzx = np.nonzero(e > th)[0]; s0 = max(0, nzx[0] - int(0.03 * SR)); s1 = min(len(x), nzx[-1] + int(0.09 * SR)); x = x[s0:s1]; cut = s0 / SR; rate = 1.0
        if semi: rate = 2 ** (semi / 12); n = int(len(x) / rate); x = np.interp(np.arange(n) * rate, np.arange(len(x)), x)
        x = sg.sosfilt(sg.butter(2, 70, 'high', fs=SR, output='sos'), x); x = treat(x, dv, i); x *= 0.105 / max(rms(x), 1e-5); pk = np.abs(x).max()
        if pk > 0.89: x = np.where(np.abs(x) > 0.6, np.sign(x) * (0.6 + 0.29 * np.tanh((np.abs(x) - 0.6) / 0.29)), x)
        f = int(0.012 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); packed, last, lv = '', 0.0, None
        for t, v in vis:
            if v is None or v == lv: continue
            t = max(0.0, (t - cut) / rate); d = round((t - last) * 100); packed += f'{v}{max(0, d)}'; last += max(0, d) / 100; lv = v
        p = f'{OUT}/{key}.ogg'; os.makedirs(os.path.dirname(p), exist_ok=True); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', '36k', '-application', 'voip', p], input=x.astype(np.float32).tobytes(), check=True)
        index[key] = [round(len(x) / SR, 2), packed]; done[key] = h; total += len(x) / SR; made += 1
        if made % 10 == 0: save(); print(f'{i + 1}/{len(todo)} made {made} {total:.0f}s audio in {time.time() - t0:.0f}s', flush=True)
        if o.limit and made >= o.limit: break
    save(); print(f'{made} lines, {total:.0f}s of speech, {time.time() - t0:.0f}s, {len(index)} in the index')
if __name__ == '__main__': main()
