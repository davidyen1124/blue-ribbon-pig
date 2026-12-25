"""Photos of scene.blend. ./blender.sh -P preview.py -- [cams=A,Ap,B,Bp] [g=a,b] [spp=64] [s=1] [ev=0]  -> build/previews/<cam>_<g>.jpg"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import light
VA, VB = ((0, .62, .72), (0, .06, -.03), 38), ((0, .42, 1.15), (0, .45, -.6), 48)
CAMS = dict(A=(*VA, 1280, 720), Ap=(*VA, 540, 960), B=(*VB, 1280, 720), Bp=(*VB, 540, 960), C=((0, .16, 1.75), (0, .60, -.6), 50, 1280, 720), Cp=((0, .16, 1.75), (0, .60, -.6), 50, 540, 960),
    left=((-.30, .42, .42), (-.62, -.02, -.12), 34, 960, 720), right=((.30, .42, .42), (.62, .0, -.12), 34, 960, 720), wood=((0, .40, .30), (0, 0, .0), 30, 1200, 700), rail=((0, .75, .55), (0, .93, -.62), 30, 1200, 560), hang=((-.45, .70, .35), (-.78, .80, -.62), 34, 640, 800), wall=((-.2, .62, -.62), (-.85, .62, -1.75), 48, 960, 720), wallr=((.4, .62, -.62), (.85, .62, -1.75), 48, 960, 720), ham=((.55, .72, .35), (.80, .62, -.62), 38, 640, 900))
def cam(k, s=1.):
    p, t, f, w, h = CAMS[k]; sc = bpy.context.scene; c = bpy.data.cameras.new(k); c.sensor_fit = 'VERTICAL'; c.sensor_width = c.sensor_height = 36; c.lens = 18 / math.tan(math.radians(f / 2)); c.clip_start = .02; o = bpy.data.objects.new(k, c); sc.collection.objects.link(o); d = V(t) - V(p); o.matrix_basis = Matrix.Translation(V(p)) @ d.to_track_quat('-Z', 'Y').to_matrix().to_4x4(); sc.camera = o; sc.render.resolution_x, sc.render.resolution_y = int(w * s), int(h * s)
def look(sc, ev=0.): sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'None'; sc.view_settings.exposure = ev; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 93
if __name__ == '__main__':
    A = args(); bpy.ops.wm.open_mainfile(filepath=f'{BUILD}/scene.blend'); sc = bpy.context.scene; gpu(sc, int(A.get('spp', 64)), .03); sc.render.use_persistent_data = True; look(sc, float(A.get('ev', 0))); os.makedirs(f'{BUILD}/previews', exist_ok=True); t = time.time()
    for g in A.get('g', 'a,b').split(','):
        light.rig(g)
        for k in A.get('cams', 'A,Ap,B,Bp').split(','): cam(k, float(A.get('s', 1))); sc.render.filepath = f'{BUILD}/previews/{k}_{g}.jpg'; bpy.ops.render.render(write_still=True); print('SHOT', k, g, round(time.time() - t, 1), flush=True)
