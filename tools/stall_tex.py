"""Every texture the stall needs that isn't used straight from Poly Haven -> blender/build/tex/<name>_{diff,nor,arm}.jpg   uv run -q --with pillow --with numpy --with scipy python tools/stall_tex.py [name …]
Wood, plaster, shutter, floor, cloth start from Poly Haven scans (CC0); steel, tiles, dial, keys and grilles are drawn here."""
import os, sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = f'{R}/blender/build/pht'; T = f'{R}/blender/build/tex'; os.makedirs(T, exist_ok=True); F = f'{R}/art/fonts/'
ONLY = sys.argv[1:]; JOBS = []
def job(f): JOBS.append(f); return f
def ph(a, k='diff', px=None):
    im = Image.open(f'{P}/{a}/2k/{k}.jpg').convert('RGB'); im = im.resize((px, px), Image.LANCZOS) if px else im; return np.asarray(im, 'f4') / 255
def lin(a): return np.where(a <= .04045, a / 12.92, ((np.maximum(a, 0) + .055) / 1.055) ** 2.4)
def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
def save(n, d=None, h=None, k=1., r=None, wrap=True, q=95):
    """d: linear colour; h: height in pixels -> OpenGL normal; r: roughness -> arm"""
    if d is not None: Image.fromarray((srgb(d) * 255 + .5).astype('u1')).save(f'{T}/{n}_diff.png')
    if h is not None: N = nrm(h, k, wrap); Image.fromarray(((N * .5 + .5) * 255 + .5).astype('u1')).save(f'{T}/{n}_nor.jpg', quality=q)
    if r is not None: r = np.clip(r, .04, 1); Image.fromarray((np.stack([np.ones_like(r), r, np.ones_like(r)], -1) * 255 + .5).astype('u1')).save(f'{T}/{n}_arm.jpg', quality=q)
    print(n, flush=True)
