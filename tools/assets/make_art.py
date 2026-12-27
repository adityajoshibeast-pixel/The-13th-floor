"""Original paintings, posters, rugs and photographs used on the walls. usage: make_art.py <out_dir>"""
import sys, os, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage as ndi
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); R = np.random.default_rng(1313)
FD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def font(s): 
    try: return ImageFont.truetype(FD, s)
    except OSError: return ImageFont.load_default(s)
def hx(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def fbm(w, h, b=2.4, seed=0, ax=1.0, ay=1.0):
    r = np.random.default_rng(seed); f = np.fft.rfft2(r.standard_normal((h, w))); ky = np.fft.fftfreq(h)[:, None] * h * ay; kx = np.fft.rfftfreq(w)[None] * w * ax; k = np.sqrt(kx**2 + ky**2); k[0, 0] = 1; a = np.fft.irfft2(f * k**(-b / 2), s=(h, w)); return ((a - a.mean()) / a.std()).astype(np.float32)
def grad(w, h, stops):
    y = np.linspace(0, 1, h); c = np.array([hx(s[1]) for s in stops], np.float32); p = [s[0] for s in stops]; col = np.stack([np.interp(y, p, c[:, k]) for k in range(3)], -1); return np.repeat(col[:, None], w, 1).astype(np.float32)
def oil(img, seed=0, k=5, cr=.05):
    a = np.asarray(img.convert('RGB')).astype(np.float32); h, w = a.shape[:2]; dx = fbm(w, h, 2.2, seed) * 5; dy = fbm(w, h, 2.2, seed + 1) * 5; yy, xx = np.mgrid[0:h, 0:w]; a = np.stack([ndi.map_coordinates(a[..., c], [yy + dy, xx + dx], order=1, mode='nearest') for c in range(3)], -1)
    a = np.stack([ndi.median_filter(a[..., c], k) for c in range(3)], -1); st = fbm(w, h, .9, seed + 2, 6, .8); wv = (np.sin(xx * 1.9) + np.sin(yy * 1.9)) * .5; a = a * (1 + st[..., None] * cr + wv[..., None] * .018); return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def save(im, n, q=88): im.save(f'{OUT}/{n}.webp', quality=q); print(n, im.size, flush=True)
def night_water(w, h, hz, mode):
    a = grad(w, h, [(0, '#22303f'), (hz * .7, '#5b6b74'), (hz, '#b59d7c'), (hz + .01, '#3e4c55'), (1, '#1b252d')]); a[:int(h * hz)] += fbm(w, h, 2.8, 5, .5, 1.6)[:int(h * hz), :, None] * 9; s = fbm(w, h, 1.6, 6, .25, 3); a[int(h * hz):] += s[int(h * hz):, :, None] * 9; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); H = int(h * hz)
    d.polygon([(0, H), (0, H - h * .07), (w * .12, H - h * .1), (w * .3, H - h * .04), (w * .42, H)], fill=(52, 60, 62))
    def light(x):
        d.polygon([(x - 14, H + 6), (x - 9, H - h * .27), (x + 9, H - h * .27), (x + 14, H + 6)], fill=(214, 205, 188)); 
        for i in range(3): d.rectangle([x - 12, H - h * (.05 + i * .085), x + 12, H - h * (.02 + i * .085)], fill=(150, 62, 48))
        d.rectangle([x - 12, H - h * .31, x + 12, H - h * .27], fill=(60, 55, 50)); d.ellipse([x - 8, H - h * .335, x + 8, H - h * .29], fill=(255, 226, 150)); d.polygon([(x - 34, H + 14), (x + 40, H + 14), (x + 24, H - 6), (x - 20, H - 6)], fill=(46, 48, 46))
    def boat(x, y, s, col, sail=True):
        d.polygon([(x - 40 * s, y), (x + 40 * s, y), (x + 28 * s, y + 14 * s), (x - 30 * s, y + 14 * s)], fill=col); d.line([(x, y), (x, y - 76 * s)], fill=(60, 48, 38), width=max(2, int(3 * s)))
        if sail: d.polygon([(x + 3 * s, y - 74 * s), (x + 3 * s, y - 8 * s), (x + 36 * s, y - 10 * s)], fill=(222, 212, 190)); d.polygon([(x - 3 * s, y - 66 * s), (x - 3 * s, y - 8 * s), (x - 26 * s, y - 10 * s)], fill=(200, 190, 170))
    if mode == 'a': light(int(w * .78)); boat(w * .4, h * .72, 1.1, (120, 58, 44)); boat(w * .2, h * .66, .7, (60, 72, 82)); boat(w * .58, h * .62, .5, (70, 60, 50))
    if mode == 'b': boat(w * .4, h * .72, 1.1, (120, 58, 44), False); boat(w * .58, h * .62, .5, (70, 60, 50))
    if mode == 'c':
        for i in range(13): d.rectangle([w * .7, H - h * .42 + i * h * .032, w * .84, H - h * .42 + i * h * .032 + h * .024], fill=(48, 52, 56))
        for i in range(13):
            for j in range(5):
                if R.random() < .5: d.rectangle([w * .712 + j * w * .025, H - h * .415 + i * h * .032, w * .712 + j * w * .025 + 9, H - h * .415 + i * h * .032 + 8], fill=(240, 200, 120))
    for i in range(26): y = H + 8 + i * (h - H) / 26; x0 = w * .78 + R.normal(0, 8 + i); d.line([(x0 - 12 - i, y), (x0 + 12 + i, y)], fill=(168, 150, 116) if mode != 'b' else (92, 100, 104), width=2)
    return oil(im, 11)
