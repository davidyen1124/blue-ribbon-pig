// One character of the book: bendy body, noodle limbs, springs, faces. The page moves it; this file makes it act.
import { CapsuleGeometry, Color, Group, Mesh, Quaternion, SphereGeometry, Vector2, Vector3, Vector4, type ShaderMaterial } from 'three'
import { bodyMat, bodyUniforms, casts, eyeMat, flatMat, limbMat, mouthMat, rgb } from './look'
import { limbGeometry, mirrored, model, type Def } from './models'
import { clamp, damp, lerp, rand, Spring, wrapA } from './util'
const { sin, cos, PI, max, abs, exp, sqrt, min } = Math

/** lid = how far the upper lid is open (1.3 wide … −1 shut), la = lid slant (− angry, + sad), pupil, brow height, brow slant, smile, open, teeth. */
type Face = [lid: number, la: number, pupil: number, by: number, ba: number, smile: number, open: number, teeth: number]
export const FACES = {
  calm: [1.05, 0, 0.44, 0, 0, 0.4, 0, 0], happy: [1.35, 0, 0.5, 0.35, 0.05, 0.95, 0.3, 1], joy: [1.35, 0, 0.54, 0.7, 0.1, 1, 0.85, 1], greedy: [0.55, -0.25, 0.55, 0.1, -0.35, 0.95, 0.2, 1], shock: [1.55, 0, 0.17, 1, 0.12, -0.2, 0.75, 0],
  angry: [0.42, -0.62, 0.36, -0.35, -0.6, -0.8, 0.12, 1], rage: [0.6, -0.75, 0.24, -0.3, -0.7, -0.5, 0.8, 1], sad: [0.55, 0.5, 0.5, 0.35, 0.5, -0.9, 0, 0], sob: [0.1, 0.55, 0.5, 0.45, 0.6, -0.8, 0.7, 0], smug: [0.18, -0.1, 0.42, 0.25, -0.15, 0.75, 0, 0],
  scared: [1.5, 0.2, 0.15, 0.7, 0.45, -0.7, 0.35, 1], sleepy: [-0.1, 0.1, 0.45, -0.05, 0.1, 0.2, 0.04, 0], asleep: [-1.3, 0, 0.4, -0.1, 0.1, 0.2, 0.1, 0], eww: [0.25, 0.25, 0.3, 0.1, 0.35, -0.9, 0.08, 1], dizzy: [1.4, 0, 0.3, 0.5, 0.3, -0.2, 0.4, 0], strain: [-0.2, -0.45, 0.3, -0.4, -0.55, -0.3, 0.3, 1], o: [1.3, 0, 0.36, 0.7, 0.1, 0, 0.42, 0],
  bliss: [-1.3, 0, 0.4, 0.5, 0.15, 0.95, 0.15, 0], love: [1.4, 0, 0.5, 0.5, 0.1, 0.95, 0.4, 0], flatly: [0.35, 0, 0.36, 0, 0, 0, 0, 0], worry: [1.2, 0.35, 0.36, 0.5, 0.5, -0.45, 0.06, 0], innocent: [1.3, 0.1, 0.62, 0.7, 0.35, 0.5, 0, 0],
} satisfies Record<string, Face>
export type FaceName = keyof typeof FACES
const EYE = new SphereGeometry(1, 20, 14), V = () => new Vector3(), t1 = V(), t2 = V(), t3 = V(), tmpC = new Color()
export type Pose = 'none' | 'wave' | 'cheer' | 'panic' | 'hips' | 'pray' | 'chin' | 'point' | 'hold' | 'spread' | 'relax' | 'cover' | 'reach' | 'scrub' | 'up'

