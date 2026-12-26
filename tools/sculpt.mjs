// Sculpts everybody and everything in the book as distance fields → public/m/book.pig (gzip; the page unpacks it).   node tools/sculpt.mjs [name …]
// Metres, y up, facing +z, standing on y = 0. One process per model, cached in .local/m, then packed together.
import fs from 'node:fs'
import { spawn } from 'node:child_process'
import zlib from 'node:zlib'
import { ell, sph, cap, box, cyl, torus, smin, uni, sub, inter, rot, mesh, ss, pack, hypot, flipX, grow, plane } from './sdf.mjs'
const { min, max, abs, sin, cos, PI, atan2, sqrt, floor } = Math
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255]

/** Box around f<0, found by coarse sampling. */
function around(f, R = 1.9, st = 0.045) {
  const b = [9, 9, 9, -9, -9, -9]
  for (let x = -R; x <= R; x += st) for (let y = -0.8; y <= 2.3; y += st) for (let z = -R; z <= R; z += st) {
    const d = f(x, y, z); if (d > 0.3) { z += (floor((d - 0.1) * 0.8 / st)) * st; continue }
    if (d < st * 0.9) { b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = min(b[2], z); b[3] = max(b[3], x); b[4] = max(b[4], y); b[5] = max(b[5], z) }
  }
  if (b[0] > 8) throw Error('nothing there')
  return b.map((v, i) => v + (i < 3 ? -1 : 1) * (st + 0.02))
}
/** Meshes one shape. o: {b: bounds, h: voxel, err, a, b2, c: colours, f: [field for b2, field for c] (metres, >0 = painted), w: (x,y,z) => [head, tail], at, on, wear, glow, gloss} */
function part(name, f, o = {}) {
  const q = o.f && ((x, y, z) => [0, 1].map((k) => (o.f[k] ? max(-0.25, min(0.25, o.f[k](x, y, z) * 5)) : 0)))
  const m = mesh(f, o.b ?? around(f, o.R), o.h ?? 0.012, o.err ?? 0.0009, 0, q)
  const n = m.n, A = hex(o.a ?? '#ffffff'), B = hex(o.b2 ?? o.a ?? '#ffffff'), C = hex(o.c ?? o.a ?? '#ffffff')
  const a = [], b = [], c = [], fl = new Float32Array(n * 2).fill(-1), w = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]
    a.push(...A); b.push(...B); c.push(...C)
    if (o.f) for (let k = 0; k < 2; k++) if (o.f[k]) fl[i * 2 + k] = max(-1, min(1, o.f[k](x, y, z) * 5))
    if (o.w) { const q = o.w(x, y, z); w[i * 2] = q[0]; w[i * 2 + 1] = q[1] ?? 0 }
  }
  return { name, pos: m.pos, nor: m.nor, idx: m.idx, a, b, c, f: fl, w, meta: { at: o.at ?? [0, 0, 0], on: o.on ?? 'head', glow: o.glow ?? 0, gloss: o.gloss ?? 0, wear: o.wear ? 1 : 0 } }
}
/** Joins parts with the same behaviour into one draw call. */
function join(name, ...ps) {
  const n = ps.reduce((s, p) => s + p.pos.length / 3, 0)
  const o = { name, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), f: new Float32Array(n * 2), w: new Float32Array(n * 2), a: [], b: [], c: [], idx: [], meta: ps[0].meta }
  let k = 0
  for (const p of ps) {
    o.pos.set(p.pos, k * 3); o.nor.set(p.nor, k * 3); o.f.set(p.f, k * 2); o.w.set(p.w, k * 2)
    for (const c of ['a', 'b', 'c']) for (const v of p[c]) o[c].push(v)
    for (const i of p.idx) o.idx.push(i + k)
    k += p.pos.length / 3
  }
  return o
}
/** Where a ray from the front hits f at (x, y). */
const frontZ = (f, x, y, z0 = 1.6) => { let z = z0; for (let k = 0; k < 160; k++) { const d = f(x, y, z); if (d < 0.0005) return z; z -= max(d * 0.7, 0.0004); if (z < -1) break } return z }
/** A patch lying on the surface f, seen from the front: for the mouth. */
function mouth(f, cy, wd, ht, w = () => [1, 0], cx = 0, lift = 0.006, nx = 24, ny = 14) {
  const pos = [], nor = [], uv = [], idx = [], W = []
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = cx + (i / nx - 0.5) * wd, y = cy + (j / ny - 0.5) * ht, z = frontZ(f, x, y)
    const e = 0.004, g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = hypot(...g) || 1
    for (let c = 0; c < 3; c++) { nor.push(g[c] / l); pos.push([x, y, z][c] + (g[c] / l) * lift) }
    uv.push(i / nx, j / ny); W.push(...w(x, y, z).concat(0).slice(0, 2))
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1) }
  const n = pos.length / 3, w4 = new Array(n * 4).fill(255)
  return { name: 'mouth', pos, nor, uv, idx, a: w4, b: w4, c: w4, w: W, f: new Float32Array(n * 2).fill(-1), meta: { at: [0, 0, 0], on: 'body', wd, ht } }
}
const chain = (pts, k = 0.02) => smin(k, ...pts.slice(1).map((p, i) => cap(pts[i].slice(0, 3), p.slice(0, 3), pts[i][3], p[3])))
const twin = (f) => uni(f, flipX(f))
const move = (f, x, y, z) => (a, b, c) => f(a - x, b - y, c - z)
const scale = (f, s) => (x, y, z) => f(x / s, y / s, z / s) * s
const rnd = (s) => { let a = s; return () => { a = (a * 16807) % 2147483647; return (a - 1) / 2147483646 } }
const onto = (f, p) => { for (let i = 0; i < 12; i++) { const [x, y, z] = p, e = 0.004, d = f(x, y, z), g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = hypot(...g) || 1; for (let c = 0; c < 3; c++) p[c] -= (g[c] / l) * d * 0.8 } return p }
/** Spots scattered over the surface of f inside a box; irregular, never touching. */
const blotches = (seed, n, area, r0, r1, f) => { const q = rnd(seed), P = []; for (let t = 0; t < 6000 && P.length < n; t++) { const p = [area[0] + q() * (area[3] - area[0]), area[1] + q() * (area[4] - area[1]), area[2] + q() * (area[5] - area[2]), r0 + q() * (r1 - r0)]; onto(f, p); if (P.every((o) => hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) > (p[3] + o[3]) * 1.12)) P.push(p) } return (x, y, z) => { let d = -9; for (const p of P) d = max(d, p[3] - hypot(x - p[0], (y - p[1]) * 0.85, z - p[2])); return d } }
const stripes = (y, w) => { const t = y / w, s = abs(t - floor(t) - 0.5); return (s - 0.25) * w * 2 }
const ring = (f, r) => (x, y, z) => abs(f(x, y, z)) - r
const eyes = (f, x, y, r, sink = 0.32, r2 = r) => [[x, y, frontZ(f, x, y) - r * sink, r], [-x, y, frontZ(f, -x, y) - r2 * sink, r2]]
/** RIDE: sits on the skin and moves with it when the belly grows. */
const W1 = () => [1, 0], W0 = () => [0, 0], RIDE = () => [0, -1]

const PINK = '#f2a0a0', PINKL = '#f9c3bb', PINKD = '#d9727c', INK = '#4a1f26', CLOTH = '#fff8ea', BLUE = '#2456b8', BLUED = '#17357c', GOLD = '#f0b62c', STEEL = '#aeb6c2', WOOD = '#c98a4b', WOODD = '#8d5a2c'

/** Pig ear, pointing up and out, tip folded forward. */
const pigEar = (at, s = 1, a = PINK, inn = PINKD, wear) => part('earL', scale(rot(smin(0.03, ell(0.04, 0.07, 0, 0.07, 0.1, 0.026), cap([0.05, 0.13, 0.01], [0.09, 0.17, 0.075], 0.045, 0.02)), [0, 0, 0], 'z', -0.45), s), { a, b2: inn, at, h: 0.0075, f: [(x, y, z) => min(z / s - 0.002, 0.052 - hypot((x / s - 0.075) * 0.9, (y / s - 0.06) * 0.62))] })
/** Head of a pig around (0, cy, cz): k = size. */
function pigHead(cy, k = 1, cz = 0) {
  const skull = ell(0, cy, cz, 0.3 * k, 0.262 * k, 0.262 * k), cheeks = twin(ell(0.165 * k, cy - 0.09 * k, cz + 0.1 * k, 0.13 * k, 0.11 * k, 0.13 * k))
  const muz = ell(0, cy - 0.085 * k, cz + 0.17 * k, 0.185 * k, 0.13 * k, 0.15 * k)
  const sn = [0, cy - 0.012 * k, cz + 0.325 * k], snout = smin(0.02 * k, box(...sn, 0.088 * k, 0.062 * k, 0.045 * k, 0.04 * k), torus(0, 0, 0, 1, 0.001))
  const holes = twin(ell(0.035 * k, sn[1] + 0.004 * k, sn[2] + 0.046 * k, 0.017 * k, 0.026 * k, 0.026 * k))
  const bare = smin(0.05 * k, smin(0.09 * k, skull, cheeks), muz)
  return { skull, bare, full: sub(smin(0.035 * k, bare, box(...sn, 0.088 * k, 0.062 * k, 0.045 * k, 0.04 * k)), holes, 0.012 * k), holes, sn, k, cy, cz }
}
const nostril = (H) => (x, y, z) => -H.holes(x, y, z) + 0.004 * H.k
const blush = (H) => (x, y, z) => min(0.058 * H.k - hypot(abs(x) - 0.205 * H.k, (y - H.cy + 0.075 * H.k) * 1.25), z - H.cz)
const curl = (y, z, r = 0.02) => { const P = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = t * PI * 3.2, q = 0.045 * (1 - t * 0.35); P.push([sin(a) * q, y + cos(a) * q - q + t * 0.03, z - t * 0.12, r * (1 - t * 0.45)]) } return chain(P, 0.004) }
const pigDef = (H, o) => ({ brow: [0.118 * H.k, H.cy + 0.262 * H.k, frontZ(H.bare, 0.118 * H.k, H.cy + 0.21 * H.k) - 0.01, 0.07 * H.k], ink: INK, mouthAt: [0, H.cy - 0.13 * H.k, H.cz + 0.32 * H.k], hand: PINKD, limb: PINK, foot: '#a94d5a', kind: 'hoof', ...o })

