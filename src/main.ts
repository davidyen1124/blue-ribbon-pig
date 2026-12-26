import './style.css'
import { Color, LinearSRGBColorSpace, NoToneMapping, Raycaster, Scene, Vector2, Vector3, WebGLRenderer, type Object3D } from 'three'
import type { Actor } from './actor'
import { artOn, keep, need } from './art'
import { Book, LAST } from './book'
import { Eye } from './camera'
import type { Co } from './co'
import { Fx } from './fx'
import { letter } from './letters'
import { G, Lamp, tickLook, useFan } from './look'
import { loadModels } from './models'
import { SCENES1 } from './scenes1'
import { SCENES2 } from './scenes2'
import { LINES, S } from './sound'
import { Stage, X } from './stage'
import { Stall } from './stall'
import { UI } from './ui'
import { clamp, pick, rand } from './util'
import { warm } from './warm'
const SCENES = [...SCENES1, ...SCENES2]
const cv = document.getElementById('c') as HTMLCanvasElement, bar = document.querySelector('#load i') as HTMLElement, shade = document.getElementById('shade')!
const load: Record<string, number> = {}, prog = (k: string, f: number) => { load[k] = f; const s = Math.round(((load.stall ?? 0) * 0.5 + (load.models ?? 0) * 0.3 + (load.art ?? 0) * 0.1 + (load.warm ?? 0) * 0.1) * 100); bar.style.width = Math.max(3, s) + '%'; bar.parentElement!.setAttribute('aria-valuenow', String(s)) }

const phone = matchMedia('(pointer:coarse)').matches, gl = new WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); gl.outputColorSpace = LinearSRGBColorSpace; gl.toneMapping = NoToneMapping; gl.setClearColor(0x080504); gl.info.autoReset = true
const scene = (X.scene = new Scene()); scene.background = new Color(0x080504); const eye = new Eye(); X.cam = eye; X.eye = eye.cam; eye.still = matchMedia('(prefers-reduced-motion:reduce)').matches
const lamp = new Lamp(phone ? 1280 : 1792), book = (X.book = new Book()), fx = (X.fx = new Fx()), ui = (X.ui = new UI()), stall = (X.stall = new Stall()); scene.add(book.group, fx.group); X.t = 0; X.sayEnd = 0; artOn(gl)
const stages = new Map<number, Stage>()

function make(n: number) { let s = stages.get(n); if (!s) { s = new Stage(n); stages.set(n, s); scene.add(s.group); const c = SCENES[n]; useFan(s.fan); if (c.title) s.title(c.title, 0, 0.335, 0.15, ...(c.ink ?? [])); c.build(s); useFan(null) } return s }
const art = (n: number) => (n < 0 || n > LAST ? [] : [...book.art(n), ...SCENES[n].art])
const words = (n: number) => { const p = n === 0 ? 'k' : ''; return Object.keys(LINES).filter((id) => (p ? id.startsWith('k') : new RegExp(`^[a-z]${n}[a-z]?$`).test(id)) && !(id[0] === 'x')).map((id) => 'v:' + id) }
/** Pictures and voices for the pages around this one. */
function around(n: number) { keep(new Set([n - 1, n, n + 1].flatMap(art))); void need(art(n)).then(() => need(art(n + 1))).then(() => need(art(n - 1))); void S.load(['m:' + SCENES[n].music, ...words(n)]).then(() => S.load(n < LAST ? [...words(n + 1), 'm:' + SCENES[n + 1].music] : ['m:stall'])) }
let idle = 0
function open(n: number) { // the spread lies open
  for (const [k, s] of stages) if (k !== n) { s.dispose(); stages.delete(k) } const s = make(n); X.stage = s; hurry = false; s.live = 0.001; s.shown = true; book.cur = n; S.song(SCENES[n].music); around(n); fx.mute = false; s.shot(); if (n > 0) { for (const a of s.actors) if (!a.asleep) a.sq.v += rand(2, 5); for (const i of s.items) if (i.hinge) i.inner.traverse((o) => { if (o.userData.card) o.userData.card.wob = 0.5 }); S.play('popup', { v: 0.5 }) } document.body.dataset.page = String(n)
  clearTimeout(idle); idle = window.setTimeout(() => { if (!book.turn && book.cur === n && n < LAST) make(n + 1) }, 900); buttons()
}
/** Pages the reader has seen to the end: only those can be turned. On page 8 turning the page is what there is to do. */
const read = new Set<number>(); let hurry = false
function buttons() { const n = book.cur, t = !!book.turn; ui.next.hidden = n === 0 || n === LAST || t; ui.prev.hidden = n < 2 || t || locked; face(); requestAnimationFrame(pad) }
/** The button keeps its place while the page is not finished, so nothing moves when it comes. */
function face() { const c = ui.next.classList; c.toggle('wait', !read.has(book.cur)); c.toggle('go', !hurry && !!X.stage?.done); c.toggle('now', hurry); ui.next.firstElementChild!.textContent = book.cur === 8 ? '快翻頁' : '翻頁' }
const pad = () => { const h = ui.bottom(), W = cv.clientWidth, H = cv.clientHeight; eye.setPad(8, H - ui.seen() + (book.cur === 0 ? 12 : Math.max(h, W < H ? 150 : 74))) }