/** How far the skin is from the middle line, for every height and direction: enough to keep hands and elbows out of a body. */
const SY = 36, SA = 40, shells = new Map<string, Float32Array>(), t4 = V(), nv = V(), ax = V(), qi = new Quaternion()
function shellOf(who: string, d: Def) {
  const had = shells.get(who); if (had) return had; const o = new Float32Array(SY * SA)
  for (const p of d.parts) { if (p.wear || p.name === 'earL' || p.name === 'bag' || p.name === 'mouth') continue; const P = p.geo.attributes.position, off = p.name !== 'body' && p.on !== 'body' ? p.at : [0, 0, 0], T = p.geo.attributes.aw; for (let i = 0; i < P.count; i++) { if (T && T.getY(i) > 0.02) continue; const x = P.getX(i) + off[0], y = P.getY(i) + off[1], z = P.getZ(i) + off[2], a = Math.floor(y / d.height * SY), b = Math.floor((Math.atan2(x, z) / (2 * PI) + 1) * SA) % SA; if (a >= 0 && a < SY) o[a * SA + b] = max(o[a * SA + b], Math.hypot(x, z) * (who === 'song' ? 0.86 : 1)) } }
  // no holes: a cell without a point takes its neighbours'
  for (let n = 0; n < 2; n++) { const c = o.slice(); for (let a = 0; a < SY; a++) for (let b = 0; b < SA; b++) if (!c[a * SA + b]) o[a * SA + b] = max(c[a * SA + (b + 1) % SA], c[a * SA + (b + SA - 1) % SA]) }
  shells.set(who, o); return o
}
function shellAt(o: Float32Array, H: number, p: Vector3) { const y = p.y / H * SY - 0.5, a = Math.floor(y), f = y - a, b = (Math.atan2(p.x, p.z) / (2 * PI) + 1) * SA - 0.5, c = Math.floor(b), g = b - c, at = (i: number, j: number) => (i < 0 || i >= SY ? 0 : o[i * SA + ((j % SA) + SA) % SA]); return lerp(lerp(at(a, c), at(a, c + 1), g), lerp(at(a + 1, c), at(a + 1, c + 1), g), f) }