const M = {}
// ═══════════════════════════════════════ 阿排
M.pai = () => {
  const H = pigHead(0.71, 1, 0.015), body = ell(0, 0.33, 0, 0.215, 0.235, 0.195), all = smin(0.1, body, H.full), w = (x, y, z) => [ss(0.42, 0.56, y + z * 0.1), 0]
  const knot = uni(sph(0, 0.485, 0.215, 0.032), ell(0.05, 0.44, 0.215, 0.028, 0.06, 0.014), ell(-0.035, 0.43, 0.22, 0.028, 0.065, 0.014))
  const scarf = smin(0.02, torus(0, 0.487, 0.01, 0.182, 0.034, 0.9), knot)
  const band = (x, y, z) => max(abs(hypot(x, z) - 0.185) - 0.012, abs(y - 0.06) - 0.06) - 0.006
  const puff = (x, y, z) => { const a = atan2(z, x), l = cos(a * 6) * 0.5 + 0.5; return ell(0, 0.2, 0, 0.235 + 0.026 * l, 0.115, 0.235 + 0.026 * l)(x, y, z) }
  // the blue ribbon: a sash from the shoulder to the hip and a rosette with long tails on his chest
  const cloth = grow(smin(0.1, body, ell(0, 0.6, 0.015, 0.2, 0.2, 0.2)), 0.013), sash = (x, y, z) => max(cloth(x, y, z), abs(x * (z > 0 ? 0.72 : -0.72) + (y - 0.335) * 0.7) - 0.042, y - 0.475, 0.12 - y), rc = [-0.105, 0.285], rz = frontZ(cloth, ...rc) + 0.012
  const tails = uni(...[-1, 1].map((k) => rot(box(rc[0] + k * 0.028, rc[1] - 0.105, rz - 0.004, 0.026, 0.085, 0.006, 0.004), [rc[0], rc[1], rz], 'z', k * 0.24))), rose = (x, y, z) => { const X = x - rc[0], Y = y - rc[1], a = atan2(Y, X), r = 0.078 + 0.009 * cos(a * 14); return max(hypot(X, Y) - r, abs(z - rz - 0.012) - 0.014) - 0.004 }, coin = cyl(rc[0], rc[1], 0, 0.1, 0.1, 0); void coin
  const seal = (x, y, z) => max(hypot(x - rc[0], y - rc[1]) - 0.043, abs(z - rz - 0.028) - 0.01) - 0.004
  return {
    parts: [
      join('body', part('b', all, { a: PINK, b2: '#6b2a35', c: PINKL, w, h: 0.0105, err: 0.0006, f: [nostril(H), (x, y, z) => max(blush(H)(x, y, z), min(0.135 - hypot(x, (y - 0.3) * 0.8), z - 0.05))] }), part('t', curl(0.33, -0.17), { a: PINK, w: (x, y, z) => [0, ss(-0.17, -0.27, z)], h: 0.007 })),
      mouth(H.full, 0.578, 0.3, 0.15), pigEar([0.185, 0.9, 0.0]),
      join('scarf', part('s', scarf, { a: BLUE, b2: '#dfe9ff', on: 'body', wear: 1, h: 0.009, f: [(x, y, z) => 0.009 - abs(hypot(x * 16 - Math.round(x * 16), (y + z) * 16 - Math.round((y + z) * 16)) - 0.0) / 16 - 0.0] })),
      join('hat', part('h1', band, { a: CLOTH, at: [0.02, 0.93, -0.01], wear: 1, h: 0.0095 }), part('h2', puff, { a: '#fffdf6', b2: '#e6dcc8', at: [0.02, 0.93, -0.01], wear: 1, h: 0.012, f: [(x, y, z) => 0.012 - abs(sin(atan2(z, x) * 3)) * 0.12] })),
      join('ribbon', part('r0', sash, { a: BLUE, b2: '#ffe9a8', on: 'body', wear: 1, h: 0.0085, err: 0.0005, f: [(x, y, z) => 0.0055 - abs(abs(x * (z > 0 ? 0.72 : -0.72) + (y - 0.335) * 0.7) - 0.03)] }), part('r1', tails, { a: BLUED, b2: '#ffe9a8', w: RIDE, on: 'body', wear: 1, h: 0.0055 }), part('r2', rose, { a: BLUE, b2: '#7fb2ff', w: RIDE, on: 'body', wear: 1, h: 0.006, f: [(x, y) => 0.008 - abs(hypot(x - rc[0], y - rc[1]) - 0.062)] }), part('r3', seal, { a: GOLD, b2: '#fff3bf', w: RIDE, on: 'body', wear: 1, h: 0.0055, f: [(x, y) => 0.004 - abs(hypot(x - rc[0], y - rc[1]) - 0.032)] })),
    ],
    ...pigDef(H, { eyes: eyes(H.bare, 0.118, 0.838, 0.102, 0.42, 0.108), neck: [0, 0.5, 0], arm: [0.18, 0.42, 0.04], leg: [0.1, 0.16, 0], r: [0.043, 0.047], height: 1.0 }),
  }
}
// ═══════════════════════════════════════ the brothers and sisters, shaped by their names
M.xiang = () => { // 香腸
  const c = '#c94a3a', body = cap([0, 0.2, 0], [0, 1.02, 0.02], 0.185, 0.18), knots = uni(cap([0, 1.19, 0.02], [0.02, 1.27, 0.03], 0.035, 0.06), cap([0, 0.05, 0], [0, 0.0, 0], 0.05, 0.03))
  const sn = box(0, 0.86, 0.19, 0.075, 0.053, 0.04, 0.034), holes = twin(ell(0.03, 0.863, 0.232, 0.014, 0.022, 0.02)), all = sub(smin(0.03, body, sn, knots), holes, 0.01), fat = blotches(5, 40, [-0.2, 0.1, -0.2, 0.2, 1.1, 0.2], 0.016, 0.034, body)
  return { parts: [join('body', part('b', all, { a: c, b2: '#f3b7a0', c: '#4d151a', w: (x, y) => [ss(0.35, 0.95, y), 0], h: 0.011, f: [(x, y, z) => min(fat(x, y, z), max(0.75 - y, 0.08 - z)), (x, y, z) => -holes(x, y, z) + 0.004] }), part('t', curl(0.3, -0.17), { a: c, w: (x, y, z) => [0, ss(-0.17, -0.27, z)], h: 0.007 })), mouth(body, 0.755, 0.25, 0.14), pigEar([0.12, 1.06, 0.0], 0.8, c, '#8e2a2a')],
    eyes: eyes(body, 0.08, 0.985, 0.078, 0.35, 0.084), brow: [0.08, 1.09, 0.2, 0.055], neck: [0, 0.5, 0], ink: '#3d1013', mouthAt: [0, 0.76, 0.2], hand: '#8e2a2a', limb: c, foot: '#7c2323', kind: 'hoof', arm: [0.16, 0.55, 0.03], leg: [0.08, 0.14, 0], r: [0.036, 0.04], height: 1.28 }
}
M.gong = () => { // 貢丸
  const c = '#d2ae93', ball = ell(0, 0.46, 0, 0.375, 0.36, 0.36), H = pigHead(0.5, 0.95, 0.09), sn = box(0, 0.47, 0.385, 0.085, 0.06, 0.045, 0.038), holes = twin(ell(0.034, 0.474, 0.432, 0.016, 0.025, 0.024)), all = sub(smin(0.04, ball, sn), holes, 0.01), sp = blotches(11, 60, [-0.4, 0.1, -0.4, 0.4, 0.85, 0.4], 0.006, 0.013, ball)
  void H
  return { parts: [join('body', part('b', all, { a: c, b2: '#8f6a55', c: '#5a3328', w: W1, h: 0.0125, f: [(x, y, z) => max(sp(x, y, z), min(0.05 - hypot(abs(x) - 0.235, (y - 0.4) * 1.2), z)) , (x, y, z) => -holes(x, y, z) + 0.004] }), part('t', curl(0.44, -0.34), { a: c, w: W0, h: 0.007 })), mouth(ball, 0.35, 0.34, 0.15), pigEar([0.2, 0.735, 0.0], 0.85, c, '#b07f68')],
    eyes: eyes(ball, 0.115, 0.6, 0.095, 0.3, 0.088), brow: [0.115, 0.73, 0.3, 0.06], neck: [0, 0.25, 0], ink: '#4a2a22', mouthAt: [0, 0.36, 0.36], hand: '#a97a63', limb: c, foot: '#8f6250', kind: 'hoof', arm: [0.33, 0.42, 0.05], leg: [0.13, 0.14, 0], r: [0.038, 0.044], height: 0.84 }
}
M.song = () => { // 肉鬆
  const c = '#d8943c', q = rnd(77), tufts = []
  for (let i = 0; i < 95; i++) { const y = 1 - 2 * (i + 0.5) / 95, r = sqrt(1 - y * y), a = i * 2.39996, d = [sin(a) * r, y, cos(a) * r]; if (d[2] > 0.72 && abs(d[1] - 0.1) < 0.5) continue; const o = [d[0] * 0.25, 0.44 + d[1] * 0.27, d[2] * 0.24], e = 0.09 + q() * 0.09; tufts.push(cap(o, [o[0] + d[0] * e + (q() - 0.5) * 0.09, o[1] + d[1] * e + (q() - 0.5) * 0.09, o[2] + d[2] * e], 0.055, 0.008)) }
  const wool = smin(0.025, ell(0, 0.44, 0, 0.28, 0.3, 0.27), ...tufts), face = ell(0, 0.5, 0.15, 0.2, 0.185, 0.17), sn = box(0, 0.475, 0.325, 0.07, 0.05, 0.036, 0.032), holes = twin(ell(0.028, 0.478, 0.362, 0.013, 0.021, 0.02)), f2 = sub(smin(0.03, face, sn), holes, 0.008)
  return { parts: [join('body', part('b', wool, { a: c, b2: '#a8641f', w: W0, h: 0.012, err: 0.0008, f: [(x, y, z) => sin(x * 60 + z * 40 + sin(y * 30) * 2) * 0.01 - 0.004] }), part('f', f2, { a: '#f6b79c', b2: '#5a2a22', w: W1, h: 0.0095, f: [(x, y, z) => -holes(x, y, z) + 0.004] })), mouth(face, 0.4, 0.22, 0.11), pigEar([0.17, 0.72, 0.03], 0.85, '#f0a88c', '#c9705c')],
    eyes: eyes(face, 0.085, 0.585, 0.08, 0.3, 0.074), brow: [0.085, 0.69, 0.27, 0.05], neck: [0, 0.35, 0.05], ink: '#4c2a10', mouthAt: [0, 0.4, 0.32], hand: '#c9705c', limb: '#f0a88c', foot: '#a3543f', kind: 'hoof', arm: [0.27, 0.36, 0.08], leg: [0.1, 0.18, 0], r: [0.034, 0.038], height: 0.86 }
}
M.xue = () => { // 豬血糕
  const c = '#43282d', blk = box(0, 0.46, 0, 0.27, 0.34, 0.15, 0.05), rice = blotches(21, 130, [-0.28, 0.1, -0.16, 0.28, 0.72, 0.16], 0.01, 0.017, blk), top = smin(0.02, box(0, 0.79, 0, 0.275, 0.045, 0.155, 0.04), ...Array.from({ length: 14 }, (_, i) => sph(-0.22 + (i % 7) * 0.073, 0.82 + 0.012 * sin(i * 3), i < 7 ? 0.07 : -0.06, 0.035))), herb = uni(...Array.from({ length: 11 }, (_, i) => rot(ell(-0.2 + i * 0.04, 0.865, 0.09 * sin(i * 2.3), 0.032, 0.008, 0.016), [-0.2 + i * 0.04, 0.865, 0], 'z', i))), stick = cap([0.03, 0.7, 0], [0.05, 1.16, 0], 0.016, 0.014)
  const sn = box(0, 0.44, 0.17, 0.07, 0.048, 0.035, 0.03), holes = twin(ell(0.028, 0.443, 0.207, 0.013, 0.02, 0.018)), all = sub(smin(0.02, blk, sn), holes, 0.008)
  return { parts: [join('body', part('b', all, { a: c, b2: '#8d6a63', c: '#170c10', w: W0, h: 0.0105, f: [(x, y, z) => min(rice(x, y, z), max(0.3 - y, abs(x) - 0.17)), (x, y, z) => -holes(x, y, z) + 0.004] }), part('p', top, { a: '#d9a55a', w: W0, h: 0.011 }), part('h', herb, { a: '#4f9a3a', w: W0, h: 0.007 }), part('s', stick, { a: '#e8cf9a', w: W0, h: 0.0075 })), mouth(blk, 0.335, 0.26, 0.12, W0)],
    eyes: eyes(blk, 0.09, 0.565, 0.076, 0.12, 0.076), brow: [0.09, 0.665, 0.165, 0.062], neck: [0, 0.2, 0], ink: '#170c10', mouthAt: [0, 0.34, 0.16], hand: '#6b444a', limb: c, foot: '#2a171b', kind: 'hoof', arm: [0.26, 0.42, 0.02], leg: [0.12, 0.16, 0], r: [0.036, 0.042], height: 0.92, flat: 1 }
}
// ═══════════════════════════════════════ 媽媽
M.mama = () => {
  const H = pigHead(0.98, 1.06, 0.03), body = smin(0.12, ell(0, 0.42, 0.01, 0.335, 0.33, 0.3), ell(0, 0.66, 0.02, 0.25, 0.18, 0.21)), all = smin(0.07, body, H.full), w = (x, y, z) => [ss(0.68, 0.82, y + z * 0.08), 0]
  const dress = sub(grow(body, 0.016), (x, y, z) => min(y - 0.19, 0.735 - y), 0.012), flowers = blotches(31, 34, [-0.4, 0.2, -0.36, 0.4, 0.7, 0.36], 0.03, 0.05, dress), dots = blotches(31, 34, [-0.4, 0.2, -0.36, 0.4, 0.7, 0.36], 0.0115, 0.016, dress)
  const roll = (x, y, z, a) => rot(cyl(x, y, z, 0.062, 0.001, 0), [x, y, z], 'z', a), curls = uni(...[[0, 1.255, 0.08], [0.135, 1.215, 0.05], [-0.135, 1.215, 0.05], [0.07, 1.255, -0.06], [-0.075, 1.25, -0.06], [0.2, 1.1, -0.08], [-0.2, 1.1, -0.08]].map(([x, y, z]) => cap([x - 0.055, y - x * 0.1, z], [x + 0.055, y - x * 0.35, z], 0.052, 0.052)))
  void roll
  const hair = sub(grow(H.skull, 0.024), (x, y, z) => min(y - 1.12 - max(z, 0) * 0.42 - abs(x) * 0.12, 9), 0.02)
  return { parts: [join('body', part('b', all, { a: PINK, b2: '#6b2a35', c: PINKL, w, h: 0.0125, f: [nostril(H), blush(H)] }), part('d', dress, { a: '#d23a45', b2: '#ffd9d2', c: '#f0b62c', w: W0, h: 0.0125, err: 0.0006, f: [flowers, dots] }), part('t', curl(0.42, -0.27), { a: PINK, w: (x, y, z) => [0, 1], h: 0.0075 }), part('hr', hair, { a: '#5a2f22', w: W1, h: 0.012 }), part('cu', curls, { a: '#ff8fb0', b2: '#ffd2df', w: W1, h: 0.0095, f: [(x) => stripes(x + 5, 0.026)] })),
    mouth(H.full, 0.842, 0.31, 0.15), pigEar([0.215, 1.15, 0.0], 1.05)],
    ...pigDef(H, { eyes: eyes(H.bare, 0.118, 1.112, 0.092, 0.42, 0.092), neck: [0, 0.76, 0], arm: [0.27, 0.62, 0.05], leg: [0.14, 0.2, 0], r: [0.055, 0.058], height: 1.3, sleeve: '#d23a45', foot: '#4a9ad8' }) }
}
// ═══════════════════════════════════════ 阿公, very tanned
M.agong = () => {
  const H = pigHead(0.47, 0.98, 0.3), body = smin(0.12, ell(0, 0.27, -0.12, 0.32, 0.22, 0.42), twin(ell(0.24, 0.2, -0.35, 0.13, 0.14, 0.18)), twin(ell(0.22, 0.16, 0.16, 0.1, 0.09, 0.15))), all = smin(0.07, body, H.full), c = '#b5521d', dk = '#7a2d10'
  const cuts = (x, y, z) => min(0.011 - abs(((x + z + 5) % 0.17) - 0.085) * 0.8, 0.011 - 0, y - 0.28, 0.12 - z) , cuts2 = (x, y, z) => min(0.011 - abs(((x - z + 5) % 0.17) - 0.085) * 0.8, y - 0.28, 0.12 - z)
  const eg = eyes(H.bare, 0.115, 0.59, 0.08, 0.35, 0.08), gl = uni(...eg.map(([x, y, z]) => rot(torus(x, y, z + 0.065, 0.088, 0.0105), [x, y, z + 0.065], 'x', PI / 2 - 0.1)), cap([-0.03, 0.6, eg[0][2] + 0.07], [0.03, 0.6, eg[0][2] + 0.07], 0.009))
  const brows = twin(smin(0.012, ell(0.115, 0.71, 0.505, 0.06, 0.02, 0.022), ell(0.17, 0.695, 0.48, 0.035, 0.016, 0.02))), beard = smin(0.012, ...[-0.06, -0.03, 0, 0.03, 0.06].map((x) => cap([x, 0.3, 0.57], [x * 1.2, 0.2 - abs(x) * -0.6, 0.6], 0.022, 0.006)))
  const leaves = uni(...Array.from({ length: 16 }, (_, i) => { const a = i / 16 * PI * 2, x = sin(a) * 0.42, z = cos(a) * 0.52 - 0.02; return rot(ell(x, 0.045, z, 0.13, 0.02 + 0.012 * (i % 3), 0.13), [x, 0.045, z], i % 2 ? 'x' : 'z', 0.35 * (i % 4 < 2 ? 1 : -1)) })), tom = uni(...[0.5, 1.9, 3.5, 4.6, 5.7].map((a) => sph(sin(a) * 0.44, 0.1, cos(a) * 0.54, 0.052)))
  return { parts: [join('body', part('b', all, { a: c, b2: dk, c: '#e98a35', w: (x, y, z) => [ss(0.05, 0.2, z) * ss(0.2, 0.36, y), 0], h: 0.0125, err: 0.0006, gloss: 1, f: [(x, y, z) => max(nostril(H)(x, y, z), cuts(x, y, z), cuts2(x, y, z)), (x, y, z) => min(y - 0.4 + 0.02 * sin(x * 20), 0.05 - z, 0.13 - abs(x))] }), part('l', leaves, { a: '#6fb23c', b2: '#a8d468', w: W0, h: 0.0125, f: [(x, y, z) => sin(atan2(x, z) * 40) * 0.01] }), part('to', tom, { a: '#e2332b', w: W0, h: 0.0115, gloss: 1 }), part('g', gl, { a: '#2a1a18', w: W1, h: 0.0065 }), part('br', uni(brows, beard), { a: '#fffaf0', w: W1, h: 0.0075 })), mouth(H.full, 0.342, 0.28, 0.13), pigEar([0.19, 0.655, 0.26], 1, c, dk)],
    ...pigDef(H, { eyes: eg, neck: [0, 0.34, 0.12], brow: [0.115, 0.71, 0.4, 0.001], ink: '#3a130a', limb: '#8e3a14', hand: c, foot: c, arm: [0, 0.2, 0], leg: [0, 0.2, 0], r: [0.04, 0.04], height: 0.78, none: 1 }) }
}
// ═══════════════════════════════════════ 狼校長
M.wolf = () => {
  const G1 = '#66708a', G2 = '#a9b2c6', skull = ell(0, 1.3, 0.0, 0.205, 0.18, 0.185), snout = smin(0.05, cap([0, 1.25, 0.1], [0, 1.225, 0.5], 0.115, 0.072), ell(0, 1.34, 0.12, 0.12, 0.08, 0.12)), body = smin(0.1, ell(0, 0.64, 0, 0.225, 0.3, 0.19), ell(0, 0.94, 0.0, 0.17, 0.16, 0.14)), neck = cap([0, 0.95, 0], [0, 1.2, 0], 0.095, 0.1)
  const fur = twin(smin(0.02, cap([0.15, 1.24, 0.02], [0.32, 1.16, -0.02], 0.075, 0.008), cap([0.14, 1.2, 0.04], [0.26, 1.06, 0.0], 0.07, 0.008), cap([0.16, 1.3, 0.0], [0.33, 1.28, -0.05], 0.06, 0.008)))
  const head = smin(0.05, skull, snout, fur), all = smin(0.06, smin(0.07, body, neck), head), tail = chain([[0, 0.5, -0.15, 0.05], [0.04, 0.5, -0.34, 0.1], [0.08, 0.62, -0.5, 0.1], [0.1, 0.8, -0.55, 0.01]], 0.05)
  const nose = ell(0, 1.262, 0.565, 0.05, 0.038, 0.038), teeth = uni(...[0.24, 0.31, 0.38, 0.45, 0.51].flatMap((z, i) => [1, -1].map((s) => cap([s * (0.094 - i * 0.008), 1.178 + i * 0.003, z], [s * (0.098 - i * 0.008), 1.115 - (i === 3 ? 0.03 : 0), z + 0.005], 0.02, 0.003))))
  const jaw = cap([0, 0, 0], [0, -0.005, 0.36], 0.085, 0.055), lt = uni(...[0.13, 0.2, 0.27, 0.34].flatMap((z, i) => [1, -1].map((s) => cap([s * (0.066 - i * 0.006), 0.03, z], [s * (0.068 - i * 0.006), 0.085, z], 0.017, 0.003)))), tongue = ell(0, 0.035, 0.2, 0.045, 0.025, 0.17)
  const coat = sub(grow(smin(0.07, body, neck), 0.018), (x, y, z) => min(y - 0.39, 1.09 - y), 0.012), buttons = uni(...[0.92, 0.8, 0.68, 0.56].flatMap((y) => [0.055, -0.055].map((x) => sph(x, y, frontZ(coat, x, y) + 0.004, 0.02)))), collar = sub(torus(0, 1.1, 0.0, 0.115, 0.032, 0.8), box(0, 1.1, 0.14, 0.02, 0.1, 0.06, 0.01), 0.01)
  const sash = (x, y, z) => 0.042 - abs(x * 0.75 + (y - 0.74) * 0.66), medal = cyl(0.13, 0.52, 0, 0.05, 0.05, 0)
  void medal
  const med = (x, y, z) => { const X = x - 0.175, Y = y - 0.5, Z = z - 0.185, a = atan2(Y, X); return max(hypot(X, Y) - 0.055 - 0.008 * cos(a * 10), abs(Z) - 0.014) - 0.004 }
  const band = (x, y, z) => max(abs(hypot(x, z) - 0.16) - 0.012, abs(y - 0.12) - 0.12) - 0.006, puff = (x, y, z) => { const a = atan2(z, x), l = cos(a * 7) * 0.5 + 0.5; return ell(0, 0.31, 0, 0.215 + 0.028 * l, 0.12, 0.215 + 0.028 * l)(x, y, z) }
  const st = twin(chain([[0.0, 0, 0.02, 0.026], [0.07, -0.012, 0.0, 0.03], [0.15, 0.0, -0.04, 0.022], [0.205, 0.045, -0.07, 0.013], [0.19, 0.09, -0.075, 0.009], [0.155, 0.085, -0.065, 0.006]], 0.016))
  const ear = smin(0.02, cap([0, 0, 0], [0.05, 0.2, 0], 0.075, 0.012), cap([-0.02, 0.02, 0], [0.04, 0.12, 0], 0.06, 0.02))
  return { parts: [join('body', part('b', all, { a: G1, b2: G2, c: '#3f465c', w: (x, y, z) => [ss(1.04, 1.2, y + z * 0.12), 0], h: 0.0125, err: 0.0007, f: [(x, y, z) => max(min(1.235 - y, z - 0.03, y - 1.0), fur(x, y, z) < 0.01 ? 1.2 - y : -1), (x, y, z) => min(0.022 - abs(x) + (y - 1.38) * 0.4, y - 1.36, 0.16 - z)] }), part('tl', tail, { a: G1, b2: G2, w: (x, y, z) => [0, ss(-0.15, -0.5, z)], h: 0.012, f: [(x, y) => y - 0.66] }), part('n', nose, { a: '#22181f', w: W1, h: 0.0085, gloss: 1 }), part('te', teeth, { a: '#fff6dd', w: W1, h: 0.0065 }),
      part('co', coat, { a: '#fffaf0', b2: BLUE, c: '#d9cfc0', w: W0, h: 0.0125, err: 0.0005, f: [(x, y, z) => min(sash(x, y), z + 0.02), (x, y, z) => min(0.006 - abs(x + 0.012), z)] }), part('bt', buttons, { a: GOLD, w: RIDE, h: 0.0075 }), part('cl', collar, { a: '#fffdf6', w: (x, y) => [0.15, 0], h: 0.01 }), part('md', med, { a: GOLD, b2: '#fff0b0', w: RIDE, h: 0.0075, f: [(x, y) => 0.028 - hypot(x - 0.175, y - 0.5)] })),
    join('jaw', part('j', jaw, { a: G2, b2: '#7d2734', at: [0, 1.16, 0.12], h: 0.0095, f: [(x, y, z) => min(y - 0.034, 0.06 - abs(x))] }), part('lt', lt, { a: '#fff6dd', at: [0, 1.16, 0.12], h: 0.0055 }), part('tg', tongue, { a: '#e86a78', at: [0, 1.16, 0.12], h: 0.0085 })),
    part('earL', ear, { a: G1, b2: '#d99aa4', at: [0.12, 1.44, -0.02], h: 0.0085, f: [(x, y, z) => min(z - 0.004, 0.034 - abs(x - y * 0.25), y - 0.01)] }),
    join('hat', part('h1', band, { a: CLOTH, at: [-0.01, 1.45, -0.03], wear: 1, h: 0.0095 }), part('h2', puff, { a: '#fffdf6', b2: '#e6dcc8', at: [-0.01, 1.45, -0.03], wear: 1, h: 0.012, f: [(x, y, z) => 0.012 - abs(sin(atan2(z, x) * 3.5)) * 0.12] })),
    part('stache', st, { a: '#2a1a1c', at: [0, 1.195, 0.555], wear: 1, h: 0.0065 })],
    eyes: [[0.092, 1.41, 0.125, 0.085], [-0.092, 1.405, 0.125, 0.092]], brow: [0.095, 1.525, 0.15, 0.075], neck: [0, 1.1, 0.0], ink: '#23263a', mouthAt: [0, 1.17, 0.55], hand: G1, limb: '#fffaf0', foot: '#3f465c', cuff: G1, kind: 'paw', arm: [0.2, 0.96, 0.02], leg: [0.1, 0.42, 0], r: [0.042, 0.05], height: 1.55, pants: '#5a6078' }
}
// ═══════════════════════════════════════ 母雞
M.hen = () => {
  const body = smin(0.16, ell(0, 0.42, -0.03, 0.27, 0.25, 0.3), ell(0, 0.8, 0.06, 0.135, 0.17, 0.135)), tail = smin(0.02, ...[-0.5, -0.17, 0.17, 0.5].map((a) => cap([a * 0.12, 0.48, -0.24], [a * 0.36, 0.82 - abs(a) * 0.16, -0.46], 0.062, 0.05))), all = smin(0.05, body, tail)
  const comb = smin(0.015, sph(0, 0.99, 0.12, 0.044), sph(0, 1.025, 0.055, 0.056), sph(0, 1.0, -0.015, 0.046)), wattle = twin(ell(0.024, 0.695, 0.2, 0.026, 0.05, 0.022)), beak = rot(ell(0, 0.802, 0.215, 0.052, 0.032, 0.1), [0, 0.802, 0.215], 'x', -0.12)
  const scarf = smin(0.015, torus(0, 0.61, 0.035, 0.158, 0.034, 0.9), ell(0.05, 0.56, 0.2, 0.03, 0.06, 0.016), ell(-0.03, 0.555, 0.205, 0.03, 0.062, 0.016)), bag = box(0, -0.12, 0, 0.085, 0.062, 0.035, 0.03), strap = rot(torus(0, -0.045, 0, 0.055, 0.009), [0, -0.045, 0], 'x', PI / 2)
  const scal = (x, y, z) => { const a = atan2(x, z + 0.05), r = y * 15 + ((((floor(a * 3.2) % 2) + 2) % 2) * 0.5), u = abs((((a * 3.2) % 1) + 1) % 1 - 0.5), v = ((r % 1) + 1) % 1; return (y < 0.6 ? 1 : -1) * 0.05 * (0.1 - abs(v - 0.25 - u * u * 2.2)) }
  return { parts: [join('body', part('b', all, { a: '#fbf1e0', b2: '#d8b58c', w: (x, y, z) => [ss(0.56, 0.74, y) * ss(-0.24, -0.1, z), ss(-0.24, -0.42, z)], h: 0.0115, err: 0.0005, f: [scal] }), part('c', uni(comb, wattle), { a: '#dc2a30', w: W1, h: 0.008 }), part('k', beak, { a: '#f6a92c', w: W1, h: 0.007 }), part('s', scarf, { a: '#7d4fb8', b2: '#ffd6f0', w: () => [0.35, 0], h: 0.0085, f: [(x, y, z) => 0.011 - hypot(x * 18 - Math.round(x * 18), (y + z) * 18 - Math.round((y + z) * 18)) / 18] })) , join('bag', part('g', uni(bag, strap), { a: '#8e3b2c', b2: '#f7c531', on: 'body', h: 0.008, f: [(x, y, z) => min(0.014 - hypot(x, y + 0.095), z)] })), part('jaw', ell(0, 0, 0.055, 0.042, 0.022, 0.075), { a: '#dc8a1c', at: [0, 0.772, 0.15], h: 0.006 })],
    eyes: [[0.075, 0.885, 0.147, 0.068], [-0.078, 0.89, 0.145, 0.076]], brow: [0.078, 0.985, 0.165, 0.055], neck: [0, 0.62, 0.02], ink: '#4a1a12', mouthAt: [0, 0.79, 0.28], hand: '#e9d3b2', limb: '#fbf1e0', foot: '#f6a92c', kind: 'wing', arm: [0.235, 0.5, 0.0], leg: [0.095, 0.22, 0], r: [0.05, 0.02], height: 1.03 }
}
// ═══════════════════════════════════════ things that only have a face
M.fried = () => { // the fried egg; origin = underside
  const w1 = (x, y, z) => { const a = atan2(z, x), r = hypot(x, z), R = 0.36 + 0.05 * sin(a * 3 + 1) + 0.035 * sin(a * 5) + 0.02 * sin(a * 9 + 2); return hypot(max(r - R, 0), max(abs(y - 0.022 - 0.012 * sin(a * 7) * ss(0.2, 0.36, r)) - 0.004, 0)) - 0.02 }, yolk = ell(0.02, 0.075, 0.02, 0.17, 0.125, 0.165), wh = smin(0.05, w1, ell(0.02, 0.03, 0.02, 0.24, 0.045, 0.235))
  const tilt = (f) => f
  return { parts: [join('body', part('w', wh, { a: '#fffcf2', b2: '#d99a4e', w: W0, h: 0.0095, f: [(x, y, z) => { const a = atan2(z, x), R = 0.36 + 0.05 * sin(a * 3 + 1) + 0.035 * sin(a * 5) + 0.02 * sin(a * 9 + 2); return hypot(x, z) - R + 0.004 + 0.012 * sin(a * 23) }] }), part('y', tilt(yolk), { a: '#f9ab1c', b2: '#ffd460', w: W1, h: 0.0095, gloss: 1, f: [(x, y, z) => y - 0.135 - 0.02 * sin(x * 20)] }))],
    eyes: [[0.085, 0.165, 0.105, 0.048], [-0.045, 0.17, 0.105, 0.052]], brow: [0.07, 0.235, 0.09, 0.03], neck: [0, 0.05, 0], ink: '#6b3410', mouthAt: [0.02, 0.1, 0.18], limb: '#f9ab1c', hand: '#fff', foot: '#fff', none: 1, arm: [0, 0, 0], leg: [0, 0, 0], r: [0.01, 0.01], height: 0.25 }
}
M.cabbage = () => {
  const leaf = (a, y, s, lean) => { const f = (x, y0, z) => { const r = hypot(x, y0 * 0.9, z); return max(abs(r - 0.3 * s) - 0.012, 0.05 - z, y0 - 0.26 * s + 0.02 * sin(x * 30)) }; return rot(rot(move(f, 0, 0.32, 0), [0, 0.32, 0], 'x', lean), [0, 0, 0], 'y', a) }
  const core = ell(0, 0.33, 0, 0.29, 0.29, 0.29), all = smin(0.012, core, ...[0.9, 2.2, 3.3, 4.4, 5.5].map((a, i) => leaf(a, 0, 1.08 + 0.05 * (i % 2), 0.2)))
  return { parts: [join('body', part('b', all, { a: '#a6cf62', b2: '#e3f0b4', c: '#6f9f3a', w: W0, h: 0.0125, f: [(x, y, z) => { const a = atan2(x, z); return 0.008 - abs(sin(a * 7 + sin(y * 9) * 0.6)) * 0.1 }, (x, y, z) => hypot(x, y - 0.33, z) - 0.325] })), mouth(all, 0.235, 0.22, 0.11, W0)],
    eyes: eyes(all, 0.09, 0.39, 0.08, 0.2, 0.074), brow: [0.09, 0.5, 0.31, 0.05], neck: [0, 0.1, 0], ink: '#30431a', mouthAt: [0, 0.25, 0.29], limb: '#a6cf62', hand: '#fff', foot: '#fff', none: 1, arm: [0, 0, 0], leg: [0, 0, 0], r: [0.01, 0.01], height: 0.66 }
}
M.leek = () => { // 青蔥
  const st = uni(...[[-0.035, 0, 0.1], [0.04, 0.02, -0.12], [0.0, -0.035, 0.02]].map(([x, z, l]) => chain([[x, 0.03, z, 0.045], [x * 1.1, 0.4, z, 0.036], [x * 1.6 + l * 0.3, 0.75, z, 0.032], [x * 2 + l, 1.05, z + 0.03, 0.02], [x * 2 + l * 2.2, 1.18, z + 0.05, 0.006]], 0.015))), root = uni(...Array.from({ length: 9 }, (_, i) => cap([0.02 * sin(i), 0.03, 0.02 * cos(i)], [0.09 * sin(i * 2.1), -0.03, 0.09 * cos(i * 2.1)], 0.01, 0.003))), tie = torus(0, 0.34, 0, 0.075, 0.014)
  return { parts: [join('body', part('b', st, { a: '#fbf8e6', b2: '#4f9a3a', c: '#a9cf6e', w: (x, y) => [ss(0.3, 0.9, y), 0], h: 0.0095, f: [(x, y) => y - 0.52, (x, y) => min(y - 0.36, 0.52 - y)] }), part('r', root, { a: '#e8d9b0', w: W0, h: 0.0065 }), part('t', tie, { a: '#dc2a30', w: W0, h: 0.0075 }))],
    eyes: [[0.05, 0.5, 0.055, 0.045], [-0.05, 0.505, 0.055, 0.05]], brow: [0.05, 0.575, 0.06, 0.035], neck: [0, 0.3, 0], ink: '#24401c', mouthAt: [0, 0.42, 0.06], limb: '#a9cf6e', hand: '#fff', foot: '#fff', none: 1, arm: [0, 0, 0], leg: [0, 0, 0], r: [0.01, 0.01], height: 1.15 }
}
M.ginger = () => {
  const g = smin(0.05, ell(0, 0.26, 0, 0.17, 0.25, 0.14), ell(0.17, 0.42, 0, 0.1, 0.13, 0.1), ell(-0.18, 0.3, 0.02, 0.12, 0.1, 0.1), ell(-0.08, 0.54, 0, 0.085, 0.11, 0.085), ell(0.15, 0.1, 0.02, 0.11, 0.09, 0.1), ell(0.26, 0.55, 0, 0.05, 0.07, 0.05))
  return { parts: [join('body', part('b', g, { a: '#ddb46a', b2: '#b0843e', w: W0, h: 0.0115, f: [(x, y) => 0.005 - abs(((y * 1.0 + x * 0.3 + 3) % 0.075) - 0.037) * 0.5] }))],
    eyes: eyes(g, 0.07, 0.36, 0.055, 0.25, 0.06), brow: [0.065, 0.445, 0.15, 0.04], neck: [0, 0.1, 0], ink: '#533812', mouthAt: [0, 0.25, 0.15], limb: '#ddb46a', hand: '#fff', foot: '#fff', none: 1, arm: [0, 0, 0], leg: [0, 0, 0], r: [0.01, 0.01], height: 0.65 }
}
// ═══════════════════════════════════════ the butcher next door (belly to head; the counter hides the rest)
M.butcher = () => {
  const SK = '#e8b48c', SD = '#c98a62', head = smin(0.06, ell(0, 1.6, 0.0, 0.2, 0.225, 0.205), ell(0, 1.5, 0.04, 0.195, 0.16, 0.18), twin(ell(0.115, 1.5, 0.11, 0.085, 0.08, 0.085))), ears = twin(smin(0.02, ell(0.21, 1.58, -0.02, 0.032, 0.062, 0.045))), nose = smin(0.02, ell(0, 1.555, 0.225, 0.048, 0.042, 0.045), twin(sph(0.036, 1.545, 0.205, 0.026)))
  const torso = smin(0.14, ell(0, 0.72, 0.06, 0.4, 0.42, 0.35), ell(0, 1.05, 0.0, 0.36, 0.24, 0.24), twin(ell(0.32, 1.16, -0.01, 0.13, 0.12, 0.13))), neck = cap([0, 1.12, -0.01], [0, 1.45, 0.0], 0.13, 0.12), face = smin(0.02, head, nose), all = smin(0.05, smin(0.07, torso, neck), face, ears)
  const hair = sub(grow(ell(0, 1.6, 0.0, 0.2, 0.225, 0.205), 0.014), (x, y, z) => min(y - 1.6 - 1.15 * max(0, z - 0.0) + 0.5 * max(0, -z - 0.1) * -1, 9) , 0.015), bald = ell(0, 1.83, 0.09, 0.13, 0.1, 0.14)
  const eg = eyes(head, 0.08, 1.615, 0.046, 0.3, 0.046), gl = uni(...eg.map(([x, y, z]) => rot(box(x, z + 0.052, -y, 0.068, 0.008, 0.055, 0.008), [0, 0, 0], 'x', 0)))
  void gl
  const rim = uni(...eg.map(([x, y, z]) => { const q = z + 0.05; return (X, Y, Z) => { const dx = max(abs(X - x) - 0.036, 0), dy = max(abs(Y - y) - 0.022, 0); return hypot(abs(hypot(dx, dy) - 0.034), Z - q) - 0.0085 } }), cap([-0.012, 1.625, eg[0][2] + 0.052], [0.012, 1.625, eg[0][2] + 0.052], 0.008), twin(cap([0.148, 1.625, eg[0][2] + 0.045], [0.205, 1.61, 0.0], 0.007)))
  const st = twin(smin(0.012, cap([0.008, 1.487, 0.222], [0.075, 1.473, 0.2], 0.02, 0.012))), shirt = sub(grow(smin(0.07, torso, neck), 0.014), (x, y, z) => min(y - 0.2, 1.2 + 0.12 * ss(0.12, 0.2, abs(x)) - (abs(x) > 0.24 ? 9 : 0) - y, 0.3 - abs(x) + 0.35 * max(0, 1.0 - y)), 0.012)
  const apron = sub(grow(smin(0.07, torso, neck), 0.03), (x, y, z) => min(y - 0.2, 0.98 - y, 0.17 + 0.5 * max(0, 0.86 - y) - abs(x), z), 0.012), straps = twin(chain([[0.15, 0.97, 0.235, 0.017], [0.16, 1.15, 0.17, 0.017], [0.13, 1.28, 0.03, 0.017]], 0.01))
  const tapeN = (x, y, z) => { const f = grow(smin(0.07, torso, neck), 0.036)(x, y, z), q = abs(abs(x) - 0.165 + 0.28 * max(0, y - 1.08)) - 0.02; return max(abs(f) - 0.006, q, 0.62 - y, -z - 0.04 + 0 * y, y - 1.3) }
  return { parts: [join('body', part('b', all, { a: SK, b2: '#e58f80', c: SD, w: (x, y, z) => [ss(1.32, 1.46, y), 0], h: 0.0135, err: 0.0007, f: [(x, y, z) => max(min(0.05 - hypot(abs(x) - 0.13, (y - 1.51) * 1.2), z), nose(x, y, z) < 0.008 ? 0.01 : -1), (x, y, z) => -1] }), part('h', sub(hair, bald, 0.02), { a: '#3a3338', b2: '#8d8790', w: W1, h: 0.011, f: [(x, y, z) => 1.6 - y + 0.01 * sin(z * 50)] }), part('r', rim, { a: '#2a2024', w: W1, h: 0.0062, err: 0.0004 }), part('m', st, { a: '#3a3338', w: W1, h: 0.0065 }),
      part('s', shirt, { a: '#fffdf4', b2: '#dcd6c8', w: W0, h: 0.0145, err: 0.0008, f: [(x, y, z) => 0.0045 - abs(((x + 5) % 0.035) - 0.0175)] }), part('a', uni(apron, straps), { a: '#c8262b', b2: '#fff0d0', w: W0, h: 0.0125, err: 0.0007, f: [(x, y, z) => min(0.06 - abs(x), 0.012 - abs(y - 0.72), z)] }), part('tp', tapeN, { a: '#ffd23a', b2: '#2a2024', w: W0, h: 0.0085, f: [(x, y) => min(0.0035 - abs(((y + 5) % 0.03) - 0.015), abs(x) - 0.163)] })), mouth(face, 1.418, 0.2, 0.09)],
    eyes: eg, brow: [0.082, 1.715, 0.19, 0.055], neck: [0, 1.38, 0.0], ink: '#3a1d14', mouthAt: [0, 1.42, 0.22], hand: SK, limb: SK, foot: '#222', kind: 'none', arm: [0.42, 1.14, 0.02], leg: [0, 0, 0], r: [0.085, 0.07], height: 1.85, noLegs: 1 }
}
/** His right hand, holding something small between finger and thumb. Pinch point = origin, forearm goes up and back (+y, −z). */
M.hand = () => {
  const F = (pts, r) => chain(pts.map((p, i) => [...p, r * (1 - i * 0.05)]), 0.012)
  const palm = rot(box(0.0, 0.33, -0.16, 0.1, 0.12, 0.05, 0.045), [0, 0.33, -0.16], 'x', -0.5), idx = F([[0.055, 0.27, -0.09], [0.06, 0.2, 0.03], [0.03, 0.08, 0.05], [0.006, 0.012, 0.022]], 0.036), mid = F([[0.015, 0.24, -0.07], [0.02, 0.15, 0.06], [0.02, 0.05, 0.075], [0.03, -0.02, 0.04]], 0.037), rin = F([[-0.035, 0.25, -0.08], [-0.04, 0.16, 0.045], [-0.045, 0.07, 0.05], [-0.04, 0.01, 0.0]], 0.035), pin = F([[-0.078, 0.27, -0.1], [-0.1, 0.19, 0.0], [-0.11, 0.12, 0.02], [-0.105, 0.06, -0.015]], 0.03), th = F([[0.08, 0.31, -0.17], [0.11, 0.2, -0.13], [0.065, 0.09, -0.06], [0.012, 0.01, -0.02]], 0.041)
  const fore = chain([[0, 0.38, -0.2, 0.085], [0, 0.62, -0.4, 0.095], [0, 1.0, -0.75, 0.13], [0, 1.6, -1.35, 0.16]], 0.03), all = smin(0.022, smin(0.05, palm, fore), idx, mid, rin, pin, th)
  const nails = uni(ell(0.004, 0.03, 0.05, 0.02, 0.024, 0.012), ell(0.028, -0.002, 0.072, 0.021, 0.024, 0.012)), q = rnd(9), hairs = uni(...Array.from({ length: 16 }, (_, i) => { const t = 0.15 + q() * 0.6, y = 0.62 + t * 0.6, z = -0.4 - t * 0.55; const a = (q() - 0.5) * 1.6; return cap([sin(a) * 0.1, y + 0.05, z + cos(a) * 0.075], [sin(a) * 0.15, y + 0.02, z + cos(a) * 0.12], 0.0055, 0.002) }))
  return { parts: [join('body', part('b', all, { a: '#e8b48c', b2: '#c98a62', h: 0.0125, R: 1.7, w: W0, f: [(x, y, z) => 0.004 - abs(y - 0.36 + z * 0.1) - 0.0] }), part('n', nails, { a: '#f7d3bd', h: 0.007, w: W0 }), part('h', hairs, { a: '#3a2a26', h: 0.006, w: W0 }))] }
}
// ═══════════════════════════════════════ props. One body each unless something turns
const prop = (...ps) => ({ parts: ps }), J = (...ps) => join('body', ...ps)
M.tape = () => { const c = sub(box(0, 0.1, 0, 0.1, 0.1, 0.045, 0.03), (x, y, z) => max(-x - 0.02, y - 0.13, 9), 0.01); return prop(J(part('b', c, { a: '#ffcf2e', b2: '#2a2024', h: 0.0075, f: [(x, y, z) => max(0.052 - hypot(x, y - 0.1), abs(z) > 0.05 ? -1 : -1) * (abs(z) > 0.03 ? 1 : -1)] }), part('l', box(-0.1, 0.02, 0, 0.022, 0.02, 0.03, 0.006), { a: '#2a2024', h: 0.0065 }))) }
M.pan = () => { const p = sub(cyl(0, 0.05, 0, 0.36, 0.05, 0.03), cyl(0, 0.09, 0, 0.32, 0.06, 0.03), 0.01), h = chain([[0.34, 0.07, 0, 0.03], [0.55, 0.12, 0, 0.032], [0.86, 0.14, 0, 0.042]], 0.02), hole = cyl(0.84, 0.14, 0, 0.016, 0.1); return prop(J(part('b', p, { a: '#34323c', b2: '#4d4a58', h: 0.0115, f: [(x, y, z) => min(0.31 - hypot(x, z), y - 0.025)] }), part('h', sub(h, hole, 0.006), { a: '#7b3a22', h: 0.0095 }))) }
M.stove = () => { const b = box(0, 0.13, 0, 0.42, 0.13, 0.32, 0.04), ringF = torus(0, 0.285, 0, 0.17, 0.02), legs = uni(...[0, 1, 2, 3].map((i) => cap([sin(i * PI / 2 + 0.78) * 0.1, 0.3, cos(i * PI / 2 + 0.78) * 0.1], [sin(i * PI / 2 + 0.78) * 0.27, 0.31, cos(i * PI / 2 + 0.78) * 0.27], 0.017, 0.017))), knob = uni(rot(cyl(0.2, 0.13, 0.33, 0.05, 0.03, 0.01), [0.2, 0.13, 0.33], 'x', PI / 2), rot(cyl(-0.2, 0.13, 0.33, 0.05, 0.03, 0.01), [-0.2, 0.13, 0.33], 'x', PI / 2)); return prop(J(part('b', b, { a: '#58a58e', b2: '#d9e6d2', h: 0.0125, f: [(x, y, z) => min(y - 0.24, 9)] }), part('r', uni(ringF, legs), { a: '#33303a', h: 0.0095 }), part('k', knob, { a: '#fff3d8', b2: '#dc2a30', h: 0.0085, f: [(x, y, z) => 0.012 - abs(abs(x) - 0.2)] }))) }
M.egg = () => { const e = (x, y, z) => ell(0, 0.17, 0, 0.13 - 0.028 * (y - 0.17) / 0.17, 0.17, 0.13 - 0.028 * (y - 0.17) / 0.17)(x, y, z), sp = blotches(3, 26, [-0.14, 0, -0.14, 0.14, 0.34, 0.14], 0.004, 0.009, e); return prop(J(part('b', e, { a: '#e9b98c', b2: '#b57c50', h: 0.0095, f: [sp] }))) }
M.shell = () => { const e = ell(0, 0.13, 0, 0.13, 0.15, 0.13), s = max; const half = (x, y, z) => s(abs(e(x, y, z)) - 0.007, y - 0.13 - 0.03 * abs(((atan2(z, x) * 1.6 + 9) % 1) - 0.5) * 2); return prop(J(part('b', half, { a: '#e9b98c', b2: '#fffaf0', h: 0.0075, f: [(x, y, z) => -e(x, y, z)] }))) }
M.cloche = () => { const o = (x, y, z) => { const r = hypot(x, z); return max(hypot(r / 0.62, max(y, 0) / 0.56) * 0.58 - 0.58, -y) }, d = sub(ell(0, 0.0, 0, 0.62, 0.58, 0.66), uni(ell(0, 0, 0, 0.572, 0.532, 0.612), (x, y) => y - 0.0), 0.005); void o; const k = uni(cap([0, 0.57, 0], [0, 0.64, 0], 0.025, 0.02), sph(0, 0.68, 0, 0.05)), rim = (x, y, z) => hypot(hypot(x / 0.62, z / 0.66) * 0.64 - 0.64, y - 0.012) - 0.022; return prop(J(part('b', uni(d, rim), { a: STEEL, b2: '#eef2f7', c: '#7c8698', h: 0.0145, err: 0.0008, gloss: 2, f: [(x, y, z) => 0.05 - abs(atan2(x, z) + 0.5 - y * 0.5) * 0.35, (x, y, z) => 0.018 - abs(y - 0.075)] }), part('k', k, { a: GOLD, h: 0.0095, gloss: 2 }))) }
M.platter = () => { const p = (x, y, z) => { const r = hypot(x / 0.74, z / 0.8) * 0.77; return hypot(max(r - 0.77, 0), max(abs(y - 0.02 - 0.05 * ss(0.6, 0.77, r)) - 0.008, 0)) - 0.012 }; return prop(J(part('b', p, { a: STEEL, b2: '#e6ebf2', h: 0.0165, gloss: 2, f: [(x, y, z) => 0.6 - hypot(x / 0.74, z / 0.8) * 0.77] }))) }
M.tub = () => { const R = (y) => 0.44 + 0.07 * y, t = (x, y, z) => { const r = hypot(x, z), a = atan2(z, x); return max(abs(r - R(y)) - 0.028 + 0.004 * ss(0.45, 0.5, abs(((a * 3.5 + 20) % 1) - 0.5)), abs(y - 0.24) - 0.24) - 0.006 }, bo = cyl(0, 0.03, 0, 0.44, 0.03), hoops = uni((x, y, z) => hypot(hypot(x, z) - R(0.1) - 0.026, (y - 0.1) * 0.5) - 0.013, (x, y, z) => hypot(hypot(x, z) - R(0.36) - 0.026, (y - 0.36) * 0.5) - 0.013); return prop(J(part('b', uni(t, bo), { a: '#d59a58', b2: '#a56a30', h: 0.0135, err: 0.0007, f: [(x, y, z) => 0.012 - abs(((atan2(z, x) * 3.5 + 20) % 1) - 0.5 > 0.45 ? 0 : 1)] }), part('h', hoops, { a: '#c98f2a', h: 0.0115 }))) }
M.salt = () => { const b = smin(0.02, cyl(0, 0.16, 0, 0.1, 0.16, 0.03)), t = smin(0.02, ell(0, 0.33, 0, 0.1, 0.07, 0.1)), holes = uni(...[0, 1, 2, 3, 4].map((i) => sph(i ? sin(i * 1.57) * 0.045 : 0, 0.39 - (i ? 0.012 : 0), i ? cos(i * 1.57) * 0.045 : 0, 0.012))); return prop(J(part('b', b, { a: '#fdfdfb', b2: BLUE, h: 0.0085, f: [(x, y, z) => 0.045 - abs(y - 0.15)] }), part('t', t, { a: STEEL, b2: '#3a3f4c', h: 0.0075, gloss: 2, f: [(x, y, z) => -holes(x, y, z) + 0.002] }))) }
M.soy = () => { const b = smin(0.05, cyl(0, 0.18, 0, 0.1, 0.18, 0.03), cap([0, 0.36, 0], [0, 0.5, 0], 0.045, 0.034)), c = cyl(0, 0.545, 0, 0.045, 0.035, 0.01); return prop(J(part('b', b, { a: '#3a1c14', b2: '#ffe9b8', c: '#dc2a30', h: 0.0085, gloss: 1, f: [(x, y) => 0.09 - abs(y - 0.18), (x, y, z) => min(0.05 - hypot(x, y - 0.18), z)] }), part('c', c, { a: '#dc2a30', h: 0.0075 }))) }
M.duck = () => { const b = smin(0.04, ell(0, 0.1, 0, 0.13, 0.1, 0.16), ell(0, 0.24, 0.06, 0.085, 0.085, 0.085), cap([0, 0.14, -0.12], [0, 0.2, -0.2], 0.05, 0.015)); return prop(J(part('b', b, { a: '#ffd23a', b2: '#2a2024', h: 0.0085, f: [(x, y, z) => min(0.014 - hypot(abs(x) - 0.04, y - 0.262), z)] }), part('k', ell(0, 0.225, 0.155, 0.04, 0.016, 0.04), { a: '#f07a1e', h: 0.0065 }))) }
M.stamp = () => { const b = box(0, 0.06, 0, 0.2, 0.06, 0.13, 0.02), h = chain([[0, 0.11, 0, 0.06], [0, 0.22, 0, 0.045], [0, 0.36, 0, 0.07], [0, 0.46, 0, 0.085]], 0.04), r = box(0, 0.01, 0, 0.19, 0.012, 0.12, 0.005); return prop(J(part('b', uni(b, h), { a: '#b3643a', b2: '#7c3d20', h: 0.0105, gloss: 1, f: [(x, y) => 0.01 - abs(y - 0.135)] }), part('r', r, { a: '#8b2fa0', h: 0.0085 }))) }
M.desk = () => { const t = box(0, 0.36, 0, 0.27, 0.022, 0.18, 0.012), l = uni(...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => cap([a * 0.22, 0.34, b * 0.13], [a * 0.24, 0.0, b * 0.15], 0.02, 0.018))), s = box(0, 0.28, 0, 0.23, 0.05, 0.15, 0.01); return prop(J(part('b', uni(t, l, s), { a: '#c98a4b', b2: '#9a6430', h: 0.0105, f: [(x, y, z) => min(sin(z * 60 + sin(x * 7) * 1.5) * 0.004 - 0.002, y - 0.37)] }))) }
M.stick = () => prop(J(part('b', cap([0, 0, 0], [0, 0.9, 0], 0.016, 0.008), { a: '#e8c98a', b2: '#dc2a30', h: 0.0065, f: [(x, y) => y - 0.84] })))
M.bowl = () => { const b = sub(ell(0, 0.28, 0, 0.42, 0.27, 0.42), uni(ell(0, 0.3, 0, 0.39, 0.245, 0.39), (x, y) => 0.26 - y), 0.01), f = cyl(0, 0.02, 0, 0.17, 0.025, 0.01); return prop(J(part('b', uni(b, f), { a: '#fbf6ea', b2: BLUE, h: 0.0125, gloss: 1, f: [(x, y, z) => max(0.01 - abs(y - 0.225), 0.02 - abs(y - 0.12) - 0.012 * abs(sin(atan2(z, x) * 8)))] }))) }
M.wok = () => { const o = ell(0, 0.42, 0, 0.72, 0.42, 0.72), b = sub(o, uni(ell(0, 0.44, 0, 0.685, 0.41, 0.685), (x, y) => 0.42 - y), 0.01), rim = torus(0, 0.42, 0, 0.7, 0.024), ha = twin(rot(torus(0.76, 0.42, 0, 0.1, 0.024), [0.76, 0.42, 0], 'z', 0.5)), base = (x, y, z) => max(abs(hypot(x, z) - 0.42) - 0.03, abs(y - 0.07) - 0.07) - 0.01; return prop(J(part('b', uni(b, rim, ha), { a: '#2e2c36', b2: '#7a2a18', h: 0.0175, err: 0.001, f: [(x, y, z) => 0.16 + 0.03 * sin(atan2(z, x) * 9) - y] }), part('s', base, { a: '#1d1b22', b2: '#ff7a1c', h: 0.0145, f: [(x, y, z) => min(0.03 - hypot((((atan2(z, x) * 1.6 + 9) % 1) - 0.5) * 0.24, y - 0.07), 9)] }))) }
M.plank = () => prop(J(part('b', uni(box(0, 0.62, 0.0, 0.13, 0.016, 0.42, 0.012), cap([0.1, 0.6, -0.32], [0.13, 0, -0.36], 0.026, 0.026), cap([-0.1, 0.6, -0.32], [-0.13, 0, -0.36], 0.026, 0.026), ...[0.12, 0.24, 0.36, 0.48].map((y) => cap([0.11, y, -0.34], [-0.11, y, -0.34], 0.014, 0.014))), { a: '#fff3d8', b2: '#2f7ad0', h: 0.0105, f: [(x, y, z) => min(stripes(z + 5, 0.12), y - 0.6)] })))
M.fork = () => prop(J(part('b', uni(cap([0, 0.0, 0], [0, 0.42, 0], 0.024, 0.018), smin(0.02, box(0, 0.47, 0, 0.075, 0.03, 0.014, 0.012), ...[-0.06, -0.02, 0.02, 0.06].map((x) => cap([x, 0.48, 0], [x, 0.66, 0.0], 0.013, 0.008)))), { a: '#d5dbe6', b2: '#7b3a22', h: 0.0065, gloss: 2, f: [(x, y) => 0.24 - y] })))
M.knife = () => { const bl = (x, y, z) => max(abs(z) - 0.008, abs(x - 0.03) - 0.055, y - 0.72 + max(0, 0.03 - x) * -1.2 + (x + 0.03) * 1.2 - 0.1, 0.26 - y) - 0.003; return prop(J(part('b', uni(bl), { a: '#dfe5ee', b2: '#aab4c4', h: 0.0075, gloss: 2, f: [(x) => x - 0.065] }), part('h', cap([0.02, 0.0, 0], [0.02, 0.26, 0], 0.03, 0.026), { a: '#7b3a22', h: 0.0075 }))) }
M.fan = () => { const c = [0, 0.62, 0.06], base = smin(0.05, cyl(0, 0.03, 0, 0.2, 0.03, 0.02), cap([0, 0.05, 0], [0, 0.48, 0], 0.05, 0.035)), motor = ell(0, 0.62, -0.1, 0.1, 0.1, 0.15), cage = uni(rot(torus(0, 0.62, 0.06, 0.36, 0.016), c, 'x', PI / 2), rot(torus(0, 0.62, 0.06, 0.22, 0.007), c, 'x', PI / 2), ...Array.from({ length: 14 }, (_, i) => { const a = i / 14 * PI * 2; return uni(cap([0, 0.62, 0.15], [sin(a) * 0.36, 0.62 + cos(a) * 0.36, 0.06], 0.006, 0.006), cap([0, 0.62, -0.02], [sin(a) * 0.36, 0.62 + cos(a) * 0.36, 0.06], 0.006, 0.006)) })), badge = ell(0, 0.62, 0.155, 0.05, 0.05, 0.014)
  const bl = (x, y, z) => { let d = 9; for (let i = 0; i < 4; i++) { const a = i * PI / 2, X = x * cos(a) + y * sin(a), Y = -x * sin(a) + y * cos(a); d = min(d, ell(0.16, 0, 0, 0.14, 0.085, 0.4)(X, Y, z), 9); d = max(d, -9) } const tw = 0.35 * sin(2 * atan2(y, x) * 2); return max(d, abs(z - tw * 0.05) - 0.007) }
  return prop(J(part('b', uni(base, motor), { a: '#4f9f8a', b2: '#fff3d8', h: 0.0115, f: [(x, y, z) => 0.02 - abs(y - 0.09)] }), part('c', cage, { a: '#e9edf3', h: 0.0068, err: 0.0006 }), part('g', badge, { a: GOLD, h: 0.0075 })), join('turn', part('t', uni(bl, sph(0, 0, 0, 0.045)), { a: '#7fd0bd', at: [0, 0.62, 0.05], h: 0.0085 }))) }
