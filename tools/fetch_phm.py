"""Download Poly Haven CC0 models (glTF): python3 Tools/fetch_phm.py [res=1k] id ... -> art/phm/<id>/<res>/<id>.gltf (+ .bin, textures/; .blend when a set has no glTF)
Writes art/phm/<id>/info.json (name, authors, dimensions in mm) and adds each model to public/licenses.txt."""
import json, os, sys, urllib.request, concurrent.futures as cf
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); D = os.path.join(ROOT, 'blender', 'build', 'phm')
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=180).read()
def one(a, res):
    d = os.path.join(D, a, res); os.makedirs(d, exist_ok=True)
    if not os.path.exists(os.path.join(D, a, 'info.json')):
        i = json.loads(get(f'https://api.polyhaven.com/info/{a}'))
        json.dump({k: i.get(k) for k in ('name', 'authors', 'dimensions', 'categories')}, open(os.path.join(D, a, 'info.json'), 'w'), indent=1)
    if os.path.exists(os.path.join(d, 'ok')): return a + ' have'
    F = json.loads(get(f'https://api.polyhaven.com/files/{a}')); fmt = 'gltf' if 'gltf' in F else 'blend'   # a few sets come only as .blend/.fbx
    f = F[fmt]; r = res if res in f else sorted(f)[0]; g = f[r][fmt]
    open(os.path.join(d, f'{a}.{fmt}'), 'wb').write(get(g['url']))
    for p, e in g.get('include', {}).items():
        q = os.path.join(d, p); os.makedirs(os.path.dirname(q), exist_ok=True); open(q, 'wb').write(get(e['url']))
    open(os.path.join(d, 'ok'), 'w').write(r)
    return f'{a} ok {r} ({len(g.get("include", {}))} files)'
def safe(a, r):
    try: return one(a, r)
    except Exception as e: return f'{a} FAILED {e!r}'
def licenses(ids):
    p = os.path.join(ROOT, 'public', 'licenses.txt'); txt = open(p).read() if os.path.exists(p) else ''
    add = []
    for a in ids:
        ip = os.path.join(D, a, 'info.json')
        if not os.path.exists(ip) or f'polyhaven.com/a/{a}' in txt: continue
        i = json.load(open(ip)); add.append(f"- {i['name']}, by {', '.join(i['authors'] or {})}: https://polyhaven.com/a/{a} (CC0 model)")
    if add:
        if 'Poly Haven' not in txt: txt += ('\n' if txt else '') + 'Poly Haven (polyhaven.com), CC0 1.0, public domain:\n'
        open(p, 'w').write(txt.rstrip('\n') + '\n' + '\n'.join(add) + '\n')
if __name__ == '__main__':
    args = sys.argv[1:]; res = '1k'
    if args and args[0].endswith('k') and args[0][:-1].isdigit(): res = args.pop(0)
    with cf.ThreadPoolExecutor(12) as ex:
        for r in ex.map(lambda a: safe(a, res), args): print(r, flush=True)

