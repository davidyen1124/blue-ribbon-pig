"""The two light sets. rig('a'|'b', bake=False). Lamps are real lights; glowing meshes are only for the eye (no diffuse light), so preview and bake agree."""
from kit import *
K3000, BULB, SIGN, COLD = (1, .69, .40), (1, .62, .30), (1, .74, .40), (.62, .86, 1.)
def link(name, l, p, c, w): l.energy = w; l.color = c; o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o); o['grp'] = 'light'; o.visible_glossy = False; o.visible_camera = False; return o
def pt(name, p, w, c, r=.03): l = bpy.data.lights.new(name, 'POINT'); l.shadow_soft_size = r; o = link(name, l, p, c, w); o.location = V(p); return o
def aim(o, p, to): d = V(to) - V(p); o.matrix_basis = Matrix.Translation(V(p)) @ d.to_track_quat('-Z', 'Y').to_matrix().to_4x4(); return o
def spot(name, p, to, w, c, deg, blend, r): l = bpy.data.lights.new(name, 'SPOT'); l.shadow_soft_size = r; l.spot_size = math.radians(deg); l.spot_blend = blend; return aim(link(name, l, p, c, w), p, to)
def area(name, p, to, w, c, sx, sy, spread=180): l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.spread = math.radians(spread); return aim(link(name, l, p, c, w), p, to)
def glow(mat, col, e, tex=False):
    m = bpy.data.materials.get(mat)
    if m:
        b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = e
        t = next((n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE'), None)
        if tex and t: m.node_tree.links.new(t.outputs[0], b.inputs['Emission Color'])
def rig(g, bake=False):
    sc = bpy.context.scene
    for o in [o for o in bpy.data.objects if o.get('grp') == 'light']: bpy.data.objects.remove(o, do_unlink=True)
    b = g == 'b'
    if not b: spot('A', (.1, .95, .35), (.0, 0, -.03), 48, K3000, 84, 1., .035); pt('A2', (.1, .95, .35), .5, K3000, .035)          # a small bulb under a shade: the pool, and a little that leaks past it
    else:
        for i, x in enumerate((-.62, 0, .62)): pt(f'B{i}', (x, 1.028, -.38), 13, BULB, .028)
        area('Bsign', (0, 1.315, -.488), (0, 1.1, 1.), 7, SIGN, 1.86, .3); area('Bcold', (-3.0, 1.7, .7), (-.8, 0, -1.2), 10, COLD, 1.2, .12, 150)
        for i, x in enumerate((-.62, 0, .62)): pt(f'Bred{i}', (x, 1.235, -.36), 1.4, (1, .045, .018), .09), pt(f'Bglow{i}', (x, 1.075, -.565), 3.0, (1, .05, .02), .05)          # what the red plastic lets through
        area('Baisle', (2.3, 2.3, -1.9), (2.2, 0, -2.6), 2.6, COLD, 1.6, .1, 160); area('Bstreet', (-.4, 1.5, 3.2), (0, .2, -.3), 9, (1, .80, .62), 1.2, .8)
    for x in (-.593, -.517): pt('altar', (x, .855, -1.575), .010, (1, .05, .02), .012)
    for o in bpy.data.objects:
        n = o.name
        if n.startswith('bulb_') or n.startswith('altar') and o.type == 'MESH' or n == 'board': o.visible_shadow = o.visible_diffuse = False
    if not bake: glow('bulb', (1, .66, .34), 26 * b); glow('altar', (1, .05, .02), 1.6); glow('art_board', (1, 1, 1), 1.5 * b, True)
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