// ───────── turning the page
let left = false
/** While a page is in the air the camera leaves room for it. */
const away = (s: Stage) => s.shot({ ease: 5, top: Math.max(1.12, s.top) })
function leave(dir: 1 | -1) { // whoever is standing there finds out
  if (left) return; left = true; const s = X.stage; s.co.stop(); s.side.stop(); S.hush(); S.stopLoops(); ui.clear(); fx.fade(); fx.mute = true; s.leave?.(dir); if (book.cur > 0) { for (const a of s.actors) { a.face('shock', 2); if (a.pose !== 'relax') a.pose = 'panic'; a.speed = 0 } if (s.actors.length && book.cur !== 8) S.play('piglet_squeal', { v: 0.55 }) } away(s)
}
let waiting = 0
function turn(dir: 1 | -1, held = false) {
  if (locked || book.turn || waiting || book.cur + dir < 0 || book.cur + dir > LAST || X.stage?.live === 0) return false; if (dir > 0 && book.cur > 0 && !read.has(book.cur)) { early(); return false } const n = book.cur + dir, go = () => { waiting = 0; if (!book.begin(dir, held)) return; make(n).shown = true; left = false; if (!held) { leave(dir); S.play(n + dir === 1 && dir > 0 ? 'cover_open' : 'page_turn') } else S.play('page_lift'); if (stall.b < 0.1) stall.a = 1; buttons() }
  if (held) { go(); return true } waiting = 1; void Promise.race([need(art(n)), new Promise((r) => setTimeout(r, 2500))]).then(go); return true
}
/** Too early: whatever the page is waiting for shows itself. */
function early() { S.play('paper_wobble', { v: 0.5 }); if (!ui.nudge()) for (const a of X.stage.actors) a.thump(4) }
book.onHalf = () => { const t = book.turn; if (t) away(stages.get(t.t > 0.5 ? t.b : t.a) ?? X.stage) }
X.go = (n) => { if (n === book.cur + 1) turn(1) }
book.onLand = (n) => { S.play('page_land'); if (n < 0) { for (const s of stages.values()) s.shown = s === X.stage; buttons(); left = false; return } stall.jolt(); eye.shake(0.45); fx.puff(new Vector3(book.cur === 0 ? 0.9 : -0.9, 0.06, 0.2), 5, 0.02, '#efe2c4', 0.3, 0.5, 0.05); open(n) }
X.now = (on) => { hurry = on; if (on) read.add(book.cur); face() }
let locked = false; X.lock = (on) => { locked = on; buttons() }
X.dark = (v) => { shade.style.opacity = String(v); if (!v) return; ui.clear() }

