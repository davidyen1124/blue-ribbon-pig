"""build/bake/<atlas>_<g>_f_dn.exr -> public/l/<atlas>_<g>.webp (sRGB-coded light / range, 1-LSB dither) + build/bake/ranges.json"""
import os, json, glob, numpy as np, OpenEXR
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = f'{R}/blender/build/bake'; os.makedirs(f'{R}/public/l', exist_ok=True); rng = np.random.default_rng(1); rg = {}; tot = 0; CAP = dict(movers_b=9., back_b=2.6)
def rd(p): ch = OpenEXR.File(p).channels(); k = [c for c in ch if c in ('RGB', 'RGBA')]; return np.nan_to_num((ch[k[0]].pixels[..., :3] if k else np.stack([ch[c].pixels for c in 'RGB'], -1)).astype('f4')).clip(0)
for p in sorted(glob.glob(f'{B}/*_f_dn.exr')):
    n = os.path.basename(p)[:-9]; im = rd(p); l = im.max(-1); q = l[np.load(f"{B}/{n.split('_')[0]}_mask.npy")]; r = min(float(np.percentile(q, 99.9)) * 1.05, 2.5 * float(np.percentile(q, 98.5)), CAP.get(n, 9e9)); x = im / np.maximum(r, l)[..., None]          # clip by scaling the whole pixel, so bright red stays red
    s = np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055) * 255 + (rng.random(x.shape[:2]) - .5)[..., None]; o = f"{B if n.endswith('0') else R + '/public/l'}/{n}.webp"; Image.fromarray(np.clip(s + .5, 0, 255).astype('u1')).save(o, quality=92, method=6, use_sharp_yuv=True); rg[n] = round(r, 4); z = os.path.getsize(o); tot += z * (not n.endswith('0')); print(f'{n:10s} {im.shape[0]} range {r:.3f} mean {q.mean():.4f} median {np.median(q):.4f} {z >> 10} KB')
json.dump(rg, open(f'{B}/ranges.json', 'w')); print('TOTAL', tot >> 10, 'KB')