M.pump = () => prop(J(part('b', uni(box(0, 0.02, 0, 0.14, 0.02, 0.06, 0.012), cyl(0, 0.24, 0, 0.045, 0.22, 0.01), chain([[0.04, 0.06, 0, 0.018], [0.18, 0.03, 0.06, 0.018], [0.32, 0.05, 0.14, 0.018]], 0.01)), { a: '#dc2a30', b2: '#2a2024', h: 0.0085, f: [(x, y) => max(x - 0.055, 0.035 - y)] })), join('turn', part('h', uni(cap([0, 0, 0], [0, 0.34, 0], 0.016, 0.016), cap([-0.13, 0.35, 0], [0.13, 0.35, 0], 0.026, 0.026)), { a: '#d5dbe6', b2: '#2a2024', at: [0, 0.42, 0], h: 0.0085, f: [(x, y) => y - 0.32] })))
M.plate = () => { const p = (x, y, z) => { const r = hypot(x, z); return hypot(max(r - 0.56, 0), max(abs(y - 0.015 - 0.055 * ss(0.36, 0.56, r)) - 0.006, 0)) - 0.012 }; return prop(J(part('b', p, { a: '#fffdf6', b2: BLUE, h: 0.0145, gloss: 1, f: [(x, y, z) => { const r = hypot(x, z); return max(0.008 - abs(r - 0.53), 0.012 - abs(r - 0.46) - 0.02 * abs(sin(atan2(z, x) * 9))) }] }))) }
M.lemon = () => prop(J(part('b', max2(smin(0.03, ell(0, 0.09, 0, 0.13, 0.12, 0.12), ell(0.13, 0.09, 0, 0.04, 0.035, 0.035))), { a: '#ffd92e', h: 0.0085 })))
function max2(f) { return f }
M.parsley = () => { const q = rnd(4); return prop(J(part('b', smin(0.012, cap([0, 0, 0], [0.02, 0.12, 0], 0.012, 0.01), ...Array.from({ length: 22 }, () => sph((q() - 0.5) * 0.18, 0.13 + q() * 0.1, (q() - 0.5) * 0.14, 0.022 + q() * 0.016))), { a: '#4f9a3a', b2: '#7cc255', h: 0.0075, f: [(x, y) => y - 0.19] }))) }
M.timer = () => prop(J(part('b', smin(0.03, ell(0, 0.14, 0, 0.16, 0.14, 0.15), twin(cap([0.07, 0.26, 0], [0.1, 0.33, 0.01], 0.035, 0.015)), box(0, 0.12, 0.15, 0.045, 0.032, 0.03, 0.022)), { a: '#f2a0a0', b2: '#fffaf0', h: 0.0095, f: [(x, y) => 0.014 - abs(y - 0.19)] })))
M.frame = () => { const f = (x, y, z) => { const X = abs(x), Y = abs(y - 0.55), q = max(X / 0.44, Y / 0.55); void q; return hypot(max(abs(max(X - 0.38, Y - 0.49)) - 0.045, 0), max(abs(z) - 0.02, 0)) - 0.016 }, curls = uni(...[[0, 1.1], [0, 0.0], [0.42, 0.55], [-0.42, 0.55], [0.42, 1.07], [-0.42, 1.07], [0.42, 0.03], [-0.42, 0.03]].map(([x, y]) => sph(x, y, 0.01, 0.062))); return prop(J(part('b', smin(0.02, f, curls), { a: GOLD, b2: '#b87b12', h: 0.0125, gloss: 1, f: [(x, y) => 0.008 - abs(max(abs(x) - 0.38, abs(y - 0.55) - 0.49))] }))) }
M.table = () => prop(J(part('b', uni(cyl(0, 0.36, 0, 0.36, 0.018, 0.012), ...[0.7, 2.27, 3.84, 5.41].map((a) => cap([sin(a) * 0.24, 0.35, cos(a) * 0.24], [sin(a + 0.6) * 0.27, 0, cos(a + 0.6) * 0.27], 0.017, 0.015))), { a: '#d5dbe6', b2: '#dc2a30', h: 0.0115, f: [(x, y) => y - 0.345] })))
M.star = () => { const s = (x, y, z) => { const a = atan2(x, y), r = hypot(x, y), k = PI / 5, b = abs(((a + PI * 4) % (2 * k)) - k), X = r * cos(b), Y = r * sin(b); void X; const R = 0.2, d = (r * cos(k - b) - R * 0.62) * 0.9 + Y * 0.0; const tip = r - R * (1 - 0.52 * (k - b) / k * 1.0 * 1.0); return max(tip * 0.7, abs(z) - 0.05 * (1 - r / R * 0.75), d * 0 - 9) - 0.012 }; return prop(J(part('b', s, { a: '#ffc928', b2: '#ffe98a', h: 0.0085, gloss: 1, f: [(x, y, z) => 0.07 - hypot(x + 0.03, y - 0.05)] }))) }
M.ham = () => prop(J(part('b', (x, y, z) => hypot(max(hypot(x, z * 1.15) - 0.2 - 0.02 * sin(atan2(z, x) * 5), 0), max(abs(y - 0.02 - 0.02 * sin(x * 14)) - 0.004, 0)) - 0.012, { a: '#f0828c', b2: '#fbd9d2', h: 0.0085, f: [(x, y, z) => max(hypot(x, z * 1.15) - 0.185, 0.02 - hypot(x - 0.06, z + 0.03))] })))
M.cheese = () => prop(J(part('b', (x, y, z) => box(0, 0.02 + 0.03 * sin(x * 9) * sin(z * 8), 0, 0.18, 0.012, 0.18, 0.01)(x, y, z) * 0.8, { a: '#ffcf3a', h: 0.0085, gloss: 1 })))
M.sausage = () => prop(J(part('b', cap([-0.12, 0.06, 0], [0.12, 0.06, 0.02], 0.055, 0.055), { a: '#c94a3a', b2: '#f3b7a0', h: 0.0085 })))
M.glasses = () => prop(J(part('b', uni(rot(torus(0.075, 0, 0, 0.06, 0.01), [0.075, 0, 0], 'x', PI / 2), rot(torus(-0.075, 0, 0, 0.06, 0.01), [-0.075, 0, 0], 'x', PI / 2), cap([-0.015, 0, 0], [0.015, 0, 0], 0.009)), { a: '#2a1a18', h: 0.006 })))
M.flour = () => { const body = smin(0.05, box(0, 0.2, 0, 0.12, 0.19, 0.085, 0.04), ell(0, 0.12, 0, 0.145, 0.13, 0.11)), mouth = ell(0, 0.42, 0, 0.09, 0.07, 0.055), pile = ell(0, 0.365, 0, 0.1, 0.045, 0.07), rim = torus(0, 0.385, 0, 0.1, 0.018, 1, 1.35); return prop(J(part('b', uni(sub(body, mouth), rim), { a: '#efe0bd', b2: '#d8262c', h: 0.0085, f: [(x, y, z) => z > 0 ? 0.075 - hypot(x, y - 0.2) : -1, (x, y, z) => 0.012 - abs(y - 0.055)] }), part('t', pile, { a: '#fffdf6', h: 0.0085 }))) }
M.book = () => prop(J(part('b', box(0, 0.16, 0, 0.13, 0.16, 0.025, 0.012), { a: '#dc2a30', b2: '#fff0c8', h: 0.0085, f: [(x, y, z) => min(0.075 - hypot(x, y - 0.17), z)] })))