export class Actor {
  /** x, z on the page; y above it. yaw 0 looks at the reader. */
  pos = new Vector3(); yaw = 0; roll = 0; pitch = 0
  root = new Group(); tilt = new Group(); squash = new Group(); headG = new Group(); def: Def; u = bodyUniforms(); H: number
  speed = 0; grounded = true; look: Vector3 | null = null; pose: Pose = 'none'; dance = 0; asleep = false; float = 0
  /** Where the hands must be, in the character's own space. */
  hands: [Vector3 | null, Vector3 | null] = [null, null]
  neck = new Vector3(); fat = 0; fatHead = 0; shake = 0; tremble = 0; hopping = 0; private lift = 0; private vy = 0
  /** Not one of the actors on a page: may turn as it likes. */
  free = false
  /** 0 round … 1 a sheet of paper. */
  flat = 0; private flatS = new Spring(0, 180, 12)
  /** Voice level 0…1, set by whoever plays the voice. */
  voice = 0
  parts: Record<string, Mesh[]> = {}; private bag = new Group(); private shell: Float32Array; private front = 0
  private eyes: Mesh<SphereGeometry, ShaderMaterial>[] = []; private brows: Mesh[] = []; private ears: Mesh[][] = []; private jaw: Mesh[] = []; private mouth?: ShaderMaterial; private browAt: Vector3[] = []
  private skin = new Color(); private limb!: { uP: { value: Vector3[] }; uRad: { value: Vector4 }; uFoot: { value: Vector2 }; uFlash: { value: number } }; private limbs2: Mesh[] = []
  private f: Face = [...FACES.calm] as Face; private want: FaceName = 'calm'; private base: FaceName = 'calm'; private faceT = 0; private blink = rand(1, 4); private blinkV = 0
  private ph = rand(6); sq = new Spring(1, 190, 11); private lx = new Spring(0, 90, 9); private lz = new Spring(0, 90, 9); private hy = new Spring(0, 90, 13); private hx = new Spring(0, 90, 13); private hz = new Spring(0, 80, 9)
  private ear = new Spring(0, 120, 7); private tail = new Spring(0, 60, 5); private jx = new Spring(0, 220, 9); private jy = new Spring(0, 260, 9); private op = new Spring(0, 260, 18)
  private hand = [V(), V()]; private foot = [V(), V()]; private t = rand(10); private sac = new Vector2(); private sacT = 0; private px = 0; private pyaw = 0
  constructor(public who: string, public scale = 0.4) {
    const d = this.def = model(who); this.H = d.height; const u = this.u, neck = d.neck ?? [0, 0, 0]
    this.root.add(this.tilt); this.tilt.add(this.squash); this.root.scale.setScalar(scale)
    u.uNeck.value.fromArray(neck); u.uInk.value = rgb(d.ink); u.uTop.value = d.height; this.headG.position.fromArray(neck); this.squash.add(this.headG)
    for (const p of d.parts) {
      if (p.name === 'mouth') { this.mouth = mouthMat(u); this.mouth.uniforms.uAsp.value = p.wd! / p.ht!; const x = new Mesh(p.geo, this.mouth); x.frustumCulled = false; x.renderOrder = 3; this.squash.add(x); continue }
      if (p.name === 'bag') { for (const outline of [false, true]) { const x = new Mesh(p.geo, bodyMat(u, { rigid: true, outline })); x.frustumCulled = false; if (!outline) casts(x); this.bag.add(x) } this.tilt.add(this.bag); continue }
      const rigid = p.name !== 'body' && p.on !== 'body' && p.at.some((v) => v), m = bodyMat(u, { rigid, gloss: p.gloss }), o = bodyMat(u, { rigid, outline: true })
      const add = (geo: typeof p.geo, sx: number) => [m, o].map((k, i) => { const x = new Mesh(geo, k); x.frustumCulled = false; if (!i) casts(x); if (rigid) { x.position.set(p.at[0] * sx - neck[0], p.at[1] - neck[1], p.at[2] - neck[2]); this.headG.add(x) } else this.squash.add(x); if (p.wear) x.visible = false; return x })
      if (p.name === 'earL') { this.ears.push(add(p.geo, 1), add(mirrored(p.geo), -1)); this.parts.ears = this.ears.flat() } else { const a = add(p.geo, 1); this.parts[p.name] = a; if (p.name === 'jaw') this.jaw = a }
    }
    this.skin = rgb(d.limb).multiplyScalar(0.92)
    d.eyes?.forEach((e, i) => {
      const m = new Mesh(EYE, eyeMat(u.uFlap)); m.position.set(e[0] - neck[0], e[1] - neck[1], e[2] - neck[2]); m.scale.set(e[3], e[3] * 1.08, e[3] * 0.62); m.rotation.y = (i ? -1 : 1) * (d.flat ? 0 : who === 'butcher' ? 0.1 : 0.2); m.rotation.x = -0.06; casts(m)
      m.material.uniforms.uSkin.value = this.skin.clone(); m.material.uniforms.uInk.value = u.uInk.value; this.headG.add(m); this.eyes.push(m)
      const b = new Mesh(new CapsuleGeometry(max(0.009, d.brow[3] * 0.16), d.brow[3], 3, 6).rotateZ(PI / 2), flatMat(d.ink, { flap: u.uFlap })), at = new Vector3((i ? -1 : 1) * d.brow[0], d.brow[1] - neck[1], d.brow[2] - neck[2] + 0.02); this.browAt.push(at); b.position.copy(at); this.headG.add(b); this.brows.push(b)
    })
    if (!d.none) {
      this.limb = { uP: { value: Array.from({ length: 16 }, V) }, uRad: { value: new Vector4(d.r[0], d.r[0] * 0.92, d.r[1], d.r[1] * 0.9) }, uFoot: { value: new Vector2() }, uFlash: u.uFlash }
      const lu = { ...u, ...this.limb, uLimb: { value: rgb(d.cuff ?? d.limb) }, uSleeve: { value: rgb(d.sleeve ?? d.limb) }, uLeg: { value: rgb(d.pants ?? d.limb) }, uHandC: { value: rgb(d.hand) }, uFootC: { value: rgb(d.foot) } }
      const lg = limbGeometry(d.kind, !!d.noLegs); for (const o of [false, true]) { const m = new Mesh(lg, limbMat(o, lu)); m.frustumCulled = false; if (!o) casts(m); this.tilt.add(m); this.limbs2.push(m) }
      this.settle()
    }
    this.shell = shellOf(who, d); this.root.traverse((o) => { o.userData.actor = this })
  }
  wear(part: string, on = true) { for (const m of this.parts[part] ?? []) m.visible = on; return this }
  /** Shows a face for a while, then goes back to the mood. */
  face(n: FaceName, secs = 1.2) { this.want = n; this.faceT = secs; return this }
  mood(n: FaceName) { this.base = n; this.faceT = 0; return this }
  thump(v: number) { this.sq.v -= v; return this }
  jiggle(x: number, y: number) { this.jx.v += x; this.jy.v += y }
  hop(v = 1) { if (this.lift <= 0.001) { this.vy = 1.7 * v; this.sq.v += 3 } return this }
  flash(c: string, v = 0.7) { (this.u.uFlashC.value as Color).copy(rgb(c)); this.u.uFlash.value = v }
  /** Soy, tan: 0…1. */
  glaze(v: number, c = '#7a3410') { this.u.uGlaze.value = v; this.u.uGlazeC.value.copy(rgb(c)); return this }
  coat(kind: 'flour' | 'egg' | 'crumb' | 'none', v: number) { const C = { flour: '#fbf6ec', egg: '#ffc93a', crumb: '#f6bd62', none: '#ffffff' }; this.u.uCoatC.value.copy(rgb(C[kind])); this.u.uCoat.value.set(kind === 'none' ? 0 : v, kind === 'crumb' ? 1 : 0); return this }
  /** Hand i (0 = on the reader's right) goes to a place in the world; null lets go. */
  reach(i: 0 | 1, at: Vector3 | null) { this.hands[i] = at ? this.tilt.worldToLocal((this.hands[i] ?? V()).copy(at)) : null }
  handAt(i: 0 | 1, o = V()) { return this.tilt.localToWorld(o.copy(this.hand[i])) }
  world(x: number, y: number, z: number, o = V()) { return this.tilt.localToWorld(o.set(x, y, z)) }
  mouthWorld(o = V()) { const m = this.def.mouthAt, n = this.def.neck; return this.headG.localToWorld(o.set(m[0] - n[0], m[1] - n[1], m[2] - n[2])) }
  topWorld(o = V()) { return this.tilt.localToWorld(o.set(0, this.H, 0)) }

