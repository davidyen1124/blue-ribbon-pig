// Unpacks the sculpted models (tools/sculpt.mjs) and builds the noodle limbs.
import { BufferAttribute, BufferGeometry, SphereGeometry, Vector3 } from 'three'
import { url } from './look'
import { grab } from './util'

export interface Part { name: string; at: number[]; on: 'head' | 'body'; wear: number; gloss: number; geo: BufferGeometry; wd?: number; ht?: number }
export interface Def {
  parts: Part[]; eyes?: number[][]; brow: number[]; neck: number[]; ink: string; height: number; mouthAt: number[]; flat?: number; none?: number; noLegs?: number
  hand: string; limb: string; foot: string; sleeve?: string; cuff?: string; pants?: string; arm: number[]; leg: number[]; r: number[]; kind: 'hoof' | 'paw' | 'wing' | 'none'
}
let buf: ArrayBuffer, index: Record<string, [number, number]>, base = 0
const made = new Map<string, Def>()
export async function loadModels(progress: (f: number) => void = () => {}) {
  const r = await grab(url('m/book.pig')), total = Number(r.headers.get('content-length')) || 3.2e6; let n = 0
  const count = new TransformStream<Uint8Array, Uint8Array>({ transform(c, k) { n += c.length; progress(Math.min(1, n / total)); k.enqueue(c) } })
  buf = await new Response(r.body!.pipeThrough(count).pipeThrough(new DecompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>)).arrayBuffer()
  const hl = new DataView(buf).getUint32(0, true); index = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))); base = 4 + hl
}
export const MODELS = () => Object.keys(index)
export function model(name: string): Def {
  const had = made.get(name); if (had) return had
  const at = index[name]; if (!at) throw Error('no model ' + name)
  const o = base + at[0], hl = new DataView(buf).getUint32(o, true), d = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o + 4, hl)))[name], b = o + 4 + hl
  d.parts = d.parts.map((p: any) => {
    const g = new BufferGeometry(), n = p.n, P = new Int16Array(buf, b + p.pos, n * 4), N = new Int8Array(buf, b + p.nor, n * 4), T = new Uint8Array(buf, b + p.tx, n)
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), aw = new Float32Array(n * 2), col = [0, 1, 2].map(() => new Uint8Array(n * 4))
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) { pos[i * 3 + c] = P[i * 4 + c] / 32767 * p.r; nor[i * 3 + c] = N[i * 4 + c] / 127; const t = p.pal[T[i]]; for (let k = 0; k < 3; k++) col[c][i * 4 + k] = t[c * 3 + k] }
      aw[i * 2] = P[i * 4 + 3] / 32767; aw[i * 2 + 1] = N[i * 4 + 3] / 127
    }
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('aw', new BufferAttribute(aw, 2)); g.setAttribute('af', new BufferAttribute(new Int16Array(buf, b + p.f, n * 2), 2, true))
    ;['ca', 'cb', 'cc'].forEach((c, i) => g.setAttribute(c, new BufferAttribute(col[i], 4, true)))
    if (p.uv !== undefined) g.setAttribute('uv', new BufferAttribute(new Uint16Array(buf, b + p.uv, n * 2), 2, true))
    g.setIndex(new BufferAttribute(p.i32 ? new Uint32Array(buf, b + p.idx, p.ni) : new Uint16Array(buf, b + p.idx, p.ni), 1)); g.computeBoundingSphere()
    return { name: p.name, at: p.at, on: p.on, wear: p.wear, gloss: p.gloss ?? 0, geo: g, wd: p.wd, ht: p.ht }
  })
  made.set(name, d); return d
}
/** Mirror image of a part (the other ear). */
export function mirrored(g: BufferGeometry) {
  const m = g.clone(), P = m.attributes.position.array as Float32Array, N = m.attributes.normal.array as Float32Array, I = m.index!.array as Uint16Array
  for (let i = 0; i < P.length; i += 3) { P[i] *= -1; N[i] *= -1 } for (let i = 0; i < I.length; i += 3) { const s = I[i]; I[i] = I[i + 1]; I[i + 1] = s }
  return m
}
const RINGS = 14, SEG = 9, limbs = new Map<string, BufferGeometry>()
/** Tubes for two arms and two legs plus hands and feet. ak = (limb, t, isEnd). */
export function limbGeometry(kind: Def['kind'], noLegs = false) {
  const key = kind + noLegs, had = limbs.get(key); if (had) return had
  const pos: number[] = [], nor: number[] = [], ak: number[] = [], idx: number[] = []
  for (let L = 0; L < (noLegs ? 2 : 4); L++) {
    const b = pos.length / 3
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SEG; j++) { const a = j / SEG * Math.PI * 2; pos.push(Math.cos(a), Math.sin(a), 0); nor.push(Math.cos(a), Math.sin(a), 0); ak.push(L, i / RINGS, 0) }
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) { const a = b + i * SEG + j, c = b + i * SEG + (j + 1) % SEG; idx.push(a, a + SEG, c, c, a + SEG, c + SEG) }
    if (L < 2) { // a round shoulder
      let from = b; for (let c = 1; c <= 4; c++) { const e = c / 4 * Math.PI / 2, q = Math.cos(e), z = -Math.sin(e), at = pos.length / 3; for (let j = 0; j < SEG; j++) { const a = j / SEG * Math.PI * 2; pos.push(Math.cos(a) * q, Math.sin(a) * q, z); nor.push(Math.cos(a) * q, Math.sin(a) * q, z); ak.push(L, 0, 0) } for (let j = 0; j < SEG; j++) { const k = (j + 1) % SEG; idx.push(at + j, from + j, at + k, at + k, from + j, from + k) } from = at }
    }
    const m = L % 2 ? -1 : 1
    const blob = (x: number, y: number, z: number, rx: number, ry: number, rz: number, tilt = 0) => {
      const g = new SphereGeometry(1, 12, 9), P = g.attributes.position, k = pos.length / 3, v = new Vector3(), n = new Vector3(), ax = new Vector3(0, 0, 1)
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); n.set(v.x / rx, v.y / ry, v.z / rz).normalize(); v.set(v.x * rx, v.y * ry, v.z * rz); if (tilt) { v.applyAxisAngle(ax, tilt); n.applyAxisAngle(ax, tilt) } pos.push((v.x + x) * m, v.y + y, v.z + z); nor.push(n.x * m, n.y, n.z); ak.push(L, 1, 1) }
      const I = g.index!.array; for (let i = 0; i < I.length; i += 3) m > 0 ? idx.push(I[i] + k, I[i + 1] + k, I[i + 2] + k) : idx.push(I[i] + k, I[i + 2] + k, I[i + 1] + k)
    }
    if (L < 2) { // hands: y goes on along the arm
      if (kind === 'wing') { blob(0, 0.05, 0, 0.075, 0.1, 0.026); blob(0.04, 0.12, 0, 0.034, 0.075, 0.018, -0.5); blob(0, 0.14, 0, 0.034, 0.08, 0.018); blob(-0.04, 0.12, 0, 0.034, 0.075, 0.018, 0.5) }
      else if (kind === 'paw') { blob(0, 0.03, 0, 0.056, 0.06, 0.046); for (const a of [-0.55, 0, 0.55]) blob(Math.sin(a) * 0.055, 0.045 + Math.cos(a) * 0.045, 0.004, 0.022, 0.038, 0.024, -a); blob(0.052, 0.012, 0.014, 0.018, 0.034, 0.02, -1) }
      else if (kind === 'none') { blob(0, 0.05, 0, 0.088, 0.088, 0.05); for (const [a, l] of [[-0.42, 0.052], [-0.14, 0.064], [0.14, 0.062], [0.4, 0.05]]) blob(Math.sin(a) * 0.15, 0.06 + Math.cos(a) * 0.1, 0.006, 0.026, l, 0.028, -a); blob(0.092, 0.045, 0.018, 0.027, 0.055, 0.03, -0.9) }
      else { blob(0, 0.02, 0, 0.047, 0.054, 0.04); blob(0.018, 0.055, 0, 0.02, 0.026, 0.028); blob(-0.018, 0.055, 0, 0.02, 0.026, 0.028) }
    } else if (kind === 'wing') { for (const a of [-0.45, 0, 0.45]) blob(Math.sin(a) * 0.05, 0.014, 0.03 + Math.cos(a) * 0.04, 0.017, 0.015, 0.06); blob(0, 0.014, -0.03, 0.015, 0.014, 0.035) }
    else if (kind === 'paw') { blob(0, 0.036, 0.045, 0.062, 0.042, 0.1); for (const a of [-0.04, 0, 0.04]) blob(a, 0.03, 0.135, 0.022, 0.026, 0.03) }
    else { blob(0, 0.032, 0.012, 0.052, 0.04, 0.062) }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('ak', new BufferAttribute(new Float32Array(ak), 3)); g.setIndex(idx); limbs.set(key, g); return g
}
