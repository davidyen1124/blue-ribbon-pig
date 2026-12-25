// The stage of one spread: what stands on it, how it folds, and the words a scene is written with (say, walk, tag, shot …).
import { Color, Group, Mesh, MeshBasicMaterial, SphereGeometry, Vector3, Vector4, type Object3D, type PerspectiveCamera, type Scene } from 'three'
import { Actor, type FaceName, type Pose } from './actor'
import { cardMesh, cardSize, type CardLook, type CardName } from './art'
import type { Book, Frame } from './book'
import { TOP } from './book'
import { Scripts, type Co } from './co'
import type { Fx } from './fx'
import { letter, letterWidth } from './letters'
import { bodyMat, bodyUniforms, casts, G, liquidMat, rgb } from './look'
import { model } from './models'
import { LINES, S } from './sound'
import type { Stall } from './stall'
import type { UI } from './ui'
import { clamp, damp, lerp, pick, rand, Spring, ss, wrapA } from './util'
const { sin, cos, PI, max, min, abs, asin, hypot, sqrt } = Math

/** Shared by all pages. */
export const X = {} as { book: Book; fx: Fx; ui: UI; cam: Camera; t: number; stage: Stage; sayEnd: number; go: (n: number) => void; stall: Stall; now: (on: boolean) => void; restart: () => void; scene: Scene; eye: PerspectiveCamera; dark: (v: number) => void; end: () => void; lock: (on: boolean) => void }
export interface Shot { x: number; y: number; z: number; w: number; h: number; pw?: number; pitch: number; yaw: number; ease: number }
export interface Camera { shot(s: Partial<Shot>): void; shake(v: number): void; project(p: Vector3): { x: number; y: number }; fit(p: Vector3, room: number): void; pos: Vector3 }
const fr: Frame = { x: 0, y: 0, rot: 0 }, tmp = new Vector3()

/** Something that stands on a page. It rides the paper, pops up when there is room and is pressed flat when there is none. */
export class Item {
  mount = new Group(); inner = new Group(); k = 1; private s = new Spring(0, 260, 13); up = true; gone = false; heard = false
  /** Flat things only ride along. */
  flat = false; free = false; hinge = 0; onPress?: () => void; private pressed = false
  constructor(public stage: Stage, public x: number, public z: number, public h: number) { this.mount.add(this.inner); stage.group.add(this.mount) }
  pop(up = true, quiet = false) { if (this.up === up) return; this.up = up; if (up) this.mount.visible = true; if (quiet) return; if (up) { S.play('popup', { x: this.x, v: 0.55, r: rand(0.9, 1.15) }) } else S.play('popdown', { x: this.x, v: 0.45 }) }
  /** Starts hidden, waits for pop(). */
  later() { this.up = false; this.s.x = 0; this.mount.visible = false; return this }
  place(dt: number) {
    if (this.free) { this.mount.position.set(this.x, 0, 0); this.inner.position.z = this.z; return }
    const b = X.book, f = b.frame(this.stage.n, this.x, fr), room = this.flat ? 1 : b.room(this.stage.n, this.x, this.h); this.mount.position.set(f.x, f.y, 0); this.mount.rotation.z = f.rot
    if (this.flat) { this.inner.position.z = this.z; this.mount.visible = this.up && b.phi(this.stage.n) > 0.03; return }
    const want = this.up ? min(1, room) : 0, s = this.s.to(want, dt); let k = min(s, room); if (this.s.x > room) { this.s.x = room; this.s.v = min(0, this.s.v) } if (k < 0.01) k = 0.01; this.k = k
    if (!this.heard && k > 0.5 && this.stage.live > 0.02) { this.heard = true; if (rand() < 0.75) S.play('popup', { x: this.x, v: 0.4, r: rand(0.85, 1.2) }) }
    if (this.up && room < 0.55 && !this.pressed && this.stage.live > 0.6) { this.pressed = true; this.onPress?.() } else if (room > 0.9) this.pressed = false
    this.mount.visible = this.up || k > 0.03
    if (this.hinge) { const a = k >= 1 ? PI / 2 + (k - 1) * 0.9 : asin(clamp(k, 0.02, 1)); this.inner.rotation.x = this.hinge * (PI / 2 - a) } else { const w = min(1.7, 1 / sqrt(max(k, 0.12))); this.inner.scale.set(w, k, w) }
    this.inner.position.z = this.z
  }
  remove() { this.gone = true; this.mount.removeFromParent() }
}
export interface TagOpts { at: Object3D | Vector3 | (() => Vector3); dy?: number; side?: number; auto?: number; big?: boolean }

