"""The page's picture from the exported files only: stall.glb + public/l + stall.json; albedo x light, glowing parts added, AgX. First: node blender/open.mjs blender/build/ropen public/m/stall.glb
./blender.sh -P verify.py -- [cams=A,Ap,B,Bp] [g=a,b] [s=1] [mode=light]  -> build/previews/glb_<cam>_<g>.jpg"""
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import preview
A = args(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; J = json.load(open(f'{ROOT}/public/m/stall.json')); bpy.ops.import_scene.gltf(filepath=f'{BUILD}/ropen/stall.glb'); gpu(sc, 16, 0); preview.look(sc); t = time.time(); SW = {'a': [], 'b': []}; GL = []; os.makedirs(f'{BUILD}/previews', exist_ok=True)
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    e = J['lightmaps'].get(o.name)
    for s in o.material_slots:
        m = s.material.copy(); base_ = s.material.name.split('.')[0]; s.material = m; nt = m.node_tree; b = nt.nodes['Principled BSDF']; out = nt.nodes['Material Output']; em = nt.nodes.new('ShaderNodeEmission'); col = b.inputs['Base Color']; src = col.links[0].from_socket if col.links else None; N = lambda op: (lambda n: (setattr(n, 'operation', op), n)[1])(nt.nodes.new('ShaderNodeVectorMath')); k = N('MULTIPLY'); mt = 0 if b.inputs['Metallic'].links else b.inputs['Metallic'].default_value
        if src and A.get('mode') != 'light': nt.links.new(src, k.inputs[0])
        else: k.inputs[0].default_value = tuple(col.default_value)[:3] if A.get('mode') != 'light' else (.5,) * 3
        ad = N('ADD')
        for i, g in enumerate('ab'):
            q = N('SCALE'); SW[g].append(q); nt.links.new(q.outputs[0], ad.inputs[i])
            if e: n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f"{ROOT}/public/{e[g]['file']}", check_existing=True); u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = o.data.uv_layers[-1].name; nt.links.new(u.outputs[0], n.inputs[0]); r = N('SCALE'); r.inputs[3].default_value = e[g]['range']; nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], q.inputs[0])
        nt.links.new(ad.outputs[0], k.inputs[1]); gl = N('SCALE'); fin = N('ADD'); nt.links.new(k.outputs[0], fin.inputs[0]); nt.links.new(gl.outputs[0], fin.inputs[1]); nt.links.new(fin.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], out.inputs[0]); c = {'bulb': (26, 17.2, 8.8), 'altar': (1.6, .08, .032)}.get(base_)
        if c: gl.inputs[0].default_value = c
        elif base_ == 'art_board': nt.links.new(src, gl.inputs[0]); c = 1
        if c: GL.append((gl, base_))
        else: gl.inputs[3].default_value = 0
sc.cycles.max_bounces = 0; sc.render.use_persistent_data = True
for g in A.get('g', 'a,b').split(','):
    for h in 'ab':
        for q in SW[h]: q.inputs[3].default_value = float(h == g)
    for q, n in GL: q.inputs[3].default_value = 1 if n == 'altar' else (g == 'b') * (1.5 if n == 'art_board' else 1)
    for c in A.get('cams', 'A,Ap,B,Bp').split(','): preview.cam(c, float(A.get('s', 1))); sc.render.filepath = f'{BUILD}/previews/glb_{c}_{g}.jpg'; bpy.ops.render.render(write_still=True); print('VER', c, g, round(time.time() - t, 1), flush=True)
