"""public/m/env.hdr: 512x256 equirect from (0, .35, .1), light set B, for reflections on steel. ./blender.sh -P env.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import light
bpy.ops.wm.open_mainfile(filepath=f'{BUILD}/scene.blend'); sc = bpy.context.scene; gpu(sc, 256, .02); light.rig('b'); c = bpy.data.cameras.new('e'); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; c.clip_start = .02; o = bpy.data.objects.new('e', c); sc.collection.objects.link(o); sc.camera = o
for n in ('flychaser_mesh',): bpy.data.objects[n].hide_render = True
# three.js equirect: the centre of the picture is +x
o.matrix_basis = Matrix.Translation(V(0, .35, .1)) @ Matrix.Rotation(math.radians(-90), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'X')
sc.render.resolution_x, sc.render.resolution_y = 512, 256; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'HDR'; sc.render.filepath = f'{BUILD}/env_raw.hdr'; bpy.ops.render.render(write_still=True)
sc.render.image_settings.file_format = 'JPEG'; sc.view_settings.view_transform = 'AgX'; bpy.data.images['Render Result'].save_render(f'{BUILD}/env.jpg'); print('ENV', os.path.getsize(f'{BUILD}/env_raw.hdr'))
