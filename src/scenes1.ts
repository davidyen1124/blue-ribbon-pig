// Pages 0 to 6. Every scene has two parts: what stands on the page, and what happens there.
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, Mesh, PlaneGeometry, Vector3 } from 'three'
import type { Actor } from './actor'
import { TOP } from './book'
import type { Co } from './co'
import { letter } from './letters'
import { casts, flatMat, useFan } from './look'
import { S } from './sound'
import { X, type Stage } from './stage'
import { clamp, damp, lerp, pick, rand, Spring, ss } from './util'
const { sin, cos, PI, abs, max, min } = Math
export interface Scene { title?: string; /** Colours of the title: face, border. */ ink?: [string, string]; art: string[]; music: string; build(s: Stage): void }
const V = (x: number, y: number, z: number) => new Vector3(x, y, z), warm = (s: Stage, r: number, g: number, b: number) => s.tint.setRGB(r, g, b)
export const sky = (s: Stage, name: Parameters<Stage['card']>[0], x: number, y: number, z: number, w: number) => s.card(name, x, z, w, { dy: y })
/** Runs f every frame for a while; k goes 0 → 1. */
export function* during(s: Stage, secs: number, f: (k: number, dt: number) => void): Co { let t = 0, on = true; s.tick((dt) => { if (!on) return; t = min(1, t + dt / secs); f(t, dt); if (t >= 1) on = false }); yield () => !on }
const TAPE = '#ffd23a', INK = '#3a1a1c'
/** A tailor's tape as a ring, radius 1: a flat yellow band with marks. */
const band = () => {
  const g = new Group(), tube = (r: number, h: number, hex: string, side: 0 | 2 = 2) => new Mesh(new CylinderGeometry(r, r, h, 56, 1, true), flatMat(hex, { side })); g.add(casts(tube(1, 0.24, TAPE)), tube(0.99, 0.275, INK))
  const p: number[] = [], id: number[] = []; for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2, h = i % 5 ? 0.05 : 0.1, k = p.length / 3; for (const [d, y] of [[-0.012, 0.115], [0.012, 0.115], [0.012, 0.115 - h], [-0.012, 0.115 - h]]) p.push(sin(a + d) * 1.006, y, cos(a + d) * 1.006); id.push(k, k + 2, k + 1, k, k + 3, k + 2) } g.add(new Mesh(quads(p, id), flatMat(INK, { side: 2 }))); return g
}
const quads = (p: number[], id: number[]) => { const g = new BufferGeometry(), n = new Float32Array(p.length); for (let i = 2; i < n.length; i += 3) n[i] = 1; g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(n, 3)); g.setIndex(id); return g }
/** A tape pulled straight: runs from x = 0 to the right, len long and w high, a mark every step and a number every ten. show(x) = how much is out. */
export function ruler(len: number, w: number, step: number, first = 0) {
  useFan(null); const g = new Group(), bar = new PlaneGeometry(1, 1).translate(0.5, 0, 0), back = new Mesh(bar, flatMat(INK, { side: 2 })), front = new Mesh(bar, flatMat(TAPE, { side: 2 })), p: number[] = [], id: number[] = [], N = Math.floor(len / step), nums: { x: number; o: Group }[] = []; back.position.z = -0.002; casts(front)
  for (let i = 1; i < N; i++) { const x = i * step, h = w * (i % 10 ? (i % 5 ? 0.2 : 0.32) : 0.44), t = step * (i % 5 ? 0.09 : 0.15), k = p.length / 3; p.push(x - t, w * 0.5, 0.002, x + t, w * 0.5, 0.002, x + t, w * 0.5 - h, 0.002, x - t, w * 0.5 - h, 0.002); id.push(k, k + 2, k + 1, k, k + 3, k + 2); if (i % 10 === 0) { const o = new Group(), s = String(first + i); [...s].forEach((c, q) => { const l = letter('T', c, w * 0.46, '#c2202a', TAPE); l.position.x = (q - (s.length - 1) / 2) * w * 0.27; l.scale.z *= 0.06; o.add(l) }); o.position.set(x, -w * 0.45, 0.004); g.add(o); nums.push({ x, o }) } }
  const marks = new Mesh(quads(p, id), flatMat(INK, { side: 2 })); g.add(back, front, marks); g.traverse((m) => (m.frustumCulled = false))
  return { g, show(x: number) { x = clamp(x, 0.001, len); front.scale.set(x, w, 1); back.scale.set(x + w * 0.05, w * 1.1, 1); marks.geometry.setDrawRange(0, max(0, Math.floor(x / step) - 1) * 6); for (const n of nums) n.o.visible = n.x < x - w * 0.3 } }
}

/** The butcher's hand: it comes from behind the book, as big as a real hand. The tip of its fingers is at y above the page. */
export function hand(s: Stage, x: number, z: number, y = 0.4) {
  const g = s.prop('hand', x, z, 1.15, { ink: '#3a1d14' }); g.item.free = true; const home = 2.4, sp = new Spring(home, 60, 13), o = { g, y, x, z, down: false, wag: 0, at: V(x, y, z) }
  s.tick((dt, t) => { const h = sp.to(o.down ? o.y : home, dt); g.item.x = damp(g.item.x, o.x, 7, dt); g.item.z = damp(g.item.z, o.z, 7, dt); g.position.y = TOP + h; g.rotation.z = 0.05 * sin(t * 1.7) + 0.12 * sin(t * 14) * o.wag; g.visible = h < home - 0.05; o.at.set(g.item.x, TOP + h, g.item.z) }); return o
}
const pigCheer = (s: Stage, A: Actor[]) => { for (const a of A) { a.face('joy', 1.6); a.pose = 'cheer'; a.hop(rand(0.7, 1.1)) } S.play('piglets_cheer') }

