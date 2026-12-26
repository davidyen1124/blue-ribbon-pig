// The book itself: boards, a block of paper, one leaf that turns. When a leaf turns, the two pages of a spread close like a mouth, and
// everything standing between them is squeezed like a fan (look.ts, FANV). The last thing it does is shut.
import { BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, Vector2, Vector4, type IUniform } from 'three'
import { need, pic } from './art'
import { letter } from './letters'
import { blank, boardMat, casts, flatMat, LEAF_N, pageMat, rgb, type Fan } from './look'
import { clamp, damp, lerp, ss } from './util'
const { sin, cos, PI, max, abs, atan2, hypot } = Math

/** A page is 1 wide and 0.9 deep; the paper lies TOP above the wood. */
export const Z0 = -0.5, Z1 = 0.4, TOP = 0.06, LAST = 12
const N = LEAF_N, BOARD = 0.014, CLOSED = 0.106

/** The turning leaf as a curve from the spine outwards. */
class Curve {
  x = new Float32Array(N + 1); y = new Float32Array(N + 1); a = new Float32Array(N + 1); theta = 0
  set(theta: number, bend: number) { this.theta = theta; let x = 0, y = 0; for (let i = 0; i <= N; i++) { const s = i / N, a = clamp(theta + bend * (s - 0.35), 0, PI); this.a[i] = a; if (i) { x += cos(a) / N; y += sin(a) / N } this.x[i] = x; this.y[i] = y } }
  /** The same curve as (distance from the spine, angle), for the fan. */
  polar(o: Float32Array) { for (let i = 0; i <= N; i++) { o[i * 2] = hypot(this.x[i], this.y[i]); o[i * 2 + 1] = i ? atan2(this.y[i], this.x[i]) : this.a[0] } }
}
class Leaf {
  geo = new BufferGeometry(); mesh: Mesh; curve = new Curve(); u: Record<string, IUniform>
  private P = new Float32Array((N + 1) * 6); private Q = new Float32Array((N + 1) * 6)
  constructor(front: IUniform, back: IUniform, have = new Vector4(1, 1, 0, 0)) {
    const uv: number[] = [], id: number[] = []; for (let i = 0; i <= N; i++) uv.push(i / N, 0, i / N, 1); for (let i = 0; i < N; i++) { const a = i * 2; id.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
    this.geo.setAttribute('position', new BufferAttribute(this.P, 3)); this.geo.setAttribute('normal', new BufferAttribute(this.Q, 3)); this.geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); this.geo.setIndex(id)
    this.u = { tFront: front, tBack: back, uHave: { value: have }, uFlood: { value: 0 }, uFloodC: { value: rgb('#fff') } }; this.mesh = casts(new Mesh(this.geo, pageMat(this.u))); this.mesh.frustumCulled = false; this.pose(0, 0)
  }
  pose(theta: number, bend: number, y = TOP) {
    const c = this.curve; c.set(theta, bend); for (let i = 0; i <= N; i++) { const nx = -sin(c.a[i]), ny = cos(c.a[i]); for (let k = 0; k < 2; k++) { const j = i * 6 + k * 3; this.P[j] = c.x[i]; this.P[j + 1] = c.y[i] + y; this.P[j + 2] = k ? Z1 : Z0; this.Q[j] = nx; this.Q[j + 1] = ny; this.Q[j + 2] = 0 } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true
  }
}
export class Book {
  group = new Group(); cur = 0
  /** While a leaf is in the air: the lower and the upper spread, and how far it has come. */
  turn: { a: number; b: number; dir: 1 | -1; t: number; hold: boolean; want: number; v: number; landed: boolean } | null = null
  /** Angle of the leaf 0 (right) … π (left). */
  theta = 0; onLand?: (n: number) => void; onHalf?: () => void
  private left: Leaf; private right: Leaf; private leaf: Leaf; private riffle: Leaf[] = []; private cover: Group; private inside: Mesh; coverHole = { value: new Vector4(0, 0, 0, 0) }; private innerHole = { value: new Vector4(9, 9, -1e-3, 0) }; private stackHole = { value: new Vector4(0, 0, 0, 0) }; private well = new Group(); private word = new Group()
  private stackL: Mesh; private stackR: Mesh; private boardL: Mesh; private boardR: Mesh; private spine: Mesh
  constructor() {
    const g = this.group, page = () => ({ value: blank })
    this.left = new Leaf(page(), page(), new Vector4(0, 1, 0, 0)); this.right = new Leaf(page(), page(), new Vector4(1, 0, 0, 0)); this.leaf = new Leaf(page(), page()); for (let i = 0; i < 4; i++) { const l = new Leaf(page(), page(), new Vector4(0, 0, 0, 0)); this.riffle.push(l); g.add(l.mesh) }
    const D = Z1 - Z0, edge = boardMat(1), cloth = boardMat(0), box = (w: number, h: number, d: number, m: ReturnType<typeof boardMat>) => { const x = casts(new Mesh(new BoxGeometry(w, h, d), m)); g.add(x); return x }
    this.stackL = box(1, 1, D, edge); this.stackR = box(1, 1, D, boardMat(1, undefined, { uHole: this.stackHole })); this.boardL = box(1.045, BOARD, D + 0.05, cloth); this.boardR = box(1.045, BOARD, D + 0.05, cloth); this.spine = box(0.05, BOARD * 0.9, D + 0.05, cloth)
    this.stackL.position.z = this.stackR.position.z = this.boardL.position.z = this.boardR.position.z = this.spine.position.z = (Z0 + Z1) / 2; this.boardR.position.set(0.5225, BOARD / 2, this.boardR.position.z)
    // the cover: picture on top, endpaper inside
    this.cover = new Group(); const face = (y: number, up: boolean, m: ReturnType<typeof boardMat>) => { const W = 1.045, H = D + 0.05, q = new BufferGeometry(), z = (Z0 + Z1) / 2; q.setAttribute('position', new BufferAttribute(new Float32Array([0, y, z - H / 2, W, y, z - H / 2, W, y, z + H / 2, 0, y, z + H / 2]), 3)); q.setAttribute('normal', new BufferAttribute(new Float32Array(Array.from({ length: 4 }, () => [0, up ? 1 : -1, 0]).flat()), 3)); q.setAttribute('uv', new BufferAttribute(new Float32Array(up ? [0, 0, 1, 0, 1, 1, 0, 1] : [0, 0, 1.4, 0, 1.4, 1.3, 0, 1.3]), 2)); q.setIndex([0, 2, 1, 0, 3, 2]); return casts(new Mesh(q, m)) }
    const top = boardMat(2, undefined, { tMap: pic('cover'), uHole: this.coverHole }), inn = boardMat(2, undefined, { tMap: pic('endpaper'), uHole: this.innerHole }); const rim = this.rim(1.045, BOARD, D + 0.05, cloth)
    this.word.position.y = BOARD + 0.001; [...'藍帶豬排'].forEach((ch, i) => { const g = letter('T', ch, 0.25, '#f7c531', '#0f1f52', 1); g.children[1].scale.z = 0.25; g.rotation.x = -PI / 2; g.position.set(0.5225 + (i - 1.5) * 0.18, 0, -0.175); this.word.add(g) })
    this.cover.add(this.word, face(BOARD, true, top), (this.inside = face(0.0005, false, inn)), rim); g.add(this.cover, this.left.mesh, this.right.mesh, this.leaf.mesh); this.lay()
  }
  private rim(W: number, H: number, D: number, m: ReturnType<typeof boardMat>) { const p: number[] = [], n: number[] = [], id: number[] = [], z = (Z0 + Z1) / 2, C = [[0, z - D / 2], [W, z - D / 2], [W, z + D / 2], [0, z + D / 2]]; for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4], k = p.length / 3, nx = b[1] - a[1], nz = -(b[0] - a[0]), l = Math.hypot(nx, nz); for (const [q, y] of [[a, 0], [b, 0], [b, H], [a, H]] as [number[], number][]) { p.push(q[0], y, q[1]); n.push(nx / l, 0, nz / l) } id.push(k, k + 1, k + 2, k, k + 2, k + 3) } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(id); return casts(new Mesh(g, m)) }

  /** Opening angle of spread n, 0…π. */
  phi(n: number) { const t = this.turn; if (this.shutting >= 0) return n === LAST ? PI * (1 - this.shutting) : 0; if (t) { if (n === t.a) return n === 0 ? 0 : PI - this.theta; if (n === t.b) return this.theta; return 0 } return n === this.cur ? (n === 0 ? 0 : PI) : 0 }
  /** Tells the shaders of spread n how far it is squeezed. */
  fan(n: number, f: Fan) {
    const t = this.turn, k = f.uFan.value; k.x = 0
    if (this.shutting >= 0) { if (n !== LAST) return; k.x = 2; const a = PI * (1 - this.shutting); for (let i = 0; i <= N; i++) { f.uLeaf.value[i * 2] = i / N; f.uLeaf.value[i * 2 + 1] = a } return }
    if (!t || (n !== t.a && n !== t.b) || (n === t.a && n === 0)) return; k.x = n === t.a ? 1 : 2; this.leaf.curve.polar(f.uLeaf.value)
  }
  /** The end: 0…1, the left half comes over and shuts the book. −1 = not now. */
  shutting = -1

  begin(dir: 1 | -1, hold = false) { if (this.turn) return false; const a = dir > 0 ? this.cur : this.cur - 1; if (a < 0 || a >= LAST) return false; this.turn = { a, b: a + 1, dir, t: dir > 0 ? 0 : 1, hold, want: dir > 0 ? 1 : 0, v: 0, landed: false }; this.theta = dir > 0 ? 0 : PI; this.lay(); return true }
  /** Finger on the paper: x of the page edge −1…1. */
  drag(x: number) { const t = this.turn; if (t) { t.hold = true; t.want = Math.acos(clamp(x, -1, 1)) / PI } }
  release(fling = 0) { const t = this.turn; if (!t) return; t.hold = false; const go = t.t + fling * 0.25; t.want = t.dir > 0 ? (go > 0.3 ? 1 : 0) : go < 0.7 ? 0 : 1 }
  pages(n: number) { return n > 0 && n <= LAST ? pic('g' + n) : { value: blank } }
  /** Which picture is on which paper. */
  lay() {
    const t = this.turn, L = t ? t.a : this.cur, R = t ? t.b : this.cur; this.left.u.tBack.value = this.pages(L).value; this.right.u.tFront.value = this.pages(R).value; (this.right.u.uHave.value as Vector4).x = R > 0 ? 1 : 0
    if (t) { this.leaf.u.tFront.value = this.pages(t.a).value; this.leaf.u.tBack.value = this.pages(t.b).value; (this.leaf.u.uHave.value as Vector4).x = t.a > 0 ? 1 : 0 }
  }
  art(n: number) { return n === 0 ? ['cover', 'endpaper'] : ['g' + n] }
  ready(n: number) { return need(this.art(n)) }
  update(dt: number) {
    const t = this.turn; this.lay(); let open = this.cur > 0 ? 1 : 0
    if (t) {
      const cov = t.a === 0, was = t.t
      if (t.hold) { t.t = damp(t.t, t.want, 14, dt); t.v = (t.t - was) / max(dt, 0.004) }
      else { const T = cov ? 1.55 : 0.92; t.v = damp(t.v, Math.sign(t.want - t.t) / T * (0.45 + 1.1 * sin(PI * clamp(t.t, 0.06, 0.94))), 9, dt); t.t += t.v * dt }
      t.t = clamp(t.t, 0, 1); if ((was < 0.5) !== (t.t < 0.5)) this.onHalf?.()
      if (cov) { this.theta = PI * ss(0.34, 1, t.t); open = ss(0.05, 0.75, t.t) } else this.theta = PI * t.t
      const lag = cov ? 1 : clamp(abs(t.v) * 0.9, 0.35, 1.2); this.leaf.pose(this.theta, 0.75 * sin(2 * this.theta) * lag + (t.hold ? 0.25 * sin(this.theta) * (0.5 - t.t) : 0), (cov ? lerp(lerp(BOARD, TOP, ss(0.6, 0.86, t.t)), lerp(CLOSED, TOP, open), (1 + cos(this.theta)) / 2) : TOP) + 0.0012)
      if (!t.hold && ((t.want === 1 && t.t >= 0.999) || (t.want === 0 && t.t <= 0.001))) { const n = t.want ? t.b : t.a, moved = n !== this.cur; this.cur = n; this.turn = null; open = n > 0 ? 1 : 0; this.lay(); this.onLand?.(moved ? n : -1) }
    }
    const T2 = this.turn, cov = !!T2 && T2.a === 0, tt = T2?.t ?? 0, closed = this.cur === 0 && !T2
    this.leaf.mesh.visible = !!T2; const yR = lerp(CLOSED, TOP, open), yL = lerp(BOARD, TOP, cov ? ss(0.6, 0.86, tt) : open), ca = cov ? PI * ss(0, 0.62, tt) : closed ? 0 : PI
    this.right.pose(0, 0, yR); this.left.pose(PI, 0, yL); this.left.mesh.visible = (T2 ? T2.a > 0 : this.cur > 0) || (cov && tt > 0.9); this.right.mesh.visible = !closed
    this.riffle.forEach((l, i) => { l.mesh.visible = cov; if (cov) { const th = PI * ss(0.1 + i * 0.06, 0.72 + i * 0.05, tt); l.pose(th, 0.8 * sin(2 * th), lerp(yL - 0.001 * (4 - i), yR + 0.0012 + 0.0008 * (4 - i), (1 + cos(th)) / 2)) } })
    const h = (m: Mesh, x: number, y: number) => { m.scale.y = max(0.0005, y - BOARD); m.position.set(x, BOARD + m.scale.y / 2 - 0.0006, m.position.z) }; h(this.stackR, 0.5, yR); h(this.stackL, -0.5, yL); this.stackL.visible = cov ? tt > 0.6 : open > 0.4; this.boardL.visible = false; this.inside.visible = !closed; this.well.visible = closed; this.stackHole.value.copy(this.coverHole.value).setZ(closed ? this.coverHole.value.z : 0)
    this.cover.rotation.z = ca; this.cover.position.set(0, lerp(CLOSED, BOARD, ss(0.15, 0.62, cov ? tt : closed ? 0 : 1)), 0); this.spine.position.set(0, BOARD * 0.45, this.spine.position.z)
    // shut: the left half turns about the spine, all of it at once
    const q = this.shutting, r = q >= 0 ? -PI * q : 0; this.left.mesh.rotation.z = this.stackL.rotation.z = r; if (r) { const C = cos(r), S = sin(r), put = (m: Mesh | Group, x: number, y: number) => { y -= TOP; m.position.x = x * C - y * S; m.position.y = x * S + y * C + TOP }; put(this.left.mesh, 0, 0); put(this.stackL, this.stackL.position.x, this.stackL.position.y); put(this.cover, 0, BOARD); this.cover.rotation.z = PI + r } else this.left.mesh.position.set(0, 0, 0); this.word.visible = this.cover.rotation.z < 2.7
  }
  /** A round hole through the cover and the pages, for somebody to look out of. */
  hole(x: number, z: number, r: number) { this.coverHole.value.set(x, z, r, 0); this.innerHole.value.set(x, z, -r, 0); if (this.well.children.length) return; const w = new Mesh(new CylinderGeometry(r, r, CLOSED - BOARD, 56, 1, true), boardMat(1)), f = new Mesh(new CircleGeometry(r * 1.3, 40).rotateX(-PI / 2), flatMat('#2a1218')); w.position.set(x, (CLOSED + BOARD) / 2, z); f.position.set(x, BOARD + 0.0015, z); this.well.add(w, f); this.group.add(this.well) }
}
export const V2 = Vector2