def nrm(h, k=1., wrap=True):
    if wrap: gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    else: gy, gx = np.gradient(h)
    n = np.stack([-gx * k, gy * k, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
def fbm(h, w, s, rng, o=4, wrap=True):
    """smooth noise, features of s px, about -1..1"""
    a = np.zeros((h, w), 'f4'); amp = 1.; t = 0
    for i in range(o):
        gh, gw = max(2, round(h / s)), max(2, round(w / s)); g = rng.normal(0, 1, (gh, gw)).astype('f4')
        yy = np.linspace(0, gh, h, endpoint=False); xx = np.linspace(0, gw, w, endpoint=False); a += amp * nd.map_coordinates(g, np.meshgrid(yy, xx, indexing='ij'), order=3 if gh > 3 else 1, mode='grid-wrap' if wrap else 'nearest'); t += amp; amp *= .5; s = max(s / 2, 1.5)
    return a / t * 1.3
def strokes(w, h, L, S=2):
    """anti-aliased lines [(x0, y0, x1, y1, width, value)], additive, value 0-1"""
    a = np.zeros((h, w), 'f4')
    for i in range(0, len(L), 400):
        im = Image.new('F', (w * S, h * S)); d = ImageDraw.Draw(im); [d.line([(x0 * S, y0 * S), (x1 * S, y1 * S)], fill=v, width=max(1, round(q * S))) for x0, y0, x1, y1, q, v in L[i:i + 400]]; a = np.maximum(a, np.asarray(im.resize((w, h), Image.BOX))) + .35 * np.minimum(a, np.asarray(im.resize((w, h), Image.BOX)))
    return a
def curve(rng, x, y, a, l, wob, n=9):
    P = [(x, y)]; b = rng.normal(0, wob)
    for i in range(n): a += b / n; x += math.cos(a) * l / n; y += math.sin(a) * l / n; P.append((x, y))
    return P
@job
def block():
    """the chopping block: top 2560 x 1380 px (1.15 x 0.62 m), front edge 312 px (0.14 m) and end grain 312 px below it -> one 2560 x 2004 picture"""
    W, H, E = 2560, 1380, 312; mm = W / 1150; g = np.random.default_rng(11); A, B, C = lin(ph('oak_veneer_05')), lin(ph('white_oak_veneer')).transpose(1, 0, 2), lin(ph('washed_grey_oak_veneer')); hA, hB = ph('oak_veneer_05', 'disp')[..., 0], ph('white_oak_veneer', 'disp')[..., 0].T
    gray = lambda x: x.mean(-1); D = np.zeros((H, W, 3), 'f4'); Hh = np.zeros((H, W), 'f4'); ys = [-20, 236, 531, 742, 1041, 1190, H]; gap = np.zeros((H, W), 'f4'); xx, yy = np.meshgrid(np.arange(W), np.arange(H)); warp = 5 * fbm(1, W, 700, g, 2, False)[0]
    tone = [.94, 1.08, .86, 1.03, .92, 1.0]; hue = [(1, .97, .93), (1, 1, 1), (1.02, .96, .88), (1, .99, .95), (1, .96, .9), (1, 1, .98)]
    for i in range(6):          # six planks, each its own cut of a scan
        S, hs = ((A, hA), (B, hB))[i % 2]; z = (.74, .62)[i % 2]; oy, ox = g.integers(0, 2048, 2); yi, xi = ((yy - ys[i]) / z + oy + 14 * np.sin(xx / 900 + i * 2)) % 2048, (xx / (z * 1.35) + ox) % 2048
        s = np.stack([nd.map_coordinates(S[..., c], [yi, xi], order=1, mode='grid-wrap') for c in range(3)], -1); h_ = nd.map_coordinates(hs, [yi, xi], order=1, mode='grid-wrap'); m = (yy >= ys[i] + warp) & (yy < (ys[i + 1] + warp if i < 5 else H + 9)); l = gray(s); l = l / l.mean(); l = l ** 1.9
        D[m] = (l[..., None] * np.array([.335, .222, .128]) * tone[i] * np.array(hue[i]))[m]; Hh[m] = h_[m] * .8
    for i, y in enumerate(ys[1:-1]):
        d = np.abs(yy - y - warp - 1.2 * fbm(1, W, 60, g, 3, False)[0]); w = np.clip(1.1 + 1.5 * fbm(1, W, 420, g, 2, False)[0], .35, 4); gap = np.maximum(gap, np.exp(-(d / w) ** 2)); D *= (1 - .3 * np.exp(-(d / 16) ** 2) * (.6 + .4 * fbm(H, W, 120, g, 2)))[..., None]
    checks = []          # splits from the ends
    for i in range(26):
        s = g.integers(0, 2); x = 0 if s else W; a = (0 if s else math.pi) + g.normal(0, .04); q = curve(g, x, g.uniform(0, H), a, g.uniform(60, 420), .12); n = len(q) - 1; checks += [(*q[j], *q[j + 1], 3.2 * (1 - j / n) + .6, 1.) for j in range(n)]
    gap = np.maximum(gap, nd.gaussian_filter(strokes(W, H, checks), .6))
    # knife marks: fine cuts everywhere, thick chops where he works (the middle right and middle left), a few long draws
    cuts, chop = [], []
    def cut(L, x, y, a, l, w, v, wob=.05): q = curve(g, x - math.cos(a) * l / 2, y - math.sin(a) * l / 2, a, l, wob); n = len(q) - 1; [L.append((*q[j], *q[j + 1], w * (.45 + .55 * math.sin(math.pi * (j + .5) / n)), v * (.18 + .82 * math.sin(math.pi * (j + .5) / n)))) for j in range(n)]
    for i in range(2600): x, y = (g.normal(W * (.34 if g.random() < .45 else .66), W * .19), g.normal(H * .5, H * .25)); cut(cuts, x, y, g.normal(math.pi / 2 + (.32 if x > W / 2 else -.2), .30), g.gamma(3, 44) + 24, g.uniform(.45, 1.1), g.uniform(.2, .8))
    for i in range(460): cut(cuts, g.uniform(0, W), g.uniform(0, H), g.uniform(0, math.pi), g.gamma(3, 40) + 20, g.uniform(.4, 1.), g.uniform(.15, .55), .12)
    for c in range(34):          # runs of parallel cuts: slicing
        x, y, a, l = g.uniform(.12, .88) * W, g.uniform(.2, .8) * H, g.normal(math.pi / 2 + .15, .25), g.uniform(70, 190); st = g.uniform(6, 19)
        for i in range(g.integers(5, 15)): cut(cuts, x + i * st + g.normal(0, 2), y + g.normal(0, 7), a + g.normal(0, .03), l * g.uniform(.7, 1.1), g.uniform(.6, 1.3), g.uniform(.35, .85))
    for i in range(260): x, y = g.normal(W * (.25 if g.random() < .4 else .74), W * .13), g.normal(H * .5, H * .22); cut(chop, x, y, g.normal(math.pi / 2 + .2, .32), g.gamma(5, 24) + 40, g.uniform(1., 2.5), g.uniform(.3, .95), .025)
    f, k = strokes(W, H, cuts), strokes(W, H, chop); soft = nd.gaussian_filter(k, .55); mid = np.exp(-(((xx - W / 2) / (W * .43)) ** 4 + ((yy - H / 2) / (H * .42)) ** 4))
    # wear, dirt, stains
    big, med, fine = fbm(H, W, 520, g, 4), fbm(H, W, 90, g, 4), fbm(H, W, 7, g, 3); e = np.minimum(np.minimum(xx, W - xx), np.minimum(yy, H - yy)).astype('f4'); lum = D.mean(-1, keepdims=True)
    scrub = np.clip(.62 * mid + .16 * big + .06 * med, 0, 1)[..., None]; pale = lum * np.array([1.27, 1.09, .87]) * 1.08; D = D * (1 - .72 * scrub) + pale * .72 * scrub           # scrubbed grain goes pale and grey-blond
    D *= 1 + .10 * big[..., None] + .07 * med[..., None] + .05 * fine[..., None]; ed = np.exp(-e / 52) * .62 + np.exp(-e / 210) * .26 * (1 + .5 * med); D *= (1 - np.clip(ed, 0, .86))[..., None] * np.array([1, 1, 1]) + np.clip(ed, 0, .86)[..., None] * np.array([.32, .27, .22])
    pit = np.clip(fbm(H, W, 5, g, 2) - 2.2 + .5 * med, 0, 1) * (.35 + .65 * mid); D *= (1 - .55 * np.clip(pit * 1.6, 0, 1))[..., None]          # pores and nicks
    fuzz = nd.gaussian_filter1d(g.normal(0, 1, (H, W)).astype('f4'), 9, axis=1); fuzz /= fuzz.std(); D *= (1 + .075 * fuzz)[..., None]
    use = np.clip(.55 * fbm(H, W, 300, g, 5) + .5 * np.exp(-(((xx - W * .74) / 330) ** 2 + ((yy - H * .5) / 400) ** 2)) + .4 * np.exp(-(((xx - W * .25) / 300) ** 2 + ((yy - H * .52) / 380) ** 2)), 0, 1)[..., None]; D = D * (1 - .33 * use) + D * np.array([.80, .70, .58]) * .33 * use          # where he works it is darker and greasier
    for i in range(16):          # old water and grease marks
        x, y, r = g.uniform(0, W), g.uniform(0, H), g.uniform(50, 230); d = np.hypot(xx - x, (yy - y) * g.uniform(.8, 1.3)) / r + .16 * med + .1 * big; D *= (1 - .11 * g.uniform(.3, 1) * np.exp(-((d - 1) / .07) ** 2) - .08 * g.uniform(0, 1) * (1 / (1 + np.exp((d - 1) * 14))))[..., None]
    ht = Hh * 1.4 + .5 * fine - 1.1 * f - 4.5 * soft - 7 * gap + .5 * med; N = nrm(ht, .55, False); sh = N @ (np.array([.10, -.42, .9]) / np.linalg.norm([.10, -.42, .9])); sh /= .9 / np.linalg.norm([.10, -.42, .9])   # light A comes from the front: the walls of a cut away from it go dark
    cav = np.clip(nd.gaussian_filter(ht, 7) - ht, 0, 6); D *= np.clip(1 + .75 * (sh - 1), .5, 1.35)[..., None]; D *= (1 - .68 * np.clip(f, 0, 1) - .80 * np.clip(soft, 0, 1))[..., None]; D *= (1 - .93 * np.clip(gap, 0, 1))[..., None]; D = np.maximum(D, .008)
    rim = np.clip(nd.gaussian_filter(np.roll(f + soft, 2, 1), 1.) - f - soft, 0, 1); D *= (1 + .40 * rim)[..., None]
    rough = .74 - .12 * big * .5 + .1 * fine + .1 * f - .12 * np.exp(-e / 120)
    # front edge (long grain, hacked and dark) and end grain
    def edge(end):
        s = B if not end else A; yi, xi = np.meshgrid(np.arange(E) / (1.2 if not end else .5) + 300, np.arange(W) / (1. if not end else .55) % 2048, indexing='ij'); s = np.stack([nd.map_coordinates(s[..., c], [yi % 2048, xi], order=1, mode='grid-wrap') for c in range(3)], -1); l = gray(s); l = (l / l.mean()) ** 1.7
        if end: a_ = np.zeros((E, W)); [np.maximum(a_, .5 + .5 * np.sin(np.hypot(np.arange(W)[None] - cx, np.arange(E)[:, None] * 1.4 - cy) / 5.2 + 2.5 * fbm(E, W, 60, g, 3)) * 1. * (np.abs(np.arange(W)[None] - c0) < 250), out=a_) for cx, cy, c0 in ((236, 900, 230), (760, -500, 640), (1300, 1100, 1140), (1700, -700, 1600), (2300, 900, 2240))]; l = l * (.62 + .5 * a_)
        y = np.arange(E)[:, None] / E; n1, n2 = fbm(E, W, 110, g, 4), fbm(E, W, 12, g, 3); c = l[..., None] * np.array([.17, .105, .058]) * (1 + .25 * n1 + .15 * n2)[..., None]; c *= (1 - .55 * y ** 2.5 - .25 * np.exp(-y / .05))[..., None]; k_ = []
        for i in range(70): cut(k_, g.uniform(0, W), g.uniform(-10, 70), g.normal(math.pi / 2, .3), g.uniform(20, 80), g.uniform(1, 2.6), .9)
        for i in range(24 if end else 9): q = curve(g, g.uniform(0, W), g.uniform(0, E), (math.pi / 2 if end else 0) + g.normal(0, .08), g.uniform(60, 260), .2); [k_.append((*q[j], *q[j + 1], 1.8 - j * .2, 1.)) for j in range(len(q) - 1)]
        kk = nd.gaussian_filter(strokes(W, E, k_), .7); return c * (1 - .75 * np.clip(kk, 0, 1))[..., None], -5 * kk + n2 + l * .6
    f1, h1 = edge(False); f2, h2 = edge(True); D = np.concatenate([D, f1, f2]); rough = np.concatenate([rough, np.full((2 * E, W), .7, 'f4')]); N = np.concatenate([N, nrm(h1, .5, False), nrm(h2, .5, False)])
    save('block', D, r=rough); Image.fromarray(((N * .5 + .5) * 255 + .5).astype('u1')).save(f'{T}/block_nor.jpg', quality=95)
@job
def steel():
    n = 2048; g = np.random.default_rng(3); a = fbm(n, n, 600, g, 4); b = fbm(n, n, 60, g, 4); br = nd.gaussian_filter1d(g.normal(0, 1, (n, n)).astype('f4'), 40, axis=1, mode='wrap'); br /= br.std(); L = []
    for i in range(1700): x, y, t = g.uniform(0, n), g.uniform(0, n), g.normal(0, .5) if g.random() < .6 else g.uniform(0, 3.14); q = curve(g, x, y, t, g.gamma(2, 90) + 20, .25, 6); [L.append((*q[j], *q[j + 1], g.uniform(.4, 1.3), g.uniform(.15, .8))) for j in range(6)]
    for i in range(90):      # swirls of the scouring pad
        x, y, r0 = g.uniform(0, n), g.uniform(0, n), g.uniform(40, 170)
        for k in range(9): q = curve(g, x + g.normal(0, 14), y + g.normal(0, 14), g.uniform(0, 6.28), r0 * g.uniform(1.4, 3), g.uniform(1.2, 2.8), 9); [L.append((*q[j], *q[j + 1], .6, g.uniform(.08, .28))) for j in range(9)]
    s = strokes(n, n, L); spots = np.clip(fbm(n, n, 26, g, 3) - 1.75, 0, 1) * 1.8; grime = np.clip(.4 + .8 * a + .35 * b, 0, 1)
    d = .36 * (1 + .05 * br + .10 * a + .06 * b + .30 * s) * (1 - .28 * grime) * (1 - .5 * np.clip(spots, 0, 1)); col = np.stack([d * (1.0 + .05 * grime), d * .985, d * (.955 - .07 * grime)], -1); save('steel', col, h=.35 * br - 1.6 * s + 7 * a, k=.25, r=.34 + .10 * grime + .22 * s + .05 * b + .25 * np.clip(spots, 0, 1))
@job
def steel2():
    """carbon steel of the knives: ground across, dark patina towards the spine"""
    n = 1024; g = np.random.default_rng(31); br = nd.gaussian_filter1d(g.normal(0, 1, (n, n)).astype('f4'), 30, axis=0, mode='wrap'); br /= br.std(); a, b = fbm(n, n, 260, g, 4), fbm(n, n, 40, g, 4); L = []
    for i in range(500): q = curve(g, g.uniform(0, n), g.uniform(0, n), g.normal(math.pi / 2, .35), g.gamma(2, 60) + 20, .2, 6); [L.append((*q[j], *q[j + 1], g.uniform(.5, 1.6), g.uniform(.2, .9))) for j in range(6)]
    d = .34 * (1 + .06 * br + .16 * a + .08 * b + .35 * strokes(n, n, L)); save('steel2', np.stack([d, d * .985, d * .95], -1), r=np.full((n, n), .3, 'f4'))
def tiles(name, N, n, seed, dirt, crack, col=(.62, .60, .53), warmth=1.):
    g = np.random.default_rng(seed); p = n / N; yy, xx = np.meshgrid(np.arange(n), np.arange(n), indexing='ij'); i, j = (yy // p).astype(int), (xx // p).astype(int); u, v = (xx % p) / p, (yy % p) / p; e = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) * 100          # mm from the joint
    w = 1.1 + .25 * fbm(n, n, 40, g, 2); gr = 1 / (1 + np.exp((e - w) * 5)); tone = 1 + g.normal(0, .035, (N, N)); warm = g.normal(0, .02, (N, N)); odd = g.random((N, N)) < .05; tone[odd] *= g.uniform(.82, .93, odd.sum()); big, med, fine = fbm(n, n, n / 3, g, 4), fbm(n, n, n / 24, g, 4), fbm(n, n, 5, g, 3)
    D = np.array(col)[None, None] * tone[i, j][..., None] * np.stack([1 + warm[i, j], np.ones((n, n)), 1 - 2 * warm[i, j]], -1); D = D * (1 + .02 * med[..., None]); tx, ty = g.normal(0, .5, (N, N)), g.normal(0, .5, (N, N)); ht = 9 * np.clip(e / 2.2, 0, 1) ** .5 + tx[i, j] * u * 5 + ty[i, j] * v * 5 + .35 * med
    grout = np.array([.36, .29, .19]) * warmth * (1 + .3 * med + .15 * fine)[..., None]; D = D * (1 - gr[..., None]) + np.clip(grout, .02, 1) * gr[..., None]; L = []
    for k in range(crack):
        a, b = g.integers(0, N, 2); x0, y0 = b * p, a * p; q = [(x0 + g.uniform(.05, .95) * p, y0 + 2), (x0 + g.uniform(.2, .8) * p, y0 + g.uniform(.3, .7) * p), (x0 + g.uniform(.05, .95) * p, y0 + p - 2)]
        if g.random() < .5: q = [(y - y0 + x0, x - x0 + y0) for x, y in q]
        pts = []
        for m in range(2): pts += [(q[m][0] + (q[m + 1][0] - q[m][0]) * t / 5 + g.normal(0, p * .015), q[m][1] + (q[m + 1][1] - q[m][1]) * t / 5 + g.normal(0, p * .015)) for t in range(5)]
        pts.append(q[2]); L += [(*pts[m], *pts[m + 1], 1.4 * n / N / 128, .9) for m in range(len(pts) - 1)]
        if g.random() < .5: L += [(*q[1], x0 + (0 if g.random() < .5 else p), y0 + g.uniform(0, p), 1.2 * p / 128, .8)]
    c = nd.gaussian_filter(strokes(n, n, L), .5 * p / 128); D *= (1 - .8 * np.clip(c, 0, 1))[..., None]; run = nd.gaussian_filter1d(np.clip(fbm(n, n, 30, g, 3) - .55, 0, 2), p * 1.6, axis=0, mode='wrap'); near = np.exp(-e / 7); dd = np.clip(dirt * (.18 + .5 * np.clip(big + .2, 0, 2) + 1.5 * run + .55 * near * (1 + .6 * med)), 0, .9)[..., None]; D = D * (1 - dd) + D * np.array([.50, .36, .19]) * dd; save(name, D, h=ht - 5 * c + .1 * fine, k=.32, r=.16 + .6 * gr + .4 * dd[..., 0] + .03 * med)
@job
def tile(): tiles('tile', 16, 2048, 5, .85, 26)
@job
def tilefront(): tiles('tilefront', 8, 1024, 8, .5, 9, (.66, .65, .60))
@job
def plaster():
    d = lin(ph('painted_plaster_wall')); g = np.random.default_rng(2); n = 2048; a, b = fbm(n, n, 500, g, 4), fbm(n, n, 60, g, 4); run = nd.gaussian_filter1d(np.clip(fbm(n, n, 40, g, 3) - .3, 0, 2), 170, axis=0, mode='wrap'); m = np.clip(.35 + .45 * a + 1.2 * run + .1 * b, 0, .95)[..., None]; l = d.mean(-1, keepdims=True) / d.mean(); save('plaster', l ** 1.3 * (np.array([.46, .42, .33]) * (1 - m) + np.array([.19, .145, .085]) * m), h=ph('painted_plaster_wall', 'disp')[..., 0] * 12, r=np.full((n, n), .9, 'f4'))
@job
def floor(): d = lin(ph('concrete_floor_02')); save('floor', d * .55 * np.array([1, .97, .92]), r=np.clip(.55 + .8 * (d.mean(-1) - .1), .3, .9)); Image.open(f'{P}/concrete_floor_02/2k/nor.jpg').save(f'{T}/floor_nor.jpg')
@job
def shutter(): d = lin(ph('painted_metal_shutter')); g = np.random.default_rng(4); a = fbm(2048, 2048, 300, g, 4); b = np.clip(fbm(2048, 2048, 60, g, 4) - .7, 0, 1); d = d * (.8 + .2 * a)[..., None] * (1 - b[..., None]) + np.array([.12, .05, .02]) * b[..., None]; save('shutter', d, r=np.full((2048, 2048), .55, 'f4')); Image.open(f'{P}/painted_metal_shutter/2k/nor.jpg').save(f'{T}/shutter_nor.jpg')
@job
def iron(): d = lin(ph('worn_corrugated_iron')).mean(1, keepdims=True).repeat(2048, 1); r = lin(ph('rusty_metal_04')); m = np.clip((r[..., :1] / (r[..., 2:] + .02) - 1.5) * .8, 0, 1); save('iron', np.array([.25, .30, .28]) * (1 - m) + r * m * 1.3, r=np.full((2048, 2048), .6, 'f4'))
@job
def rust(): d = lin(ph('rusty_metal_04')); save('rust', d)
@job
def cloth():
    """white dishcloth, blue stripe near each long edge, greyed by years of use"""
    d = lin(ph('waffle_pique_cotton')); n = 1024; g = np.random.default_rng(6); l = d.mean(-1); l = (l / l.mean())[:n, :n]; l = np.asarray(Image.fromarray(l).resize((n, n))); x = np.arange(n) / n; s = np.zeros(n)
    for c, w in ((.14, .022), (.195, .008), (.86, .022), (.805, .008)): s = np.maximum(s, 1 / (1 + np.exp((np.abs(x - c) - w) * 700)))
    a, b = fbm(n, n, 260, g, 4), fbm(n, n, 50, g, 4); base = np.array([.50, .475, .40]); col = base * (1 - s[None, :, None]) + np.array([.055, .13, .30]) * s[None, :, None]; m = np.clip(.25 + .4 * a + .2 * b, 0, .8)[..., None]; save('cloth', l[..., None] ** 1.2 * (col * (1 - m) + col * np.array([.60, .50, .36]) * m), r=np.full((n, n), .85, 'f4'))
@job
def bag():
    """thin red-and-white plastic: narrow stripes down the bag, tiny creases"""
    n = 1024; g = np.random.default_rng(9); x = np.arange(n); w = (x / n * 16) % 1; s = 1 / (1 + np.exp((np.abs(w - .5) - .27) * 90)); cr = np.zeros((n, n), 'f4')
    for k in range(5): t = g.uniform(-.5, .5); yy, xx = np.meshgrid(np.arange(n), x, indexing='ij'); q = fbm(n, n, 200, g, 4); cr += 1 - np.clip(np.abs(((xx * math.cos(t) + yy * math.sin(t) * .3) / 130 + q * 1.4) % 1 - .5) * 9, 0, 1)
    col = np.array([.78, .74, .70]) * (1 - s[None, :, None]) + np.array([.62, .022, .02]) * s[None, :, None]; save('bag', col * (1 + .16 * cr - .10 * np.roll(cr, 6, 1))[..., None] * (1 + .08 * fbm(n, n, 120, g, 3))[..., None], r=np.full((n, n), .32, 'f4'))
@job
def sausage():
    n = 512; g = np.random.default_rng(12); a, b, c = fbm(n, n, 120, g, 4), fbm(n, n, 15, g, 2), fbm(n, n, 8, g, 2); fat = np.clip((b - .7) * 1.6, 0, 1) * .42; d = np.array([.27, .030, .018]) * (1 + .3 * a + .12 * c)[..., None]; d = np.clip(d, .01, 1) * (1 - fat[..., None]) + np.array([.55, .20, .12]) * fat[..., None]; save('sausage', d, h=2 * b + 3 * c, k=.3, r=.28 + .08 * a)
@job
def paper():
    """brown wrapping paper: creased"""
    n = 1024; g = np.random.default_rng(14); h = np.zeros((n, n), 'f4'); yy, xx = np.meshgrid(np.arange(n), np.arange(n), indexing='ij')
    for k in range(14): t = g.uniform(0, 3.14); c = g.uniform(-n, n); d = xx * math.cos(t) + yy * math.sin(t) - c + 40 * fbm(n, n, 300, g, 2); h += np.abs(((d / g.uniform(160, 420)) % 1) - .5) * g.uniform(10, 40)
    N = nrm(h, .5, True); f = fbm(n, n, 4, g, 2); a = fbm(n, n, 200, g, 4); sp = np.clip(a - .8, 0, 1)[..., None]; d = np.array([.40, .255, .135]) * (1 + .6 * (N[..., 1] * .7 + N[..., 0] * .5) + .05 * f + .06 * a)[..., None]; save('paper', np.clip(d, .02, 1) * (1 - .6 * sp) + np.array([.16, .085, .035]) * .6 * sp, h=h, k=.5, r=np.full((n, n), .8, 'f4'))
def font(n, s, w=None):
    f = ImageFont.truetype(F + n + '.ttf', s)
    if w: f.set_variation_by_axes([w])
    return f
def grub(im, k=.12, seed=1): a = lin(np.asarray(im.convert('RGB'), 'f4') / 255); g = np.random.default_rng(seed); h, w = a.shape[:2]; m = np.clip(.4 + .5 * fbm(h, w, w / 3, g, 4) + .3 * fbm(h, w, 14, g, 3), 0, 1)[..., None] * k; return a * (1 - m) + a * np.array([.55, .42, .24]) * m
@job
def dial():
    """face of the shop scale: 0-10 kg outside, catties inside, no maker"""
    n = 1024; im = Image.new('RGB', (n, n), (238, 233, 216)); d = ImageDraw.Draw(im); c = n / 2
    def at(a, r): a = math.radians(a - 90); return c + math.cos(a) * r, c + math.sin(a) * r
    d.ellipse([10, 10, n - 10, n - 10], outline=(30, 30, 30), width=5)
    for i in range(200): a = i * 1.8; L = 62 if i % 20 == 0 else 44 if i % 10 == 0 else 24; d.line([at(a, 488), at(a, 488 - L)], fill=(20, 20, 20), width=7 if i % 20 == 0 else 4 if i % 10 == 0 else 2)
    for i in range(10): d.text(at(i * 36, 372), str(i), font=font('goround', 92, 800), fill=(20, 20, 20), anchor='mm')
    d.ellipse([c - 296, c - 296, c + 296, c + 296], outline=(190, 25, 20), width=4)
    for i in range(160): a = i * 360 / 166.7; d.line([at(a, 294), at(a, 294 - (30 if i % 10 == 0 else 14))], fill=(190, 25, 20), width=5 if i % 10 == 0 else 2)
    for i in range(1, 16): d.text(at(i * 21.6, 238), str(i), font=font('goround', 36, 700), fill=(190, 25, 20), anchor='mm')
    d.text((c, c + 96), '台斤', font=font('goround', 44, 800), fill=(190, 25, 20), anchor='mm'); d.text((c, c - 120), '10 公斤', font=font('goround', 48, 800), fill=(20, 20, 20), anchor='mm'); d.text((c, c + 158), '非供交易使用', font=font('goround', 24, 600), fill=(60, 60, 60), anchor='mm'); save('dial', grub(im, .5, 3) * .8)
@job
def calc():
    """desk calculator seen from above, 700 x 980 (10 x 14 cm)"""
    im = Image.new('RGB', (700, 980), (196, 190, 172)); d = ImageDraw.Draw(im); d.rounded_rectangle([40, 44, 660, 250], 16, fill=(36, 38, 40)); d.rectangle([64, 74, 636, 206], fill=(126, 142, 112)); d.text((622, 142), '35.', font=font('goround', 110, 500), fill=(28, 34, 26), anchor='rm'); d.rounded_rectangle([420, 262, 660, 312], 6, fill=(48, 26, 22)); [d.line([(420 + i * 60, 262), (420 + i * 60, 312)], fill=(90, 70, 60), width=3) for i in range(1, 4)]
    K = [['%', 'M', 'M-', 'M+', 'AC'], ['7', '8', '9', '÷', 'C'], ['4', '5', '6', '×', '√'], ['1', '2', '3', '−', '+'], ['0', '00', '.', '=', '+']]
    for r, row in enumerate(K):
        for c, t in enumerate(row):
            x, y = 40 + c * 126, 344 + r * 122; f = (176, 50, 34) if t in ('AC', 'C') else (70, 72, 76) if t.isdigit() or t == '.' else (120, 118, 112)
            if (r, c) == (4, 4): continue
            hh = 226 if (r, c) == (3, 4) else 104; d.rounded_rectangle([x, y, x + 112, y + hh], 14, fill=f); d.text((x + 56, y + hh / 2), t, font=font('goround', 54, 700), fill=(236, 232, 220), anchor='mm')
    save('calc', grub(im, .7, 5) * .85)
@job
def radio():
    """pocket radio seen from the front, 1200 x 720 (15 x 9 cm)"""
    im = Image.new('RGB', (1200, 720), (34, 30, 28)); d = ImageDraw.Draw(im); d.rounded_rectangle([24, 24, 1176, 696], 40, outline=(150, 140, 118), width=8)
    d.rounded_rectangle([60, 64, 700, 656], 26, fill=(120, 112, 96)); 
    for y in range(24):
        for x in range(26): X, Y = 86 + x * 23.6 + (y % 2) * 11.8, 86 + y * 23.7; d.ellipse([X - 7, Y - 7, X + 7, Y + 7], fill=(16, 14, 13)) if X < 686 else None
    d.rounded_rectangle([740, 70, 1140, 330], 14, fill=(226, 214, 180)); [d.line([(764 + i * 7.1, 190), (764 + i * 7.1, 190 - (34 if i % 10 == 0 else 20 if i % 5 == 0 else 12))], fill=(30, 28, 26), width=3) for i in range(51)]
    for i, t in enumerate(('88', '92', '96', '100', '104', '108')): d.text((764 + i * 71, 130), t, font=font('goround', 34, 700), fill=(170, 30, 20), anchor='mm')
    for i, t in enumerate(('53', '70', '90', '120', '160')): d.text((784 + i * 80, 232), t, font=font('goround', 32, 700), fill=(30, 28, 26), anchor='mm')
    d.text((780, 290), 'AM', font=font('goround', 32, 800), fill=(30, 28, 26), anchor='mm'); d.text((1090, 290), 'FM', font=font('goround', 32, 800), fill=(170, 30, 20), anchor='mm'); d.line([(1002, 78), (1002, 322)], fill=(210, 40, 24), width=7); d.text((940, 372), '全波段收音機', font=font('goround', 40, 700), fill=(190, 178, 150), anchor='mm'); save('radio', grub(im, .4, 6))
@job
def clock():
    n = 768; im = Image.new('RGB', (n, n), (236, 232, 218)); d = ImageDraw.Draw(im); c = n / 2
    for i in range(60): a = math.radians(i * 6 - 90); r = 340 if i % 5 else 326; d.line([(c + math.cos(a) * 356, c + math.sin(a) * 356), (c + math.cos(a) * r, c + math.sin(a) * r)], fill=(20, 20, 20), width=4 if i % 5 else 10)
    for i in range(1, 13): a = math.radians(i * 30 - 90); d.text((c + math.cos(a) * 268, c + math.sin(a) * 268), str(i), font=font('goround', 84, 800), fill=(18, 18, 18), anchor='mm')
    save('clock', grub(im, .6, 7) * .85)
@job
def meter():
    n = 512; im = Image.new('RGB', (n, n), (222, 218, 204)); d = ImageDraw.Draw(im); d.rectangle([110, 130, 402, 210], fill=(20, 20, 20)); [(d.rectangle([118 + i * 57, 138, 166 + i * 57, 202], fill=(240, 240, 235) if i < 4 else (190, 30, 24)), d.text((142 + i * 57, 170), t, font=font('goround', 50, 700), fill=(10, 10, 10) if i < 4 else (240, 240, 240), anchor='mm')) for i, t in enumerate('04173')]; d.rectangle([80, 290, 432, 322], fill=(60, 60, 60)); d.rectangle([90, 299, 422, 311], fill=(190, 190, 190)); d.rectangle([240, 299, 262, 311], fill=(200, 30, 20)); d.text((256, 250), '瓩時', font=font('goround', 34, 700), fill=(30, 30, 30), anchor='mm'); d.text((256, 372), '110V  60Hz', font=font('goround', 28, 600), fill=(60, 60, 60), anchor='mm'); save('meter', grub(im, .5, 8) * .8)
@job
def tin():
    """biscuit tin, side strip: dark red, gold bands and flowers"""
    w, h = 1536, 320; im = Image.new('RGB', (w, h), (126, 18, 16)); d = ImageDraw.Draw(im); gold = (196, 146, 60); [d.rectangle([0, y, w, y + t], fill=gold) for y, t in ((14, 8), (30, 3), (h - 34, 3), (h - 24, 8))]
    for i in range(8):
        x, y = 96 + i * 192, h / 2
        for k in range(8): a = k * math.pi / 4; d.ellipse([x + math.cos(a) * 40 - 21, y + math.sin(a) * 40 - 21, x + math.cos(a) * 40 + 21, y + math.sin(a) * 40 + 21], fill=(226, 190, 120) if i % 2 else (228, 214, 186))
        d.ellipse([x - 18, y - 18, x + 18, y + 18], fill=(150, 60, 24)); [d.ellipse([x + 96 - 9 , y + s * 60 - 9, x + 96 + 9, y + s * 60 + 9], fill=gold) for s in (-1, 0, 1)]
    save('tin', grub(im, .5, 9))
for f in JOBS:
    if not ONLY or f.__name__ in ONLY: f()