// ───────── the last word
X.shut = () => { book.cur = 0; book.shutting = -1; const s = make(0); s.shown = true; return s }
X.end = () => {
  for (const s of stages.values()) s.shown = s.group.visible = false; book.group.visible = false; stall.group.visible = false; stall.man.root.visible = false; useFan(null); const w = letter('W', '完', 0.5, '#f7c531', '#4a1016', 1); scene.add(w); G.uDay.value = 1; G.uTint.value.set(1, 1, 1); X.dark(0); let k = 0
  const c = eye.cam; const place = (dt: number) => { k = Math.min(1, k + dt * 1.6); w.position.copy(c.position).add(new Vector3(0, 0, -2.1).applyQuaternion(c.quaternion)).add(new Vector3(0, -0.1, 0).applyQuaternion(c.quaternion)); w.quaternion.copy(c.quaternion); w.rotateY(0.35 * Math.sin(X.t * 0.9)); w.scale.setScalar(0.5 * k) }; ending = place
  const off = ui.tag('再聽一次', () => new Vector3(0, -0.42, -2.1).applyMatrix4(c.matrixWorld), () => { off(); ending = null; w.removeFromParent(); X.restart() }, true); centre = true; ui.again()
}
let ending: ((dt: number) => void) | null = null, centre = false
X.restart = () => { X.dark(1); setTimeout(() => { centre = locked = false; read.clear(); for (const s of stages.values()) s.dispose(); stages.clear(); book.group.visible = stall.group.visible = true; stall.a = 1; stall.b = 0; stall.man.root.visible = false; stall.man.hands = [null, null]; book.cur = 0; book.turn = null; book.shutting = -1; void need(art(0)); open(0); eye.cut(); X.dark(0) }, 260) }

