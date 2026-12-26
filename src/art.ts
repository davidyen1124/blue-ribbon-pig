// Painted pictures (loaded when their page is near, freed when it is far) and the die-cut cards made from them.
import { BufferAttribute, BufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, ShapeUtils, Texture, Vector2, Vector3, Vector4, type IUniform, type WebGLRenderer } from 'three'
import CARDS from './cards.json'
import { blank, cardMat, casts, url } from './look'

interface Pic { u: { value: Texture }; ready?: Promise<void>; on: boolean }
const pics = new Map<string, Pic>(); let gl: WebGLRenderer
export const artOn = (r: WebGLRenderer) => { gl = r }
/** The uniform a material can hold on to; the picture arrives in it later. */
export function pic(name: string): IUniform { let p = pics.get(name); if (!p) pics.set(name, (p = { u: { value: blank }, on: false })); return p.u }
export function need(names: string[]) {
  return Promise.all(names.map((n) => {
    pic(n); const p = pics.get(n)!; p.on = true
    return (p.ready ??= (async () => {
      for (let k = 0; ; k++) try {
        const b = await createImageBitmap(await (await fetch(url(`art/${n}.webp`))).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (!p.on) { b.close(); p.ready = undefined; return }
        const t = new Texture(b as unknown as HTMLImageElement); t.flipY = false; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; t.needsUpdate = true; t.onUpdate = () => b.close(); gl.initTexture(t); p.u.value = t; return
      } catch (e) { if (k > 2) { p.ready = undefined; return } await new Promise((r) => setTimeout(r, 700 * (k + 1))) }
    })())
  }))
}
/** Frees every picture that is not in the list. */
export function keep(names: Set<string>) { for (const [n, p] of pics) if (!names.has(n) && p.on) { p.on = false; if (p.u.value !== blank) { p.u.value.dispose(); p.u.value = blank; p.ready = undefined } } }

type C = { w: number; h: number; base: number; out: number[]; holes: number[][] }
export type CardName = keyof typeof CARDS
export const cardSize = (n: CardName) => { const c = CARDS[n] as C; return c.base / c.w }
const geos = new Map<string, BufferGeometry>()
/** Cuts every edge longer than L in half until none is left, so that a card can bend. An edge is judged by its length alone, so neighbours agree. */
function finer(pos: number[], nor: number[], uv: number[], k: number[], L: number) {
  type P = { p: number[]; n: number[]; u: number[]; k: number }; const at = (i: number): P => ({ p: pos.slice(i * 3, i * 3 + 3), n: nor.slice(i * 3, i * 3 + 3), u: uv.slice(i * 2, i * 2 + 2), k: k[i] }), mid = (a: P, b: P): P => ({ p: a.p.map((v, i) => (v + b.p[i]) / 2), n: a.n, u: a.u.map((v, i) => (v + b.u[i]) / 2), k: a.k }), long = (a: P, b: P) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) > L
  const out: P[] = [], todo: [P, P, P][] = []; for (let i = 0; i < k.length; i += 3) todo.push([at(i), at(i + 1), at(i + 2)])
  while (todo.length) {
    let [a, b, c] = todo.pop()!, x = long(a, b), y = long(b, c), z = long(c, a); const n = +x + +y + +z; if (!n) { out.push(a, b, c); continue }
    if (n === 3) { const d = mid(a, b), e = mid(b, c), f = mid(c, a); todo.push([a, d, f], [d, b, e], [f, e, c], [d, e, f]); continue }
    while (!(n === 1 ? x : x && y)) { [a, b, c] = [b, c, a]; [x, y, z] = [y, z, x] }
    const d = mid(a, b); if (n === 1) { todo.push([a, d, c], [d, b, c]); continue } const e = mid(b, c); todo.push([d, b, e], [a, d, e], [a, e, c])
  }
  const g = new BufferGeometry(), F = (n: number, f: (q: P) => number[]) => new BufferAttribute(new Float32Array(out.flatMap(f)), n); g.setAttribute('position', F(3, (q) => q.p)); g.setAttribute('normal', F(3, (q) => q.n)); g.setAttribute('uv', F(2, (q) => q.u)); g.setAttribute('k', F(1, (q) => [q.k])); return g
}
/** Card geometry, w wide, foot on y = 0, middle of the foot at x = 0; cut at x = at (left or right part) when it stands across the spine. */
function cardGeo(name: CardName, w: number, thick: number, cut?: { at: number; side: -1 | 1 }, flip = false) {
  const key = [name, w, thick, cut?.at, cut?.side, flip].join(), had = geos.get(key); if (had) return had
  const c = CARDS[name] as C, toV = (a: number[]) => { const p: Vector2[] = []; for (let i = 0; i < a.length; i += 2) p.push(new Vector2(a[i], a[i + 1])); return p }
  const loops = [toV(c.out), ...c.holes.map(toV)], flat = loops.flat(), tri = ShapeUtils.triangulateShape(loops[0], loops.slice(1))
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], k: number[] = [], s = w / 1000, m = flip ? -1 : 1, X = (u: number) => (u - 500) * s * m, side = cut?.side ?? 0, at = cut?.at ?? 0
  const put = (p: Vector2, z: number, nx: number, ny: number, nz: number, kind: number) => { pos.push(X(p.x), p.y * s, z); nor.push(nx, ny, nz); uv.push(p.x / 1000, (c.base - p.y * c.w / 1000) / c.h); k.push(kind) }
  const inside = (p: Vector2) => !side || (X(p.x) - at) * side >= 0, cross = (a: Vector2, b: Vector2) => { const t = (at - X(a.x)) / (X(b.x) - X(a.x)); return a.clone().lerp(b, t) }
  for (const t of tri) {
    let poly = t.map((i) => flat[i]); if (side) { const q: Vector2[] = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], A = inside(a), B = inside(b); if (A) q.push(a); if (A !== B) q.push(cross(a, b)) }); poly = q }
    for (let i = 1; i + 1 < poly.length; i++) for (const [z, n, kind] of [[thick / 2, 1, 0], [-thick / 2, -1, 1]] as const) for (const p of [poly[0], poly[i], poly[i + 1]]) put(p, z, 0, 0, n, kind)
  }
  for (const L of loops) L.forEach((a0, i) => { let a = a0, b = L[(i + 1) % L.length]; const A = inside(a), B = inside(b); if (!A && !B) return; if (!A) a = cross(a, b); else if (!B) b = cross(a, b); const dx = (b.y - a.y) * m, dy = -(b.x - a.x), l = Math.hypot(dx, dy) || 1; for (const [p, z] of [[a, 1], [b, 1], [b, -1], [a, 1], [b, -1], [a, -1]] as [Vector2, number][]) put(p, z * thick / 2, dx / l, dy / l, 0, 2) })
  const g = finer(pos, nor, uv, k, 0.075); g.computeBoundingSphere(); geos.set(key, g); return g
}
export interface CardLook { uBend: { value: Vector3 }; uAdd: { value: Vector4 }; uLit: { value: number } }
export function cardMesh(name: CardName, w: number, o: { cut?: { at: number; side: -1 | 1 }; flip?: boolean; look?: CardLook } = {}) {
  const look: CardLook = o.look ?? { uBend: { value: new Vector3() }, uAdd: { value: new Vector4() }, uLit: { value: 0 } }
  const m = casts(new Mesh(cardGeo(name, w, 0.012, o.cut, o.flip), cardMat(pic('c-' + name), look as unknown as Record<string, IUniform>))); return { mesh: m, look }
}
