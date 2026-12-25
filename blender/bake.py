"""./blender.sh -P bake.py -- jobs=block:a,block:b,… [spp=256]  -> build/bake/<atlas>_<g>.exr (light only: irradiance / pi) + <atlas>_mask.npy
block:a0 / block:b0 = the block without the cleaver on it (no shadow). The fly chaser is never in the static bakes: it turns."""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import light
SIZE = dict(block=2048, counter=2048, back=2048, far=1024, movers=1024); A = args(); t0 = time.time(); os.makedirs(f'{BUILD}/bake', exist_ok=True)
for job in A['jobs'].split(','):
    at, g = job.split(':'); N = SIZE[at]; bpy.ops.wm.open_mainfile(filepath=f'{BUILD}/lm.blend'); sc = bpy.context.scene; light.rig(g[0], True); gpu(sc, int(A.get('spp', 256)), 0, False); sc.cycles.glossy_bounces = 1; sc.cycles.diffuse_bounces = 6; sc.cycles.sample_clamp_indirect = 4
    for m in bpy.data.materials:        # plain diffuse light: no metal, no relief; near-black colours lifted, or light / colour is noise
        b = m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
        if not b: continue
        for k in ('Metallic', 'Emission Strength', 'Specular IOR Level'): [m.node_tree.links.remove(l) for l in list(b.inputs[k].links)]; b.inputs[k].default_value = 0
        [m.node_tree.links.remove(l) for l in list(b.inputs['Normal'].links)]; c = b.inputs['Base Color']
        if c.links: x = m.node_tree.nodes.new('ShaderNodeVectorMath'); x.operation = 'MAXIMUM'; x.inputs[1].default_value = (.02,) * 3; m.node_tree.links.new(c.links[0].from_socket, x.inputs[0]); m.node_tree.links.new(x.outputs[0], c)
        elif 'glb' not in m: c.default_value = [max(v, .02) for v in c.default_value]
    J = [o for o in bpy.data.objects if o.type == 'MESH' and o['grp'] == at and not o.name.startswith(('bulb_', 'altar'))]
    for o in bpy.data.objects:
        if o.name == 'flychaser_mesh' and at != 'movers': o.hide_render = True
        if o.name == 'cleaver_mesh' and g.endswith('0'): o.hide_render = True
    im = bpy.data.images.new('bk', N, N, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
    for o in J:
        me = o.data; me.uv_layers.active = me.uv_layers['LM']
        for m in me.materials: n = m.node_tree.nodes.get('BK') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'BK'; n.image = im; m.node_tree.nodes.active = n
    sel(J); sc.render.bake.margin_type = 'EXTEND'; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True); im.filepath_raw = f'{BUILD}/bake/{at}_{g}.exr'; im.file_format = 'OPEN_EXR'; im.save(); print('BAKED', at, g, round(time.time() - t0, 1), 's', flush=True)
    if g == 'a':         # which texels belong to a surface
        w = bpy.data.materials.new('w'); w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); e = nt.nodes.new('ShaderNodeEmission'); q = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], q.inputs[0]); n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; nt.nodes.active = n; sc.cycles.samples = 1
        for o in J:
            for i in range(len(o.data.materials)): o.data.materials[i] = w
        sel(J); bpy.ops.object.bake(type='EMIT', margin=0, use_clear=True); a = np.empty(N * N * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(N, N, 4)[::-1, :, 0] > .5; np.save(f'{BUILD}/bake/{at}_mask.npy', a); print('MASK', at, round(float(a.mean()), 3), flush=True)