  update(dt: number) {
    const d = this.def, t = this.t += dt, sp = this.speed / (this.scale / 0.4), run = clamp(sp / 1.3), u = this.u
    // people in a picture book play to the reader: three quarters while they walk, nearly front when they stand
    const most = this.flat > 0.5 ? 0 : this.speed > 0.03 ? 1.1 : 0.5; this.front = this.free ? this.yaw : damp(this.front, clamp(wrapA(this.yaw), -most, most), 12, dt); this.root.rotation.set(this.pitch, this.front, this.roll)
    if (this.vy || this.lift > 0) { this.vy -= 9.5 * dt; this.lift += this.vy * dt; if (this.lift <= 0) { this.lift = 0; this.sq.v -= abs(this.vy) * 3.2; this.vy = 0 } }
    const air = this.lift > 0.01 || !this.grounded
    // ── stride
    const go = clamp(sp / 0.18); this.ph += dt * (!air && sp > 0.03 ? max(sp * 14, 7) : 0); const bob = air ? 0 : abs(sin(this.ph)) * 0.05 * go
    const dn = this.dance ? sin(t * 8.4) : 0
    // ── springs
    const s = this.sq.to(1 + (this.dance ? 0.07 * dn : 0) + (this.asleep ? 0.03 * sin(t * 2) - 0.03 : 0.012 * sin(t * 3.1)), dt), sy = clamp(s, 0.45, 1.5), sx = 1 / sqrt(sy), fl = this.flatS.to(this.flat, dt)
    this.squash.scale.set(sx, sy, sx); const acc = (this.speed - this.px) / max(dt, 0.004); this.px = this.speed; const turn = wrapA(this.front - this.pyaw) / max(dt, 0.004); this.pyaw = this.front
    this.lx.to(clamp(acc * 0.01 + run * 0.14, -0.4, 0.4), dt); this.lz.to(clamp(-turn * 0.02, -0.3, 0.3) + sin(this.ph) * 0.08 * go + (this.dance ? 0.14 * sin(t * 4.2) : 0) + (this.tremble ? sin(t * 55) * 0.02 * this.tremble : 0), dt)
    this.squash.rotation.set(this.lx.x, this.dance ? 0.3 * sin(t * 4.2) : 0, this.lz.x); this.squash.position.y = bob + (this.dance ? 0.05 * abs(dn) : 0)
    this.tilt.position.y = this.lift / this.scale * 0.4 + this.float; this.tilt.scale.set(1 + fl * 0.12, 1 + fl * 0.04, max(0.1, 1 - fl)); u.uFlap.value.x = clamp(fl) * 0.007 * (1 + this.shake * 4)
    this.jx.to(0, dt); this.jy.to(0, dt); u.uJig.value.set(clamp(this.jx.x, -0.12, 0.12), clamp(this.jy.x, -0.12, 0.12), 0)
    u.uFat.value.x = damp(u.uFat.value.x, this.fat, 9, dt); u.uFat.value.y = damp(u.uFat.value.y, this.fatHead, 9, dt); u.uFlash.value = max(0, u.uFlash.value - dt * 3)
    // ── head looks where it wants
    let yaw = 0, pit = 0; const neck = d.neck ?? [0, 0, 0]
    if (this.look && !this.asleep) { this.root.worldToLocal(t1.copy(this.look)); const fy = d.eyes?.[0][1] ?? 0.5, a = Math.atan2(t1.x, t1.z); yaw = clamp(a, -1.05, 1.05); if (abs(a) > 2.4) yaw *= 0.3; if (!this.free) yaw = this.flat > 0.5 ? 0 : clamp(yaw, -0.84 - this.front, 0.84 - this.front); pit = clamp(-Math.atan2(t1.y - fy, Math.hypot(t1.x, t1.z) + 0.2), -0.55, 0.5) }
    if (this.asleep) pit = 0.25 + 0.04 * sin(t * 2)
    this.hy.to(yaw * 0.85 + this.neck.y, dt); this.hx.to(pit * 0.7 + this.neck.x - this.lx.x * 0.7, dt); this.hz.to(this.neck.z - this.lz.x * 0.6 + (this.asleep ? 0.2 : 0) + sin(t * 0.7 + this.H) * 0.03, dt)
    const sk = this.shake > 0 ? sin(t * 60) * 0.12 * this.shake : 0; this.shake = max(0, this.shake - dt * 1.6)
    u.uHead.value.set(this.hx.x, this.hy.x + sk, this.hz.x); const hr = u.uHead.value, a = hr.length(); this.headG.quaternion.setFromAxisAngle(t2.copy(hr).multiplyScalar(a > 1e-4 ? 1 / a : 0), a)
    // ── ears and tail trail behind
    this.ear.to(clamp(-this.hy.v * 0.05 - this.lz.v * 0.05, -0.8, 0.8), dt); const er = this.sq.v * 0.06 + run * 0.35 * sin(this.ph * 2) + (air ? this.vy * 0.25 : 0)
    this.ears.forEach((m, i) => m.forEach((x) => { const k = i ? -1 : 1; x.rotation.set(0, -k * (0.2 + run * 0.4), k * clamp(-er, -0.9, 0.9) + this.ear.x * 0.6 + (this.asleep ? -k * 0.4 : 0)) }))
    this.tail.to(sin(this.ph) * 0.14 * go + sin(t * 2.3) * 0.05 + (this.dance ? 0.2 * dn : 0), dt); u.uTail.value.set(this.tail.x, run * 0.1 + 0.02 * sin(t * 3))
    // ── face
    this.faceT -= dt; const F = FACES[this.asleep ? 'asleep' : this.faceT > 0 ? this.want : this.base], fn = this.asleep ? 'asleep' : this.faceT > 0 ? this.want : this.base, k = 1 - exp(-16 * dt)
    for (let i = 0; i < 8; i++) this.f[i] += (F[i] - this.f[i]) * (i === 7 ? 1 : k)
    this.blink -= dt; if (this.blink < 0) { this.blink = rand(1.2, 4.5); this.blinkV = 1 } this.blinkV = max(0, this.blinkV - dt * 7)
    this.sacT -= dt; if (this.sacT < 0) { this.sacT = rand(0.4, 1.8); this.sac.set(rand(-0.3, 0.3), rand(-0.2, 0.2)) }
    let ex = this.sac.x, ey = this.sac.y; if (this.look && d.eyes) { this.headG.worldToLocal(t1.copy(this.look)); t1.y -= d.eyes[0][1] - neck[1]; const l = t1.length() + 0.01; ex = clamp(t1.x / l * 1.4, -0.85, 0.85) + this.sac.x * 0.15; ey = clamp(t1.y / l * 1.4, -0.75, 0.75) }
    this.eyes.forEach((m, i) => {
      const U = m.material.uniforms, sgn = i ? -1 : 1, v = U.uLook.value as Vector2; v.set(damp(v.x, ex, 18, dt), damp(v.y, ey, 18, dt)); U.uPupil.value = this.f[2] * (i ? 0.94 : 1.04)
      const lid = lerp(this.f[0], -1.3, max(this.blinkV > 0.5 ? 1 : this.blinkV * 2, 0)); (U.uLid.value as Vector4).set(lid, -this.f[1] * sgn, -1.4 + (this.f[5] > 0.8 ? 0.35 : 0), 0); U.uSwirl.value = fn === 'dizzy' ? 1 : fn === 'love' ? 2 : 0; U.uShut.value = fn === 'bliss' ? 1 : fn === 'asleep' || (this.blinkV > 0.15 && fn !== 'love' && fn !== 'dizzy') ? -1 : 0
      const E = d.eyes![i], g = this.u.uFat.value.y, e = E[3] * (this.f[0] > 1.45 ? 1.2 : 1) * (1 + g * 2); m.scale.set(e, e * 1.08, e * 0.62); m.position.set(E[0] * (1 + g * 3) - neck[0], E[1] - neck[1] + g * 0.35, E[2] - neck[2] + g * 0.92); (U.uSkin.value as Color).copy(this.skin).lerp(tmpC.copy(this.skin).multiply(u.uGlazeC.value).multiplyScalar(2), min(1, u.uGlaze.value * 1.6) * 0.86).lerp(u.uCoatC.value, clamp(u.uCoat.value.x * 1.3))
      const b = this.brows[i], A = this.browAt[i], q = 1 + this.u.uFat.value.y * 2; b.position.set(A.x * q, A.y + this.f[3] * 0.045 + g * 0.6, A.z + g * 0.9); b.rotation.set(0, sgn * 0.3, -this.f[4] * sgn)
    })
    const op = this.op.to(max(this.f[6] * (this.voice > 0.02 ? 0.3 : 1), this.voice * 1.15), dt)
    if (this.mouth) (this.mouth.uniforms.uMouth.value as Vector4).set(this.f[5], clamp(op), 0.62 + 0.3 * abs(this.f[5]) - (this.f[6] > 0.35 && abs(this.f[5]) < 0.3 ? 0.35 : 0), this.f[7])
    for (const j of this.jaw) j.rotation.x = clamp(op, -0.05, 1.1) * 0.62
    if (this.limb) this.limbsMove(dt, go, run, air)
  }
  /** Moves a point that is inside the body (or the head) to the skin, r away from it. */
  private outside(p: Vector3, r: number) {
    const q = t4.copy(p), S = this.squash; q.y -= S.position.y; q.applyQuaternion(qi.copy(S.quaternion).invert()).divide(S.scale); const nk = this.def.neck, w = clamp((q.y - nk[1] + 0.08) / 0.2), H = this.u.uHead.value, l = H.length() * w
    if (l > 1e-4) q.sub(nv.fromArray(nk)).applyAxisAngle(ax.copy(H).normalize(), -l).add(nv)
    const R0 = shellAt(this.shell, this.H, q); if (R0 <= 0) return; const R = R0 + (w > 0.5 ? this.u.uFat.value.y : this.u.uFat.value.x) + r, d = Math.hypot(q.x, q.z); if (d >= R) return
    if (d < 1e-3) q.z = R; else { q.x *= R / d; q.z *= R / d }
    if (l > 1e-4) q.sub(nv).applyAxisAngle(ax, l).add(nv); q.multiply(S.scale).applyQuaternion(S.quaternion); q.y += S.position.y; p.copy(q)
  }
  private limbsMove(dt: number, go: number, run: number, air: boolean) {
    const d = this.def, P = this.limb.uP.value, t = this.t, sqy = this.squash.scale.y, wide = this.squash.scale.x * (1 + this.u.uFat.value.x * 1.7)
    for (let i = 0; i < 2; i++) {
      const k = i ? -1 : 1, ph = this.ph + (i ? PI : 0), sh = P[i * 4].set(d.arm[0] * k * wide, d.arm[1] * sqy, d.arm[2]).applyEuler(this.squash.rotation); sh.y += this.squash.position.y
      const H = this.hand[i], own = this.hands[i], m = d.mouthAt, w = d.kind === 'wing'
      if (own) t3.copy(own)
      else if (air) t3.set(sh.x + k * (0.2 + 0.05 * sin(t * 23 + i * 2)), sh.y + 0.2 + 0.1 * sin(t * 19 + i * 3), sh.z + 0.06)
      else switch (this.pose) {
        case 'wave': if (!i) t3.set(sh.x + 0.2 + 0.09 * sin(t * 13), sh.y + 0.32, sh.z + 0.08); else t3.set(sh.x - 0.09, sh.y - 0.2, sh.z + 0.05); break
        case 'cheer': case 'up': t3.set(sh.x + k * (0.16 + 0.03 * sin(t * 9 + i)), sh.y + 0.36 + (this.pose === 'up' ? 0 : 0.07 * abs(sin(t * 9))), sh.z + 0.03); break
        case 'panic': t3.set(sh.x + k * (0.2 + 0.08 * sin(t * 26 + i * 2)), sh.y + 0.22 + 0.13 * sin(t * 21 + i * 3), sh.z + 0.1); break
        case 'hips': t3.set(sh.x * 0.94 + k * 0.02, sh.y - 0.2, sh.z + 0.07); break
        case 'pray': t3.set(k * 0.035, sh.y - 0.02 + 0.012 * sin(t * 5), sh.z + 0.24 + abs(m[2]) * 0.25); break
        case 'chin': if (!i) t3.set(m[0] + 0.06, m[1] - 0.1, m[2] + 0.02); else t3.set(0.05, sh.y - 0.12, sh.z + 0.2); break
        case 'point': if (!i) t3.set(sh.x + 0.32, sh.y + 0.12 + 0.02 * sin(t * 6), sh.z + 0.12); else t3.set(sh.x * 0.94, sh.y - 0.2, sh.z + 0.07); break
        case 'hold': t3.set(k * 0.12, sh.y - 0.03, sh.z + 0.28); break
        case 'reach': t3.set(k * 0.1, sh.y + 0.06 + 0.02 * sin(t * 8 + i), sh.z + 0.34); break
        case 'spread': t3.set(sh.x + k * 0.32, sh.y + 0.06 + 0.02 * sin(t * 4 + i), sh.z + 0.08); break
        case 'relax': t3.set(k * 0.12, m[1] + 0.22, -0.12); break
        case 'cover': t3.set(k * 0.13, (d.eyes?.[0][1] ?? 0.8) - 0.02, (d.eyes?.[0][2] ?? 0.2) + 0.1); break
        case 'scrub': t3.set(k * 0.14 + 0.03 * sin(t * 15), sh.y - 0.06 + 0.1 * sin(t * 15 + i * PI), sh.z + 0.22); break
        default: if (this.dance) t3.set(sh.x + k * 0.17, sh.y + (sin(t * 4.2 + i * PI) > 0 ? 0.28 : -0.08), sh.z + 0.12)
          else t3.set(sh.x + k * ((w ? 0.05 : 0.07) + run * 0.07), sh.y - 0.2 + 0.12 * run + 0.02 * sin(t * 2 + i), sh.z + 0.05 - sin(ph) * (0.1 + 0.13 * run) * go)
      }
      H.lerp(t3, 1 - exp(-(own ? 30 : 17) * dt)); const h = P[i * 4 + 3].copy(H)
      const len = t1.subVectors(h, sh).length(), sag = max(0, 0.34 - len) * 0.7 + 0.03; P[i * 4 + 1].copy(sh).lerp(h, 0.33); P[i * 4 + 1].x += k * sag * 0.9; P[i * 4 + 1].y -= sag * 0.35; P[i * 4 + 2].copy(sh).lerp(h, 0.7); P[i * 4 + 2].x += k * sag * 0.7; P[i * 4 + 2].y -= sag * 0.5
      this.outside(h, 0.045); const a = P[i * 4 + 1], b = P[i * 4 + 2]
      for (let n = 0; n < 3; n++) for (const q of [0.35, 0.55, 0.75, 0.9]) { const s = 1 - q, wa = 3 * s * s * q, wb = 3 * s * q * q; t2.set(0, 0, 0).addScaledVector(sh, s * s * s).addScaledVector(a, wa).addScaledVector(b, wb).addScaledVector(h, q * q * q); t1.copy(t2); this.outside(t1, d.r[0] * 0.9); t1.sub(t2).multiplyScalar(1 / (wa * wa + wb * wb)); a.addScaledVector(t1, wa); b.addScaledVector(t1, wb) }
      if (!i && this.bag.children.length) { this.bag.position.copy(h); this.bag.rotation.set(0, 0.5, 0.1 * sin(t * 3) + this.lz.x) }
      if (d.noLegs) continue
      const L = 8 + i * 4, hip = P[L].set(d.leg[0] * k, d.leg[1] * sqy, d.leg[2]).applyEuler(this.squash.rotation); hip.y += this.squash.position.y
      const F = this.foot[i], st = 0.1 + run * 0.13
      if (air) t3.set(hip.x + k * 0.05, hip.y - d.leg[1] * 0.75 + 0.05 * sin(t * 17 + i * 2), hip.z + 0.12 * sin(t * 20 + i * PI))
      else { const c = sin(ph), up = max(0, cos(ph)); t3.set(d.leg[0] * k * (1.05 + (this.dance ? 0.25 : 0)), up * (0.06 + run * 0.1) * go + (this.dance ? max(0, sin(t * 8.4 + i * PI)) * 0.08 : 0), d.leg[2] + c * st * go + (i ? -0.02 : 0.02)) }
      F.lerp(t3, 1 - exp(-(go > 0.1 || air ? 40 : 12) * dt)); P[L + 3].copy(F); const kn = 0.03
      P[L + 1].copy(hip).lerp(F, 0.35); P[L + 1].x += k * kn; P[L + 1].z += 0.07; P[L + 2].copy(hip).lerp(F, 0.75); P[L + 2].x += k * kn * 0.6; P[L + 2].z += 0.02
      const pitch = air ? 0.7 : max(0, cos(ph)) * 0.55 * go - max(0, sin(ph)) * 0.25 * go; if (i) this.limb.uFoot.value.y = pitch; else this.limb.uFoot.value.x = pitch
    }
  }
  /** Limbs away while the body lies in something. */
  limbs(on: boolean) { for (const m of this.limbs2) m.visible = on }
  settle() { const d = this.def; for (let i = 0; i < 2; i++) { this.hand[i].set((i ? -1 : 1) * (d.arm[0] + 0.07), d.arm[1] - 0.2, 0.05); this.foot[i].set((i ? -1 : 1) * d.leg[0], 0, d.leg[2]) } }
}
