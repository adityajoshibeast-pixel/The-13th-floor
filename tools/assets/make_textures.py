"""Procedural, tileable PBR texture sets (original work). numpy + scipy. usage: make_textures.py <out> [name...]"""
import sys, os, numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw, ImageFilter, ImageFont
OUT = sys.argv[1]; want = set(sys.argv[2:]); N = 1024
os.makedirs(OUT, exist_ok=True)
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N
def rng(s): return np.random.default_rng(s)
def noise(s, beta=2.0, lo=1, hi=512, ax=1.0, ay=1.0):
    """tileable filtered noise, unit range about 0, std 1"""
    f = np.fft.rfft2(rng(s).standard_normal((N, N)).astype(np.float32))
    ky = np.fft.fftfreq(N)[:, None] * N * ay; kx = np.fft.rfftfreq(N)[None] * N * ax
    k = np.sqrt(kx * kx + ky * ky); k[0, 0] = 1
    w = k ** (-beta / 2) * (k >= lo) * (k <= hi); w[0, 0] = 0
    r = np.fft.irfft2(f * w, s=(N, N)).astype(np.float32); return r / (r.std() + 1e-9)
def warp(a, dx, dy): return ndi.map_coordinates(a, [(yy * N + dy) % N, (xx * N + dx) % N], order=1, mode='grid-wrap').astype(np.float32)
def blur(a, s): return ndi.gaussian_filter(a, s, mode='wrap')
def worley(s, n, k=2):
    p = rng(s).random((n, 2)); q = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    d, i = cKDTree(q).query(np.stack([yy, xx], -1).reshape(-1, 2), k=k); return d.reshape(N, N, k).astype(np.float32), (i.reshape(N, N, k) % n)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): t = t[..., None] if np.ndim(t) == 2 else t; return np.asarray(a, np.float32) * (1 - t) + np.asarray(b, np.float32) * t