// ───────── fingers and keys
const ray = new Raycaster(), ndc = new Vector2(), tmp = new Vector3(), tmp2 = new Vector3(); let down: { x: number; y: number; id: number; t: number; drag: number; w: number } | null = null, lastX = 0, lastT = 0, fling = 0
cv.addEventListener('pointerdown', (e) => { if (down) return; down = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now(), drag: 0, w: Math.max(150, Math.min(innerWidth * 0.62, 620)) }; lastX = e.clientX; lastT = e.timeStamp; fling = 0; try { cv.setPointerCapture(e.pointerId) } catch { /* fine */ } })
cv.addEventListener('pointermove', (e) => {
  if (!down) { if (e.pointerType === 'mouse') hover(e.clientX, e.clientY); return } if (e.pointerId !== down.id) return
  const dx = e.clientX - down.x; if (!down.drag && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(e.clientY - down.y) * 1.2 && book.cur > 0 && !book.turn) { const d = dx < 0 ? 1 : -1; if (!(d < 0 && book.cur < 2) && turn(d, true)) { down.drag = d; cv.classList.add('drag') } else down.drag = 9 }
  if (Math.abs(down.drag) === 1 && book.turn) { const k = clamp((dx * -down.drag) / down.w); book.drag(down.drag > 0 ? Math.cos(k * Math.PI) : -Math.cos(k * Math.PI)); if (k > 0.22) leave(down.drag as 1 | -1); fling = ((e.clientX - lastX) / Math.max(4, e.timeStamp - lastT)) * -1; lastX = e.clientX; lastT = e.timeStamp }
})
const up = (e: PointerEvent) => { if (!down || e.pointerId !== down.id) return; const d = down; down = null; cv.classList.remove('drag'); if (Math.abs(d.drag) === 1) { const t = book.turn; if (t) { book.release(clamp(fling, -2, 2)); const ends = t.want === (t.dir > 0 ? 1 : 0); if (ends) { leave(t.dir); S.play('page_turn') } else if (left) t.want = t.dir > 0 ? 1 : 0 } } else if (!d.drag && performance.now() - d.t < 700) poke(e.clientX, e.clientY) }
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault())
ui.next.onclick = () => turn(1); ui.prev.onclick = () => turn(-1)
addEventListener('keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; if ((e.key === 'Enter' || e.key === ' ') && !(document.activeElement instanceof HTMLButtonElement)) (document.querySelector('.tag:not(.off)') as HTMLElement | null)?.click(); else if (e.key === 'ArrowRight' || e.key === 'PageDown') { if (book.cur === 0) (document.querySelector('.tag') as HTMLElement | null)?.click(); else turn(1) } else if ((e.key === 'ArrowLeft' || e.key === 'PageUp') && book.cur > 1) turn(-1); else if (e.key === 'm') ui.snd.click() })
let sound = true; try { sound = localStorage.getItem('sound') !== 'off' } catch { /* fine */ } const snd = (on: boolean) => { sound = on; S.toggle(on); ui.snd.setAttribute('aria-pressed', String(on)); try { localStorage.setItem('sound', on ? 'on' : 'off') } catch { /* fine */ } }; ui.snd.onclick = () => snd(!sound)

/** What is under the finger: somebody, or something with an answer. */
function under(x: number, y: number): { actor?: Actor; obj?: Object3D; at: Vector3 } | null {
  const r = cv.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(ndc, eye.cam); let best = 99, who: Actor | undefined; const s = X.stage; if (!s) return null
  const list = stall.man.root.visible ? [...s.actors, stall.man] : s.actors
  for (const a of list) { const it = a === stall.man ? null : s.of(a); if (it && (!it.mount.visible || it.k < 0.5 || it.free)) continue; for (const [q, R] of [[0.3, 0.3], [0.72, 0.3]]) { a.world(0, a.H * q, 0, tmp); const d = ray.ray.distanceToPoint(tmp), l = tmp.distanceTo(eye.cam.position); if (d < R * a.scale * 0.95 && l < best) { best = l; who = a } } }
  const hit = ray.intersectObject(s.group, true).find((h) => { let o: Object3D | null = h.object; while (o) { if (!o.visible) return false; o = o.parent } return !h.object.userData.actor && (h.object.userData.poke || h.object.userData.card || h.object.userData.prop) }); if (hit && hit.distance < best - 0.05) return { obj: hit.object, at: hit.point.clone() }
  return who ? { actor: who, at: tmp2.copy(ray.ray.direction).multiplyScalar(best).add(ray.ray.origin).clone() } : null
}
let hoverAt = 0; const hover = (x: number, y: number) => { if (X.t - hoverAt < 0.09) return; hoverAt = X.t; const u = book.turn ? null : under(x, y); cv.style.cursor = u ? 'pointer' : '' }
const NOISE: Record<string, string> = { pai: 'oink', xiang: 'boing', gong: 'boing', song: 'feathers', xue: 'thud', mama: 'pig_big', wolf: 'growl', hen: 'cluck', fried: 'chirp', agong: 'crunch', cabbage: 'veg_drop', ginger: 'veg_drop', leek: 'veg_drop' }, KNOCK: Record<string, string> = { pan: 'pan_clang', wok: 'pan_clang', cloche: 'cloche_close', platter: 'plate', plate: 'plate', bowl: 'plate', soy: 'pour_sauce', salt: 'salt', duck: 'boing', timer: 'timer_ding', tub: 'thud', star: 'star_ding', fork: 'cutlery', knife: 'cutlery', lemon: 'boing', parsley: 'veg_drop' }
const turnOf = new Map<Actor, number>()
function poke(x: number, y: number) {
  if (book.turn) return; const u = under(x, y), s = X.stage; if (!u) return
  if (u.actor) { const a = u.actor; a.thump(6); a.jiggle(rand(-2, 2), 1.6); a.hop(0.5); a.face(a.asleep ? 'asleep' : pick(['shock', 'joy', 'eww', 'strain'] as const), 0.9); S.play(NOISE[a.who] ?? 'boing', { x: a.pos.x }); if (a.who === 'song') fx.feathers(u.at, 4, '#d8943c'); if (a.who === 'hen') fx.feathers(u.at, 4)
    const l = s.lines.get(a); if (l && (s.done || s.idle) && !s.speaking && X.t > X.sayEnd + 0.1) { const n = turnOf.get(a) ?? 0; if (n < l.length) { turnOf.set(a, n + 1); s.side.stop(); s.side.run((function* (): Co { yield 0.15; yield s.say(l[n], a) })()) } } return }
  const o = u.obj!; if (o.userData.poke) o.userData.poke(); else if (o.userData.card) { o.userData.card.wob = 1.6; S.play('paper_wobble', { v: 0.45, x: u.at.x }) } else { let p: Object3D = o; while (p.parent && p.parent.userData.prop) p = p.parent; S.play(KNOCK[o.userData.prop] ?? 'thud', { v: 0.7, x: u.at.x }); const r0 = p.rotation.y; let t = 0; s.tick((dt) => { if (t > 0.5) return; t += dt; p.rotation.y = t > 0.5 ? r0 : r0 + 0.14 * Math.sin(t * 40) * (1 - t * 2) }) }
}

// ───────── the loop
let CW = 0, CH = 0, VH = 0, dpr = Math.min(devicePixelRatio, phone ? 2 : 2), slow = 0, last = 0, dead = false
function size() { const w = cv.clientWidth, h = cv.clientHeight, v = innerHeight; if (w === CW && h === CH && v === VH) return; const same = w === CW && h === CH; CW = w; CH = h; VH = v; if (!same) { gl.setPixelRatio(dpr); gl.setSize(w, h, false); eye.size(w, h) } pad(); eye.shot(eye.s); ui.again() }
/** A machine that cannot keep up gets fewer pixels, never fewer things. */
function pace(dt: number) { if (document.hidden || X.t < 4) return; slow = dt > 0.024 ? slow + dt : Math.max(0, slow - dt * 0.5); if (slow > 2.5 && dpr > 1) { slow = 0; dpr = Math.max(1, dpr - 0.34); CW = 0 } }
function frame(ms: number) {
  requestAnimationFrame(frame); if (dead) return; const dt = Math.min(0.05, Math.max(0.001, (ms - last) / 1000)); last = ms; size(); X.t += dt; tickLook(X.t); pace(dt)
  book.update(dt); for (const s of [...stages.values()]) if (s.shown) s.update(dt)
  const s = X.stage, k = 1 - Math.exp(-6 * dt); if (s && !ending) (book.turn && book.theta > 0 ? stages.get(book.turn.t > 0.5 ? book.turn.b : book.turn.a) ?? s : s).light(k); if (s && s.live > 0.3 && !s.done && !s.co.busy && !book.turn) { s.done = true; read.add(book.cur); face() }
  const B = stall.u.uBook.value, open = book.cur === 0 && !book.turn ? 0 : book.turn?.a === 0 ? clamp(book.turn.t * 1.6) : book.shutting >= 0 ? 1 - book.shutting : 1; B.x = -1.05 * open; fx.update(dt); stall.update(dt, X.t); eye.update(dt); if (ending) ending(dt); lamp.at(0, 0); lamp.draw(gl, scene); gl.render(scene, eye.cam); if (centre) { centre = false; ui.again() }
}
async function start() {
  const fonts = Promise.all(['20px Kai', '20px Round'].map((f) => document.fonts.load(f, '豬'))).catch(() => {}); snd(sound); size()
  await Promise.all([loadModels((f) => prog('models', f * 0.95)).then(() => stall.load(gl, scene, (f) => prog('stall', f * 0.9))).then(() => prog('stall', 1)), need(art(0)).then(() => need(art(1))).then(() => prog('art', 1)), fonts, S.index()])
  prog('models', 1); make(0); X.stage = stages.get(0)!; make(1); await warm(gl, lamp); prog('warm', 1); open(0); size(); eye.cut(); document.body.dataset.mode = 'read'; last = performance.now(); requestAnimationFrame(frame); void S.allFx()
}
cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true }); cv.addEventListener('webglcontextrestored', () => location.reload()); addEventListener('pageshow', (e) => { if (e.persisted) location.reload() })
start().catch(() => { const b = document.createElement('button'); b.className = 'tag big'; b.id = 'retry'; b.innerHTML = '<i></i><span>再試一次</span>'; b.onclick = () => location.reload(); document.getElementById('load')!.replaceWith(b) })