// ───────────────────────────────────────
const args = process.argv.slice(2), dir = '.local/m'; fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync('public/m', { recursive: true })
if (args[0] === '--one') { const n = args[1], t = Date.now(), m = M[n](); fs.writeFileSync(`${dir}/${n}.bin`, pack({ [n]: m })); console.log(n.padEnd(9), m.parts.map((p) => `${p.name} ${Math.round(p.idx.length / 3)}`).join(' · '), ((Date.now() - t) / 1000).toFixed(1) + 's') }
else {
  const all = Object.keys(M), todo = args.length ? args : all, q = [...todo]; let bad = 0
  await Promise.all(Array.from({ length: 9 }, async () => { while (q.length) { const n = q.shift(); await new Promise((r) => spawn(process.execPath, [process.argv[1], '--one', n], { stdio: 'inherit' }).on('close', (c) => { if (c) { bad++; console.log('✗', n) } r() })) } }))
  // one file: count, then name table, then the models
  const files = all.filter((n) => fs.existsSync(`${dir}/${n}.bin`)), bufs = files.map((n) => fs.readFileSync(`${dir}/${n}.bin`)); let at = 0
  let head = Buffer.from(JSON.stringify(Object.fromEntries(files.map((n, i) => { const o = [at, bufs[i].length]; at += bufs[i].length; return [n, o] })))); head = Buffer.concat([head, Buffer.alloc((4 - head.length % 4) % 4, 32)])
  const h = Buffer.alloc(4); h.writeUInt32LE(head.length); const z = zlib.gzipSync(Buffer.concat([h, head, ...bufs]), { level: 9 }); fs.writeFileSync('public/m/book.pig', z); console.log(files.length, 'models,', bad, 'failed,', ((4 + head.length + at) / 1024).toFixed(0) + ' KB, packed', (z.length / 1024).toFixed(0) + ' KB')
}
void plane; void inter; void ring; void WOOD; void WOODD