def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
def solid(c): return np.ones((N, N, 3), np.float32) * (hexc(c) if isinstance(c, str) else c)
def save(name, col, h=None, rough=0.7, strength=1.0, metal=0.0, ao=None, tile=None, normal=None):
    Image.fromarray((np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}_c.webp', quality=90, method=4)
    if normal is None:
        h = np.zeros((N, N), np.float32) if h is None else h
        gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
        n = np.stack([-gx, gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
        Image.fromarray(((n * .5 + .5) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}_n.webp', quality=92, method=4)
    else: normal.save(f'{OUT}/{name}_n.webp', quality=92, method=4)
    r = np.broadcast_to(np.asarray(rough, np.float32), (N, N)); m = np.broadcast_to(np.asarray(metal, np.float32), (N, N)); a = np.ones((N, N)) if ao is None else ao
    orm = np.stack([a, r, m], -1); Image.fromarray((np.clip(orm, 0, 1) * 255).astype(np.uint8)).resize((N // 2, N // 2), Image.BOX).save(f'{OUT}/{name}_r.webp', quality=88, method=4)
T = {}
def tex(f): T[f.__name__] = f; return f

@tex
def plaster():
    big = noise(1, 3, 1, 12); fine = noise(2, 1.2, 60, 300); h = fine * .5 + noise(3, 1.6, 20, 120) * .5
    c = solid('#e9e7e2') * (1 + big * .012 + fine * .008)[..., None]
    save('plaster', c, h * .5, .86 + big * .02, .35)
@tex
def plaster_old():
    big = noise(4, 3.2, 1, 10); fine = noise(5, 1.3, 40, 300); d, _ = worley(6, 26); wn = noise(8, 2, 2, 40) * 9
    cr = warp(d[..., 1] - d[..., 0], wn, np.roll(wn, 200, 0)); crack = 1 - ss(0.0, .006, cr); crack *= ss(.2, 1.1, noise(9, 2.5, 1, 6))
    st = ss(.3, 1.8, noise(7, 2.6, 1, 60, 1.0, .35)); c = solid('#d9d4c6') * (1 + big * .03 + fine * .012)[..., None]
    c = mix(c, c * hexc('#b9a88a'), st * .55); c = mix(c, c * .45, crack * .8)
    save('plaster_old', c, fine * .5 - crack * 6 + big * .3, .88 - st * .08, .4)
@tex
def paint():
    f = noise(11, 1.4, 30, 260); b = noise(12, 2.2, 2, 40, .35, 3.0)
    save('paint', solid('#f2f1ee') * (1 + b * .008 + f * .006)[..., None], f * .35 + b * .15, .5 + b * .03, .22)
def woodgrain(seed, stretch=9.0, rings=16, knots=2):
    r = rng(seed); u = xx.copy(); dy = noise(seed, 3.0, 1, 7, 5.0, .7) * .011 + noise(seed + 7, 2.4, 3, 30, 6.0, .5) * .0016
    v = (yy + dy) % 1
    for _ in range(knots):
        kx, ky = r.random(2); ddx = (u - kx + .5) % 1 - .5; ddy = (v - ky + .5) % 1 - .5
        v = v + np.sign(ddy) * .016 * np.exp(-((ddx / .09) ** 2 + (ddy / .035) ** 2))
    ph = v * rings + noise(seed + 1, 2.4, 1, 24, 7.0, .5) * .55; saw = ph % 1
    ring = ss(0, .75, saw) * (1 - ss(.86, 1, saw)); fib = noise(seed + 2, .9, 8, 500, stretch, .55); pores = np.clip(noise(seed + 3, .3, 40, 512, 14, .7) - 1.5, 0, 3)
    return ring, fib, pores
@tex
def wood():
    g, f, p = woodgrain(21, rings=34, knots=1); c = mix(hexc('#b48a5e'), hexc('#8f683f'), np.clip(g * .55 + f * .16, 0, 1)); c = c * (1 + f * .045 - p * .16)[..., None]; c *= (1 + noise(24, 3, 1, 5) * .04)[..., None]
    save('wood', c, -p * 1.2 + f * .2, .5 + g * .06 + p * .1, .5)
@tex
def wood_dark():
    g, f, p = woodgrain(31, rings=38, knots=1); c = mix(hexc('#5f3f29'), hexc('#3d271a'), np.clip(g * .55 + f * .18, 0, 1)); c = c * (1 + f * .05 - p * .2)[..., None]; c *= (1 + noise(34, 3, 1, 5) * .05)[..., None]
    save('wood_dark', c, -p * 1.1 + f * .15, .42 + g * .06 + p * .1, .45)
@tex
def planks():
    rows = 8; row = np.floor(yy * rows); off = rng(41).random(rows)[row.astype(int)]; per = 2; x2 = (xx * per + off) % per; idx = (row * 7 + np.floor(x2)).astype(int); r = rng(42); sh = r.random((200, 2)); tone = r.random(200)
    g, f, p = woodgrain(43, rings=64, knots=2); X = (xx + sh[idx % 200, 0]) % 1; Y = (yy + sh[idx % 200, 1]) % 1
    S = lambda a: ndi.map_coordinates(a, [Y * N % N, X * N % N], order=1, mode='grid-wrap')
    G, F, P = S(g), S(f), S(p); t = tone[idx % 200]
    c = mix(hexc('#a07a54'), hexc('#7b5a3c'), np.clip(G * .5 + F * .18, 0, 1)) * (0.82 + .34 * t)[..., None] * (1 + F * .05 - P * .15)[..., None]
    ey = np.minimum(yy * rows % 1, 1 - yy * rows % 1) / rows; ex = np.minimum(x2 % 1, 1 - x2 % 1) / per; e = np.minimum(ex, ey); gap = 1 - ss(.0004, .0022, e)
    c = mix(c, c * .22, gap); save('planks', c, -gap * 5 - P * .8 + F * .15 + ss(0, .006, e) * 1.0, .42 + G * .06 + gap * .3 + noise(44, 2.5, 1, 20) * .03, .55, ao=1 - gap * .6)
@tex
def marble():
    w = noise(51, 3.4, 1, 60) * 95; w2 = noise(52, 3.4, 1, 60) * 95
    def vein(s, f, th): a = warp(noise(s, 2.6, 1, f), w, w2); return 1 - ss(0, th, np.abs(a))
    v = vein(53, 2, .05) * .6 + vein(54, 3, .10) * .28 + vein(55, 5, .03) * .3 + vein(59, 4, .35) * .12; cl = noise(56, 3, 1, 10)
    c = mix(hexc('#e9e4da'), hexc('#d3cbbd'), np.clip(.5 + cl * .3, 0, 1)); c = mix(c, hexc('#8d8172'), np.clip(v, 0, 1) * ss(-1, 1.2, noise(57, 2.4, 1, 6)))
    save('marble', c, None, .16 + v * .05 + noise(58, 2, 2, 60) * .012, 0)
@tex
def marble_dark():
    w = noise(61, 3.4, 1, 60) * 95; w2 = noise(62, 3.4, 1, 60) * 95
    def vein(s, f, th): a = warp(noise(s, 2.6, 1, f), w, w2); return 1 - ss(0, th, np.abs(a))
    v = vein(63, 2, .035) * .8 + vein(64, 4, .03) * .5 + vein(65, 3, .2) * .12; c = mix(hexc('#1d211f'), hexc('#2e3633'), np.clip(.5 + noise(66, 3, 1, 12) * .3, 0, 1)); c = mix(c, hexc('#b8b5a6'), np.clip(v, 0, 1) * ss(-.4, 1.4, noise(67, 2.4, 1, 6)))
    save('marble_dark', c, None, .13 + v * .05, 0)
def grid(nx, ny, gap, off=0.0):
    r = np.floor(yy * ny); x = xx * nx + (r % 2) * off; fx = x % 1; fy = yy * ny % 1
    ex = np.minimum(fx, 1 - fx) / nx; ey = np.minimum(fy, 1 - fy) / ny; e = np.minimum(ex, ey); return e, (np.floor(x) % nx).astype(int), r.astype(int), ss(gap * .5, gap * 1.0, e)
@tex
def tile_white():
    e, i, j, m = grid(5, 5, .0032); t = rng(71).random((5, 5))[j, i]; dome = ss(0, .012, e)
    c = mix(hexc('#a9a59b') * (1 + noise(73, 2, 4, 200) * .05)[..., None], solid('#eef0ec') * (.965 + t * .05)[..., None] * (1 + noise(72, 2.6, 1, 14) * .008)[..., None], m)
    save('tile_white', c, m * 2 + dome * 2 + noise(74, 2.4, 2, 12) * .25, .12 + (1 - m) * .7 + noise(75, 2.2, 1, 40) * .015, 1.0, ao=.55 + .45 * dome)
@tex
def tile_green():
    e, i, j, m = grid(4, 8, .003, .5); t = rng(76).random((8, 4))[j, i]; dome = ss(0, .012, e)
    c = mix(hexc('#8f8f7c') * (1 + noise(78, 2, 4, 200) * .05)[..., None], mix(hexc('#2f6b55'), hexc('#4a8b70'), t) * (1 + noise(77, 2.4, 1, 30) * .05)[..., None], m)
    save('tile_green', c, m * 2 + dome * 2.4 + noise(79, 2.4, 2, 12) * .3, .1 + (1 - m) * .7 + noise(80, 2.2, 1, 40) * .02, 1.0, ao=.55 + .45 * dome)
@tex
def tile_checker():
    e, i, j, m = grid(4, 4, .0022); k = (i + j) % 2; w = noise(81, 2.8, 1, 20) * 40; v = 1 - ss(0, .07, np.abs(warp(noise(82, 2.6, 1, 10), w, np.roll(w, 300, 1))))
    a = mix(hexc('#ded8cb'), hexc('#b8ae9d'), v * .5); b = mix(hexc('#2b2d2c'), hexc('#6d6f69'), v * .4); c = mix(a, b, k.astype(np.float32)); c *= (.96 + rng(83).random((4, 4))[j, i] * .07)[..., None]
    c = mix(solid('#6e675b'), c, m); save('tile_checker', c, m * 1.5, .17 + (1 - m) * .6 + noise(84, 2.2, 1, 60) * .02, .8, ao=.7 + .3 * m)
@tex
def linoleum():
    d, i = worley(91, 5200, 1); r = rng(92).random((5200, 3)); sp = r[i[..., 0], 0]; c = solid('#b9bba8') * (1 + noise(93, 2.6, 1, 14) * .02)[..., None]
    c = mix(c, hexc('#8c9180'), (sp > .8) * .55); c = mix(c, hexc('#dcdccb'), (sp < .16) * .6); sc = np.clip(noise(94, 1.2, 20, 400, 8, .6) - 1.9, 0, 2)
    save('linoleum', c * (1 - sc * .05)[..., None], sc * -.3, .34 + noise(95, 2.4, 1, 40) * .04 + sc * .1, .3)
@tex
def terrazzo():
    d, i = worley(96, 1500, 2); r = rng(97).random((1500, 2)); k = i[..., 0]; pal = np.stack([hexc(x) for x in ('#8a7a66', '#c8b89a', '#5b554d', '#e6dccb', '#a35f43', '#6f7a70')]); chip = ss(.0012, .0026, (d[..., 1] - d[..., 0]) * .5 - .0012 - r[k, 0] * .004)
    c = mix(solid('#d8d0c1') * (1 + noise(98, 1.6, 10, 300) * .02)[..., None], pal[(r[k, 1] * 6).astype(int)], chip * (r[k, 0] > .25)); save('terrazzo', c, None, .17 + noise(99, 2.2, 1, 40) * .015, 0)
def pile(seed): return noise(seed, .5, 90, 512) * .6 + noise(seed + 1, 1.0, 30, 200) * .4
@tex
def carpet():
    p = pile(101); save('carpet', solid('#cfcac0') * (1 + p * .09 + noise(103, 2.8, 1, 10) * .03)[..., None], p, .97, 1.3, ao=np.clip(.85 + p * .1, 0, 1))
def motif(img, col, pts, w=0): pass
def pattern(draw, bg):
    S = 2; im = Image.new('RGB', (N * S, N * S), bg); draw(ImageDraw.Draw(im), N * S); return np.asarray(im.resize((N, N), Image.LANCZOS)).astype(np.float32) / 255
def wrapdraw(d, S, fn):
    for ox in (-S, 0, S):
        for oy in (-S, 0, S): fn(ox, oy)
@tex
def carpet_blue():
    def dr(d, S):
        q = S // 4
        for i in range(-1, 5):
            for j in range(-1, 5):
                cx = i * q + q // 2; cy = j * q + q // 2
                for r, c in ((q * .5, '#33475c'), (q * .43, '#1f3044'), (q * .30, '#33475c'), (q * .25, '#1f3044')): d.polygon([(cx - r, cy), (cx, cy - r), (cx + r, cy), (cx, cy + r)], fill=c)
                d.ellipse([cx - q * .045, cy - q * .045, cx + q * .045, cy + q * .045], fill='#a08a5c')
                x = i * q; y = j * q; d.rectangle([x - q * .05, y - q * .05, x + q * .05, y + q * .05], fill='#7d6d4c')
    c = pattern(dr, '#1f3044'); p = pile(111); c = np.stack([ndi.gaussian_filter(c[..., k], .8, mode='wrap') for k in range(3)], -1); save('carpet_blue', c * (1 + p * .11 + noise(113, 2.8, 1, 8) * .04)[..., None], p, .97, 1.3)
@tex
def carpet_brown():
    def dr(d, S):
        q = S // 4
        for i in range(-1, 5):
            for j in range(-1, 5):
                cx = i * q + q // 2; cy = j * q + q // 2
                for r, c in ((q * .47, '#8a4a1f'), (q * .38, '#4d2a16'), (q * .27, '#b5722d'), (q * .15, '#5d3219')): d.rounded_rectangle([cx - r, cy - r, cx + r, cy + r], r * .55, fill=c)
    c = pattern(dr, '#3b2013'); p = pile(121); c = np.stack([ndi.gaussian_filter(c[..., k], .9, mode='wrap') for k in range(3)], -1); save('carpet_brown', c * (1 + p * .12 + noise(123, 2.8, 1, 8) * .05)[..., None], p, .97, 1.3)
def paperise(c, seed, emb=None):
    f = noise(seed, 1.2, 60, 400); return c * (1 + f * .012 + noise(seed + 1, 3, 1, 8) * .015)[..., None], f * .25 + (0 if emb is None else emb)
@tex
def wallpaper_stripe():
    s = (xx * 12) % 1; a = ss(.03, .06, s) * (1 - ss(.47, .5, s)); ln = np.exp(-((s - .5) / .012) ** 2) + np.exp(-((s - .03) / .012) ** 2); c = mix(solid('#e4ddcb'), hexc('#d6cdb6'), a); c = mix(c, hexc('#b59f6f'), np.clip(ln, 0, 1) * .55)
    c, h = paperise(c, 131); save('wallpaper_stripe', c, h, .8 - a * .08, .3)
@tex
def wallpaper_damask():
    def dr(d, S):
        import math
        q = S // 2
        def orn(cx, cy):
            for k in range(5):
                s = (1 - k * .17) * q * .47; col = '#aeb7a6' if k % 2 == 0 else '#c9cfc1'; pts = []
                for a in range(0, 360, 3):
                    t = math.radians(a); r = s * (.55 + .28 * abs(math.cos(2 * t)) ** 1.5 + .17 * math.cos(4 * t) ** 2); pts.append((cx + r * math.sin(t) * .68, cy - r * math.cos(t)))
                d.polygon(pts, fill=col)
            for sg in (-1, 1):
                for b in (-1, 1): d.ellipse([cx + sg * q * .33 - q * .05, cy + b * q * .33 - q * .08, cx + sg * q * .33 + q * .05, cy + b * q * .33 + q * .08], fill='#aeb7a6')
        for i in range(-1, 3):
            for j in range(-1, 3): orn(i * q + (q // 2 if j % 2 else 0), j * q)
    c = pattern(dr, '#c9cfc1'); m = c.mean(-1); c, h = paperise(c, 141, (m - m.mean()) * -6); save('wallpaper_damask', c, h, .72, .35)
@tex
def wallpaper_floral():
    def dr(d, S):
        import math; r = rng(151); cols = ['#c4682d', '#d99a3a', '#a8452a', '#e0b45a']
        fl = [(r.random() * S, r.random() * S, (.045 + r.random() * .045) * S, r.integers(0, 4), r.random() * 6.28) for _ in range(46)]
        for x, y, s, k, a in fl:
            def one(ox, oy):
                for q in range(2):
                    t = a + 2.2 * q + 1; d.line([(x + ox, y + oy), (x + ox + math.cos(t) * s * 2.3, y + oy + math.sin(t) * s * 2.3)], fill='#8a7a3d', width=int(S * .004)); lx = x + ox + math.cos(t) * s * 1.9; ly = y + oy + math.sin(t) * s * 1.9; d.ellipse([lx - s * .4, ly - s * .22, lx + s * .4, ly + s * .22], fill='#94873f')
                for p in range(6):
                    t = a + p * math.pi / 3; px = x + ox + math.cos(t) * s * .62; py = y + oy + math.sin(t) * s * .62; d.ellipse([px - s * .45, py - s * .45, px + s * .45, py + s * .45], fill=cols[k])
                d.ellipse([x + ox - s * .3, y + oy - s * .3, x + ox + s * .3, y + oy + s * .3], fill='#5d3219')
            wrapdraw(d, S, one)
    c = pattern(dr, '#e3d2a8'); c = c * .86 + .05; c, h = paperise(c, 152); save('wallpaper_floral', c, h, .82, .3)
@tex
def wallpaper_geo():
    def dr(d, S):
        q = S // 4
        for i in range(-1, 6):
            for j in range(-1, 6):
                cx = i * q; cy = j * q
                for r, c in ((q * .5, '#7e9a86'), (q * .39, '#e2dcc4'), (q * .27, '#c9803f'), (q * .13, '#e2dcc4')): d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=c)
                cx += q // 2; cy += q // 2; r = q * .16; d.polygon([(cx - r, cy), (cx, cy - r), (cx + r, cy), (cx, cy + r)], fill='#c9803f')
    c = pattern(dr, '#d5cba6'); c, h = paperise(c * .92, 161); save('wallpaper_geo', c, h, .8, .3)
@tex
def wallpaper_nursery():
    def dr(d, S):
        import math; r = rng(171)
        def star(x, y, s, c): d.polygon([(x + math.sin(k * math.pi / 5) * s * (1 if k % 2 == 0 else .45), y - math.cos(k * math.pi / 5) * s * (1 if k % 2 == 0 else .45)) for k in range(10)], fill=c)
        for k in range(30):
            x, y, s = r.random() * S, r.random() * S, (.012 + r.random() * .022) * S; wrapdraw(d, S, lambda ox, oy: star(x + ox, y + oy, s, '#f1e3b0'))
        for x, y in ((.25, .3), (.75, .78)):
            def moon(ox, oy): X = x * S + ox; Y = y * S + oy; R = S * .075; d.ellipse([X - R, Y - R, X + R, Y + R], fill='#f3e6bd'); d.ellipse([X - R * .45, Y - R * 1.15, X + R * 1.45, Y + R * .75], fill='#a9c3d2')
            wrapdraw(d, S, moon)
        for x, y in ((.72, .25), (.24, .76)):
            def cloud(ox, oy):
                for a, b, q in ((-.07, 0, .04), (0, -.02, .055), (.07, 0, .042), (0, .012, .05)): d.ellipse([(x + a - q) * S + ox, (y + b - q * .75) * S + oy, (x + a + q) * S + ox, (y + b + q * .75) * S + oy], fill='#dfe9ec')
            wrapdraw(d, S, cloud)
    c = pattern(dr, '#a9c3d2'); c, h = paperise(c, 172); save('wallpaper_nursery', c, h, .84, .3)
@tex
def concrete():
    b = noise(181, 3, 1, 8); m = noise(182, 1.9, 6, 200); d, _ = worley(183, 700, 1); pit = 1 - ss(.0015, .0045, d[..., 0]); st = ss(.4, 2, noise(184, 2.4, 1, 60, 1.0, .25))
    c = solid('#a5a29a') * (1 + b * .045 + m * .035)[..., None]; c = mix(c, c * .72, st * .6); c = mix(c, c * .6, pit * .6); sl = np.minimum(yy % .5, .5 - yy % .5); seam = 1 - ss(.001, .003, sl); c = mix(c, c * .75, seam * .7)
    save('concrete', c, m * .6 - pit * 3 - seam * 3, .84 + m * .03 - st * .08, .5)
@tex
def concrete_floor():
    b = noise(191, 3, 1, 8); m = noise(192, 1.7, 8, 300); st = ss(.5, 2, noise(193, 2.8, 1, 20)); sc = np.clip(noise(194, 1.0, 20, 400, 6, .7) - 2, 0, 2); c = solid('#8f8c85') * (1 + b * .06 + m * .03)[..., None]; c = mix(c, c * .6, st * .7)
    save('concrete_floor', c * (1 + sc * .04)[..., None], m * .4, .62 - st * .22 + b * .03, .35)
@tex
def steel():
    f = noise(201, .6, 4, 512, .06, 1.0); b = noise(202, 2.8, 1, 8); save('steel', solid('#c3c5c6') * (1 + f * .03 + b * .015)[..., None], f * .35, .33 + f * .035 + b * .02, .35, 1.0)
@tex
def metal():
    m = noise(211, 2, 2, 100); d = ss(1.5, 2.6, noise(212, 2.2, 2, 200)); c = mix(solid('#d6d6d2') * (1 + m * .02)[..., None], hexc('#6a5a4c'), d * .8); save('metal', c, m * .3 - d * 1.4, .5 + d * .3 + m * .03, .35, d * .2)
@tex
def rust():
    m = noise(216, 2, 1, 200); q = ss(-.6, 1.0, noise(217, 2.2, 1, 90)); c = mix(mix(hexc('#6b4a35'), hexc('#8d5a34'), np.clip(.5 + m * .3, 0, 1)), solid('#6d7371') * (1 + m * .05)[..., None], q); save('rust', c, m * .8 - q, .82 - q * .25, .7, q * .5)
@tex
def brass():
    b = noise(221, 2.6, 1, 60); f = noise(222, .7, 20, 512, .3, 1); save('brass', mix(hexc('#c39d5b'), hexc('#a07c43'), np.clip(.4 + b * .2, 0, 1)) * (1 + f * .015)[..., None], f * .15, .3 + b * .06 + f * .02, .25, 1.0)
def weave(k, s): a = np.sin(xx * np.pi * 2 * k); b = np.sin(yy * np.pi * 2 * k); c = np.sign(np.sin(xx * np.pi * k) * np.sin(yy * np.pi * k)); return np.where(c > 0, np.abs(a) ** .6, np.abs(b) ** .6).astype(np.float32) + noise(s, .8, 60, 512) * .14
@tex
def fabric():
    w = weave(56, 231); save('fabric', solid('#d8d5cd') * (.8 + w * .2 + noise(232, 2.6, 1, 20) * .02)[..., None], w * 1.6, .95, 1.0, ao=np.clip(.7 + w * .3, 0, 1))
@tex
def plaid():
    w = weave(72, 236); s = lambda t: ((t * 4) % 1); X, Y = s(xx), s(yy); a = (X < .3).astype(np.float32) * .5 + (Y < .3) * .5; b = ((X > .45) & (X < .5)) * .6 + ((Y > .45) & (Y < .5)) * .6; c = mix(solid('#7d2f2a'), hexc('#23312e'), a * .85); c = mix(c, hexc('#d8c38a'), np.clip(b, 0, 1) * .6); save('plaid', c * (.78 + w * .22)[..., None], w * 1.4, .95, 1.0)
@tex
def leather():
    d, _ = worley(241, 5200, 2); e = d[..., 1] - d[..., 0]; g = ss(0, .008, e); b = noise(242, 2.6, 1, 20); save('leather', mix(hexc('#3a2417'), hexc('#6b442b'), np.clip(g * .75 + b * .1, 0, 1)), g * 1.5 + b * .3, .5 - g * .1 + b * .03, 1.1, ao=.75 + .25 * g)
@tex
def paper():
    b = noise(251, 2.6, 1, 60); f = noise(252, 1.0, 60, 512); st = ss(.9, 2.2, noise(253, 2.4, 1, 20)); c = solid('#eee6d2') * (1 + b * .015 + f * .012)[..., None]; save('paper', mix(c, c * hexc('#d8c39c'), st * .6), f * .4, .9, .25)
@tex
def cardboard():
    f = noise(256, 1.2, 10, 400, .4, 2.0); s = np.sin(xx * np.pi * 2 * 90) * .5; save('cardboard', solid('#b08a5f') * (1 + f * .04 + s * .012)[..., None], f * .4 + s * .3, .92, .3)
@tex
def asphalt():
    d, i = worley(261, 9000, 1); r = rng(262).random(9000)[i[..., 0]]; p = ss(.15, .95, noise(263, 3, 1, 9)); c = solid('#3c3d40') * (.75 + r * .5)[..., None] * (1 + noise(264, 2.4, 1, 30) * .06)[..., None]; c = mix(c, c * .5, p * .8)
    save('asphalt', c, (r * 1.2 - d[..., 0] * 90) * (1 - p * .97), .62 - p * .56 + r * .08 * (1 - p), .55)
@tex
def pavement():
    e, i, j, m = grid(3, 3, .004); t = rng(271).random((3, 3))[j, i]; n = noise(272, 1.8, 8, 300); w = ss(.2, 1.4, noise(273, 3, 1, 10)); c = mix(solid('#3b3a37'), solid('#8a877f') * (.88 + t * .2 + n * .035)[..., None], m); c = mix(c, c * .62, w * .7); save('pavement', c, m * 2 + n * .5 * (1 - w * .7), .68 - w * .42 + (1 - m) * .1, .6, ao=.6 + .4 * m)
@tex
def brick():
    e, i, j, m = grid(6, 18, .0042, .5); t = rng(281).random((18, 6))[j, i]; n = noise(282, 1.7, 8, 300); c = mix(hexc('#6e3527'), hexc('#9a5a42'), t) * (1 + n * .07)[..., None]; c = mix(solid('#8d857a') * (1 + n * .05)[..., None], c, m); save('brick', c, m * 3 + n * .6, .86, .7, ao=.6 + .4 * m)
@tex
def ceiling_tile():
    e, i, j, m = grid(2, 2, .004); d, _ = worley(291, 6000, 1); h = 1 - ss(.0012, .0026, d[..., 0]); h *= ss(.012, .02, e); f = noise(292, 1.2, 40, 400); c = solid('#e3e2dc') * (1 + f * .01 + noise(293, 3, 1, 6) * .02)[..., None]; c = mix(c, c * .45, h * .8); c = mix(solid('#bdbcb6'), c, m); save('ceiling_tile', c, m * 2 - h * 2 + f * .2, .93, .5, ao=.8 + .2 * m)
@tex
def gravel():
    d, i = worley(301, 3000, 2); r = rng(302).random((3000, 2)); k = i[..., 0]; e = d[..., 1] - d[..., 0]; c = mix(hexc('#55534f'), hexc('#8f8b84'), r[k, 0]) * (.45 + .55 * ss(0, .007, e))[..., None]; save('gravel', c, ss(0, .009, e) * 5 + r[k, 1], .55 + r[k, 1] * .2, .7, ao=.4 + .6 * ss(0, .008, e))
@tex
def cork():
    d, i = worley(311, 2600, 1); r = rng(312).random(2600)[i[..., 0]]; save('cork', mix(hexc('#9a6c40'), hexc('#c69a63'), np.clip(r * .8 + noise(313, 1.5, 10, 300) * .12, 0, 1)), r * .8, .95, .7)
@tex
def blueprint():
    c = solid('#123a66') * (1 + noise(321, 2.4, 1, 60) * .03)[..., None]
    for k, a in ((40, .10), (8, .22)):
        g = np.minimum(np.minimum(xx * k % 1, 1 - xx * k % 1), np.minimum(yy * k % 1, 1 - yy * k % 1)) / k; c = mix(c, hexc('#a9cdea'), (1 - ss(.0004, .0014, g)) * a)
    save('blueprint', c, None, .85, 0)
@tex
def parquet():
    B = os.environ.get('T13_SOURCES', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'sources')) + '/gh_filament/third_party/textures/Parquet_flooring_05/Parquet_flooring_05_'
    L = lambda k: Image.open(B + k + '.png').convert('RGB').resize((N, N), Image.LANCZOS)
    r = np.asarray(L('Roughness')).astype(np.float32)[..., 0] / 255; a = np.asarray(L('AO')).astype(np.float32)[..., 0] / 255; save('parquet', np.asarray(L('Color')).astype(np.float32) / 255, None, np.clip(r * .85, .2, 1), 1, 0, a, normal=L('Normal'))
for k, f in T.items():
    if not want or k in want: f(); print(k, flush=True)
