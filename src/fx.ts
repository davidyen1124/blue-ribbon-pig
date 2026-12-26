// Everything that flies: flour, salt, crumbs, feathers, drops, stars, steam. Drawn, with ink lines, like the rest.
import { BoxGeometry, BufferAttribute, BufferGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Quaternion, Shape, Vector3 } from 'three'
import { TOP } from './book'
import { casts, flatMat, rgb } from './look'
import { clamp, pick, rand } from './util'

type Kind = 'puff' | 'cube' | 'drop' | 'feather' | 'star' | 'heart' | 'mist' | 'bub'
interface Bit { p: Vector3; v: Vector3; q: Quaternion; w: Vector3; s: number; grow: number; life: number; age: number; g: number; drag: number; floor: number; fade: number; sway: number }
const smooth = (g: BufferGeometry) => { const p = g.attributes.position, n = new Float32Array(p.count * 3), v = new Vector3(); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).normalize().toArray(n, i * 3); g.setAttribute('normal', new BufferAttribute(n, 3)); return g }
const starShape = (() => { const s = new Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.45 : 1; i ? s.lineTo(Math.sin(a) * r, Math.cos(a) * r) : s.moveTo(0, r) } return s })()
const heartShape = (() => { const s = new Shape(); s.moveTo(0, -0.9); s.bezierCurveTo(-1.5, 0.2, -0.75, 1.2, 0, 0.45); s.bezierCurveTo(0.75, 1.2, 1.5, 0.2, 0, -0.9); return s })()
const feather = (() => { const s = new Shape(); s.moveTo(0, -1); s.bezierCurveTo(0.55, -0.5, 0.5, 0.6, 0, 1.1); s.bezierCurveTo(-0.5, 0.6, -0.55, -0.5, 0, -1); return s })()
const flat = (s: Shape, d = 0.25) => new ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -d / 2)
const GEO: Record<Kind, () => BufferGeometry> = {
  puff: () => { const g = smooth(new IcosahedronGeometry(1, 3)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 4 + 1) * Math.sin(y * 4.4) * Math.sin(z * 4.2 + 2); p.setXYZ(i, x * k, y * k, z * k) } return g }, cube: () => new BoxGeometry(1.5, 1.5, 1.5),
  drop: () => { const g = smooth(new IcosahedronGeometry(1, 2)), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * (1 - y * 0.35), y * 1.7, p.getZ(i) * (1 - y * 0.35)) } return g }, feather: () => flat(feather, 0.04), star: () => flat(starShape), heart: () => flat(heartShape), mist: () => GEO.puff(), bub: () => smooth(new IcosahedronGeometry(1, 3)),
}
const MAX: Record<Kind, number> = { puff: 150, cube: 170, drop: 130, feather: 90, star: 70, heart: 24, mist: 60, bub: 90 }
const v = new Vector3(), q = new Quaternion()
class Swarm {
  mute = false; bits: Bit[] = []; private ip: InstancedBufferAttribute; private iq: InstancedBufferAttribute; private ic: InstancedBufferAttribute; private next = 0; private geo: InstancedBufferGeometry; private shown = 0
  constructor(kind: Kind, group: Group, ink: string) {
    const n = MAX[kind], b = GEO[kind](), g = (this.geo = new InstancedBufferGeometry()); g.setAttribute('position', b.attributes.position); g.setAttribute('normal', b.attributes.normal); if (b.index) g.setIndex(b.index)
    this.ip = new InstancedBufferAttribute(new Float32Array(n * 4), 4); this.iq = new InstancedBufferAttribute(new Float32Array(n * 4), 4); this.ic = new InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4); g.setAttribute('ip', this.ip); g.setAttribute('iq', this.iq); g.setAttribute('ic', this.ic); g.instanceCount = 0
    for (const o of ink ? [false, true] : [false]) { const m = new Mesh(g, flatMat(o ? ink : '#ffffff', { inst: true, outline: o, mist: ink ? undefined : kind === 'bub' ? 2 : 1 })); m.frustumCulled = false; if (!o && ink) casts(m); group.add(m) }
    for (let i = 0; i < n; i++) this.bits.push({ p: new Vector3(), v: new Vector3(), q: new Quaternion(), w: new Vector3(), s: 0, grow: 0, life: 0, age: 1, g: 0, drag: 0, floor: TOP, fade: 0.3, sway: 0 })
  }
  add(o: Partial<Omit<Bit, 'q' | 'w'>> & { p: Vector3; v: Vector3 }, color: string, spin: number) { if (this.mute) return; const i = this.next, b = this.bits[i]; this.next = (i + 1) % this.bits.length; b.p.copy(o.p); b.v.copy(o.v); b.q.random(); b.w.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(spin); b.s = o.s ?? 0.02; b.grow = o.grow ?? 0; b.life = o.life ?? 1; b.age = 0; b.g = o.g ?? 3; b.drag = o.drag ?? 0; b.floor = o.floor ?? TOP; b.fade = o.fade ?? 0.3; b.sway = o.sway ?? 0; const c = rgb(color); this.ic.setXYZW(i, c.r, c.g, c.b, 1); this.ic.needsUpdate = true }
  update(dt: number, t: number) {
    let top = 0; this.bits.forEach((b, i) => {
      if (b.age >= b.life) { this.ip.setW(i, 0); return } b.age += dt; top = i + 1; const k = Math.exp(-b.drag * dt); b.v.multiplyScalar(k); b.v.y -= b.g * dt; if (b.sway) { b.v.x += Math.sin(t * 5 + i) * b.sway * dt; b.v.z += Math.cos(t * 4 + i * 2) * b.sway * dt } b.p.addScaledVector(b.v, dt); b.s += b.grow * dt
      if (b.p.y < b.floor + b.s * 0.3 && b.v.y < 0) { b.p.y = b.floor + b.s * 0.3; b.v.y *= -0.32; b.v.x *= 0.55; b.v.z *= 0.55; b.w.multiplyScalar(0.4) }
      const a = b.w.length(); if (a > 0.05) b.q.premultiply(q.setFromAxisAngle(v.copy(b.w).divideScalar(a), a * dt)); const f = clamp((b.life - b.age) / b.fade) * clamp(b.age * 14)
      this.ip.setXYZW(i, b.p.x, b.p.y, b.p.z, max0(b.s * f)); this.iq.setXYZW(i, b.q.x, b.q.y, b.q.z, b.q.w)
    })
    if (top || this.shown) { this.ip.needsUpdate = this.iq.needsUpdate = true } this.shown = top; this.geo.instanceCount = top
  }
  clear() { for (const b of this.bits) b.age = b.life = 0 }
  fade() { for (const b of this.bits) { b.life = Math.min(b.life, b.age + 0.22); b.fade = 0.2 } }
}
const max0 = (x: number) => (x > 0 ? x : 0)
export class Fx {
  group = new Group(); private sw = {} as Record<Kind, Swarm>; private t = 0
  constructor() { const ink: Record<Kind, string> = { puff: '#8a7390', cube: '#8a7a70', drop: '#4a2a26', feather: '#5a3a30', star: '#7a4a10', heart: '#7a1a30', mist: '', bub: '' }; for (const k of Object.keys(GEO) as Kind[]) this.sw[k] = new Swarm(k, this.group, ink[k]) }
  update(dt: number) { this.t += dt; for (const k in this.sw) this.sw[k as Kind].update(dt, this.t) }
  clear() { for (const k in this.sw) this.sw[k as Kind].clear() }
  /** Everything in the air goes away softly (the page is about to turn). */
  fade() { for (const k in this.sw) this.sw[k as Kind].fade() }
  set mute(on: boolean) { for (const k in this.sw) this.sw[k as Kind].mute = on }
  /** A cloud of flour, dust or smoke. */
  puff(p: Vector3, n = 10, size = 0.05, color = '#fffaf0', speed = 0.5, life = 0.9, up = 0.3) { for (let i = 0; i < n; i++) { v.set(rand(-1, 1), rand(-0.3, 1), rand(-1, 1)).normalize().multiplyScalar(rand(0.3, 1) * speed); v.y += up * rand(0.3, 1); this.sw.puff.add({ p, v, s: size * rand(0.5, 1.1), grow: size * 0.6, life: life * rand(0.6, 1.2), g: -0.1, drag: 3.2, fade: life * 0.6 }, color, 1) } }
  steam(p: Vector3, size = 0.03, color = '#ffffff') { v.set(rand(-0.05, 0.05), rand(0.16, 0.3), rand(-0.03, 0.03)); this.sw.mist.add({ p: q0.copy(p).add(v2.set(rand(-1, 1) * size, 0, rand(-1, 1) * size)), v, s: size * rand(0.7, 1.3), grow: size * 1.5, life: rand(0.8, 1.5), g: -0.05, drag: 0.6, fade: 0.8, sway: 0.4 }, color, 0.6) }
  /** Grains falling: salt, breadcrumbs, pepper, confetti. */
  rain(p: Vector3, n: number, spread: number, colors: string[], size = 0.007, fall = 0.4, life = 1.6) { for (let i = 0; i < n; i++) { q0.set(p.x + rand(-spread, spread), p.y + rand(-0.02, 0.05), p.z + rand(-spread, spread) * 0.6); v.set(rand(-0.15, 0.15), -rand(0, fall), rand(-0.1, 0.1)); this.sw.cube.add({ p: q0, v, s: size * rand(0.7, 1.3), life: life * rand(0.7, 1.2), g: 3.4, fade: 0.3 }, pick(colors), 6) } }
  burst(p: Vector3, n: number, colors: string[], size = 0.01, speed = 1.1, kind: Kind = 'cube', up = 0.9, life = 1.1) { for (let i = 0; i < n; i++) { const a = rand(6.28); v.set(Math.cos(a) * rand(0.2, 1), rand(0.3, 1) * up, Math.sin(a) * rand(0.2, 1)).multiplyScalar(speed); this.sw[kind].add({ p, v, s: size * rand(0.6, 1.3), life: life * rand(0.6, 1.2), g: kind === 'star' || kind === 'heart' ? 1.6 : 3.6, drag: kind === 'drop' ? 0 : 0.6, fade: 0.3 }, pick(colors), kind === 'drop' ? 0 : 8) } }
  drops(p: Vector3, n: number, color: string, size = 0.012, speed = 1.1) { this.burst(p, n, [color], size, speed, 'drop', 1.1, 0.9) }
  drip(p: Vector3, color: string, size = 0.012) { this.sw.drop.add({ p, v: v.set(rand(-0.02, 0.02), -0.05, rand(-0.02, 0.02)), s: size, life: 0.9, g: 2.6, fade: 0.15 }, color, 0) }
  feathers(p: Vector3, n: number, color = '#fff6e6') { for (let i = 0; i < n; i++) { v.set(rand(-1, 1), rand(0.2, 1.3), rand(-0.7, 0.9)).multiplyScalar(0.8); this.sw.feather.add({ p, v, s: rand(0.018, 0.034), life: rand(1.6, 3), g: 0.7, drag: 2.2, fade: 0.5, sway: 1.6 }, pick([color, '#e9cfa6', color]), 4) } }
  stars(p: Vector3, n = 6, size = 0.022, speed = 0.8) { this.burst(p, n, ['#ffcf2e', '#ffe27a', '#fff4c4'], size, speed, 'star', 1, 1) }
  hearts(p: Vector3, n = 3) { for (let i = 0; i < n; i++) this.sw.heart.add({ p: q0.copy(p).add(v2.set(rand(-0.06, 0.06), rand(0, 0.05), 0)), v: v.set(rand(-0.08, 0.08), rand(0.25, 0.45), 0.02), s: rand(0.018, 0.03), life: rand(1, 1.6), g: 0, drag: 0.7, fade: 0.5, sway: 0.5 }, '#f0506a', 0.8) }
  bubbles(p: Vector3, n = 1, spread = 0.12, colors = ['#ffffff', '#cfeeff', '#ffdcec']) { for (let i = 0; i < n; i++) this.sw.bub.add({ p: q0.set(p.x + rand(-spread, spread), p.y, p.z + rand(-spread, spread) * 0.7), v: v.set(rand(-0.05, 0.05), rand(0.1, 0.22), 0), s: rand(0.008, 0.022), life: rand(0.8, 1.8), g: -0.03, drag: 0.5, fade: 0.08, sway: 0.5 }, pick(colors), 0) }
}
const q0 = new Vector3(), v2 = new Vector3()
