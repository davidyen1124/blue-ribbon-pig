"""Shared helpers. Positions are three.js metres (x right, y up, z to the camera); V() turns them into Blender's (x, -z, y)."""
import bpy, bmesh, math, os, sys, random, numpy as np
from mathutils import Vector, Matrix, Euler, noise
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); BUILD = f'{HERE}/build'; PH = f'{BUILD}/phm'; TEX = f'{BUILD}/tex'
def args(): return dict(s.split('=', 1) for s in sys.argv[sys.argv.index('--') + 1:] if '=' in s) if '--' in sys.argv else {}
def V(x, y=None, z=None):
    if y is None: x, y, z = x
    return Vector((x, -z, y))
def three(p): return [round(float(p[0]), 4), round(float(p[2]), 4), round(-float(p[1]), 4)]
def gpu(sc, spp=64, thr=.03, dn=True):
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'GPU'; c.samples = spp; c.use_adaptive_sampling = thr > 0; c.adaptive_threshold = max(thr, .001); c.use_denoising = dn; c.denoiser = 'OPENIMAGEDENOISE'
    c.caustics_reflective = c.caustics_refractive = False; c.max_bounces = 8; c.diffuse_bounces = 5; c.glossy_bounces = 3; c.transparent_max_bounces = 24; c.sample_clamp_indirect = 6
# ---------------------------------------------------------------- materials
MATS = {}
def img(p, data=False):
    im = bpy.data.images.load(p, check_existing=True)
    if data: im.colorspace_settings.name = 'Non-Color'
    return im
def surf(name, tile=1., rough=.7, nor=0., arm=False, metal=0., col=None, tex=None, alpha=False, emit=0., ecol=None):
    """material from build/tex/<tex>_*.jpg; tile = metres per repeat (used by the UV helpers)"""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; m['tile'] = tile; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    t = tex or name; p = next((q for q in (f'{TEX}/{t}_diff.png', f'{TEX}/{t}_diff.jpg') if os.path.exists(q)), None) if col is None else None
    if p:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(p); nt.links.new(n.outputs[0], b.inputs['Base Color'])
        if alpha: nt.links.new(n.outputs[1], b.inputs['Alpha'])
    else: b.inputs['Base Color'].default_value = (*(col or (.5, .5, .5)), 1)
    if nor and os.path.exists(f'{TEX}/{t}_nor.jpg'):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(f'{TEX}/{t}_nor.jpg', True); k = nt.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value = nor; nt.links.new(n.outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], b.inputs['Normal'])
    if arm and os.path.exists(f'{TEX}/{t}_arm.jpg'):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(f'{TEX}/{t}_arm.jpg', True); s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(n.outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness'])
    if emit: b.inputs['Emission Color'].default_value = (*(ecol or (1, 1, 1)), 1); b.inputs['Emission Strength'].default_value = emit
    MATS[name] = m; return m
# ---------------------------------------------------------------- mesh collectors: everything static of one material lands in one mesh
class Geo:
    """faces in three.js metres, box-projected UVs in tiles"""
    def __init__(s): s.v, s.f, s.uv, s.m = [], [], [], []
    def poly(s, P, mat, uv=None, tile=None, n=None):
        P = [Vector(p) for p in P]; t = tile or MATS[mat]['tile']
        if n is not None:
            q = Vector()
            for i in range(len(P)): q += P[i].cross(P[(i + 1) % len(P)])
            if q.dot(Vector(n)) < 0: P = P[::-1]; uv = uv[::-1] if uv else None
        if uv is None:
            q = Vector()
            for i in range(len(P)): q += (P[i] - P[0]).cross(P[(i + 1) % len(P)] - P[0])
            a = max(range(3), key=lambda i: abs(q[i])); uv = [((p.z if a == 0 else p.x) / t, (-p.z if a == 1 else p.y) / t) for p in P]
        k = len(s.v); s.v += [V(p) for p in P]; s.f.append(list(range(k, k + len(P)))); s.uv.append(uv); s.m.append(mat)
    def box(s, c, d, mat, rot=(0, 0, 0), bevel=0., tile=None, along=None, skip=(), jit=0.):
        """centre c, size d; rot = degrees about x, y, z (three axes); along: the box's long axis (0,1,2) runs along the texture's u"""
        t = tile or MATS[mat]['tile']; R = Euler([math.radians(a) for a in rot], 'XYZ').to_matrix(); C = Vector(c); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector((v.co.x * d[0], v.co.y * d[1], v.co.z * d[2]))
        for f in [f for f in bm.faces if any(f.normal.dot(Vector(k)) > .9 for k in skip)]: bm.faces.remove(f)
        if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(d) * .45), segments=1, affect='EDGES')
        o = Vector((random.random(), random.random())) if jit or along is not None else Vector((0, 0)); w = [C.z, C.x, C.x]
        for f in bm.faces:
            n = f.normal; a = max(range(3), key=lambda i: abs(n[i])); q = [v.co.copy() for v in f.verts]
            if along is None: uv = [(((p + C).z if a == 0 else (p + C).x) / t, (-(p + C).z if a == 1 else (p + C).y) / t) for p in q]
            else:
                e = [i for i in range(3) if i != along]; g = next((i for i in e if i != a), e[0]); uv = [(p[along] / t + o.x, p[g] / t + o.y + a * .31) for p in q]
            k = len(s.v); s.v += [V(R @ p + C) for p in q]; s.f.append(list(range(k, k + len(q)))); s.uv.append(uv); s.m.append(mat)
        bm.free()
    def cyl(s, a, b, r, mat, seg=12, r2=None, cap=True, tile=None, noise_=0.):
        a, b = Vector(a), Vector(b); d = (b - a); L = d.length; d.normalize(); u = d.cross(Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((1, 0, 0))).normalized(); w = d.cross(u); t = tile or MATS[mat]['tile']; r2 = r if r2 is None else r2; o = random.random(); R = []
        for p, q in ((a, r), (b, r2)): R.append([p + (u * math.cos(k / seg * 2 * math.pi) + w * math.sin(k / seg * 2 * math.pi)) * q * (1 + noise_ * noise.noise(Vector((k * 1.7, o * 9, q)))) for k in range(seg)])
        for k in range(seg):
            j = (k + 1) % seg; c = 2 * math.pi * r / t; s.poly([R[0][k], R[0][j], R[1][j], R[1][k]], mat, [(o, k / seg * c), (o, (k + 1) / seg * c), (o + L / t, (k + 1) / seg * c), (o + L / t, k / seg * c)])
        if cap: s.poly(R[0][::-1], mat, [(.5 + .4 * math.cos(k), .5 + .4 * math.sin(k)) for k in range(seg)]); s.poly(R[1], mat, [(.5 + .4 * math.cos(k), .5 + .4 * math.sin(k)) for k in range(seg)])
    def done(s, name, only=None, smooth=35, origin=None, fix=False):
        idx = [i for i in range(len(s.f)) if only is None or s.m[i] in only]
        if not idx: return None
        me = bpy.data.meshes.new(name); mats = sorted({s.m[i] for i in idx}); vs, fs = [], []
        for i in idx: k = len(vs); vs += [s.v[j] for j in s.f[i]]; fs.append(range(k, k + len(s.f[i])))
        me.from_pydata([tuple(v) for v in vs], [], [tuple(f) for f in fs])
        for m in mats: me.materials.append(MATS[m])
        l = me.uv_layers.new(name='UVMap').data; k = 0
        for p, i in zip(me.polygons, idx):
            p.material_index = mats.index(s.m[i])
            for li, uv in zip(p.loop_indices, s.uv[i]): l[li].uv = uv
        o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); weld(o, smooth, fix)
        if origin is not None: O = V(origin); me.transform(Matrix.Translation(-O)); o.location = O
        return o
