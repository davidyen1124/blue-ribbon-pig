"""scene.blend -> build/lm.blend: second UV set LM (one atlas per group), static things joined into block / counter / back / far.  ./blender.sh -P export.py
Then build/stall_raw.glb.  After this every atlas must be baked again (bakes.sh)."""
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
t0 = time.time(); SIZE = dict(block=2048, counter=2048, back=2048, far=1024, movers=1024); NOLM = ('bulb_', 'altar')
DENS = dict(counter_top=.95, counter_front=.45, counter_props=1.75, back_wall=.62, back_frame=1.15, back_props=1.05, back_box=1., back_bottle=1., back_oiltin=.9, board=.8, far_floor=.35, far_awning=.45, far_walls=.3, far_shutter=.7, far_crate=.9, far_scooter=.7, shade_=1., cleaver=1.5, flychaser=1.4, needle=2.)
def uvs(me, n='LM'): l = me.uv_layers[n].data; u = np.empty(len(l) * 2, 'f4'); l.foreach_get('uv', u); return u.reshape(-1, 2)
def put_uv(me, u, n='LM'): me.uv_layers[n].data.foreach_set('uv', u.astype('f4').ravel())
def islands(me, u):
    ed = {}; P = list(range(len(me.polygons)))
    def f(i):
        while P[i] != i: P[i] = P[P[i]]; i = P[i]
        return i
    q = np.round(u * 65536).astype('i8').tolist()
    for p in me.polygons:
        li = list(p.loop_indices); vi = list(p.vertices)
        for i in range(len(li)):
            j = (i + 1) % len(li); x, y = (vi[i], *q[li[i]]), (vi[j], *q[li[j]]); k = (x, y) if x < y else (y, x); o = ed.setdefault(k, p.index)
            if o != p.index: P[f(p.index)] = f(o)
    return np.array([f(i) for i in range(len(P))])
def pack(L, margin, shape='AABB'): sel(L); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=margin, shape_method=shape); bpy.ops.object.mode_set(mode='OBJECT')
def atlas(L, N, margin, shape='AABB'):
    for o in L: me = o.data; me.uv_layers.new(name='LM'); me.uv_layers.active = me.uv_layers['LM']
    sel(L); bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    for o in L: put_uv(o.data, uvs(o.data) * next((d for p, d in DENS.items() if o.name.startswith(p)), 1.))
    pack(L, margin); px = 1 / N; thin = tot = 0; ar = 0
    for o in L:         # slivers thinner than a texel would show their neighbour's light: at least 3 texels each way
        me = o.data; u = uvs(me); I = islands(me, u); li = np.empty(len(me.loops), 'i8')
        for p in me.polygons: li[list(p.loop_indices)] = I[p.index]
        _, c = np.unique(li, return_inverse=True); n = c.max() + 1; tot += n; cnt = np.bincount(c, minlength=n)[:, None]; mid = np.stack([np.bincount(c, u[:, i], n) for i in (0, 1)], -1) / cnt; w = u - mid[c]
        th = .5 * np.arctan2(2 * np.bincount(c, w[:, 0] * w[:, 1], n), np.bincount(c, w[:, 0] ** 2, n) - np.bincount(c, w[:, 1] ** 2, n)); cs, sn = np.cos(th)[c], np.sin(th)[c]; r = np.stack([w[:, 0] * cs + w[:, 1] * sn, -w[:, 0] * sn + w[:, 1] * cs], -1); mn = np.full((n, 2), 9.); mx = np.full((n, 2), -9.); np.minimum.at(mn, c, r); np.maximum.at(mx, c, r); d = mx - mn
        g = np.maximum(1, 3. * px / np.maximum(d, px * .02)); thin += int((g > 1).any(1).sum()); r *= g[c]; put_uv(me, mid[c] + np.stack([r[:, 0] * cs - r[:, 1] * sn, r[:, 0] * sn + r[:, 1] * cs], -1))
    pack(L, margin, shape)
    for o in L:
        u = uvs(o.data); o.data.uv_layers.active = o.data.uv_layers['UVMap']
        for p in o.data.polygons: q = u[list(p.loop_indices)]; ar += abs(np.sum(q[:, 0] * np.roll(q[:, 1], -1) - q[:, 1] * np.roll(q[:, 0], -1))) / 2
    print('ATLAS', L[0]['grp'], len(L), 'islands', tot, 'thin', thin, 'fill', round(float(ar), 3), round(time.time() - t0, 1), 's', flush=True)