export class Stage {
  group = new Group(); items: Item[] = []; actors: Actor[] = []; co = new Scripts(); private ticks: ((dt: number, t: number) => void)[] = []; private ofActor = new Map<Actor, Item>()
  /** Seconds since the page lay open; 0 while it is still turning. */
  live = 0; done = false; idle = false; side = new Scripts(); lines = new Map<Actor, string[]>(); leave?: (dir: 1 | -1) => void; t = 0; speaking: Actor | null = null; tint = new Color(1, 1, 1); day = 1; glow = new Color(0, 0, 0); glowAt = new Vector4(0, 0.4, 0, 2); private walking = new Map<Actor, { x: number; z: number; v: number; done: boolean }>()
  constructor(public n: number) { this.group.visible = false }

  // ───────── building
  item(x: number, z: number, h: number, o?: Object3D) { const i = new Item(this, x, z, h); if (o) i.inner.add(o); this.items.push(i); return i }
  actor(who: string, x: number, z: number, o: { s?: number; yaw?: number; face?: FaceName; wear?: string } = {}) {
    const a = new Actor(who, o.s ?? 0.4); a.pos.set(x, 0, z); a.yaw = o.yaw ?? 0; if (o.face) a.mood(o.face); for (const p of (o.wear ?? '').split(' ')) if (p) a.wear(p)
    const i = this.item(x, z, a.H * a.scale, a.root); this.actors.push(a); this.ofActor.set(a, i); i.onPress = () => { S.play('squash', { x: a.pos.x, v: 0.8 }); a.face('strain', 1) }; return a
  }
  of(a: Actor) { return this.ofActor.get(a)! }
  /** A painted card, w wide, standing at x, z. Folds towards the reader when it stands at the back. Across the spine it is two halves. */
  card(name: CardName, x: number, z: number, w: number, o: { fall?: 1 | -1; flip?: boolean; dy?: number; whole?: boolean } = {}) {
    const h = cardSize(name) * w, look: CardLook = { uBend: { value: new Vector3() }, uAdd: { value: new Vector4() }, uLit: { value: 0 } }, parts: Item[] = [], cross = !o.whole && x - w / 2 < -0.01 && x + w / 2 > 0.01
    for (const side of cross ? ([-1, 1] as const) : ([0] as const)) { const { mesh } = cardMesh(name, w, { cut: side ? { at: -x, side } : undefined, flip: o.flip, look }), at = side ? side * 0.012 : x; mesh.position.set(x - at, o.dy ?? 0, 0); const i = this.item(at, z, h + (o.dy ?? 0), mesh); i.hinge = o.fall ?? (z < 0 ? 1 : -1); parts.push(i) }
    const c = { look, parts, h, w, x, z, pop: (up = true) => parts.forEach((p) => p.pop(up)), later: () => { parts.forEach((p) => p.later()); return c }, wob: 0, bend: 0 }
    const b = new Spring(0, 90, 4); let last = 1; this.tick((dt) => { const k = parts[0].k; b.v += (k - last) * 3; last = k; b.v += c.wob; c.wob = 0; look.uBend.value.x = b.to(c.bend, dt) * 0.5 }); for (const p of parts) p.inner.traverse((m) => (m.userData.card = c)); return c
  }
  /** A sculpted thing. */
  prop(name: string, x: number, z: number, s = 0.4, o: { yaw?: number; y?: number; ink?: string; free?: boolean } = {}) {
    const d = model(name), g = new Group() as Group & { u: ReturnType<typeof bodyUniforms>; turn?: Group; item: Item }, u = (g.u = bodyUniforms()); u.uInk.value = rgb(o.ink ?? d.ink ?? '#4a1f26'); let top = 0
    for (const p of d.parts) { let into: Object3D = g; if (p.name === 'turn') { into = g.turn = new Group(); into.position.fromArray(p.at); g.add(into) } for (const outline of [false, true]) { const m = new Mesh(p.geo, bodyMat(u, { rigid: true, gloss: p.gloss, outline })); if (!outline) casts(m); into.add(m) } p.geo.computeBoundingBox(); top = max(top, p.geo.boundingBox!.max.y + p.at[1]) }
    g.scale.setScalar(s); g.rotation.y = o.yaw ?? 0; g.position.y = o.y ?? 0; g.userData.prop = name; g.traverse((m) => (m.userData.prop = name)); g.item = this.item(x, z, max(0.03, top * s + (o.y ?? 0)), g); if (o.free) g.item.flat = false; return g
  }
  /** The chapter's name along the front edge. */
  title(text: string, x = 0, z = 0.335, size = 0.15, color = '#d3202a', ink = '#fff6df') {
    const self = this; let w = 0; const L = [...text].map((ch) => { const q = letterWidth('T', ch, size) * 1.06, at = w + q / 2; w += q; return { ch, at } }), out: { i: Item; g: Group }[] = []
    L.forEach(({ ch, at }, k) => { const g = letter('T', ch, size, color, ink, 0.4), px = x - w / 2 + at, i = this.item(px, z, size * 1.05, g); g.rotation.set(-0.16, rand(-0.12, 0.12), rand(-0.05, 0.05)); i.later(); out.push({ i, g }); const sp = new Spring(0, 120, 6); g.userData.poke = () => { sp.v += 9; S.play('letter_pop', { x: px, r: 1 + k * 0.05 }) }; g.traverse((m) => (m.userData.poke = g.userData.poke)); this.tick((dt) => { const s = sp.to(0, dt); g.position.y = max(0, s) * 0.12; g.rotation.x = -0.16 - s * 0.25 }) })
    this.co.run((function* (): Co { yield 0.12; for (const { i } of out) { self.letters.push(i); if (!self.near) i.pop(true, true); S.play('letter_pop', { x: i.x, v: 0.6 }); yield 0.09 } })()); return out
  }
  /** A sound you can see: big letters that burst out and vanish. */
  boom(text: string, x: number, y: number, z: number, size = 0.2, color = '#ffd23a', secs = 0.75) {
    const g = new Group(); let w = 0; const L = [...text].map((ch) => { const q = letterWidth('W', ch, size) * 0.95, at = w + q / 2; w += q; const l = letter('W', ch, size, color, '#3a1016'); g.add(l); return { l, at } }); L.forEach(({ l, at }, i) => { l.position.x = at - w / 2; l.position.y = (i % 2 ? 1 : -1) * size * 0.05; l.rotation.z = rand(-0.14, 0.14) })
    x = clamp(x, -0.95 + w / 2, 0.95 - w / 2); for (let i = 0; i < 30 && X.cam.project(tmp.set(x, y + size * 1.15, z)).y < 14; i++) y -= 0.03; g.position.set(x, y, z); this.group.add(g); let t = 0; const sp = new Spring(0.2, 420, 15), roll = rand(-0.14, 0.14); this.tick((dt) => { if (t > secs + 0.25) return; t += dt; const s = t < secs ? sp.to(1, dt) : sp.x * max(0, 1 - (t - secs) / 0.18); g.scale.setScalar(max(0.001, s)); g.quaternion.setFromEuler(g.rotation.set(-0.3, X.cam.pos.x * 0.1, roll)); g.position.y = y + t * 0.05; if (t > secs + 0.2) g.removeFromParent() }); return g
  }
  /** A flat blot on the paper. */
  blot(x: number, z: number, r: number, color: string, deep: string, o: { alpha?: number; bubbles?: number } = {}) {
    const N = 40, g = new SphereGeometry(1, 3, 2); g.dispose(); const pos: number[] = [0, 0, 0], id: number[] = [], sd = rand(9); for (let i = 0; i <= N; i++) { const a = i / N * PI * 2, q = r * (1 + 0.13 * sin(a * 3 + sd) + 0.09 * sin(a * 5 + sd * 2) + 0.05 * sin(a * 9 + sd)); pos.push(cos(a) * q, 0, sin(a) * q * 0.8); if (i) id.push(0, i + 1, i) }
    const m = new Mesh(blobGeo(pos, id), liquidMat(color, deep, o)); m.position.y = 0.0025; (m.material.uniforms.uWave as { value: number }).value = 0.0004; const i = this.item(x, z, 0.01, m); i.flat = true; const sp = new Spring(0, 200, 13); let size = 1; this.tick((dt) => { const s = max(0.001, sp.to(size, dt)); m.scale.set(s, 1, s) }); return { item: i, mesh: m, set size(v: number) { size = v } }
  }
  /** Round surface of a liquid inside something. */
  liquid(parent: Object3D, r: number, y: number, color: string, deep: string, bubbles = 0) { const N = 36, pos: number[] = [0, 0, 0], id: number[] = []; for (let k = 1; k <= 3; k++) for (let i = 0; i < N; i++) { const a = i / N * PI * 2; pos.push(cos(a) * r * k / 3, 0, sin(a) * r * k / 3) } for (let i = 0; i < N; i++) { const j = (i + 1) % N; id.push(0, 1 + j, 1 + i); for (let k = 0; k < 2; k++) { const a = 1 + k * N + i, b = 1 + k * N + j; id.push(a, b, a + N, b, b + N, a + N) } } const m = new Mesh(blobGeo(pos, id), liquidMat(color, deep, { bubbles })); m.position.y = y; parent.add(m); return m }
  tick(f: (dt: number, t: number) => void) { this.ticks.push(f) }

