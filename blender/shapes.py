"""Shapes on top of kit.Geo: turned things, bent tubes, cards, sheets, links."""
from kit import *
def lathe(g, prof, c, mat, seg=32, tile=None, axis='y', uv01=False, turn_=0., wob=0.):
    """prof [(r, y)…] walked with the outside on the right hand (bottom -> top on the outside), around c. uv01: u once round, v once along"""
    C = Vector(c); L = [0]
    for (a, b), (d, e) in zip(prof, prof[1:]): L.append(L[-1] + math.hypot(d - a, e - b))
    t = tile or MATS[mat]['tile']; rm = max(r for r, _ in prof)
    def P(r, y, k):
        a = (k + turn_) / seg * 2 * math.pi; w = 1 + wob * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, y * 20))) if wob else 1; q = Vector((math.cos(a) * r * w, y, -math.sin(a) * r * w)); return C + (q if axis == 'y' else Vector((q.x, -q.z, q.y)))
    for i in range(len(prof) - 1):
        (r0, y0), (r1, y1) = prof[i], prof[i + 1]
        for k in range(seg):
            u = [(k / seg, 0), ((k + 1) / seg, 0)]; ua, ub = (k / seg, (k + 1) / seg) if uv01 else (k / seg * 2 * math.pi * rm / t, (k + 1) / seg * 2 * math.pi * rm / t); va, vb = (L[i] / L[-1], L[i + 1] / L[-1]) if uv01 else (L[i] / t, L[i + 1] / t)
            Q = [(P(r0, y0, k), (ua, va)), (P(r0, y0, k + 1), (ub, va)), (P(r1, y1, k + 1), (ub, vb)), (P(r1, y1, k), (ua, vb))]
            if r0 < 1e-6: Q = [Q[0], Q[2], Q[3]]
            elif r1 < 1e-6: Q = Q[:3]
            g.poly([q[0] for q in Q], mat, [q[1] for q in Q])
def tube(g, P, r, mat, seg=8, cap=True, closed=False, tile=None):
    """a bent bar through the points P; r a number or one per point"""
    P = [Vector(p) for p in P]; n = len(P); rr = r if isinstance(r, (list, tuple)) else [r] * n; t = tile or MATS[mat]['tile']; T = []
    for i in range(n): a, b = (P[(i - 1) % n], P[(i + 1) % n]) if closed else (P[max(i - 1, 0)], P[min(i + 1, n - 1)]); T.append((b - a).normalized())
    u = T[0].cross(Vector((0, 1, 0)) if abs(T[0].y) < .9 else Vector((1, 0, 0))).normalized(); R = []; l = 0; Ls = []
    for i in range(n):
        u = (u - T[i] * u.dot(T[i])).normalized(); w = T[i].cross(u); R.append([P[i] + (u * math.cos(k / seg * 2 * math.pi) + w * math.sin(k / seg * 2 * math.pi)) * rr[i] for k in range(seg)]); Ls.append(l); l += (P[min(i + 1, n - 1)] - P[i]).length
    c = 2 * math.pi * max(rr) / t
    for i in range(n if closed else n - 1):
        j = (i + 1) % n; lb = Ls[j] if j else l
        for k in range(seg): m = (k + 1) % seg; g.poly([R[i][k], R[i][m], R[j][m], R[j][k]], mat, [(k / seg * c, Ls[i] / t), ((k + 1) / seg * c, Ls[i] / t), ((k + 1) / seg * c, lb / t), (k / seg * c, lb / t)])
    if cap and not closed: g.poly(R[0][::-1], mat, [(.5, .5)] * seg); g.poly(R[-1], mat, [(.5, .5)] * seg)
def spline(P, n=6):
    """Catmull-Rom through P"""
    P = [Vector(p) for p in P]; Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for k in range(n): t = k / n; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [P[-1]]