def weld(o, ang=35, fix=False, dist=1e-5):
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    if fix: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < math.radians(ang)
    bm.to_mesh(me); bm.free()
    return o
# ---------------------------------------------------------------- Poly Haven
def comps(bm):
    seen = set()
    for f in bm.faces:
        if f in seen: continue
        st, L = [f], []; seen.add(f)
        while st:
            g = st.pop(); L.append(g)
            for v in g.verts:
                for h in v.link_faces:
                    if h not in seen: seen.add(h); st.append(h)
        yield L
def ph(a, name, key=None, node=None, tris=None, nosmall=False, ang=45):
    """import, flatten, weld, split: key(mn, mx, mat, node) -> part name / None to drop. Returns {part: object}; single part -> 'main'"""
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/{a}/1k/{a}.gltf'); bpy.context.view_layer.update(); new = [o for o in bpy.data.objects if o not in old]; B = {}
    for o in new:
        if o.type != 'MESH' or o.name.startswith('Icosphere') or (node and not node(o.name.split('.')[0])): continue
        me = o.data.copy(); me.transform(o.matrix_world); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6 if max(o.dimensions) < .3 else 1e-5); bm.faces.index_update()
        lay = bm.faces.layers.int.new('part'); names = ['main']
        if key:
            for L in comps(bm):
                P = np.array([v.co for f in L for v in f.verts]); k = key(P.min(0), P.max(0), me.materials[L[0].material_index].name, o.name)
                k = k or '-'
                if k not in names: names.append(k)
                for f in L: f[lay] = names.index(k)
        for k in names:
            if k == '-' or not any(f[lay] == names.index(k) for f in bm.faces): continue
            b2 = bm.copy(); l2 = b2.faces.layers.int['part']; bmesh.ops.delete(b2, geom=[f for f in b2.faces if f[l2] != names.index(k)], context='FACES'); m2 = bpy.data.meshes.new(k); b2.to_mesh(m2); b2.free()
            for m in me.materials: m2.materials.append(m)
            if 'part' in m2.attributes: m2.attributes.remove(m2.attributes['part'])
            q = bpy.data.objects.new(f'{name}_{k}', m2); bpy.context.collection.objects.link(q); B.setdefault(k, []).append(q)
        bm.free()
    for o in new: bpy.data.objects.remove(o, do_unlink=True)
    out = {}; tot = sum(ntri(o) for L in B.values() for o in L)
    for k, L in B.items():
        o = join(L); o.name = name if k == 'main' else f'{name}__{k}'; tidy(o); out[k] = o
        if tris: decimate(o, tris[k] if isinstance(tris, dict) and k in tris else (tris if not isinstance(tris, dict) else 1e9) * ntri(o) / (tot if not isinstance(tris, dict) else 1))
        weld(o, ang)
        for m in o.data.materials:
            if not m.name.startswith('ph_'): m.name = 'ph_' + m.name.split('.')[0]
    return out
