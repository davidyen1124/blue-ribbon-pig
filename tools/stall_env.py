"""blender/build/env_raw.hdr -> public/m/env.hdr: a light blur off the noise, coarser mantissas, run-length coded (<= 300 KB).  uv run --with numpy --with scipy python tools/stall_env.py"""
import os, numpy as np
from scipy import ndimage as nd
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); d = open(f'{R}/blender/build/env_raw.hdr', 'rb').read(); i = d.index(b'\n\n') + 2; j = d.index(b'\n', i); t = d[i:j].split(); H, W = int(t[1]), int(t[3]); p = j + 1; a = np.zeros((H, W, 4), 'u1')
for y in range(H):
    assert d[p] == 2 and d[p + 1] == 2; p += 4
    for c in range(4):
        x = 0
        while x < W:
            n = d[p]; p += 1
            if n > 128: a[y, x:x + n - 128, c] = d[p]; p += 1; x += n - 128
            else: a[y, x:x + n, c] = np.frombuffer(d[p:p + n], 'u1'); p += n; x += n
f = a[..., :3].astype('f4') * np.where(a[..., 3:] > 0, 2. ** (a[..., 3:].astype('f4') - 136), 0); f = nd.gaussian_filter(f, (.6, .6, 0), mode=('nearest', 'wrap', 'nearest')); m = f.max(-1); e = np.where(m > 1e-4, np.ceil(np.log2(np.maximum(m, 1e-9)) + 1e-6), -128); q = np.where(m[..., None] > 1e-4, f / 2. ** e[..., None] * 256, 0); q = np.clip(np.round(q / 4) * 4, 0, 252).astype('u1'); E = np.where(m > 1e-4, e + 128, 0).astype('u1'); o = np.concatenate([q, E[..., None]], -1); out = bytearray(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n' % (H, W))
for y in range(H):
    out += bytes([2, 2, W >> 8, W & 255])
    for c in range(4):
        r = o[y, :, c]; x = 0
        while x < W:
            n = 1
            while x + n < W and n < 127 and r[x + n] == r[x]: n += 1
            if n >= 3: out += bytes([128 + n, r[x]]); x += n; continue
            s = x
            while x < W and x - s < 128 and not (x + 2 < W and r[x] == r[x + 1] == r[x + 2]): x += 1
            out += bytes([x - s]) + r[s:x].tobytes()
open(f'{R}/public/m/env.hdr', 'wb').write(out); print('env.hdr', len(out) >> 10, 'KB, brightest', round(float(f.max()), 2))