for m in 'abc': save(night_water(1024, 614, .52, m), 'harbour_' + m)
def hills(alt):
    w, h = 900, 576; a = grad(w, h, [(0, '#8fa7b4' if not alt else '#c98f5a'), (.5, '#e3d5b5' if not alt else '#efc98a'), (1, '#c9c29a')]); a += fbm(w, h, 2.8, 21, .5, 1.5)[..., None] * 7; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    pal = ['#9db0ae', '#839b8d', '#66806c', '#4a6350', '#33483a'] if not alt else ['#c08a5c', '#a56c42', '#85512f', '#643a22', '#432717']
    for i, c in enumerate(pal): n = fbm(w, 8, 2.6, 30 + i)[0]; y = h * (.42 + i * .12) + n * (26 - i * 2); d.polygon([(0, h)] + [(x, y[x]) for x in range(0, w, 4)] + [(w, h)], fill=hx(c))
    hx0 = w * .64; d.rectangle([hx0, h * .6, hx0 + 46, h * .67], fill=(232, 224, 205)); d.polygon([(hx0 - 7, h * .6), (hx0 + 23, h * .54), (hx0 + 53, h * .6)], fill=(140, 70, 50)); d.rectangle([hx0 + 18, h * .63, hx0 + 28, h * .67], fill=(60, 50, 44) if not alt else (255, 214, 130)); return oil(im, 41)
save(hills(False), 'hills_a'); save(hills(True), 'hills_b')
def moon(alt):
    w, h = 800, 550; a = grad(w, h, [(0, '#101a2c'), (.6, '#2c4258'), (1, '#1a2630')]); a += fbm(w, h, 2.8, 51)[..., None] * 5; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); x, y, r = (w * .3, h * .3, 46) if not alt else (w * .5, h * .32, 74); d.ellipse([x - r, y - r, x + r, y + r], fill=(236, 228, 200)); 
    if alt: d.ellipse([x - r + 34, y - r - 8, x + r + 34, y + r - 8], fill=(24, 36, 54))
    for i in range(3): n = fbm(w, 8, 2.4, 60 + i)[0]; yy = h * (.66 + i * .1) + n * 16; d.polygon([(0, h)] + [(q, yy[q]) for q in range(0, w, 4)] + [(w, h)], fill=(22 - i * 5, 34 - i * 7, 42 - i * 8))
    return oil(im, 55)