class Frame:
    """a turned local frame: f(p) -> stall coordinates; rot = degrees about x, y, z"""
    def __init__(s, c, rot=(0, 0, 0)): s.c = Vector(c); s.m = Euler([math.radians(a) for a in rot], 'XYZ').to_matrix()
    def __call__(s, *p): return s.c + s.m @ Vector(p if len(p) > 1 else p[0])
def into(g, sub, f):
    """append Geo sub (built round the origin) through frame f"""
    k = len(g.v); g.v += [V(f(three_(v))) for v in sub.v]; g.f += [[i + k for i in q] for q in sub.f]; g.uv += sub.uv; g.m += sub.m
def three_(v): return Vector((v[0], v[2], -v[1]))
def card(g, f, w, h, mat, back, t=.0012, bend=0., n=1, curl=0.):
    """a picture on card, w x h, centre at f's origin, facing +z: slight bend round the x axis"""
    ys = [-h / 2 + h * i / n for i in range(n + 1)]; z = lambda y: bend * (y / h * 2) ** 2 + curl * max(0, y / h * -2) ** 3
    for a, b in zip(ys, ys[1:]):
        g.poly([f(-w / 2, a, z(a)), f(w / 2, a, z(a)), f(w / 2, b, z(b)), f(-w / 2, b, z(b))], mat, [(0, a / h + .5), (1, a / h + .5), (1, b / h + .5), (0, b / h + .5)]); g.poly([f(w / 2, a, z(a) - t), f(-w / 2, a, z(a) - t), f(-w / 2, b, z(b) - t), f(w / 2, b, z(b) - t)], back)
        for s in (-1, 1): q = [f(s * w / 2, a, z(a)), f(s * w / 2, a, z(a) - t), f(s * w / 2, b, z(b) - t), f(s * w / 2, b, z(b))]; g.poly(q if s > 0 else q[::-1], back)
    for a, s in ((-h / 2, 1), (h / 2, -1)): q = [f(-w / 2, a, z(a) - t), f(w / 2, a, z(a) - t), f(w / 2, a, z(a)), f(-w / 2, a, z(a))]; g.poly(q if s > 0 else q[::-1], back)
def sheet(g, fn, nu, nv, mat, uv=lambda u, v: (u, v), double=0., back=None):
    """grid surface fn(u, v) -> point; double: second face that far behind"""
    G = [[Vector(fn(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; g.poly([G[b][a] for a, b in q], mat, [uv(a / nu, b / nv) for a, b in q])
            if double:
                n = (G[j][i + 1] - G[j][i]).cross(G[j + 1][i] - G[j][i]); n = n.normalized() * double if n.length > 1e-12 else Vector(); g.poly([G[b][a] - n for a, b in q[::-1]], back or mat, [uv(a / nu, b / nv) for a, b in q[::-1]])
def rslab(g, f, w, h, d, r, mat, mat_top=None, seg=5, edge=.003, uvtop=None):
    """slab w (x) x h (y up) x d (z) with round corners r and a softened top edge; base at y = 0. The top can carry a picture (0-1 seen from above, -z is up)"""
    O = []
    for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(seg + 1): a = math.radians(a0 + 90 * i / seg); O.append((sx * (w / 2 - r) + math.cos(a) * r, sz * (d / 2 - r) + math.sin(a) * r))
    def ring(k, y): return [(x * (1 - 2 * k / w), y, z * (1 - 2 * k / d)) for x, z in O]
    R = [ring(0, 0), ring(0, h - edge), ring(edge * .3, h - edge * .3), ring(edge, h)]; n = len(O)
    for a, b in zip(R, R[1:]):
        for i in range(n): j = (i + 1) % n; g.poly([f(a[j]), f(a[i]), f(b[i]), f(b[j])], mat)
    T = R[-1][::-1]; g.poly([f(p) for p in T], mat_top or mat, [(p[0] / w + .5, .5 - p[2] / d) for p in T] if mat_top else None)