def block_uv(o):
    """the block by hand: its top takes the full width and 79 % of the height"""
    me = o.data; me.uv_layers.new(name='LM'); u = np.zeros((len(me.loops), 2)); W, D0, D = .578, -.333, .626
    for p in me.polygons:
        li = list(p.loop_indices); q = [three(me.vertices[me.loops[i].vertex_index].co) for i in li]; n = p.normal; n = (n.x, n.z, -n.y)
        if min(v[1] for v in q) > -.0075: uv = [(.004 + (x + W) / (2 * W) * .992, .996 - (z - D0) / D * .79) for x, y, z in q]
        elif abs(n[0]) > abs(n[2]): a = .004 if n[0] < 0 else .504; uv = [(a + (z - D0) / D * .492, .064 + min(1, max(0, y / .14 + 1)) * .056) for x, y, z in q]
        elif n[2] > 0 or n[1] < -.9: uv = [(.004 + (x + W) / (2 * W) * .992, .128 + min(1, max(0, y / .14 + 1)) * .070) for x, y, z in q]
        else: uv = [(.004 + (x + W) / (2 * W) * .992, .004 + min(1, max(0, y / .14 + 1)) * .052) for x, y, z in q]
        for i, c in zip(li, uv): u[i] = c
    put_uv(me, u)
bpy.ops.wm.open_mainfile(filepath=f'{BUILD}/scene.blend'); ob = [o for o in bpy.data.objects if o.type == 'MESH']; lit = [o for o in ob if not o.name.startswith(NOLM)]
for g, N in SIZE.items():
    L = [o for o in lit if o['grp'] == g]
    if g == 'block': block_uv(L[0])
    else: atlas(L, N, 2.2 / N)
for o in ob:
    if o not in lit: o.data.uv_layers.new(name='LM')
GR = {g: [o for o in lit if o['grp'] == g and o.name != 'board'] for g in ('block', 'counter', 'back', 'far')}
for g, L in GR.items():
    o = join(L); o.name = o.data.name = g; o['grp'] = g
    for u in [u.name for u in o.data.uv_layers if u.name not in ('UVMap', 'LM')]: o.data.uv_layers.remove(o.data.uv_layers[u])
bpy.context.view_layer.update(); bpy.ops.wm.save_as_mainfile(filepath=f'{BUILD}/lm.blend')
bpy.ops.export_scene.gltf(filepath=f'{BUILD}/stall_raw.glb', export_yup=True, export_apply=False, export_animations=False, export_texcoords=True, export_normals=True, export_extras=False, export_materials='EXPORT', export_image_format='AUTO', export_cameras=False, export_lights=False)
def rest(o): q = o.matrix_basis.to_quaternion(); return dict(parent=o.parent.name if o.parent else None, pos=three(o.matrix_basis.translation), quat=[round(v, 5) for v in (q.x, q.z, -q.y, q.w)], world=three(o.matrix_world.translation))
E = [o for o in bpy.data.objects if o.type == 'EMPTY']
json.dump(dict(movers={o.name: rest(o) for o in E}, glb={m.name: list(m['glb']) for m in bpy.data.materials if 'glb' in m}, meshes={o.name: o['grp'] for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith(NOLM)}), open(f'{BUILD}/layout.json', 'w'), indent=1)
print('EXPORTED', sum(ntri(o) for o in bpy.data.objects if o.type == 'MESH'), 'tris', round(time.time() - t0, 1), 's')
bad = set(); hi = 0
for o in bpy.data.objects:
    if o.type == 'MESH':
        for v in o.data.vertices:
            x, y, z = three(o.matrix_world @ v.co)
            if o.name != 'block' and abs(x) < .40 and -.30 < z < .29 and .0 < y < .55: bad.add(o.name)
            if o.name == 'block' and abs(x) <= .36 and -.2 <= z <= .17 and y > -.05: hi = max(hi, abs(y))
            if o.name in ('counter', 'cleaver_mesh') and z > .2 and y > .06: bad.add(o.name + ' tall in front')
print('CHECK free space broken by', bad or 'nothing', '| block flat within', round(hi * 1000, 3), 'mm')
import hashlib
print('CHECK cleaver goes', round(-min(three(bpy.data.objects['cleaver_mesh'].matrix_world @ v.co)[1] for v in bpy.data.objects['cleaver_mesh'].data.vertices) * 1000, 1), 'mm deep | LM', {n: hashlib.md5(uvs(bpy.data.objects[n].data).tobytes()).hexdigest()[:6] for n in ('block', 'counter', 'back', 'far', 'cleaver_mesh')})
