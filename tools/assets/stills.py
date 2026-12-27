#!/usr/bin/env python3
"""Turns the raw stills into what they are in the story: security camera pictures, a faded print from 1983, a new one from 2026, instant photographs and save-slot portraits.
usage: stills.py <raw dir>"""
import os, sys, tempfile
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); RAW = sys.argv[1]; TEX = f'{ROOT}/public/assets/textures'
CAM = {'1': 'CAM 1  STREET', '2': 'CAM 2  LOBBY', '3': 'CAM 3  LIFT', '4': 'CAM 4  FLOOR 12', '5': 'CAM 3  LIFT', '6': 'CAM 6  BASEMENT'}
import glob
F = sorted(glob.glob(f'{ROOT}/node_modules/@fontsource/share-tech-mono/files/*latin-400-normal.woff2')); FONT = os.path.join(tempfile.gettempdir(), 'stm.ttf')
if F and not os.path.exists(FONT):
    from fontTools.ttLib import TTFont
    f = TTFont(F[0]); f.flavor = None; f.save(FONT)
def rd(n): p = f'{RAW}/{n}.png'; return cv2.imread(p) if os.path.exists(p) else None
def barrel(im, k=0.16):
    h, w = im.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); u, v = (x - w / 2) / (w / 2), (y - h / 2) / (w / 2); r = u * u + v * v; f = (1 + k * r) / (1 + k * 0.55); return cv2.remap(im, u * f * w / 2 + w / 2, v * f * w / 2 + h / 2, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def vig(h, w, a): y, x = np.mgrid[0:h, 0:w].astype(np.float32); r = ((x / w - 0.5) ** 2 + (y / h - 0.5) ** 2) * 2; return (1 - a * r ** 1.2)[..., None]
def cctv(im, label=None, seed=1, size=(640, 400), clean=False):
    r = np.random.default_rng(seed); im = cv2.resize(barrel(im), size, interpolation=cv2.INTER_AREA); g = im.astype(np.float32) / 255; l = (g @ np.array([0.114, 0.587, 0.299], np.float32))[..., None]; g = l * 0.84 + g * 0.16; g = np.clip((g - 0.03) * 1.25, 0, 1) ** 0.82; g = g * np.array([0.93, 1.02, 0.95], np.float32); g = cv2.GaussianBlur(g, (0, 0), 0.7)
    if not clean: n = cv2.GaussianBlur(r.standard_normal(g.shape[:2]).astype(np.float32), (0, 0), 0.6)[..., None] * 0.075; g += n; g[::2] *= 0.93; k = int(size[1] * (0.2 + 0.6 * r.random())); g[k:k + 3] += 0.10; g[k:k + 26, 3:] = g[k:k + 26, :-3]
    g = np.clip(g * vig(size[1], size[0], 0.75), 0, 1); out = Image.fromarray(cv2.cvtColor((g * 255).astype(np.uint8), cv2.COLOR_BGR2RGB))
    if label: d = ImageDraw.Draw(out); f = ImageFont.truetype(FONT, 23); [d.text((x + 1.5, y + 1.5), t, font=f, fill=(0, 0, 0)) or d.text((x, y), t, font=f, fill=(226, 236, 226)) for x, y, t in ((18, 14, label), (size[0] - 150, size[1] - 40, '--:--:--'), (18, size[1] - 40, '14-11-26'))]
    return out
def save(im, rel, q=84): p = f'{TEX}/{rel}.webp'; os.makedirs(os.path.dirname(p), exist_ok=True); im.save(p, quality=q, method=6); print(rel, im.size, os.path.getsize(p) // 1024, 'kB')
def grade(im, size, tint, lift, sat_, con, grain, seed, soft=0.0, vg=0.35):
    h, w = im.shape[:2]; ar = size[0] / size[1]
    if w / h > ar: k = int(h * ar); im = im[:, (w - k) // 2:(w + k) // 2]
    else: k = int(w / ar); im = im[(h - k) // 2:(h + k) // 2]
    g = cv2.resize(im, size, interpolation=cv2.INTER_AREA).astype(np.float32) / 255; g = cv2.GaussianBlur(g, (0, 0), soft) if soft else g; l = (g @ np.array([0.114, 0.587, 0.299], np.float32))[..., None]; g = l + (g - l) * sat_; g = lift + (1 - lift) * np.clip((g - 0.5) * con + 0.5, 0, 1); g = g * np.array(tint[::-1], np.float32); r = np.random.default_rng(seed); g += cv2.GaussianBlur(r.standard_normal(g.shape[:2]).astype(np.float32), (0, 0), 0.8)[..., None] * grain; g = np.clip(g * vig(size[1], size[0], vg), 0, 1); return Image.fromarray(cv2.cvtColor((g * 255).astype(np.uint8), cv2.COLOR_BGR2RGB))
for i in '123456':
    for w in ('alex', 'amelia'):
        im = rd(f'still{i}.{w}')
        if im is not None: save(cctv(im, CAM[i], int(i) * 7), f'cctv/still{i}.{w}')
for i in '12345':
    im = rd(f'cam{i}')
    if im is not None: save(cctv(im, None, int(i), (480, 300), True), f'cctv/cam{i}', 78)
for n, a in {'lobby83': ((1.03, 0.965, 0.80), 0.085, 0.68, 0.96, 0.034, 3, 0.7, 0.45), 'lobby26': ((1.0, 1.0, 1.0), 0.015, 1.02, 1.05, 0.018, 4, 0.0, 0.2)}.items():
    im = rd(n)
    if im is not None: save(grade(im, (1200, 750), *a), f'photos/{n}', 88)
for n, sz in {'clarawall': (900, 640), 'copy': (900, 640), 'skyline': (900, 640)}.items():
    im = rd(n)
    if im is not None: save(grade(im, sz, (1.04, 1.0, 0.90), 0.05, 0.86, 1.06, 0.035, 9, 0.4, 0.5), f'photos/{n}', 84)
for w in ('alex', 'amelia'):
    im = rd(f'portrait.{w}')
    if im is not None: save(grade(im, (320, 320), (1, 1, 1), 0.01, 1.0, 1.04, 0.012, 5, 0, 0.45), f'portraits/{w}', 88)