def tidy(o):
    """drop unused material slots, keep one UV layer called UVMap; reuse materials of the same name"""
    me = o.data; used = sorted({p.material_index for p in me.polygons}); mats = [me.materials[i] for i in used]; idx = [used.index(p.material_index) for p in me.polygons]; me.materials.clear()
    for m in mats: me.materials.append(m)
    me.polygons.foreach_set('material_index', idx)
    for u in [u.name for u in me.uv_layers][1:]: me.uv_layers.remove(me.uv_layers[u])
    if me.uv_layers: me.uv_layers[0].name = 'UVMap'
    for a in [a.name for a in me.color_attributes]: me.color_attributes.remove(me.color_attributes[a])
def ntri(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def decimate(o, n):
    t = ntri(o)
    if t <= n * 1.03: return o
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n / t; m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); dg.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); old = o.data; o.data = me; bpy.data.meshes.remove(old); return o
def sel(L):
    bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]
def join(L):
    L = [o for o in L if o]
    if len(L) > 1: sel(L); bpy.ops.object.join()
    return L[0]
def xf(o, m): o.data.transform(m); o.data.update(); return o
def scale(o, s, c=(0, 0, 0)): return xf(o, Matrix.Translation(Vector(c)) @ Matrix.Diagonal((*((s,) * 3 if isinstance(s, (int, float)) else s), 1)) @ Matrix.Translation(-Vector(c)))
def shift(o, p): return xf(o, Matrix.Translation(V(p)))
def turn(o, ax, deg): return xf(o, Matrix.Rotation(math.radians(deg), 4, {'x': 'X', 'y': 'Z', 'z': 'Y'}[ax] if ax != 'z' else Vector((0, -1, 0))))
def bb(L):
    L = L if isinstance(L, (list, tuple)) else [L]; P = np.array([o.matrix_world @ Vector(c) if False else Vector(c) for o in L for c in o.bound_box]); return P.min(0), P.max(0)
def base(L):
    """origin to the middle of the footprint"""
    L = L if isinstance(L, (list, tuple)) else [L]; a, b = bb(L); T = Matrix.Translation(-Vector(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2])))
    for o in L: xf(o, T)
def put(o, name, pos, ry=0, rx=0, rz=0, parent=None):
    o.name = name; o.data.name = name; o.matrix_basis = Matrix.Translation(V(pos)) @ Matrix.Rotation(math.radians(ry), 4, 'Z') @ Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Rotation(math.radians(-rz), 4, 'Y'); o['grp'] = 'mover'
    if parent: o.parent = parent; o['grp'] = 'part'
    return o
def child(o, name, parent, pivot=(0, 0, 0)):
    """o's mesh is in the parent's frame; move its origin to pivot (three coords, parent frame)"""
    P = V(pivot); xf(o, Matrix.Translation(-P)); o.name = name; o.data.name = name; o.parent = parent; o.matrix_basis = Matrix.Translation(P); o['grp'] = 'part'; return o
def empty(name, pos, parent=None):
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e); e.empty_display_size = .02; e.parent = parent; e.matrix_basis = Matrix.Translation(V(pos)); e['grp'] = 'empty'; return e
def planar(o, faces=None):
    """0-1 UVs over the flat front of o (seen from +z)"""
    me = o.data; P = np.array([v.co for v in me.vertices]); a, b = P.min(0), P.max(0); l = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        for li in p.loop_indices: c = me.vertices[me.loops[li].vertex_index].co; l.data[li].uv = ((c.x - a[0]) / (b[0] - a[0]), (c.z - a[2]) / (b[2] - a[2]))