  // ───────── acting
  /** Moves somebody to a place on the page, on foot. */
  *walk(a: Actor, x: number, z = a.pos.z, v = 0.5): Co { this.go(a, x, z, v); yield () => !this.walking.has(a) }
  go(a: Actor, x: number, z = a.pos.z, v = 0.5) { this.walking.set(a, { x, z, v, done: false }) }
  halt(a: Actor) { this.walking.delete(a); a.speed = 0 }
  /** Jumps in an arc; y is the height it ends at. */
  *leap(a: Actor, x: number, z: number, high = 0.35, secs = 0.55, y = 0): Co { const x0 = a.pos.x, z0 = a.pos.z, y0 = a.pos.y; let t = 0; this.halt(a); a.grounded = false; a.sq.v += 3; S.play('whoosh', { x: a.pos.x, v: 0.5 }); let on = true; this.tick((dt) => { if (!on) return; t = min(1, t + dt / secs); a.pos.set(lerp(x0, x, t), lerp(y0, y, t) + 4 * high * t * (1 - t), lerp(z0, z, t)); if (t >= 1) { on = false; a.grounded = true; a.thump(4) } }); yield () => t >= 1 }
  /** One line. The narrator's words go on the paper strip, everybody else's in a balloon. */
  *say(id: string, a?: Actor, o: { face?: FaceName; pose?: Pose; after?: number; shout?: boolean; under?: () => Vector3 } = {}): Co {
    const L = LINES[id]; if (!L) throw Error('no line ' + id); void S.load(['v:' + id]); yield max(0, 0.01); const was = a?.pose; if (a) { if (o.face) a.face(o.face, L.d + 0.5); if (o.pose) a.pose = o.pose }
    let ball = 0; const d = S.say(id), end = (X.sayEnd = X.t + d); if (a) { ball = X.ui.balloon(L.t, () => a.topWorld(tmp).clone(), () => a.mouthWorld(tmp).clone(), !!o.shout, o.under); this.speaking = a } else X.ui.narrate(L.t)
    yield () => X.t >= end; if (a) { a.voice = 0; if (o.pose && was !== undefined) a.pose = was; if (this.speaking === a) this.speaking = null } yield (o.after ?? 0.22) as number; if (a) X.ui.unballoon(ball)
  }
  /** A paper tag on a thing; goes on when the reader presses it (or, after a long while, by itself). */
  *tag(label: string, o: TagOpts): Co { let hit = false; const at = () => (typeof o.at === 'function' ? o.at() : o.at instanceof Vector3 ? o.at.clone() : o.at.getWorldPosition(new Vector3())).add(tmp.set(o.side ?? 0, o.dy ?? 0, 0)); const off = X.ui.tag(label, at, () => (hit = true), !!o.big), end = X.t + (o.auto ?? 16); this.idle = true; yield () => hit || (X.t > end && !this.speaking); this.idle = false; off(); S.play('ui_tap') }
  /** Several tags at once: each may be pressed, in any order. */
  *tags(list: { label: string; o: TagOpts; go: () => Co }[]): Co { const left = new Set(list); let hit: (typeof list)[number] | null = null, offs: (() => void)[] = []; const show = () => { offs = [...left].map((q) => { const o = q.o, at = () => (typeof o.at === 'function' ? o.at() : o.at instanceof Vector3 ? o.at.clone() : o.at.getWorldPosition(new Vector3())).add(tmp.set(o.side ?? 0, o.dy ?? 0, 0)); return X.ui.tag(q.label, at, () => (hit ??= q), !!o.big) }) }; while (left.size) { hit = null; show(); const end = X.t + 14; this.idle = true; yield () => hit || (X.t > end && !this.speaking); this.idle = false; offs.forEach((f) => f()); S.play('ui_tap'); const q: (typeof list)[number] = hit ?? [...left][0]; left.delete(q); yield q.go() } }
  private letters: Item[] = []; private near = false
  /** In close shots the title along the front edge ducks out of the way of the words. */
  shot(s: Partial<Shot>) { X.cam.shot(s); const n = (s.w ?? 2.16) < 1.95; if (n !== this.near) { this.near = n; for (const i of this.letters) i.pop(!n, true) } }
  all(face: FaceName, secs = 1.2) { for (const a of this.actors) a.face(face, secs) }
  /** Everybody looks at a place or a person. */
  look(at: Actor | Vector3 | null, who = this.actors) { for (const a of who) { if (a === at) continue; if (at instanceof Actor) this.looks.set(a, at); else { this.looks.delete(a); a.look = at } } }
  private looks = new Map<Actor, Actor>()
  /** World place above a page point. */
  at(x: number, y: number, z: number) { return new Vector3(x, TOP + y, z) }