// ───────── 0: the closed book
const cover: Scene = {
  art: [], music: 'cover', build(s) {
    warm(s, 1, 0.97, 0.92); const pig = s.actor('pai', 0.54, 0.02, { s: 0.42 }), it = s.of(pig); it.free = true; pig.limbs(false); pig.pitch = -1.36; const up = { v: 0 }, sn = new Spring(0, 90, 7); X.book.hole(0.5225, 0.012, 0.15)
    // lying on its back inside the book, only the snout gets out
    s.tick((dt, t) => { const h = sn.to(up.v, dt), tt = X.book.turn; pig.pos.set(0.5225 + 0.012 * sin(t * 2.1), -0.066 + h * 0.034 + 0.004 * sin(t * 11) * (h > 0.4 ? 1 : 0), 0.317 + 0.008 * cos(t * 1.7)); it.mount.visible = !tt || tt.t < 0.1 })
    s.peek = (v) => (up.v = v)
    s.shot = (o = {}) => X.cam.shot({ ...(X.book.turn ? {} : { pts: [[-0.03, 0, 0.45], [1.1, 0, 0.45], [-0.03, 0, -0.55], [1.1, 0, -0.55], [0.5, 0.26, 0.3], [0.5, 0.2, -0.5]], pitch: 0.72 }), top: 1, ...o }); s.shot()
    s.co.run((function* (): Co {
      const L = pig; yield 0.5; const out = X.ui.tag('打開', () => V(0.5225, 0.13, innerHeight > innerWidth * 1.18 ? 0.72 : 0.335), () => X.go(1), true); s.leave = () => { out(); S.play('cover_open') }
      for (let i = 0; ; i++) { up.v = 1; S.play('sniff', { v: 0.7 }); yield 0.8; if (S.ctx?.state === 'running' && i < 6) { yield s.say(['k0', 'k1', 'k2'][i % 3], L, { under: () => V(0.5225, 0.12, 0.145) }); yield 2.2 } else { yield 1.1; up.v = 0.2; yield 0.5; up.v = 1; S.play('snort', { v: 0.6 }); yield 2 } if (i % 2) { up.v = -0.6; yield 0.9 } }
    })())
  },
}
// ───────── 1: good names
const names: Scene = {
  title: '好名字', art: ['c-hills', 'c-sun', 'c-barn', 'c-fence', 'c-palm'], music: 'farm', build(s) {
    warm(s, 1.03, 1, 0.94); const sun = sky(s, 'sun', 0.55, 0.32, -0.475, 0.44); s.card('hills', 0, -0.45, 1.96); s.card('barn', -0.52, -0.33, 0.78); s.card('fence', 0.5, -0.31, 0.72); s.card('palm', 0.89, -0.37, 0.3)
    s.tick((_, t) => { sun.bend = 0.05 * sin(t * 1.3) })
    const P = s.actor('pai', -0.07, 0.1, { face: 'happy' }), xi = s.actor('xiang', -0.38, 0.03, { yaw: 0.2 }), go = s.actor('gong', 0.23, 0.05, { yaw: -0.15 }), so = s.actor('song', -0.7, 0.1, { yaw: 0.3 }), xu = s.actor('xue', 0.78, 0.09, { yaw: -0.25, face: 'flatly' }), M = s.actor('mama', 0.5, -0.12, { yaw: -0.2, face: 'worry' }), kids = [xi, go, so, xu]
    s.lines.set(P, ['x1', 'x2']).set(xi, ['x3', 'x14']).set(go, ['x4']).set(so, ['x5']).set(xu, ['x6']).set(M, ['x7'])
    const H = hand(s, 0, -0.02, 0.62), belt = band(); s.group.add(belt); belt.visible = false; const tape = s.prop('tape', 0, 0, 0.9); tape.item.free = true; s.tick(() => { tape.item.x = H.g.item.x; tape.item.z = H.g.item.z + 0.03; tape.position.y = H.g.position.y - 0.15; tape.visible = H.g.visible })
    s.par((function* (): Co {
      yield 0.35; yield s.say('n1a'); s.shot({ near: 1.3 }); P.hop(); P.pose = 'wave'; S.play('oink'); yield 0.25; yield s.say('p1a', P, { face: 'joy' }); P.pose = 'none'
      s.shot(); s.look(P, kids); yield s.say('n1b'); s.look(null)
      s.shot({ x: -0.27, near: 1.3 }); xi.hop(1.3); S.play('boing'); yield 0.3; yield s.say('s1a', xi, { face: 'joy', pose: 'up' })
      s.shot({ x: 0.27, near: 1.3 }); go.hop(0.9); go.thump(-3); S.play('boing'); yield 0.3; yield s.say('o1a', go, { face: 'joy', pose: 'spread' })
      s.shot({ x: -0.7, near: 1.3 }); so.pose = 'cover'; X.fx.feathers(s.at(-0.7, 0.3, 0.12), 7, '#d8943c'); yield 0.3; yield s.say('f1a', so, { face: 'worry' }); so.pose = 'none'
      s.shot({ x: 0.7, near: 1.3 }); yield 0.7; yield s.say('k1a', xu, { face: 'flatly' }); yield 0.45
      s.shot(); yield s.say('n1c'); s.par(s.say('n1d')); yield 1.2; H.down = true; S.play('whoosh'); s.look(V(0, 0.8, -0.1), [P, ...kids, M]); s.all('o', 2); yield 1.6
      yield s.tag('量腰圍', { at: () => V(0, 0.55, 0) })
      for (const a of [xi, P, go]) { H.x = a.pos.x; H.y = 0.12 + a.H * 0.4; yield 0.32; S.play('tape_out', { x: a.pos.x }); belt.visible = true; const w = a.def.arm[0] * 0.4 + 0.05, y = TOP + a.H * 0.4 * 0.42; a.face('strain', 0.6); a.pose = 'up'; yield during(s, 0.26, (k) => { belt.position.set(a.pos.x, y, a.pos.z); belt.scale.setScalar(lerp(w * 1.7, w * 0.93, k * k)) }); a.thump(3); a.jiggle(1.5, 1.5); S.play('stretch', { v: 0.6 }); yield 0.22; belt.visible = false; S.play('tape_snap', { x: a.pos.x }); a.fat = 0.05; a.hop(0.7); a.pose = 'none' }
      H.down = false; s.shot({ x: -0.05, near: 1.3 }); yield s.say('s1b', xi, { face: 'joy', pose: 'cheer' }); pigCheer(s, [P, ...kids]); xu.face('flatly', 2); X.fx.stars(s.at(0, 0.5, 0.05), 9); yield 0.9; for (const a of s.actors) a.pose = 'none'
      s.shot({ x: 0.36, near: 1.3 }); M.pose = 'hips'; yield s.say('m1', M, { face: 'worry' }); s.shot(); s.look(null)
      for (const a of s.actors) a.mood('calm'); yield s.say('n1e'); s.look(X.cam.pos); s.all('shock', 3); S.play('piglet_squeal', { v: 0.6 }); M.face('worry', 3)
    })())
  },
}
// ───────── 2: the grand hotel
const hotel: Scene = {
  title: '大飯店', ink: ['#ffcf2e', '#4a1016'], art: ['c-hotel', 'c-plant'], music: 'party', build(s) {
    warm(s, 1.04, 0.98, 0.9); s.card('hotel', 0, -0.44, 1.5); s.card('plant', -0.82, -0.28, 0.32); s.card('plant', 0.82, -0.28, 0.32, { flip: true })
    s.prop('table', 0, -0.05, 0.62); const top = 0.378 * 0.62, pl = s.prop('platter', 0, -0.05, 0.46, { y: top }), A = s.actor('agong', 0, -0.05, { s: 0.38, face: 'smug' }); A.pos.y = top + 0.03; const lid = s.prop('cloche', 0, -0.05, 0.54, { y: top + 0.03 }); void pl
    const P = s.actor('pai', -0.52, 0.1, { yaw: 0.4 }), M = s.actor('mama', 0.56, 0.05, { yaw: -0.4 }); s.lines.set(P, ['x2']).set(M, ['x7']).set(A, ['x13']); A.root.visible = false
    const fly = { on: false, v: 0, y: top + 0.03, r: 0 }; s.tick((dt, t) => { if (fly.on) { fly.v -= 5 * dt; fly.y += fly.v * dt; fly.r += dt * 5; lid.position.x += dt * 0.75; if (fly.y < -0.4) lid.visible = false } else fly.r = s.live > 0 ? 0.05 * max(0, sin(t * 2.6)) * sin(t * 47) : 0; lid.position.y = fly.y; lid.rotation.z = fly.on ? -fly.r : fly.r })
    s.glowAt.set(0, 0.9, 0.2, 1.4)
    s.par((function* (): Co {
      yield 0.3; s.look(A, [P, M]); yield s.say('n2a'); s.shot({ near: 1.3 }); yield s.say('n2b'); S.play('cutlery', { v: 0.7 })
      yield s.tag('掀開', { at: () => V(0, TOP + top + 0.46, -0.05), big: true })
      A.root.visible = true; fly.on = true; fly.v = 2.7; S.play('cloche_open'); S.play('angels', { v: 0.8 }); X.cam.shake(0.4); s.glow.setRGB(0.7, 0.5, 0.15); for (let i = 0; i < 3; i++) X.fx.puff(s.at(0, top + 0.12, 0), 8, 0.06, '#ffffff', 0.55, 1.2, 0.5); A.face('smug', 9); P.face('love', 3); P.pose = 'pray'; M.face('shock', 2.2); X.fx.stars(s.at(0, 0.5, 0), 12); yield 1.2
      yield s.say('p2a', P, { face: 'joy', pose: 'point' }); s.shot({ near: 1.3 })
      s.par(s.say('n2c')); yield 2.32; for (let i = 0; i < 5; i++) { const st = s.prop('star', -0.3 + i * 0.15, -0.16, 0.34, { y: 0.6 - abs(i - 2) * 0.03 }), sp = new Spring(0, 260, 11); st.scale.setScalar(0.001); if (i === 4) st.rotation.z = -0.5; s.tick((dt, t) => { const k = sp.to(1, dt); st.scale.setScalar(max(0.001, k * (i === 4 ? 0.27 : 0.36))); st.rotation.y = 0.35 * sin(t * 2 + i) }); S.play('star_ding_' + (i + 1), { v: i === 4 ? 0.75 : 0.45 }); yield 0.24 } A.hop(0.3); yield () => !S_talking(s); yield 1.1
      yield s.say('m2a', M, { face: 'flatly', pose: 'hips' }); s.shot({ x: -0.1, near: 1.3 }); s.look(M, [P]); P.hop(1.1); yield s.say('p2b', P, { face: 'joy', pose: 'up' }); S.play('sparkle'); yield 0.3; s.look(P, [M]); yield s.say('m2b', M, { face: 'flatly' }); P.face('happy', 4); s.shot()
    })())
  },
}
/** The narrator is still on the same sentence. */
const S_talking = (_: Stage) => X.t < X.sayEnd
// ───────── 3: the first egg
const egg: Scene = {
  title: '第一顆蛋', art: ['c-kitchen', 'c-fridge'], music: 'home', build(s) {
    warm(s, 1, 1, 0.95); s.card('kitchen', 0.08, -0.45, 1.66); s.card('fridge', -0.82, -0.34, 0.34)
    const stv = s.prop('stove', 0.02, -0.07, 0.62), top = 0.3 * 0.62, pan = s.prop('pan', 0.02, -0.07, 0.6, { y: top, yaw: -PI * 0.91 }); void stv; const P = s.actor('pai', -0.62, 0.12, { yaw: 0.45, face: 'happy' }), Hn = s.actor('hen', 1.25, 0.1, { yaw: -1.2, face: 'worry' }), hi = s.of(Hn), E = s.actor('fried', 0.02, -0.07, { s: 0.43, face: 'bliss' }); hi.later(); const eg = s.prop('egg', 0.42, 0.12, 0.42); let cook = true; const grip = V(0, 0, 0); E.pos.y = top + 0.035; s.of(E).later(); s.lines.set(P, ['x1', 'x2']).set(Hn, ['x8']).set(E, ['x12'])
    const sh = [0, 1].map((i) => { const q = s.prop('shell', 0.02, -0.07, 0.42); q.visible = false; q.rotation.z = i ? PI : 0; return q }), flip = { t: 1, h: 0.4, n: 1 }; let siz = 0
    s.tick((dt, t) => { flip.t = min(1, flip.t + dt / 0.72); const k = flip.t; pan.rotation.x = k < 1 ? -0.5 * sin(PI * min(1, k * 3)) : 0; P.reach(0, cook && X.stage === s ? pan.localToWorld(grip.set(0.76, 0.14, 0)) : null); E.pos.y = top + 0.035 + 4 * flip.h * k * (1 - k); E.pitch = k < 1 ? k * PI * 2 * flip.n : 0; if (s.of(E).up && rand() < dt * 9) X.fx.steam(s.at(rand(-0.1, 0.14), top + 0.05, -0.07), 0.018); siz = s.of(E).up && X.stage === s ? (k < 1 ? 0.15 : 0.5) : 0; void t })
    s.leave = () => { cook = false; S.loop('sizzle_loop', 0) }
    const toss = function* (h: number, n: number): Co { flip.t = 0; flip.h = h; flip.n = n; S.play('egg_flip'); S.loop('sizzle_loop', 0.12); P.thump(2); yield 0.74; S.play('egg_land', { v: 0.8 }); S.play('pan_clang', { v: 0.35 }); E.thump(6); X.fx.drops(s.at(0.02, top + 0.06, -0.07), 7, '#ffd23a', 0.009, 0.7); X.cam.shake(0.25); S.loop('sizzle_loop', 0.5) }
    s.par((function* (): Co {
      yield 0.3; yield s.say('n3a'); s.shot({ near: 1.3 }); yield s.say('p3a', P, { face: 'joy', pose: 'up' })
      yield s.tag('打蛋', { at: eg, dy: 0.17 })
      const e0 = V(0.42, 0, 0.12); yield during(s, 0.5, (k) => { eg.item.x = lerp(e0.x, 0.02, k); eg.item.z = lerp(e0.z, -0.07, k); eg.position.y = 4 * 0.5 * k * (1 - k) + top * k + 0.12 * k; eg.rotation.z = k * 6 }); S.play('egg_crack'); eg.visible = false; s.boom('啪！', 0.02, top + 0.35, 0.05, 0.17); X.cam.shake(0.3)
      s.of(E).pop(); E.mood('asleep'); S.play('egg_land'); siz = 1; S.loop('sizzle_loop', 0.5); X.fx.drops(s.at(0.02, top + 0.1, -0.05), 10, '#ffe9a0', 0.01, 0.8); s.par(during(s, 0.9, (k) => sh.forEach((q, i) => { q.visible = k < 0.98; q.position.set((i ? 1 : -1) * k * 0.5, top + 0.1 + 1.2 * k * (1 - k) - k * 0.2, k * 0.2); q.rotation.z += (i ? 1 : -1) * 0.2 }))); yield 0.7
      yield s.tag('甩鍋', { at: () => V(-0.34, TOP + top + 0.2, 0.02) }); yield toss(0.42, 1); P.face('joy', 2); yield s.tag('再甩', { at: () => V(-0.34, TOP + top + 0.2, 0.02), auto: 5 }); s.shot({ near: 1.3 }); yield toss(0.78, 3); P.pose = 'cheer'; X.fx.stars(s.at(-0.4, 0.45, 0.1), 6); yield s.say('n3b'); P.pose = 'none'
      s.shot({ x: 0.1, near: 1.3 }); hi.up = true; Hn.pos.x = 0.98; S.play('cluck'); yield s.walk(Hn, 0.5, 0.12, 0.42); Hn.yaw = -0.7; s.look(P, [Hn]); s.look(Hn, [P]); P.face('happy', 1); yield s.say('h3a', Hn, { face: 'worry', pose: 'pray' })
      E.mood('innocent'); s.look(Hn, [E]); S.play('chirp'); s.shot({ x: 0.06, near: 1.3 }); yield 0.5; yield s.say('e3', E, { face: 'innocent' })
      s.shot({ x: 0.05, near: 1.3 }); S.song(''); s.look(E, [Hn, P]); Hn.mood('shock'); P.mood('worry'); cook = false; S.loop('sizzle_loop', 0.18); S.loop('crickets_loop', 0.22); yield 1.8; S.loop('crickets_loop', 0); s.look(X.cam.pos, [P]); yield s.say('p3b', P, { face: 'worry', pose: 'chin' })
      Hn.mood('rage'); S.play('hen_scream'); S.song('chase'); s.look(P, [Hn]); Hn.hop(1.4); X.fx.feathers(s.at(0.5, 0.35, 0.12), 14); X.cam.shake(0.7); s.par(s.say('h3b', Hn, { face: 'rage', pose: 'panic', shout: true })); yield 0.7; s.shot(); P.mood('scared'); P.pose = 'panic'; S.play('piglet_squeal'); S.loop('run_loop', 0.5)
      const run = { on: true }; let ph = PI; s.tick((dt) => { if (!run.on || X.book.turn) return; ph -= dt * 2.7; const R = (a: Actor, q: number) => { a.pos.x = 0.02 + cos(q) * 0.6; a.pos.z = -0.03 + sin(q) * 0.25; a.yaw = Math.atan2(sin(q), -cos(q) * 0.5); a.speed = 1.5 }; R(P, ph); R(Hn, ph + 1.15); if (rand() < dt * 5) X.fx.feathers(s.at(Hn.pos.x, 0.3, Hn.pos.z), 1); if (rand() < dt * 8) X.fx.puff(s.at(P.pos.x, 0.02, P.pos.z), 1, 0.025, '#e9dcc0', 0.1, 0.5) })
      yield 1.4; yield s.say('n3c'); s.leave = () => { run.on = false; S.loop('run_loop', 0); S.loop('sizzle_loop', 0) }
    })()); void siz
  },
}
// ───────── 4: the letter
const bath: Scene = {
  title: '錄取通知', art: ['c-bathroom'], music: 'home', build(s) {
    warm(s, 1, 1, 0.98); s.card('bathroom', 0, -0.45, 1.6); const tb = s.prop('tub', 0.02, -0.11, 0.72), water = s.liquid(tb, 0.44, 0.36, '#9fe0ea', '#58b4d0', 0.5), wc = water.material.uniforms, th = 0.36 * 0.72
    const P = s.actor('pai', -0.5, 0.13, { yaw: 0.3, face: 'happy' }), bk = s.prop('book', -0.5, 0.13, 0.34), salt = s.prop('salt', -0.58, -0.02, 0.6), soy = s.prop('soy', 0.78, -0.12, 0.5), lk = s.actor('leek', 0.68, 0.14, { s: 0.34, face: 'innocent' }), gi = s.actor('ginger', 0.47, 0.22, { s: 0.36, face: 'innocent' }), M = s.actor('mama', 1.2, 0.08, { yaw: -1.2, face: 'worry' }); s.of(M).later(); salt.item.x = -0.76
    s.lines.set(P, ['x1', 'x2']).set(M, ['x7']); let hold = true, inBath = false; const C = new Color('#7a3416').convertLinearToSRGB(), D = new Color('#3f160a').convertLinearToSRGB(); let brown = 0
    s.tick((dt, t) => { bk.visible = hold; if (hold) { bk.item.x = P.pos.x + 0.05; bk.item.z = P.pos.z + 0.13; bk.position.y = 0.13; bk.rotation.y = PI + 0.3; P.hands = [V(0.15, 0.4, 0.36), V(-0.02, 0.4, 0.38)] } else P.hands = [null, null]; if (inBath) { P.pos.y = 0.095 + 0.012 * sin(t * 2.3); P.roll = 0.05 * sin(t * 1.7); if (rand() < dt * 5) X.fx.steam(s.at(rand(-0.22, 0.26), th + 0.02, rand(-0.24, 0)), 0.035); if (rand() < dt * 3) X.fx.bubbles(s.at(rand(-0.18, 0.2), th + 0.02, 0.02)) } brown = damp(brown, wantB, 3, dt); (wc.uC.value as Color).setRGB(0.62, 0.88, 0.92).lerp(C, brown); (wc.uDeep.value as Color).setRGB(0.35, 0.7, 0.82).lerp(D, brown) }); let wantB = 0
    s.leave = () => S.loop('bubbles_loop', 0)
    const pour = function* (o: typeof salt, f: () => void, snd: string): Co { const x0 = o.item.x, z0 = o.item.z; yield during(s, 0.45, (k) => { const q = ss(0, 1, k); o.item.x = lerp(x0, 0.02 + (x0 < 0 ? -0.2 : 0.2), q); o.item.z = lerp(z0, 0.06, q); o.position.y = 0.72 * q; o.rotation.z = (x0 < 0 ? -1 : 1) * 2.2 * ss(0.5, 1, k) }); S.play(snd); yield during(s, 1.1, (k) => { if (rand() < 0.75) f(); o.position.y = 0.72 + 0.03 * sin(k * 60) }); yield during(s, 0.4, (k) => { const q = 1 - ss(0, 1, k); o.item.x = lerp(x0, 0.02 + (x0 < 0 ? -0.2 : 0.2), q); o.item.z = lerp(z0, 0.06, q); o.position.y = 0.72 * q; o.rotation.z = (x0 < 0 ? -1 : 1) * 2.2 * q }); S.play('thud', { v: 0.4 }) }
    s.par((function* (): Co {
      yield 0.3; yield s.say('n4a'); P.hop(); S.play('fanfare', { v: 0.5 }); X.fx.rain(s.at(-0.3, 0.8, 0.1), 40, 0.4, ['#ffcf2e', '#ef5a4c', '#4fb3e8', '#7ac25a'], 0.009, 0.3, 2.4); yield 0.8; s.shot({ x: -0.15, near: 1.3 }); yield s.say('n4b'); yield s.say('p4a', P, { face: 'love' })
      hold = false; P.hop(0.3); yield s.leap(P, 0.02, -0.11, 0.42, 0.62, 0.095); inBath = true; P.limbs(true); S.play('bath_plop'); X.fx.drops(s.at(0.02, th + 0.05, 0), 26, '#9fe0ea', 0.014, 1.3); s.boom('噗！', 0.3, 0.62, 0, 0.16, '#bfeaf5'); X.cam.shake(0.3); S.loop('bubbles_loop', 0.25); P.pose = 'spread'; P.mood('bliss'); yield 0.7; yield s.say('p4b', P)
      s.shot({ x: 0.03, near: 1.36 })
      yield s.tags([{ label: '鹽巴', o: { at: () => V(salt.item.x + 0.03, 0.32, salt.item.z) }, go: () => pour(salt, () => X.fx.rain(s.at(0.0, 0.66, 0.02), 5, 0.12, ['#ffffff', '#f2f2ff'], 0.008, 0.5, 0.9), 'salt') },
        { label: '醬油', o: { at: () => V(soy.item.x, 0.36, soy.item.z) }, go: function* () { s.par((function* (): Co { yield 0.7; wantB = 1; for (let i = 0; i < 20; i++) { P.glaze(i / 20 * 0.5); yield 0.05 } })()); yield pour(soy, () => X.fx.drip(s.at(0.04 + rand(-0.02, 0.02), 0.66, 0.05), '#5a2410', 0.018), 'pour_sauce') } },
        { label: '青蔥', o: { at: () => V(0.6, 0.42, 0.18) }, go: function* () { s.par(s.leap(lk, 0.2, -0.05, 0.4, 0.55, 0.12)); yield 0.2; yield s.leap(gi, -0.2, -0.04, 0.4, 0.6, 0.13); S.play('veg_drop'); S.play('splash', { v: 0.6 }); X.fx.drops(s.at(0.1, th + 0.05, 0.05), 14, wantB ? '#7a3416' : '#9fe0ea', 0.012, 1); s.tick((_, t) => { lk.pos.y = 0.1 + 0.012 * sin(t * 2 + 1); gi.pos.y = 0.11 + 0.012 * sin(t * 2.4 + 2); lk.roll = -0.2 + 0.06 * sin(t); gi.roll = 0.2 }); P.face('happy', 1.2); yield 0.5 } }])
      s.of(M).up = true; M.pos.x = 0.98; s.shot({ x: 0.2, near: 1.3 }); yield s.walk(M, 0.62, 0.1, 0.4); M.yaw = -0.6; s.look(P, [M]); yield s.say('m4', M, { face: 'worry', pose: 'chin' })
      s.par(s.say('n4c')); s.shot({ x: 0.02, near: 1.3 }); for (let i = 0; i < 3; i++) { s.boom(['第一天', '第二天', '第三天'][i], 0.02, 0.62, 0.02, 0.15, ['#ffe07a', '#ffb45a', '#ff8a4a'][i], 0.62); S.play('timer_ding', { v: 0.4 }); P.glaze(0.6 + i * 0.13); P.thump(2); yield 0.95 } S.play('gulp'); yield () => !S_talking(s); yield 0.2
      inBath = false; P.pose = 'none'; P.mood('happy'); P.roll = 0; yield s.leap(P, -0.42, 0.18, 0.4, 0.6); S.play('splash', { v: 0.5 }); X.fx.drops(s.at(-0.4, 0.2, 0.18), 12, '#7a3416', 0.012, 0.8); P.yaw = 0.3; S.play('sparkle'); X.fx.stars(s.at(-0.42, 0.4, 0.2), 8); s.shot({ x: -0.1, near: 1.3 }); s.look(M, [P]); yield s.say('p4c', P, { face: 'joy', pose: 'spread' }); M.face('shock', 3); s.look(X.cam.pos, [M]); yield 0.6; s.shot()
    })())
  },
}
// ───────── 5: the headmaster
const head: Scene = {
  title: '校長', art: ['c-castle', 'c-gate', 'c-deadtree', 'c-moon'], music: 'school', build(s) {
    warm(s, 0.92, 0.86, 1.08); s.day = 0.9; const moon = sky(s, 'moon', -0.55, 0.42, -0.485, 0.36); s.card('castle', 0.1, -0.44, 1.15); s.card('deadtree', -0.86, -0.34, 0.34); s.card('gate', 0.76, -0.2, 0.42, { flip: true }); s.tick((_, t) => { moon.look.uLit.value = 0.6 + 0.1 * sin(t) })
    const W = s.actor('wolf', 0.32, -0.3, { s: 0.42, wear: 'hat stache', face: 'smug' }), P = s.actor('pai', -0.46, 0.1, { yaw: 0.4 }), wi = s.of(W); P.glaze(0.55); wi.later(); s.lines.set(P, ['x2']).set(W, ['x9'])
    const st = s.prop('stamp', 0.7, 0.2, 0.62, { yaw: -0.4 }); const flash = { v: 0 }; s.tick((dt) => { flash.v = max(0, flash.v - dt * 1.1); const f = ss(0, 1, flash.v) * 0.5; s.glow.setRGB(0.6 * f, 0.62 * f, 0.9 * f) }); s.glowAt.set(0.1, 0.9, -0.4, 1.6); const thunder = () => { flash.v = 1; S.play('thunder', { v: 0.8 }); X.cam.shake(0.4) }
    s.par((function* (): Co {
      yield 0.3; thunder(); P.face('o', 1); yield s.say('n5a'); S.play('gate', { v: 0.7 }); wi.up = true; W.pos.z = -0.28; s.shot({ near: 1.3 }); yield s.walk(W, 0.26, 0.0, 0.35); W.yaw = -0.35; s.look(P, [W]); s.look(W, [P]); W.mood('greedy'); yield s.say('w5a', W, { face: 'greedy', pose: 'spread', shout: true })
      S.play('record_scratch'); S.song(''); P.face('innocent', 3); W.face('worry', 1); yield 0.7; yield s.say('w5b', W, { face: 'worry', pose: 'pray' }); S.song('school'); W.mood('smug')
      s.par(s.walk(P, -0.24, 0.1, 0.3)); yield s.say('p5a', P, { face: 'o', pose: 'point' }); W.mood('happy'); S.play('teeth_ping'); X.fx.stars(W.mouthWorld(), 3, 0.03, 0.3); s.shot({ x: 0.12, near: 1.3 }); yield 0.3; yield s.say('w5c', W, { face: 'happy', pose: 'hips' })
      s.shot({ x: 0.05, near: 1.3 }); yield s.say('n5b'); s.look(null, [P]); P.yaw = 0.15
      yield s.tag('蓋章', { at: () => V(0.62, 0.42, 0.2), big: true })
      yield during(s, 0.5, (k) => { const q = ss(0, 1, k); st.item.x = lerp(0.7, P.pos.x, q); st.item.z = lerp(0.2, P.pos.z + 0.02, q); st.position.y = 0.75 * sin(q * PI * 0.6) + 0.1 * q }); s.look(V(P.pos.x, 0.9, P.pos.z), [P]); P.face('shock', 2); W.pose = 'up'; yield 0.35; const y0 = st.position.y; yield during(s, 0.1, (k) => { st.position.y = lerp(y0, 0.2, k * k) }); S.play('stamp'); s.boom('咚！', P.pos.x + 0.1, 0.62, 0.12, 0.24, '#c9a0ff'); X.cam.shake(1); P.thump(16); P.face('dizzy', 1.3); X.fx.puff(s.at(P.pos.x, 0.05, P.pos.z), 12, 0.04, '#e6d8f0', 0.8, 0.6, 0.1)
      const mark = new Group(); [...'合格'].forEach((ch, i) => { const g = letter('T', ch, 0.15, '#ffffff', '#6a1b9a'); g.position.set(i ? 0.068 : -0.068, 0, 0); g.scale.z *= 0.25; mark.add(g) }); const nk = P.def.neck; mark.position.set(0, 0.99 - nk[1], 0.25 - nk[2]); mark.rotation.set(-0.42, 0, 0.1); P.headG.add(mark); yield during(s, 0.4, (k) => { st.position.y = 0.2 + k * 0.6; st.item.x += 0.012 }); s.par(during(s, 0.5, (k) => { st.item.x = lerp(st.item.x, 0.7, k); st.item.z = lerp(st.item.z, 0.2, k); st.position.y = 0.8 * (1 - k) })); W.pose = 'none'; yield 0.5
      s.look(null, [P]); P.hop(1.2); X.fx.rain(s.at(-0.2, 0.8, 0.1), 40, 0.35, ['#ffcf2e', '#ef5a4c', '#4fb3e8'], 0.009, 0.3, 2.2); S.play('cheer', { v: 0.6 }); yield s.say('p5b', P, { face: 'joy', pose: 'up', shout: true }); W.face('greedy', 4); S.play('lick'); s.shot(); yield 0.7; S.play('growl', { v: 0.8 }); W.thump(3)
    })())
  },
}
// ───────── 6: know your ingredients
const lesson: Scene = {
  title: '認識食材', art: ['c-blackboard', 'c-bookshelf', 'c-window'], music: 'school', build(s) {
    warm(s, 1.02, 0.97, 0.9); s.card('blackboard', 0.0, -0.42, 0.98); s.card('bookshelf', -0.8, -0.38, 0.36); s.card('window', 0.8, -0.4, 0.36)
    const W = s.actor('wolf', 0.7, -0.16, { s: 0.4, wear: 'hat stache', yaw: -0.4, face: 'smug' }), P = s.actor('pai', -0.12, 0.1, { yaw: 0.45, face: 'happy' }), seats: [string, number, number, number][] = [['cabbage', -0.55, 0.12, 0.45], ['ginger', 0.32, 0.15, 0.2]], kids = seats.map(([w, x, z, y]) => { s.prop('desk', x, z, 0.36, { yaw: y }); const a = s.actor(w, x, z, { s: 0.34, yaw: y, face: 'worry' }); a.pos.y = 0.385 * 0.36; return a }); const lk = s.actor('leek', -0.8, 0.22, { s: 0.3, yaw: 0.7, face: 'worry' })
    s.lines.set(P, ['x1', 'x2']).set(W, ['x9', 'x10']).set(kids[0], ['x11']); const stick = s.prop('stick', 0.44, -0.2, 0.5), sp = V(0.3, 0.3, -0.38), sg = V(0.3, 0.3, -0.38), tip = V(0, 0, 0), grip = V(-0.4, 0.88, 0.1)
    s.tick((dt) => { sp.x = damp(sp.x, sg.x, 9, dt); sp.y = damp(sp.y, sg.y, 9, dt); const h = W.handAt(1, tip), hx = h.x, hy = h.y - TOP, hz = h.z; stick.item.x = hx; stick.item.z = hz; stick.position.y = hy; const dx = sp.x - hx, dy = sp.y - hy, dz = -0.4 - hz, l = Math.hypot(dx, dy, dz); stick.scale.setScalar(clamp(l / 0.9, 0.2, 0.7)); stick.quaternion.setFromUnitVectors(V(0, 1, 0), V(dx / l, dy / l, dz / l)); W.hands[1] = grip })
    // drool: from a drip to a flood
    const pool = s.item(0, 0, 0.01), sea = s.liquid(pool.inner, 1, 0, '#cfe9ee', '#8cc4d6', 0.25), level = { v: -0.01, want: -0.01 }; pool.flat = true; sea.scale.set(0.985, 1, 0.44); sea.position.z = -0.05; const g = sea.geometry.attributes.position; for (let i = 1; i < g.count; i++) { const x = g.getX(i), z = g.getZ(i), r = Math.hypot(x, z), m = max(abs(x), abs(z)); g.setX(i, x * r / m); g.setZ(i, z * r / m) } sea.material.transparent = true; sea.material.uniforms.uAlpha.value = 0.72
    const wall = [new Mesh(new PlaneGeometry(1.97, 1, 24, 1).translate(0, 0.5, 0), sea.material), new Mesh(new PlaneGeometry(0.88, 1, 8, 1).translate(0, 0.5, 0).rotateY(PI / 2), sea.material), new Mesh(new PlaneGeometry(0.88, 1, 8, 1).translate(0, 0.5, 0).rotateY(PI / 2), sea.material)]; wall[0].position.set(0, 0, 0.39); wall[1].position.set(-0.985, 0, -0.05); wall[2].position.set(0.985, 0, -0.05); pool.inner.add(...wall)
    s.tick((dt, t) => { level.v = damp(level.v, level.want, 2.2, dt); sea.position.y = max(0, level.v); sea.visible = level.v > 0.002; for (const w of wall) { w.visible = sea.visible; w.scale.y = max(0.001, level.v) } const f = max(0, level.v - 0.09); kids.forEach((a, i) => { a.pos.y = 0.385 * 0.36 + f + (f > 0 ? 0.02 * sin(t * 3 + i * 2) : 0); a.roll = f > 0 ? 0.16 * sin(t * 2.3 + i) : 0 }); lk.pos.y = f + (f > 0 ? 0.02 * sin(t * 3) : 0); lk.roll = f > 0 ? 0.5 * sin(t * 1.3) : 0; if (f > 0.02) { P.pos.y = f + 0.015 * sin(t * 4); P.pose = 'panic' } })
    const at = (u: number, v: number) => V((u - 0.5) * 0.98, 0.755 - v * 0.755 + TOP, -0.4), drip = () => { S.play('drool', { x: W.pos.x }); for (let i = 0; i < 4; i++) X.fx.drip(W.mouthWorld().add(V(rand(-0.02, 0.02), -0.02 - i * 0.03, 0.02)), '#cfe9ee', 0.016) }
    let n = 0; const cut = (id: string, p: Vector3, how: () => void) => function* (): Co { n++; sg.copy(p); S.play('chalk'); yield 0.3; s.par((function* (): Co { yield 0.5; P.face('joy', 1.2); how(); S.play(pick(['oink', 'laugh_small']), { v: 0.6 }) })()); W.mood('greedy'); drip(); yield s.say(id, W, { face: 'greedy' }); drip(); level.want = 0.012 + n * 0.012; S.play('slurp', { v: 0.7 }) }
    s.par((function* (): Co {
      yield 0.3; yield s.say('n6a'); S.loop('crickets_loop', 0.2); yield 1.1; S.loop('crickets_loop', 0); s.shot({ near: 1.3 }); s.look(kids[0], [W]); yield s.say('w6a', W, { pose: 'none', face: 'smug' }); s.look(W, [P]); P.hop(1.1); yield s.say('p6a', P, { face: 'joy', pose: 'up' }); s.look(P, [W]); s.look(X.cam.pos, [W]); W.face('innocent', 2); yield 0.5; yield s.say('w6b', W, { face: 'innocent' }); s.look(P, [W])
      yield s.tags([{ label: '里肌', o: { at: at(0.56, 0.24) }, go: cut('w6c', at(0.56, 0.3), () => { P.jiggle(3, 2); P.thump(3) }) }, { label: '五花', o: { at: at(0.54, 0.52) }, go: cut('w6d', at(0.54, 0.5), () => { P.jiggle(-3, 3); P.pose = 'hips' }) }, { label: '豬腳', o: { at: at(0.8, 0.66) }, go: cut('w6e', at(0.72, 0.62), () => P.hop(0.9)) }, { label: '耳朵', o: { at: at(0.2, 0.2) }, go: cut('w6f', at(0.22, 0.24), () => { P.shake = 1.6 }) }])
      P.yaw = 0.3; yield s.say('p6b', P, { face: 'joy', pose: 'hips' }); s.look(null); s.shot(); S.play('water_rise'); level.want = 0.2; W.mood('love'); for (const a of [...kids, lk]) a.mood('scared'); s.par((function* (): Co { for (let i = 0; i < 9; i++) { drip(); yield 0.28 } })()); yield s.say('n6b'); S.play('splash'); X.fx.drops(s.at(-0.5, 0.25, 0.15), 14, '#cfe9ee', 0.014, 1); yield s.say('c6', kids[0], { face: 'scared', shout: true }); S.play('swim')
    })())
  },
}
export const SCENES1 = [cover, names, hotel, egg, bath, head, lesson]