save(moon(False), 'moon_a'); save(moon(True), 'moon_b')
def building(year, floors, sky, brick):
    w, h = 900, 612; a = grad(w, h, sky); a += fbm(w, h, 2.6, 70, .6, 1.4)[..., None] * 8; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); x0, x1, yb = w * .36, w * .66, h * .88; top = h * .1; fh = (yb - 40 - top) / floors
    for q in range(8): bw = 60 + R.random() * 80; bx = q * w / 8; bh = 90 + R.random() * 120; d.rectangle([bx, yb - bh, bx + bw, yb], fill=tuple(int(c * .62) for c in hx(brick)))
    d.rectangle([x0, top, x1, yb], fill=hx(brick)); d.rectangle([x0 - 6, top - 8, x1 + 6, top + 4], fill=(214, 204, 184))
    for f in range(floors):
        for c in range(7): x = x0 + 14 + c * (x1 - x0 - 28) / 7; y = top + 12 + f * fh; lit = R.random() < .3; d.rectangle([x, y, x + 22, y + fh * .62], fill=(246, 214, 140) if lit else (72, 88, 100)); d.line([(x - 2, y + fh * .66), (x + 24, y + fh * .66)], fill=(214, 204, 184), width=2)
    d.rectangle([x0, yb - 34, x1, yb], fill=(206, 196, 176)); d.rectangle([w * .485, yb - 30, w * .535, yb], fill=(50, 58, 56)); d.rectangle([0, yb, w, h], fill=(110, 112, 104)); 
    for q in range(5): d.ellipse([q * 190 - 40, yb - 60, q * 190 + 50, yb + 10], fill=(74, 92, 62))
    return oil(im, 75)
save(building(1979, 12, [(0, '#6f9ac0'), (1, '#e8dfc6')], '#a9664c'), 'building79'); save(building(1983, 13, [(0, '#5d6a80'), (1, '#e0a870')], '#9a5a42'), 'building83'); save(building(1998, 12, [(0, '#8fa3ae'), (1, '#d8d6cc')], '#a87058'), 'building98')
w, h = 560, 800; im = Image.new('RGB', (w, h), hx('#2b3338')); d = ImageDraw.Draw(im)
for i in range(16): s = 1 - i / 17; a = i * .22; c = tuple(int(q * (1 - i * .045)) for q in (214, 196, 160)); pts = [(w / 2 + math.cos(a + k * math.pi / 2) * s * w * .62, h / 2 + math.sin(a + k * math.pi / 2) * s * h * .5) for k in range(4)]; d.polygon(pts, outline=c, fill=tuple(int(q * (.24 + i * .035)) for q in (70, 84, 90)))
save(oil(im, 81, 3), 'stairs')
for n, bg, cl, turn in (('portrait_a', '#4a5548', '#7a4a34', 0), ('portrait_b', '#6a4a30', '#2f3f4c', 1)):
    w, h = 600, 780; a = np.asarray(Image.new('RGB', (w, h), hx(bg))).astype(np.float32) + fbm(w, h, 2.6, 90)[..., None] * 10; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); d.rectangle([w * .56, h * .1, w * .92, h * .5], fill=(176, 186, 180)); d.line([(w * .74, h * .1), (w * .74, h * .5)], fill=(90, 80, 66), width=8); d.line([(w * .56, h * .3), (w * .92, h * .3)], fill=(90, 80, 66), width=8)
    d.ellipse([w * .33, h * .28, w * .55, h * .5], fill=(66, 46, 34)); d.rectangle([w * .4, h * .46, w * .48, h * .56], fill=(160, 122, 96)); d.polygon([(w * .1, h), (w * .18, h * .62), (w * .36, h * .54), (w * .52, h * .54), (w * .7, h * .62), (w * .78, h)], fill=hx(cl)); 
    if turn: d.ellipse([w * .36, h * .3, w * .52, h * .5], fill=(176, 138, 110))
    save(oil(im, 95, 7), n)