  update(dt: number) {
    this.t += dt; if (X.stage === this && !X.book.turn) this.live += dt
    if (X.stage === this && this.live > 0 && !X.book.turn) { this.co.update(dt); this.side.update(dt) }
    for (const [a, w] of this.walking) { const dx = w.x - a.pos.x, dz = w.z - a.pos.z, d = hypot(dx, dz), st = w.v * dt; if (d <= st) { a.pos.x = w.x; a.pos.z = w.z; a.speed = 0; this.walking.delete(a); continue } a.pos.x += dx / d * st; a.pos.z += dz / d * st; a.speed = w.v; const y = Math.atan2(dx, dz); a.yaw += wrapA(y - a.yaw) * (1 - Math.exp(-14 * dt)) }
    for (const f of this.ticks) f(dt, this.t)
    for (const a of this.actors) { const i = this.of(a); i.x = a.pos.x; i.z = a.pos.z; a.root.position.y = a.pos.y; const l = this.looks.get(a); if (l) a.look = l.mouthWorld(a.look ?? new Vector3()); if (this.speaking === a) { const m = S.mouth(); a.voice = m ?? 0.35 + 0.45 * abs(sin(this.t * 13)) } if (i.mount.visible) a.update(dt) }
    for (const i of this.items) if (!i.gone) i.place(dt)
  }
  /** While it is turned away or back: how much of its light is on. */
  light(k: number) { G.uTint.value.lerp(this.tint, k); G.uDay.value = lerp(G.uDay.value, this.day, k); G.uGlowC.value.lerp(this.glow, k); G.uGlow.value.lerp(this.glowAt, k) }
  par(c: Co) { this.co.run(c) }
  dispose() { this.co.stop(); this.side.stop(); this.group.removeFromParent(); this.group.traverse((o) => { const m = o as Mesh; if (m.isMesh) { const l = Array.isArray(m.material) ? m.material : [m.material]; if (!m.userData.shared) for (const q of l) q.dispose() } }) }
}
import { BufferAttribute, BufferGeometry } from 'three'
function blobGeo(pos: number[], id: number[]) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(id); return g }
export { damp, ss, pick, MeshBasicMaterial }
