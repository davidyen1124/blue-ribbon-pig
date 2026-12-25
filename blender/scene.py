"""The pork stall -> build/scene.blend.  ./blender.sh -P scene.py    (all numbers three.js metres, origin = middle of the block's top; see docs/3D.md)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from shapes import *
random.seed(7); np.random.seed(7); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; RU = random.uniform; T3 = lambda *p: Vector(p)
FY, CY, WZ = -1.0, -.14, -1.75           # floor, counter top, back wall
# ---------------- surfaces
surf('block', 1, .7, .8, True); surf('steel', .75, .4, .5, True, .4); surf('tile', 1.6, .3, 1., True); surf('tilefront', .8, .3, 1., True); surf('plaster', 2., .9, 1.); surf('floor', 2., .6, 1., True); surf('iron', 1., .6); surf('rust', .5, .7); surf('cloth', 1, .85); surf('bag', 1, .3); surf('sausage', .09, .28, .8); surf('paper', .5, .8, 1.)
surf('dial', 1, .3); surf('calc', 1, .45); surf('radio', 1, .5); surf('clock', 1, .4); surf('meter', 1, .4); surf('tin', 1, .3)
def flat(n, c, r, m=0.): return surf(n, 1, r, col=c, metal=m)
flat('green', (.105, .235, .150), .38); flat('chrome', (.50, .49, .47), .25, .45); surf('blade', .33, .3, 0, False, .3, tex='steel2'); flat('edge', (.62, .62, .60), .25, .3); flat('handle', (.155, .062, .026), .5); flat('black', (.022, .021, .020), .45); flat('string', (.46, .38, .25), .9); flat('redplastic', (.50, .018, .014), .35); flat('cream', (.55, .49, .36), .5); flat('china', (.70, .69, .64), .12); flat('blue', (.03, .08, .28), .15); flat('brass', (.42, .29, .11), .35, .7); flat('coin', (.36, .345, .31), .3, .35)
flat('cardback', (.34, .23, .125), .9); flat('tagback', (.50, .40, .24), .9); flat('white', (.55, .53, .47), .6); flat('alu', (.38, .38, .37), .4, .5); flat('postgreen', (.075, .16, .125), .5); flat('hole', (.012, .011, .010), .9); flat('apron', (.055, .10, .20), .9); flat('apron2', (.42, .39, .32), .9); flat('pen', (.03, .08, .33), .3); flat('needle', (.55, .03, .02), .4); flat('rubber', (.018, .018, .018), .8); flat('scooter', (.030, .036, .050), .3); flat('dark', (.035, .032, .028), .9); flat('wire', (.09, .085, .08), .45, .4); flat('cooker', (.42, .10, .05), .3)
def art(n, r=.75):
    m = surf('art_' + n, 1, r, col=(1, 1, 1)); i = m.node_tree.nodes.new('ShaderNodeTexImage'); p = f'{ROOT}/art/tex/{n}.png'
    if os.path.exists(p): i.image = img(p); m.node_tree.links.new(i.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return 'art_' + n
def glowmat(n, col, r, trans=0.):
    """plastic that lets light through: half reflects, half passes on"""
    m = surf(n, 1, r, col=col)
    if trans: nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeBsdfTranslucent'); t.inputs[0].default_value = (*col, 1); x = nt.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value = trans; o = nt.nodes['Material Output']; nt.links.new(b.outputs[0], x.inputs[1]); nt.links.new(t.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], o.inputs[0])
    return m
glowmat('shade', (.60, .020, .012), .33, .34); glowmat('bulb', (.8, .72, .58), .3); glowmat('altar', (.55, .02, .015), .3)
m = glowmat('shadein', (.050, .0014, .0009), .4, .42); m.node_tree.nodes['Translucent BSDF'].inputs[0].default_value = (.70, .05, .02, 1); m['glb'] = [.58 * a + .42 * b for a, b in zip((.050, .0014, .0009), (.70, .05, .02))]          # dark red inside, but lets light through: the page's colour is the sum
def fin(g, name, grp, smooth=35, **k): o = g.done(name, smooth=smooth, **k); o['grp'] = grp; return o
def mover(g, name, pos, rot=(0, 0, 0), parent=None, smooth=35):
    """empty (the pivot, exact name) + mesh child <name>_mesh"""
    e = empty(name, pos, parent); e.rotation_mode = 'QUATERNION'; f = Frame((0, 0, 0), rot); M = Matrix([[1, 0, 0], [0, 0, -1], [0, 1, 0]]); e.rotation_quaternion = (M @ f.m @ M.transposed()).to_quaternion(); o = g.done(name + '_mesh', smooth=smooth); o['grp'] = 'movers'; o.parent = e; return e
# ================================================================ the block
G = Geo(); W, D0, D1, TH = .575, -.33, .29, .14; BW, BH = 2560, 2004; nx, nz = 84, 46; IN = .007
def smooth(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def top(x, z):
    q = max(smooth(.375, .50, abs(x)), smooth(.185, .27, z), smooth(.215, .31, -z)); n = noise.noise(Vector((x * 7, z * 7, 1))) * .0011 + noise.noise(Vector((x * 26, z * 26, 4))) * .0004
    dip = .0062 * smooth(.38, .50, abs(x)) * math.exp(-((z + .02) / .17) ** 2) * (1 if x > 0 else .75); return (n - dip) * q
def chip(a, b, c): n = noise.noise(Vector((a * 9, b * 9, c))); m = noise.noise(Vector((a * 38, b * 38, c + 3))); return .0016 * n + .0032 * max(0, m - .25)
def bx(i): return -W + IN + (2 * W - 2 * IN) * i / nx
def bz(j): return D0 + IN + (D1 - D0 - 2 * IN) * j / nz
def tuv(x, z): return ((x + W) / (2 * W), 1 - (z - D0) / (D1 - D0) * 1380 / BH)
P = [[Vector((bx(i), top(bx(i), bz(j)), bz(j))) for i in range(nx + 1)] for j in range(nz + 1)]
for j in range(nz):
    for i in range(nx): q = [P[j + 1][i], P[j + 1][i + 1], P[j][i + 1], P[j][i]]; G.poly(q, 'block', [tuv(p.x, p.z) for p in q])
loop = [(i, nz) for i in range(nx)] + [(nx, j) for j in range(nz, 0, -1)] + [(i, 0) for i in range(nx, 0, -1)] + [(0, j) for j in range(nz)]        # front, right, back, left
def rim(ij, lay):
    i, j = ij; p = P[j][i]; ox, oz = (i == nx) - (i == 0), (j == nz) - (j == 0); k = chip(p.x, p.z, 0); r = IN - k * 1.
    if lay == 0: return p
    f, y = {1: (.62, -.0022), 2: (1., -.0085), 3: (1., -.045), 4: (.96, -TH + .006), 5: (.6, -TH)}[lay]; k2 = chip(p.x, p.z + y * 3, y * 9) * (lay in (2, 3)); return Vector((p.x + ox * (r * f - k2), y - k * .6 * (lay < 3), p.z + oz * (r * f - k2)))
for a in range(len(loop)):
    b = (a + 1) % len(loop); L0, L1 = loop[a], loop[b]; end = L0[0] == L1[0]
    for l in range(5):
        q = [rim(L0, l + 1), rim(L1, l + 1), rim(L1, l), rim(L0, l)]
        if l == 0: uv = [tuv(p.x, p.z) for p in q]
        else: uv = [((((p.z - D0) / .62 * 1380 + (1180 if p.x > 0 else 0)) / BW) if end else (p.x + W) / (2 * W), 1 - (min(1, max(.012, -p.y / TH)) * 304 + (1696 if end else 1384)) / BH) for p in q]
        G.poly(q, 'block', uv)
fin(G, 'block_top', 'block', smooth=50)
# ================================================================ the counter: folded steel sheet over a tiled base
G = Geo(); Z0, Z1, CX = -.5, .42, 1.2; prof = [(Z0, CY - .05), (Z0, CY - .012), (Z0 + .004, CY - .003), (Z0 + .012, CY)] + [(Z0 + .012 + (Z1 - .035 - Z0) * k / 16, CY) for k in range(1, 17)] + [(Z1 - .023 + .023 * math.sin(math.radians(a)), CY - .023 + .023 * math.cos(math.radians(a))) for a in (18, 36, 54, 72, 90)] + [(Z1, CY - .062), (Z1 - .012, CY - .064)]
NX = 60; L = [0]; [L.append(L[-1] + math.hypot(b[0] - a[0], b[1] - a[1])) for a, b in zip(prof, prof[1:])]
def cp(i, k):
    x = -CX + 2 * CX * i / NX; z, y = prof[k]; fl = 3 <= k <= 19; d = noise.noise(Vector((x * 3.1, z * 3.3, 2))) * .0022 + noise.noise(Vector((x * 9, z * 9, 7))) * .0009; ed = noise.noise(Vector((x * 6, 3, 1))) * .0025 * (k >= 20)
    return Vector((x, y - abs(d) * fl * smooth(.56, .64, abs(x)) - (.0015 * fl), z + ed))
for k in range(len(prof) - 1):
    for i in range(NX):
        q = [cp(i, k + 1), cp(i + 1, k + 1), cp(i + 1, k), cp(i, k)]
        if all(abs(p.x) < .55 and -.31 < p.z < .27 for p in q): continue
        G.poly(q, 'steel', [(p.x / .75, l / .75) for p, l in zip(q, (L[k + 1], L[k + 1], L[k], L[k]))])
fin(G, 'counter_top', 'counter', smooth=40)
G = Geo(); G.poly([(-1.18, FY, .385), (1.18, FY, .385), (1.18, CY - .05, .385), (-1.18, CY - .05, .385)], 'tilefront', [(x / .8, (y - CY + .05) / .8) for x, y in ((-1.18, FY), (1.18, FY), (1.18, CY - .05), (-1.18, CY - .05))], n=(0, 0, 1))
for s in (-1, 1): G.poly([(s * 1.18, FY, .385), (s * 1.18, FY, -.48), (s * 1.18, CY - .05, -.48), (s * 1.18, CY - .05, .385)], 'tilefront', n=(s, 0, 0))
G.poly([(-1.18, FY, -.48), (1.18, FY, -.48), (1.18, CY - .05, -.48), (-1.18, CY - .05, -.48)], 'dark', n=(0, 0, -1)); fin(G, 'counter_front', 'counter')
# ---------------- on the counter
C = Geo()
# dial scale: cast green housing, big face, steel pan
SX, SZ = -.745, -.315; f = Frame((SX, CY, SZ), (0, 9, 0)); O = []
for a, b in ((-.125, .012), (-.118, .03), (-.108, .10)): O.append((a, b))
for k in range(13): a = math.radians(200 - k * 220 / 12); O.append((.108 * math.cos(a), .128 + .108 * math.sin(a)))
O += [(.108, .10), (.118, .03), (.125, .012)]; O = [O[0]] + [p for p, q in zip(O[1:], O) if math.hypot(p[0] - q[0], p[1] - q[1]) > .004]; n = len(O); cx, cy = 0, .115
def hous(k, z, s): return [f(cx + (x - cx) * s, cy + (y - cy) * s, z) for x, y in O]
R = [hous(0, -.055, .93), hous(0, -.048, 1.), hous(0, .046, 1.), hous(0, .054, .965), hous(0, .057, .92)]
for a, b in zip(R, R[1:]):
    for i in range(n): j = (i + 1) % n; C.poly([a[i], b[i], b[j], a[j]], 'green')
C.poly(R[-1][::-1], 'green'); C.poly(R[0], 'green')
C.box(tuple(f(0, .010, 0)), (.27, .02, .135), 'green', rot=(0, 9, 0), bevel=.006)
for sx in (-1, 1):
    for sz in (-1, 1): p = f(sx * .11, 0, sz * .05); C.cyl((p.x, CY, p.z), (p.x, CY + .006, p.z), .012, 'rubber', 10)
dg = Geo(); lathe(dg, [(.0885, .0), (.0885, .008), (.0865, .0105), (.083, .0095), (.0815, .004)], (0, 0, 0), 'chrome', 40, axis='z'); m = 40; dg.poly([(math.cos(k / m * 6.2832) * .083, math.sin(k / m * 6.2832) * .083, .0035) for k in range(m)], 'dial', [(.5 + .5 * math.cos(k / m * 6.2832), .5 + .5 * math.sin(k / m * 6.2832)) for k in range(m)]); DC = (0, .130, .0572); into(C, dg, lambda p: f(Vector(p) + Vector(DC)))
pn = Geo(); lathe(pn, [(.020, .232), (.020, .262), (.012, .266), (.012, .284)], (0, 0, 0), 'chrome', 16); [pn.box((0, .285, 0), (.17, .006, .016), 'chrome', rot=(0, a, 0), bevel=.002) for a in (45, -45)]; lathe(pn, [(0, .288), (.085, .288), (.128, .306), (.140, .314), (.1415, .3165), (.140, .3175), (.127, .3085), (.084, .2905), (0, .2905)], (0, 0, 0), 'steel', 44, tile=.5); into(C, pn, f)
ng = Geo(); ng.poly([(-.0022, -.022, 0), (.0022, -.022, 0), (.0009, .072, 0), (-.0009, .072, 0)], 'needle'); ng.poly([(.0022, -.022, -.0006), (-.0022, -.022, -.0006), (-.0009, .072, -.0006), (.0009, .072, -.0006)], 'needle'); lathe(ng, [(.0065, -.001), (.0065, .0015), (.004, .003), (0, .003)], (0, 0, 0), 'chrome', 14, axis='z'); mover(ng, 'needle', f(DC[0], DC[1], DC[2] + .0062), (0, 9, 0))
# radio on its back, aerial out
f = Frame((-.672, CY, .175), (0, 14, 0)); rslab(C, f, .15, .036, .09, .008, 'black', 'radio', edge=.003); rslab(C, Frame(f(.044, .036, .021), (0, 14, 0)), .0, .0, .0, .0, 'black') if False else None
for x, z in ((.034, .022), (.055, .022)): p = f(x, .036, z); lathe(C, [(.0088, 0), (.0088, .005), (.0075, .0062), (0, .0062)], p, 'chrome', 18)
a, b = f(.070, .030, -.047), f(-.115, .012, -.075); C.cyl(tuple(a), tuple(a + (b - a) * .45), .0028, 'chrome', 8); C.cyl(tuple(a + (b - a) * .45), tuple(b), .0018, 'chrome', 8); C.cyl(tuple(b), tuple(b + (b - a).normalized() * .006), .0032, 'chrome', 8)
tube(C, spline([f(-.076, .012, .01), f(-.10, .004, .02), f(-.125, .003, -.03), f(-.14, .003, -.12), f(-.21, .003, -.2)]), .0018, 'black', 6)        # its wire
# calculator on the left end of the block
f = Frame((-.492, top(-.49, -.02) + .0015, -.035), (0, 11, 0)); rslab(C, f, .10, .016, .14, .007, 'cream', 'calc', edge=.002)
for r in range(5):
    for c in range(5):
        if (r, c) == (4, 4): continue
        x0, y0 = 40 + c * 126, 344 + r * 122; hh = 226 if (r, c) == (3, 4) else 104; cx, cz = ((x0 + 56) / 700 - .5) * .10, ((y0 + hh / 2) / 980 - .5) * .14; w, d = 112 / 7000, hh / 7000; k = .0032; e = .0012; u = lambda x, z: (x / .10 + .5, .5 - z / .14)
        A = [(cx + sx * w / 2, .016, cz + sz * d / 2) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; B = [(cx + sx * (w / 2 - e), .016 + k, cz + sz * (d / 2 - e)) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; C.poly([f(p) for p in B], 'calc', [u(p[0], p[2]) for p in B])
        for i in range(4): j = (i + 1) % 4; q = [A[i], A[j], B[j], B[i]]; C.poly([f(p) for p in q], 'calc', [u(p[0] * .5 + cx * .5, p[2] * .5 + cz * .5) for p in q])
# pen on a string tied to a nail in the block's edge
y = top(-.45, .15) + .0045; a, b = T3(-.545, y, .175), T3(-.415, y + .001, .125); d = b - a; tube(C, [a, a + d * .04, a + d * .05, a + d * .84, a + d * .86, a + d * .97, b], [.0034, .0036, .0042, .0042, .0040, .0016, .0006], 'pen', 10); C.cyl(tuple(a - d * .02), tuple(a + d * .06), .0046, 'white', 10)
s_ = [a + T3(-.002, .001, .002), T3(-.556, y, .200), T3(-.535, y - .002, .232), T3(-.500, y - .003, .235), T3(-.497, y - .003, .262), T3(-.525, y - .004, .280), T3(-.532, -.006, .2925), T3(-.533, -.024, .2925)]; tube(C, spline(s_), .0009, 'string', 5); C.cyl((-.533, -.026, .285), (-.533, -.026, .297), .0016, 'wire', 8); C.cyl((-.533, -.026, .297), (-.533, -.026, .2985), .0035, 'wire', 8)
# tea cup with a lid, left back of the block
x, z = -.503, -.225; y = top(x, z) - .0005; lathe(C, [(0, 0), (.026, 0), (.028, .003), (.033, .03), (.0365, .066), (.0372, .072), (.0355, .072), (.034, .066)], (x, y, z), 'china', 34); lathe(C, [(.0395, .0725), (.0398, .0745), (.034, .080), (.018, .0855), (.0075, .087), (.006, .092), (.0095, .0975), (.008, .102), (0, .1035)], (x, y, z), 'china', 34)
for h, r in ((.058, .0360), (.0545, .0357), (.013, .0304)): lathe(C, [(r, h), (r + .0004, h + .0018 if h != .0545 else h + .0008)], (x, y, z), 'blue', 34)
lathe(C, [(.0344, .0801), (.0302, .0820)], (x, y, z), 'blue', 34); tube(C, spline([(x - .0345, y + .056, z + .004), (x - .054, y + .056, z + .008), (x - .060, y + .038, z + .009), (x - .050, y + .020, z + .008), (x - .031, y + .018, z + .004)]), .0042, 'china', 9)
# damp cloth, folded three times, right front of the block; the sharpening steel beside it
f = Frame((.517, top(.5, .16) + .0005, .165), (0, -7, 0))
for l in range(4):
    w, d = .098 - .004 * l + RU(-.003, .003), .150 - .005 * l + RU(-.004, .004); ox, oz, h0 = RU(-.003, .003), RU(-.004, .004), l * .0052; N = 15; M = 9
    def cl(u, v, w=w, d=d, ox=ox, oz=oz, h0=h0, l=l):       # u round the section (x), v along z; a soft flat roll
        z = (v - .5) * d + oz + .003 * noise.noise(Vector((u * 3, l * 5, v * 2))); a = u * 2 * math.pi; ex = .45; c, s = math.cos(a), math.sin(a); xx = math.copysign(abs(c) ** ex, c) * w / 2; yy = math.copysign(abs(s) ** .8, s) * .0032; e = min(v, 1 - v) * d; k = min(1, e / .003) ** .5 if e < .003 else 1
        return f(xx + ox, h0 + .0036 + yy * (.35 + .65 * k) + .0022 * noise.noise(Vector((xx * 38, z * 30, l * 3 + 2))) * (s > 0) + (.0012 * l * noise.noise(Vector((xx * 14, z * 14, 9)))), z)
    sheet(C, cl, 28, 18, 'cloth', uv=lambda u, v, l=l: ((.06 + .4 * v + .5 * (l % 2)) % 1., .1 + .55 * u))
    for v in (0, 1): c0 = [cl(k / 28, v) for k in range(28)]; C.poly(c0 if v else c0[::-1], 'cloth', [(.05, .3 + .01 * k) for k in range(28)])
x = .437; y = top(x, .14) + .0125; a, b = T3(x + .004, y - .0065, -.045), T3(x + .0, y - .0005, .150); lathe_r = [.0012, .0052, .0056, .0056]; tube(C, [a, a + (b - a) * .02, a + (b - a) * .06, b], lathe_r, 'blade', 14); h = (b - a).normalized(); tube(C, [b, b + h * .004, b + h * .0041, b + h * .010], [.0150, .0150, .0095, .0090], 'chrome', 18); tube(C, [b + h * t for t in (.010, .014, .035, .065, .090, .104, .112, .114)], [.0088, .0105, .0122, .0108, .0118, .0128, .0105, .004], 'handle', 16)
# biscuit tin with coins, right
x, z = .695, -.150; y = CY; lathe(C, [(.086, 0), (.0875, .002), (.0875, .055), (.0885, .0565), (.0875, .058), (.086, .0565)], (x, y, z), 'tin', 48, uv01=True); lathe(C, [(.086, .0565), (.086, .003), (0, .003)], (x, y, z), 'alu', 48)
def coin(c, r, tilt=(0, 0, 0), m='coin'): q = Geo(); lathe(q, [(r, 0), (r, .0016), (r * .92, .0018), (r * .88, .0014), (0, .0014)], (0, 0, 0), m, 14); into(C, q, Frame(c, tilt))
for i in range(42): a, q = RU(0, 6.28), .070 * math.sqrt(random.random()); coin((x + math.cos(a) * q, y + .004 + .012 * random.random() * (1.2 - q / .07) + .0002 * i, z + math.sin(a) * q), random.choice((.0100, .0110, .0130, .0140)), (RU(-22, 22), 0, RU(-22, 22)), 'brass' if random.random() < .16 else 'coin')
for a, b, r in ((.462, -.285, .0130), (.480, -.262, .0110), (-.432, .066, .0140), (-.446, .092, .0110), (-.431, .0915, .0100)): coin((a, top(a, b) + .0003, b), r)
f = Frame((x + .085, CY + .001, z + .16), (0, 30, 0)); lathe(C, [(.089, .0), (.090, .002), (.090, .012), (.088, .014)], tuple(f(0, 0, 0)), 'cooker', 40); lathe(C, [(.088, .014), (.080, .0145)], tuple(f(0, 0, 0)), 'brass', 40); lathe(C, [(.080, .0145), (.078, .0135), (0, .0135)], tuple(f(0, 0, 0)), 'cooker', 40)          # its lid
# price signs on wire stands at the back edge of the block
for i, (x, ry) in enumerate(((-.42, 8), (.42, -9))):
    n = f'sign-{i + 1}'; f = Frame((x, .0, -.322), (0, ry, 0)); g = Frame(f(0, .105, .0), (-13, 0, 0)); g.m = f.m @ g.m; card(C, g, .150, .1067, art(n), 'cardback', .0024, .004, 5)
    for s in (-1, 1): tube(C, spline([f(s * .036, .001, .012), f(s * .036, .0016, -.022), f(s * .034, .010, -.030), f(s * .030, .085, -.018), f(s * .030, .150, -.017), f(s * .030, .160, -.013), f(s * .030, .156, -.004), f(s * .030, .147, -.0045)], 4), .0012, 'wire', 6)
    tube(C, [f(-.036, .001, .012), f(.036, .001, .012)], .0012, 'wire', 6)
# pole with the plastic bags, right back
px, pz = .905, -.44; C.cyl((px, CY, pz), (px, .46, pz), .0085, 'wire', 12); C.box((px, CY - .004, pz), (.05, .012, .05), 'wire', bevel=.003); tube(C, spline([(px, .455, pz), (px - .05, .462, pz + .015), (px - .105, .452, pz + .03), (px - .118, .468, pz + .034)]), .0038, 'wire', 8); HX, HY, HZ = px - .100, .449, pz + .029
for l in range(7):         # each bag: two handles gathered on the hook, belly hanging in folds
    rn = [RU(-1, 1) for _ in range(6)]; zz = HZ + .004 + .0055 * l; w0 = .088 + .006 * rn[0]; ln = .43 + .014 * rn[1]; ry = rn[2] * .10
    def bagf(u, v, zz=zz, w0=w0, ln=ln, rn=rn, l=l):
        s = (u - .5) * 2; k = smooth(.0, .42, v); w = .006 + (w0 - .006) * k ** .8; w *= 1 + .06 * math.sin(v * 7 + rn[3] * 3); fold = (1 - .55 * k) * .012 * math.sin(s * 9 + rn[4] * 3) + .0075 * math.sin(s * 5.2 + v * 2.2 + rn[5] * 3 + l * .5) * k + .004 * noise.noise(Vector((s * 3, v * 9, l * 2.1))); sg = .022 * k * (1 - abs(s) ** 2) * .5
        x = HX + s * w + .010 * rn[2] * v + ry * s * .02; return Vector((x, HY - v * ln + .012 * abs(s) * k * math.sin(s * 4 + rn[1] * 4) - .015 * k * (1 - v) * s * s, zz + fold + sg * (l / 8) - .006 * v))
    sheet(C, bagf, 24, 22, 'bag', uv=lambda u, v: (u * .97, 1 - v), double=.0006)
fin(C, 'counter_props', 'counter', smooth=42)
# ---------------- cleaver, sunk by its front corner
K = Geo(); LB, HB = .195, .098; Oc = [(-LB / 2, .004), (-LB / 2 + .006, .0), (LB / 2 - .010, .0014), (LB / 2, .012), (LB / 2 + .002, HB * .70), (LB / 2 - .006, HB - .004), (-LB / 2 + .012, HB), (-LB / 2, HB - .008)]; tk = lambda y: .0003 if y < .006 else .0003 + .0014 * min(1, (y - .006) / .055)
rows = [0., .0035, .012, .030, .060, HB]
def xr(y, s):        # blade outline left and right at height y
    if s < 0: return -LB / 2 + (.006 * (1 - y / .004) if y < .004 else 0) + (.012 * ((y - HB + .008) / .008) if y > HB - .008 else 0)
    return LB / 2 - (.010 * (1 - y / .012) if y < .012 else 0) - (.007 * ((y - HB * .7) / (HB * .3)) if y > HB * .7 else 0)
for s in (1, -1):
    for a, b in zip(rows, rows[1:]): q = [(xr(a, -1), a, s * tk(a)), (xr(a, 1), a, s * tk(a)), (xr(b, 1), b, s * tk(b)), (xr(b, -1), b, s * tk(b))]; K.poly(q if s > 0 else q[::-1], 'edge' if b < .02 else 'blade')
for a, b in zip(rows, rows[1:]):
    for sd in (-1, 1): q = [(xr(a, sd), a, tk(a)), (xr(a, sd), a, -tk(a)), (xr(b, sd), b, -tk(b)), (xr(b, sd), b, tk(b))]; K.poly(q if sd > 0 else q[::-1], 'blade')
K.poly([(xr(HB, -1), HB, tk(HB)), (xr(HB, 1), HB, tk(HB)), (xr(HB, 1), HB, -tk(HB)), (xr(HB, -1), HB, -tk(HB))], 'blade')
hy = HB * .60; hx = lambda t: T3(LB / 2 + t, hy + .012 * t / .12, 0); tube(K, [hx(t) for t in (-.004, .010, .026, .027)], [.0045, .0060, .0095, .0125], 'blade', 14); tube(K, [hx(t) for t in (.027, .031, .055, .085, .112, .124, .128)], [.0125, .0140, .0150, .0142, .0155, .0140, .006], 'handle', 16)
mover(K, 'cleaver', (.512, .0125, -.165), (-9, 17, 14))
# ================================================================ steel frame: posts, rail, hooks, what hangs there
B = Geo(); RY, RZ, LY, LZ = 1.06, -.62, 1.68, -.38
for s in (-1, 1): B.box((s * 1.17, (FY + 1.78) / 2, RZ), (.042, 1.78 - FY, .042), 'postgreen', bevel=.004, skip=((0, -1, 0),)); B.box((s * 1.17, LY + .035, (RZ + .42) / 2 - .0), (.036, .036, 1.02), 'postgreen', bevel=.003); B.box((s * 1.17, RY - .002, RZ + .026), (.05, .05, .012), 'postgreen', bevel=.002)
B.cyl((-1.17, RY, RZ), (1.17, RY, RZ), .0125, 'steel', 16); B.box((0, LY + .015, LZ), (2.34, .03, .03), 'postgreen', bevel=.003); B.box((0, LY + .035, .38), (2.34, .03, .03), 'postgreen')
def hook(x, r=.0135, turn_=0, l=.030):
    a = math.radians(turn_); P = []
    for k in range(9): t = math.radians(-35 + k * 235 / 8); P.append((math.cos(t) * r, RY - .0015 + math.sin(t) * r + .0015))
    e = P[-1]; Q = [(e[0] + .001, e[1] - l * .5), (r * .4, e[1] - l), (r * .95, e[1] - l - .006)] ; cx, cy = 0, RY - r - l - .018
    P = [(-p, q) for p, q in P][::-1]; low = [(math.cos(t) * r, cy + math.sin(t) * r) for t in [math.radians(170 + k * 215 / 8) for k in range(9)]]; pts = [(p, q) for p, q in P[::-1]]; pts = pts[::1]
    S = [(math.cos(math.radians(t)) * r, RY + math.sin(math.radians(t)) * r) for t in range(205, -31, -25)][::-1]; S = S + [(-r * .9, RY - r * 1.3), (-r * .3, RY - r - l * .55), (r * .6, cy + r * 1.1), (r, cy + r * .4)] + [(math.cos(math.radians(t)) * r, cy + math.sin(math.radians(t)) * r) for t in range(0, -201, -25)]
    tube(B, spline([T3(x + p * math.sin(a), q, RZ + p * math.cos(a)) for p, q in S], 2), .0021, 'chrome', 7); return cy - r          # y of the hook's inner bottom
for x, t in ((-.585, 12), (-.53, -20), (-.315, 8), (-.10, -14), (.095, 18), (.285, -6), (.50, 10), (.545, -25), (.585, 30)): hook(x, turn_=t)
def tag(n, x, w, h, drop, ry):
    y0 = hook(x, turn_=ry * 1.5) + .004; f = Frame((x, y0 - drop - h / 2, RZ + .004), (-3, ry, RU(-3, 3))); card(B, f, w, h, art(n), 'tagback', .0008, .003, 5, .004); p = f(0, h / 2 - .008, .001); q = T3(x, y0, RZ + .001)
    for s in (-1, 1): tube(B, spline([q + T3(0, 0, .002 * s), (q + p) / 2 + T3(.0035 * s, 0, .001 * s), p + T3(0, 0, .0006 * s)], 4), .0007, 'string', 5)
for n, x, w, h, d, r in (('tag-1', -.420, .075, .110, .024, 7), ('tag-2', -.205, .075, .110, .020, -6), ('tag-3', .205, .075, .110, .026, 5), ('tag-4', .350, .075, .110, .018, -8), ('tag-5', 0, .096, .141, .034, 2)): tag(n, x, w, h, d, r)
def bow(p, q, sag, n=9): p, q = Vector(p), Vector(q); return [p + (q - p) * k / n + T3(0, -sag * 4 * (k / n) * (1 - k / n), 0) for k in range(n + 1)]
def link(a, b, bend, r=.0155):          # one sausage from a to b
    a, b = Vector(a), Vector(b); d = b - a; n = 11; s = Vector((math.cos(bend[1]), 0, math.sin(bend[1]))); P = [a + d * k / n + s * bend[0] * math.sin(math.pi * k / n) for k in range(n + 1)]; tube(B, P, [max(.0022, r * (1 - abs(2 * k / n - 1) ** 5.5) ** .5) * (1 + .05 * noise.noise(Vector((k * .6, a.x * 40, a.y * 9)))) for k in range(n + 1)], 'sausage', 12, tile=.09)
for hx_, cols in ((-.79, 4), (-.70, 3)):
    y0 = hook(hx_, turn_=5) + .002
    for c in range(cols):
        a = c / cols * 6.28 + hx_ * 9; o = T3(math.cos(a) * .020, 0, math.sin(a) * .017); y = y0 - RU(.0, .012); p = T3(hx_, y, RZ) + o * .3
        tube(B, spline([T3(hx_, y0 + .004, RZ), p]), .0013, 'string', 5)
        for k in range(4 + (c % 2) - (hx_ > -.75)): l = RU(.098, .116); q = T3(hx_ + o.x * (1.2 + .25 * k) + RU(-.004, .004), p.y - l, RZ + o.z * (1.2 + .25 * k) + RU(-.004, .004)); link(p, q, (RU(.004, .013), a + RU(-.6, .6))); r = q + T3(RU(-.003, .003), -.007, RU(-.003, .003)); tube(B, [q, r], .0018, 'string', 5); p = r
y0 = hook(.80, turn_=8) + .002; hg = Geo(); pr = [(0, -.395), (.030, -.392), (.060, -.372), (.082, -.335), (.090, -.29), (.086, -.24), (.072, -.185), (.052, -.13), (.036, -.09), (.026, -.062), (.022, -.045), (.030, -.030), (.036, -.018), (.022, -.022), (.004, -.03)]
lathe(hg, pr, (0, 0, 0), 'paper', 40, tile=.42)
for i, v in enumerate(hg.v): p = three_(v); a = math.atan2(p.z, p.x); n = noise.noise(Vector((math.cos(a) * 1.7, p.y * 14, math.sin(a) * 1.7))) * .075 + noise.noise(Vector((math.cos(a) * 5, p.y * 38, math.sin(a) * 5))) * .045; cn = sum(math.exp(-((p.y - q) / .006) ** 2) for q in (-.335, -.27, -.205, -.14, -.045)) * .045; k = 1 + n - cn; hg.v[i] = V(p.x * k * 1.05, p.y, p.z * k * .82)
into(B, hg, Frame((.80, y0 - .012, RZ), (2, 20, -2)))
hf = Frame((.80, y0 - .012, RZ), (2, 20, -2)); rad = lambda y: float(np.interp(y, [q[1] for q in pr[:11]], [q[0] for q in pr[:11]]))
for q in (-.335, -.27, -.205, -.14, -.045): tube(B, [hf(math.cos(t) * rad(q) * 1.05 * 1.01, q + .003 * math.sin(t * 2 + q * 40), math.sin(t) * rad(q) * .82 * 1.01) for t in [k / 26 * 6.2832 for k in range(26)]], .0013, 'string', 5, closed=True)
for t in (.9, 2.4): tube(B, [hf(math.cos(t) * rad(q) * 1.05 * 1.02, q, math.sin(t) * rad(q) * .82 * 1.02) for q in np.linspace(-.375, -.045, 14)], .0013, 'string', 5)
tube(B, spline([hf(0, -.045, .02), hf(0, 0, .006), (.80, y0 + .003, RZ), hf(0, 0, -.006), hf(0, -.045, -.02)], 4), .0018, 'string', 5)
# lamp wiring on the bar
tube(B, bow((-1.15, LY + .05, LZ + .02), (-.62, LY + .034, LZ + .02), .012), .0035, 'black', 6); tube(B, bow((-.62, LY + .034, LZ + .02), (0, LY + .034, LZ + .02), .02), .0035, 'black', 6); tube(B, bow((0, LY + .034, LZ + .02), (.62, LY + .034, LZ + .02), .02), .0035, 'black', 6)
# fly chaser: motor on its cable (the rod below is the mover)
MX, MY, MZ = .36, .72, -.34; tube(B, bow((MX, MY + .062, MZ), (MX + .01, LY, LZ), 0), .0028, 'black', 6); lathe(B, [(0, .010), (.020, .010), (.0235, .013), (.0235, .050), (.020, .054), (.006, .056), (.004, .068), (0, .068)], (MX, MY, MZ), 'cream', 24); lathe(B, [(.0238, .028), (.0242, .0285), (.0242, .034), (.0238, .0345)], (MX, MY, MZ), 'redplastic', 24)
F_ = Geo(); F_.cyl((0, -.006, 0), (0, .012, 0), .0045, 'black', 12); tube(F_, [(-.215, -.004, 0), (-.1, .001, 0), (0, .002, 0), (.1, .001, 0), (.215, -.004, 0)], .0013, 'chrome', 6)
for s in (-1, 1):
    for o, wd, ln in ((0, .017, .150), (.0, .015, .128)): sheet(F_, lambda u, v, s=s, o=o, wd=wd, ln=ln: Vector((s * (.213 + .018 * v * v + .003 * math.sin(v * 9)), -.004 - v * ln, (u - .5) * wd * (1 + .1 * v) + (.004 if ln < .14 else -.004) + .006 * v * math.sin(v * 5 + s))), 3, 12, 'redplastic', double=.0004)
mover(F_, 'flychaser', (MX, MY, MZ), (0, 24, 0))
# ---------------- three red lamps
SP = [(.1500, .0), (.1515, .0015), (.1505, .004), (.1470, .017), (.1390, .042), (.1240, .070), (.1020, .097), (.0760, .119), (.0520, .134), (.0400, .144), (.0360, .156), (.0355, .176)]
for i, x in enumerate((-.62, 0, .62)):
    S = Geo(); lathe(S, SP, (0, -.70, 0), 'shade', 40); q = [(r - .0016, y + (.0 if k else .0006)) for k, (r, y) in enumerate(SP) if k != 1][::-1]; lathe(S, q, (0, -.70, 0), 'shadein', 40); lathe(S, [(.0339, .1755), (.0355, .176)], (0, -.70, 0), 'shade', 40)
    lathe(S, [(0, .150), (.0335, .150), (.0335, .176), (.026, .180), (.021, .186), (.020, .212), (.012, .220), (.004, .224), (0, .224)], (0, -.70, 0), 'black', 24); lathe(S, [(.0, .098), (.0165, .098), (.0165, .150)], (0, -.70, 0), 'white', 18); tube(S, [(0, -.478, 0), (0, -.24, 0), (0, 0, 0)], .0032, 'black', 7); e = mover(S, f'shade_{i + 1}', (x, LY, LZ), smooth=50)
    b = Geo(); r = .0315; lathe(b, [(math.sin(t) * r, -math.cos(t) * r) for t in [math.radians(a) for a in range(0, 131, 13)]] + [(.0185, .031), (.0135, .042), (.0135, .050)], (0, 0, 0), 'bulb', 26); mover(b, f'bulb_{i + 1}', (0, -.652, 0), parent=e, smooth=60)
# ---------------- signboard: lightbox
BY, BZ = 1.315, -.495; M_ = Geo(); M_.poly([(-.935, BY - .155, BZ), (.935, BY - .155, BZ), (.935, BY + .155, BZ), (-.935, BY + .155, BZ)], art('board', .3), [(0, 0), (1, 0), (1, 1), (0, 1)]); o = fin(M_, 'board', 'back')
for s in (-1, 1): B.box((s * .943, BY, BZ - .055), (.018, .342, .118), 'alu', bevel=.003); B.box((0, BY + s * .163, BZ - .055), (1.868, .018, .118), 'alu', bevel=.003); B.cyl((s * .7, BY + .17, BZ - .055), (s * .7, LY + .03, BZ - .055), .006, 'wire', 8)
B.poly([(-.94, BY - .16, BZ - .113), (.94, BY - .16, BZ - .113), (.94, BY + .16, BZ - .113), (-.94, BY + .16, BZ - .113)], 'alu', n=(0, 0, -1))
fin(B, 'back_frame', 'back', smooth=42)
# ================================================================ back wall and what is on it
G = Geo(); WX0, WX1 = -1.42, 1.22
G.poly([(WX0, FY, WZ), (WX1, FY, WZ), (WX1, 1.5, WZ), (WX0, 1.5, WZ)], 'tile', n=(0, 0, 1)); G.poly([(WX0, 1.5, WZ - .008), (WX1, 1.5, WZ - .008), (WX1, 2.35, WZ - .008), (WX0, 2.35, WZ - .008)], 'plaster', n=(0, 0, 1)); G.poly([(WX0, 1.5, WZ - .008), (WX1, 1.5, WZ - .008), (WX1, 1.5, WZ), (WX0, 1.5, WZ)], 'tile', n=(0, 1, 0))
for x, s in ((WX0, 1), (WX1, -1)): G.poly([(x, FY, WZ), (x, FY, -1.18), (x, 2.35, -1.18), (x, 2.35, WZ)], 'plaster', n=(s, 0, 0)); G.poly([(x - s * .09, FY, WZ), (x - s * .09, FY, -1.18), (x - s * .09, 2.35, -1.18), (x - s * .09, 2.35, WZ)], 'plaster', n=(-s, 0, 0)); G.poly([(x, FY, -1.18), (x - s * .09, FY, -1.18), (x - s * .09, 2.35, -1.18), (x, 2.35, -1.18)], 'plaster', n=(0, 0, 1))
fin(G, 'back_wall', 'back')
Q = Geo(); SD, SW0, SW1 = .27, -1.38, -.44           # two steel shelves, left
for y in (.30, .73):
    Q.box(((SW0 + SW1) / 2, y - .009, WZ + SD / 2 + .004), (SW1 - SW0, .018, SD), 'steel', bevel=.003); Q.box(((SW0 + SW1) / 2, y - .022, WZ + SD + .001), (SW1 - SW0, .044, .006), 'steel', bevel=.002)
    for x in (SW0 + .12, SW1 - .12): Q.poly([(x, y - .02, WZ), (x, y - .02, WZ + SD - .04), (x, y - .20, WZ)], 'wire', n=(1, 0, 0)); Q.poly([(x - .004, y - .02, WZ), (x - .004, y - .02, WZ + SD - .04), (x - .004, y - .20, WZ)], 'wire', n=(-1, 0, 0))
SZc = WZ + .15
lathe(Q, [(0, 0), (.115, 0), (.120, .006), (.120, .030), (.112, .034), (.112, .165), (.117, .168), (.117, .178), (.112, .182)], (-.70, .30, SZc), 'cooker', 40); lathe(Q, [(.120, .182), (.121, .187), (.100, .203), (.060, .214), (.020, .218), (.012, .222), (.012, .234), (.021, .238), (.021, .246), (0, .249)], (-.70, .30, SZc), 'alu', 40)      # rice cooker
for s in (-1, 1): Q.box((-.70 + s * .124, .30 + .135, SZc), (.022, .014, .055), 'black', bevel=.004)
Q.box((-.70, .30 + .07, SZc + .114), (.034, .045, .012), 'black', bevel=.003); Q.box((-.70, .30 + .058, SZc + .121), (.016, .010, .010), 'white', bevel=.002)
for i in range(5): m = ('apron', 'apron2', 'apron', 'apron', 'apron2')[i]; f = Frame((-1.20 + RU(-.006, .006), .73 + i * .021, SZc + RU(-.006, .006)), (0, RU(-5, 5), 0)); rslab(Q, f, .27 - .005 * i, .020, .20, .009, m, edge=.0065)
# altar lamp: small red box with a gilt frame, two red electric candles
ax, ay, az = -.555, .73, SZc + .02; Q.box((ax, ay + .012, az), (.150, .024, .095), 'cooker', bevel=.004); Q.box((ax, ay + .115, az - .040), (.150, .19, .012), 'cooker', bevel=.003); [Q.box((ax + s * .070, ay + .115, az), (.010, .19, .090), 'cooker', bevel=.002) for s in (-1, 1)]; Q.box((ax, ay + .215, az), (.172, .014, .112), 'cooker', bevel=.004); [Q.box((ax, y, az + .046), (.15, .008, .006), 'brass', bevel=.002) for y in (ay + .028, ay + .204)]
for s in (-1, 1): lathe(Q, [(.013, .0), (.013, .008), (.006, .012), (.006, .020), (.010, .024)], (ax + s * .038, ay + .024, az + .005), 'brass', 14); Q.cyl((ax + s * .038, ay + .046, az + .005), (ax + s * .038, ay + .10, az + .005), .0072, 'white', 12)
A_ = Geo()
for s in (-1, 1): lathe(A_, [(.0075, 0), (.0115, .010), (.0125, .018), (.009, .031), (.003, .043), (0, .046)], (ax + s * .038, ay + .100, az + .005), 'altar', 14)
o = fin(A_, 'altar', 'back', smooth=60)
f = Frame((.66, .70, WZ + .012), (-1.2, 0, -1.2)); card(Q, f, .40, .571, art('calendar'), 'white', .004, .003, 4, .02); Q.box(tuple(f(0, .283, .002)), (.405, .022, .008), 'alu', rot=(0, 0, -1.2), bevel=.002); Q.cyl((.655, 1.012, WZ), (.655, 1.012, WZ + .016), .003, 'wire', 8)
CX_, CY_ = 1.03, 1.02; lathe(Q, [(.142, .0), (.148, .004), (.148, .026), (.142, .034), (.132, .034), (.129, .024)], (CX_, CY_, WZ + .002), 'redplastic', 44, axis='z'); m = 44; Q.poly([(CX_ + math.cos(k / m * 6.2832) * .131, CY_ + math.sin(k / m * 6.2832) * .131, WZ + .024) for k in range(m)], 'clock', [(.5 + .5 * math.cos(k / m * 6.2832), .5 + .5 * math.sin(k / m * 6.2832)) for k in range(m)], n=(0, 0, 1))
def hand(a, l, w, z): a = math.radians(a); d, n = Vector((math.sin(a), math.cos(a), 0)), Vector((math.cos(a), -math.sin(a), 0)); c = T3(CX_, CY_, WZ + z); Q.poly([c - d * .016 - n * w, c - d * .016 + n * w, c + d * l + n * w * .5, c + d * l - n * w * .5], 'black', n=(0, 0, 1))
hand(11 * 30 + 20, .070, .0045, .027); hand(240, .104, .0032, .029); lathe(Q, [(.007, .024), (.007, .031), (0, .032)], (CX_, CY_, WZ), 'black', 12, axis='z')
# electric meter, fuse board, cables
mx, my = .98, .52; Q.box((mx, my - .02, WZ + .012), (.20, .30, .022), 'handle', bevel=.004); lathe(Q, [(.074, 0), (.078, .004), (.078, .050), (.072, .062), (.066, .064)], (mx, my + .03, WZ + .024), 'black', 32, axis='z'); m = 32; Q.poly([(mx + math.cos(k / m * 6.2832) * .067, my + .03 + math.sin(k / m * 6.2832) * .067, WZ + .087) for k in range(m)], 'meter', [(.5 + .5 * math.cos(k / m * 6.2832), .5 + .5 * math.sin(k / m * 6.2832)) for k in range(m)], n=(0, 0, 1)); Q.box((mx, my - .105, WZ + .045), (.115, .062, .046), 'black', bevel=.004)
for dx, tx in ((-.03, -.9), (-.01, -.2), (.012, .6)): tube(Q, spline([(mx + dx, my - .13, WZ + .04), (mx + dx, my - .20, WZ + .014), (mx + .13 + dx * .3, my - .21, WZ + .010), (mx + .16 + dx * .4, my - .05, WZ + .008), (mx + .165 + dx * .4, .9, WZ + .008), (mx + .165 + dx * .4, 1.45, WZ + .008), (mx + .13 + dx, 1.62, WZ + .006), (tx, 1.66 - dx, WZ + .006), (tx - .4, 1.68 - dx, WZ + .006)], 5), .0042, 'black', 6)
for y in (.75, 1.1, 1.4): Q.box((mx + .162, y, WZ + .008), (.045, .010, .013), 'alu', bevel=.002)
Q.box((.46, .02, WZ + .022), (.075, .115, .04), 'cream', bevel=.005); [Q.box((.46, .02 + s * .025, WZ + .044), (.030, .022, .006), 'black', bevel=.003) for s in (-1, 1)]; tube(Q, spline([(.46, .078, WZ + .012), (.46, .30, WZ + .008), (.44, .9, WZ + .008), (.45, 1.64, WZ + .006)], 5), .004, 'white', 6)
# knives in a wooden rack under the meter
kx, ky = .80, .235; [Q.box((kx, ky, WZ + z), (.36, .045, .014), 'handle', bevel=.003) for z in (.010, .040)]
for x, bw, bl, hl in ((-.13, .050, .20, .115), (-.055, .034, .22, .11), (.015, .085, .17, .105), (.110, .026, .16, .10)):
    X, z = kx + x, WZ + .025; Q.poly([(X - bw / 2, ky + .03, z), (X - bw / 2, ky - bl * .72, z), (X - bw * .1, ky - bl, z), (X + bw / 2, ky - bl * (.98 if bw > .06 else 1.)), z] if False else [(X - bw / 2, ky + .03, z), (X - bw / 2, ky - bl * (.97 if bw > .06 else .70), z), (X + bw * .35, ky - bl, z), (X + bw / 2, ky - bl * .96, z), (X + bw / 2, ky + .03, z)], 'blade', n=(0, 0, 1)); tube(Q, [(X + bw * .1, ky + t, z) for t in (.028, .034, .06, hl - .01, hl)], [.007, .0105, .0095, .0115, .007], 'handle' if bw != .034 else 'black', 10)
fin(Q, 'back_props', 'back', smooth=40)
def place(o, pos, ry=0, s=1., grp='back', rx=0):
    base(o); scale(o, s); turn(o, 'x', rx) if rx else None; turn(o, 'y', ry); shift(o, pos); o['grp'] = grp; return o
def many(a, nm, tris, L, grp, key=None, node=None):
    src = join(list(ph(a, nm, node=node, tris=tris).values()))
    for i, (pos, ry, s) in enumerate(L): o = src.copy(); o.data = src.data.copy(); bpy.context.collection.objects.link(o); o.name = f'{grp}_{nm}{i}'; place(o, pos, ry, s, grp)
    bpy.data.objects.remove(src, do_unlink=True)
many('cardboard_box_01', 'box', 1500, [((-1.16, .30, SZc), 6, (.62, .42, .55)), ((-.92, .73, SZc + .01), -9, (.48, .5, .58)), ((-.925, .925, SZc), 5, (.40, .42, .40))], 'back')
many('plastic_bottle_gallon', 'bottle', 1300, [((-.975, .30, SZc + .02), 25, .92)], 'back'); many('oil_tin', 'oiltin', 1200, [((-.50, .30, SZc), -14, .95)], 'back')
# ================================================================ around: floor, awning, closed neighbours, crates, a scooter
G = Geo(); G.poly([(-3.4, FY, -3.6), (3.6, FY, -3.6), (3.6, FY, 1.6), (-3.4, FY, 1.6)], 'floor', n=(0, 1, 0)); fin(G, 'far_floor', 'far')
G = Geo(); n = 150
for lay in (0, 1):          # corrugated awning: falls towards the street
    pts = [(-1.5 + 3. * i / n, .011 * math.sin(i / n * 3. / .076 * 2 * math.pi)) for i in range(n + 1)]
    for (x0, a), (x1, b) in zip(pts, pts[1:]):
        for (z0, y0), (z1, y1) in (((-1.74, 2.16), (-.6, 1.90)), ((-.6, 1.90), (.62, 1.63))): q = [(x0, y0 + a, z0), (x0, y1 + a, z1), (x1, y1 + b, z1), (x1, y0 + b, z0)]; q = [Vector(p) - T3(0, .001 * lay, 0) for p in q]; G.poly(q if not lay else q[::-1], 'iron', [(p.x, p.z) for p in (q if not lay else q[::-1])])
for z, y in ((.42, 1.655), (-.6, 1.875), (-1.6, 2.105)): G.box((0, y, z), (2.98, .03, .04), 'postgreen')
for s in (-1, 1): G.box((s * 1.17, 1.80, RZ), (.036, .12, .036), 'postgreen')
fin(G, 'far_awning', 'far', smooth=60)
key = lambda n: n.startswith('rollershutter_door') and 'graffiti' not in n
many('rollershutter_door', 'shutter', 600, [((-2.06, FY, -1.17), 0, 1.04), ((-3.2, FY, -1.17), 0, 1.04), ((1.85, FY, -2.63), 0, 1.04), ((2.99, FY, -2.63), 0, 1.04), ((.72, FY, -2.63), 0, 1.04)], 'far', node=key)
G = Geo(); G.poly([(-3.9, 1.45, -1.35), (WX0 - .09, 1.45, -1.35), (WX0 - .09, 2.5, -1.35), (-3.9, 2.5, -1.35)], 'plaster', n=(0, 0, 1)); G.poly([(-3.9, FY, -1.34), (WX0 - .09, FY, -1.34), (WX0 - .09, 1.5, -1.34), (-3.9, 1.5, -1.34)], 'dark', n=(0, 0, 1)); G.poly([(.1, FY, -2.8), (3.7, FY, -2.8), (3.7, 2.5, -2.8), (.1, 2.5, -2.8)], 'plaster', n=(0, 0, 1)); G.poly([(3.6, FY, -2.8), (3.6, FY, .4), (3.6, 2.5, .4), (3.6, 2.5, -2.8)], 'dark', n=(-1, 0, 0)); fin(G, 'far_walls', 'far')
many('plastic_crate_02', 'crateA', 1500, [((-1.80, FY, -.98), 4, 1), ((-1.79, FY + .245, -.97), -5, 1), ((-1.81, FY + .49, -.98), 8, 1), ((-1.80, FY + .735, -.97), -3, 1), ((1.62, FY, -1.62), 12, 1), ((1.63, FY + .245, -1.61), 7, 1)], 'far'); many('plastic_crate_02', 'crateB', 1000, [((-1.80, FY + .98, -.98), 3, 1), ((1.62, FY + .49, -1.61), 95, 1), ((-2.42, FY, -.95), -8, 1.), ((-2.42, FY + .245, -.95), 5, 1.)], 'far')
# scooter, side on, under no light of its own: silhouette only
G = Geo(); sx, sz = 2.02, -1.98; f = Frame((sx, FY, sz), (0, 14, 0))
for x in (-.62, .60): q = Geo(); lathe(q, [(.13, -.03), (.19, -.045), (.225, -.03), (.235, 0), (.225, .03), (.19, .045), (.13, .03)], (0, 0, 0), 'rubber', 28, axis='z'); lathe(q, [(.13, .02), (.03, .03), (0, .03)], (0, 0, 0), 'alu', 18, axis='z'); into(G, q, lambda p, x=x: f(Vector(p) + T3(x, .235, 0)))
def loft(S, mat):           # sections (x, y0, y1, half width) -> a rounded body along x
    R = [[f(x, (a + b) / 2 + (b - a) / 2 * math.copysign(abs(math.sin(t)) ** .7, math.sin(t)), w * math.copysign(abs(math.cos(t)) ** .7, math.cos(t))) for t in [k / 14 * 6.2832 for k in range(14)]] for x, a, b, w in S]
    for A, Bq in zip(R, R[1:]):
        for k in range(14): j = (k + 1) % 14; G.poly([A[k], A[j], Bq[j], Bq[k]][::-1], mat)
    G.poly(R[0], mat); G.poly(R[-1][::-1], mat)
loft([(.02, .28, .40, .10), (.10, .30, .66, .13), (.25, .38, .72, .15), (.50, .46, .74, .14), (.74, .56, .72, .09), (.86, .62, .70, .04)], 'scooter'); loft([(-.02, .66, .74, .09), (.10, .69, .80, .13), (.42, .71, .82, .14), (.66, .72, .82, .10), (.74, .74, .80, .05)], 'black'); loft([(-.44, .22, .30, .12), (.06, .22, .32, .13)], 'scooter'); loft([(-.60, .34, .80, .05), (-.52, .26, .92, .17), (-.45, .24, .96, .19), (-.40, .30, .92, .14)], 'scooter'); loft([(-.62, .90, 1.00, .06), (-.54, .88, 1.05, .11), (-.44, .90, 1.05, .09)], 'scooter'); loft([(-.84, .34, .40, .03), (-.70, .42, .49, .06), (-.55, .42, .50, .07)], 'scooter')
tube(G, [f(-.62, .235, .05), f(-.53, .6, .05), f(-.50, .95, 0)], .02, 'alu', 8); tube(G, spline([f(-.36, 1.03, -.34), f(-.44, 1.04, -.18), f(-.50, 1.00, 0), f(-.44, 1.04, .18), f(-.36, 1.03, .34)]), .014, 'black', 8)
for s in (-1, 1): tube(G, spline([f(-.44, 1.04, s * .22), f(-.46, 1.14, s * .25), f(-.45, 1.22, s * .27)]), .005, 'black', 6); q = Geo(); lathe(q, [(0, -.008), (.05, -.006), (.056, 0), (.05, .006), (0, .008)], (0, 0, 0), 'black', 16, axis='z'); into(G, q, lambda p, s=s: f(Vector((p.z, p.y * .75, p.x)) + T3(-.45, 1.25, s * .28)))
tube(G, [f(.18, .30, .02), f(.10, .02, .16)], .010, 'alu', 6); fin(G, 'far_scooter', 'far', smooth=50)
for m in bpy.data.materials:          # Poly Haven's own metal maps would go black without reflections; the shutters sit in the dark
    if m.name.startswith('ph_'):
        b = m.node_tree.nodes['Principled BSDF']; [m.node_tree.links.remove(l) for l in list(b.inputs['Metallic'].links)]; b.inputs['Metallic'].default_value = 0
        if 'shutter' in m.name: c = b.inputs['Base Color']; x = m.node_tree.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; m.node_tree.links.new(c.links[0].from_socket, x.inputs[6]); x.inputs[7].default_value = (.5, .5, .5, 1); m.node_tree.links.new(x.outputs[2], c)
bpy.context.view_layer.update(); tot = {}
for o in bpy.data.objects:
    if o.type == 'MESH': tot[o['grp']] = tot.get(o['grp'], 0) + ntri(o); print(f"{o.name:18s} {o['grp']:8s} {ntri(o):6d}")
print('TRIS', tot, sum(tot.values())); bpy.ops.wm.save_as_mainfile(filepath=f'{BUILD}/scene.blend')