def rug(n, base, pal, kind):
    w, h = 1024, 700; im = Image.new('RGB', (w, h), hx(base)); d = ImageDraw.Draw(im)
    if kind == 'persian':
        for i, c in enumerate(pal[:4]): q = 14 + i * 20; d.rectangle([q, q, w - q, h - q], outline=hx(c), width=8 if i % 2 else 14)
        for x in range(110, w - 90, 46):
            for y in (62, h - 62): d.polygon([(x, y - 14), (x + 14, y), (x, y + 14), (x - 14, y)], fill=hx(pal[1]))
        for y in range(110, h - 90, 46):
            for x in (62, w - 62): d.polygon([(x, y - 14), (x + 14, y), (x, y + 14), (x - 14, y)], fill=hx(pal[1]))
        for k in range(9): s = 1 - k * .1; pts = [(w / 2 + math.cos(t) * (300 * s) * (1 + .12 * math.cos(8 * t)), h / 2 + math.sin(t) * (200 * s) * (1 + .12 * math.cos(8 * t))) for t in np.linspace(0, 6.283, 90)]; d.polygon(pts, fill=hx(pal[k % len(pal)]))
        for sx in (-1, 1):
            for sy in (-1, 1): d.ellipse([w / 2 + sx * 330 - 50, h / 2 + sy * 200 - 34, w / 2 + sx * 330 + 50, h / 2 + sy * 200 + 34], fill=hx(pal[2])); d.ellipse([w / 2 + sx * 330 - 26, h / 2 + sy * 200 - 18, w / 2 + sx * 330 + 26, h / 2 + sy * 200 + 18], fill=hx(pal[0]))
    elif kind == 'lines':
        d.rectangle([22, 22, w - 22, h - 22], outline=hx(pal[0]), width=6)
        for i in range(26): x = 60 + i * 36; d.line([(x, 60), (x + (i % 5) * 14, h - 60)], fill=hx(pal[i % len(pal)]), width=5 + (i * 7) % 9)
    else:
        for i in range(6):
            for j in range(4): x = 85 + i * 171; y = 87 + j * 175; [d.rounded_rectangle([x - r, y - r, x + r, y + r], r * .5, fill=hx(c)) for r, c in zip((80, 60, 40, 20), pal)]
    a = np.asarray(im).astype(np.float32); p = fbm(w, h, .6, 99); a = ndi.gaussian_filter(a, (1.2, 1.2, 0)) * (1 + p[..., None] * .09); save(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), n)
rug('rug_a', '#c9c2b2', ['#5b6f7a', '#8a9a9c', '#a89a80'], 'lines'); rug('rug_b', '#4a2a18', ['#a5562a', '#6b3a1e', '#d09a4a', '#3a2012'], 'blocks'); rug('rug_c', '#5a1f1d', ['#1f2f3d', '#c9a86a', '#7a2a24', '#d9ccb0', '#31485a'], 'persian')
w, h = 600, 820; im = Image.new('RGB', (w, h), hx('#d9c9a4')); d = ImageDraw.Draw(im)
for i in range(11): r = 330 - i * 30; d.ellipse([360 - r, 400 - r, 360 + r, 400 + r], fill=hx('#24505a') if i % 2 == 0 else hx('#d9c9a4'))
d.ellipse([330, 370, 390, 430], fill=hx('#c2562f')); d.rectangle([0, 640, w, h], fill=hx('#c2562f')); d.rectangle([0, 0, 150, 640], fill=hx('#1b2a30'))
for i in range(6): d.rectangle([40, 60 + i * 96, 110, 120 + i * 96], fill=hx('#e6b45a') if i in (1, 4) else hx('#2f454d'))
d.text((300, 728), 'LISTEN TO THE WALLS', font=font(38), fill=hx('#f3e8cc'), anchor='mm'); save(im, 'poster_wave')
im = Image.fromarray(grad(w, h, [(0, '#2a2f4a'), (.55, '#c4624a'), (.8, '#f0b45c'), (1, '#3a2a33')]).astype(np.uint8)); d = ImageDraw.Draw(im)
for i in range(16): x = i * 40 - 10; bh = 120 + R.random() * 260; d.rectangle([x, h * .84 - bh, x + 34, h * .84], fill=(38, 30, 44))
d.rectangle([0, h * .84, w, h], fill=(30, 24, 34)); d.text((300, 745), 'NIGHT SERVICE', font=font(44), fill=hx('#f0b45c'), anchor='mm'); save(im, 'poster_city')
w, h = 700, 980; im = Image.new('RGB', (w, h), hx('#e6dfc6')); d = ImageDraw.Draw(im); d.rectangle([0, 0, w, 640], fill=hx('#b0612c'))
for i in range(7): k = 1 - i * .13; x0, x1, y0, y1 = 350 - 230 * k, 350 + 230 * k, 330 - 230 * k, 330 + 230 * k; d.rectangle([x0, y0, x1, y1], outline=hx('#e6dfc6'), width=7)
for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): d.line([(350 + sx * 230, 330 + sy * 230), (350 + sx * 50, 330 + sy * 50)], fill=hx('#e6dfc6'), width=5)
d.text((350, 725), 'PALISADE', font=font(92), fill=hx('#2f3a36'), anchor='mm'); d.text((350, 815), 'A PLACE IS A THING', font=font(34), fill=hx('#2f3a36'), anchor='mm'); d.text((350, 860), 'THAT CAN BE REMEMBERED', font=font(34), fill=hx('#2f3a36'), anchor='mm'); d.text((350, 930), 'ASHFORD INSTITUTE FOR ARCHITECTURAL RESEARCH', font=font(18), fill=hx('#7a6a50'), anchor='mm'); save(im, 'palisade_poster')
def sepia(im, s=1.4): g = np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(s))).astype(np.float32) / 255; g = np.clip(g * 1.05 + R.normal(0, .025, g.shape), 0, 1); h, w = g.shape; yy, xx = np.mgrid[0:h, 0:w]; v = 1 - .45 * (((xx / w - .5) ** 2 + (yy / h - .5) ** 2) * 2); return Image.fromarray((np.stack([g * 236, g * 214, g * 176], -1) * v[..., None]).astype(np.uint8))
im = Image.fromarray(grad(480, 640, [(0, '#d8d4cc'), (1, '#8a867c')]).astype(np.uint8)); d = ImageDraw.Draw(im); d.polygon([(140, 640), (160, 300), (225, 270), (255, 300), (262, 640)], fill=(40, 40, 42)); d.ellipse([172, 180, 240, 268], fill=(170, 160, 150)); d.polygon([(250, 640), (262, 320), (320, 290), (360, 320), (420, 640)], fill=(238, 236, 230)); d.ellipse([276, 200, 342, 288], fill=(180, 170, 160)); d.pieslice([262, 180, 356, 300], 150, 390, fill=(226, 224, 218)); save(sepia(im), 'photo_wed')
im = Image.fromarray(grad(480, 640, [(0, '#e2e0da'), (.7, '#bab6ac'), (.72, '#77756a'), (1, '#5c5a50')]).astype(np.uint8)); d = ImageDraw.Draw(im); d.polygon([(330, 90), (380, 150), (330, 230), (290, 150)], fill=(90, 80, 76)); d.line([(330, 230), (200, 440)], fill=(110, 105, 100), width=2); d.ellipse([170, 400, 212, 448], fill=(80, 70, 64)); d.polygon([(160, 540), (170, 450), (214, 450), (222, 540)], fill=(70, 66, 62)); d.rectangle([168, 540, 188, 600], fill=(50, 48, 46)); d.rectangle([196, 540, 216, 600], fill=(50, 48, 46)); save(sepia(im), 'photo_boy')
im = Image.fromarray(grad(900, 620, [(0, '#b9c8cf'), (.68, '#9fb2bb'), (.7, '#8c8a80'), (1, '#6c6a62')]).astype(np.uint8)); d = ImageDraw.Draw(im)
for i in range(26): x, y, s = R.random() * 900, R.random() * 400, 5 + R.random() * 9; d.polygon([(x + math.sin(k * math.pi / 5) * s * (1 if k % 2 == 0 else .45), y - math.cos(k * math.pi / 5) * s * (1 if k % 2 == 0 else .45)) for k in range(10)], fill=(232, 226, 200))
for i in range(12): d.rectangle([110 + i * 24, 330, 117 + i * 24, 480], fill=(238, 234, 224))
d.rectangle([100, 322, 400, 334], fill=(238, 234, 224)); d.rectangle([100, 470, 400, 486], fill=(238, 234, 224)); d.ellipse([560, 350, 700, 430], fill=(120, 90, 66)); d.polygon([(680, 380), (740, 290), (775, 310), (720, 400)], fill=(120, 90, 66)); d.arc([530, 380, 760, 500], 20, 160, fill=(90, 66, 48), width=10); save(sepia(im, 1.8), 'nursery_photo')
